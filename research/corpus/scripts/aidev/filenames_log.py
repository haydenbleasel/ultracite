# Merges the per-step logs of the filenames pull into pull-log.json and adds what each step
# got: rows and pages per stratum, failures and retries, gh rate-limit use, what is partial,
# and some facts about the data (duplicate rows, paths into node_modules, lockfiles, build
# output). Makes no network requests.
#
# Inputs, in the output directory: log-*.json, added-counts.json, added-design.json,
# added-windows.jsonl, added-sample.jsonl, prs.jsonl, pr-files.jsonl, pr-files-prs.jsonl,
# dirs-design.json, dir-listings.jsonl, pr-files-gh.jsonl, rename-counts.json, rename-selected.json,
# renames.jsonl and rename-prs.jsonl, whichever exist.
# Output: pull-log.json. NOTES_FILE (a JSON file in the output directory) is copied in as
# "notes" when given.
#
# Run: python3 -I filenames_log.py <out-dir>   (or set AIDEV_OUT)
import collections
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filenames_hf as hf  # noqa: E402

LOCK_RE = re.compile(r'(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$')
BUILD_RE = re.compile(r'(^|/)(dist|build|out|\.next|coverage|vendor|public/build)/')


def jl(out, name):
    p = os.path.join(out, name)
    if not os.path.exists(p):
        return []
    return [json.loads(line) for line in open(p) if line.strip()]


def j(out, name):
    p = os.path.join(out, name)
    return json.load(open(p)) if os.path.exists(p) else None


