# Item 3a of the filenames pull: every pr_commit_details row (any status) of a seeded subset
# of the pull requests in added-sample.jsonl, so the other files each PR touched are known.
#
# Reads hao-li/AIDev (config pr_commit_details, split train) through the public
# datasets-server /filter endpoint, with no login and no token. The subset is
# random.Random(20261206).sample(sorted distinct pr_ids, N_PRS) (default 1,500), fetched in
# that order, so a run cut short is still a random subset. One query per PR ("pr_id"=X),
# paging 100 rows at a time: an OR of 20 ids took 20 to 25 seconds a page, one id about 1.
# A PR stops at MAX_PR_ROWS rows (default 1,500) and is then marked incomplete.
# Keeps pr_id, sha, filename, status and the dataset row index only.
#
# Inputs, in the output directory: added-sample.jsonl.
# Outputs: pr-files.jsonl (one row per PR, commit and file), pr-files-prs.jsonl (one line
# per PR: num_rows_total, rows fetched, complete) and log-prfiles.json. Resumable: PRs
# already in pr-files-prs.jsonl are skipped.
#
# Run: python3 -I filenames_prfiles.py <out-dir>   (or set AIDEV_OUT)
#      AIDEV_DEADLINE=<unix time> stops it cleanly between pages.
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'prfiles')
    n_prs = int(os.environ.get('N_PRS', '1500'))
    max_rows = int(os.environ.get('MAX_PR_ROWS', '1500'))
    ids = set()
    with open(os.path.join(out, 'added-sample.jsonl')) as f:
        for line in f:
            ids.add(int(json.loads(line)['pr_id']))
    ids = sorted(ids)
    subset = random.Random(hf.SEED).sample(ids, min(n_prs, len(ids)))
    log.data['design'] = {'seed': hf.SEED, 'distinctPrsInSample': len(ids), 'subsetSize': len(subset),
                          'method': 'random.Random(seed).sample(sorted(distinct pr_id), n), fetched in that order',
                          'query': '"pr_id"=<id>', 'maxPrRows': max_rows}
    prs_path = os.path.join(out, 'pr-files-prs.jsonl')
    done = set()
    if os.path.exists(prs_path):
        for line in open(prs_path):
            done.add(json.loads(line)['pr_id'])
    rows_out = open(os.path.join(out, 'pr-files.jsonl'), 'a')
    prs_out = open(prs_path, 'a')
    stopped = None
    n = 0
    for pid in subset:
        if pid in done:
            continue
        if hf.past_deadline(20):
            stopped = 'deadline'
            break
        where = f'"pr_id"={pid}'
        off, total, got, complete, error, rev = 0, None, {}, False, None, None
        while True:
            if hf.past_deadline(10):
                error = 'deadline'
                break
            try:
                j, rev = hf.hf_filter(out, log, 'pr_commit_details', where, off, 100)
            except (TimeoutError, hf.TooLarge, hf.BadQuery) as e:
                error = f'{type(e).__name__}: {str(e)[:150]}'
                break
            total = j['num_rows_total']
            for r in j['rows']:
                x = r['row']
                got[r.get('row_idx')] = {'pr_id': x.get('pr_id'), 'sha': x.get('sha'), 'filename': x.get('filename'),
                                         'status': x.get('status'), 'rowIdx': r.get('row_idx')}
            off += 100
            if off >= total or not j['rows']:
                complete = len(got) == total
                break
            if len(got) >= max_rows:
                error = f'stopped at {max_rows} rows'
                break
        if error == 'deadline':
            stopped = 'deadline'
            break
        for idx in sorted(got):
            rows_out.write(json.dumps(got[idx]) + '\n')
        rows_out.flush()
        prs_out.write(json.dumps({'pr_id': pid, 'num_rows_total': total, 'fetched': len(got), 'complete': complete,
                                  'error': error, 'at': hf.now_iso(), 'revision': rev}) + '\n')
        prs_out.flush()
        n += 1
        if n % 25 == 0:
            log.event('progress', prsThisRun=n, prsDone=len(done) + n, of=len(subset))
    log.finish(prsThisRun=n, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
