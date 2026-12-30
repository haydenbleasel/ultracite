### Assigning to parameters (twenty-first post)

The parameter scripts are prefixed `pr-` and share `pr-lib.cjs`, which builds on `swe-lib.cjs` (linter runners, repo lists, the refusal to load SonarJS). It adds the inventory: every place a parameter is given a new value (*reassigned*) or the object it points at is altered (*changed*), by form, by route (directly, or through another name, a loop, a lookup or a shallow copy), and by what the new value is, with the function's own reassigned variables beside them. Types come from `swe-types.cjs`.

The rule: `no-param-reassign` in Oxlint and ESLint and `noParameterAssign` in Biome, at the default, with property checks on, and with Airbnb's exempt names.

| Script | What it does |
| --- | --- |
| `pr-inventory.cjs` | Every reassigned and changed parameter by repo and file group, and the reassigned variables. |
| `pr-linters.cjs` | The rule alone in the three linters, joined to the inventory: coverage, messages, and every disagreement. Starts with a control file. |
| `pr-calibration.cjs` | `calibration/param-reassign/cases/`: each function is called to see whether its caller can tell, and linted at both settings and with the full presets. The post's main figure. |
| `pr-silence.cjs` | Ways to clear a report (`cases/edits.cjs`): what each costs in tokens, what's still reported, and whether the caller still sees the change. |
| `pr-sample.cjs` | `--draw` picks the 124 reassigned and 152 changed places; `--show reassign\|change` prints them for a reader (`--blind` for the second); the default run scores the labels. |
| `pr-history.cjs`, `pr-history-named.cjs`, `pr-history-read.cjs`, `pr-history-report.cjs` | `--scan` parses every fix before and after; `--candidates` draws the planned list; `-named` adds the fixes whose message names it; `-read` prints them; `-report` joins the labels, dates each bug and runs the rule on it. |
| `pr-markers.cjs` | Each repo's setting for the rule, its disable comments and its written guidance, beside what its code does. |
| `pr-types.cjs` | Which changes each readonly type stops, what reassigning costs in narrowing, and `prefer-readonly-parameter-types` on Zod and Hono. |
| `pr-upstream.cjs` | 35 small cases where the linters might differ, and why Biome misses what it misses in the corpus. |
| `pr-presets.cjs` | The rule and the `core` and `react` presets on in-memory files. Used by the others. |
| `pr-perf.cjs` | A parameter given a new value against a new `const`, and a reducer that changes its accumulator against one that copies it. Needs the machine to itself, and refuses to start when it's busy. |
| `pr-oracle.cjs`, `pr-examples.cjs`, `pr-clearing.cjs` | The behaviour oracle for the subjects; the hand-made answers against the verdict each should get; and how each report was cleared (a new `const`, a `let` copy, an expression, a restructure, a comment). |
| `pr-tables.cjs` | Generates `results/param-reassign/tables.md`. |
| `pr-run-all.cjs` | Runs the above in order, with the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
PR_TMP=<scratch dir> node research/corpus/scripts/pr-run-all.cjs   # --skip-history, --skip-census, --skip-types, --perf
```

- **No SonarJS.** Its licence excludes using it with AI tools. The census runs with `--presets core,react`.
- **Lower bounds.** Nothing is installed in the clones, so `p.push()` on a type from a package isn't counted: 106 such calls are set aside. A change made inside a function the object is handed to isn't counted either.
- **Biome's reports are more than its places.** It reports an assignment once for every time the right side reads the parameter. The tables say which is meant.
- **Blobless clones.** Next.js and VS Code history is searched by message only. Reading a candidate there uses read-only `gh`.
- **The planned sample is the comparison.** The fixes added afterwards say what form the bugs take. They can't say which kind is more common.
- **The hand labels are Claude models.** One rater read everything, and a second read 40 of each kind without seeing the labels. `beforeSettling` holds the first rater's own labels, and agreement is worked out from those. The history has one rater.
- **How hard a function is to follow is the weakest reading.** Kappa is 0.49 for effort and 0.26 for whether a value could be mistaken.
- **Two subjects are put back, and one is ours.** A is the commit before Next.js fixed a real bug, C has two clones of Next.js's taken out, and D was written for the experiment.
- **Hand inputs:** `codebook-*.json`, the `labels-*.json` files, `history-protocol.json`, `history-labels.json`, the statements in `pr-markers.cjs`, `calibration/param-reassign/`, and the subjects with their answers.
- **Shared scripts:** `rule-census.cjs` runs unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`. There's no AIDev reading for this topic: the dataset's server didn't answer.

The method, findings and caveats are in `corpus/results/param-reassign/REPORT.md`.
