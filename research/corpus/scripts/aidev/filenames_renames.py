# Item 4 of the filenames pull: case-only renames in AIDev agent pull requests.
#
# Phase "candidates" reads hao-li/AIDev (config pr_commit_details, split train) through the
# public datasets-server /filter endpoint, with no login and no token:
#   - counts rows with status 'renamed' per extension stratum (ILIKE '%.<ext>'), and in all;
#   - pulls rows with status 'renamed' and a JS/TS/framework extension whose commit message
#     matches ILIKE '%kebab%', '%lowercase%', '%casing%' or '%case%', and rows with status
#     'removed' for the first three patterns (at most MAX_MSG_PAGES pages of 100 per query,
#     page offsets drawn with random.Random(f'20261206:{label}') when there are more);
#   - pulls the renamed JS/TS/framework rows of RANDOM_WINDOWS seeded two-hex-digit sha
#     windows (random.Random('20261206:random-renamed')), for a base rate. Deep page offsets
#     into a large result take minutes a page on this server, so it samples by sha instead.
#   The dataset has no previous_filename, so none of these is a confirmed case-only rename.
#   Writes rename-counts.json and rename-candidates.jsonl (pr_id, sha, filename, status,
#   ext, foundBy, and the first 300 characters of the commit message, kept only here).
# Phase "select" first adds removed+added pairs in the same commit whose paths are equal
#   lower-cased, found in pr-files.jsonl and added-sample.jsonl (already pulled), to the
#   candidates as foundBy "pair". Then it picks up to N_COMMITS (default 300) commits with
#   random.Random(20261206): every pair commit first, then the commits found by the specific
#   message patterns (kebab, lowercase, casing), then '%case%', then random renamed rows,
#   and writes rename-selected.json. Run filenames_prs.py with PR_SOURCES=rename-candidates.jsonl
#   PR_OUT=rename-prs.jsonl before "fetch", so each commit's repository is known.
# Phase "fetch" calls read-only `gh api --method GET repos/{owner}/{repo}/commits/{sha}` per
#   selected commit and keeps, per file, filename, previous_filename and status. A pair is
#   case-only when the two paths are equal ignoring case but differ. Stops if the core rate
#   limit falls below 1,000. Writes renames.jsonl (appended; commits already in it are skipped).
# Each phase logs to log-renames-<phase>.json.
#
# Run: python3 -I filenames_renames.py <out-dir> candidates|select|fetch   (or AIDEV_OUT and
#      the phase as the only argument). AIDEV_DEADLINE=<unix time> stops it cleanly.
import collections
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

MSG_PATTERNS = ['%kebab%', '%lowercase%', '%casing%', '%case%']
MAX_MSG_PAGES = int(os.environ.get('MAX_MSG_PAGES', '4'))
RANDOM_WINDOWS = int(os.environ.get('RANDOM_WINDOWS', '2'))


def ext_clause():
    return '(' + ' OR '.join(f'"filename" ILIKE \'%.{e}\'' for e in hf.EXTS) + ')'


def args():
    a = [x for x in sys.argv[1:]]
    if len(a) == 2:
        return a[0], a[1]
    if len(a) == 1 and os.environ.get('AIDEV_OUT'):
        return os.environ['AIDEV_OUT'], a[0]
    raise SystemExit('usage: filenames_renames.py <out-dir> candidates|select|fetch')


def pull_pages(out, log, where, max_pages, rng, label):
    j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, 0, 100)
    total = j['num_rows_total']
    pages = math.ceil(total / 100)
    if pages <= max_pages:
        offs = list(range(0, pages * 100, 100))
    else:
        offs = sorted(o * 100 for o in rng.sample(range(pages), max_pages))
    rows, got_pages = [], []
    for off in offs:
        if hf.past_deadline(30):
            break
        try:
            jj = j if off == 0 else hf.hf_filter(out, log, 'pr_commit_details', where, off, 100)[0]
        except (TimeoutError, hf.TooLarge) as e:
            log.event('page failed', label=label, offset=off, error=str(e)[:150])
            continue
        got_pages.append(off)
        for r in jj['rows']:
            x = r['row']
            rows.append({'pr_id': x.get('pr_id'), 'sha': x.get('sha'), 'filename': x.get('filename'),
                         'status': x.get('status'), 'ext': hf.ext_of(x.get('filename') or ''),
                         'message': (x.get('message') or '')[:300], 'rowIdx': r.get('row_idx'),
                         'foundBy': label, 'pageOffset': off})
    return {'where': where, 'num_rows_total': total, 'pagesPlanned': offs, 'pagesFetched': got_pages,
            'rows': len(rows), 'revision': rev}, rows


