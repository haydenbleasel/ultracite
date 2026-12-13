# Optional check for the type-vs-interface pull: are the new type aliases and interfaces found in
# the sampled commits still added in each pull request's final diff on GitHub?
#
# Input, in the output directory: tvi-new-decls.jsonl, which tvi-aidev.cjs writes there (one line
# per new interface or object-literal alias: pr, repo, number, filename, name, kind).
# A pull request is checked when sha256("20261213:<pr id>") falls in the first FRACTION of the
# hash range (default 0.12), so the choice of each PR doesn't depend on which others were pulled
# and the step can be rerun as the pull grows (MAX_PRS, default 600, is only a safety cap).
# For each one it reads GET repos/<repo>/pulls/<number>/files (100 a page, at most 5 pages)
# through read-only `gh api --method GET`, and keeps only each file's status and the names of
# the interfaces and type aliases on its added lines (never the patch text).
#
# Output: tvi-finaldiff.jsonl (one line per PR; PRs already in it are skipped) and
# log-tvi-finaldiff.json.
#
# Run: python3 -I tvi_finaldiff.py <out-dir>   (or set AIDEV_OUT); AIDEV_DEADLINE stops it.
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

SEED = 20261213
FRACTION = float(os.environ.get('FRACTION', '0.12'))
MAX_PRS = int(os.environ.get('MAX_PRS', '600'))
DECL = re.compile(r'^\+\s*(?:export\s+)?(?:declare\s+)?(?:default\s+)?(interface|type)\s+([A-Za-z_$][\w$]*)')


def picked(pr):
    h = int(hashlib.sha256(f'{SEED}:{pr}'.encode()).hexdigest()[:8], 16)
    return h / 2 ** 32 < FRACTION, h


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'tvi-finaldiff')
    prs = {}
    for line in open(os.path.join(out, 'tvi-new-decls.jsonl')):
        d = json.loads(line)
        prs[d['pr']] = (d['repo'], d['number'])
    chosen = sorted((picked(p)[1], p) for p in prs if picked(p)[0])[:MAX_PRS]
    path = os.path.join(out, 'tvi-finaldiff.jsonl')
    have = set()
    if os.path.exists(path):
        for line in open(path):
            have.add(json.loads(line)['pr'])
    todo = [p for _, p in chosen if p not in have]
    log.event('start', prsWithNewDecls=len(prs), chosen=len(chosen), todo=len(todo))
    stopped = None
    with open(path, 'a') as f:
        for i, pr in enumerate(todo):
            if hf.past_deadline(15):
                stopped = 'deadline'
                break
            repo, number = prs[pr]
            files, error, pages = {}, None, 0
            for page in range(1, 6):
                try:
                    j, err = hf.gh_get(f'repos/{repo}/pulls/{number}/files?per_page=100&page={page}', log)
                except RuntimeError as e:
                    stopped = str(e)
                    break
                if err:
                    error = err
                    break
                pages += 1
                for x in j:
                    names = []
                    for line in (x.get('patch') or '').split('\n'):
                        m = DECL.match(line)
                        if m:
                            names.append([m.group(1), m.group(2)])
                    files[x['filename']] = {'status': x.get('status'), 'patch': 'patch' in x, 'decls': names}
                if len(j) < 100:
                    break
            if stopped:
                break
            f.write(json.dumps({'pr': pr, 'repo': repo, 'number': number, 'fraction': FRACTION, 'error': error, 'pages': pages,
                                'capped': pages == 5, 'files': files, 'at': hf.now_iso()}) + '\n')
            f.flush()
            if (i + 1) % 25 == 0:
                log.event('progress', done=i + 1, of=len(todo))
    log.finish(stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
