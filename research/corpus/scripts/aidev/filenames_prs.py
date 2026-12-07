# Item 2 of the filenames pull: the AIDev pull_request rows for the pull requests in a
# pulled file (by default added-sample.jsonl), plus any extra id lists given.
#
# Reads hao-li/AIDev (config pull_request, split train) through the public datasets-server
# /filter endpoint, with no login and no token, 50 ids per query (`"id"=a OR "id"=b ...`;
# the filter rejects `IN (...)`). Keeps only id, number, agent, state, created_at, merged_at,
# repo_url and html_url: never user, user_id, title or body. Ids the table doesn't have get
# {"id": ..., "missing": true}.
#
# Inputs, in the output directory: added-sample.jsonl and, if PR_SOURCES names them, other
# .jsonl files with a pr_id field (for example rename-candidates.jsonl).
# Outputs: prs.jsonl (appended; ids already in it are skipped; PR_OUT names another file)
# and log-prs.json (log-<PR_OUT stem>.json with PR_OUT).
#
# Run: python3 -I filenames_prs.py <out-dir>   (or set AIDEV_OUT)
#      PR_SOURCES=added-sample.jsonl,rename-candidates.jsonl to read several files.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

KEEP = ('id', 'number', 'agent', 'state', 'created_at', 'merged_at', 'repo_url', 'html_url')
BATCH = 50


def main():
    out = hf.out_dir()
    out_name = os.environ.get('PR_OUT', 'prs.jsonl')
    log = hf.StepLog(out, out_name.rsplit('.', 1)[0])
    sources = os.environ.get('PR_SOURCES', 'added-sample.jsonl').split(',')
    ids = set()
    for s in sources:
        with open(os.path.join(out, s)) as f:
            for line in f:
                pid = json.loads(line).get('pr_id')
                if pid is not None:
                    ids.add(int(pid))
    path = os.path.join(out, out_name)
    have = set()
    if os.path.exists(path):
        for line in open(path):
            have.add(int(json.loads(line)['id']))
    todo = sorted(ids - have)
    log.event('start', sources=sources, distinct=len(ids), todo=len(todo))
    log.data['queries']['example'] = ' OR '.join(f'"id"={i}' for i in todo[:2]) or None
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
                continue
            got = set()
            for r in j['rows']:
                x = r['row']
                rec = {key: x.get(key) for key in KEEP}
                rec['id'] = int(rec['id'])
                if rec['id'] in got:
                    continue
                got.add(rec['id'])
                f.write(json.dumps(rec) + '\n')
            for i in batch:
                if i not in got:
                    f.write(json.dumps({'id': i, 'missing': True}) + '\n')
            f.flush()
            log.data['revision'] = rev
            if (k // BATCH) % 10 == 0:
                log.event('progress', done=k + len(batch), of=len(todo))
    log.finish(stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
