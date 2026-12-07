# Item 3b of the filenames pull: what was already in the directory an agent added a file to,
# for added files whose directory no other file in the PR's rows shares.
#
# Eligible files: rows of added-sample.jsonl whose PR was fetched completely into
# pr-files.jsonl (see pr-files-prs.jsonl) and whose directory holds no other filename in
# that PR's pr-files rows (any commit, any status). A seeded subsample
# (random.Random(20261206).sample over the eligible rows sorted by pr_id, sha, filename;
# N_FILES, default 300) is looked up with read-only gh calls:
#   gh api --method GET repos/{owner}/{repo}/commits/{sha}?per_page=1   -> parents[0].sha
#   gh api --method GET "repos/{owner}/{repo}/contents/{dir}?ref={parent}"
# keeping only each entry's name and type. A 404 on the listing means the directory did not
# exist before the commit. Errors are recorded with their reason, and the step stops if the
# core rate limit falls below 1,000. Owner and repository come from prs.jsonl.
#
# ELIGIBILITY=github is the fallback used on 6 Dec 2026, when the datasets-server was too slow
# to fetch pr-files for more than a few dozen PRs: it walks the added-sample rows in a
# seeded order (random.Random(20261206).shuffle of the rows sorted by pr_id, sha, filename)
# and judges eligibility from the PR's file list on GitHub instead
# (gh api --method GET repos/{owner}/{repo}/pulls/{number}/files?per_page=100, at most 3
# pages; the PR's final diff, not its per-commit rows), until N_FILES files are eligible.
# A file must itself be in that list with status "added": about two thirds of the sampled
# added rows are not in their PR's final diff (commits merged in from the base branch, or
# files removed again), and a missing file would pass the directory test trivially.
# Those file lists are kept in pr-files-gh.jsonl (pr_id, filename, status, previous_filename).
# Picking stops LISTING_RESERVE seconds (default 480) before AIDEV_DEADLINE, to leave time
# for the listings.
#
# Inputs, in the output directory: added-sample.jsonl, pr-files.jsonl, pr-files-prs.jsonl,
# prs.jsonl. Outputs: dir-listings.jsonl (appended; files already in it are skipped),
# dirs-design.json and log-dirs.json.
#
# Run: python3 -I filenames_dirs.py <out-dir>   (or set AIDEV_OUT)
#      AIDEV_DEADLINE=<unix time> stops it cleanly.
import collections
import json
import os
import posixpath
import random
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402


def gh_pr_files(repo, number, log):
    files = []
    for page in (1, 2, 3):
        j, err = hf.gh_get(f'repos/{repo}/pulls/{number}/files?per_page=100&page={page}', log)
        if err:
            return files, err
        files += [{'filename': x.get('filename'), 'status': x.get('status'),
                   'previous_filename': x.get('previous_filename')} for x in j]
        if len(j) < 100:
            return files, None
    return files, 'stopped at 300 files'


def pick_github(out, log, n_files, prs):
    rows = []
    for line in open(os.path.join(out, 'added-sample.jsonl')):
        r = json.loads(line)
        rows.append((r['pr_id'], r['sha'], r['filename']))
    rows = sorted(set(rows))
    random.Random(hf.SEED).shuffle(rows)
    cache_path = os.path.join(out, 'pr-files-gh.jsonl')
    cache = collections.defaultdict(list)
    errors = {}
    if os.path.exists(cache_path):
        for line in open(cache_path):
            r = json.loads(line)
            if r.get('error'):
                errors[r['pr_id']] = r['error']
            elif 'filename' in r:
                cache[r['pr_id']].append(r)
    pick, checked, skipped = [], 0, collections.Counter()
    with open(cache_path, 'a') as f:
        for pid, sha, fn in rows:
            if len(pick) >= n_files or hf.past_deadline(int(os.environ.get('LISTING_RESERVE', '480'))):
                break
            p = prs.get(int(pid))
            if not p or not p.get('repo_url'):
                skipped['no pull_request row'] += 1
                continue
            if pid not in cache and pid not in errors:
                repo = p['repo_url'].split('/repos/', 1)[-1]
                try:
                    files, err = gh_pr_files(repo, p['number'], log)
                except RuntimeError as e:
                    log.event('rate limit', error=str(e))
                    break
                if err and not files:
                    errors[pid] = err
                    f.write(json.dumps({'pr_id': pid, 'error': err}) + '\n')
                else:
                    for x in files:
                        cache[pid].append({'pr_id': pid, **x})
                        f.write(json.dumps({'pr_id': pid, **x}) + '\n')
                    if err:
                        f.write(json.dumps({'pr_id': pid, 'note': err}) + '\n')
                f.flush()
            if pid in errors:
                skipped['PR file list error'] += 1
                continue
            checked += 1
            if not any(x['filename'] == fn and x['status'] == 'added' for x in cache[pid]):
                skipped['file not added in the PR final diff'] += 1
                continue
            d = posixpath.dirname(fn)
            others = {x['filename'] for x in cache[pid] if posixpath.dirname(x['filename']) == d} - {fn}
            if not others:
                pick.append((pid, sha, fn))
    return pick, {'rowsChecked': checked, 'skipped': dict(skipped), 'prsLookedUp': len(cache) + len(errors)}


