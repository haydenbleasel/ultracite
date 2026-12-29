### Tests that can't fail (twentieth post)

The test-assertion scripts are prefixed `ta-` and share `ta-lib.cjs`, which builds on `swe-lib.cjs` (linter runners, repo lists, the refusal to load SonarJS). It adds the test inventory: which files are tests and which runner reads them, every `test` and `it` with its modifiers, every assertion in it with its matcher and what it receives, and what a test without an assertion does instead. It also builds each linter's config from Ultracite's own Vitest and Jest presets.

The rules: `expect-expect`, `valid-expect`, `valid-expect-in-promise`, `no-conditional-expect`, `no-standalone-expect`, `no-disabled-tests`, `no-focused-tests`, `require-to-throw-message` and Jest's `prefer-ending-with-an-expect` in Oxlint and ESLint, with Biome's `useExpect`, `noConditionalExpect`, `noMisplacedAssertion`, `noSkippedTests` and `noFocusedTests`. Then the rules that ask for another matcher, for what their fixes do.

| Script | What it does |
| --- | --- |
| `ta-inventory.cjs` | Every test in the twelve codebases and our own CLI: its runner, its assertions, how strong they are, and what the ones without an assertion do. |
| `ta-linters.cjs` | Each test rule alone in the three linters, joined to the inventory: reports, messages, fixes offered, and every disagreement. |
| `ta-sample.cjs` | `--draw` picks the reports to read; `--show` prints them (`--blind` for the second reader, `--second` for the worksheet); the default run scores the labels. |
| `ta-past.cjs` | The shapes no rule describes: `--find` counts candidates, `--show` prints a sample, the default run scores the labels. |
| `ta-types.cjs` | The declared type of what each boolean assertion receives. |
| `ta-fixes.cjs` | On copies: what each linter's fixes do to every assertion, with the presets as they were at `8881828c`, and with `prefer-strict-boolean-matchers` alone. |
| `ta-mutate.cjs` | The mutation study on our own suite: `--setup`, `--plan`, `--suites`, `--run`, `--report`, with `--awaits` for the second set; `--preset-fixes` runs the suite after the presets' fixes. |
| `ta-history.cjs`, `ta-history-read.cjs`, `ta-history-report.cjs` | `--scan` reads every mainline diff and message; `--candidates` draws the reading list; `ta-history-read.cjs` prints it; the default run joins the labels, dates each case (`ta-history-age.cjs`) and runs the rules on the file before and after (`ta-history-lint.cjs`). |
| `ta-history-skips.cjs` | Every skip in the code now, its age and whether it says why, and every `.only` ever committed. |
| `ta-history-blind.cjs` | The second reader's packet, and the agreement. |
| `ta-policy.cjs` | Each repo's test rules, runner settings, written guidance and disable comments. |
| `aidev/ta_*.py`, `aidev/ta_driver.sh` | The AIDev pull: a seeded sample of agent commits' test files, and the pull requests' labels. Run apart (they download); the pulled rows aren't committed. |
| `ta-aidev.cjs` | Reads the pull (`AIDEV_OUT`) and writes how agents' new tests assert, against people in six repos before 2024 and the corpus today, all read the same way. Aggregates only. `--self-test` checks the hunk reader. |
| `ta-calibration.cjs` | `calibration/test-assertions/cases.txt` (74 cases) in six forms: run against a right and three wrong versions of a small module, linted, fixed, and run again. The silencing edits and the disagreements get the same treatment. |
| `ta-runner-check.cjs` | The matchers those cases rest on, in Vitest's own `expect` and in Bun's. |
| `ta-upstream.cjs` | The fixes that write a broken file or a new check, each in a few lines. |
| `ta-oracle.cjs`, `ta-examples.cjs` | The mutant oracle for the four subjects, and the hand-made answers against the verdict each should get. |
| `ta-tables.cjs` | Generates `results/test-assertions/tables.md`. |
| `ta-run-all.cjs` | Runs the above in order. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
TA_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/ta-run-all.cjs   # --mutation, --skip-history, --skip-census
```

**The sparse clones need their tests.** Six of the twelve are sparse, and earlier topics had only their source folders. For this one they also hold every test file at the pinned commit, about 8,900 in all. Before running, add these patterns to each of `next.js`, `radix`, `react-aria`, `shadcn`, `supabase` and `vscode`, as they stand in `git sparse-checkout list` after the clone's own folders:

```
*.test.[cm]js
*.test.[cm]ts
*.test.js
*.test.ts
*.test.jsx
*.test.tsx
*.spec.js
*.spec.ts
*.spec.jsx
*.spec.tsx
*.spec.[cm]js
*.spec.[cm]ts
**/__tests__/**/*.js
**/__tests__/**/*.ts
**/__tests__/**/*.jsx
**/__tests__/**/*.tsx
**/vitest.config.*
**/vitest.workspace.*
**/jest.config.*
**/package.json
```

The source folders in front of them are `/packages/next/src/` in Next.js, `/packages/react/` in Radix, `/packages/react-aria-components/` in React Aria, `/src/vs/editor/common/` in VS Code, `/apps/v4/{hooks,lib,registry/new-york-v4}/` in shadcn/ui, and in Supabase `/apps/studio/{components,data,hooks,lib,pages,state,types}/` with `/packages/{common,eslint-config-supabase,icons,ui,ui-patterns}/`. The inventory reads whatever test files are there, so a clone without them gives smaller numbers and no error.

- **No SonarJS.** Its licence excludes using it with AI tools.
- **One preset per repo.** Jest's for Next.js and React Aria, Vitest's for the rest. The presets match on file names, so they also lint Mocha, Playwright and `node:test` files. Those are counted apart.
- **The presets are the ones at `8881828c`,** before the Vitest presets moved from `prefer-to-be-truthy` and `prefer-to-be-falsy` to `prefer-strict-boolean-matchers`. On a later commit `ta-linters.cjs`, `ta-fixes.cjs` and `ta-calibration.cjs` give other numbers.
- **The shared census doesn't cover tests.** `collect-files.cjs` leaves test files out, so every test rule is at zero in `rule-census.md`. `ta-linters.cjs` is the census for tests.
- **Nothing from a clone runs.** Fixes go to copies in the scratch folder, with explicit paths and no `node_modules`. Only our own suite, the calibration cases and the subjects run.
- **The mutation study is sandboxed.** Each worker has its own copy of the repository, and tests run under macOS's `sandbox-exec` with no network and no writes outside it, because a mutated CLI could install packages or write anywhere. One test file runs per process, since the suite's module mocks leak between files.
- **ESLint's Vitest plugin stops on four files.** `vitest/prefer-comparison-matcher` throws without type information when `settings.vitest.typecheck` is on, which it is in Ultracite's preset. The affected files are counted, and `ta-mutate.cjs`, `ta-history-lint.cjs` and `ta-examples.cjs` leave the rule out.
- **Types are lower bounds.** Nothing is installed in the clones. What TypeScript can't resolve is read from the expression where that settles it, and otherwise counted as unresolved.
- **The hand labels are Claude models.** One rater read everything. A second read 88 of the 317 reports and 30 of the 167 history candidates without seeing the labels.
- **Blobless clones.** Next.js and VS Code history is searched by message only. Reading a candidate there uses read-only `gh`.
- **Hand inputs:** `codebook-reports.json`, `codebook-past.json`, the `labels-*.json` files, `history-protocol.json`, `history-labels.json`, `history-second-rater.json`, the policy table in `ta-policy.cjs`, the hand check in `ta-aidev.cjs`, `calibration/test-assertions/`, and the subjects with their mutants and answers.
- **Shared scripts:** `rule-census.cjs` runs unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`. The AIDev scripts use `filenames_hf.py` for requests.

The method, findings and caveats are in `corpus/results/test-assertions/REPORT.md`.
