# The AIDev pull for the loose-equality topic (nineteenth post): seeded random samples of the
# commit-file rows in agent pull requests that touch TypeScript.
#
# Two samples, from the same seeded order of three-hex-digit commit-sha windows, so that neither
# favours one way of writing the check:
#   all      every TypeScript row of the sampled commits, whatever its patch says. The only sample
#            that can count truthiness tests, and the one for rates per added line.
#   compare  every TypeScript row whose patch holds a comparison with null or undefined, or any
#            loose comparison (PATTERN). It covers more windows, for the rarer forms.
# A sha is a hash, so a window is an equal-probability sample of commits. The windows of `all` are
# the first ALL_WINDOWS of the order; `compare` takes the ones after them, so no row is in both.
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public datasets-server
# /filter endpoint, with no login and no token, through filenames_hf.py (request lock, 1.2 s
# spacing, retries, the 10 MB cap, the deadline) and tvi_pull.py (row format, page fetching).
#
# Outputs, in the output directory (never commit them; they hold patch text): leq-design.json,
# leq-sample.jsonl (one row per commit file, `sample` says which), leq-windows.jsonl,
# log-leq-pull.json. Resumable: complete windows are skipped.
#
# Run: AIDEV_DEADLINE=<unix time> python3 -I leq_pull.py <out-dir>
import json
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402
import tvi_pull as tvi  # noqa: E402

SEED = 20261226
WINDOWS = 300
ALL_WINDOWS = int(os.environ.get('ALL_WINDOWS', '45'))
LIKES = ['% == %', '% != %', '%== null%', '%== undefined%', '%== void 0%']
PATTERN = '(' + ' OR '.join(f'"patch" LIKE \'{x}\'' for x in LIKES) + ')'


def window_where(prefix, sample):
    p = int(prefix, 16)
    hi = f' AND "sha" < \'{p + 1:03x}\'' if p < 4095 else ''
    pattern = f' AND {PATTERN}' if sample == 'compare' else ''
    return f'{tvi.TS_CLAUSE}{pattern} AND "sha" >= \'{prefix}\'{hi}'


def plan():
    order = [f'{p:03x}' for p in random.Random(SEED).sample(range(4096), WINDOWS)]
    first = [(p, 'all') for p in order[:ALL_WINDOWS]]
    rest = [(p, 'compare') for p in order[ALL_WINDOWS:]]
    # interleaved one to two, so a run cut short holds both
    out = []
    while first or rest:
        out += first[:1] + rest[:2]
        first, rest = first[1:], rest[2:]
    return out


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'leq-pull')
    todo = plan()
    with open(os.path.join(out, 'leq-design.json'), 'w') as f:
        json.dump({'seed': SEED, 'unit': 'commit, by sha window', 'windowsPlanned': len(todo),
                   'allWindows': ALL_WINDOWS, 'pattern': LIKES,
                   'whereAll': window_where('a3f', 'all'),
                   'whereCompare': window_where('a3f', 'compare'),
                   'order': [f'{p}:{s}' for p, s in todo]}, f, indent=1)
    win_path = os.path.join(out, 'leq-windows.jsonl')
    done = set()
    if os.path.exists(win_path):
        for line in open(win_path):
            w = json.loads(line)
            if w['complete']:
                done.add(w['prefix'])
    rows_out = open(os.path.join(out, 'leq-sample.jsonl'), 'a')
    win_out = open(win_path, 'a')
    fetched, stopped = 0, None
    for prefix, sample in todo:
        if prefix in done:
            continue
        if hf.past_deadline(20):
            stopped = 'deadline'
            break
        where = window_where(prefix, sample)
        off, total, got, error, nbytes, rev = 0, None, {}, None, 0, None
        while True:
            try:
                results, step = tvi.fetch_page(out, log, where, off)
            except (TimeoutError, hf.TooLarge, hf.BadQuery) as e:
                error = f'{type(e).__name__}: {str(e)[:150]}'
                break
            for j, r in results:
                total = j['num_rows_total']
                nbytes += j['_bytes']
                rev = r
                for row in j['rows']:
                    got[row.get('row_idx')] = row
            off += step
            if off >= total or not results[-1][0]['rows']:
                break
        complete = error is None and total is not None and len(got) == total
        if complete:
            for idx in sorted(got):
                rows_out.write(json.dumps({'sample': sample, **tvi.compact(got[idx], prefix)}) + '\n')
            rows_out.flush()
        win_out.write(json.dumps({'prefix': prefix, 'sample': sample, 'num_rows_total': total,
                                  'rows': len(got), 'bytes': nbytes, 'complete': complete,
                                  'error': error, 'revision': rev, 'at': hf.now_iso()}) + '\n')
        win_out.flush()
        if not complete:
            log.event('window incomplete', prefix=prefix, sample=sample, total=total, got=len(got), error=error)
            time.sleep(20)
        fetched += 1
        if fetched % 10 == 0:
            log.event('progress', windowsThisRun=fetched, done=len(done) + fetched, planned=len(todo))
    log.finish(windowsThisRun=fetched, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
