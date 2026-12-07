# Item 1 of the filenames pull: a seeded random sample of the JS/TS/framework files that
# AIDev agent pull requests added.
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public
# datasets-server /filter endpoint, with no login and no token.
#   1. Counts rows with status 'added' per extension stratum (ts tsx js jsx mjs cjs mts cts
#      vue svelte astro), both case-insensitively (ILIKE) and with a lower-case-only LIKE, so
#      upper-case spellings can be told apart.
#   2. Samples commits by their sha: random.Random(20261206).sample(range(4096), K) picks K
#      three-hex-digit sha prefixes (K = round(TARGET_ROWS / (rows / 4096)), TARGET_ROWS
#      default 25,000), in that random order. For each prefix p it fetches, 100 rows a page,
#      every added row of the 11 extensions whose sha is in [p, p+1):
#        "status"='added' AND ("filename" ILIKE '%.ts' OR ...) AND "sha" >= 'a3f' AND "sha" < 'a40'
#      A sha is a hash, so this is an equal-probability sample of commits (every JS/TS file
#      each sampled commit added), and it is proportional to each stratum's row count in
#      expectation. Page offsets into the per-extension result were the first design, but a
#      deep offset took 2 to 3 minutes a page (measured 6 Dec 2026), so ~250 pages would
#      have taken about 10 hours; a sha window answers in 1 to 4 seconds.
#   3. Drops the patch, author, committer and message, and keeps exportNames (names in
#      `export [default] [async] function|class|const X` lines among the patch's added lines,
#      at most 10) and hasJsx (an added line contains `</` or `/>`).
#
# Outputs, in the output directory: added-counts.json, added-design.json,
# added-sample.jsonl (one row per added file), added-windows.jsonl (one line per fetched
# sha window: rows expected and got, pages, bytes) and log-added.json. Resumable: windows
# already in added-windows.jsonl are skipped.
#
# Run: python3 -I filenames_added.py <out-dir>   (or set AIDEV_OUT)
#      AIDEV_DEADLINE=<unix time> stops it cleanly; TARGET_ROWS changes the sample size.
import json
import os
import random
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

EXPORT_RE = re.compile(
    r'^\+\s*export\s+(?:default\s+)?(?:async\s+)?(?:function\s*\*?\s*|class\s+|const\s+|abstract\s+class\s+)([A-Za-z_$][\w$]*)')


EXT_CLAUSE = '(' + ' OR '.join(f'"filename" ILIKE \'%.{e}\'' for e in hf.EXTS) + ')'


def window_where(prefix):
    p = int(prefix, 16)
    hi = f' AND "sha" < \'{p + 1:03x}\'' if p < 4095 else ''
    return f'"status"=\'added\' AND {EXT_CLAUSE} AND "sha" >= \'{prefix}\'{hi}'


def where_ci(ext):
    return f'"status"=\'added\' AND "filename" ILIKE \'%.{ext}\''


def where_lc(ext):
    return f'"status"=\'added\' AND "filename" LIKE \'%.{ext}\''


def derive(patch):
    names, jsx = [], False
    for line in patch.split('\n'):
        if not line.startswith('+'):
            continue
        if not jsx and ('</' in line or '/>' in line):
            jsx = True
        if len(names) < 10:
            m = EXPORT_RE.match(line)
            if m and m.group(1) not in names:
                names.append(m.group(1))
    return names, jsx