def candidates(out):
    log = hf.StepLog(out, 'renames-candidates')
    path = os.path.join(out, 'rename-counts.json')
    counts = json.load(open(path)) if os.path.exists(path) else {'renamedPerExt': {}, 'queries': {}}
    for ext in hf.EXTS:
        if ext in counts['renamedPerExt']:
            continue
        w = f'"status"=\'renamed\' AND "filename" ILIKE \'%.{ext}\''
        j, rev = hf.hf_filter(out, log, 'pr_commit_details', w, 0, 1)
        counts['renamedPerExt'][ext] = {'where': w, 'num_rows_total': j['num_rows_total'], 'revision': rev}
        json.dump(counts, open(path, 'w'), indent=1)
    for label, w in [('renamedAll', '"status"=\'renamed\''), ('removedAll', '"status"=\'removed\''),
                     ('addedAll', '"status"=\'added\''), ('renamedJs', f'"status"=\'renamed\' AND {ext_clause()}'),
                     ('removedJs', f'"status"=\'removed\' AND {ext_clause()}')]:
        if label in counts['queries']:
            continue
        try:
            j, rev = hf.hf_filter(out, log, 'pr_commit_details', w, 0, 1)
            counts['queries'][label] = {'where': w, 'num_rows_total': j['num_rows_total']}
        except hf.BadQuery as e:
            counts['queries'][label] = {'where': w, 'error': str(e)}
        json.dump(counts, open(path, 'w'), indent=1)

    cand_path = os.path.join(out, 'rename-candidates.jsonl')
    f = open(cand_path, 'a')
    msg_counts = counts.setdefault('messageQueries', {})
    for status in ('renamed', 'removed'):
        for pat in MSG_PATTERNS:
            if status == 'removed' and pat == '%case%':
                continue
            label = f'message-{status}-{pat.strip("%")}'
            if label in msg_counts and 'error' not in msg_counts[label]:
                continue
            if hf.past_deadline(60):
                break
            w = f'"status"=\'{status}\' AND {ext_clause()} AND "message" ILIKE \'{pat}\''
            try:
                meta, rows = pull_pages(out, log, w, MAX_MSG_PAGES, random.Random(f'{hf.SEED}:{label}'), label)
            except (hf.BadQuery, TimeoutError) as e:
                msg_counts[label] = {'where': w, 'error': str(e)[:200]}
                json.dump(counts, open(path, 'w'), indent=1)
                log.event('query failed', label=label, error=str(e)[:200])
                continue
            for r in rows:
                f.write(json.dumps(r) + '\n')
            f.flush()
            msg_counts[label] = meta
            json.dump(counts, open(path, 'w'), indent=1)
            log.event('message query', label=label, total=meta['num_rows_total'], rows=len(rows))
    if 'randomRenamed' not in counts and not hf.past_deadline(60):
        prefixes = random.Random(f'{hf.SEED}:random-renamed').sample(range(256), RANDOM_WINDOWS)
        metas = []
        for p in prefixes:
            hi = f' AND "sha" < \'{p + 1:02x}\'' if p < 255 else ''
            w = f'"status"=\'renamed\' AND {ext_clause()} AND "sha" >= \'{p:02x}\'{hi}'
            meta, rows = pull_pages(out, log, w, 1000, random.Random(hf.SEED), 'random-renamed')
            for r in rows:
                r.pop('message', None)
                r['shaWindow'] = f'{p:02x}'
                f.write(json.dumps(r) + '\n')
            f.flush()
            metas.append(meta)
            log.event('random renamed window', prefix=f'{p:02x}', total=meta['num_rows_total'], rows=len(rows))
        counts['randomRenamed'] = {'windows': [f'{p:02x}' for p in prefixes], 'queries': metas}
        json.dump(counts, open(path, 'w'), indent=1)

    f.close()
    log.finish()


def add_pairs(out, log):
    # removed+added pairs in the same commit whose paths are equal lower-cased, in the rows
    # already pulled (pr-files.jsonl and added-sample.jsonl); written once, as foundBy "pair".
    path = os.path.join(out, 'rename-counts.json')
    counts = json.load(open(path))
    cand_path = os.path.join(out, 'rename-candidates.jsonl')
    if 'pairsFromPulledRows' in counts:
        return
    by_commit = collections.defaultdict(list)
    for name in ('pr-files.jsonl', 'added-sample.jsonl'):
        p = os.path.join(out, name)
        if os.path.exists(p):
            for line in open(p):
                r = json.loads(line)
                by_commit[(r['pr_id'], r['sha'])].append((r['filename'], r['status']))
    pairs = 0
    with open(cand_path, 'a') as f:
        for (pid, sha), files in sorted(by_commit.items()):
            removed = {fn.lower(): fn for fn, st in files if st == 'removed'}
            for fn, st in sorted(set(files)):
                if st == 'added' and fn.lower() in removed and removed[fn.lower()] != fn:
                    pairs += 1
                    f.write(json.dumps({'pr_id': pid, 'sha': sha, 'filename': fn, 'status': 'added',
                                        'removedAs': removed[fn.lower()], 'ext': hf.ext_of(fn),
                                        'foundBy': 'pair'}) + '\n')
    counts['pairsFromPulledRows'] = {'commitsScanned': len(by_commit), 'pairs': pairs}
    json.dump(counts, open(path, 'w'), indent=1)
    log.event('pairs', commitsScanned=len(by_commit), pairs=pairs)