def main():
    out = hf.out_dir()
    log = hf.StepLog(out, 'dirs')
    n_files = int(os.environ.get('N_FILES', '300'))
    prs = {}
    for line in open(os.path.join(out, 'prs.jsonl')):
        p = json.loads(line)
        prs[int(p['id'])] = p
    if os.environ.get('ELIGIBILITY') == 'github':
        pick, meta = pick_github(out, log, n_files, prs)
        json.dump({'seed': hf.SEED, 'eligibility': 'GitHub PR file list (final diff)', 'picked': len(pick), **meta,
                   'method': 'random.Random(seed).shuffle(sorted added-sample (pr_id, sha, filename)); '
                             'walk in that order, keep files whose directory holds no other file in the PR file list'},
                  open(os.path.join(out, 'dirs-design.json'), 'w'), indent=1)
    else:
        pick = pick_pr_files(out, n_files)
    run_listings(out, log, pick, prs)


def pick_pr_files(out, n_files):
    complete = set()
    for line in open(os.path.join(out, 'pr-files-prs.jsonl')):
        b = json.loads(line)
        if b['complete']:
            complete.add(b['pr_id'])
    pr_dirs = collections.defaultdict(lambda: collections.defaultdict(set))
    for line in open(os.path.join(out, 'pr-files.jsonl')):
        r = json.loads(line)
        if r['pr_id'] in complete and r['filename']:
            pr_dirs[r['pr_id']][posixpath.dirname(r['filename'])].add(r['filename'])
    eligible = set()
    in_complete = 0
    for line in open(os.path.join(out, 'added-sample.jsonl')):
        r = json.loads(line)
        if r['pr_id'] not in complete:
            continue
        in_complete += 1
        d = posixpath.dirname(r['filename'])
        others = pr_dirs[r['pr_id']][d] - {r['filename']}
        if not others:
            eligible.add((r['pr_id'], r['sha'], r['filename']))
    eligible = sorted(eligible)
    pick = random.Random(hf.SEED).sample(eligible, min(n_files, len(eligible)))
    json.dump({'seed': hf.SEED, 'eligibility': 'pr-files.jsonl (complete PRs)', 'addedRowsInCompletePrs': in_complete,
               'eligible': len(eligible), 'picked': len(pick),
               'method': 'random.Random(seed).sample(sorted eligible (pr_id, sha, filename), n)'},
              open(os.path.join(out, 'dirs-design.json'), 'w'), indent=1)
    return pick


def run_listings(out, log, pick, prs):
    repos = {i: p['repo_url'].split('/repos/', 1)[-1] for i, p in prs.items() if p.get('repo_url')}
    path = os.path.join(out, 'dir-listings.jsonl')
    done = set()
    if os.path.exists(path):
        for line in open(path):
            r = json.loads(line)
            done.add((r['pr_id'], r['sha'], r['filename']))
    parents = {}
    stopped = None
    n = 0
    with open(path, 'a') as f:
        for pid, sha, fn in pick:
            if (pid, sha, fn) in done:
                continue
            if hf.past_deadline(20):
                stopped = 'deadline'
                break
            d = posixpath.dirname(fn)
            rec = {'pr_id': pid, 'sha': sha, 'filename': fn, 'dir': d}
            repo = repos.get(int(pid))
            try:
                if not repo:
                    rec['error'] = 'no repo_url for this pr_id in pull_request'
                else:
                    rec['repo'] = repo
                    if (repo, sha) not in parents:
                        j, err = hf.gh_get(f'repos/{repo}/commits/{sha}?per_page=1', log)
                        if err:
                            parents[(repo, sha)] = (None, f'commit: {err}')
                        elif not j.get('parents'):
                            parents[(repo, sha)] = (None, 'commit has no parent')
                        else:
                            parents[(repo, sha)] = (j['parents'][0]['sha'], None)
                    parent, err = parents[(repo, sha)]
                    if err:
                        rec['error'] = err
                    else:
                        rec['parentSha'] = parent
                        q = urllib.parse.quote(d, safe='/')
                        p = f'repos/{repo}/contents/{q}?ref={parent}' if d else f'repos/{repo}/contents?ref={parent}'
                        j, err = hf.gh_get(p, log)
                        if err:
                            rec['error'] = f'contents: {err}'
                            if '404' in err:
                                rec['dirMissingInParent'] = True
                        elif not isinstance(j, list):
                            rec['error'] = f'contents: not a directory ({j.get("type")})'
                        else:
                            rec['entries'] = [{'name': e.get('name'), 'type': e.get('type')} for e in j]
                            rec['nEntries'] = len(j)
            except RuntimeError as e:
                stopped = str(e)
                break
            f.write(json.dumps(rec) + '\n')
            f.flush()
            n += 1
            if n % 25 == 0:
                log.event('progress', done=n, of=len(pick))
    log.finish(doneThisRun=n, stopped=stopped)
    print('done' if stopped is None else f'stopped: {stopped}', file=sys.stderr)


if __name__ == '__main__':
    main()
