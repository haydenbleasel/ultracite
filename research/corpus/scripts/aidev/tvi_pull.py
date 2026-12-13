# The AIDev pull for the type-vs-interface topic (seventeenth post): a seeded random sample
# of the commit-file rows in agent pull requests that touch TypeScript and whose patch
# mentions `interface ` or `type `.
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public
# datasets-server /filter endpoint, with no login and no token, through the shared helpers
# in filenames_hf.py (request lock, 1.2 s spacing, retries, the 10 MB cap, the deadline).
#   1. Counts the TypeScript rows (.ts .tsx .mts .cts, any status, ILIKE) and, if the server
#      answers within MAX_COUNT_WAIT seconds, the TypeScript rows whose patch matches
#        ("patch" LIKE '%interface %' OR "patch" LIKE '%type %')
#      Both patterns, so that the sample doesn't favour either kind of declaration.
#   2. Samples commits by their sha, as filenames_added.py does:
#      random.Random(20261213).sample(range(4096), K) picks K three-hex-digit sha prefixes
#      (K = round(TARGET_ROWS / (rows / 4096)), TARGET_ROWS default 20,000; if the pattern
#      count timed out, rows is estimated from the first window), fetched in that order. For
#      each prefix p it fetches, 100 rows a page, every TypeScript row matching the pattern
#      whose sha is in [p, p+1). A sha is a hash, so this is an equal-probability sample of
#      commits: every matching TypeScript file of each sampled commit.
#   3. Keeps rowIdx, sha, pr_id, filename, status, additions, deletions, the patch (needed to
#      parse the declarations), the commit's author and committer names, the first line of
#      its message and two flags from the rest of it (an agent's co-author trailer or
#      "Generated with" line). Drops everything else.
#
# Outputs, in the output directory (never commit them; they hold patch text):
#   tvi-counts.json, tvi-design.json, tvi-sample.jsonl (one row per commit file),
#   tvi-windows.jsonl (one line per fetched sha window), log-tvi-pull.json.
# Resumable: windows already complete in tvi-windows.jsonl are skipped.
#
# Run: python3 -I tvi_pull.py <out-dir>   (or set AIDEV_OUT)
#      AIDEV_DEADLINE=<unix time> stops it cleanly; TARGET_ROWS changes the sample size.
import json
import os
import random
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

SEED = 20261213
TS_EXTS = ['ts', 'tsx', 'mts', 'cts']
TS_CLAUSE = '(' + ' OR '.join(f'"filename" ILIKE \'%.{e}\'' for e in TS_EXTS) + ')'
PATTERN = '("patch" LIKE \'%interface %\' OR "patch" LIKE \'%type %\')'
MAX_COUNT_WAIT = int(os.environ.get('MAX_COUNT_WAIT', '300'))

SIGNATURES = [
    ('Claude Code', re.compile(r'Co-Authored-By:\s*Claude|Generated with \[?Claude Code', re.I)),
    ('Cursor', re.compile(r'Co-authored-by:\s*Cursor', re.I)),
    ('Codex', re.compile(r'Co-authored-by:\s*(?:OpenAI )?Codex', re.I)),
    ('Copilot', re.compile(r'Co-authored-by:\s*(?:copilot-swe-agent|Copilot)', re.I)),
    ('Devin', re.compile(r'Co-authored-by:\s*Devin', re.I)),
]


def window_where(prefix):
    p = int(prefix, 16)
    hi = f' AND "sha" < \'{p + 1:03x}\'' if p < 4095 else ''
    return f'{TS_CLAUSE} AND {PATTERN} AND "sha" >= \'{prefix}\'{hi}'


def compact(row, prefix):
    r = row['row']
    patch = r.get('patch')
    truncated = 'patch' in (row.get('truncated_cells') or [])
    msg = r.get('message') or ''
    sigs = [name for name, rx in SIGNATURES if rx.search(msg)]
    return {
        'rowIdx': row.get('row_idx'), 'sha': r.get('sha'), 'pr_id': r.get('pr_id'),
        'filename': r.get('filename'), 'status': r.get('status'),
        'additions': int(r['additions']) if r.get('additions') is not None else None,
        'deletions': int(r['deletions']) if r.get('deletions') is not None else None,
        'author': r.get('author'), 'committer': r.get('committer'),
        'messageFirstLine': msg.split('\n', 1)[0][:200], 'signatures': sigs,
        'shaWindow': prefix,
        'patchState': 'missing' if not patch else ('truncated' if truncated else 'ok'),
        'patch': patch if patch and not truncated else None,
    }


