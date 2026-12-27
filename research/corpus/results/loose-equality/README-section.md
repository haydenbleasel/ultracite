### Loose equality (nineteenth post)

The loose-equality scripts are prefixed `leq-` and share `leq-lib.cjs`, which builds on `swe-lib.cjs` (linter runners, repo lists, the refusal to load SonarJS). It adds the comparison inventory: every `==`, `!=`, `===` and `!==`, what's on each side, where the check sits, which strict checks form a pair (`x === null || x === undefined`), helpers such as `isNil`, and every truthiness test. The type-check overlay is `swe-types.cjs`.

The rules: `eqeqeq` and `no-eq-null` in Oxlint and ESLint, with Biome's `noDoubleEquals` and `noEqualsToNull`. The type-aware rules that might catch a wrong rewrite: `no-unnecessary-condition` and `strict-boolean-expressions` in Oxlint and typescript-eslint, and Biome's `noUnnecessaryConditions`.

| Script | What it does |
| --- | --- |
| `leq-inventory.cjs` | Every comparison by operand, form, repo and file group, and the ways code asks whether there's a value. |
| `leq-linters.cjs` | Each rule alone in the three linters, joined to the inventory: reports per place, messages, fixes offered, and every disagreement. Starts with a control file. |
| `leq-types.cjs` | The declared type of each `== null` operand, and whether TypeScript or typescript-eslint says anything when that comparison is made strict. `--summarize` redoes the totals from `out/`. |
| `leq-typed-rules.cjs` | The type-aware rules as Oxlint and Biome run them, before and after. |
| `leq-fixes.cjs` | On copies: what each safe, unsafe and suggested fix writes, and `ultracite fix --unsafe` against the direct run. |
| `leq-read.cjs`, `leq-read-report.cjs` | `--draw` picks the 100 `== null` sites, the other 74 and the 40 rewrites TypeScript accepts; `--show` prints them for a reader (`--blind` for the second); the default run scores the labels. |
| `leq-history.cjs`, `leq-history-read.cjs`, `leq-history-report.cjs` | `--scan` reads every mainline diff and message; `--candidates` draws the reading list; `leq-history-read.cjs` prints them; the default run joins the labels, dates each bug and runs the rules on it. |
| `leq-markers.cjs` | Each repo's setting for these rules and since when, its written guidance, and its disable comments. |
| `leq-agent-runs.cjs` | Checks added in the committed agent-experiment runs. |
| `aidev/leq_*.py`, `aidev/leq_driver.sh` | The AIDev pull: two seeded samples of TypeScript commit rows, and the pull requests' labels, those with a check first. Run apart (they download); the pulled rows aren't committed. |
| `leq-aidev.cjs` | Reads the pull (`AIDEV_OUT`) and writes how agents ask the question, against people in six repos before 2024 and the corpus today. Aggregates only. The pooled numbers need no labels; the split by agent and repository does. |
| `leq-calibration.cjs` | `calibration/loose-equality/cases/` (67 cases) through each rule and fix, each called with nine values before and after, and what TypeScript rejects by itself. |
| `leq-runtime.cjs` | Six functions copied from the corpus, called before and after the fix. |
| `leq-tsc-demo.cjs` | TypeScript's own bundles with every `== null` rewritten, in scratch copies. |
| `leq-upstream.cjs` | The linter bugs found on the way, each in a few lines. |
| `leq-oracle.cjs`, `leq-examples.cjs` | The behaviour oracle for the subjects, and the hand-made variants against the verdict each should get. |
| `leq-tables.cjs` | Generates `results/loose-equality/tables.md`. |
| `leq-run-all.cjs` | Runs the above in order, with the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
LEQ_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/leq-run-all.cjs   # --skip-history, --skip-census, --skip-types
```

- **No SonarJS.** Its licence excludes using it with AI tools. The census runs with `--presets core,react`.
- **Fixes never run near an installed package.** Each run copies the files into the scratch folder, passes explicit paths and ignores `**/node_modules`.
- **Biome's preset needs a root config.** The runs extend `ultracite/biome/core` from a config with `"root": true` and a `.gitignore`, and check a control file. Copied in as the project's own config, the preset is ignored without a word.
- **Lower bounds.** Nothing is installed in the clones, so 200 of 621 operand types don't resolve, most of them in React Aria.
- **Blobless clones.** Next.js and VS Code history is searched by message only. Reading a candidate there uses read-only `gh`.
- **The test reading is a reading.** Whether a repo's own tests would fail was judged from the code. No test ran.
- **The TypeScript demo is about compiled code.** esbuild wrote those comparisons for `?.`. It shows that the two forms differ, and says nothing about how people write.
- **The hand labels are Claude models.** One rater read everything, and a second read 44 `== null` sites, 30 others and 36 history candidates without seeing the labels. `labels-settled.json` holds what changed when the disagreements were reopened.
- **One subject has a line of ours.** B puts back a loose comparison that Supabase has already replaced, because the corpus has none between a number and a string.
- **Hand inputs:** `codebook.json`, the `labels-*.json` files, `history-protocol.json`, `history-labels.json`, `history-second-rater.json`, the policy table in `leq-markers.cjs`, the hand check in `leq-aidev.cjs`, `calibration/loose-equality/`, and the subjects with their variants.
- **Shared scripts:** `rule-census.cjs` runs unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`. The AIDev scripts use `filenames_hf.py` for requests and `tvi_pull.py` for the row format.

The method, findings and caveats are in `corpus/results/loose-equality/REPORT.md`.
