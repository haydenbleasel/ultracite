### File names (sixteenth post)

The file name scripts are prefixed `filenames-` and share `filenames-lib.cjs`. It holds the topic's paths, the repos (the eight corpus repos, the four React codebases from the accessibility post, and Ultracite's CLI apart), the file inventory (every file a rule would check, with a category and its name analysed: case class, route grammar, dotted segments, digits, acronyms, non-ASCII), mirrors of each repo's paths for the linters (empty files; component files keep their script block so Oxlint sees them), the linter runners (Oxlint with a generated config extending the presets, ESLint through its Node API with the presets resolved per file, Biome with `extends` and overrides), a case-exact path check against directory listings (`fs.existsSync` ignores case on macOS), and the git helpers with a generic identity and `GIT_NO_LAZY_FETCH=1`.

The rules: `unicorn/filename-case` (Oxlint core; ESLint core leaves it out, see the report), `github/filenames-match-regex` (Oxlint's js-plugins preset, ESLint core) and Biome's `useFilenamingConvention` (kebab-case, `requireAscii`), with the route and page overrides in `config/shared/route-filenames.mjs` and the TanStack, Remix and Astro presets.

| Script | What it does |
| --- | --- |
| `filenames-inventory.cjs` | Every file the rules check, by category and name class; directories that mix conventions; whether a file's name matches its main export; PascalCase files that hold a component. |
| `filenames-linters.cjs` | The three rules alone on every file, at Ultracite's settings and 18 option variants; every message and suggested name; every disagreement between implementations with its reason. |
| `filenames-refs.cjs` | Every reference from code to a file (imports, `require`, dynamic imports, `import('x')` types, test mocks, `import.meta.glob`, `require.context`, `new URL(…, import.meta.url)`, relative path strings), parsed with TypeScript, resolved with the nearest tsconfig, and checked for exact case; every pair of tracked paths equal ignoring case. |
| `filenames-renames.cjs` | For each reported file: the suggested name, case-only or not, collisions, importers and import edits, mocks, globs that would stop matching, routes, package entry points, text files that name it. |
| `filenames-rules.cjs` | The rules as the presets set them: Oxlint (each preset, `oxlint --rules`), ESLint resolved with `calculateConfigForFile` per path and preset set, each rule's meta, the ESLint unicorn filter, Biome with `biome explain`, the agent prompt's lines and the AGENTS.md template's. Fails if the settings the other scripts run drift from the presets. |
| `filenames-calibration.cjs` | `calibration/filenames/cases.json` (62 names) in `src/`, `src/routes/`, `src/pages/` and `src/app/` through every preset combination, unicorn and Biome at their defaults; eight suppression comments; a case-only rename in a scratch git repository four ways. Configs used are kept in `calibration/filenames/configs/*.txt`. |
| `filenames-markers.cjs` | Each repo's file name rules, `forceConsistentCasingInFileNames`, case-sensitive import checks, disable comments naming the rules, and written conventions, read at the pinned commit. |
| `filenames-history.cjs` | Renames, case-only renames, renames through a temporary name, convention migrations, keyword commits and rule adoption in the eight history clones (mainline, `--first-parent`), and the worksheet for the hand reading (`history-labels.json`). Only `git log`, `git ls-tree` and `git cat-file`; Next.js and VS Code over the three-year window. |
| `filenames-sample.cjs` | The hand classification: 80 reported source files in seven strata (frozen in `sample.json`); `--worksheet`, `--print` (the blind subset of 36), `--compute` (both raters, weighted shares, κ). |
| `filenames-agent-runs.cjs` | File changes and file name rule mentions in every committed agent-experiment run, and the subjects' own names. |
| `filenames-oracle.cjs` | The behaviour oracle for the subjects: the presets (the three rules only), `git add -A` in a copy and the index against the disk with exact case, every reference re-resolved with exact case, `tsc`, public names (page paths, npm and JSR exports), duplicates, suppressions and new config files. |
| `filenames-examples.cjs` | `--build` copies the subjects from the clones with headers and stubs; the default run checks them (copied text equals the clone, type check, exact-case references, lint) and runs the oracle on 26 hand-made variants. |
| `filenames-tables.cjs` | Generates `results/filenames/tables.md`. |
| `filenames-run-all.cjs` | Runs all of the above in order, and the shared rule census. |
| `aidev/filenames_*.py`, `aidev/filenames_driver.sh` | The AIDev pull: a seeded sample of files added in agent PR commits (by sha window), the PRs' rows, their final-diff file lists from GitHub, the directories some files went into, and renamed-file commits found by commit message search and at random. Python standard library and read-only `gh`. Run apart (they download); copy them outside the repo first, as `aidev/README.md` says. The pulled rows aren't committed. |
| `filenames-aidev.cjs` | Reads the pull's output directory (`AIDEV_OUT`) and writes `results/filenames/aidev/summary.json`: the added files deduplicated, build output and declarations set aside, checked against the PR's final diff, classed and linted with Ultracite's settings on a mirror; the directory conventions the new files met; the case-only renames. Aggregates only. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
FILENAMES_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/filenames-run-all.cjs   # --skip-history, --skip-census
```

- **Copies outside `out/`.** Mirrors, calibration projects, the oracle's run directories and every Oxlint and Biome config live under `$FILENAMES_TMP` (default: the system temp directory's `ultracite-research-filenames/`), because Ultracite's presets ignore `**/out`. The one exception is the oracle's Oxlint config, which has to sit under the repo so the presets' JS plugins resolve; it is written to `out/filenames/oracle-oxlint/` and removed when the run ends. The shared census's `oxlint.config.mjs` is removed by `filenames-run-all.cjs`.
- **Case on macOS.** The measuring machine's file system ignores case, so every "does this file exist" check goes through directory listings, and the git experiment and the oracle record what `core.ignorecase=true` does.
- **The hand labels are Claude models.** Rater 1 labelled all 80 items from a worksheet with the automatic facts; rater 2, a separate subagent working blind, 36. `history-labels.json` has one rater.
- **Hand inputs:** `calibration/filenames/cases.json`, `history-labels.json`, the rater labels (`out/filenames/labels-rater{1,2}.json`, kept in `classifications.json`), and the subjects' READMEs.
- **Shared scripts:** none changed. The topic reads `collect-files.cjs`, `length-lib.cjs`, `import-cycles-lib.cjs` and `length-history.cjs` (its `SCOPES` and `WINDOW_DAYS`), and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/filenames/REPORT.md`.
