### Swallowed errors (eighteenth post)

The swallowed-error scripts are prefixed `swe-` and share `swe-lib.cjs`. It holds the topic's paths and repos (the eight corpus repos, the four React codebases from the accessibility post, and Ultracite's CLI apart), the handler inventory and its classifier (every `catch` clause, `.catch()` function and second `.then()` function, by what happens to the error), Ultracite's settings for the focus rules read from its preset files, the linter runners, the join from a report to a handler, and the git helpers with `GIT_NO_LAZY_FETCH=1`. The type-check overlay is in `swe-types.cjs`.

The rules: `no-empty`, `preserve-caught-error`, `no-useless-catch`, `unicorn/prefer-optional-catch-binding`, `no-unused-vars` and `no-empty-function` in Oxlint and ESLint, with Biome's `noEmptyBlockStatements`, `useErrorCause`, `noUselessCatch`, `noUselessCatchBinding` and `noUnusedVariables`.

| Script | What it does |
| --- | --- |
| `swe-inventory.cjs` | Every handler by category, repo and file group, with lost causes, comments and the size of the `try`. Zod's own `.catch()` schema method is left out. |
| `swe-classifier-check.cjs` | Scores the classifier against two rounds of handlers read by hand. |
| `swe-linters.cjs` | Each focus rule alone in Oxlint, ESLint and Biome, joined to the inventory: which silent handlers and lost causes each one sees, and every disagreement. |
| `swe-fixes.cjs` | On copies: what Oxlint's fix pass (four settings, and `--fix-dangerously`), ESLint's and Biome's do to every catch that loses a cause, and a type check of the causes Oxlint writes. |
| `swe-sample.cjs` | Draws the 120 silent handlers and their worksheets (`--blind` for the second rater), and with `--score` the weighted shares and agreement. |
| `swe-history.cjs` | `--scan --repo X` parses every handler before and after each mainline commit; `--candidates` lists the ones to read; the default run joins the labels into `history.json`. |
| `swe-markers.cjs` | Each repo's settings for these rules, its written guidance and its disable comments. |
| `swe-agent-runs.cjs` | Handlers added in the committed agent-experiment runs. |
| `aidev/swe_*.py`, `aidev/swe_driver.sh` | The AIDev pull: a seeded sample of TypeScript commit rows whose patch mentions `catch`, and their pull requests in random order. Run apart (they download); the pulled rows aren't committed. |
| `swe-aidev.cjs` | Reads the pull (`AIDEV_OUT`) and writes the new handlers per agent, against people in six repos before 2024 and the corpus today. Aggregates only. |
| `swe-cause-demo.cjs` | Writes and runs a config loader with no catch, with the cause, without it and with only the message, for three failures. |
| `swe-calibration.cjs` | `calibration/swallowed-errors/cases/` (68 cases) through each rule and each fix, and whether the original error can still be reached. |
| `swe-oracle.cjs` | The behaviour oracle for the subjects: `node swe-oracle.cjs <a\|b\|c> <project dir>`. |
| `swe-examples.cjs` | Type-checks the subjects and runs the oracle on the hand-made variants, against the verdict each should get. |
| `swe-tables.cjs` | Generates `results/swallowed-errors/tables.md`. |
| `swe-run-all.cjs` | Runs the above in order, with the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
SWE_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/swe-run-all.cjs   # --skip-history, --skip-census, --skip-fixes
```

- **No SonarJS.** Its licence excludes using it with AI tools. `swe-lib.cjs` refuses to resolve the plugin, and so it doesn't use `filenames-lib.cjs` or `tvi-lib.cjs`, which load it. The census runs with `--presets core,react`.
- **Settings have moved since.** The numbers are for the presets at 7e557534. Commit 7e1a36c1 turned on `requireCatchParameter` in the Oxlint and ESLint core presets because of them, so a rerun on a later checkout reports the bare catches that throw, and the 8 lost causes whose parameter the fix deletes stay reported.
- **The oracle makes real failures.** It takes read permission away, puts a folder where a file should be, and lowers the limit on open files with `ulimit -n`. Only the full disk is faked. It needs macOS or Linux, and a user other than root.
- **Lower bounds.** Nothing is installed in the clones, so types from npm packages become `any`. How long a hidden error lasted is known only where the scan saw the handler arrive.
- **Blobless clones.** Next.js and VS Code history lacks some blobs. The scan counts them as missing and never fetches.
- **The hand labels are Claude models.** One rater read the 120 handlers and a separate agent read 48 of them blind. The history labels have one rater.
- **Hand inputs:** `classifications.json` (`labels` and `secondRater`), the labels in `classifier-check.json`, `history-labels.json`, the policy table in `swe-markers.cjs`, `calibration/swallowed-errors/cases/`, and the subjects with their variants.
- **Shared scripts:** `rule-census.cjs` runs unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`. `aidev/swe_pull.py` and `aidev/swe_prs.py` use `filenames_hf.py` for requests.

The method, findings and caveats are in `corpus/results/swallowed-errors/REPORT.md`.