def main():
    out = hf.out_dir()
    log = {'dataset': hf.DATASET, 'split': 'train', 'endpoint': hf.BASE + 'filter',
           'auth': 'none (no login, no token)', 'generatedAt': hf.now_iso(), 'steps': {}}
    revisions = set()
    for p in sorted(glob.glob(os.path.join(out, 'log-*.json'))):
        d = json.load(open(p))
        log['steps'][d['step']] = d
    partial = []

    counts = j(out, 'added-counts.json') or {}
    design = j(out, 'added-design.json')
    windows = jl(out, 'added-windows.jsonl')
    rows = jl(out, 'added-sample.jsonl')
    for c in counts.values():
        revisions.add(c.get('revision'))
    for w in windows:
        revisions.add(w.get('revision'))
    added = {'countsPerStratum': counts, 'design': None, 'perStratum': {}}
    complete_windows = [w for w in windows if w['complete']]
    if design:
        added['design'] = {k: v for k, v in design.items() if k != 'order'}
        frac = len(complete_windows) / 4096
        got_rows = collections.Counter(r['stratum'] for r in rows)
        for ext, c in counts.items():
            added['perStratum'][ext] = {'rowsInDataset': c['num_rows_total'],
                                        'expectedForWindowsFetched': round(c['num_rows_total'] * frac, 1),
                                        'rowsFetched': got_rows[ext]}
        if len(complete_windows) < len(design['order']):
            partial.append(f'added-sample: {len(complete_windows)} of {len(design["order"])} planned sha windows fetched completely')
    added['windowsFetched'] = len(windows)
    added['windowsComplete'] = len(complete_windows)
    added['incompleteWindows'] = [w for w in windows if not w['complete']]
    added['pagesFetched'] = sum(w['pages'] for w in windows)
    added['rows'] = len(rows)
    added['distinctPrs'] = len({r['pr_id'] for r in rows})
    added['distinctCommits'] = len({r['sha'] for r in rows})
    added['patch'] = dict(collections.Counter(r['patch'] for r in rows))
    added['bytesDownloaded'] = sum(w.get('bytes', 0) for w in windows)
    pr_counts = collections.Counter(r['pr_id'] for r in rows)
    sha_counts = collections.Counter(r['sha'] for r in rows)
    sha_prs = collections.defaultdict(set)
    for r in rows:
        sha_prs[r['sha']].add(r['pr_id'])
    by_pr_file = collections.Counter((r['pr_id'], r['filename']) for r in rows)
    by_sha_file = collections.Counter((r['sha'], r['filename']) for r in rows)
    added['dataFacts'] = {
        'rowsPerCommit': {'median': sorted(sha_counts.values())[len(sha_counts) // 2] if sha_counts else 0,
                          'max': max(sha_counts.values(), default=0),
                          'commitsWithOver100Rows': sum(1 for v in sha_counts.values() if v > 100)},
        'rowsPerPrTop5': pr_counts.most_common(5),
        'commitsInSeveralPrs': sum(1 for v in sha_prs.values() if len(v) > 1),
        'sameFileAddedInSeveralCommitsOfOnePr': sum(1 for v in by_pr_file.values() if v > 1),
        'duplicateShaAndFilename': sum(1 for v in by_sha_file.values() if v > 1),
        'pathsIntoNodeModules': sum(1 for r in rows if 'node_modules/' in r['filename']),
        'pathsUnderBuildOrVendorDirs': sum(1 for r in rows if BUILD_RE.search(r['filename'])),
        'declarationFiles': sum(1 for r in rows if r['filename'].endswith('.d.ts')),
        'minifiedFiles': sum(1 for r in rows if '.min.' in r['filename']),
        'upperCaseExtension': sum(1 for r in rows if r['filename'].rsplit('.', 1)[-1] != r['filename'].rsplit('.', 1)[-1].lower()),
    }
    log['added'] = added

    prs = jl(out, 'prs.jsonl')
    log['prs'] = {'rows': len(prs), 'missing': sum(1 for p in prs if p.get('missing')),
                  'agents': dict(collections.Counter(p.get('agent') for p in prs if not p.get('missing'))),
                  'states': dict(collections.Counter(p.get('state') for p in prs if not p.get('missing'))),
                  'merged': sum(1 for p in prs if p.get('merged_at')),
                  'distinctRepos': len({p.get('repo_url') for p in prs if p.get('repo_url')})}
    if added['distinctPrs'] and len(prs) < added['distinctPrs']:
        partial.append(f'prs: {len(prs)} of {added["distinctPrs"]} sampled PR ids looked up')

    pf_prs = jl(out, 'pr-files-prs.jsonl')
    pf = jl(out, 'pr-files.jsonl')
    complete_ids = {p['pr_id'] for p in pf_prs if p['complete']}
    pf_status = collections.Counter(r['status'] for r in pf)
    totals = sorted(p['num_rows_total'] or 0 for p in pf_prs)
    log['prFiles'] = {'prsFetched': len(pf_prs), 'prsComplete': len(complete_ids), 'rows': len(pf),
                      'rowsPerPr': {'median': totals[len(totals) // 2] if totals else 0, 'max': totals[-1] if totals else 0},
                      'statuses': dict(pf_status),
                      'incompletePrs': [p for p in pf_prs if not p['complete']],
                      'lockfileRows': sum(1 for r in pf if LOCK_RE.search(r['filename'] or '')),
                      'nodeModulesRows': sum(1 for r in pf if 'node_modules/' in (r['filename'] or '')),
                      'duplicateRowIdx': len(pf) - len({r.get('rowIdx') for r in pf})}
    prfiles_design = (log['steps'].get('prfiles') or {}).get('design')
    if prfiles_design and len(pf_prs) < prfiles_design['subsetSize']:
        partial.append(f'pr-files: {len(pf_prs)} of {prfiles_design["subsetSize"]} PRs in the seeded subset fetched (time cap)')
    if log['prFiles']['incompletePrs']:
        partial.append(f'pr-files: {len(log["prFiles"]["incompletePrs"])} PRs incomplete (see prFiles.incompletePrs)')
    for p in pf_prs:
        revisions.add(p.get('revision'))

    dd = j(out, 'dirs-design.json')
    dl = jl(out, 'dir-listings.jsonl')
    reasons = collections.Counter()
    for r in dl:
        if 'entries' in r:
            reasons['ok'] += 1
        elif r.get('dirMissingInParent'):
            reasons['directory not in parent commit (404)'] += 1
        else:
            reasons[re.sub(r'[0-9a-f]{40}', '<sha>', r.get('error', 'unknown'))[:120]] += 1
    gh_pf = jl(out, 'pr-files-gh.jsonl')
    gh_files = collections.defaultdict(dict)
    capped = {r['pr_id'] for r in gh_pf if r.get('note')}
    for r in gh_pf:
        if 'filename' in r:
            gh_files[r['pr_id']][r['filename']] = r['status']
    in_diff = collections.Counter()
    for r in rows:
        if r['pr_id'] in gh_files and r['pr_id'] not in capped:
            in_diff[gh_files[r['pr_id']].get(r['filename'], 'not in final diff')] += 1
    case_renames = [r for r in gh_pf if r.get('status') == 'renamed' and r.get('previous_filename')
                    and r['previous_filename'] != r['filename'] and r['previous_filename'].lower() == r['filename'].lower()]
    log['prFilesGithubFallback'] = {'prs': len({r['pr_id'] for r in gh_pf}), 'fileRows': sum(1 for r in gh_pf if 'filename' in r),
                                    'prErrors': sum(1 for r in gh_pf if r.get('error')),
                                    'prsCappedAt300Files': len(capped),
                                    'sampledAddedRowsByStatusInPrFinalDiff': dict(in_diff),
                                    'renamedRows': sum(1 for r in gh_pf if r.get('status') == 'renamed'),
                                    'caseOnlyRenamedRows': len(case_renames)}
    log['dirListings'] = {'design': dd, 'rows': len(dl), 'outcomes': dict(reasons)}
    if dd and len(dl) < dd['picked']:
        partial.append(f'dir-listings: {len(dl)} of {dd["picked"]} picked files looked up')

    rc = j(out, 'rename-counts.json')
    sel = j(out, 'rename-selected.json')
    rn = jl(out, 'renames.jsonl')
    rprs = jl(out, 'rename-prs.jsonl')
    log['renames'] = {'counts': rc, 'selection': {k: v for k, v in (sel or {}).items() if k != 'selected'},
                      'selectedPerClass': dict(collections.Counter(s['class'] for s in (sel or {}).get('selected', []))),
                      'fetched': len(rn), 'errors': dict(collections.Counter(
                          re.sub(r'[0-9a-f]{40}', '<sha>', r['error'])[:120] for r in rn if r.get('error'))),
                      'commitsWithCaseOnlyPairs': sum(1 for r in rn if r.get('caseOnly')),
                      'caseOnlyPairs': sum(len(r.get('caseOnly') or []) for r in rn),
                      'caseOnlyByClass': dict(collections.Counter(r['class'] for r in rn if r.get('caseOnly'))),
                      'fetchedByClass': dict(collections.Counter(r['class'] for r in rn)),
                      'renamePrs': {'rows': len(rprs), 'missing': sum(1 for p in rprs if p.get('missing'))}}
    if sel and len(rn) < len(sel['selected']):
        partial.append(f'renames: {len(rn)} of {len(sel["selected"])} selected commits fetched')

    gh = []
    for s in log['steps'].values():
        gh += s.get('gh_rate_checks', [])
    gh.sort(key=lambda x: x['at'])
    log['ghRateLimit'] = {'checks': gh, 'first': gh[0] if gh else None, 'last': gh[-1] if gh else None}
    log['revisions'] = sorted(r for r in revisions if r)
    log['retriesPerStep'] = {k: v.get('retries') for k, v in log['steps'].items()}
    log['failuresPerStep'] = {k: len(v.get('failures', [])) for k, v in log['steps'].items()}
    log['partial'] = partial
    notes = os.environ.get('NOTES_FILE')
    if notes:
        log['notes'] = json.load(open(os.path.join(out, notes)))
    with open(os.path.join(out, 'pull-log.json'), 'w') as f:
        json.dump(log, f, indent=1)
    print(json.dumps({'added': {k: added[k] for k in ('rows', 'distinctPrs', 'distinctCommits', 'windowsComplete', 'patch', 'dataFacts')}, 'prs': log['prs'],
                      'prFiles': {k: v for k, v in log['prFiles'].items() if k != 'incompletePrs'},
                      'dirListings': log['dirListings'], 'renames': {k: v for k, v in log['renames'].items() if k != 'counts'},
                      'partial': partial, 'revisions': log['revisions']}, indent=1))


if __name__ == '__main__':
    main()
