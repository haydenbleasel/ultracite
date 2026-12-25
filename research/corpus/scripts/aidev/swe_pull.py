# The AIDev pull for the swallowed-errors topic (eighteenth post): a seeded random sample of the
# commit-file rows in agent pull requests that touch TypeScript and whose patch mentions `catch`
# (a `catch` clause, `.catch(…)` or a word such as "catches"; swe-aidev.cjs parses the hunks).
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public
# datasets-server /filter endpoint, with no login and no token, through the shared helpers
# in filenames_hf.py (request lock, 1.2 s spacing, retries, the 10 MB cap, the deadline), and
# reuses tvi_pull.py's row format and page fetching.
#   1. Counts the TypeScript rows whose patch matches "patch" LIKE '%catch%'; if the server
#      doesn't answer within MAX_COUNT_WAIT seconds, estimates the count from one window.
#   2. Samples commits by their sha: random.Random(20261224).sample(range(4096), K) picks K
#      three-hex-digit sha prefixes (K = round(TARGET_ROWS / (rows / 4096)), at most 341 so a
#      larger target extends the same order), fetched in that order. For each prefix p it
#      fetches every matching row whose sha is in [p, p+1). A sha is a hash, so this is an
#      equal-probability sample of commits.
#   3. Keeps what tvi_pull.py's compact() keeps (no e-mail addresses, no pull request text).
#
# Outputs, in the output directory (never commit them; they hold patch text):
#   swe-counts.json, swe-design.json, swe-sample.jsonl, swe-windows.jsonl, log-swe-pull.json.
# Resumable: windows already complete in swe-windows.jsonl are skipped.
#
# Run: python3 -I swe_pull.py <out-dir>   (or set AIDEV_OUT)
#      AIDEV_DEADLINE=<unix time> stops it cleanly; TARGET_ROWS changes the sample size.
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402
import tvi_pull as tvi  # noqa: E402

SEED = 20261224
PATTERN = '"patch" LIKE \'%catch%\''
MAX_WINDOWS = 341
MAX_COUNT_WAIT = int(os.environ.get('MAX_COUNT_WAIT', '240'))


def window_where(prefix):
    p = int(prefix, 16)
    hi = f' AND "sha" < \'{p + 1:03x}\'' if p < 4095 else ''
    return f'{tvi.TS_CLAUSE} AND {PATTERN} AND "sha" >= \'{prefix}\'{hi}'


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'swe-pull')
    target = int(os.environ.get('TARGET_ROWS', '16000'))

    counts_path = os.path.join(out, 'swe-counts.json')
    counts = json.load(open(counts_path)) if os.path.exists(counts_path) else {}
    if 'pattern' not in counts:
        where = f'{tvi.TS_CLAUSE} AND {PATTERN}'
        try:
            j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, 0, 1, max_wait=MAX_COUNT_WAIT)
            counts['pattern'] = {'where': where, 'num_rows_total': j['num_rows_total'], 'revision': rev,
                                 'at': hf.now_iso()}
            log.event('count', what='pattern', total=j['num_rows_total'])
        except TimeoutError as e:
            counts['pattern'] = {'where': where, 'num_rows_total': None, 'error': str(e)[:200],
                                 'at': hf.now_iso()}
            log.event('pattern count timed out', error=str(e)[:200])
        json.dump(counts, open(counts_path, 'w'), indent=1)

    design_path = os.path.join(out, 'swe-design.json')
    design = json.load(open(design_path)) if os.path.exists(design_path) else None
    if design is None:
        total = counts['pattern'].get('num_rows_total')
        basis = 'pattern count'
        if not total:
            j, _ = hf.hf_filter(out, log, 'pr_commit_details', window_where('a3f'), 0, 1)
            total = j['num_rows_total'] * 4096
            basis = 'estimated from window a3f x 4096'
        design = {'seed': SEED, 'unit': 'commit, by sha window', 'patternRows': total,
                  'patternRowsBasis': basis,
                  'method': 'random.Random(seed).sample(range(4096), k) gives k three-hex-digit sha prefixes, '
                            'fetched in that order; each window is every TypeScript row (.ts .tsx .mts .cts, '
                            'any status) whose patch contains "catch" and whose sha is >= the prefix and '
                            '< the next prefix',
                  'whereTemplate': window_where('a3f')}
    k = min(MAX_WINDOWS, max(1, round(target / (design['patternRows'] / 4096))))
    order = [f'{p:03x}' for p in random.Random(SEED).sample(range(4096), k)]
    if design.get('order') and order[:len(design['order'])] != design['order'][:len(order)]:
        raise SystemExit('the extended order does not start with the fetched one')
    if len(order) >= len(design.get('order', [])):
        design.update({'targetRows': target, 'windows': k, 'windowFraction': k / 4096, 'order': order})
    json.dump(design, open(design_path, 'w'), indent=1)
    log.event('design', patternRows=design['patternRows'], windows=design['windows'])

    win_path = os.path.join(out, 'swe-windows.jsonl')
    done = set()
    if os.path.exists(win_path):
        for line in open(win_path):
            w = json.loads(line)
            if w['complete']:
                done.add(w['prefix'])
    rows_out = open(os.path.join(out, 'swe-sample.jsonl'), 'a')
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
                results, step = tvi.fetch_page(out, log, where, off)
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
                rows_out.write(json.dumps(tvi.compact(got[idx], prefix)) + '\n')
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