def select(out):
    log = hf.StepLog(out, 'renames-select')
    add_pairs(out, log)
    n = int(os.environ.get('N_COMMITS', '300'))
    rng = random.Random(hf.SEED)
    classes = collections.defaultdict(set)
    for line in open(os.path.join(out, 'rename-candidates.jsonl')):
        r = json.loads(line)
        fb = r['foundBy']
        if fb == 'pair':
            cls = 'pair'
        elif fb.startswith('message-') and not fb.endswith('-case'):
            cls = 'message-specific'
        elif fb.startswith('message-'):
            cls = 'message-case'
        else:
            cls = 'random-renamed'
        classes[cls].add((r['pr_id'], r['sha']))
    quotas = [('pair', n), ('message-specific', 110), ('message-case', 90), ('random-renamed', n)]
    chosen, seen = [], set()
    for cls, q in quotas:
        pool = sorted(classes.get(cls, set()) - seen)
        room = min(q, n - len(chosen), len(pool))
        pick = rng.sample(pool, room) if room > 0 else []
        for c in pick:
            seen.add(c)
            chosen.append({'pr_id': c[0], 'sha': c[1], 'class': cls})
    summary = {cls: len(v) for cls, v in classes.items()}
    json.dump({'seed': hf.SEED, 'quotas': quotas, 'commitsPerClass': summary, 'selected': chosen},
              open(os.path.join(out, 'rename-selected.json'), 'w'), indent=1)
    log.finish(commitsPerClass=summary, selected=len(chosen))


def fetch(out):
    log = hf.StepLog(out, 'renames-fetch')
    sel = json.load(open(os.path.join(out, 'rename-selected.json')))['selected']
    repos = {}
    for name in ('prs.jsonl', 'rename-prs.jsonl'):
        if not os.path.exists(os.path.join(out, name)):
            continue
        for line in open(os.path.join(out, name)):
            p = json.loads(line)
            if p.get('repo_url'):
                repos[int(p['id'])] = p['repo_url'].split('/repos/', 1)[-1]
    found = collections.defaultdict(set)
    ds_files = collections.defaultdict(set)
    for line in open(os.path.join(out, 'rename-candidates.jsonl')):
        r = json.loads(line)
        found[(r['pr_id'], r['sha'])].add(r['foundBy'])
        ds_files[(r['pr_id'], r['sha'])].add((r['filename'], r['status']))
    path = os.path.join(out, 'renames.jsonl')
    done = set()
    if os.path.exists(path):
        for line in open(path):
            r = json.loads(line)
            done.add((r['pr_id'], r['sha']))
    stopped = None
    n = 0
    with open(path, 'a') as f:
        for s in sel:
            key = (s['pr_id'], s['sha'])
            if key in done:
                continue
            if hf.past_deadline(20):
                stopped = 'deadline'
                break
            rec = {'pr_id': s['pr_id'], 'sha': s['sha'], 'class': s['class'], 'foundBy': sorted(found[key]),
                   'datasetRows': sorted([list(x) for x in ds_files[key]])[:50]}
            repo = repos.get(int(s['pr_id']))
            if not repo:
                rec['error'] = 'no repo_url for this pr_id in pull_request'
            else:
                rec['repo'] = repo
                try:
                    j, err = hf.gh_get(f'repos/{repo}/commits/{s["sha"]}', log)
                except RuntimeError as e:
                    stopped = str(e)
                    break
                if err:
                    rec['error'] = err
                else:
                    files = [{'filename': x.get('filename'), 'previous_filename': x.get('previous_filename'),
                              'status': x.get('status')} for x in j.get('files', [])]
                    rec['files'] = files
                    rec['nFiles'] = len(files)
                    case_only = []
                    for x in files:
                        a, b = x['previous_filename'], x['filename']
                        if x['status'] == 'renamed' and a and a != b and a.lower() == b.lower():
                            case_only.append({'from': a, 'to': b, 'kind': 'renamed'})
                    removed = {x['filename'].lower(): x['filename'] for x in files if x['status'] == 'removed'}
                    for x in files:
                        lo = x['filename'].lower()
                        if x['status'] == 'added' and lo in removed and removed[lo] != x['filename']:
                            case_only.append({'from': removed[lo], 'to': x['filename'], 'kind': 'removed+added'})
                    rec['caseOnly'] = case_only
            f.write(json.dumps(rec) + '\n')
            f.flush()
            n += 1
            if n % 25 == 0:
                log.event('progress', fetched=n)
    log.finish(fetchedThisRun=n, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    out_dir, phase = args()
    os.makedirs(out_dir, exist_ok=True)
    {'candidates': candidates, 'select': select, 'fetch': fetch}[phase](out_dir)
