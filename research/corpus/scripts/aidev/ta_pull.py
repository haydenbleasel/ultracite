# The AIDev pull for the test-assertions topic (twentieth post): a seeded random sample of the
# commit-file rows in agent pull requests that touch a TypeScript or JavaScript test file.
#
# A window is every row whose commit sha starts with one three-hex-digit prefix and whose file name
# is a test's (`.test.`, `.spec.` or a `__tests__` folder, with a script extension). A sha is a hash, so a
# window is an equal-probability sample of commits. The order is seeded and windows are read until
# the deadline, so a run cut short is still a random sample.
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public datasets-server
# /filter endpoint, with no login and no token, through filenames_hf.py (request lock, 1.2 s
# spacing, retries, the 10 MB cap, the deadline) and tvi_pull.py (row format, page fetching).
#
# Outputs, in the output directory (never commit them; they hold patch text): ta-design.json,
# ta-sample.jsonl (one row per commit file), ta-windows.jsonl, log-ta-pull.json. Resumable:
# complete windows are skipped.
#
# Run: AIDEV_DEADLINE=<unix time> python3 -I ta_pull.py <out-dir>
import json
import os
import random
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402
import tvi_pull as tvi  # noqa: E402

SEED = 20261229
WINDOWS = 340
# the server refuses NOT, so snapshots are left out by naming the extensions
EXTS = ['ts', 'tsx', 'js', 'jsx', 'mts', 'mjs']
NAMES = [f'%{part}{ext}' for part in ('.test.', '.spec.', '/__tests__/%.') for ext in EXTS]
CLAUSE = '(' + ' OR '.join(f'"filename" ILIKE \'{x}\'' for x in NAMES) + ')'
CODE = re.compile(r'\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$', re.I)


def window_where(prefix):
    p = int(prefix, 16)
    hi = f' AND "sha" < \'{p + 1:03x}\'' if p < 4095 else ''
    return f'{CLAUSE} AND "sha" >= \'{prefix}\'{hi}'


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'ta-pull')
    todo = [f'{p:03x}' for p in random.Random(SEED).sample(range(4096), WINDOWS)]
    with open(os.path.join(out, 'ta-design.json'), 'w') as f:
        json.dump({'seed': SEED, 'unit': 'commit, by sha window', 'windowsPlanned': len(todo),
                   'names': NAMES, 'where': window_where('a3f'), 'order': todo}, f, indent=1)
    win_path = os.path.join(out, 'ta-windows.jsonl')
    done = set()
    if os.path.exists(win_path):
        for line in open(win_path):
            w = json.loads(line)
            if w['complete']:
                done.add(w['prefix'])
    rows_out = open(os.path.join(out, 'ta-sample.jsonl'), 'a')
    win_out = open(win_path, 'a')
    fetched, stopped = 0, None
    for prefix in todo:
        if prefix in done:
            continue
        if hf.past_deadline(20):
            stopped = 'deadline'
            break
        off, total, got, error, nbytes, rev = 0, None, {}, None, 0, None
        while True:
            try:
                results, step = tvi.fetch_page(out, log, window_where(prefix), off)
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
                row = tvi.compact(got[idx], prefix)
                if CODE.search(row['filename'] or ''):
                    rows_out.write(json.dumps(row) + '\n')
            rows_out.flush()
        win_out.write(json.dumps({'prefix': prefix, 'num_rows_total': total, 'rows': len(got),
                                  'bytes': nbytes, 'complete': complete, 'error': error,
                                  'revision': rev, 'at': hf.now_iso()}) + '\n')
        win_out.flush()
        if not complete:
            log.event('window incomplete', prefix=prefix, total=total, got=len(got), error=error)
            time.sleep(20)
        fetched += 1
        if fetched % 10 == 0:
            log.event('progress', windowsThisRun=fetched, done=len(done) + fetched, planned=len(todo))
    log.finish(windowsThisRun=fetched, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
