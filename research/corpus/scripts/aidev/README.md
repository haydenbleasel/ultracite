# AIDev: agent pull requests that suppress `exhaustive-deps`

These scripts count the `exhaustive-deps` suppression comments that coding agents added in the [AIDev](https://huggingface.co/datasets/hao-li/AIDev) dataset of agent pull requests, for the React effects post. The method, numbers and caveats are in `research/bibliography/react-effects.md` §5.5, and the outputs the post quotes are in `research/corpus/results/react-effects/aidev/`.

- **Data:** AIDev v5 (revision `b8dc67df`, cutoff 31 Mar 2026), the AIDev-pop tables (repositories with more than 100 stars), read through the public Hugging Face datasets-server `/filter` endpoint. No login and no token.
- **Run on:** 23–24 Oct 2026, with Python 3 standard library only, and `gh` (read-only) for the two validation scripts.
- **Not committed:** the pulled rows (`*-compact.jsonl`, `prs.jsonl`, `classified-lines.jsonl`). They're copies of dataset rows and PR metadata, about 9 MB.

## Running

The scripts write to an `aidev/` folder next to the folder they're in, so copy them somewhere outside the repo first:

```sh
mkdir -p "$WORK/scripts" "$WORK/aidev" && cp research/corpus/scripts/aidev/*.py research/corpus/scripts/aidev/*.sh "$WORK/scripts/"
cd "$WORK" && bash scripts/aidev_driver.sh                    # resumable; the datasets-server can take hours to answer
python3 -I scripts/validate_pr_diff.py eslint,oxlint pr-diff-validation-eslint.json
python3 -I scripts/validate_lintfix_prs.py
```

| Script | What it does | Output |
| --- | --- | --- |
| `aidev_pull.py` | pages through `pr_commit_details` rows whose patch matches a `LIKE` pattern, keeping only the added and removed lines that name the rule | `<tag>-compact.jsonl` |
| `aidev_classify.py` | first pass over the pulled rows; lists the pull requests to fetch | `<tag>-prids.json` |
| `aidev_prs.py` | fetches the `pull_request` rows (agent label, state, URL) for those ids | `prs.jsonl` |
| `aidev_agent_counts.py` | counts each agent's pull requests in AIDev-pop | `agent-counts.json` |
| `aidev_classify2.py` | drops carried-over lines (the same text removed in the commit, or a renamed file), then attributes each line to an agent account, an agent's commit signature, a Codex PR's author, a merge commit or nobody | `classified-lines.jsonl`, `classify2-full.json` |
| `aidev_summary.py` | the ESLint and Oxlint comments only, by agent | `summary-eslint-oxlint.json` |
| `validate_pr_diff.py` | checks a seeded sample (one line per PR) against each PR's final diff | `pr-diff-validation-eslint.json` |
| `validate_lintfix_prs.py` | counts suppressions in the final diff of the lint-fix PRs read by hand | `lintfix-prs.json` |

- **The Biome pull is incomplete:** the datasets-server stopped answering at 900 of 1,158 rows. So `classify2-full.json` includes a partial count of `biome-ignore` comments, and the post uses `summary-eslint-oxlint.json`, which leaves them out.
- **The driver was edited after the run:** its last three steps were run by hand during the pull, and were added to `aidev_driver.sh` afterwards.

## Type aliases and interfaces (`tvi_*.py`)

For the type-vs-interface post, `tvi_pull.py` takes a seeded sha-window sample (seed `20261213`) of the TypeScript `pr_commit_details` rows whose patch mentions `interface ` or `type `, reusing `filenames_hf.py` for every request and `filenames_prs.py` (with `PR_SOURCES=tvi-sample.jsonl PR_OUT=tvi-prs.jsonl`) for the agent labels; `tvi_driver.sh` runs both. `research/corpus/scripts/tvi-aidev.cjs` parses each hunk with the TypeScript compiler API and writes `research/corpus/results/type-vs-interface/aidev/summary.json`. The optional `tvi_finaldiff.py` checks a hash-chosen subset of the PRs against their final diff with read-only `gh`. The pulled rows hold patch text and stay outside the repo.

## Swallowed errors (`swe_*.py`)

For the swallowed-errors post, `swe_pull.py` takes a seeded sha-window sample (seed `20261224`) of the TypeScript `pr_commit_details` rows whose patch mentions `catch`, and `swe_prs.py` fetches their pull requests' agent labels and repositories in a seeded random order, so that a run cut short still holds a random sample; `swe_driver.sh` runs both, with `filenames_hf.py` for every request. `research/corpus/scripts/swe-aidev.cjs` reads the new catch clauses and rejection handlers out of each hunk and writes `research/corpus/results/swallowed-errors/aidev/summary.json`. The pulled rows hold patch text and stay outside the repo.

## Loose equality (`leq_*.py`)

For the loose-equality post, `leq_pull.py` takes two seeded samples (seed `20261226`) of the TypeScript `pr_commit_details` rows, by commit sha window: every row of 45 windows, which is what the rates per added line come from, and the rows of 255 more windows whose patch holds a loose comparison or a comparison with `null` or `undefined`. That second pattern misses a patch whose only check is `typeof x === "undefined"`, so read that form from the first sample. `leq_prs.py` fetches the pull requests' agent labels and repositories, those that add a check first and each group in a seeded random order. The committed results have labels for 400 of the 6,869, taken in random order before the server stopped answering, so only their split by agent and by repository rests on that part. `leq_driver.sh` runs both, with `filenames_hf.py` for every request and `tvi_pull.py` for the row format. `research/corpus/scripts/leq-aidev.cjs` reads the added checks out of each hunk and writes `research/corpus/results/loose-equality/aidev/summary.json`. The pulled rows hold patch text and stay outside the repo.
