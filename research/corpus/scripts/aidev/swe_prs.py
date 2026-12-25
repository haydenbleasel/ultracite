# The AIDev pull_request rows for the pull requests in swe-sample.jsonl, in a seeded random order, so
# that a run cut short by its deadline still holds a random sample (filenames_prs.py goes by
# ascending id, which is oldest first). Everything else is as filenames_prs.py does it: the public
# /filter endpoint, no login, and only id, agent, state, dates and repository URL are kept.
#
# Outputs: swe-prs.jsonl; `order` is the pull request's place in the random order. Rows an earlier
# run fetched are reused.
#
# Run: AIDEV_DEADLINE=<unix time> python3 -I swe_prs.py <out-dir>
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

KEEP = ('id', 'number', 'agent', 'state', 'created_at', 'merged_at', 'repo_url', 'html_url')
BATCH = 50
SEED = 20261224


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'swe-prs')
    with open(os.path.join(out, 'swe-sample.jsonl')) as f:
        ids = sorted({int(json.loads(line)['pr_id']) for line in f})
    random.Random(SEED).shuffle(ids)
    order = {i: n for n, i in enumerate(ids)}
    path = os.path.join(out, 'swe-prs.jsonl')
    have = {}
    if os.path.exists(path):
        for line in open(path):
            x = json.loads(line)
            have[int(x['id'])] = x
    with open(path, 'w') as f:
        for i, x in have.items():
            f.write(json.dumps({**x, 'order': order.get(i)}) + '\n')
    todo = [i for i in ids if i not in have]
    log.event('start', distinct=len(ids), todo=len(todo))
    stopped = None
    with open(path, 'a') as f:
        for k in range(0, len(todo), BATCH):
            if hf.past_deadline(30):
                stopped = 'deadline'
                break
            batch = todo[k:k + BATCH]
            where = ' OR '.join(f'"id"={i}' for i in batch)
            try:
                j, rev = hf.hf_filter(out, log, 'pull_request', where, 0, 100)
            except TimeoutError as e:
                log.event('batch failed', first=batch[0], error=str(e)[:200])
                stopped = 'batch failed'
                break
            got = {}
            for r in j['rows']:
                rec = {key: r['row'].get(key) for key in KEEP}
                rec['id'] = int(rec['id'])
                got.setdefault(rec['id'], rec)
            for i in batch:
                f.write(json.dumps({**got.get(i, {'id': i, 'missing': True}), 'order': order[i]}) + '\n')
            f.flush()
            log.data['revision'] = rev
            log.event('progress', done=k + len(batch), of=len(todo))
    log.finish(stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