def compact(row, prefix, idx):
    r = row['row']
    ext = hf.ext_of(r.get('filename') or '')
    patch = r.get('patch')
    truncated = 'patch' in (row.get('truncated_cells') or [])
    names, jsx = derive(patch) if patch else ([], False)
    return {
        'rowIdx': row.get('row_idx'), 'sha': r.get('sha'), 'pr_id': r.get('pr_id'),
        'filename': r.get('filename'), 'status': r.get('status'),
        'additions': int(r['additions']) if r.get('additions') is not None else None,
        'deletions': int(r['deletions']) if r.get('deletions') is not None else None,
        'stratum': ext, 'shaWindow': prefix,
        'patch': 'missing' if not patch else ('truncated' if truncated else 'ok'),
        'exportNames': names, 'hasJsx': jsx,
    }


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'added')
    target = int(os.environ.get('TARGET_ROWS', '25000'))

    counts_path = os.path.join(out, 'added-counts.json')
    counts = json.load(open(counts_path)) if os.path.exists(counts_path) else {}
    for ext in hf.EXTS:
        if ext in counts:
            continue
        j, rev = hf.hf_filter(out, log, 'pr_commit_details', where_ci(ext), 0, 1)
        j2, _ = hf.hf_filter(out, log, 'pr_commit_details', where_lc(ext), 0, 1)
        counts[ext] = {'whereSampled': where_ci(ext), 'num_rows_total': j['num_rows_total'],
                       'whereLowerCaseOnly': where_lc(ext), 'num_rows_total_lowercase_only': j2['num_rows_total'],
                       'partial': j.get('partial'), 'revision': rev, 'at': hf.now_iso()}
        json.dump(counts, open(counts_path, 'w'), indent=1)
        log.event('count', ext=ext, total=j['num_rows_total'], lowercase=j2['num_rows_total'])
    log.data['queries']['counts'] = {e: c['whereSampled'] for e, c in counts.items()}

    design_path = os.path.join(out, 'added-design.json')
    total = sum(c['num_rows_total'] for c in counts.values())
    if os.path.exists(design_path):
        design = json.load(open(design_path))
    else:
        k = round(target / (total / 4096))
        prefixes = random.Random(hf.SEED).sample(range(4096), k)
        design = {'seed': hf.SEED, 'unit': 'commit, by sha window', 'targetRows': target,
                  'totalRowsInStrata': total, 'windows': k, 'windowFraction': k / 4096,
                  'expectedRowsPerStratum': {e: round(c['num_rows_total'] * k / 4096, 1) for e, c in counts.items()},
                  'method': 'random.Random(seed).sample(range(4096), k) gives k three-hex-digit sha prefixes, '
                            'fetched in that order; each window is every added row of the 11 extensions '
                            'whose sha is >= the prefix and < the next prefix',
                  'whereTemplate': window_where('a3f'),
                  'order': [f'{p:03x}' for p in prefixes]}
        json.dump(design, open(design_path, 'w'), indent=1)
        log.event('design', totalRows=total, windows=k)

    win_path = os.path.join(out, 'added-windows.jsonl')
    done = set()
    if os.path.exists(win_path):
        for line in open(win_path):
            w = json.loads(line)
            if w['complete']:
                done.add(w['prefix'])
    rows_out = open(os.path.join(out, 'added-sample.jsonl'), 'a')
    win_out = open(win_path, 'a')
    fetched = 0
    stopped = None
    for prefix in design['order']:
        if prefix in done:
            continue
        if hf.past_deadline(20):
            stopped = 'deadline'
            break
        where = window_where(prefix)
        off, n_total, got, error, nbytes, rev = 0, None, {}, None, 0, None
        while True:
            try:
                j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, off, 100)
            except (TimeoutError, hf.TooLarge, hf.BadQuery) as e:
                error = f'{type(e).__name__}: {str(e)[:150]}'
                break
            n_total = j['num_rows_total']
            nbytes += j['_bytes']
            for row in j['rows']:
                got[row.get('row_idx')] = row
            off += 100
            if off >= n_total or not j['rows']:
                break
        complete = error is None and n_total is not None and len(got) == n_total
        if complete:
            for idx in sorted(got):
                rows_out.write(json.dumps(compact(got[idx], prefix, idx)) + '\n')
            rows_out.flush()
        win_out.write(json.dumps({'prefix': prefix, 'num_rows_total': n_total, 'rows': len(got),
                                  'pages': off // 100, 'bytes': nbytes, 'complete': complete, 'error': error,
                                  'revision': rev, 'at': hf.now_iso()}) + '\n')
        win_out.flush()
        if not complete:
            log.event('window incomplete', prefix=prefix, total=n_total, got=len(got), error=error)
        fetched += 1
        if fetched % 10 == 0:
            log.event('progress', windowsThisRun=fetched, windowsDone=len(done) + fetched, planned=len(design['order']))
    log.finish(windowsThisRun=fetched, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
