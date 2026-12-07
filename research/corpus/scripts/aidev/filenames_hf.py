# Shared helpers for the filenames_*.py pulls (not run on its own).
#
# - out_dir(): the output directory, from the first command-line argument or AIDEV_OUT.
# - hf_filter(): one request to the public Hugging Face datasets-server /filter endpoint for
#   hao-li/AIDev, with no login and no token. Requests from every filenames_* process are
#   serialised through a lock file in the output directory and spaced at least 1.2 s apart,
#   and failures are retried with backoff. Responses over 10 MB are refused.
# - gh_get(): one read-only `gh api --method GET` call, with a rate-limit check.
# - StepLog: a per-step JSON log (log-<step>.json in the output directory) that
#   filenames_log.py merges into pull-log.json.
#
# The scripts that import this module add their own directory to sys.path, because
# `python3 -I` leaves it out.
import fcntl
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

DATASET = 'hao-li/AIDev'
BASE = 'https://datasets-server.huggingface.co/'
UA = 'research-script'
MAX_BYTES = 10 * 1024 * 1024
MIN_GAP = 1.2
SEED = 20261206
EXTS = ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'mts', 'cts', 'vue', 'svelte', 'astro']


def out_dir():
    d = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else os.environ.get('AIDEV_OUT')
    if not d:
        raise SystemExit('give the output directory as the first argument or in AIDEV_OUT')
    os.makedirs(d, exist_ok=True)
    return d


def deadline():
    # Unix time after which a step stops cleanly (AIDEV_DEADLINE); none by default.
    v = os.environ.get('AIDEV_DEADLINE')
    return float(v) if v else None


def past_deadline(margin=0):
    d = deadline()
    return d is not None and time.time() + margin > d


def now_iso():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def ext_of(filename):
    base = filename.rsplit('/', 1)[-1]
    return base.rsplit('.', 1)[-1].lower() if '.' in base else ''


class StepLog:
    def __init__(self, out, step):
        self.path = os.path.join(out, f'log-{step}.json')
        self.data = {'step': step, 'events': [], 'queries': {}, 'retries': 0, 'failures': []}
        if os.path.exists(self.path):
            with open(self.path) as f:
                self.data = json.load(f)
        self.data.setdefault('runs', []).append({'started': now_iso()})
        self.save()

    def event(self, msg, **kw):
        self.data['events'].append({'at': now_iso(), 'msg': msg, **kw})
        print(now_iso(), msg, kw if kw else '', file=sys.stderr, flush=True)
        self.save()

    def save(self):
        tmp = self.path + '.tmp'
        with open(tmp, 'w') as f:
            json.dump(self.data, f, indent=1)
        os.replace(tmp, self.path)

    def finish(self, **kw):
        self.data['runs'][-1].update({'finished': now_iso(), **kw})
        self.save()


class _Lock:
    def __init__(self, out):
        self.path = os.path.join(out, '.hf-lock')

    def __enter__(self):
        self.f = open(self.path, 'a+')
        fcntl.flock(self.f, fcntl.LOCK_EX)
        self.f.seek(0)
        last = self.f.read().strip()
        if last:
            gap = time.time() - float(last)
            if gap < MIN_GAP:
                time.sleep(MIN_GAP - gap)
        return self

    def __exit__(self, *a):
        self.f.seek(0)
        self.f.truncate()
        self.f.write(str(time.time()))
        self.f.flush()
        fcntl.flock(self.f, fcntl.LOCK_UN)
        self.f.close()


class BadQuery(Exception):
    pass


class TooLarge(Exception):
    pass


def hf_filter(out, log, config, where, offset=0, length=100, max_wait=900):
    """Return (json, revision). Raises BadQuery on 4xx, TooLarge over 10 MB, and
    TimeoutError when the server keeps failing for max_wait seconds or the deadline passes."""
    params = {'dataset': DATASET, 'config': config, 'split': 'train', 'where': where,
              'offset': offset, 'length': length}
    url = BASE + 'filter?' + urllib.parse.urlencode(params)
    start = time.time()
    delay = 5
    attempt = 0
    while True:
        attempt += 1
        err = None
        with _Lock(out):
            try:
                req = urllib.request.Request(url, headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=120) as r:
                    size = int(r.headers.get('Content-Length') or 0)
                    if size > MAX_BYTES:
                        raise TooLarge(size)
                    body = r.read(MAX_BYTES + 1)
                    if len(body) > MAX_BYTES:
                        raise TooLarge(len(body))
                    rev = r.headers.get('x-revision')
                j = json.loads(body)
                if 'rows' in j:
                    j['_bytes'] = len(body)
                    return j, rev
                err = str(j.get('error'))[:200]
            except urllib.error.HTTPError as e:
                text = e.read(2000).decode('utf-8', 'replace')[:200]
                if e.code in (400, 404, 422):
                    raise BadQuery(f'{e.code} {text}')
                err = f'{e.code} {text}'
            except (TooLarge, BadQuery):
                raise
            except Exception as e:  # network errors, timeouts, bad JSON
                err = repr(e)[:200]
        log.data['retries'] += 1
        if attempt <= 3 or attempt % 10 == 0:
            log.event('retry', config=config, offset=offset, attempt=attempt, error=err)
        if time.time() - start > max_wait or past_deadline(delay):
            log.data['failures'].append({'at': now_iso(), 'config': config, 'where': where,
                                         'offset': offset, 'error': err, 'attempts': attempt})
            log.save()
            raise TimeoutError(err)
        time.sleep(delay)
        delay = min(delay * 2, 60)


_gh_calls = {'n': 0, 'remaining': None}


def gh_rate(log=None):
    p = subprocess.run(['gh', 'api', '--method', 'GET', 'rate_limit'], capture_output=True, text=True, timeout=60)
    if p.returncode != 0:
        return None
    core = json.loads(p.stdout)['resources']['core']
    _gh_calls['remaining'] = core['remaining']
    if log is not None:
        log.data.setdefault('gh_rate_checks', []).append(
            {'at': now_iso(), 'remaining': core['remaining'], 'limit': core['limit'], 'used': core['used']})
        log.save()
    return core['remaining']


def gh_get(path, log=None, floor=1000):
    """Read-only GET through gh. Returns (json, None) or (None, reason).
    Raises RuntimeError when the core rate limit is below `floor`."""
    if _gh_calls['n'] % 25 == 0:
        rem = gh_rate(log)
        if rem is not None and rem < floor:
            raise RuntimeError(f'rate limit low: {rem}')
    _gh_calls['n'] += 1
    time.sleep(0.25)
    for attempt in range(3):
        p = subprocess.run(['gh', 'api', '--method', 'GET', path], capture_output=True, text=True, timeout=120)
        if p.returncode == 0:
            try:
                return json.loads(p.stdout), None
            except ValueError:
                return None, 'bad json'
        msg = (p.stderr or p.stdout).strip().splitlines()
        msg = msg[-1][:200] if msg else f'exit {p.returncode}'
        if any(code in msg for code in ('404', '409', '410', '451', '403', '422')):
            return None, msg
        time.sleep(5 * (attempt + 1))
    return None, msg