def fetch_page(out, log, where, off):
    # 100 rows a page; a page over the 10 MB cap is fetched again in pages of 20
    try:
        j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, off, 100)
        return [(j, rev)], 100
    except hf.TooLarge:
        log.event('page too large, splitting', offset=off)
        pages = []
        for sub in range(off, off + 100, 20):
            j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, sub, 20)
            pages.append((j, rev))
            if sub + 20 >= j['num_rows_total']:
                break
        return pages, 100


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'tvi-pull')
    target = int(os.environ.get('TARGET_ROWS', '20000'))

    counts_path = os.path.join(out, 'tvi-counts.json')
    counts = json.load(open(counts_path)) if os.path.exists(counts_path) else {}
    if 'typescript' not in counts:
        j, rev = hf.hf_filter(out, log, 'pr_commit_details', TS_CLAUSE, 0, 1)
        counts['typescript'] = {'where': TS_CLAUSE, 'num_rows_total': j['num_rows_total'],
                                'partial': j.get('partial'), 'revision': rev, 'at': hf.now_iso()}
        json.dump(counts, open(counts_path, 'w'), indent=1)
        log.event('count', what='typescript', total=j['num_rows_total'])
    if 'pattern' not in counts:
        where = f'{TS_CLAUSE} AND {PATTERN}'
        try:
            j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, 0, 1, max_wait=MAX_COUNT_WAIT)
            counts['pattern'] = {'where': where, 'num_rows_total': j['num_rows_total'],
                                 'partial': j.get('partial'), 'revision': rev, 'at': hf.now_iso()}
            log.event('count', what='pattern', total=j['num_rows_total'])
        except TimeoutError as e:
            counts['pattern'] = {'where': where, 'num_rows_total': None, 'error': str(e)[:200],
                                 'at': hf.now_iso()}
            log.event('pattern count timed out', error=str(e)[:200])
        json.dump(counts, open(counts_path, 'w'), indent=1)

    design_path = os.path.join(out, 'tvi-design.json')
    if os.path.exists(design_path):
        design = json.load(open(design_path))
        # A larger TARGET_ROWS extends the same seeded order: for k up to 341 random.sample
        # picks indices one at a time (it switches to a pool above that, for n = 4096), so the
        # first k prefixes of a larger sample are the k already fetched. Checked before extending.
        k = max(1, round(target / (design['patternRows'] / 4096)))
        if k > design['windows']:
            order = [f'{p:03x}' for p in random.Random(design['seed']).sample(range(4096), k)]
            if order[:design['windows']] != design['order']:
                raise SystemExit('the extended order does not start with the fetched one')
            design.setdefault('extensions', []).append(
                {'at': hf.now_iso(), 'fromWindows': design['windows'], 'toWindows': k, 'targetRows': target})
            design.update({'targetRows': target, 'windows': k, 'windowFraction': k / 4096, 'order': order})
            json.dump(design, open(design_path, 'w'), indent=1)
            log.event('design extended', windows=k)
    else:
        total = counts['pattern'].get('num_rows_total')
        basis = 'pattern count'
        if not total:
            j, _ = hf.hf_filter(out, log, 'pr_commit_details', window_where('a3f'), 0, 1)
            total = j['num_rows_total'] * 4096
            basis = 'estimated from window a3f x 4096'
        k = max(1, round(target / (total / 4096)))
        prefixes = random.Random(SEED).sample(range(4096), k)
        design = {'seed': SEED, 'unit': 'commit, by sha window', 'targetRows': target,
                  'patternRows': total, 'patternRowsBasis': basis, 'windows': k,
                  'windowFraction': k / 4096,
                  'method': 'random.Random(seed).sample(range(4096), k) gives k three-hex-digit sha prefixes, '
                            'fetched in that order; each window is every TypeScript row (.ts .tsx .mts .cts, '
                            'any status) whose patch contains "interface " or "type " and whose sha is >= the '
                            'prefix and < the next prefix',
                  'whereTemplate': window_where('a3f'),
                  'order': [f'{p:03x}' for p in prefixes]}
        json.dump(design, open(design_path, 'w'), indent=1)
        log.event('design', patternRows=total, windows=k)

    win_path = os.path.join(out, 'tvi-windows.jsonl')
    done = set()
    if os.path.exists(win_path):
        for line in open(win_path):
            w = json.loads(line)
            if w['complete']:
                done.add(w['prefix'])
    rows_out = open(os.path.join(out, 'tvi-sample.jsonl'), 'a')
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
        off, n_total, got, error, nbytes, rev, pages = 0, None, {}, None, 0, None, 0
        while True:
            try:
                results, step = fetch_page(out, log, where, off)
            except (TimeoutError, hf.TooLarge, hf.BadQuery) as e:
                error = f'{type(e).__name__}: {str(e)[:150]}'
                break
            for j, r in results:
                n_total = j['num_rows_total']
                nbytes += j['_bytes']
                rev = r
                pages += 1
                for row in j['rows']:
                    got[row.get('row_idx')] = row
            off += step
            if off >= n_total or not results[-1][0]['rows']:
                break
        complete = error is None and n_total is not None and len(got) == n_total
        if complete:
            for idx in sorted(got):
                rows_out.write(json.dumps(compact(got[idx], prefix)) + '\n')
            rows_out.flush()
        win_out.write(json.dumps({'prefix': prefix, 'num_rows_total': n_total, 'rows': len(got),
                                  'pages': pages, 'bytes': nbytes, 'complete': complete, 'error': error,
                                  'revision': rev, 'at': hf.now_iso()}) + '\n')
        win_out.flush()
        if not complete:
            log.event('window incomplete', prefix=prefix, total=n_total, got=len(got), error=error)
        fetched += 1
        if fetched % 10 == 0:
            log.event('progress', windowsThisRun=fetched, windowsDone=len(done) + fetched,
                      planned=len(design['order']))
    log.data['queries']['window'] = design['whereTemplate']
    log.finish(windowsThisRun=fetched, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
