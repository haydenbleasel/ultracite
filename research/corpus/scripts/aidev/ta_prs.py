# The AIDev pull_request rows for the pull requests in ta-sample.jsonl, in a seeded random order, so
# that a run cut short still labels a random sample. Pull requests that add a line starting a test
# come first; the others can't add a test. Everything else is as leq_prs.py does it: the public
# /filter endpoint, no login, and only id, agent, state, dates and repository URL are kept.
#
# Outputs: ta-prs.jsonl; `order` is the pull request's place in the order. Rows an earlier run
# fetched are reused.
#
# Run: AIDEV_DEADLINE=<unix time> python3 -I ta_prs.py <out-dir>
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

KEEP = ('id', 'number', 'agent', 'state', 'created_at', 'merged_at', 'repo_url', 'html_url')
BATCH = 25
STARTS = re.compile(r'^\+\s*(?:it|test)\b[\w.]*\s*[(`]')
SEED = '20261229'


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'ta-prs')
    everyone, adding = set(), set()
    with open(os.path.join(out, 'ta-sample.jsonl')) as f:
        for line in f:
            r = json.loads(line)
            everyone.add(int(r['pr_id']))
            merge = (r.get('messageFirstLine') or '').startswith('Merge')
            if r.get('patch') and not merge and any(STARTS.search(x) for x in r['patch'].split('\n')):
                adding.add(int(r['pr_id']))
    # by a hash of the id, so the order doesn't move when a later window adds pull requests
    ids = sorted(adding, key=lambda i: hashlib.sha256(f'{SEED}:{i}'.encode()).hexdigest())
    path = os.path.join(out, 'ta-prs.jsonl')
    have = {}
    if os.path.exists(path):
        for line in open(path):
            x = json.loads(line)
            have[int(x['id'])] = x
    todo = [i for i in ids if i not in have]
    log.event('start', distinct=len(everyone), adding=len(adding), todo=len(todo))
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
                f.write(json.dumps(got.get(i, {'id': i, 'missing': True})) + '\n')
            f.flush()
            log.data['revision'] = rev
            log.event('progress', done=k + len(batch), of=len(todo))
    log.finish(stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
