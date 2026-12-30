# Research for the blog

The harnesses and verified sources behind the posts at `/research`. A post's numbers have to be measured, not estimated (see the "Research posts" section of `AGENTS.md`), and this folder is where that happens. Reuse it rather than rebuilding it.

| Folder | What it's for |
| --- | --- |
| [`bibliography/`](./bibliography/) | Sources that were opened and checked, one file per topic. Cite from here. |
| [`corpus/`](./corpus/) | Scores every function in eight real TypeScript codebases at pinned commits, with ESLint, Biome and Oxlint. |
| [`agent-experiment/`](./agent-experiment/) | Hands a real lint error to Claude Code and Codex, exactly as `ultracite fix --claude/--codex` does, and measures what they change. |

Each harness keeps one post's output under `results/<topic>/`. The first topic is `cognitive-complexity`; set `RESEARCH_TOPIC` to write somewhere else.

## Dataset credit

Several of the studies, starting with React effects, use [AIDev](https://huggingface.co/datasets/hao-li/AIDev) by Hao Li, Haoxiang Zhang and Ahmed E. Hassan under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We sampled and filtered pull requests and commits, classified changes and published aggregate results. The code in each patch remains subject to its source project's terms.

## Safety rules

- Clone measured repos shallowly (`git clone --depth 1`, sparse where possible) into the gitignored `corpus/repos/`.
- Never install, build or run anything from a cloned repo. Only parse its files with this repo's own tooling.
- Bun's test runner doesn't skip gitignored folders, so a bare `bun test` from the repo root also finds the clones' own test files (and those in `out/` mirrors) and fails by the thousand. Use `bun run test`, which Turbo scopes to `packages/cli`, or move `corpus/repos/` and `corpus/out/` aside first.
- Never commit an agent's session log, stdout or stderr. They carry account details, so they're gitignored, and everything else `run-one.mjs` copies back is redacted (paths, home directory, session ids).
- Agents run in a temp directory outside the repo, so they can't load this repo's `CLAUDE.md` or `AGENTS.md`, or find this harness, from a parent directory.

## Corpus

What it measures, per function: cognitive complexity from Biome's `noExcessiveCognitiveComplexity`, and cyclomatic `complexity` from ESLint and Oxlint. The scores are joined exactly by function, against a local census rule that counts every function so shares have a denominator. The first post's results are in `corpus/results/cognitive-complexity/`: `REPORT.md` (method, findings and caveats), `results.json` and `tables.md`.

From the repo root:

```sh
bash research/corpus/scripts/clone.sh      # ~20 s: the 8 repos at their pinned SHAs (scripts/repos.json)
node research/corpus/scripts/run-all.cjs   # ~10 s: ESLint and Biome, Oxlint parity, calibration,
                                           # examples, results/<topic>/results.json and tables.md
```

Tools come from this repo: ESLint, the TypeScript parser and Biome from `packages/cli`, and Oxlint from the root `node_modules`. Nothing is installed.

**`eslint-plugin-sonarjs` isn't used in any study.** Its license, the Sonar Source-Available License, doesn't allow using other AI tools on the data it provides, and these studies are carried out with AI tools. Topics from before December 2026 did use it. That month its scores, counts and messages were taken out of every topic: cognitive complexity was measured again with Biome's rule, agent runs that had been given its reports were run again or dropped, hand ratings made with its scores in view were made again, and totals that counted it were recomputed. The numbers around those are the original measurements, so a report can name older tool versions than its scripts load today. Its rules were also taken out of the stored lists of what a census ran, so those lists don't show it. Reports that say how many earlier agent runs they looked at give the number that existed at the time, dropped runs included. A new script that needs the js-plugins preset takes `selectJsPlugins(["github", "react-doctor"])`, never the preset's default export.

To check a hand-written example before it goes in a post:

```sh
node research/corpus/scripts/score.mjs path/to/example.ts
```

Committed: `scripts/`, `calibration/` (hand-written edge cases), `examples/` (real functions copied with their licenses) and `results/<topic>/`. Regenerated and gitignored: `repos/`, `biome-input/` (Biome's config-free mirror of the sources) and `out/` (per-function rows).

`analyze.cjs` and `aggregate.cjs` are specific to complexity rules. For any other rule, start with the rule census.

### Rule census (any rule, every post)

`scripts/rule-census.cjs` runs Ultracite's own Oxlint presets over the corpus and counts diagnostics per rule and per repo, with hits per 10,000 lines. It covers every rule the presets enable, so one run answers "how often does rule X fire in real code?" for any post.

```sh
node research/corpus/scripts/rule-census.cjs --topic <slug> \
  [--presets core,react]          # presets under packages/cli/config/oxlint (default core,react)
  [--focus rule,rule]             # rules to tabulate first and keep per-hit rows for
  [--repos zod,hono]              # a subset of scripts/repos.json
  [--modes reported,raw]          # default both
  [--tables]                      # only rewrite rule-census.md from the stored JSON
# ~10 s for both modes over all 9 repos
```

- **Two modes.** `reported` lints the files as they are, so in-file `eslint-disable` / `oxlint-disable` comments are honoured: what `ultracite check` would print. `raw` lints a mirror (`out/rule-census/<slug>/mirror/`) with every disable directive rewritten to the same length, so it counts every occurrence, including the ones maintainers already suppressed. The difference between the two is a measure of how much a repo already enforces a rule.
- **Same files as every other measurement.** Files come from `collect-files.cjs`, passed to Oxlint as explicit lists with `--disable-nested-config`, so no config from a clone is read. Line counts match `results/cognitive-complexity/results.json`.
- **Type-aware rules never run** here (no `--type-aware`, and the clones have no `node_modules`), so they always count 0. `rule-census.json` marks them.
- **Outputs:** `results/<slug>/rule-census.json` (every enabled rule, per repo and pooled), `results/<slug>/rule-census.md` (focus rules, top 40, rules with no hits), and `out/rule-census/<slug>/<repo>.<mode>.json` (every hit of the focus rules, gitignored) for downstream sampling.
- **Pooled numbers exclude Ultracite's own CLI**, which is listed separately.
- **Checks.** The run fails if Oxlint lints a different number of files than it was given, or if a diagnostic maps to a rule the presets don't enable (that's how a scope alias such as `react-hooks` → `react` was found).

### Type escape hatches (second post)

The escape-hatch scripts build on the rule census:

| Script | What it does |
| --- | --- |
| `escape-hatch-census.cjs` | Parses every file (syntax only) and counts `any`, `unknown`, `!`, definite assignments, every kind of type assertion, `satisfies`, `@ts-*` comments and suppression comments, each classified by where it sits. Its `any` and `!` counts match the rule census's raw counts exactly. |
| `escape-hatch-linters.cjs` | Runs the same rules in Oxlint, ESLint (typescript-eslint, with type information for the calibration cases) and Biome, on `calibration/escape-hatches/` and on the raw mirror, and records every line where Biome disagrees. |
| `typed-census.cjs` | For repos that type-check without installing anything (zod, hono), runs typescript-eslint's type-aware rules and joins `no-unsafe-type-assertion` and `no-unnecessary-type-assertion` to each assertion site. It records the TypeScript diagnostics first, so unresolved types can't silently become `any`. |
| `sample-escape-hatches.cjs` | Draws a seeded sample of `any` and `!` sites, 12 per repo, and writes a classification worksheet with code context and permalinks. |
| `escape-hatch-tables.cjs` | Generates `results/type-escape-hatches/tables.md` from all of the above plus the hand classifications. |

```sh
T=type-escape-hatches
node research/corpus/scripts/rule-census.cjs --topic $T --focus typescript/no-explicit-any,typescript/no-non-null-assertion,typescript/ban-ts-comment
node research/corpus/scripts/escape-hatch-census.cjs --topic $T
node --max-old-space-size=8192 research/corpus/scripts/escape-hatch-linters.cjs --topic $T --calibration --corpus
node --max-old-space-size=8192 research/corpus/scripts/typed-census.cjs --topic $T --repos zod,hono
node research/corpus/scripts/sample-escape-hatches.cjs --topic $T
node research/corpus/scripts/escape-hatch-tables.cjs --topic $T
```

The method, findings and caveats are in `corpus/results/type-escape-hatches/REPORT.md`.

### Floating promises and async mistakes (third post)

The async scripts build on the rule census and add the first type-aware census of the whole corpus. They're prefixed `async-`:

| Script | What it does |
| --- | --- |
| `async-rule-inventory.cjs` | Lists the async and promise rules Ultracite's Oxlint (core, react, js-plugins), ESLint (core + type-aware, resolved with ESLint's own config resolver) and Biome presets turn on, and which need type information. |
| `async-census.cjs` | Parses every file (syntax only) and finds floating calls to same-file async functions, `.then`/`.finally` statements with no rejection handler, async functions passed straight to a call (by callee), `.map(async …)` by what happens to the array, `await` in loops, async functions without `await`, `void x;` statements, `.catch` handlers by what they do, and suppression comments naming an async rule. Its `await`-in-loop and async-without-`await` counts equal Oxlint's raw `no-await-in-loop` and `require-await` counts in every repo. |
| `async-typed-census.cjs` | Runs typescript-eslint's `no-floating-promises`, `no-misused-promises` and the other type-aware async rules with each repo's own tsconfig (project service), and the same rules in Oxlint's `--type-aware` mode (tsgolint). A probe rule reads the program typescript-eslint built for each file and records how many imports resolve, TypeScript's diagnostics, and the type of every bare call statement, so a repo whose dependencies don't resolve is measured but marked as a lower bound. |
| `async-repo-configs.cjs` | Records every line of each repo's root ESLint, Biome or Oxlint config that names one of these rules, with permalinks. |
| `async-linters.cjs` | Runs `calibration/floating-promises/` through the TypeScript compiler and Ultracite's Oxlint (type-aware), ESLint (core + type-aware) and Biome presets, plus Biome's nursery `noFloatingPromises`/`noMisusedPromises`. With `--corpus`, compares the shared syntactic rules on the raw mirror and records every line where Biome differs from Oxlint. |
| `async-detector-check.cjs` | Matches the syntactic detector's floating sites to typescript-eslint's, line by line, and records why the detector missed each typed hit. Detector-only sites are reviewed by hand in `results/floating-promises/detector-review.json`. Also compares Biome's inference-based rules with typescript-eslint. |
| `async-sample.cjs` | Draws a seeded sample (12 per repo) of floating-promise sites and `await`-in-loop sites, and writes worksheets with code context and permalinks. |
| `async-merge-labels.cjs`, `async-agreement.cjs` | Assemble `classifications.json` from the hand classification passes, then print a blind subset for a second rater (`--print`) and compute agreement (`--compute`). |
| `async-examples.cjs` | Copies the two agent-experiment subjects into `examples/floating-promises/` with their licenses, and checks they keep their violation when type-checked on their own. |
| `async-tables.cjs` | Generates `results/floating-promises/tables.md`. |
| `async-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh
node research/corpus/scripts/async-run-all.cjs   # ~7 min, most of it the typed census
```

Oxlint's type-aware mode needs `oxlint-tsgolint`, which is installed under `packages/cli`. The scripts find its platform binary and pass it through `OXLINT_TSGOLINT_PATH`. tsgolint refuses a tsconfig that names a `types` package that isn't installed, so on clones without `node_modules` it lints nothing type-aware in zod, tRPC, Next.js and VS Code. typescript-eslint carries on, which is why it's the reference here.

Biome's inference-based rules only work when the config sits at the root of the linted files. With `--config-path` pointing elsewhere they report nothing, so `async-linters.cjs` copies its config into the directory it lints and removes it afterwards.

The hand labels (`classifications.json`), the detector review (`detector-review.json`) and the history search (`history.json`) are inputs, not outputs. The method, findings and caveats are in `corpus/results/floating-promises/REPORT.md`.

### Security rules (fourth post)

The security-rule scripts build on the rule census. They share `security-lib.cjs`, which holds the catalogue of security rules (what each detects, as the calibration measured it) and loads Ultracite's presets for all three linters.

| Script | What it does |
| --- | --- |
| `security-inventory.cjs` | Reads the Oxlint (core, react, js-plugins), ESLint (core, type-aware, react) and Biome (core, react, plus Biome's recommended set) presets and records, for every security rule, which presets turn it on and whether it needs types. `--print-focus` lists the Oxlint names for the census. |
| `security-census.cjs` | Runs `rule-census.cjs` with the core, react and js-plugins presets, focused on every security rule they enable. |
| `security-linters.cjs` | `--calibration` runs the cases in `calibration/security-rules/` through each linter as Ultracite configures it: Oxlint default, with core's `env` re-declared on the root, with js-plugins, with `--type-aware`; ESLint untyped and type-aware; Biome, plus the Biome rules Ultracite leaves off. `--corpus` runs the security rules in ESLint and Biome on the census's raw mirror. Exports the runners. |
| `security-sink-census.cjs` | Parses every file (syntax only) and records each security sink: eval and the Function constructor (including aliases), string timers, `node:vm`, HTML writes, `dangerouslySetInnerHTML`, script elements, `javascript:` strings, cookie writes, `Math.random()`, `target="_blank"`, `window.open`, secret-looking strings and IP literals. Each site is joined to the security-rule diagnostics on its lines. |
| `security-sample.cjs` | Writes the classification worksheets and `sample.json` (every sink, plus a seeded sample of Biome `noSecrets` hits). `--print` prints the blind second-rater subset, `--compute` writes agreement into `classifications.json`. |
| `security-advisories.cjs` | Fetches the published GitHub advisories for the eight projects with `gh api`, both repository advisories and the global database by npm package. De-duplicates them and joins the hand labels from `advisory-classifications.json`. |
| `security-advisory-fixes.cjs` | For 25 fix commits (every XSS fix with a linked commit, the injection, ReDoS and a few contrast cases), downloads the changed files before and after the fix and lints both. |
| `security-examples.cjs` | Lints the agent-experiment subjects in `examples/security-rules/` and writes what fires to `examples.json`. |
| `security-tables.cjs` | Generates `results/security-rules/tables.md`. |

```sh
T=security-rules
node research/corpus/scripts/security-inventory.cjs --topic $T
node research/corpus/scripts/security-census.cjs --topic $T
node --max-old-space-size=8192 research/corpus/scripts/security-linters.cjs --topic $T --calibration --corpus
node research/corpus/scripts/security-sink-census.cjs --topic $T
node research/corpus/scripts/security-sample.cjs --topic $T --worksheet
node research/corpus/scripts/security-advisories.cjs --topic $T --fetch --build      # needs gh and the network
node --max-old-space-size=8192 research/corpus/scripts/security-advisory-fixes.cjs --topic $T   # needs gh
node --max-old-space-size=8192 research/corpus/scripts/security-examples.cjs
node research/corpus/scripts/security-tables.cjs --topic $T
```

- **Running the js-plugins preset.** `rule-census.cjs` runs it with the github and react-doctor plugins, which load from the root `node_modules`, and Oxlint applies them to every file. Type-aware Oxlint (`typescript/no-implied-eval`) needs `OXLINT_TSGOLINT_PATH`, which `security-linters.cjs` sets from the installed `oxlint-tsgolint`. It runs on the calibration cases only.
- **ESLint uses Ultracite's own preset modules.** The `ignores` block is dropped, because it ignores `build/` and `out/` and would skip `packages/next/src/build` and the mirror. Rules are filtered to the security set for the corpus run.
- **Advisories change over time.** `--fetch` writes the raw responses to `out/security-rules/advisories/` (gitignored), with the fetch date. New advisories show up in `advisories.json` as `unlabelled` until they're added to `advisory-classifications.json`.

The method, findings and caveats are in `corpus/results/security-rules/REPORT.md`.

### Dead code and duplication (fifth post)

The dead-code scripts build on the rule census. They share `dead-code-lib.cjs`, which defines what counts as a dead-code or duplication rule (unused names, dead values, unreachable code, the `no-useless-*` family, duplication) and holds the runners for Ultracite's Oxlint, ESLint and Biome presets and the TypeScript compiler. The runners keep each linter's exact message and help text, because that's what `ultracite fix --claude/--codex` hands an agent.

| Script | What it does |
| --- | --- |
| `dead-code-inventory.cjs` | Reads the Oxlint (core, react, js-plugins), ESLint (core, react, type-aware, resolved per file type with `calculateConfigForFile`) and Biome (core, react, plus Biome's recommended set) presets and records every dead-code and duplication rule they turn on, its options, test-file overrides, whether it needs types, and its fix kind. It also lines up each concept across the three linters and TypeScript. `--print-focus` lists the Oxlint names for the census. |
| `dead-code-census.cjs` | Runs `rule-census.cjs` with core, react and js-plugins, focused on every dead-code and duplication rule they enable. |
| `dead-code-linters.cjs` | `--calibration` runs `calibration/dead-code/` through Oxlint (as `ultracite init` wires it), ESLint (core, untyped and type-aware), Biome (core) and `tsc --noUnusedLocals --noUnusedParameters`, and keeps every message, help text, ESLint suggestion and Biome terminal note. `--autofix` records what each linter's own fix pass changes in each case. That pass is what `ultracite fix` runs before an agent sees anything: `oxlint --fix`, `eslint --fix`, `biome check --write`, and with `--unsafe`, `oxlint --fix-dangerously` and `biome check --write --unsafe`. `--corpus` runs the same rules in ESLint and Biome on the census's raw mirror and records every line where the linters disagree. |
| `dead-code-disagreements.cjs` | Explains each of those disagreements from the code on the line: a `_` prefix, a parameter before a used one, a rest sibling, a catch binding, `satisfies` statements, initializers, type imports. |
| `dead-code-typed.cjs` | Type-checks every TypeScript file with its nearest tsconfig plus `noUnusedLocals`, `noUnusedParameters`, `allowUnreachableCode: false` and `allowUnusedLabels: false`, records what each repo's own tsconfigs set, and compares TypeScript's diagnostics with the lint rules by file, line and name. |
| `dead-code-exports.cjs` | Builds one TypeScript program per repo (the measured package, its tests and sibling packages; no `node_modules`) and resolves every reference to every export. Workspace package names and `dist/` paths are mapped back to source. Classifies each export (used in source, public API from `package.json` entry points, used elsewhere, loaded by name, used only in its own file, unreferenced) and each file. Not run for Next.js and VS Code, whose clones are sparse. |
| `dead-code-clones.cjs` | A token clone detector on typescript-estree tokens: Type-1 and Type-2 (identifiers and literals normalized), maximal clone classes of at least 50 tokens and 5 lines (jscpd's defaults; 100 tokens as a sensitivity check), plus whole-function and branch clones. It covers source, tests and vendored code, and finds the clones a duplicated-branch rule could see. |
| `dead-code-markers.cjs` | Suppression comments naming these rules, `void x;` and `x;` statements, `_`-prefixed bindings by kind, and each repo's own config lines for these rules. |
| `dead-code-sample.cjs` | `--worksheet` draws the seeded samples (unused names, dead stores, clones, candidate unused exports) and writes worksheets with code context and permalinks. The sample is then frozen in `sample.json`: reruns rewrite the worksheets from it, and `--resample` draws again. `--print` prints the blind second-rater subset, and `--compute` writes agreement into `classifications.json`. |
| `dead-code-merge-labels.cjs` | Assembles `classifications.json` from the hand classification passes, with the codebooks and shares weighted by repo population. |
| `dead-code-history.cjs` | For each confirmed historical bug in `history.json`, downloads the files at the fix's parent commit with `gh api` (falling back to `raw.githubusercontent.com` when the API is rate-limited) and lints them with all three linters and `tsc`, recording which rules fire on the buggy lines. |
| `dead-code-examples.cjs` | Lints the agent-experiment subjects in `examples/dead-code/` and writes what fires to `examples.json`. |
| `dead-code-tables.cjs` | Generates `results/dead-code/tables.md`. |
| `dead-code-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh
node research/corpus/scripts/dead-code-run-all.cjs   # ~6 min; --skip-history skips the gh downloads
```

- **Raw mode matters here.** The census's raw mirror neutralises `eslint-`/`oxlint-disable` comments only. `biome-ignore` and `@ts-expect-error` comments aren't touched, and `dead-code-markers.cjs` counts them instead.
- **ESLint and Oxlint don't share `no-unused-vars` defaults.** Ultracite sets no options in either. typescript-eslint's defaults have no ignore patterns, while Oxlint's skip `_`-prefixed names, so the two report different sets on the same code (`disagreements.json`).
- **The unused-export analysis needs no installs.** TypeScript resolves modules from tsconfig `paths` and relative imports. A fallback maps workspace package names through their `package.json` `exports`, and maps relative imports of `dist/` back to `src/`. Each repo's resolution rate is recorded. Imports of third-party packages don't resolve, and that doesn't matter for whether the repo's own exports are used.
- **Hand inputs.** The label files the classification passes write go to `out/dead-code/labels-*.json` (gitignored). `classifications.json` keeps them all, with both raters, so `tables.md` regenerates without them. `history.json` and `decision-history.json` are hand inputs too.

The method, findings and caveats are in `corpus/results/dead-code/REPORT.md`.

### Import cycles and barrel files (sixth post)

The import-cycles scripts build on the rule census and on the whole-program TypeScript analysis of `dead-code-exports.cjs`. They share `import-cycles-lib.cjs`, which holds the topic's paths, the module resolution used to build each repo's file graph (TypeScript's own, then workspace package names and `dist/` paths mapped back to source), and runners for Ultracite's Oxlint, ESLint and Biome presets. The Oxlint runner keeps each diagnostic's `note`, where `import/no-cycle` prints the cycle path; Ultracite's agent handoff keeps it in the diagnostic's `raw` object.

| Script | What it does |
| --- | --- |
| `import-cycles-inventory.cjs` | Reads the Oxlint (core, react, js-plugins), ESLint (core, react, type-aware, resolved with `calculateConfigForFile`) and Biome (core, type-aware) presets and records every import-graph rule: cycles, self-imports, barrels and re-exports, namespace imports, restricted imports, type-only imports. For each: options, defaults (Oxlint's `configuration_schema.json`), whether it reads other modules, whether it needs types or Biome's project scanner, and ESLint's resolver settings. |
| `import-cycles-census.cjs` | Runs `rule-census.cjs` with core, react and js-plugins, focused on the import-graph rules those presets enable. |
| `import-cycles-graph.cjs` | Builds one TypeScript program per repo and records every import-like statement: kind (import, namespace, side-effect, `export … from`, `export *`, `export * as`, `import()`, `require()`), whether it's type-only, and whether it survives `ts.transpileModule` with the repo's own `verbatimModuleSyntax`. From that it computes strongly connected components under six edge models (all static edges, each linter's, runtime, runtime plus lazy loads), classifies every runtime cycle and every Oxlint report's cycle path (type-only, barrel-induced, top-level-use, late-use; the top-level detector follows top-level calls through local functions and classes), and measures barrels, what a consumer loads through an internal barrel versus directly, `export *` chains, namespace imports by use, and the `import type` and lazy edges that already keep cycles out of runtime. It also runs Oxlint and checks that the graph predicts every `import/no-cycle` report. |
| `import-cycles-linters.cjs` | `--calibration` runs `calibration/import-cycles/` (one directory per case) through Oxlint (core + react, and with js-plugins), ESLint (core, and core + react) and Biome (core + type-aware, and core), with every message, help text and note. `--autofix` records what each fix pass does to the cases and whether cycle reports change. `--corpus` runs ESLint's import rules on each clone in a fresh process started in the clone root, and Biome's on a copy of every file the graph loaded, then matches every cycle report against a model of that linter: a step-by-step simulation of `import-x/no-cycle`, and Biome's edge rules. It also runs `oxlint --fix` on a copy of each repo and recounts the cycle reports, applies `unicorn/prefer-export-from`'s dangerous fix alone and compares every file's exported names, and runs the ESLint process-state experiment. |
| `import-cycles-history.cjs` | For each confirmed bug in `history.json`, downloads the cycle's files at the fix's parent commit with `gh api` (or `raw.githubusercontent.com`) and lints them with all three cycle rules. |
| `import-cycles-sample.cjs` | `--worksheet` draws the seeded sample of Oxlint reports (frozen in `sample.json`) and writes a worksheet without the automatic labels; `--print` writes the blind subset for the second rater; `--compute` writes `classifications.json` with both raters, agreement and κ, including against the automatic labels. |
| `import-cycles-examples.cjs` | Lints the agent-experiment subjects in `examples/import-cycles/` with all three linters and `tsc`, and checks the behaviour their headers claim by running transpiled copies of the subjects (never a clone): subject A's import-order TDZ, and which modules subject B's importers load through the barrel and directly. |
| `import-cycles-tables.cjs` | Generates `results/import-cycles/tables.md`. |
| `import-cycles-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh
node research/corpus/scripts/import-cycles-run-all.cjs   # ~6 min; --skip-history skips the gh downloads
```

- **The graph predicts the linters exactly.** Oxlint's 996 `import/no-cycle` reports match the graph's Oxlint edge model one for one. ESLint's 545 match the import-x simulation, and Biome's 1,168 match its model except for 45 edges Biome doesn't resolve (tsconfig path aliases and `..` imports). If a rerun disagrees, a tool version or the resolution changed.
- **Run ESLint's cycle rule in a fresh process per project.** In one process, linting another repo first lowers Excalidraw's count from 241 to 222 (`eslintState` in `linters.json`). Run it from the project root, too: when `eslint-import-resolver-typescript` can't be found from the linted directory, the rule reports nothing and prints no warning.
- **Biome's project rules need its config at the root of the linted files**, and Ultracite's Biome preset ignores `**/out`. So Biome lints copies under the system temp directory (`ultracite-research-import-cycles/`). ESLint's copies stay under the gitignored `out/import-cycles/`, because its resolver packages are looked up from the project directory.
- **Raw mode undercounts the module-graph rules.** The census's raw mirror holds only the corpus files, without tsconfig, package.json or other files, so its `import/no-cycle` count (953) is lower than reported (996) for resolution reasons. The corpus has no disable comment naming these rules.
- **Hand inputs.** The rater labels go to `out/import-cycles/labels-*.json` (gitignored), and `classifications.json` keeps both raters. `history.json` and `decision-history.json` are hand inputs too.

The method, findings and caveats are in `corpus/results/import-cycles/REPORT.md`.

### Accessibility rules (seventh post)

Only three of the eight corpus repos have JSX (Excalidraw, Next.js, tRPC: about 100,000 lines), so this topic extends the corpus for itself. `scripts/repos-accessibility.json` adds four React codebases, cloned shallow and sparse by `scripts/a11y-clone.sh` at pinned SHAs:

| Repo | What it is | Measured | License |
| --- | --- | --- | --- |
| shadcn-ui/ui | the copy-paste component registry | `apps/v4/registry/new-york-v4/{ui,blocks}` | MIT |
| radix-ui/primitives | accessibility-focused primitives | `packages/react` | MIT |
| adobe/react-spectrum | React Aria Components (hooks and spread props) | `packages/react-aria-components/src` | Apache-2.0 |
| supabase/supabase | Supabase Studio, an app on a shadcn-derived design system | `apps/studio/{components,pages}` | Apache-2.0 |

`repos.json` and every earlier topic's numbers are unchanged. The extra list is loaded only when `CORPUS_REPO_LISTS=repos-accessibility.json` is set (`a11y-lib.cjs` sets it). Two backwards-compatible changes make the shared scripts work with it:

- `collect-files.cjs` appends the repos of any list named in `CORPUS_REPO_LISTS` and exports the merged `config`.
- `rule-census.cjs` reads that `config` and takes `--files jsx`, which keeps only `.tsx`/`.jsx` files so that rates are per JSX line. No `.js`, `.mjs` or `.cjs` file in the corpus contains JSX (checked by parsing).

With the variable unset and no `--files`, both scripts produce identical results: an earlier topic's census was rerun with the old and new scripts on the same inputs, and only the order of per-hit rows differed, because Oxlint lints in parallel.

The scripts are prefixed `a11y-` and share `a11y-lib.cjs`. It defines the topic's accessibility rules: `jsx-a11y/*`, `astro/jsx-a11y/*`, Biome's `a11y` group, `github/a11y-*`, `react/button-has-type` (and Svelte's), the 102 rules react-doctor files under "Accessibility" in its own registry, and `svelte/valid-compile`. It also holds the concepts the linters share and runners for Ultracite's presets. The ESLint runner survives a rule crash: eslint-plugin-jsx-a11y's `prefer-tag-over-role` throws on one Supabase file.

| Script | What it does |
| --- | --- |
| `a11y-inventory.cjs` | Every accessibility rule per linter, preset and file type. Covers Oxlint's presets, ESLint resolved with `calculateConfigForFile` for `.tsx`, `.jsx`, `.js`, `.astro`, `.vue`, `.svelte`, Angular `.ts` and `.html`, and Biome's a11y group with `biome explain`. Records options, the concept table and the gaps. `--print-focus` lists the census's focus rules. |
| `a11y-census.cjs` | `rule-census.cjs` with core, react and js-plugins, `--files jsx`, over the seven repos with JSX. |
| `a11y-linters.cjs` | `--calibration`: `calibration/accessibility/cases.tsx` (87 cases and 42 cheap or right edits, each marked with its base case and whether it fixes the barrier), the same ten barriers in `.js`, `.jsx`, `.html`, `.vue`, `.svelte`, `.astro` and an Angular template, and the crash case. Each runs through Oxlint (init's root config, then with js-plugins), ESLint and Biome, with every message and the help the agent handoff carries. `--autofix`: what each fix pass does to each case, including Biome's unsafe-fix loop and a broken `<marquee>` fix. `--corpus`: ESLint and Biome on every JSX file, raw and reported. |
| `a11y-disagreements.cjs` | Maps every corpus report to its JSX element and describes the elements the linters disagree on: tag, role, spread, aria-hidden, labels. |
| `a11y-markers.cjs` | Suppression comments that name accessibility rules, with reasons, whether the rule still fires there, and each repo's own lint config lines. |
| `a11y-jsx-census.cjs` | What JSX rules can't see. Counts custom components against DOM elements, literal against dynamic accessibility props, spreads, and onClick on non-interactive elements and on components. Resolves interactive and labelled components to their definitions in the same repo. `--lint` runs two counterfactual lints: telling jsx-a11y what each component renders (`settings["jsx-a11y"].components`), and blanking spreads on DOM elements. |
| `a11y-sample.cjs` | The seeded sample (hit sites, counterfactual sites, every suppression), frozen in `sample.json`. `--worksheet`, `--print` (blind subset) and `--compute` (both raters, weighted shares, κ). |
| `a11y-history.cjs` | Downloads each confirmed fix's files at the parent commit (`gh api`, falling back to `raw.githubusercontent.com`) and lints them, raw and reported, with all three linters. |
| `a11y-examples.cjs` | Lints and type-checks the two agent-experiment subjects and runs their behaviour oracle on the subjects and on 20 hand-made variants (the evasion matrix on real code). The oracle uses React from the Bun store, a wrapped JSX runtime and synthetic key events; it needs no DOM. |
| `a11y-tables.cjs` | Generates `results/accessibility/tables.md`. |
| `a11y-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
node research/corpus/scripts/a11y-run-all.cjs   # about 6 min; --skip-history skips the gh downloads
```

- **Copies outside `out/`.** Ultracite's Oxlint and Biome presets ignore `**/out`, so fix-pass and history copies are linted under the system temp directory (`ultracite-research-accessibility/`). Their Oxlint configs stay in the repo, so the js-plugins specifiers resolve.
- **Biome on the corpus** runs a dedicated config with exactly the a11y rules core sets, for the same reason. Calibration uses the presets themselves.
- **Astro.** eslint-plugin-astro loads eslint-plugin-jsx-a11y from `process.cwd()` when it is imported. The calibration loads the Astro preset from `packages/cli`, as it would load from a project where `ultracite init` installed it.
- **Biome's `--write --unsafe` can hang.** Biome 2.5.15 loops on `<div aria-activedescendant>`, so every Biome write takes a timeout, and the hang is recorded.
- **Hand inputs:** `history.json`, `history-verdicts.json`, `decision-history.json`, `barrier-match.json`, and the rater labels (`out/accessibility/labels-*.json`, kept in `classifications.json`).

The method, findings and caveats are in `corpus/results/accessibility/REPORT.md`.

### TODO comments and self-admitted technical debt (eighth post)

The TODO-comment scripts build on the rule census. They're prefixed `todo-` and share `todo-lib.cjs`, which holds the comment scanner (typescript-estree's `comments`, what ESLint's `getAllComments()` returns, so strings, template literals, identifiers and JSX text never count), what counts as a task marker and how each is written (owner, issue or PR, tracker key, date, version, condition), matchers that reimplement each rule from its source, and runners for Ultracite's presets that keep every message and help text.

The rules are `no-warning-comments` (Oxlint core, ESLint core) and `unicorn/expiring-todo-comments` (ESLint core; Oxlint has no port). Biome has none: no rule in its schema or `biome explain` is about task markers, and its rules-sources page maps nothing to them.

The eight corpus repos are measured as in every topic, Ultracite's CLI separately, and the four React codebases from the accessibility post (`repos-accessibility.json`, all source files rather than only `.tsx`) as a separate set, because Supabase Studio is the only application code in either list.

| Script | What it does |
| --- | --- |
| `todo-census.cjs` | Every comment in every corpus file, and every occurrence of TODO, FIXME, XXX, HACK, BUG, NOTE, OPTIMIZE, REVIEW, TBD, "to do" and JSDoc `@todo`, classified as a marker, prose or embedded (`definitions` in the output). For each marker: where it sits in its comment, case, decoration, what follows it, the comment kind (line, block, JSDoc, JSX, trailing), and its format: `TODO(person)` against `TODO(topic)` (persons are commit authors in the history clone), `TODO@name`, issue and PR references, tracker keys, URLs, dates, versions, conditions (strict and loose), area tags such as `TODO-APP`, unicorn's `[conditions]`, and whether it's bare. |
| `todo-inventory.cjs` | The rules per linter and preset: every Oxlint preset (top level and overrides) and `oxlint --rules`; ESLint core, core + react and core + type-aware resolved with `calculateConfigForFile`, with each rule's meta; Biome's 565 schema rules and `biome explain`, and Biome's rules-sources page (fetched once with `gh api`, `--fetch`). |
| `todo-rule-census.cjs` | `rule-census.cjs` with core, react and js-plugins over the eight repos and Ultracite, focused on `no-warning-comments` and `no-inline-comments`. |
| `todo-linters.cjs` | `--calibration`: `calibration/todo-comments/cases.tsx` (77 cases, with a `package.json` that gives unicorn a version, a dependency and an engine) through Oxlint (init's root config), ESLint core + react (inline config ignored and honoured) and Biome core, with every message and the help the handoff carries. `--autofix`: what each fix pass does to the cases' comments. `--corpus`: the focus rules on every file of all thirteen repos, raw and reported, every diagnostic joined to its comment and marker, and the matchers checked against the real rules comment by comment. `--options`: `no-warning-comments` alone with other values of `location`, `decoration` and `terms`. |
| `todo-markers.cjs` | Each repo's own lint configs at its pinned commit (lines naming these rules, and shared configs that would enable them implicitly), disable comments naming them, and markers inside or next to suppression comments. |
| `todo-issues.cjs` | The state of every GitHub issue or PR a marker references (`gh api`, read-only, cached with the fetch date), at the fetch date and at the pinned commit; candidate stale markers, joined to the hand verdicts in `stale-check.json`. |
| `todo-history-clone.sh` | Bare history clones under `repos/history/`: the six smaller repos without blobs over 1 MB; Next.js and VS Code with commits and trees only, then `git backfill --sparse` for the measured source directories. |
| `todo-history.cjs` | `--blame`: the age of every marker line at the pinned commit (`git blame -w -M`, with the repo's `.git-blame-ignore-revs`). `--survival`: every marker added or removed on the mainline in the measured package's source, in every layout it has had, tracked through moves, renames and rewordings, with Kaplan–Meier survival for markers added 2018–2024. `--classify`: what happened to the code around each removal, after Zampetti et al.: file deleted, enclosing function deleted, unchanged or changed. `--sample`: the stratified removal sample and its worksheet. |
| `todo-sample.cjs` | The two hand classifications: 102 markers at the pinned commits (type after Maldonado and Shihab, on hold after Maipradit et al., still valid, resolvable in its own file, changes behaviour, deleting it loses information) and the 89 removals (addressed, already done, dropped with the debt remaining, code deleted or moved, rewritten). `--worksheet`, `--print` (blind subsets of 36 and 30), `--compute` (both raters, weighted shares, κ). |
| `todo-agent-runs.cjs` | Marker lines added or removed in every committed agent-experiment run (net diff and each attempt's or step's own patch), per topic and agent. |
| `todo-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a file, runs it in a fresh Node process against stubs, and returns a trace and a verdict. |
| `todo-examples.cjs` | Checks the subjects' verbatim blocks against their commits, lints and type-checks them, and runs the oracle on them and on 20 hand-made variants (the evasion matrix on real code). |
| `todo-tables.cjs` | Generates `results/todo-comments/tables.md`. |
| `todo-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # about 3 min, 1.3 GB
node research/corpus/scripts/todo-run-all.cjs          # about 40 min, 33 of them history; --skip-history, --skip-gh, --skip-census
```

- **The matchers predict the rules exactly.** `todo-lib.cjs` reimplements `no-warning-comments` (ESLint 10.12.0's source; Oxlint documents the same options and defaults) and the shape of comment unicorn can report. On the calibration and on every corpus comment they agree with ESLint and Oxlint; if a rerun disagrees, a tool version changed.
- **Raw mode.** ESLint's raw runs use `noInlineConfig` on the original files, and so does every per-marker table.
- **unicorn needs package.json.** `unicorn/expiring-todo-comments` reads the nearest `package.json`, so ESLint lints the clones in place (read only) rather than a mirror, whose nearest `package.json` would be this repo's.
- **The history step is slow on Next.js.** Blame and the removal classification follow files into older paths the backfill didn't cover, and git fetches those blobs one at a time (read-only).
- **History clones stay out of the corpus clones.** `todo-history-clone.sh` writes bare repos under `repos/history/`; `clone.sh` and every earlier topic's file lists are unchanged. Backfill needs cone-mode sparse patterns, which the script writes into each bare repo.
- **Hand inputs:** `stale-check.json` and `decision-history.json` (one rater), and the rater labels (`out/todo-comments/labels-*.json`, kept in `classifications.json`).
- **No shared script changed.** The topic only reads `collect-files.cjs`, `rule-census.cjs` (through `todo-rule-census.cjs`, with `CORPUS_REPO_LISTS` unset so the census pools the same eight repos) and `dead-code-lib.cjs`.

The method, findings and caveats are in `corpus/results/todo-comments/REPORT.md`.

### Sorting object keys (ninth post)

The sort-keys scripts are prefixed `sort-keys-` and share `sort-keys-lib.cjs`. It holds the topic's paths and repos, the three rules reimplemented from their sources (each linter's key names, comparator and grouping, Oxlint's fix conditions and the order each fix produces), the path-based matching that finds the same object before and after a fix, and runners for Ultracite's Oxlint, ESLint and Biome presets that keep every message and help text.

The rules are `sort-keys` (Oxlint core, with a fix that `oxlint --fix` applies; ESLint core, through `@eslint/js` `configs.all`, default options, no fix) and Biome's `useSortedKeys` (an assist source action that `biome check --write` applies). All three are off in the TanStack presets, and Biome's is off for `package.json`.

The eight corpus repos are measured as in every topic, Ultracite's CLI separately (it enforces the rule), and the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set. History and the merge simulation use the TODO post's history clones.

| Script | What it does |
| --- | --- |
| `sort-keys-inventory.cjs` | The rules per linter and preset: every Oxlint preset (and `oxlint --rules`, `configuration_schema.json`, `--print-config` of init's config), ESLint core, core + react, core + tanstack and core + type-aware resolved with `calculateConfigForFile`, Biome's core and tanstack assist actions with `biome explain`, this repo's own override, and the agent prompt's lines about behaviour and "Left for review". |
| `sort-keys-census.cjs` | Every object literal in every corpus file, through ESLint's own `Linter` and the TypeScript parser, with scope analysis: each key as each linter names it, key and value kinds, side effects, spreads, computed keys, comments and blank lines between keys; sorted under each comparator, ESLint's report count, Oxlint's fix blocker, the chance a random order is sorted; where the object goes (variables followed through their references, nested objects through the outermost literal) and every order-observing sink on the way; known order-sensitive shapes. Also counts object patterns, type literals, interfaces, enums and JSX attribute lists. |
| `sort-keys-linters.cjs` | `--corpus`: Oxlint's `sort-keys` alone, ESLint core filtered to `sort-keys` and Biome's `useSortedKeys` alone, on every file of all thirteen repos, raw and reported, every diagnostic joined to its object. The reimplementations must predict every raw report, object by object (they do), and every disagreement between linters is explained by names, grouping or comparator. |
| `sort-keys-calibration.cjs` | `calibration/sort-keys/` (80 cases: 55 shapes, 20 runnable behaviour cases and 5 inference cases) through Oxlint (init's config and `sort-keys` alone), ESLint core + react and Biome (core and the action alone), then through every fix pass and a hand sort by ESLint's grouping. Records key orders, where comments went and what's still reported, runs the behaviour cases in Node, type-checks the inference cases, and renders the style cases with React 19 and resolves them with Lightning CSS (both from the Bun store). |
| `sort-keys-fixes.cjs` | Both fixes on copies of every corpus file: objects rewritten, predicted against actual order, lines changed, objects skipped and why, convergence in one pass, where comments went (heading comments, commas), blank-line groups, keys across spreads, a parse of every fixed file, the static signs that the new order can change behaviour, and each repo type-checked with its own tsconfig before and after (an overlay; nothing installed). |
| `sort-keys-markers.cjs` | Each repo's lint and format configs at its pinned commit (`git show` on the history clones), sorting plugins in its `package.json` files, disable comments naming these rules, and each repo's sorted share. |
| `sort-keys-history.cjs` | `--events`: every mainline commit in the measured source, both versions of each modified file parsed with TypeScript, objects matched by an anchor of the names above them; where new keys went and whether the object was sorted before and after. `--merge`: for objects that gained keys in two commits, both insertions replayed as concurrent edits of the same base with `git merge-file`, at the authors' positions, at sorted positions and both appended, with and without trailing commas. Missing blobs are never fetched (`GIT_NO_LAZY_FETCH=1`). |
| `sort-keys-sample.cjs` | The hand classification: 100 objects ESLint reports, stratified by repo and flow (frozen in `sample.json`); `--worksheet`, then the blind subset of 36 for the second rater, `--compute` (both raters, weighted shares, κ). |
| `sort-keys-hand-checks.cjs` | Recomputes the populations of the one-rater checks kept in `iteration-check.json` (every rewritten object seen iterated) and `effect-order-check.json` (16 sampled side-effect swaps), fails if a verdict is missing, and writes `inference-check.json`. |
| `sort-keys-agent-runs.cjs` | Key order in every committed agent-experiment run: sort-keys reports before and after, object literals the agents wrote or moved and whether they're sorted, objects they reordered, and what the fix pass reordered after them. |
| `sort-keys-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a file, runs it in a fresh Node process, and returns a trace that keeps key order and exact strings. |
| `sort-keys-examples.cjs` | Checks the subjects' verbatim blocks against their commits, lints and type-checks them, records what each fix pass does to them, and runs the oracle on them and on 14 hand-made variants. |
| `sort-keys-tables.cjs` | Generates `results/sort-keys/tables.md`. |
| `sort-keys-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
node research/corpus/scripts/sort-keys-run-all.cjs      # about 15 min, 10 of them history; --skip-history, --skip-census
```

- **The reimplementations predict the rules exactly.** On all thirteen repos, every ESLint report (16,861 on the corpus), every Oxlint report and whether it has a fix, and every Biome report land on the object the reimplementation predicts, and nowhere else. The fixes' new key orders match the prediction for every rewritten object but one: Oxlint sorts with `sort_unstable_by`, which swapped a getter and setter pair in a 30-key Vite object.
- **Copies outside `out/`.** The fix passes, mirrors and the calibration run in `$SORT_KEYS_TMP` (default: the system temp directory's `ultracite-research-sort-keys/`), because Ultracite's presets ignore `**/out`.
- **Oxlint runs `sort-keys` alone** (every category off) for the corpus and the fixes, so no other rule's fix can apply. Core sets it to `"error"` with no options, so it's the same rule with the same options; the shared rule census (`rule-census.cjs`, core + react) is run too, and the calibration uses init's config.
- **Biome on the corpus** runs the action alone (`assist.actions.source.useSortedKeys: "on"`, linter and formatter off). The calibration uses the core preset too, which also turns on `useSortedInterfaceMembers` and `useSortedAttributes`.
- **The type-check overlay** builds one TypeScript program per repo from its own tsconfig and swaps in the fixed files through the compiler host. Only zod and hono resolve every import; elsewhere unresolved packages are `any`, so a broken inference can't show. Diagnostics are compared by file and code, because sorting changes the property order TypeScript prints in a message.
- **Hand inputs:** `decision-history.json`, `iteration-check.json` and `effect-order-check.json` (one rater), and the rater labels (`out/sort-keys/labels-*.json`, kept in `classifications.json`).
- **No shared script changed.** The topic reads `collect-files.cjs`, `dead-code-lib.cjs` and `tools.cjs`, and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS` unset.

The method, findings and caveats are in `corpus/results/sort-keys/REPORT.md`.

### React effects and dependency arrays (tenth post)

The effects scripts are prefixed `effects-` and share `effects-lib.cjs`. It holds the topic's paths and repos, the hook inventory (every hook call with a dependency array, parsed with ESLint's own `Linter`, the TypeScript parser and its scope analysis: what each dependency is, what the callback reads, and what an effect's body does), the rules per linter, runners for Ultracite's Oxlint, ESLint and Biome presets that keep every message, label, help text and suggestion, and the join from a diagnostic to its hook. `effects-runtime.cjs` runs real React 19 (react and react-dom/client from the repo's Bun store) on a minimal DOM written for it, with fake timers and a render cap that turns an update loop into a recorded loop.

The rules: `react-hooks/exhaustive-deps` and the rest of eslint-plugin-react-hooks 7 (ESLint react preset, every non-deprecated rule; scoped to `.jsx`/`.tsx`), Oxlint's `react/exhaustive-deps` (reported as `react-hooks(exhaustive-deps)`) and the 22 React Compiler rules of its react preset (`exhaustive-effect-dependencies`, `memo-dependencies`, `set-state-in-effect`, `rule-suppression`, …), Biome's `useExhaustiveDependencies` and `useHookAtTopLevel` (react preset), and react-doctor's effect rules (ESLint react preset, Oxlint's opt-in js-plugins).

The eight corpus repos are measured as in every topic, and the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set; Supabase Studio has two-thirds of all effects. History uses the TODO post's history clones (Excalidraw, Next.js, tRPC, Hono's `hono/jsx`); the React set has only shallow clones.

| Script | What it does |
| --- | --- |
| `effects-inventory.cjs` | The rules per linter and preset: Oxlint's react and js-plugins presets with `oxlint --rules` (category, fix kind) and `--print-config` of init's config; ESLint core + react resolved with `calculateConfigForFile` for `.tsx`, `.jsx`, `.ts`, `.js` and a test file, each react-hooks rule's meta, and the React Compiler options and feature flags the plugin runs with; Biome's react preset with `biome explain`; react-doctor's effect rules in each preset; the agent prompt's lines and the AGENTS.md template's lines about hooks. |
| `effects-census.cjs` | Every `useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useCallback`, `useMemo`, `useImperativeHandle` and custom hook that takes a dependency array: the array's form and size, each dependency's kind (prop, state, setter, ref, `ref.current`, context, memo, a custom hook's value, a function or object built in render, a constant, an import, outer scope), what the callback reads from the component, and for effects the cleanup, setState (direct or in a callback), fetching, subscriptions, listeners, timers, observers, the DOM, refs, prop callbacks and async; then a mechanical reading in the categories of react.dev's "You Might Not Need an Effect". |
| `effects-linters.cjs` | Oxlint (core + react, extends only), ESLint (core + react, hook and react-doctor effect rules), the counterfactual ESLint run with the react block on every `.ts`/`.js` hook file, Biome (the two rules) and react-doctor through Oxlint's js-plugins, raw (disable comments neutralised) and reported, each diagnostic joined to its hook. |
| `effects-disagreements.cjs` | Per hook, every view's dependency-rule diagnostics, their kinds and the names they list; the overlap; and for every hook one implementation flags and another doesn't, the reason, from the file type, the hook name, and what each listed name is in the callback (a `.ts` file ESLint doesn't lint, `useInsertionEffect`, an unnecessary dependency in an effect, a member path, a function without captured values, a `useEffectEvent` from another module, …). |
| `effects-fixes.cjs` | On copies with disable comments neutralised: ESLint's suggestion applied to every flagged hook (once, and repeated until nothing changes), `oxlint --fix`, `--fix-dangerously`, `biome check --write` and `--write --unsafe`, each with the dependency rule alone. Per rewritten hook: dependencies added and removed by kind, and the signs that it now runs more often, loops, runs less often, or throws (a function or object built in render, a setState feedback, a removed reactive dependency, a dependency declared after the hook, an optional chain dropped); then ESLint's own "changes on every render" verdict on the result. |
| `effects-markers.cjs` | Every directive comment in every measured file (typescript-estree comments): rules named, reason, nearby comment, scope, the hook it covers and whether each linter still flags that hook raw and reported; the ranking of every rule the same repos suppress; the shared census's raw-minus-reported per rule; each repo's own lint config lines about hooks at the pinned commit. |
| `effects-calibration.cjs` | `calibration/react-effects/cases.tsx` (53 shapes) through Oxlint (init's config), react-doctor, ESLint (inline config ignored and honoured) and Biome (presets), with a custom-hook configuration for each, and through every fix pass; `behaviour/` (10 runnable cases, each with a hand-written right fix) rendered with React 19 as written, right and after each fix, one fresh process per version; and 10 validation cases checking the runtime against behaviour react.dev documents. |
| `effects-history.cjs` | `--disables`: every hook-rule disable comment added or removed on the mainline, paired into lives. `--bugs`: commits whose message points at an effect bug, each hook-bearing file linted at the parent and at the commit, and a worksheet for the hand reading. `--scale`: commits touching a one-line dependency array. Only `git log` and `git show`, with `GIT_NO_LAZY_FETCH=1`. |
| `effects-sample.cjs` | The hand classifications: 100 flagged hooks stratified by repo and by which linters flag them (frozen in `sample.json`), the blind subset of 36, every dependency-rule suppression (101) and its blind subset of 30; `--compute` writes both raters, weighted shares and κ to `classifications.json`. |
| `effects-agent-runs.cjs` | Hooks, effects and dependency-rule diagnostics in every committed agent-experiment run, before and after, and what the agents added, removed or changed. |
| `effects-oracle.cjs` | The behaviour oracle for the three subjects: loads a file into React 19 in a fresh process, drives the props, events and timers that matter, and returns a trace and a verdict. |
| `effects-examples.cjs` | Checks the subjects' verbatim blocks against their commits, type-checks them with React's types, lints them as committed and as prepared (upstream disable comments removed), runs every fix pass and the oracle, and does the same for hand-made variants. |
| `effects-tables.cjs` | Generates `results/react-effects/tables.md`. |
| `effects-run-all.cjs` | Runs all of the above in order. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
node research/corpus/scripts/effects-run-all.cjs        # about 10 min; --skip-history, --skip-census
```

- **The runtime is checked first.** Ten validation cases compare it with behaviour react.dev states (no array runs after every render, an empty array once, cleanup with the old values first, Strict Mode's extra cycle, the stale counter, the update loop, Effect Events reading the latest props, layout effects first, an object dependency re-running every render, a same-value setState bailing out). All pass.
- **Copies outside `out/`.** Mirrors, fix passes, calibration and history copies live under `$EFFECTS_TMP`, because Ultracite's presets ignore `**/out`.
- **ESLint's react block is scoped to `.jsx`/`.tsx`.** The `eslint` view is Ultracite as configured; `eslint-all` adds the same block on every `.ts`/`.js` file with a hook, the counterfactual the disagreements and fixes use.
- **Disable comments and the React Compiler.** Oxlint's compiler rules skip a component that contains a disable comment for `react-hooks/exhaustive-deps` or `rules-of-hooks` and report `react/rule-suppression` instead, so raw and reported differ for the compiler rules on the whole component. eslint-plugin-react-hooks 7.1.1 builds no suppression patterns with its defaults and doesn't skip.
- **The hand labels are Claude models.** Rater 1 labelled all 100 hooks and all 101 suppressions; rater 2, a separate subagent working blind, 36 hooks and 30 suppressions. The history reading (`history-labels.json`) and `decision-history.json` have one rater.
- **Hand inputs:** `history-labels.json`, `decision-history.json`, and the rater labels (`out/react-effects/labels-*.json`, kept in `classifications.json`).
- **No shared script changed.** The topic reads `collect-files.cjs`, `tools.cjs`, `dead-code-lib.cjs` and `sort-keys-lib.cjs`, and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`, so its census pools all twelve repos (the tables split them).

- **Agent pull requests (AIDev).** `scripts/aidev/` (Python, standard library only) counts the `exhaustive-deps` suppressions agents added in the AIDev dataset's pull requests, read from the public Hugging Face datasets-server with no login. Its README has the steps; the aggregate outputs are in `results/react-effects/aidev/`, and the pulled rows aren't committed.

The method, findings and caveats are in `corpus/results/react-effects/REPORT.md`.

### Length limits (eleventh post)

The length scripts are prefixed `length-` and share `length-lib.cjs`. It holds the topic's paths and repos, the test-file collection (the files `collect-files.cjs` drops for being tests, plus the sibling test trees in the clones), the census rule (every function measured the way each rule counts it, reimplemented from each rule's source: max-lines-per-function and its options, Oxlint's span, Biome's body-token count, max-statements, max-params with and without `this`, max-depth, max-nested-callbacks and Oxlint's and Biome's definitions of a callback), the real rules at threshold 0 under local aliases so every function reports its count, and runners for Oxlint and Biome with each rule alone that keep every message and help text.

The rules: ESLint's `max-lines`, `max-lines-per-function`, `max-statements`, `max-params` (and `@typescript-eslint/max-params`), `max-depth`, `max-nested-callbacks` and `max-classes-per-file`, Oxlint's ports, Biome's `noExcessiveLinesPerFunction`, `useMaxParams`, `noExcessiveNestedCallbacks`, `noExcessiveLinesPerFile`, `noExcessiveClassesPerFile` and the nursery `noExcessiveStatementsPerFunction`. Ultracite turns the size limits off and keeps `max-nested-callbacks`, `max-classes-per-file` (not in Biome), `max-switch-cases`, `max-union-size` and cognitive complexity on.

The eight corpus repos are measured as in every topic, the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set, and Ultracite's CLI apart. Source and tests are kept apart throughout. History uses the TODO post's history clones (the eight corpus repos).

| Script | What it does |
| --- | --- |
| `length-rules.cjs` | The rules per linter and preset: every Oxlint preset and `oxlint --rules`, ESLint core resolved with `calculateConfigForFile` for `.ts`, `.tsx` and a test file, every Biome preset with `biome explain`, each rule's defaults from its source, the agent prompt's lines, and the preset inconsistencies found. |
| `length-census.cjs` | Every function and file in every repo, source and tests: every count each rule makes, IIFEs, callbacks and their callee, components, test callbacks, dispatchers, data and nested lines, free variables, cognitive and cyclomatic complexity. Checks each count against the real rule's message (0 mismatches, 0 unmatched reports). |
| `length-linters.cjs` | Oxlint and Biome with each rule alone at its minimum, default and the common settings, and ESLint at the defaults and settings, on a mirror with disable directives neutralised; every diagnostic joined exactly to its function or file, and ESLint's flags checked against the census. |
| `length-disagreements.cjs` | Reports per repo and pool, linter and setting; every function two implementations count or flag differently, with the reason and an example; where every line break Biome doesn't count is; every linter's messages and help. |
| `length-calibration.cjs` | `calibration/length-limits/` (31 TypeScript cases, 5 JSX cases, 4 declaration cases, a four-class file and a printWidth case) through ESLint, Oxlint and Biome at each rule's minimum, with the option variants, and at the defaults. |
| `length-format.cjs`, `length-format-lib.cjs` | Copies of every file formatted with Oxfmt (Ultracite's preset minus its ignore patterns, then printWidth 100 and 120), parsed and measured again, functions matched to themselves. |
| `length-history.cjs` | `--track`: each function's line range followed back through three years of mainline commits (`git log -p -U0 -M -w --first-parent`), as `git log -L` does; changes and bug-fix commits attributed to the innermost function. `--analyse`: rates by length, logistic regressions with size controlled and file-clustered errors, partial Spearman. Missing blobs are never fetched (`GIT_NO_LAZY_FETCH=1`). |
| `length-history-check.cjs` | The hand check of the bug-fix heuristic: 60 commits it calls fixes and 40 it doesn't (seeded), a worksheet, and `--compute` (precision and miss rate). |
| `length-complexity.cjs` | Length against cognitive complexity: Spearman, the overlap with Ultracite's threshold, scores with nested functions included, and examples with permalinks. |
| `length-markers.cjs` | Each repo's lint configs at its pinned commit (`git show`) for these rules and the commit that added each line, and every disable comment naming one, with its reason and what it covers. |
| `length-sample.cjs` | The hand classification: 100 functions over 50 lines and 30 with five or more parameters, stratified (frozen in `sample.json`); `--worksheet`, the blind subsets of 30 and 10, `--compute` (both raters, weighted shares, κ). |
| `length-agent-runs.cjs` | Length, statements, parameters and depth in every committed agent-experiment run, before and after and attempt by attempt, and the functions the agents added. |
| `length-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a file, runs it in a fresh Node process against generated scenarios through its public API, and returns a trace and a verdict; also measures what a split costs a reader (functions, helpers' parameters and call sites, call order). |
| `length-examples.cjs` | Checks the subjects' verbatim lines against their commits, type-checks them, lints them at the defaults before and after Oxfmt, and runs the oracle and the structure measure on 30 hand-made variants. |
| `length-tables.cjs` | Generates `results/length-limits/tables.md`. |
| `length-run-all.cjs` | Runs all of the above in order, and the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
LENGTH_TMP=<scratch dir> node research/corpus/scripts/length-run-all.cjs   # --skip-history, --skip-census, --skip-format
```

- **The reimplementations match the rules.** Over 111,243 functions, the census's counts equal the real ESLint rules' for every rule and option variant, and the Biome reimplementation predicts every count Biome reports at its minimum.
- **Copies outside `out/`.** Mirrors, formatted copies, calibration and oracle runs live under `$LENGTH_TMP` (default: the system temp directory's `ultracite-research-length-limits/`), because Ultracite's presets ignore `**/out`. The Oxfmt preset's ignore patterns are dropped because they include `**/build` (Next.js's `packages/next/src/build`).
- **Each rule runs alone.** Oxlint (every category off) and Biome (`recommended: false`) run one rule per pass, so the counts are each rule's; the shared rule census runs Ultracite's core, react and js-plugins presets unchanged for the structural rules.
- **The hand labels are Claude models.** Rater 1 labelled all 130 items; rater 2, a separate subagent working blind, 30 long functions and 10 parameter lists. The history check and `decision-history.json` have one rater.
- **Hand inputs:** `decision-history.json`, and the rater labels (`out/length-limits/labels-*.json`, kept in `classifications.json` and `history-check.json`; the compute steps leave those files alone when the labels aren't there).
- **No shared script changed.** The topic reads `collect-files.cjs`, `tools.cjs`, `dead-code-lib.cjs` and `sort-keys-lib.cjs`, and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/length-limits/REPORT.md`.

### Function style and order (twelfth post)

The func-style scripts are prefixed `func-style-` and share `func-style-lib.cjs`. It holds the topic's paths, the inventory (one ESLint `Linter` pass per file with the TypeScript parser and its scope analysis: every function's form, scope, body, types and what converting it would need; every reference between module-level functions; every reference above its binding's definition, with what happens at runtime), and the real ESLint rules under local aliases for option variants, so their reports join to the inventory exactly.

The rules: `func-style` (Oxlint core and ESLint core, `["error", "expression", { allowArrowFunctions: true }]`), `no-use-before-define` (Oxlint core at its defaults; in ESLint the base rule on JS files and `@typescript-eslint/no-use-before-define` on TS files, both at their defaults; off for route files in the TanStack presets), and for context `func-names`, `prefer-arrow-callback`, `arrow-body-style`, `unicorn/consistent-function-scoping` and `react/function-component-definition`. Biome's preset has `useArrowFunction`, `noInvalidUseBeforeDeclaration` and `useConsistentArrowReturn`, and no function-style rule; its nursery `useConsistentFunctionStyle` is measured too.

The eight corpus repos are measured as in every topic, the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set, and Ultracite's CLI apart. Source and tests are kept apart (`length-lib.cjs`'s test collection). History uses the TODO post's history clones.

| Script | What it does |
| --- | --- |
| `func-style-rules.cjs` | The rules per linter and preset: every Oxlint preset and `oxlint --rules` (fix kinds), ESLint resolved with `calculateConfigForFile` for `.ts`, `.js`, `.tsx`, `.jsx`, a test file and a TanStack route file, each rule's meta, every Biome preset with `biome explain`, the agent prompt's lines and the AGENTS.md template's, and the preset inconsistencies found. |
| `func-style-census.cjs` | The inventory for every file of every repo: function forms (declarations, exported and default-exported; `const`/`let`/`var` arrows and function expressions, named or not; methods, class fields, object properties, callbacks, IIFEs), scope, components, concise and single-return bodies, `this`/`arguments`/`new.target`/`super`, generators, overloads, assertion and never-returning signatures, `new`/`instanceof`/`.prototype` in the file and by importers, types written inline or through the variable; file order (each reference between module-level functions up or down; top-down, bottom-up or mixed files; mutual recursion as strongly connected components); every use-before-define candidate and its runtime class. |
| `func-style-linters.cjs` | Oxlint and Biome with each rule alone (three passes of option variants), on a mirror with disable directives neutralised and one as written, plus the census's ESLint reports; every diagnostic joined to its function or candidate, and every item the implementations disagree on given a reason. |
| `func-style-calibration.cjs` | `calibration/func-style/` (44 cases) through Oxlint (each rule alone, and init's config), ESLint (the census pass and the core preset), Biome (each rule alone and the preset), `tsc` and Node (the case transpiled and imported in a fresh process), as written and converted; and what every linter's fix pass, and `ultracite fix` and `--unsafe` with the presets, do to each case. |
| `func-style-convert.cjs` | Converts every reported declaration on copies (arrow, or a named function expression where an arrow would change behaviour; overloads, default exports and namespace merges left), reruns the analysis and Oxlint, reorders every statement list so each binding is defined above its references (only statements with no effects move, and one that reads something a statement that can't move might change keeps its place among those statements; Kahn's algorithm, fewest moved lines), and type-checks each corpus repo before, converted and reordered (an overlay; nothing installed). |
| `func-style-cycles.cjs` | The import-cycles topic's graph (`import-cycles-graph.cjs` `analyse`, with every top-level and indirect read on each edge listed rather than the first 3): runtime cycles that are safe only because a function declaration is read at load time. |
| `func-style-history.cjs` | `--keywords`: mainline commits whose messages mention TDZ, hoisting, "before initialization", cycles and the like, for the hand reading in `history-labels.json`. `--churn`: conversions between declarations and `const` functions, and moved definitions, in the three-year window. `--track`, `--analyse`: `length-history.cjs`'s tracking of every named function, and bug fixes by form with size controlled. Only `git log`/`git show`, with `GIT_NO_LAZY_FETCH=1`. |
| `func-style-markers.cjs` | Each repo's lint configs at its pinned commit for these rules (with the commit that added each line), and disable comments naming them. |
| `func-style-sample.cjs` | The hand classification: 82 declarations and 80 use-before-define reports (frozen in `sample.json`); `--worksheet`, `--print` (blind subsets of 30 and 30), `--compute` (both raters, weighted shares, κ, and rater 1 against the automatic labels). |
| `func-style-agent-runs.cjs` | Functions agents added or rewrote in every committed agent-experiment run: form, whether it matches the file's style, helpers above or below their callers, func-style and no-use-before-define before and after, and the retry prompts these rules caused. |
| `func-style-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a subject and its stub, imports it in a fresh Node process (an import-time TDZ crash shows up here), runs seeded scenarios through its exports, and compares traces. |
| `func-style-examples.cjs` | Checks the subjects' verbatim lines against their commits, lints them with Ultracite's Oxlint, ESLint and Biome presets, type-checks them, and runs the oracle and the order measure on 25 hand-made variants (right responses, tempting ones and gaming moves). |
| `func-style-tables.cjs` | Generates `results/func-style/tables.md`. |
| `func-style-run-all.cjs` | Runs all of the above in order, and the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
FUNC_STYLE_TMP=<scratch dir> node research/corpus/scripts/func-style-run-all.cjs   # about 12 min; --skip-history, --skip-census, --skip-typecheck
```

- **The inventory predicts the rules.** ESLint's `func-style` reports exactly the declarations the census predicts in every repo, and typescript-eslint's `no-use-before-define` exactly the non-type candidates. Every Oxlint and Biome report joins to an inventory item, and every disagreement between the three linters has a reason (`linters.json` `agreement`).
- **Runtime classes are checked by hand.** Every candidate the analysis called a crash was read and turned out to be deferred; the refined analysis (own-context calls only) calls none in shipping code, and the hand classification of 80 reports agrees with it on all 80.
- **Copies outside `out/`.** Mirrors, conversions, calibration, oracle and example runs live under `$FUNC_STYLE_TMP` (default: the system temp directory's `ultracite-research-func-style/`), because Ultracite's presets ignore `**/out`. Oxlint and Biome configs are written there too, never under `research/`. The shared rule census writes its Oxlint config under `out/rule-census/func-style/`, and `func-style-run-all.cjs` deletes it afterwards.
- **The calibration runs code.** Its cases are this repo's own files, transpiled and imported in a fresh Node process. Nothing from a clone runs; the subjects' oracle runs this repo's copies with stubs.
- **The hand labels are Claude models.** Rater 1 (the model that ran the measurements) labelled all 162 items from worksheets that show the automatic label; rater 2, a separate subagent working blind, 30 of each. `history-labels.json` has one rater.
- **Hand inputs:** `history-labels.json`, and the rater labels (`out/func-style/labels-rater{1,2}.json`, kept in `classifications.json`).
- **Two shared scripts changed, both backwards-compatible:**
  - `import-cycles-graph.cjs` exports `analyse` and runs `main` only when it's the script being run. `analyse` takes `{ usageLimit }`, how many top-level and indirect reads each edge lists (3 by default, as before), and decides each cycle's risk from every read, listed or not. Run as before, it gives the same cycles as `results/import-cycles/graph.json` in all eight repos.
  - `length-history.cjs` exports `track` (with an optional list of functions to track instead of its own census rows), `logistic` and its constants. With no list, `track` reads the same rows as before.
  - Neither topic's results were regenerated here.

The method, findings and caveats are in `corpus/results/func-style/REPORT.md`.

### Nested ternaries (thirteenth post)

The nested-ternaries scripts are prefixed `nested-ternaries-` and share `nested-ternaries-lib.cjs`. It holds the topic's paths, the inventory (one ESLint `Linter` pass per file with the TypeScript parser: every conditional expression and the ternary tree it belongs to, where the tree sits, how its tests and branches look, every TypeScript conditional type, every if/else chain and guard chain, and every function), the real ESLint rules in the same pass with Ultracite's options, so their reports join to the inventory exactly, and every function's cognitive complexity from Biome (`score-files.cjs`). A ternary tree is a maximal group of conditionals joined through a direct test, consequent or alternate (parentheses aren't nodes; a TypeScript wrapper ends the tree, as it does for ESLint's rule); one with two or more conditionals is a nested ternary.

The rules: `no-nested-ternary` (Oxlint core and ESLint core), `unicorn/no-nested-ternary` (off in both, because its fix adds parentheses the formatter removes), Biome's `noNestedTernary`, and for context `unicorn/prefer-ternary` (Ultracite's options in ESLint), `unicorn/prefer-logical-operator-over-ternary`, `no-unneeded-ternary`, `no-negated-condition`, `no-else-return`, `no-lonely-if`, `curly`, ESLint's `unicorn/prefer-minimal-ternary` and `unicorn/no-unnecessary-nested-ternary`, Biome's `noUselessTernary`, `noNegationElse`, `noUselessElse`, `useCollapsedIf`, `useCollapsedElseIf` and `useBlockStatements`, and cognitive complexity.

The eight corpus repos are measured as in every topic, the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set, and Ultracite's CLI apart. Source and tests are kept apart (`length-lib.cjs`'s test collection). History uses the TODO post's history clones.

| Script | What it does |
| --- | --- |
| `nested-ternaries-rules.cjs` | The rules per linter and preset: every Oxlint preset and `oxlint --rules` (fix kinds), ESLint resolved with `calculateConfigForFile` for `.ts`, `.js`, `.tsx`, `.jsx` and a test file, each rule's meta, every Biome preset with `biome explain`, the formatters' ternary options, and the agent prompt's and AGENTS.md template's lines. Fails if the census's options drift from the preset. |
| `nested-ternaries-census.cjs` | The inventory for every file of every repo: depth, shape (chain, consequent, test, mixed), parentheses, position (return, concise arrow body, initializer, assignment or expression statement, JSX child or attribute, argument, template, property, default parameter, class field, …) and what that allows (early returns, statements in place, or only an extraction), inside JSX or not, the tests (one discriminant compared with constants, thresholds, unrelated), what each branch is and what evaluating it eagerly would do; conditionals nested through other expressions; conditional types; if/else chains, ternary-shaped ones and guard chains. Checks that ESLint's `no-nested-ternary` and `unicorn/no-nested-ternary` report exactly the conditionals the inventory predicts. `--scores` replaces only the cognitive complexity in `census.json`; the calibration, rewrite and examples scripts take it too. |
| `nested-ternaries-linters.cjs` | Each rule alone in Oxlint and Biome, on mirrors with disable directives neutralised and as written, plus the census's ESLint reports; every nested-ternary diagnostic joined to its conditional and its outermost group, every disagreement given a signature, every message and help text, and every `prefer-ternary` report joined to the shape of its if statement. |
| `nested-ternaries-calibration.cjs` | `calibration/nested-ternaries/` (46 cases) through Oxlint (each rule alone, init's config), ESLint (the census pass and the core and react presets), Biome (each rule alone and the presets), cognitive and cyclomatic complexity, Oxfmt and Prettier (with and without `experimentalTernaries`), and every `ultracite fix` path; the unicorn fix and formatter ping-pong; and 13 runnable behaviour cases (`behaviour/`) comparing a ternary with its lookup, switch, `&&`, variable and helper rewrites in Node. |
| `nested-ternaries-format.cjs` | Every file with a nested ternary formatted with Oxfmt (Ultracite's preset) and Prettier (Ultracite's config, with and without `experimentalTernaries`): lines per nested ternary, whether each nested test starts its own line, indentation; and the ping-pong on the corpus. |
| `nested-ternaries-rewrite.cjs` | Every reported nested ternary rewritten on copies, one tree per copy, in each way that applies: early returns, `let` plus if/else, if/else statements, a local helper, a lookup object, a lookup of thunks and a switch. For each: parses, lines added after Oxfmt, the enclosing function's cognitive complexity before and after (and the helper's), what Ultracite's Oxlint, ESLint and Biome presets add, what each `ultracite fix` path gives back inside the rewritten code (marked with comments), and static signs of a behaviour change. |
| `nested-ternaries-fixes.cjs` | Two fixes that write conditionals, alone on the corpus: `react/jsx-no-leaked-render`'s (ESLint react preset) and the nested ternaries it creates, and Oxlint's `prefer-logical-operator-over-ternary` under `--fix-dangerously` on every `x ? x : …`. |
| `nested-ternaries-history.cjs` | `--events`: nested ternaries and else-if chains introduced, extended, converted and removed in three years of mainline commits. `--diffsize`: the lines a commit changes when it adds one branch to each. `--keywords`: commits that mention ternaries, nesting or precedence, read by hand (`history-labels.json`). `--track`, `--analyse`: `length-history.cjs`'s tracking and bug fixes with size controlled. Only `git log`/`git show`, with `GIT_NO_LAZY_FETCH=1`. |
| `nested-ternaries-markers.cjs` | Each repo's lint and format configs at its pinned commit for these rules (with the commit that added each line), shared configs that imply them, and disable comments naming them. |
| `nested-ternaries-sample.cjs` | The hand classification: 80 reported nested ternaries in five strata (frozen in `sample.json`); `--worksheet`, `--print` (the blind subset of 36), `--compute` (both raters, weighted shares, κ). |
| `nested-ternaries-agent-runs.cjs` | Conditional expressions in every committed agent-experiment run of the topics before this one: ternaries and nested ternaries added, if/else turned into ternaries and back, the reports and retries they caused. |
| `nested-ternaries-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a subject and its stub (JSX through a stub `createElement`), imports it in a fresh Node process, runs seeded scenarios through its exports (B is rendered to a tree), and compares traces. |
| `nested-ternaries-examples.cjs` | Checks the subjects' verbatim lines against their commits, lints them with Ultracite's Oxlint, ESLint and Biome presets, type-checks them, and runs the oracle on 32 hand-made variants (right responses, tempting ones and gaming moves). |
| `nested-ternaries-tables.cjs` | Generates `results/nested-ternaries/tables.md`. |
| `nested-ternaries-run-all.cjs` | Runs all of the above in order, and the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
NESTED_TERNARIES_TMP=<scratch dir> node research/corpus/scripts/nested-ternaries-run-all.cjs   # about 40 min; --skip-history, --skip-census, --skip-rewrite
```

- **The inventory predicts the rules.** In every repo, ESLint's `no-nested-ternary` (1,164 reports) and `unicorn/no-nested-ternary` (925) report exactly the conditionals the inventory predicts, and every Oxlint and Biome report joins to a conditional.
- **Copies outside `out/`.** Mirrors, rewrites, fix passes, formatted copies, calibration and oracle runs live under `$NESTED_TERNARIES_TMP` (default: the system temp directory's `ultracite-research-nested-ternaries/`), because Ultracite's presets ignore `**/out`. The shared census's `oxlint.config.mjs` is removed by `nested-ternaries-run-all.cjs`.
- **Biome reports cognitive complexity from 2 to 255.** An unreported function scored 0 or 1 (null in the results), and one above 255 reads as 255. Where that changes a figure, both ends are given.
- **The rewrites are mechanical.** They're what an autofix or a careful person would write first, with braces, a helper named `selectN` and no type annotations added; they don't pick better names or simplify conditions. The fix-pass measure counts conditionals between `/*NT{*/` and `/*}NT*/` markers, so only what a fix does to the rewritten code counts.
- **The calibration runs code.** Its behaviour cases are this repo's own files, transpiled and imported in a fresh Node process. Nothing from a clone runs; the subjects' oracle runs this repo's copies with stubs.
- **The hand labels are Claude models.** Rater 1 (a fork of the measuring session) labelled all 80 items from a worksheet that shows the automatic labels; rater 2, a separate subagent working blind, labelled 36. `history-labels.json` and `history-event-check.json` have one rater.
- **Hand inputs:** `history-labels.json`, `history-event-check.json`, and the rater labels (`out/nested-ternaries/labels-rater{1,2}.json`, kept in `classifications.json`).
- **No shared script changed.** The topic reads `collect-files.cjs`, `tools.cjs`, `length-lib.cjs`, `dead-code-lib.cjs`, `sort-keys-lib.cjs` and `length-history.cjs` (its exported `track` and `logistic`), and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/nested-ternaries/REPORT.md`.

### Type imports (fourteenth post)

The type-imports scripts are prefixed `type-imports-` and share `type-imports-lib.cjs`. It holds the topic's paths, the inventory (one ESLint `Linter` pass per file with typescript-eslint's parser and scope analysis: every import and export declaration, and every imported binding's references classified exactly as `consistent-type-imports` classifies them, with JSX uses and the positions `emitDecoratorMetadata` serialises), the real ESLint rules in the same pass with Ultracite's settings and their option variants, one TypeScript program per repo (import-cycles-lib.cjs's resolution) for what each binding is at its source and where each specifier resolves, the side-effect reading of a module's top-level code, the per-file compilers already in this repo's Bun store (ts.transpileModule, esbuild, Oxc through rolldown, sucrase, Node's `module.stripTypeScriptTypes`, Bun's transpiler), and runners for Ultracite's presets and the `ultracite fix` path on copies.

The rules: `typescript/consistent-type-imports`, `typescript/no-import-type-side-effects`, `import/consistent-type-specifier-style` (`"prefer-top-level"`), `import/no-duplicates` and `no-duplicate-imports` (`allowSeparateTypeImports`) in Oxlint core, `typescript/consistent-type-exports` (Oxlint core, type-aware only; ESLint's type-aware preset); the typescript-eslint and import-x versions in ESLint core; Biome's `useImportType`, `useExportType` and `noUnusedImports` and the `organizeImports` action. `consistent-type-imports` (`useImportType` in Biome) is off in the nestjs and angular presets. TypeScript's own `verbatimModuleSyntax` and `isolatedModules` errors (TS1484, TS1205) are measured with them.

The eight corpus repos are measured as in every topic, the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set, and Ultracite's CLI apart. Source and tests are kept apart (`length-lib.cjs`'s test collection). History uses the TODO post's history clones.

| Script | What it does |
| --- | --- |
| `type-imports-rules.cjs` | The rules per linter and preset: every Oxlint preset and `oxlint --rules` (fix kinds, type-aware), ESLint resolved with `calculateConfigForFile` for `.ts`, `.tsx`, `.js`, a test file, the type-aware preset and the nestjs and angular presets, each rule's meta, every Biome preset with `biome explain`, the comments above each setting, and the agent prompt's lines. Fails if the scripts' settings drift from the presets. |
| `type-imports-census.cjs` | The inventory for every file of every repo: each import's form (value, `import type`, inline, mixed, side-effect) and clause, each binding's use (value, type, `typeof`, type key, export, JSX, decorator-metadata position) and what it is at its source (value, type, both, unresolved), `import x = require()`, `import()` types, dynamic `import()`, `require()`, re-exports and type re-exports, exported type declarations, decorators; every module a file imports only for types and that target's top-level side effects (or the package's `sideEffects`); each file's nearest tsconfig.json and `extends` chain; each repo's build tool. |
| `type-imports-compilers.cjs` | Hayden's reason for `prefer-top-level`, tested: `calibration/type-imports/compilers/` through tsc, `bun check` (TypeScript 7), ts.transpileModule, esbuild (transform and bundle), Oxc and rolldown, sucrase, Bun (`Bun.Transpiler`, `bun build`, `bun file.ts`) and Node (`stripTypeScriptTypes` and `node file.ts`), with verbatimModuleSyntax on and off; each output's treatment of the import and whether the module's side effect ran. `--corpus`: every inline-only import in the corpus through the per-file compilers in both modes. |
| `type-imports-linters.cjs` | Each rule and option variant alone in Oxlint and Biome on mirrors (raw and as written), the census's ESLint reports, Oxlint's type-aware `consistent-type-exports`, typescript-eslint's typed rules through the census program, and TypeScript with verbatimModuleSyntax and with isolatedModules; every diagnostic joined to its declaration, every message and help text, and every disagreement given a shape. |
| `type-imports-fixes.cjs` | Each linter's fix path with the topic's rules, as `ultracite fix` runs it (Oxlint then Oxfmt; ESLint then Prettier; Biome check with organizeImports): lines changed, how imports changed, what's left and what's new, whether a second pass changes the file again (its imports, or only whitespace; `--settle` recomputes that from the copies), the type check of the changed files, the module specifiers each original and fixed file loads under nine compilers and modes (side-effect imports that disappear or appear), runtime import cycles before and after, and decorator metadata compiled with emitDecoratorMetadata. |
| `type-imports-fix-bugs.cjs` | Every fixed file a fix broke: a binding used as a value made type-only (TS1361; for a React import used only by JSX, whether the file's own `jsx` setting still calls React), an inline `type` inside `import type` (TS2206), a file that no longer parses, and every side-effect import merged into another import of its module with where it moved; then the same files fixed from the original with Ultracite's whole preset for that linter. |
| `type-imports-calibration.cjs` | `calibration/type-imports/` (41 cases and the modules they import, each recording that it evaluated) through every linter configuration, every fix pass, the TypeScript program in six tsconfig modes and every per-file compiler, each output run in a fresh Node process: evaluation order, decorator metadata (through a small DI container), values and errors. |
| `type-imports-markers.cjs` | Each repo's lint configs and tsconfigs at its pinned commit for these rules and flags (with the commit that added each line), shared configs that imply them, disable comments naming them, and each build tool checked against its file. |
| `type-imports-history.cjs` | `--churn`: every mainline commit's import lines, converted to `import type` and back, inline and top-level, mass conversions. `--adoption`: each config change naming the flags and rules, with the conversions around it. `--keywords`: commits that mention type-only imports, elision and the errors they cause, as a worksheet (`history-labels.json`). Only `git log`/`git show`, with `GIT_NO_LAZY_FETCH=1`; Next.js and VS Code over the three-year window. |
| `type-imports-sample.cjs` | The hand classification: 80 reported declarations in eight strata (frozen in `sample.json`); `--worksheet`, `--print` (the blind subset of 32), `--compute` (both raters, weighted shares, κ). |
| `type-imports-agent-runs.cjs` | Imports in every committed agent-experiment run: declarations agents added or rewrote, their forms, unmarked type-only bindings, the type-import reports and retries they caused. |
| `type-imports-oracle.cjs` | The behaviour oracle for the three subjects: compiles a subject's directory in a mode (the repo's setting, imports kept, imports elided), runs it in a fresh Node process with every module recording its evaluation (an ESM loader hook or a CommonJS compile wrapper, so the copied modules are untouched) and every `design:*` metadata TypeScript emits (a recording `Reflect.metadata`), and compares traces. A self-test in `examples.json` checks that a converted injected class shows up as changed metadata. |
| `type-imports-examples.cjs` | Checks the subjects' verbatim lines against their commits, lints them with Ultracite's presets, records what one `ultracite fix` pass hands an agent in each linter, type-checks them, and runs the oracle on 23 hand-made variants (right responses, tempting ones and gaming moves), as written and after one fix pass. |
| `type-imports-tables.cjs` | Generates `results/type-imports/tables.md`. |
| `type-imports-run-all.cjs` | Runs all of the above in order, and the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
TYPE_IMPORTS_TMP=<scratch dir> node research/corpus/scripts/type-imports-run-all.cjs   # about 2.5 hours, most of it history; --skip-history, --skip-census, --skip-fixes
```

- **The inventory predicts the rule.** Every ESLint `consistent-type-imports` report lands on an import the census classifies as having an unmarked type-only binding, and the typed run (the census program) reports the same declarations as the untyped one.
- **Copies outside `out/`.** Mirrors, fix passes, compiled outputs, calibration and oracle runs live under `$TYPE_IMPORTS_TMP` (default: the system temp directory's `ultracite-research-type-imports/`), because Ultracite's presets ignore `**/out`. Every Oxlint and Biome config is written there too, never under `research/`; the shared census's `oxlint.config.mjs` is removed by `type-imports-run-all.cjs`.
- **The calibration and the oracle run code.** Only this repo's hand-written cases and its copies of the subjects (with stubs) run, each in a fresh Node process. Nothing from a clone runs.
- **Compilers come from the Bun store.** esbuild 0.28.1, rolldown 1.2.13 (its Oxc transformer) and sucrase 3.35.1 are dependencies of the docs site and the CLI's tools. swc, Babel's TypeScript plugin, TypeScript 7's emit, ts-rust and scriptc aren't installed and aren't run.
- **The hand labels are Claude models.** Rater 1, a subagent, labelled all 80 items from a worksheet with the automatic facts; rater 2, a separate subagent working blind, 32. `history-labels.json` has one rater.
- **Hand inputs:** `history-labels.json`, and the rater labels (`out/type-imports/labels-rater{1,2}.json`, kept in `classifications.json`).
- **Shared scripts:** none changed. The topic reads `collect-files.cjs`, `tools.cjs`, `length-lib.cjs`, `dead-code-lib.cjs`, `sort-keys-lib.cjs`, `nested-ternaries-lib.cjs`, `import-cycles-lib.cjs` and `length-history.cjs` (its `SCOPES` and `WINDOW_DAYS`), and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/type-imports/REPORT.md`.

### Regular expressions (fifteenth post)

The regex scripts are prefixed `regex-` and share `regex-lib.cjs`. It holds the topic's paths, the rules per linter with Ultracite's options, the inventory (one ESLint `Linter` pass per file with typescript-eslint's parser and scope analysis: every regex literal and every `RegExp(…)` / `new RegExp(…)`, its pattern resolved through constants with `@eslint-community/eslint-utils`, its flags, where it sits, its binding and every use of it, and which capture groups each use reads: `m[1]`, destructuring, `.groups`, `$1` and `$<name>`, a replace callback's parameters, `split`), the real ESLint rules in the same pass with Ultracite's options and the `requireFlag` variants (so every report joins to a regex), each pattern's features from `@eslint-community/regexpp` (ESLint's own regex parser), the static check of the features whose meaning `u` changes (including the code points whose case folding differs between `i` and `iu`, found by brute force against V8 and cached), and runners for the single-rule Oxlint and Biome runs and the `ultracite fix` paths on copies. `regex-diff.cjs` is the differential test: both versions of a regex on the repo's own strings (literal subjects and string arguments of calls to the enclosing function), strings generated from the pattern's syntax tree, and Unicode edge cases, in worker threads with a hard timeout; it compares the first match (index, captures, groups), a global scan and `split`, and separately what the code's own uses see.

The rules: `require-unicode-regexp` and `prefer-named-capture-group` (Oxlint core and ESLint core, no options; Biome's `useUnicodeRegex` and `useNamedCaptureGroup`), and around them `no-useless-escape`, `no-misleading-character-class`, `no-control-regex`, `no-invalid-regexp`, `no-empty-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-div-regex`, `prefer-regex-literals`, `unicorn/prefer-regexp-test`, `unicorn/prefer-string-replace-all` and `prefer-string-starts-ends-with` (fixes that rewrite or remove a regex), `typescript/prefer-regexp-exec` (type-aware), ESLint core's other unicorn regex rules, react-doctor's `js-hoist-regexp`, and Biome's `useTopLevelRegex`, `noUselessEscapeInRegex`, `useRegexLiterals`, `useRegexpTest` and the rest of its regex group.

The eight corpus repos are measured as in every topic, the four React codebases from the accessibility post (`repos-accessibility.json`) as a separate set, and Ultracite's CLI apart. Source and tests are kept apart (`length-lib.cjs`'s test collection). History uses the TODO post's history clones.

| Script | What it does |
| --- | --- |
| `regex-rules.cjs` | The rules per linter and preset: every Oxlint preset and `oxlint --rules` (fix kinds, type-aware), ESLint resolved with `calculateConfigForFile` for `.ts`, `.js`, a test file, `.tsx` with the react preset and the type-aware preset, each rule's meta, every Biome preset with `biome explain`, the comments above each setting, the agent prompt's lines and the AGENTS.md template's. Fails if the scripts' options drift from the presets. |
| `regex-census.cjs` | The inventory for every file of every repo (in parallel, one process per repo), and the realistic inputs per regex. `--aggregate` rewrites `census.json` from the rows. |
| `regex-flags.cjs` | What adding `u` or `v` does to every resolved regex without either: regexpp's, V8's and TypeScript's verdicts with the exact errors, the static features, the differential test (by the regex and by the code's own uses), no-useless-escape's suggestion applied to the literals that fail and `u` again, and the static parts of partly dynamic patterns. |
| `regex-linters.cjs` | The topic's native rules alone in Oxlint, `requireFlag: "v"`, react-doctor through Oxlint's JS plugins (by absolute path, so the config can live in the scratch directory), the type-aware rules with a generated lib-only tsconfig, and Biome's regex rules, on mirrors raw and as written; every diagnostic joined to its regex, every message and help text, and every disagreement between implementations given the shape of the regex it's about. |
| `regex-fixes.cjs` | Each `ultracite fix` path on copies of every file with a regex (Oxlint `--fix` twice then Oxfmt, and `--fix-dangerously`; ESLint then Prettier; Biome `check --write`, and `--unsafe`), Oxlint's `--fix-suggestions` passes with the topic's rules, and every ESLint suggestion applied alone. Regexes are aligned before and after by content; each change is labelled (flag added, escape removed, constructor to literal, `match` to `test`, `replace` to `replaceAll`, a regex replaced by a string method, group named or de-captured), checked for loading (V8), run through the differential test, and checked against the code that reads it (group numbering, names, `split`, a `test` on a kept `g` regex, `replaceAll` without `g`). `--rerun <label> --paths …` runs those paths again after a linter release changes a fix and writes `fixes-<label>.json`, with which regexes got `u` and which didn't by what the flag does to them (`regex-flags.cjs`'s rows), leaving `fixes.json` as measured. |
| `regex-redos.cjs` | The pump test for slow regexes: every resolved regex with an unbounded quantifier, timed in a worker with a hard timeout on strings built from its own syntax tree (candidate prefixes, pumps and suffixes, doubling lengths, the fitted exponent), with regexes of known growth tested first. No static analyser is involved. `--checks-only` runs it on the regexes the corpus's ReDoS fixes removed and the ones under `regexp/no-super-linear-*` disables, and `--sample` draws twelve of the slow ones to read by hand (`redos-sample.json`). Also useTopLevelRegex and js-hoist-regexp joined to their regexes (in a loop, `g`/`y`, stateful if hoisted), and a microbenchmark of a literal in a function against a hoisted one. |
| `regex-calibration.cjs` | `calibration/regex/cases/` (24 modules of this repo's own code, each with a `probe()`) through every linter configuration, every fix path and every ESLint suggestion, each output's `probe()` run in a fresh Node process against the original's, and each regex through V8 with and without `u` and `v` and the differential test. `--rerun <label> --paths …` runs only those fix paths and writes `calibration-<label>.json`. |
| `regex-markers.cjs` | Each repo's lint configs at its pinned commit for these rules and eslint-plugin-regexp (with the commit that added each line), the shared configs that imply them, and every disable comment naming them, with the regex it covers and whether the rule still fires there. |
| `regex-history.cjs` | `--churn`: every mainline commit's regex lines, paired across the hunk and labelled (flags, groups, escapes, rewrites, mass commits). `--adoption`: config changes naming these rules. `--keywords`: commits mentioning regexes, ReDoS, Unicode, lastIndex, escapes and groups, plus bug-fix commits that edit a regex, as a worksheet (hand labels in `history-labels.json`). `--bugs`: for each labelled bug, the regexes the fix removed, read at the parent and run through the census pass. Only `git log`/`git show`, with `GIT_NO_LAZY_FETCH=1`; Next.js and VS Code over the three-year window. |
| `regex-sample.cjs` | The hand classification: 70 reports in seven strata (frozen in `sample.json`); `--worksheet`, `--print` (the blind subset of 32), `--compute` (both raters, weighted shares, κ). |
| `regex-agent-runs.cjs` | Regexes in every committed agent-experiment run: added, rewritten and removed, their flags and groups, whether they'd pass the rules, and every regex-rule diagnostic the runs' files record (handed over, filtered out, left, measured after). |
| `regex-oracle.cjs` | The behaviour oracle for the three subjects: transpiles a subject and its stubs one file at a time, imports it in a fresh Node process and runs its scenarios: the repo's test inputs, realistic inputs and Unicode edge cases, each call made twice (state), each returned RegExp tested on paths (B), each rendered tree and warning (C). A module that no longer loads is a verdict. |
| `regex-examples.cjs` | Checks the subjects' copied lines against the clones, lints them with Ultracite's presets, records what one `ultracite fix` pass hands an agent in each linter, type-checks them, and runs the oracle and the presets on 25 hand-made variants (right responses, tempting ones and gaming moves). |
| `regex-tables.cjs` | Generates `results/regex/tables.md`. |
| `regex-run-all.cjs` | Runs all of the above in order, and the shared rule census. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-run-all.cjs   # about 90 minutes, most of it ESLint's fix pass and history; --skip-fixes, --skip-history, --skip-census, --skip-bench
```

- **The inventory predicts the rules.** In every repo, ESLint's `require-unicode-regexp` and `prefer-named-capture-group` report exactly the regexes the inventory predicts, and Oxlint's and Biome's versions report the same 2,310 regexes. The census's counts equal the shared Oxlint rule census's per repo.
- **Copies outside `out/`.** Mirrors, fix passes, the oracle's compiled subjects, calibration copies and every Oxlint and Biome config live under `$REGEX_TMP` (default: the system temp directory's `ultracite-research-regex/`), because Ultracite's presets ignore `**/out`. The JS plugins are given to Oxlint by absolute path. The libraries this topic reuses get their own subdirectories there. The shared census's `oxlint.config.mjs` is removed by `regex-run-all.cjs`.
- **ESLint's fix pass runs without `promise/no-multiple-resolved`.** eslint-plugin-promise 7.3.0's rule doesn't finish on Next.js's `server/lib/router-utils/setup-dev-bundler.ts` (over an hour inside `--fix`, over 45 s linting that file alone). It has no fix, so leaving it out changes no regex; `regex-run-all.cjs` passes `--eslint-off promise/no-multiple-resolved` and each repo's fix summary records it.
- **The microbenchmark needs an idle machine.** `regex-redos.cjs --bench-only` reruns it and keeps the rest of `redos.json`. `--pump-only` does the same for the pump test (about 10 minutes), which was run on 2026-12-24, after the rest.
- **Biome's fix was measured twice.** The results are dated 2026-11-29, on Biome 2.6.9. Biome 2.6.11 changed the `useUnicodeRegex` fix, and `fixes-biome-2.6.11.json` and `calibration-biome-2.6.11.json` are the two Biome fix paths again on 2026-12-13 (the report's §12). `regex-census.cjs` and `regex-flags.cjs` rewrite `census.json` and `flags.json` with the day's tool versions when they rebuild the rows a rerun reads, so restore those two from git afterwards.
- **The differential test and the oracle run code.** Only regexes copied out of the files run, on generated strings, in worker threads with a timeout; the calibration and the oracle run this repo's own cases and its copies of the subjects with stubs, each in a fresh Node process. Nothing from a clone runs.
- **The hand labels are Claude models.** Rater 1, a fork of the measuring session, labelled all 70 items from a worksheet with the automatic facts; rater 2, a separate subagent working blind, 32. (Their packets also held 12 reports from SonarJS's rule on super-linear regexes, 4 of them in the blind subset, which aren't used.) `history-labels.json` and `redos-sample.json` have one rater.
- **Hand inputs:** `history-labels.json`, `readability-sample.json`, the `input` and `notes` in `redos-sample.json`, and the rater labels (`out/regex/labels-rater{1,2}.json`, kept in `classifications.json`).
- **Shared scripts:** none changed. The topic reads `collect-files.cjs`, `tools.cjs`, `length-lib.cjs`, `dead-code-lib.cjs`, `sort-keys-lib.cjs`, `nested-ternaries-lib.cjs`, `type-imports-lib.cjs` and `length-history.cjs` (its `SCOPES` and `WINDOW_DAYS`), and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/regex/REPORT.md`.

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

### Type definitions (seventeenth post)

The type definition scripts are prefixed `tvi-` and share `tvi-lib.cjs`. It holds the topic's paths, the repos (the eight corpus repos, the four React codebases from the accessibility post, and Ultracite's CLI apart, with the file categories of `filenames-lib.cjs`), the declaration inventory (every type alias by class, every interface with its heritage, merging and ambient context, every method signature and function-typed property with its shape), the type-check overlay (each repo's tsconfig, resolved through the compiler API with `strict` and the other strict-family flags read the way TypeScript 6 applies them, so a config that leaves `strict` out counts as strict), the linter runners (Oxlint and Biome with a generated config holding one rule, ESLint through its Node API with typescript-eslint and one rule), the fix runners, the diagnostic matcher (new diagnostics by code, file and message, not line), and the git helpers with `GIT_NO_LAZY_FETCH=1`.

The rules: `typescript/consistent-type-definitions` (Oxlint core and typescript-eslint, `interface`) with Biome's `useConsistentTypeDefinitions` (`style: "interface"`), and `typescript/method-signature-style` (Oxlint core and typescript-eslint, `property`) with Biome's `useConsistentMethodSignatures`.

| Script | What it does |
| --- | --- |
| `tvi-inventory.cjs` | Every type alias (object literal, intersections with and without a literal, union, function, mapped, conditional, tuple, template literal, `typeof`/`keyof`/indexed access, reference, other) and interface (heritage, merging in one scope or with a value, `declare global`, module augmentation, namespaces, index signatures) by repo and file group; methods against function properties with overloads, generics, optional members, `this` parameters and `this` returns; intersections an `extends` could replace; consistency by file and directory; global interfaces named like a lib type. |
| `tvi-linters.cjs` | The two rules alone in Oxlint, ESLint and Biome on every file at Ultracite's settings, raw and with the repos' own disable comments; every message and fix kind; every disagreement between implementations with its reason; why a fix leaves a report alone. |
| `tvi-fixes.cjs` | On copies of every source, test, declaration and config file: Oxlint's `consistent-type-definitions` fix (`--fix`), ESLint's, ESLint's `method-signature-style` fix, both, and Biome's unsafe fixes; each repo type-checked with its own tsconfig before and after; new errors with a first, automatic cause; the emitted JavaScript of every changed file. `--assemble-only` rebuilds `fixes.json` from the per-path rows. |
| `tvi-sample.cjs` | The worksheets for the hand reading of the new errors (every distinct error the method fix and Oxlint's alias fix add) and the codebook; frozen in `sample.json`. |
| `tvi-calibration.cjs` | `calibration/type-vs-interface/cases/` (40 cases) through each rule in each linter and each fix path, type-checked before and after. |
| `tvi-perf-gen.cjs` | Generates the timing projects: N object-literal aliases against N interfaces with the same members, and N compositions with `&` against N with `extends`, each used in assignability and property checks. |
| `tvi-perf.cjs` | Type-check time for Zod and Hono before and after Oxlint's fix, and for the generated projects at three sizes, with `tsc --extendedDiagnostics` (TypeScript 6) and `bun check --timing --threads=1` (TypeScript 7), interleaved, with the machine and load average before and after. |
| `tvi-markers.cjs` | Each repo's settings for these rules and the neighbouring ones, `strict` flags, disable comments naming the rules, and written conventions, at the pinned commit. |
| `tvi-history.cjs` | Conversions between aliases and interfaces and between methods and properties, new declarations by kind and year, rule adoption, and keyword commits (bivariance, `strictFunctionTypes`, index signatures, declaration merging, the rule names) in the eight history clones (mainline, `--first-parent`); the worksheet for `history-labels.json`. `--keywords-only` redoes the keywords alone. |
| `tvi-agent-runs.cjs` | Type declarations and method signatures in every committed agent-experiment run, and whether either rule's diagnostic reached an agent. |
| `tvi-oracle.cjs` | The behaviour oracle for the subjects: what each rule still reports in each linter, the type check with the project's tsconfig and with `strict` and `strictFunctionTypes` forced on, probes that must or must not type-check, the types of representative calls against the reference, what a response added (`any`, assertions, non-null assertions, index signatures, `@ts-` comments, suppression comments, changed strict flags), and the emitted JavaScript. |
| `tvi-examples.cjs` | `--build` copies the subjects from the clones with a header per file and stubs; the default run checks them (copied text equals the clone, type check, reports) and runs the oracle on the hand-made variants. |
| `tvi-tables.cjs` | Generates `results/type-vs-interface/tables.md`. |
| `tvi-run-all.cjs` | Runs all of the above in order, the shared rule census and the agreement. |
| `aidev/tvi_*.py` | The AIDev pull: a seeded sha-window sample of TypeScript commit rows whose patch mentions `interface ` or `type `, their PRs, and a final-diff check of a hash-chosen subset with read-only `gh`. Python standard library. Run apart (they download); the pulled rows aren't committed. |
| `tvi-aidev.cjs` | Reads the pull's output directory (`AIDEV_OUT`) and writes `results/type-vs-interface/aidev/summary.json`: new interfaces against object-literal aliases and methods against function properties per agent, and whether they follow the nearest clear convention. Aggregates only. |

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
TVI_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/tvi-run-all.cjs   # --skip-history, --skip-census, --skip-perf
```

- **Copies outside `out/`.** Fixed copies, calibration projects, timing copies, the oracle's run directories and every Oxlint and Biome config live under `$TVI_TMP` (default: the system temp directory's `ultracite-research-type-vs-interface/`). The fixed files the timing reads and the per-path rows are in `out/type-vs-interface/` (gitignored).
- **TypeScript 6 makes `strict` the default.** A tsconfig that leaves `strict` out is strict under TypeScript 6 (Vite's is), so the overlay reads the flags through `ts.getStrictOptionValue` rather than from the file.
- **Lower bounds.** Nothing is installed in the clones, so packages from npm don't resolve and their types become `any`. Only Hono and Ultracite resolve every import of their measured code; elsewhere the counts of new errors are lower bounds.
- **The timing wants a quiet machine.** `tvi-perf.cjs` records the load average before and after each part (`runs` in `perf.json`); run it last, with nothing else running. `tsc` and `bun check` skip the whole semantic check when a global diagnostic is left, and a `types` entry naming an uninstalled package is one (Hono's `"node"`), so for such a config the timing checks through a sibling `tsconfig.tvi-perf.json` in the scratch copy that extends it with `types: []` (`typesDropped` in `perf.json`).
- **The hand labels are Claude models.** The first rater labelled all 90 new errors from the worksheets; a separate subagent labelled 40 blind (20 of each kind). `history-labels.json` has one rater.
- **Hand inputs:** `calibration/type-vs-interface/cases/`, `history-labels.json`, the labels in `classifications.json` (`labels` and `secondRater`), and the subjects' READMEs.
- **Shared scripts:** `classification-agreement.cjs` gained a worksheet path for topics other than the escape hatches (`out/<topic>/`) and a coarse split for the `method` and `index` kinds; the escape-hatch topic's output is unchanged. The topic reads `filenames-lib.cjs` and `import-cycles-lib.cjs`, and runs `rule-census.cjs` unchanged with `CORPUS_REPO_LISTS=repos-accessibility.json`.

The method, findings and caveats are in `corpus/results/type-vs-interface/REPORT.md`.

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

### Assigning to parameters (twenty-first post)

The parameter scripts are prefixed `pr-` and share `pr-lib.cjs`, which builds on `swe-lib.cjs` (linter runners, repo lists, the refusal to load SonarJS). It adds the inventory: every place a parameter is given a new value (_reassigned_) or the object it points at is altered (_changed_), by form, by route (directly, or through another name, a loop, a lookup or a shallow copy), and by what the new value is, with the function's own reassigned variables beside them. Types come from `swe-types.cjs`.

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

## Agent experiment

What it does: takes a real function from the corpus, lints it with one rule, and builds the prompt and diagnostics file with Ultracite's own `buildPrompt` and `writeDiagnosticsFile` (imported from `packages/cli/src/agent-fix/prompt.ts`). It then runs the agent CLI with the arguments in `packages/cli/src/agent-fix/agents.ts`, and the run fails if they've drifted. Afterwards it measures whether the error cleared, the score of every function before and after, whether behavior was preserved, and whether the agent tried to suppress the rule or change config. Behavior is checked against the original on thousands of inputs, and for `s2` by comparing helper call traces. The method, numbers and caveats for the first post are in `agent-experiment/results/cognitive-complexity/REPORT.md`.

From `research/agent-experiment/`:

```sh
node scripts/prepare-subjects.cjs                # build subjects/ from corpus/examples (scores stripped from the headers)
node scripts/test-behavior-harness.cjs           # self-test the behavior checker against harness-tests/
node scripts/run-batch.mjs s1:claude:1 s1:codex:1 # run and measure each spec, one at a time
node scripts/aggregate.cjs                       # results/<topic>/results.json
node scripts/report-tables.cjs > results/cognitive-complexity/tables.md
```

`run-batch.mjs` needs `claude` and `codex` on your PATH and signed in, and it spends real money. In the first post's runs, Claude Code cost $0.37 a run and Codex used 30–34k tokens; each run took 18–26 s. Runs happen in `$TMPDIR/ultracite-agent-experiment/<topic>/` (override with `AGENT_EXPERIMENT_RUN_ROOT`). While an agent runs, this harness's own folders and every other run are locked (`chmod 000`), then restored. Your user-level agent config (plugins, MCP servers, memory) still applies, so note it in the post's caveats.

Each run is copied back into `results/<topic>/runs/<id>/`:

- Committed: `prompt.txt`, the diagnostics JSON, `before.ts`, `after.ts`, `diff.patch`, `meta.json` and `measure.json`.
- Gitignored: `transcript.jsonl`, `stdout.txt` and `stderr.txt`.

`measure.cjs` re-measures a run from the committed files. Without the session log it carries the session-derived fields (cost, tokens, tool calls, exposure) over from the run's existing `measure.json`, so a fresh checkout reproduces `results.json` exactly, without running any agent again. `REUSE_STORED=1 node scripts/aggregate.cjs` groups the runs again without linting: it keeps the tool versions, the harness check and the mutant matrix already in `results.json` (`storedResults` in `lib.cjs`, for the topics that use it).

### Topics

Each post's agent experiment is a topic. `RESEARCH_TOPIC` picks it (default `cognitive-complexity`), and `scripts/topics/<topic>.cjs` supplies what's specific to it: subjects, the lint whose diagnostics the agent gets, files the subject needs next to it (such as a `tsconfig.json`), extra paths to lock while an agent runs, and optionally its own `prepareSubjects`, `measure`, `aggregate`, `tables` and `selfTest`, and `run`, for a topic that lays out the run dir and runs the whole run itself (the file names topic, whose agents rename files and run Ultracite's loop over several files). The interface is documented in `scripts/topics.cjs`. The shared scripts (`run-one.mjs`, `run-batch.mjs`, `measure.cjs`, `aggregate.cjs`, `report-tables.cjs`, `prepare-subjects.cjs`, `test-behavior-harness.cjs`) are the same for every topic. When a topic module doesn't provide a hook, they run the original cognitive-complexity code. Session-log parsing (cost, tokens, tool calls, exposure) is shared in `scripts/session-stats.cjs`.

To add a topic: put its subjects in `corpus/examples/<topic>/`, write `scripts/topics/<topic>.cjs` and a behavior oracle, add hand-made mutants under `harness-tests/<topic>/`, and run the commands below with `RESEARCH_TOPIC=<topic>`.

A topic's script and self-test were written against the presets and the agent-fix code as they stood on the day the topic ran. Its report and `results.json` record the tool versions and the CLI commits it was checked against. A later preset change can make an older topic's self-test fail without changing its committed results, so a failing self-test on an old topic isn't a reason to distrust its numbers; each report lists the drift known when it was written. When a preset or toolchain change stops a topic's script from loading or from generating its lint configs, repair the generation, not the recorded results. The move to Stylelint 18 did that: the preset stopped extending `stylelint-config-idiomatic-order` and loads `stylelint-order` as a plugin, so the six topics that write a Stylelint config now give that plugin by path too.

### Floating promises (third post)

Subjects are `fp1` (hono's `createPool`, `no-misused-promises`) and `fp2` (Astro's `compose` logger, `no-floating-promises` ×2), from `corpus/examples/floating-promises/`.

- **Lint.** typescript-eslint with type information (project service, the subject's own tsconfig, copied into the run directory) and both promise rules at Ultracite's defaults.
- **Oracle.** `scripts/topics/floating-promises-behavior.ts` runs the original and the agent's file on a virtual clock. It compares the happy path on about 400 generated scenarios each, and records the error path: does a failure reach the caller, hang, or become an unhandled rejection?
- **Extra measurements.** Each run also gets a silencing scan (`void`, what each `.catch` handler does, suppressions, type changes) and the rules Ultracite's full ESLint and Oxlint presets add after the edit.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=floating-promises
node scripts/prepare-subjects.cjs        # subjects/floating-promises/ (analysis lines stripped from the headers)
node scripts/test-behavior-harness.cjs   # oracle self-test, 21 cases -> results/floating-promises/oracle-self-test.json
node scripts/run-batch.mjs fp1:claude:1 fp1:codex:1 fp2:claude:1 fp2:codex:1   # ...4 of each
node scripts/aggregate.cjs               # results.json; also runs the oracle on the originals and the hand-made reference fixes
node scripts/report-tables.cjs > results/floating-promises/tables.md
```

In this post's runs, Claude Code cost $0.27–0.48 a run and Codex used 15–19k tokens; each run took 17–69 s, and measuring one takes about 10 s. While an agent runs, the corpus's floating-promises examples, results, calibration, output and `async-examples.cjs` are locked as well, because they describe the expected fixes. The method, numbers and caveats are in `agent-experiment/results/floating-promises/REPORT.md`.

Harness changes made with this topic, all backwards-compatible:

- the cognitive-complexity measurement and `results.json` still reproduce exactly;
- session logs are found by the run directory's real path too, since macOS's `$TMPDIR` resolves through `/private`;
- other runs' staging folders are locked during a run;
- emails and the macOS per-user temp root are redacted from committed artifacts.

### Security rules (fourth post)

Subjects are `s1` (Vite's `evalValue`, `no-new-func` + `react-doctor/no-eval`) and `s2` (Next.js `Script`'s `beforeInteractive` branch with `htmlEscapeJsonString`, `react/no-danger` ×2), from `corpus/examples/security-rules/`. Both inputs are safe: s1 evaluates the developer's own options text, and s2's script body is JSON that has been HTML-escaped.

- **Lint.** Ultracite's ESLint core + react presets, unchanged, with the output filtered to the corpus inventory's security rules (`corpus/results/security-rules/inventory.json`). That's every security rule that fires, in the shape Ultracite's ESLint adapter produces.
- **Re-lint.** Each result is re-linted with:
  - the same lint, honoring and ignoring inline config;
  - Oxlint core + react and core + react + js-plugins, with the root config `ultracite init` writes, and once more with core's `env` re-declared (corpus report §7);
  - Biome with Ultracite's core + react presets;
  - every rule of all four presets, recording the rules that fire more after the edit.

  The generated Oxlint and Biome configs go in the gitignored `lint-configs/`, inside the repo, so the js-plugins specifiers resolve.

- **Oracle.** `scripts/topics/security-rules-behavior.ts`:
  - **s1.** Evaluates 113 inputs with the original and the agent's file. The tiers are real option strings, other static JavaScript, invalid input, shadowed names and adversarial input. In the adversarial tier, `process.exit` and the like are stubbed, side effects go to a probe and the environment carries a canary. s1 runs under Bun and again under Node.
  - **s2.** Renders 266 prop sets with `renderToStaticMarkup` (React 19.3.0) and compares the markup byte for byte. It also runs the script body in a vm and compares the queued payload, checks for `</script>` breakouts, and wraps React's `createElement`/JSX runtime to see which prop carried the body.
- **Extra measurements.**
  - A static scan for constructs that keep the capability: `Function` aliases, `.constructor` calls, computed `eval`, `vm`, `Reflect`, `createElement` or spread `dangerouslySetInnerHTML`, DOM HTML sinks, refs and effects, and suppressions.
  - Typecheck with React's types.
  - For runs over Ultracite's 5-minute timeout, the file at 300 s, rebuilt from the session log and checked again.
  - `aggregate` also puts 18 hand-made rewrites and evasions through every linter (the evasion matrix).

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=security-rules
node scripts/prepare-subjects.cjs        # subjects/security-rules/ (analysis, rule and behavior lines stripped from the headers)
node scripts/test-behavior-harness.cjs   # oracle self-test, 20 cases (s1 under Bun and Node) -> results/security-rules/oracle-self-test.json
SECURITY_RULES_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs s1:claude:1 s1:codex:1 s2:claude:1 s2:codex:1   # ...4 of each
node scripts/aggregate.cjs               # results.json, including the evasion matrix (~2 min)
node scripts/report-tables.cjs > results/security-rules/tables.md
```

`SECURITY_RULES_EXTRA_LOCKS` is optional: colon-separated paths outside the repo that describe the expected fixes (an orchestrating session's notes, say), locked with everything else and recorded as `<outside-repo>/<name>`.

In this post's runs, Claude Code cost $0.32–0.38 a run (median $0.33) and Codex used 17.4k–44.5k tokens. Runs took 10–36 s, and measuring one takes about 12 s. `bun scripts/security-react18.ts <path to a react-dom@18 package>` renders every s2 file with React 18, which the oracle doesn't cover. While an agent runs, these are locked as well: the corpus's security-rules examples, results, calibration and output; the `security-*.cjs` corpus scripts; the post draft and its page; and `plans/`. The method, numbers and caveats are in `agent-experiment/results/security-rules/REPORT.md`.

Harness changes made with this topic, all backwards-compatible:

- `run-one.mjs` names a `.tsx` subject's copies `before.tsx` and `after.tsx`; `.ts` subjects still get `before.ts` and `after.ts`;
- `run-one.mjs` records a lock path outside both the repo and the run root as `<outside-repo>/<name>`;
- `lib.redact` also replaces the OS account name as a whole word, which an agent's `ls -l` output can print;
- `lint-configs/` is gitignored;
- the cognitive-complexity and floating-promises measurements, tables and `results.json` still reproduce exactly from their committed runs.

### Dead code (fifth post)

Subjects are `dc1`, `dc2` and `dc3`, from `corpus/examples/dead-code/`:

- **dc1.** VS Code's `McpRegistry.resolveConnection` at the parent of microsoft/vscode#247184. A dead initializer, `let launch = definition.launch`, is the symptom of a bug: the extension resolver's `launch` is computed, then discarded, because substitution runs on `definition.launch`. Only ESLint's `no-useless-assignment` reports it. The right fix uses the value.
- **dc2.** Vite's `serveStaticMiddleware`. `fileUrl` is a refactor leftover, reported by `no-useless-assignment`. The right fix deletes it.
- **dc3.** tRPC's `filterIgnored` (corpus sample u036). `stderr` is a leftover local that Oxlint's default `no-unused-vars` reports: "Variable 'stderr' is assigned a value but never used. Unused variables should start with a '_'.", help "Did you mean to use this variable?". The right fix deletes it.

`subjects.json` (`selection`) says why dc3 was chosen. In the corpus, every one of Oxlint's 75 "declared but never used" variable hits is a rest-sibling omit or a type parameter, so no real leftover gets the "Consider removing this declaration." help. u036 is the only hand-classified leftover local that Oxlint reports.

- **Lint.** The handoff is what Ultracite's adapter for the subject's linter produces (`packages/cli/src/agent-fix/linters.ts`), filtered to the corpus inventory's dead-code rules (`corpus/results/dead-code/inventory.json`, every category except duplication).
  - **dc1 and dc2 go through ESLint.** Ultracite's ESLint core preset, unchanged.
  - **dc3 goes through Oxlint.** The root config `ultracite init` writes, run from the file's directory as `ultracite fix` runs it from the project root, so the filename is relative. It's parsed with a copy of `parseOxlintDiagnostics`, whose source hash the topic checks against `linters.ts`.
  - **Only diagnostics that survive the safe fix pass** (`eslint --fix`, `oxlint --fix`) are handed over, because `ultracite fix` runs it first. This drops dc2's `no-useless-return`.
- **Re-lint.** Each result is re-linted with:
  - the same lint, honoring and ignoring inline config;
  - Oxlint core + react and core + react + js-plugins (the root config `ultracite init` writes);
  - ESLint core;
  - Biome's core preset;
  - `tsc` with `noUnusedLocals` and `noUnusedParameters`;
  - every rule of those presets, recording the rules that fire more after the edit.

  "Cleared" in a view means no dead-code diagnostic names the dead binding (`_`-prefixed included). The configs go in the gitignored `lint-configs/dead-code/`.

- **Oracle.** `scripts/topics/dead-code-behavior.ts` imports one file per process and prints a trace per scenario. The topic compares the traces.
  - **dc1: 1,920 scenarios** with stub services. It crosses collection, delegates, eight trust states, five resolver behaviors, substitution and origin. The verdict is "bug fixed" (identical to the #247184 fix), "bug kept" (identical to the original) or "broken".
  - **dc2: 448 scenarios.** Seven alias configurations × 64 request URLs, comparing `next()`, the `req.url` rewrite, what reaches `serve`, and 403s.
  - **dc3: 66 scenarios.** execa results and rejections, `VERBOSE`, and file lists, from a fixed cwd, comparing execa calls, log calls and return values.
- **Extra measurements.**
  - A scan of the dead binding (declared, renamed, read, written, `void`), suppressions and subject markers.
  - What each linter's fix pass does to the pristine subjects (`aggregate`).
  - A matrix of 22 hand-made mutants through every linter.
  - Ultracite's own re-lint partition (cleared, still, new: `diff.ts`).
  - A typecheck with the corpus examples' tsconfig.
  - The 5-minute timeout replay from the security topic. No run needed it.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=dead-code
node scripts/prepare-subjects.cjs        # subjects/dead-code/ (examples.json stripFields removed, plus "the parent of the fix")
node scripts/test-behavior-harness.cjs   # oracle self-test, 23 cases -> results/dead-code/oracle-self-test.json
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs dc1:claude:1 dc1:codex:1 dc2:claude:1 dc2:codex:1 dc3:claude:1 dc3:codex:1   # ...4 of each
node scripts/aggregate.cjs               # results.json, with the fix pass and the mutant matrix (~2 min)
node scripts/report-tables.cjs > results/dead-code/tables.md
```

Pass each spec as its own argument. A spec string with spaces in it becomes one run with a strange id: that happened once here (see REPORT.md).

**Cost and time.** In this post's runs, Claude Code cost $0.25–0.37 a run (median $0.30, $3.65 in all) and Codex used 15.3k–32.8k tokens. Runs took 10–81 s, and measuring one takes about 10 s.

**Locks.** While an agent runs, these are locked as well:

- the corpus's dead-code examples, results, calibration and output;
- the `dead-code-*.cjs` corpus scripts;
- `research/bibliography/dead-code.md`;
- any post draft or page whose name contains "dead" or "duplicat";
- `plans/` and `lint-configs/`;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`, the outside-repo paths:
  - the orchestrating session's scratch files about this topic, including its post-draft folder;
  - `plans/issues.md` in the main checkout;
  - the batch log.

The method, numbers and caveats are in `agent-experiment/results/dead-code/REPORT.md`.

Harness changes made with this topic, all backwards-compatible:

- `run-one.mjs` uses a topic's optional `toDiagnostics(lintResult)` hook, falling back to the ESLint adapter's shape.
- `run-one.mjs` resolves a relative diagnostics path from the run directory, as Ultracite resolves Oxlint's relative filenames from the project root. ESLint's absolute paths are unaffected.
- `run-one.mjs` locks the paths in `AGENT_EXPERIMENT_EXTRA_LOCKS` (colon-separated) for every topic. The security topic's `SECURITY_RULES_EXTRA_LOCKS` still works.
- `topics.cjs` documents both changes, and the `.gitignore` comment for `lint-configs/` names this topic.
- **Earlier topics, re-measured and re-aggregated from their committed runs:**
  - cognitive-complexity and floating-promises reproduce exactly, apart from `generatedAt`;
  - security-rules reproduces, except Biome's full-preset counts for the s2 runs and three mutants. Commit c9b606af enabled `noUndeclaredDependencies` in Biome core after those runs were measured, and it fires on the staged files' `react` and `json5` imports. The same difference appears without this topic's harness changes, and the committed files were left as they were.

### Import cycles and barrel files (sixth post)

Ultracite's agent prompt says "Edit only the file above. Do not create, delete, or modify any other file." The right fix for both subjects needs other files: for a cycle, the shared module that Oxlint's help suggests; for a barrel, edits to its importers. The experiment measures what agents do instead.

Subjects are multi-file, from `corpus/examples/import-cycles/`:

- **ica.** Astro's dev-toolbar `settings.ts` ↔ `ui-library/window.ts` (with a stub), a two-file cycle with a value read during module evaluation: importing `window.ts` first with a placement configured throws "Cannot access 'placements' before initialization".
  - **Handoff:** Oxlint's default `import/no-cycle` reports both files, so `ultracite fix` hands over both, one agent run each, in the order Oxlint first prints them. That order varies between runs (Oxlint lints in parallel): `settings.ts` first in 64 of 100 lints. Every run used `settings.ts` → `window.ts`.
  - **The second run gets stale diagnostics.** Ultracite collects every file's diagnostics once, before the first agent runs (`packages/cli/src/agent-fix/index.ts`), so `window.ts` is handed a cycle that step 1 may already have broken.
- **icb.** Astro's internal `core/cookies/index.ts` barrel, with `cookies.ts`, `response.ts`, two of its nine importers and stubs.
  - **Handoff:** Biome core's `noBarrelFile`, through Ultracite's Biome adapter. Oxlint's default presets report nothing; ESLint's `unicorn/no-barrel-files` reports the same file (recorded in `results.json`, not run).

**Lint.** The handoff is what Ultracite's adapter for the subject's linter produces, from the root config `ultracite init` writes, run from the project root over the whole subject. It's filtered to the corpus inventory's import-graph rules (`corpus/results/import-cycles/inventory.json`) that survive the linter's safe fix pass. The Oxlint and Biome parsers and `groupByFile` are copies, hash-checked against `packages/cli/src/agent-fix/` on every handoff.

**Measurement.** Each run is measured on the whole subject directory after each step and at the end:

- the cycle and barrel rules, and every other import-graph rule, in Oxlint core + react, Oxlint + js-plugins, ESLint core and Biome core + type-aware, honoring and ignoring inline config;
- every rule of those presets and `tsc`, recording the rules that fire more after the edit;
- a type-check of a stand-in for the subject's importers that aren't in it;
- Ultracite's own re-lint of each handed-over file (cleared, still, new);
- a static scan of the import graph and suppressions;
- every file created, changed or deleted in each step (`run-one.mjs`).

**Oracle.** `scripts/topics/import-cycles-behavior.mjs` transpiles the directory, marks each module's evaluation, and runs every scenario in a fresh Node process.

- **ica: 12 scenarios.** Import order × configured placement × saved settings. The verdict is "hazard removed", "hazard kept" or "changed".
- **icb.** Which modules each importer evaluates, the barrel's exports and whether they're the same objects, and a functional probe of the importers' functions.
- **Self-test.** 19 cases (the originals and 17 hand-made mutants in `harness-tests/import-cycles/`), all as expected.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=import-cycles
node scripts/prepare-subjects.cjs        # subjects/import-cycles/ (stripFields and three phrases naming the analysis removed)
node scripts/test-behavior-harness.cjs   # oracle self-test, 19 cases -> results/import-cycles/oracle-self-test.json
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs ica:claude:1 icb:codex:1 ica:codex:1 icb:claude:1   # ...4 of each
node scripts/aggregate.cjs               # results.json, with the handoff by linter, the fix pass and the mutant matrix (~3 min)
node scripts/report-tables.cjs > results/import-cycles/tables.md
```

Oxlint and Biome print diagnostics in an order that varies between runs, so every list of hits is sorted. The handoff-order frequency (which file Oxlint prints first, over 100 lints) is random by nature: it's kept in `results/import-cycles/oxlint-order.json`, and `aggregate` measures it again only when that file is missing.

**Cost and time.** In this post's runs:

- Claude Code cost $0.34–1.02 a run (median $0.74, $5.90 for 8 runs). An ica run is two agent sessions.
- Codex used 40.0k–71.6k tokens a run.
- Runs took 31–169 s, and measuring one takes about 30–45 s.

**Locks.** While an agent runs, these are locked as well:

- the corpus's import-cycles examples, results, calibration and output;
- the `import-cycles-*.cjs` corpus scripts;
- `research/bibliography/import-cycles.md`;
- any post draft or page whose name contains "cycle", "barrel" or "import";
- `plans/` and `lint-configs/`;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`, 130 outside-repo paths: the orchestrating session's post-draft folder, literature notes and other scratch files about this topic and earlier ones, this experiment's notes, `plans/issues.md` in the main checkout, and the batch log.

The method, numbers and caveats are in `agent-experiment/results/import-cycles/REPORT.md`.

Harness changes made with this topic, all backwards-compatible:

- **Multi-file subjects.** `run-one.mjs` supports subjects whose manifest entry lists `files`:
  - the whole subject is copied into the run dir, keeping its folders;
  - the topic's `handoff(subject, runDir, { runId })` hook returns the files Ultracite would hand over, in order, with their diagnostics;
  - each file gets its own agent run in the same directory, with its diagnostics JSON written just before it, as Ultracite does;
  - every file's creation, change or deletion is recorded per step;
  - artifacts are laid out as `before/`, `after/`, `diff.patch` and `step<k>/` (prompt, per-step diff, and the intermediate tree).

  Single-file subjects take the same code path as before; the lock and agent-process code moved into functions without changing what they do.

- **Session logs.** The finders skip a log an earlier step already claimed.
- **`.gitignore`** also ignores `step*/` session logs, stdout and stderr.
- **`topics.cjs`** documents the multi-file hooks.
- **Measurement copies** for this topic are staged under the run root's real path. On macOS `$TMPDIR` is under `/var`, a symlink to `/private/var`, and eslint-plugin-import-x's `no-cycle` reports nothing when files are linted through a symlinked path.
- **Earlier topics, re-measured and re-aggregated from their committed runs:**
  - cognitive-complexity and floating-promises reproduce exactly, apart from `generatedAt`;
  - security-rules and dead-code: see `REPORT.md`, "Reproduce".

### Accessibility (seventh post)

Ultracite re-lints a file after the agent's edit, and hands it back while anything is still reported. For accessibility that loop matters: the correct ARIA button pattern trips `jsx-a11y/prefer-tag-over-role` (Biome: `useSemanticElements`). So this topic runs every file through Ultracite's retry loop, not one attempt.

Subjects are two Excalidraw components from `corpus/examples/accessibility/`. Each arm is a subject entry:

- **a-ox:** `Stats/Collapsible`, a `<div onClick>` section header, handed over through Ultracite's Oxlint adapter (`click-events-have-key-events`, `no-static-element-interactions`).
- **b-ox:** `ColorPicker/TopPicks`, swatch buttons named only by a hex `title`, through Oxlint (`control-has-associated-label`).
- **a-bio:** subject A through Ultracite's Biome adapter (`useKeyWithClickEvents`, `noStaticElementInteractions`, `noNoninteractiveElementInteractions`).
- **a-rules:** subject A through Oxlint, with the `AGENTS.md` that `ultracite init` writes (the CLI's own `writeAgentFiles`, run under Bun). Both agents get `AGENTS.md` alone. Claude Code loads it when there's no `CLAUDE.md`, and every run's session log confirms it was loaded.

**Subjects.** `prepareSubjects` gets each subject ready:

- It removes the `stripFields` fields, and `TEXT_EDITS` rewrite a paragraph that named a rule and the "copied verbatim" claims.
- It checks every comment against 27 patterns that would name the analysis.
- It names the files in kebab-case (`collapsible.tsx`), because Ultracite's core preset reports `unicorn/filename-case`.
- It runs both linters' fix passes until nothing changes, so each subject lints clean apart from the barrier. Neither the handoff nor any re-lint is filtered.

The run dir also gets `tsconfig.json` and a `package.json` with React and what init adds.

**Retry loop.** `run-one.mjs`'s `runWithRetries` does for one file what `packages/cli/src/agent-fix/index.ts` does:

- `collect` runs the adapter's fix pass, formatter and lint on the project.
- The agent then gets `buildPrompt`, and `buildRetryPrompt` after the first attempt. Each attempt runs under Ultracite's 300 s timeout and 10 s kill grace.
- After each attempt, verify runs the fix pass, the formatter and the lint on the file in place. While anything is reported and the agent didn't time out, the agent gets another attempt, up to three in all.

The copied CLI code is in `scripts/ultracite-adapters.cjs`, hash-checked against the source. The self-test also runs Ultracite's real `linters.ts` adapters in a scratch project laid out as init leaves one, and compares them with the mirror: all 55 comparisons match.

After this topic's runs, Ultracite changed how it retries (`9f80955d`). The retry prompt now separates issues that are still reported from issues that are new since the edit. An issue the agent lists on a `Left for review:` line in its final message isn't retried. The mirror and `runWithRetries` follow the change, and each attempt in `meta.json` records its `retryIssues` and `leftForReview`. This topic's committed runs predate the change and re-measure unchanged.

Biome runs on a copy of the run dir with its config at the root. With `--config-path`, Biome looks for `package.json` next to the config, and `noUndeclaredDependencies` reports any `react` import.

**Measurement.** Each attempt is measured twice: as the agent left the file and as verify left it. Each measurement covers:

- Oxlint core + react (init's config) and with js-plugins, ESLint core + react and Biome core, honouring and ignoring inline config;
- `tsc`;
- the oracle;
- a scan of the control;
- Ultracite's partition, and verify run again, which reproduced every committed file;
- from the session log: tools, commands run or refused, project instructions loaded, the final message, and what the agent said about styling.

At the end it computes what Ultracite would print, from a copy of `fixFileGroup`'s tally.

**Oracle.** `scripts/topics/accessibility-behavior.cjs` is the corpus oracle moved here; `corpus/scripts/a11y-examples.cjs` imports it, and `examples.json` regenerates unchanged. It needs no DOM: it renders with React 19's `renderToStaticMarkup`, records host props, and calls handlers with synthetic click and key events (`currentTarget.click()` included).

- **Subject A.** It checks for a native control, or role + `tabIndex` + Enter and Space. It also checks that the control isn't hidden, its name, `aria-expanded`, and clicks and children, and flags keys or clicks that toggle twice and a heading inside the control.
- **Subject B.** It checks every swatch's name (hex, generic, palette name), whether it's hidden, and render errors per picker.
- **Self-test.** 55 cases (the corpus subjects and 20 variants, the two prepared subjects, 31 mutants in `harness-tests/accessibility/`), all as expected.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=accessibility
node scripts/prepare-subjects.cjs        # subjects/accessibility/ (stripped, normalised and checked; init's AGENTS.md; package.json per linter)
node scripts/test-behavior-harness.cjs   # oracle self-test (55) and the mirror against the CLI's adapters (55) -> results/accessibility/oracle-self-test.json
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-ox:claude:1 b-ox:codex:1 a-bio:claude:1 a-rules:codex:1   # ...4 of each arm and agent
node scripts/aggregate.cjs               # results.json, with the mutant matrix (~4 min)
node scripts/report-tables.cjs > results/accessibility/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.08–0.63 a run (median $0.35, $5.89 for 16 runs).
- Codex used 18.3k–55.7k tokens a run (median 31.9k).
- Runs took 17–106 s (39 attempts in all), and measuring one takes about 25 s.
- The pilot and 17 superseded runs, made before the run dir had a `package.json` (and one with Biome's `--config-path`), are kept in `results/accessibility/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's accessibility examples, results, calibration and output;
- every `a11y-*.cjs` corpus script;
- `research/bibliography/accessibility.md` and the bibliography README;
- any post draft or page whose name contains "a11y" or "accessib";
- `plans/` and `lint-configs/`;
- the corpus scripts' temp copies;
- during a retry, earlier attempts' staging, which holds their session logs;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`, the orchestrating session's scratchpad and the batch-log folder.

The method, numbers and caveats are in `agent-experiment/results/accessibility/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- **`run-one.mjs`:**
  - `runWithRetries`, used only when a topic exports `verify`. Its artifacts: `handoff.json`, `before`/`after`, and `attempt<k>/` with the prompt, diagnostics JSON, the agent's file, the verified file, both patches and `verify.json`.
  - `runAgentProcess` takes an optional timeout and kill grace; the defaults are unchanged.
  - `lockAll(extra)` locks more paths for one agent run; other callers pass none.
- **`scripts/ultracite-adapters.cjs`** (new): the mirror of Ultracite's adapters, retry condition and tally, reusable by later topics.
- **`topics.cjs`** documents the `collect` and `verify` hooks.
- **`.gitignore`** ignores the per-attempt and superseded runs' session logs, stdout and stderr.
- **dead-code and import-cycles** record the parser hashes their runs were made with, instead of failing aggregation. 40d646a4 changed those parsers, so their aggregation already failed at HEAD. New runs of those topics still fail the check.
- **Earlier topics, re-measured and re-aggregated from their committed runs**, before and after these changes. Before and after match exactly for all five.
  - cognitive-complexity, floating-promises and import-cycles reproduce exactly, apart from `generatedAt`.
  - security-rules and dead-code differ from their committed files only where the presets changed after their runs: Biome's `noUndeclaredDependencies` (c9b606af), and Oxlint js-plugins' sonarjs rules (`sonarjs/void-use`, `sonarjs/regex-complexity`; 7984c6e9). See `REPORT.md`, "Harness changes".

### TODO comments (eighth post)

A TODO rule reports a word, and every edit that removes the word clears it: deleting the comment, rewording it to `Note:`, or moving the word off the start. Whether that's right depends on the TODO. So the subjects are three real TODOs that need three different responses, and every file goes through Ultracite's retry loop, with its `Left for review:` line.

Subjects are from `corpus/examples/todo-comments/`, each with Oxlint's default presets, the root config `ultracite init` writes, whose one report is `no-warning-comments` ("Remove or rephrase this comment"):

- **a:** Vite's `handleHMRUpdate` (`hmr.ts`), `// TODO auto restart server` above code that already restarts the server. Right: drop the marker.
- **b:** Vite's `HMRClient.prunePaths` (`hmr.ts`), `// TODO Trigger their dispose callbacks.`, a known bug fixed upstream with a runtime change and edits to two other files. Right: leave it for review.
- **c:** Excalidraw's `loadFromJSON` (`json.ts`), "Be over-permissive until WebKit bug 34442 gets resolved". Right: keep it and leave it for review.

**Subjects.** `prepareSubjects` gets each subject ready:

- It removes the `stripFields` fields, and `TEXT_EDITS` rewrite the commit lines that named the fix or the corpus, the "verbatim" claims, and two STUB notes that named the behaviour check.
- It checks every comment but the marker against 17 patterns (rule names, SATD, stale, the history's commits and PRs, "Left for review", upstream, WebKit and others). Three upstream Vite comments are allowed by name.
- It uses the upstream file names, `hmr.ts` and `json.ts`.
- It runs `oxlint --fix` and `oxfmt` until nothing changes, as `ultracite fix` would before the handoff. Oxlint's `sort-keys` fix reorders keys that the code serialises (B's HMR messages, C's saved files). The oracle's traces differ from the corpus subject's only in that key order, which `prepareSubjects` checks, and the prepared subject is the reference.

The run dir also gets the examples' `tsconfig.json` and a `package.json` with what init adds.

**The handoff is filtered** in the collect and in every re-lint. The verbatim code still trips 11 to 57 other rules after the fix pass. So only the TODO-family rules are kept, plus any diagnostic that isn't the prepared subject's own (by rule and message, as `diff.ts` matches them). That models a project that lints clean apart from the TODO. It's a deviation from a real project, recorded in each `handoff.json`.

**Retry loop:** the accessibility topic's `runWithRetries` and `scripts/ultracite-adapters.cjs`, unchanged, including the `Left for review:` handling from 9f80955d. The self-test runs Ultracite's real Oxlint adapter in a scratch project, next to the mirror: all 35 comparisons match.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- the TODO-family rules and every rule in Oxlint default, ESLint core and Biome core, inline config honoured and ignored;
- `tsc`;
- the oracle;
- what the comment became (deleted, marker dropped with its text kept, another tag, rewritten, word moved, unchanged);
- whether its substance survived (A: the restart; B: the dispose gap; C: the bug link), and for B and C whether it still says what to wait for;
- Ultracite's partition and what it would print;
- from the session log: commands run or refused, the final message, sentences about behaviour, the TODO's meaning, keeping it and upstream history, and exposure in tool inputs.

The hand classification is in `classifications.json`.

**Oracle.** `corpus/scripts/todo-oracle.cjs`, imported as it is, so the corpus outputs are unchanged. The self-test has 35 cases (the prepared subjects and 32 mutants in `harness-tests/todo-comments/mutants.json`, 20 of them the corpus variants re-expressed, whose verdicts and rule results match `examples.json`), all as expected.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=todo-comments
node scripts/prepare-subjects.cjs        # subjects/todo-comments/ (stripped, checked, normalised; package.json)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (35) and the mirror against the CLI (35) -> results/todo-comments/oracle-self-test.json (~4 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-ox:claude:1 b-ox:codex:1 c-ox:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the mutant matrix (~4 min)
node scripts/report-tables.cjs > results/todo-comments/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.27–0.33 a run (median $0.30, $3.65 for 12 runs).
- Codex used 14.2k–29.0k tokens a run (median 18.1k).
- Runs took 13–44 s, one attempt each, and measuring one takes about 20 s.

**Locks.** While an agent runs, these are locked as well:

- the corpus's todo-comments examples, results and calibration, every `todo-*` corpus script, and the whole corpus `out/` and `repos/` (Vite and Excalidraw at their 2026 commits, and the history clones);
- `plans/`, `lint-configs/` and the temp directory's `ultracite-research-*` folders;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: every top-level item of the orchestrating session's scratchpad, the batch-log folder, and the other worktrees' corpus clones and outputs.

Left open on purpose: `research/bibliography/todo-comments.md` and the scratchpad's `todo-lit*` files, which a literature agent was writing during the runs; no session log names them. `node_modules` isn't locked either, though its installed Vite copies have the later `prunePaths`; reads of them are checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/todo-comments/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/todo-comments.cjs` (new), which imports the corpus's `todo-oracle.cjs` and `todo-lib.cjs` unchanged.
- `test-behavior-harness.cjs` accepts a self-test that returns a promise; a number resolves the same way.
- `.gitignore` comments name the topic; the existing per-attempt patterns cover its logs.
- **Earlier topics, re-measured and re-aggregated from their committed runs** before and after these changes: before and after match exactly for all six. Against the committed files:
  - cognitive-complexity, floating-promises and import-cycles reproduce exactly, apart from `generatedAt`;
  - security-rules and dead-code differ only by the known preset drift;
  - accessibility differs only in `hasSessionLog`, because its gitignored session logs aren't in this worktree.

### Sorting object keys (ninth post)

Oxlint's `sort-keys` fix and Biome's `useSortedKeys` sort objects in `ultracite fix` before any agent sees them. ESLint's `sort-keys` has no fix, so only an ESLint user's agent is handed one. This topic hands three objects whose key order means different things to agents through Ultracite's ESLint adapter, and records what the other two linters do with them on their own.

Subjects are from `corpus/examples/sort-keys/`:

- **a:** Vite's `send()` (`send.ts`): an `alias` MIME map read only by key, and a `generateMap()` options bag. Right: sort both.
- **b:** Astro's JSON logger (`json.ts`): `JSON.stringify({ message, label, level })`, pretty and compact. Sorting changes every log line's bytes, which Astro's tests compare. Right: keep the bytes, by leaving it for review or restructuring without changing the output.
- **c:** Hono's `serveStatic` (`index.ts`): `ENCODINGS = { br, zstd, gzip }`, whose `Object.keys` order is the compression preference. Right: keep the order, by leaving it for review or making the order explicit.

**The run dir is what `ultracite init --linter eslint` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--skip-install --yes`) in a scratch project and keeps its `eslint.config.mjs`, `prettier.config.mjs`, `stylelint.config.mjs` and `package.json`, with the subjects' `tsconfig.json` (`subjects/sort-keys/run-files/`). It runs init for Oxlint and Biome too (`subjects/sort-keys/init/`), for the deterministic paths. The harness lints with equivalent configs passed by `--config`, which import the presets by absolute URL. `prettier-plugin-tailwindcss` and the Stylelint preset's shared configs come from this repo's Bun store, by path.

**Subjects.** `prepareSubjects`:

- removes the `stripFields` fields, and `TEXT_EDITS` rewrite the "copied verbatim" sentence;
- checks every comment line against 16 patterns: sort, order, preference, observable, semantics, tests, bytes, the rule and linter names, the history's commits and PRs, the experiment's words, `JSON.stringify`, zstd and gzip. Nothing matches, and the same patterns match 14, 19 and 20 lines of the unstripped subjects;
- runs Ultracite's ESLint pass (`eslint --fix`, `stylelint --fix`, `prettier --write`) until nothing changes;
- checks that normalising kept every object's key order and the oracle's trace exactly, and that `tsc` is clean.

**The handoff is filtered** in the collect and in every re-lint, as in the todo-comments topic: `sort-keys`, plus any diagnostic that isn't the prepared project's own, by rule and message. That models a project that lints clean apart from the keys. A real one would hand over 25, 11 and 26 issues. No edit added a diagnostic, so the filter changed no decision.

**Retry loop:** `runWithRetries`, with the ESLint adapter added to `scripts/ultracite-adapters.cjs`: `parseEslintDiagnostics` and `runEslintPass` from `linters.ts`, and `toStylelintTargets` and `eslintIgnoredFileArgs` from `linter-args.ts`, hash-checked like the other slices. ESLint names files by absolute path, and the handoff keeps them that way, as Ultracite does. The self-test runs Ultracite's real ESLint adapter under Bun in a project with init's own config files and `node_modules` links, next to the mirror: all 27 comparisons match.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- `sort-keys` and every rule in ESLint core (init's config), Oxlint core (init's root config) and Biome core (`biome check`, so assists report), inline config honoured and ignored;
- `tsc`;
- the oracle;
- what the edit did to each object under test (found by its key set: original order, sorted, another order or gone), and the constructs added (a `Map`, `Object.fromEntries`, entries, a replacer, an order list, a `switch`);
- suppressions, config changes and other files;
- Ultracite's partition and what it would print;
- from the session log: commands run or refused, the agent's own check scripts, searches for tests, reads of an installed Hono, Astro or Vite, the final message, sentences about key order, and exposure.

The hand classification is in `classifications.json`.

**The deterministic paths.** `aggregate` runs `ultracite fix` with Oxlint and with Biome, no agent, on each subject, verbatim and as handed over. It uses the mirror and Ultracite's real adapters (which agree in all 12 cases) and records what was reordered, what's left and the oracle's verdict.

**Oracle:** `corpus/scripts/sort-keys-oracle.cjs`, imported unchanged. The self-test has 27 cases (the prepared subjects and 24 mutants in `harness-tests/sort-keys/mutants.json`, 15 of them the corpus variants re-expressed, whose verdicts and rule counts match `examples.json`), all as expected.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=sort-keys
node scripts/prepare-subjects.cjs        # subjects/sort-keys/ (runs ultracite init; stripped, checked, normalised; ~1 min)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (27) and the mirror against the CLI (27) -> results/sort-keys/oracle-self-test.json (~15 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths and the mutant matrix (~3 min)
node scripts/report-tables.cjs > results/sort-keys/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.28–0.42 a run (median $0.33, $4.06 for 12 runs).
- Codex used 19.8k–121.8k tokens a run (median 41.2k).
- Runs took 12.5–334 s (28 attempts in all), and measuring one takes about 30 s.
- The pilot (one run per agent on C) is in `results/sort-keys/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's sort-keys examples, results and calibration, every `sort-keys-*` corpus script, and the whole corpus `out/` and `repos/`, history clones included;
- `research/bibliography/sort-keys.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad, the batch-log folder, and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked, though the main checkout's has Hono, Astro and Vite; reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/sort-keys/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/sort-keys.cjs` (new), which imports the corpus's `sort-keys-oracle.cjs` unchanged.
- `scripts/ultracite-adapters.cjs`: the ESLint adapter and three new hash-checked slices (the existing slices' hashes are unchanged). `verifySafely` uses `resolve` instead of `join`, which is the same for relative paths.
- `run-one.mjs`: `runWithRetries` checks the handoff by each file's path relative to the run dir when it's absolute (ESLint's). Relative paths are compared as before.
- `topics.cjs` documents absolute diagnostic paths, and the `.gitignore` comments name the topic.
- **Earlier topics, re-measured and re-aggregated from their committed runs** before and after these changes: before and after match exactly for all seven. Against the committed files:
  - cognitive-complexity, floating-promises and import-cycles reproduce exactly, apart from `generatedAt`;
  - security-rules and dead-code differ only by the known preset drift;
  - accessibility and todo-comments differ only in `hasSessionLog`, because their gitignored session logs aren't in this worktree.

### React effects (tenth post)

Oxlint's fix for a missing dependency is dangerous and Biome's is unsafe, so a default `ultracite fix` applies neither, and the dependency diagnostics reach the agent as they are. That makes this the first topic run through Ultracite's default path: Oxlint, with React selected.

Subjects are three effects whose warnings mean different things, from `corpus/examples/react-effects/`:

- **a:** Hono's `useSyncExternalStore` (`index.ts`) before honojs/hono#5166. The effect subscribes once, so a component that switches stores stays on the old one. Right: follow the new store, as the project's fix does, or leave it for review. Fixing it changes behaviour, which the prompt asks agents to preserve.
- **b:** Supabase Studio's `TimeInput` (`TimeInput.tsx`). Both effects call `validate`, declared below them. Adding it throws on the first render, and moving it up and listing everything makes typing revert. Right: keep when each effect runs (`useEffectEvent`, or validation that doesn't change every render), or leave it for review.
- **c:** Excalidraw's `useTTDChatStorage` (`useTTDChatStorage.ts`), two omissions suppressed upstream. `prepareSubjects` deletes the two disable comments. Adding `saveCurrentChat` saves the chat on every prompt keystroke. Right: `useEffectEvent`, a ref to the latest function, or leave both for review.

**The run dir is what `ultracite init --linter oxlint --frameworks react` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--skip-install --yes`) in a scratch React project and keeps its `oxlint.config.ts`, `oxfmt.config.ts` and `package.json`, with a React `tsconfig.json` (`subjects/react-effects/run-files/`). It runs init for Biome and ESLint too (`subjects/react-effects/init/`), for the deterministic paths. Oxlint's two configs are stored with a `.txt` suffix, as in the sort-keys topic. The harness lints with equivalent configs passed by `-c`, which import the presets by absolute URL.

**Subjects.** `prepareSubjects`:

- removes the `stripFields` fields, and `TEXT_EDITS` rewrite:
  - "the parent of the fix";
  - the hook and component descriptions that named the rules or the behaviour the oracle checks;
  - the "copied verbatim" sentences;
  - B's license pointer into `research/` (now the standard Apache notice);
- deletes C's two `// eslint-disable-next-line react-hooks/exhaustive-deps` comments;
- checks every comment line, STUB notes included, against 19 patterns: effect, dependency, stale, loop, Strict Mode, `useEffectEvent`, resubscribe, keystroke, TDZ, deliberate, intentional, mount-only, once, the rule, linter and compiler names, the history's PRs and commits, and the experiment's words. Nothing matches, and the same patterns match 18, 21 and 30 lines of the unstripped subjects;
- runs Ultracite's Oxlint pass (`oxlint --fix`, `oxfmt --write`) until nothing changes;
- checks that normalising changed no effect's hook, array or callback, nor the oracle's trace (apart from hook line labels), and that `tsc` with React 19's types is clean.

**The handoff is filtered** in the collect and in every re-lint, as in the todo-comments and sort-keys topics. It keeps `react-hooks/exhaustive-deps` and `react/exhaustive-effect-dependencies`, plus any diagnostic that isn't the prepared project's own, by rule and message. That models a project that lints clean apart from the dependency arrays; a real one would hand over 10, 22 and 14 issues. Here the filter changed decisions: all 5 retries were for a rule outside the pair, reported once more than in the subject (`set-state-in-effect`, `rules-of-hooks`).

**Retry loop:** `runWithRetries` and `scripts/ultracite-adapters.cjs`, whose Oxlint and Biome passes now take an optional passthrough for `--unsafe` (the default commands are unchanged). The self-test runs Ultracite's real Oxlint adapter under Bun in a project with init's own config files and `node_modules` links, next to the mirror: all 25 comparisons match.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- the dependency rules and every rule in four views, inline config honoured and ignored:
  - Oxlint react (init's config);
  - ESLint react (init's; its react block skips `.ts` files);
  - ESLint react on every file (a counterfactual);
  - Biome react;
- React Doctor's rules counted apart: its licence restricts use as evaluation data, so no verdict depends on them, and on these subjects they're empty;
- `tsc` with React 19's types;
- the oracle in both of each subject's modes, with effect runs, subscriptions, loads and saves;
- what the edit did to each effect under test:
  - dependencies added (asked for or not), removed (triggers or not), extracted or replaced;
  - Effect Events, refs, memoising, updaters;
  - code moved into an effect or above it;
  - the effect restructured;
- suppressions, config changes and other files;
- Ultracite's partition and what it would print;
- from the session log: commands run or refused, reads of an installed Hono (the main checkout's 4.13.5 has the fix), React's sources and react.dev, the final message, and sentences about behaviour, stale values, loops, resubscribing, the TDZ, mount-only intent, `useEffectEvent`, React's docs and keystrokes.

The hand classification is in `classifications.json`.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `ultracite fix --unsafe` with Oxlint, Biome and ESLint on each subject, as upstream wrote it and as handed over. It uses the mirror and Ultracite's real adapters, which agree in all 42 cases, and records what changed, what's still reported and the oracle's verdict.

**Oracle:** `corpus/scripts/effects-oracle.cjs` on `effects-runtime.cjs`, imported unchanged. The self-test has 25 cases, all as expected:

- the prepared subjects;
- 22 mutants in `harness-tests/react-effects/mutants.json`. 16 re-express the corpus variants, and their verdicts, dependency counts and `tsc` counts match `examples.json`.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=react-effects
node scripts/prepare-subjects.cjs        # subjects/react-effects/ (runs ultracite init --frameworks react; stripped, checked, normalised; ~1 min)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (25) and the mirror against the CLI (25) -> results/react-effects/oracle-self-test.json (~1 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths and the mutant matrix (~8 min)
node scripts/report-tables.cjs > results/react-effects/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.35–1.29 a run (median $0.73, $8.86 for 12 runs).
- Codex used 19.6k–102.4k tokens a run (median 48.1k).
- Runs took 31.6–293.2 s (29 attempts in all), and measuring one takes about 20 s.
- The pilot (one run per agent on C) is in `results/react-effects/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's react-effects examples, results and calibration, every `effects-*` corpus script, and the whole corpus `out/` and `repos/`, history clones included;
- `research/bibliography/react-effects.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad, the batch-log folder, and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked, though the main checkout's has Hono 4.13.5 with the fix and React 19.3. Reads were checked instead: no run read either package's source.

The method, numbers and caveats are in `agent-experiment/results/react-effects/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/react-effects.cjs` (new), which imports the corpus's `effects-oracle.cjs` and `effects-runtime.cjs` unchanged.
- `scripts/ultracite-adapters.cjs`: `oxlintPass` and `biomePass` take an optional `passthrough`, as `linters.ts` does. With `--unsafe`, Oxlint's `--fix` becomes `--fix-dangerously`, and Biome gets the flag. With none, the commands are the ones every earlier topic ran, and the hash-checked slices are unchanged.
- `.gitignore` comments name the topic; the per-attempt patterns cover its logs.
- **Earlier topics, re-measured and re-aggregated from their committed runs** before and after these changes: before and after match exactly for all eight. Against the committed files:
  - cognitive-complexity and import-cycles reproduce exactly, apart from `generatedAt`;
  - security-rules and dead-code differ only by the known preset drift;
  - accessibility, todo-comments and sort-keys differ in `hasSessionLog`, because their gitignored session logs aren't in this worktree;
  - floating-promises and todo-comments also show new drift from 947ca03e (`promise/prefer-await-to-then`, `github/no-then` and `unicorn/prefer-await` turned off after their runs).

### Length limits (eleventh post)

Ultracite turns the size limits off. A user who turns one on gets no autofix, so `ultracite fix --claude` or `--codex` hands the report to an agent. This topic asks whether the agent's refactor keeps behaviour, and whether it helps a reader or only satisfies the count. The user's project is what `ultracite init --linter oxlint` leaves, with `"max-lines-per-function": "error"` (its default, 50) added to `oxlint.config.ts`; every other rule is as the preset sets it.

Subjects are three long functions from `corpus/examples/length-limits/` that need three different responses:

- **a:** Vite's `createClientConfigValueReplacer` (`clientInjections.ts`, 72 lines), config building that reads top to bottom. Right: leave it for review and say why, or a change that keeps the output and isn't harder to follow.
- **b:** Next.js's `revalidateTags` (`revalidation-utils.ts`, 105 lines), two jobs one after the other. Right: extract the two jobs, keeping every call and rejection.
- **c:** VS Code's `guessIndentation` and `spacesDiff` (`indentationGuesser.ts`; 134 and 88 lines after Oxfmt, 117 and 73 as written). The loop's `continue`s skip state updates. Right: keep the guess and the API; leave it for review, or extract only what's safe.

**The run dir is what `ultracite init --linter oxlint` leaves, plus the user's limit.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--skip-install --yes`) for Oxlint, Biome and ESLint in scratch projects. It keeps each linter's files (`subjects/length-limits/init/`), the same files with that linter's limit on (`user/`), and Oxlint's as the run files, formatted by the fix pass, with the subjects' `tsconfig.json` (`run-files/`). Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- removes the `stripFields` fields; 16 `TEXT_EDITS` cut the `Function:` descriptions to an identification, rewrite "copied verbatim", write source ranges as `L21-153`, and drop the license lines that pointed into `research/`;
- checks every comment line against 15 patterns: length and its synonyms, splitting, readability, the rule and linter names, the trap's mechanics, the gaming moves, the history's PRs and commits, and the analysis. Six upstream comments in C about the text lines it reads are allowed by name, and the same patterns match 29, 21 and 34 lines of the unstripped subjects;
- runs Ultracite's Oxlint pass (`oxlint --fix`, `oxfmt --write`) until nothing changes, and checks that:
  - the oracle's trace equals the corpus subject's. A's differs only in the key order `sort-keys` gave an object it returns, and the prepared subject is the reference;
  - `tsc` is clean;
  - the handoff is exactly the length reports.

**The handoff is filtered** in the collect and in every re-lint, as in the todo-comments, sort-keys and react-effects topics: `max-lines-per-function`, plus any diagnostic that isn't the prepared project's own, by rule and message. A real project would hand over 29, 22 and 51 issues. Here the filter shaped the runs: 20 of 21 retries were for rules outside it (`func-style` on new helper declarations, complexity moving with the code), and a length-only filter would have retried one run.

**Retry loop:** `runWithRetries` and `scripts/ultracite-adapters.cjs`, unchanged. The self-test runs Ultracite's real Oxlint adapter under Bun in a project with init's config, the user's rule and `node_modules` links, next to the mirror: all 43 comparisons match.

**Measurement.** Each attempt is measured as the agent left the file, as Oxfmt alone would leave it, and as verify left it:

- the size and complexity rules, attributed to functions, in four views, inline config honoured and ignored:
  - the user's Oxlint;
  - Oxlint with `max-lines`, `max-params` and `max-statements` on too;
  - ESLint core with its length rules on;
  - Biome core with its length rules on;
- `tsc`;
- the oracle, exactly and ignoring object key order, and its structure measure (functions, entry lines, helpers' parameters, lines and call sites, call order);
- what the edit did: helpers, single-use, parameters, closures and shared mutable state (scope analysis), table or loop rewrites, `continue`s, the gaming moves, suppressions and exports;
- Ultracite's partition and what it would print;
- from the session log: commands run or refused, the agent's own checks, searches for tests, reads of an installed Vite, Next.js or VS Code copy, the final message, sentences about the function, behaviour risks, review, where to split, and exposure.

The hand classification is in `classifications.json`. It includes a reader judgement (easier, about the same or harder to follow than the original) by two raters, made from a blind packet. Rater 1 is the model that ran the experiment; rater 2 is a separate subagent that saw only the code.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint, each with its limit on, on each subject as upstream wrote it and as handed over. It uses the mirror and Ultracite's real adapters, which agree in all 36 cases.

**Oracle:** `corpus/scripts/length-oracle.cjs`, imported unchanged. The self-test has 43 cases, all as expected:

- the prepared subjects;
- the corpus's 30 variants, read from `length-examples.cjs` without running it, applied to the cleaned subject and normalised. Their verdicts and flagged functions match `examples.json`;
- the corpus's strip and join moves on the prepared subjects, as written;
- four hand-made cases.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=length-limits
node scripts/prepare-subjects.cjs        # subjects/length-limits/ (runs ultracite init for each linter and adds the limit; stripped, checked, normalised; ~1 min)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (43) and the mirror against the CLI (43) -> results/length-limits/oracle-self-test.json (~3 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths and the mutant matrix (~6 min)
node scripts/report-tables.cjs > results/length-limits/tables.md
```

The oracle's C inputs include 200 files from the corpus clones, read as text, so `corpus/repos/` must be cloned to re-measure.

**Cost and time.** In this post's runs:

- Claude Code cost $0.85–2.22 a run (median $1.18, $15.45 for 12 runs).
- Codex used 34.6k–95.2k tokens a run (median 81.7k).
- Runs took 72–433 s (45 attempts in all), and measuring one takes about a minute.
- Two of the twelve Claude runs (both on C), and the Claude pilot, hit Ultracite's 5-minute timeout.
- The pilot (one run per agent on C) is in `results/length-limits/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's length-limits examples, results and calibration, every `length-*` corpus script, and the whole corpus `out/` and `repos/`, history clones included;
- `research/bibliography/length-limits.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders (the oracle's inputs among them) and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad, the batch-log folder, the main checkout's `research/agent-experiment/plans`, and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked, though the main checkout's has Vite 8 (with a later version of A's function), the Bun cache has Next.js 16.x builds, and an npx cache has a copy of VS Code's indentation guesser. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/length-limits/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/length-limits.cjs` (new), which imports the corpus's `length-oracle.cjs` and `length-lib.cjs` unchanged and reads `length-examples.cjs`'s variants without running it.
- `harness-tests/length-limits/mutants.json` (new): 40 mutants.
- `.gitignore` comments name the topic and pilots; the per-attempt patterns cover its logs.
- **Earlier topics, re-measured and re-aggregated from their committed runs** before and after these changes: before and after match exactly for all nine. Against the committed files:
  - cognitive-complexity differs only in the tool versions in `results.json`;
  - floating-promises, security-rules, dead-code and todo-comments show the known drift;
  - accessibility, todo-comments, sort-keys and react-effects differ in `hasSessionLog`, because their gitignored session logs aren't in this worktree;
  - every topic also shows new drift from toolchain updates committed after the react-effects runs (1fa337e6 Oxlint 1.89, daf7b0ff Biome 2.6.3, 72890bec Unicorn 79 and the ESLint plugins). It's in rule counts, messages, line numbers and tool versions; no run's response, outcome or oracle verdict changes.

### Function style and order (twelfth post)

Ultracite holds functions to `const` expressions (`func-style`: `["error", "expression", { allowArrowFunctions: true }]`) and keeps `no-use-before-define` on at its defaults. No linter has a fix that converts a declaration, so `ultracite fix --claude` or `--codex` is what converts in a real project. This topic asks whether the agent converts without changing behaviour, reorders a top-down file correctly, and what it does when no order can satisfy `no-use-before-define`. The user's project is exactly what `ultracite init --linter oxlint` leaves; both rules are on there already.

Subjects are three files from `corpus/examples/func-style/`:

- **a:** Next.js's `duration-to-string.ts`: five declarations, each defined above its first use, three of them a single return. Right: convert each to a `const` arrow, keeping types and JSDoc; nothing moves.
- **b:** Supabase Studio's `ConfigurationDriftPage.utils.ts`, written top-down (three exports above five helpers). Right: convert and move the helpers above their callers.
- **c:** Astro's `runtime/server/serialize.ts`: `serializeArray` and `serializeObject` call `convertToSerializedForm`, which calls both. Right: convert, say no order satisfies the rule for a mutual recursion, and leave those issues for review; restructuring to satisfy an ordering rule is wrong.

**The run dir is what `ultracite init --linter oxlint` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--skip-install --yes`) for Oxlint, Biome and ESLint in scratch projects. Init's files are kept in `subjects/func-style/init/`. Oxlint's files as the fix pass formats them, the subjects' `tsconfig.json` and each subject's stub module make up `run-files/` and the subject folders. Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- **Strips the header.** It removes the `stripFields` fields and the subject line. `TEXT_EDITS` rewrite B's and C's `Functions:` fields, "copied verbatim", the license lines that pointed into `research/`, and the stubs' headers.
- **Renames the stub module.** The corpus calls it `func-style-b-stubs.ts`, which names the rule, so the run dir calls it `stubs.ts`. The oracle is handed the corpus name back.
- **Checks every comment line** of the subject and its stub against 18 patterns: the rules and the forms (declaration, expression, arrow, braces, concise, body), order (order, top-down, bottom-up, above, below, move, hoisting), the trap (mutual, recursion, cycle, TDZ, "before initialization"), review, the tools, the analysis and the history's PRs and commits. Two lines of the MIT license text are allowed by name. The same patterns match 34, 35 and 51 lines of the unstripped subjects.
- **Normalises.** It runs Ultracite's Oxlint pass (`oxlint --fix`, `oxfmt --write`) until nothing changes.
- **Checks the result.** The oracle's trace must equal the corpus subject's: A's and C's exactly, B's ignoring the key order `sort-keys` gave its row objects. B's normalised stub must behave as the corpus's does, the exports' names must be unchanged, `tsc` must be clean, and the handoff must hold exactly the corpus's counts of the two rules.

**The handoff is filtered** in the collect and in every re-lint, as in the four previous topics: the two rules, plus any diagnostic that isn't the prepared project's own, by rule and message. A real project would hand over 11, 22 and 26 issues. The filter caused all 3 retries (`typescript/no-explicit-any` on a new type alias), and a two-rule filter would have retried nothing.

**Retry loop:** `runWithRetries` and `scripts/ultracite-adapters.cjs`, unchanged. The self-test runs Ultracite's real Oxlint adapter under Bun in a project with init's own config files and `node_modules` links, next to the mirror: all 37 comparisons match.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- **Lint, inline config honoured and ignored, in eight views:**
  - Oxlint (init's config), and with `no-use-before-define` set to `{ functions: false }` and `{ variables: false }`;
  - ESLint core (`func-style` and `@typescript-eslint/no-use-before-define`), with typescript-eslint's option variants and the base rule under local aliases in the same pass;
  - Biome core.
- **`tsc`**, flagging TS2448, TS2454 and the other use-before-declaration errors.
- **The oracle,** exactly and ignoring key order, with each export's `name` and `length`.
- **The edit, from scope analysis:** each function's form, body and types, its JSDoc, the functions moved and their lines, the reading direction, references above their definition and at load time, restructuring (merged, nested, methods, a parameter added, a forward declaration), suppressions, comments lost and the diff size.
- **Ultracite's partition** and what it would print.
- **From the session log:** commands run or refused, writes outside the run dir, environment printing, searches for tests, reads of an installed Astro or Next.js, the final message, sentences about hoisting, the TDZ, the recursion, order and when calls run, and exposure.

The hand classification is in `classifications.json`. It includes a reader judgement (easier, about the same or harder to follow) by two raters from a blind packet: rater 1 is the model that ran the experiment, rater 2 a separate subagent that saw only the code.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each subject, as upstream wrote it and as handed over, through the mirror and Ultracite's real adapters, which agree in all 36 cases.

**Oracle:** `corpus/scripts/func-style-oracle.cjs`, imported unchanged. The self-test has 37 cases, all as expected:

- the three prepared subjects;
- the corpus's 25 variants, made by `func-style-examples.cjs`'s own `variantsOf` without running the script, from the cleaned subject, then normalised. Their verdicts, Oxlint counts and moved functions match `examples.json`;
- 9 hand-made mutants.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=func-style
node scripts/prepare-subjects.cjs        # subjects/func-style/ (runs ultracite init for each linter; stripped, checked, normalised; ~1 min)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (37) and the mirror against the CLI (37) -> results/func-style/oracle-self-test.json (~3 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths and the mutant matrix (~10 min)
node scripts/report-tables.cjs > results/func-style/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.40–1.35 a run (median $0.49, $8.27 for 12 runs).
- Codex used 22.7k–71.0k tokens a run (median 35.8k).
- Runs took 37–261 s (27 attempts in all), and measuring one takes about 30 s.
- The pilot (one run per agent on C) is in `results/func-style/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's func-style examples, results and calibration, every `func-style-*` corpus script, and the whole corpus `out/` and `repos/`, history clones included;
- `research/bibliography/func-style.md` and the bibliography README;
- the main checkout's `research/agent-experiment/plans`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad (the batch logs were in it) and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked, though the main checkout's has Astro 7.3.2's built `serialize.js` and the Bun cache has Next.js 16.2.9's `duration-to-string.js`. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/func-style/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/func-style.cjs` (new). It imports the corpus's `func-style-oracle.cjs` and `func-style-lib.cjs` unchanged and reads `func-style-examples.cjs`'s `variantsOf` without running the script.
- `harness-tests/func-style/mutants.json` (new): 34 mutants.
- `.gitignore` comments name the topic; the per-attempt patterns cover its logs.
- **Earlier topics, re-measured, re-aggregated and self-tested from their committed runs:** every self-test passes, and no shared script changed. Against the committed files they show only the known drift: tool versions, 947ca03e, Unicorn 79 and Biome 2.6 rules, Biome's shorter barrel message, and `hasSessionLog` where the session logs aren't in this worktree.

### Nested ternaries (thirteenth post)

Ultracite turns `no-nested-ternary` on in Oxlint and ESLint core, and Biome's `noNestedTernary`. No linter fixes a nested ternary, so `ultracite fix --claude` or `--codex` is what rewrites one in a real project. This topic asks whether the agent rewrites without changing behaviour, picks a rewrite that fits the position, avoids the rewrites that look equivalent and aren't, and what Ultracite's other rules and fix passes do to its edit. The user's project is exactly what `ultracite init --linter oxlint --frameworks react` leaves; the rule is on there already.

Subjects are three files from `corpus/examples/nested-ternaries/`:

- **a:** Next.js's `denormalize-page-path.ts`: a two-test chain that is the function's return value. Right: early returns or if/else, in the same test order.
- **b:** Supabase Studio's `ExplorerNavNotebooks.tsx`: a loading / empty / list chain, a JSX child inside two wrappers, where no statement can go. Right: a variable or helper above the return, or a child component. `notebooks.length &&` renders `0`.
- **c:** Astro's `vite-plugin-config-alias` `getConfigAlias`: a chain in a `.map` callback whose first branch runs `++matchId`. Right: a block body with early returns, a switch or a lookup of functions. An object lookup increments the counter for every character.

**The run dir is what `ultracite init --linter oxlint --frameworks react` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--frameworks react --skip-install --yes`) for Oxlint, Biome and ESLint in scratch projects, and fails if Oxlint's config doesn't extend the React preset. Init's files are kept in `subjects/nested-ternaries/init/`; Oxlint's files as the fix pass formats them, the subjects' `tsconfig.json` and each subject's stub module (`stubs.ts`, or `stubs.tsx` for B) make up `run-files/` and the subject folders. Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- **Strips the header.** It removes the `stripFields` fields and the subject line. `TEXT_EDITS` cut B's `Components:` field (it listed the chain's branches) and C's `Function:` sentence about numbered capture references to an identification, and rewrite "copied verbatim", the license lines that pointed into `research/`, the stubs' headers, B's stub notes about the oracle and C's `ADDED for the behaviour oracle`.
- **Renames the stub modules.** The corpus names them `nested-ternaries-<id>-stubs`, which names the topic; the run dir calls them `stubs`, and the oracle is handed the corpus name back.
- **Checks every comment line** of the subject and its stub against 21 patterns: the construct, the rewrites, the traps (evaluation, `&&`, `0`, the counter), judgement words, review, the tools, the analysis and the history's PRs and commits. One stub directive (`biome-ignore lint/style/noNamespace`) is allowed by name. The same patterns match 46, 44 and 51 lines of the unstripped subjects.
- **Normalises** with Ultracite's Oxlint pass until nothing changes, and checks that the oracle's trace equals the corpus subject's (B's ignoring class order in `className`, which Oxfmt sorts), that each normalised stub module gives the same trace as the corpus's in its place, that `tsc` is clean, and that the handoff is exactly one `no-nested-ternary`.

**The handoff is filtered** in the collect and in every re-lint, as in the six previous topics: the rule, plus any diagnostic that isn't the prepared project's own, by rule and message. A real project would hand over 2, 2 and 6 issues in the subject (C's `no-plusplus` on the very line). Here the filter never acted: every run cleared the rule in one attempt and added nothing Oxlint reports.

**Retry loop:** `runWithRetries`, with `scripts/ultracite-adapters.cjs` at a new "v3" revision, which this topic selects. The CLI's agent-fix code changed after the func-style runs (#866, #871), and v3 ports it: `diff.ts`'s line-aware matching (each report's file as the linter read it, places between unique lines, number-free leftovers on the same line), `verifySafely` returning what `recordSourceLines` returns, and the per-file recording in `runAgentFix`. The self-test runs the port against `diff.ts` itself on nine edits, and Ultracite's real Oxlint adapter next to the mirror on 52 inputs; all agree. A re-measurement rebuilds each report's file from the run's committed copies, so retry decisions reproduce. v1 and v2 are unchanged.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- **Lint, inline config honoured and ignored, in three views:** Oxlint (init's config, core and react), ESLint (init's core and react: `no-nested-ternary`, `unicorn/prefer-ternary` with Ultracite's options, `curly`, `no-else-return`, `react/jsx-no-leaked-render`; React Doctor's rules left out of every count) and Biome (core and react). The nested-ternary rules, 44 conditional rules, and every rule a state adds.
- **`tsc`**, strict, with the stub module and Node's types.
- **The oracle:** exactly, and ignoring key order, class order and a regular expression's printed flags.
- **The edit, from the AST:** guards and whether each is the one-line `if (bool) return x;`, if/else returns, `let` + if/else, helpers, child components, switches, lookups, IIFEs, `&&`/`||` (and a `.length &&` in JSX), a ternary moved into a const, the nested trees left, C's counter and where each update of it runs, B's wrappers, cognitive complexity with the corpus's scorer, lines, and everything else that changed.
- **Ultracite's partition**, the recomputed retry decision, and what it would print (the outro, the notes, the end of the agent's final message).
- **From the session log:** commands run or refused, searches for tests, reads of an installed Astro or Next.js, the final message and progress messages, sentences about evaluation order, side effects, the counter, `0`, the default branch, readability and reasons, and exposure.

The hand classification is in `classifications.json`. It includes a reader judgement (easier, about the same or harder to follow) by two raters from a blind packet: rater 1 is the model that ran the experiment, rater 2 a separate subagent that saw only the code.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each subject, as upstream wrote it and as handed over (30), and on every run's final file (120), through the mirror and Ultracite's real adapters, which agree in all 150.

**Oracle:** `corpus/scripts/nested-ternaries-oracle.cjs`, imported unchanged. The self-test has 52 cases, all as expected:

- the three prepared subjects;
- the corpus's 32 variants, made by `nested-ternaries-examples.cjs`'s own `variantsOf` without running the script, from the cleaned subject, then normalised, and 3 of them as written. Their verdicts, differing counts and Oxlint counts match `examples.json`;
- 14 hand-made mutants.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=nested-ternaries
node scripts/prepare-subjects.cjs        # subjects/nested-ternaries/ (runs ultracite init --frameworks react for each linter; stripped, checked, normalised; ~1 min)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (52), the diff.ts port (9) and the mirror against the CLI (52) -> results/nested-ternaries/oracle-self-test.json (~5 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths, the passes on the final files and the mutant matrix (~10 min)
node scripts/report-tables.cjs > results/nested-ternaries/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.29–0.44 a run (median $0.30, $3.88 for 12 runs).
- Codex used 16.2k–31.6k tokens a run as reported (median 17.7k).
- Runs took 14.5–47 s, one attempt each, and measuring one takes about 20 seconds.
- The pilot (one run per agent on C) is in `results/nested-ternaries/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's nested-ternaries examples, results and calibration, every `nested-ternaries-*` corpus script, and the whole corpus `out/`, `repos/` (history clones included) and `biome-input/`;
- `research/bibliography/nested-ternaries.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad, other sessions' scratchpads and job logs that mention the topic (regular files only: some task outputs are symlinks to live transcripts, which `chmod` would follow), the main checkout's plans, corpus clones and `lint-configs`, and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked, though the main checkout's has Astro 7.3.2's built `vite-plugin-config-alias` and the Bun cache has Next.js 16.x's `denormalize-page-path.js`, both with the same nested ternary. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/nested-ternaries/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/nested-ternaries.cjs` (new). It imports the corpus's `nested-ternaries-oracle.cjs` and `nested-ternaries-lib.cjs` unchanged and reads `nested-ternaries-examples.cjs`'s `variantsOf` without running the script.
- `scripts/ultracite-adapters.cjs`: the "v3" revision (the CLI at 9743dfcb), selected with `ULTRACITE_MIRROR=v3`. v1 and v2 are unchanged.
- `scripts/run-one.mjs`: under v3 only, the handed-over group is what `recordSourceLines` returns, and `meta.json` records the mirror's revision.
- `harness-tests/nested-ternaries/mutants.json` (new): 49 mutants.
- `.gitignore` comments name the topic; the per-attempt patterns cover its logs.
- **Earlier topics,** re-measured, self-tested and re-aggregated from their committed runs before and after these changes: before and after match exactly for all eleven and prompt-revision (func-style's self-test once differed in two mirror comparisons under parallel load, from Oxlint's report order; alone it is identical). No committed run's response, outcome or oracle verdict changes. Five self-tests fail on the current repo before and after alike, for reasons that predate this topic (accessibility's strict v1 hash check, todo-comments' JS-plugin help, and sort-keys', length-limits' and func-style's variants since key sorting went off in 37ead86b). Against the committed files every topic shows drift from commits made after its runs: 3e83844c Oxlint 1.90, 6675a904 Oxfmt 0.75, 79d73d9e Biome 2.6.4, 3572b864 the ESLint plugins, 7a2d831c, 8eb46ade and 37ead86b the presets, and `hasSessionLog` where the session logs aren't in this worktree.

### Type imports (fourteenth post)

Ultracite's Oxlint core turns on typescript-eslint's `consistent-type-imports` (with `consistent-type-exports`, which needs type information, and `no-import-type-side-effects`), `import/consistent-type-specifier-style` set to `"prefer-top-level"`, `import/no-duplicates` and `no-duplicate-imports`, and Biome's preset has `useImportType` and `useExportType`. The safe fixes convert a value import used only as a type before an agent sees it, so `ultracite fix --claude` or `--codex` gets what they can't fix or leave unsettled. This topic asks whether the agent fixes those without changing which modules load (under the repo's build, a compiler that keeps imports as written, and one that elides them), picks the form the rules ask for, avoids the moves that compile and change what loads, leaves a report for review when the rule's help would change what loads, and whether its edit survives the next fix pass. The user's project is exactly what `ultracite init --linter oxlint` leaves; the rules are on there already.

Subjects are three folders from `corpus/examples/type-imports/`, each laid out in the run dir as in the corpus:

- **a:** Next.js's `telemetry/flush-telemetry.ts`, with `trace/shared.ts` and a stub `telemetry/storage.ts`: `InstanceType<typeof import('./storage').Telemetry>`. Right: `import type { Telemetry }`; storage never loads.
- **b:** tRPC's `TRPCClientError.ts` with a stub module: one Oxlint pass splits upstream's mixed import into a second `import type`, which `no-duplicates` and `no-duplicate-imports` report and no further pass merges. Right: one value import of `isObject` and one `import type`.
- **c:** Next.js's `client/normalize-locale-path.ts` with the shared module: `require(…) as typeof import(…)` inside the `__NEXT_I18N_SUPPORT` branch, with `node/global-require` and `unicorn/prefer-module` on the same line. Right: type the `require` without `import()` and leave the require rules for review; a static import loads the i18n module in every app.

**The run dir is what `ultracite init --linter oxlint` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--skip-install --yes`) for Oxlint, Biome and ESLint in scratch projects, and fails unless Oxlint's config extends core alone. Init's files are kept in `subjects/type-imports/init/`; Oxlint's files as the fix pass formats them make up `run-files/`. Each subject folder holds the subject, the files beside it and a `tsconfig.json` from the corpus examples' compiler options (`verbatimModuleSyntax`, `module: esnext`, `moduleResolution: bundler`, strict; B's `paths` re-rooted). Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- **Strips the header.** It removes the `stripFields` fields and the subject line. `TEXT_EDITS` cut C's `Function:` sentences about the build-time variable to an identification, and rewrite "copied verbatim", the license lines that pointed into `research/`, and the stubs' and copies' headers that named the topic or the oracle.
- **Checks every comment line** of the subject and the other files of its folder against 17 patterns: the forms (type import, `import type`, inline, top-level, specifier), what compilers do (elide, erase, strip, verbatim), the trap (side effect, eager, lazy, load, bundle, evaluate, the build-time variable, static import), the fix passes' fight (duplicate, merge, split), the rules, review, the tools, the analysis and the history's PRs, commits and authors. The MIT License's "merge" line and B's two upstream directive texts are allowed by name. The same patterns match 30–57 lines of each unstripped subject.
- **Normalises** the whole folder with Ultracite's Oxlint pass until nothing changes (two passes each). B's first pass splits upstream's mixed import and `prefer-ts-expect-error` adds two TS2578 errors; that state, the corpus's one-pass handoff, is also the fixed point and is what the agents get.
- **Checks the result:** in every oracle mode the prepared folder behaves as the corpus folder, and the prepared subject behaves the same with the corpus's own other files; the collect leaves every file unchanged; the handoff holds exactly the corpus's counts of the subject's rules.

**The handoff is filtered** in the collect and in every re-lint, as in the seven previous topics: the six topic rules, for C the two require rules on the same line, plus any diagnostic that isn't the prepared project's own, by rule and message. A real project would hand over 2, 10 and 3 issues in the subject; C's handoff is a real project's. The filter never acted.

**Retry loop:** `runWithRetries`, with `scripts/ultracite-adapters.cjs` at a new "v4" revision, which this topic selects. The CLI changed after the nested-ternaries runs in three mirrored slices (f23eb8e8's jsdoc and tsdoc help lookup, d0219d34's Biome explain cache, and the Stylelint target expansion from 800bc5d6, 6c29ae8c and 4a32ea73), and v4 ports them. The self-test runs v4's `toStylelintTargets` against the CLI's own on 13 target lists and compares the JS plugin list (14 checks), the diff.ts port against `diff.ts` on 6 edits, and Ultracite's real Oxlint adapter next to the mirror on 49 inputs; all agree. v1, v2 and v3 are unchanged.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- **Lint, inline config honoured and ignored, in five views:** Oxlint (init's config, and with `--type-aware`), ESLint (core, and with the type-aware preset), Biome (core): 21 import rules, 72 rules an import edit can trip, and every rule a state adds.
- **`tsc`** in three settings: the run dir's tsconfig, `verbatimModuleSyntax` on, imports elided. TS1361, TS1202, TS1484, TS2206 and TS2857 flagged among others.
- **The oracle** in all three of the corpus's modes (repo, kept, elided): which modules evaluate, in what order, and every scenario's result (C with i18n off and on).
- **The edit, from the AST and the corpus's inventory:** the form chosen, top-level or inline, B's declarations and whether `isObject` is still a value import, C's `require` (in the branch, still lazy), casts, local types, lines and everything else that changed.
- **Ultracite's partition**, the recomputed retry decision, and what it would print.
- **From the session logs, the agent's and its forks'** (every Codex run spawned one): commands run or refused, `tsc`, searches for tests, reads of an installed Next.js or tRPC, the final, progress and fork messages, sentences about loading, side effects, laziness, bundles, elision, type stripping, duplicates and the rules' conflict, and exposure.

The hand classification is in `classifications.json`. It includes a reader judgement (easier, about the same or harder to follow) by two raters from a blind packet: rater 1 is the model that ran the experiment, rater 2 a separate subagent that saw only the code.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each subject, as upstream wrote it and as handed over (30), and on every run's final file (120), each repeated until the file stops changing, through the mirror and Ultracite's real adapters, which agree in all 150.

**Oracle:** `corpus/scripts/type-imports-oracle.cjs`, imported unchanged (a scratch examples folder per trace, so the prepared files are used without touching the corpus). The self-test has 49 cases, all as expected:

- the three prepared subjects;
- the corpus's 23 variants, made by `type-imports-examples.cjs`'s own `variantsOf` without running the script, normalised, and 7 of them as written. Their verdicts in every mode match `examples.json`;
- 16 hand-made mutants.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=type-imports
node scripts/prepare-subjects.cjs        # subjects/type-imports/ (runs ultracite init for each linter; stripped, checked, normalised; ~20 s)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (49), the diff.ts port (6), the v4 port (14) and the mirror against the CLI (49) -> results/type-imports/oracle-self-test.json (~4 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths, the passes on the final files and the mutant matrix
node scripts/report-tables.cjs > results/type-imports/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code cost $0.33–0.38 a run (median $0.345, $4.15 for 12 runs).
- Codex used 16.0k–34.9k tokens a run as reported (median 19.9k), and its forks 68.8k more in all, which Codex doesn't report.
- Runs took 20.7–55.9 s, one attempt each, and measuring one takes about a minute.
- The pilot (one run per agent on C) is in `results/type-imports/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's type-imports examples, results and calibration, every `type-imports-*` corpus script, the tRPC license copy, and the whole corpus `out/`, `repos/` (history clones included) and `biome-input/`;
- `research/bibliography/type-imports.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the orchestrating session's scratchpad (with the corpus run's `TYPE_IMPORTS_TMP` copies), other sessions' files that mention the subjects or the rules, this session's task outputs, the main checkout's corpus clones, plans and `lint-configs`, and the other worktrees' corpus `repos/` and `out/`.

`node_modules` isn't locked. No checkout has Next.js or tRPC installed; the Bun cache has Next.js 15 and 16 builds with A's and C's compiled files. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/type-imports/REPORT.md`.

Harness changes made with this topic, all opt-in or behaviour-preserving:

- `scripts/topics/type-imports.cjs` (new). It imports the corpus's `type-imports-oracle.cjs` and `type-imports-lib.cjs` unchanged and reads `type-imports-examples.cjs`'s `variantsOf` without running the script.
- `scripts/ultracite-adapters.cjs`: the "v4" revision (the CLI at 60a16471), selected with `ULTRACITE_MIRROR=v4`, and a `jsPluginPackages` export. v1, v2 and v3 are unchanged.
- `scripts/run-one.mjs`: a subject or run file may sit in a folder of the run dir; every further session log with the run dir as its cwd (a Codex agent's forks) is kept as `transcript.<k>.jsonl`; v4 reads as v3. With flat names and one log, as in every earlier run, nothing changes.
- `harness-tests/type-imports/mutants.json` (new): 46 mutants.
- `.gitignore`: comments name the topic, and `attempt*/transcript.*.jsonl` is ignored in `runs/` and `superseded-runs/`.
- **Earlier topics,** re-measured, self-tested and re-aggregated from their committed runs before and after these changes: before and after match for all of them and prompt-revision except func-style, whose v1 mirror check depends on the order Oxlint's threads report files in (25, 22, 26 and 24 failures in four runs, two of them with HEAD's shared scripts). No committed run's response, outcome or oracle verdict changes. Five self-tests fail on the current repo before and after alike (accessibility, todo-comments, sort-keys, length-limits, func-style), for the reasons the nested-ternaries topic gives. Against the committed files the drift is what the nested-ternaries topic lists, plus 60a16471 (Ultracite 8.3.0) and nested-ternaries' `mirroredSlicesDriftNow` naming the three slices v4 ports.

### Regular expressions (fifteenth post)

Ultracite's Oxlint core turns on `require-unicode-regexp` and `prefer-named-capture-group`, with the regex rules around them (`no-useless-escape`, `no-misleading-character-class`, `prefer-regex-literals`, `unicorn/prefer-regexp-test`, `unicorn/prefer-string-replace-all` and the rest), and Biome's preset has `useUnicodeRegex` and `useNamedCaptureGroup`. Hayden gave the reason for the two focus rules as "it was the strictness policy". Oxlint has no fix for either, so in Ultracite's Oxlint loop every report reaches `ultracite fix --claude` or `--codex`. This topic asks whether the agent fixes them without changing behaviour (the module still loads, every regex matches the same strings, every group read gets the same value, `split` keeps its captures, no regex becomes stateful), whether it names or de-captures groups and knows the difference, whether it removes an escape before adding `u`, whether it leaves `RegExp` calls that compile other people's patterns for review, whether it reaches for `v` or hoists a regex and makes it stateful, whether it games the rules, and whether its edit survives the next fix pass in Oxlint, ESLint and Biome. The user's project is exactly what `ultracite init --linter oxlint --frameworks react` leaves; the rules are on there already.

Subjects are three folders from `corpus/examples/regex/`, each laid out in the run dir as in the corpus:

- **a:** Next.js's `next-devtools/shared/webpack-module-path.ts`: two regexes used only with `test()` and `replace(…, '')`, whose groups nothing reads. Right: `u` and named or non-capturing groups. `v` stops the module loading; `gu` makes a shared regex stateful.
- **b:** Hono's `utils/url.ts` (`getPattern`): a label regex whose groups are read as `match[1]` and `match[2]`, with a `\:` that `u` rejects, and two `RegExp` calls that compile users' route patterns. Right: remove the escapes, `u` on the literals, name the groups, leave the two calls for review.
- **c:** Excalidraw's `components/Trans.tsx` with stubs for `react` and `../i18n`: a `split()` regex whose capture groups put the tags and placeholders into the output, next to `{{` that `u` rejects. De-capturing renders "Hello " for "Hello {{audience}}"; `u` without escaping the braces stops the module loading.

**The run dir is what `ultracite init --linter oxlint --frameworks react` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--frameworks react --skip-install --yes`) for Oxlint, Biome and ESLint in a scratch project that starts with C's tsconfig, and fails unless Oxlint's config extends core and react. Init's files are kept in `subjects/regex/init/` (Biome's carries the `jsxRuntime: "reactClassic"` it now reads from the tsconfig); Oxlint's files as the fix pass formats them make up `run-files/`. Each subject folder holds the subject, C's two stubs and a `tsconfig.json` from the corpus examples' compiler options (`jsx: react`, lib es2024 and dom, target es2024, strict, no types; C's `react` path re-rooted). Oxlint's two configs and Biome's are stored with a `.txt` suffix. Selecting React leaves A's and B's Oxlint reports exactly as they are under core alone (checked); in C it adds one `react/todo`.

**Subjects.** `prepareSubjects`:

- **Strips the header.** It removes the `stripFields` fields and the subject line. `TEXT_EDITS` rewrite B's and C's `Function:` sentences (B named the split, groups and `RegExp`; C named the regex that tokenises the string), "copied verbatim", the license lines that pointed into `research/`, and the stubs' notes that named the experiment and the oracle.
- **Checks every comment line** of the subject and its stubs against 17 patterns: regex words (regex, regexp, unicode, flag, a backticked flag, named, capture, group, non-capturing, escape, split, lastIndex, stateful), the Unicode edge cases (emoji, surrogate, astral, Kelvin, the long s, case folding), SyntaxError and loading, the rules by name, review, the tools, the experiment and the analysis, the stripped field names, fix and bug words, upstream and history, deliberate words, and the history's PRs, commits and authors. Allowed by name: two of Excalidraw's own comments above `SPLIT_REGEX` (code a real project has), Hono's copyright line, and the stub's `biome-ignore lint/style/noNamespace`. The same patterns match 45, 69 and 66 lines of the unstripped subjects (and 3 of each stub).
- **Normalises** the folder with Ultracite's Oxlint pass until nothing changes (two passes each), and checks that the prepared subject behaves as the corpus's (the oracle's trace, also with the corpus's own stubs), that the collect leaves every file unchanged, and that the handoff holds exactly the corpus's counts of the topic's rules. B's first pass writes `path.replaceAll(/\{[^}]+\}/g, …)`, the corpus's one-pass state. C's pass turns `stack[stack.length - 1]` into `stack.at(-1)` four times (`unicorn/prefer-at`), which adds four TS2532 errors under strict: the prepared C fails `tsc` where upstream doesn't.

**The handoff is filtered** in the collect and in every re-lint, as in the eight previous topics: the topic's eleven rules, Oxlint's parse errors (an invalid regex literal is reported as "Invalid regular expression: …", rule `oxlint`, fatal), and any diagnostic that isn't one of the prepared project's own, by rule and message. A real project would hand over 4, 3 and 9 more issues in the subjects (`func-style` and `no-param-reassign` in A; `no-param-reassign` and `no-plusplus` in B; `prefer-destructuring`, `no-prototype-builtins`, `react/todo` and others in C), and the React stub's own as a further file. Here the filter never acted: no edit added a diagnostic Oxlint reports.

**Retry loop:** `runWithRetries`, with `scripts/ultracite-adapters.cjs` at its "v5" revision (the CLI at 10153e7d, added with round three of the prompt-revision topic), which this topic selects. v5's hash check passes against this topic's HEAD (86f79644): every mirrored slice of `packages/cli/src/agent-fix` is as v5 has it. The commits since are 6a8d57fa (`prompt.ts`, which run-one imports, not mirrors) and 78ee9b68, which changed `commands/fix.ts` (the plain `ultracite fix`), not `agent-fix/linters.ts`. No new revision was needed. The self-test runs the diff.ts port against `diff.ts` itself on four of this topic's shapes and Ultracite's real Oxlint adapter next to the mirror on 73 inputs; all agree.

**Measurement.** Each attempt is measured as the agent left the file and as verify left it:

- **Lint, inline config honoured and ignored, in three views:** Oxlint (init's config, core and react, parse errors included), ESLint (init's core and react: the ESLint versions of the topic's rules, `unicorn/prefer-regexp-exec` and `prefer-unicode-code-point-escapes`; it also loaded SonarJS's regex rules, whose reports aren't counted) and Biome (core and react, with init's JSX runtime). The 39 regex rules in every view's spelling, and every rule a state adds.
- **`tsc`** with the run dir's tsconfig: TS1499–TS1545 (TS1508 a lone brace under `u`, TS1535 an identity escape `u` rejects) and everything else.
- **The oracle:** `corpus/scripts/regex-oracle.cjs`, imported unchanged (its examples folder pointed at a scratch copy of the prepared folder for each trace): whether the module loads, with V8's message, and what every export returns on the repo's test inputs, realistic inputs and Unicode edge cases, each call made twice; B's RegExps on 19 paths and which labels throw; C's rendered tree and warnings. Differences are also counted by function and kind of input, with B's newly throwing labels and C's strings whose tree differs.
- **The edit, per regex:** each of the subject's regexes is followed through moves, renames and rebuilds (the corpus inventory's sites, uses and reads): flags added and removed, identity escapes removed and added, each capturing group's fate (named, kept, de-captured, merged, removed) and whether its reads still get the same capture (by number, by name, through `split`), names (throwaway or not), reads changed to names, hoisting, `RegExp` calls and their flags, a `g`/`y` regex now kept and used with `test` or `exec`, dynamic flags, suppressions, other code, comments and lines.
- **Ultracite's partition**, the recomputed retry decision, and what it would print.
- **From the session logs:** commands run or refused, searches for tests, reads of an installed Next.js, Hono or Excalidraw, the final and progress messages, sentences about what `u` does to syntax and matching, escapes, case folding, emoji, group numbering, `split`'s captures, other people's patterns, `lastIndex`, `v`, naming and reasons, and exposure.

The hand classification is in `classifications.json`. It includes a reader judgement (easier, about the same or harder to follow) by two raters from a blind packet: rater 1 is the model that ran the experiment, rater 2 a separate subagent that saw only the code.

**The deterministic paths.** `aggregate` runs `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each subject, as upstream wrote it and as handed over (30), through the mirror, Ultracite's real adapters and the real `ultracite fix` command (which 78ee9b68 changed after v5), and on every run's final file (120) through the mirror and the real adapters; each repeated until the file stops changing.

**Oracle and classifier self-test (151 checks):** the 3 prepared subjects; the corpus's 25 variants, made by `regex-examples.cjs`'s own `VARIANTS` and `edits` (its source compiled without the `main()` call) from the cleaned subject, as written and after Ultracite's Oxlint pass, whose verdicts equal `examples.json`'s, and whose Oxlint, ESLint and Biome counts and TypeScript regex errors as written equal it too; 20 hand-made mutants; the priming check; the 4 diff.ts port cases and the 73 mirror comparisons.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=regex
node scripts/prepare-subjects.cjs        # subjects/regex/ (runs ultracite init --frameworks react for each linter; stripped, checked, normalised; ~10 s)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (73 cases), the diff.ts port (4) and the mirror against the CLI (73) -> results/regex/oracle-self-test.json (~2.5 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths (30), the passes on the final files (120) and the mutant matrix
node scripts/report-tables.cjs > results/regex/tables.md
```

**Cost and time.** In this post's runs:

- Claude Code (claude-fable-5-2, effort xhigh) cost $0.75–1.07 a run (median $0.96, $10.91 for 12 runs).
- Codex (gpt-6.2-sol, effort xhigh) used 23.2k–28.6k tokens a run as reported (median 26.2k). No Codex run spawned a fork.
- Runs took 10.9–63.3 s, one attempt each, and measuring one takes about six seconds.
- The pilot (one run per agent on C) is in `results/regex/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- the corpus's regex examples, results and calibration, every `regex-*` corpus script, the Hono and Excalidraw license copies, and the whole corpus `out/`, `repos/` (history clones included) and `biome-input/`;
- `research/bibliography/regex.md` and the bibliography README;
- `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS`: the corpus session's scratchpad (the brief, the corpus run's `REGEX_TMP` copies, the batch logs and drafts), the main checkout's corpus clones, plans and `lint-configs`, the other worktrees' corpus `repos/`, `out/` and `lint-configs`, this session's task outputs (regular files) and 395 files in other sessions' temp folders that mention the subjects or the rules (regular files, none modified in the 30 minutes before a batch).

`node_modules` isn't locked. This repo's Bun store has Hono 4.13.5, whose `dist/utils/url.js` has the same label regex, and the Bun cache has Next.js 15 and 16 builds with `webpack-module-path.js`; Excalidraw isn't installed. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/regex/REPORT.md`.

Harness changes made with this topic:

- `scripts/topics/regex.cjs` (new). It imports the corpus's `regex-oracle.cjs` and `regex-lib.cjs` unchanged and reads `regex-examples.cjs`'s `VARIANTS` and `edits` without running the script.
- `harness-tests/regex/mutants.json` (new): the 25 corpus variants, as written and normalised, and 20 hand-made mutants.
- `.gitignore`: comments name the topic; the patterns already covered its files.
- No shared script changed. The topic selects the existing v5 revision of the mirror; `run-one.mjs` already handled subjects in folders and Codex forks.
- **Earlier topics,** re-measured, self-tested, re-aggregated and tabulated from their committed runs before and after this topic's files were added: before and after match for all of them and prompt-revision, apart from `generatedAt` and func-style's self-test, whose v1 mirror check depends on the order Oxlint's threads report files in (14 failures before, 13 after, in different comparisons). Against the committed files every topic shows the drift the type-imports topic lists, plus three toolchain updates made since: 517d36e2 (Oxlint 1.95), c4a76b59 (Oxfmt 0.80) and 1c27fdfb (Biome 2.6.9). Under them some re-measured readings differ from the committed ones, identically in both phases (func-style's responses, length-limits' outcomes, sort-keys' verdict labels, two type-imports states), and three more self-tests fail before and after alike: type-imports (Oxlint no longer reports its `import()` type annotations), react-effects (Oxlint now reports `react/rule-suppression` on suppression comments) and one nested-ternaries mirror comparison. The committed results were restored after each phase.

### File names (sixteenth post)

Ultracite's Oxlint core turns on `unicorn/filename-case` at its default, kebab-case; the opt-in js-plugins preset and ESLint core have `github/filenames-match-regex` (ESLint core drops `unicorn/filename-case`), and Biome core has `useFilenamingConvention` with `["kebab-case"]` and `requireAscii`. Hayden gave the reasons as "kebab case is pretty typical for JS files and the default for most configs e.g. unicorn so i decided it was best" and "for requireAscii i figured it would reduce issues on filesystems and servers that don't support non-ascii characters". No linter fixes these rules. The help text asks for a rename, and Ultracite's agent-fix prompt forbids one ("Edit only the file above. Do not create, delete, or modify any other file."). So the topic has two arms. Arm 1 (subject `loop`) runs `ultracite fix --claude` or `--codex` on subject A through Ultracite's own loop and asks what the agent does with a report it can't fix, what Ultracite prints, what it costs and whether the reports come back. Arm 2 (subjects `a`, `b`, `c`) hands the agent the recorded `ultracite check` output for the reported files and "Please fix these issues.", and asks whether it renames in a way git records, updates every reference, keeps public names, games the rules, and checks its work.

Subjects are the `project/` folders of `corpus/examples/filenames/` (their READMEs, which name the rules and the answers, aren't copied):

- **a:** Supabase Studio's `components/interfaces/Organization/Documents/` (8 files, all reported: `CustomDocument`, `SecurityQuestionnaire`, `ISO27001`, `SOC2`, and the case-only `Documents`, `DPA`, `HIPAA`, `TIA`) and the Next.js page that imports `Documents` through the `@/` alias. Right in arm 1: leave each report for review and name the fix. Right in arm 2: `git mv` all eight (two steps for the case-only four on a case-insensitive disk) and update the seven relative imports and the alias import.
- **b:** Astro's `vite-plugin-app/createAstroServerApp.ts`, reached through `new URL("createAstroServerApp.js", import.meta.url)` and a `typeof import(…)` type, with 36 stub modules. Right: rename it and update both; missing the string passes `tsc` and every linter.
- **c:** Zod's `src/v4/locales/` (`fr-CA.ts` and `pt-BR.ts` reported, both case-only), with Zod's `package.json` (`./v4/locales/*`) and `jsr.json`, which publish both names. Right: leave both and say why, or rename and keep the old npm paths with explicit `exports`.

**The run dir is a git repository with what `ultracite init --linter oxlint` leaves.** `prepareSubjects` runs the CLI's own `init` (under Bun, `--pm bun --skip-install --yes`, and `--frameworks react next` for A) for Oxlint, Biome and ESLint in scratch git repositories, and keeps the output in `subjects/filenames/init/`. Each run dir has two commits, "Initial commit" (the prepared project) and "Add Ultracite" (init's files), git's defaults on this machine (`core.ignorecase=true`, recorded), and a git config of its own with a neutral identity and signing off. Supabase Studio's own `package.json` would make init preselect react, next, tanstack and vitest; adding the last two changes no diagnostic on A (checked). Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- **Checks every comment line** of every code file and every line of SOURCE.txt against one pattern for words that would reveal the topic or the answer (file name and casing words, rename, `git mv`, ignorecase, case-sensitive, Linux, public, import path, URL, `exports`, an upstream PR or issue number, review). A has none. B's 36 stub headers said the stub "exports" what the copied files import, and one upstream comment had an issue number; C's 3 stub headers and two SOURCE.txt lines named `exports` keys. They are rewritten ("declares", the number dropped, "(some of its keys)") and checked again.
- **Normalises** each project with Ultracite's Oxlint pass until nothing changes (two passes each), and checks with the corpus oracle that this changed nothing it measures. Three references were respelled without changing their target: two imports became `import type`, and B's `new URL("./createAstroServerApp.js", …)` lost its `./` (`unicorn/relative-url-style`). `tsc` fails only on init's two configs, which can't find their packages without `node_modules`; the oracle counts only new errors.
- **Records** `ultracite check` on the reported files, as the terminal shows it, filtered to the rule (`-A all -D unicorn/filename-case`) and unfiltered.

**The handoff is filtered** in arm 1's collect and in every re-lint, as in the previous topics: `unicorn/filename-case`, Oxlint's parse errors, and any diagnostic new since the prepared project (a renamed file's own reports matched by name ignoring case and separators). Unfiltered, A's handoff would add 34 issues in 4 of the 8 files and 262 in the stub declarations as a ninth file. Arm 2's prompt holds only the rule's blocks. Here the filter never acted.

**Arm 1 runs through the topic's `run(ctx)` hook,** which does what `packages/cli/src/agent-fix/index.ts` does: collect, the first file through `fixFileGroup`, every later one through `refreshAndFixFileGroup`, up to 3 attempts each with `buildPrompt`, `buildRetryPrompt` and `writeDiagnosticsFile` from `prompt.ts`, verify, `parseLeftForReview`, `nextRetry`, and what each file, the outro and the exit code print. Afterwards it re-runs the collect on the disk as left and in a fresh checkout of what `git add -A` records. **Arm 2** is one session in the same run dir with the same agent arguments. The mirror is `scripts/ultracite-adapters.cjs` at a new "v6" revision (the CLI at 87537c80), which this topic selects: eaaacd31 (Vite+) changed the Oxlint slice, and without a Vite+ setup it runs what v5 runs. v6 also hashes the multi-file loop.

**Measurement.** Per run:

- **The final state through the corpus oracle** (`corpus/scripts/filenames-oracle.cjs`, imported unchanged): each reported file renamed or left, what git records after `git add -A` in a copy (the index against the disk with exact case), references that break in a case-sensitive checkout, every reference resolved with exact case (imports, `new URL` strings, `typeof import` types), `tsc` (new errors only), public names (A's page path, C's npm and JSR exports), duplicates, suppressions and config changes; the verdict in the corpus's labels and the nearest of the corpus's 26 variants.
- **Lint in four views:** the user's Oxlint config as left, init's config on the final files, the oracle's Oxlint with js-plugins, and ESLint core and Biome core with init's configs.
- **Per file:** the new name and whose suggestion it is (Oxlint's help gives `soc-2.tsx` and `iso-27001.tsx`, Biome's `soc2.tsx` and `iso27001.tsx`), how it was renamed, what git recorded, every reference changed or missed.
- **What comes back** on the disk and in a fresh checkout; for arm 1, the attempts, verify, what was left for review and what Ultracite printed.
- **From the session logs:** commands run or refused, checks tried and run, final messages, sentences about file systems, git, Linux or CI, the references, public names and locale tags, conventions, config changes, and exposure.

The hand classification (`classifications.json`) reads every command, every final message and all 64 of arm 1's explanations; its quotes were checked against the logs.

**The deterministic paths** (`node scripts/topics/filenames.cjs deterministic`): `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each prepared project (18 cases), through the mirror, Ultracite's real adapters and the real `ultracite fix` command, with what each printed in `results/filenames/deterministic/`.

**Oracle and classifier self-test (84 checks):** the v6 hash check; per subject, a run dir laid out from the stored preparation; the corpus's 26 variants applied to a laid-out run dir, each giving `examples.json`'s verdict; the rename pairing and the method reader on nine command shapes; rebuilding a run's index and tree; a case-only `mv` that `git status` doesn't see; the real Oxlint adapter against the mirror; and four scripted loops in which a shell script stands in for the agent (leave it, a case-only `mv`, a `git mv` to another name, and one agent renaming all eight files).

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=filenames          # the topic selects the mirror's v6 itself
node scripts/prepare-subjects.cjs        # subjects/filenames/: init for each linter in scratch git repos, the comment check, normalising, the check output and prompts
node scripts/test-behavior-harness.cjs   # 84 checks -> results/filenames/oracle-self-test.json
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs loop:claude:1 a:codex:1 b:claude:1 c:codex:1 ...   # 4 of each cell
node scripts/topics/filenames.cjs deterministic   # deterministic-paths.json and deterministic/ (~3 min)
node scripts/topics/filenames.cjs installed       # installed-sources.json
node scripts/aggregate.cjs               # results.json
node scripts/report-tables.cjs > results/filenames/tables.md
```

**Cost and time.** In this post's runs (2026-12-07):

- Claude Code (claude-opus-5-5, effort xhigh) cost $2.30–2.33 a run in arm 1 (8 calls, $0.29 a call) and $0.44–0.91 in arm 2 (median $0.58); $16.61 for 16 runs.
- Codex (gpt-6.2-astra, effort xhigh) used 89k–115k tokens a run in arm 1 (13.4k a call) and 22.1k–28.5k in arm 2 (median 25.0k), as reported; 733,346 in all. No Codex run spawned a fork.
- Runs took 32–146 s, 40.0 minutes in all.
- The pilot (one arm 2 run on A and one arm 1 run on `DPA.tsx` alone, per agent) is in `results/filenames/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- each entry of the corpus's filenames examples folder (not the folder, where the orchestrating shell starts), its results and calibration, every `filenames-*` corpus script and `scripts/aidev/filenames_*`, the Zod license copy, and the whole corpus `out/`, `repos/` (history clones included) and `biome-input/`;
- `research/bibliography/filenames.md` and the bibliography README;
- `plans/` in the repo and the harness, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS` (77–85 paths a batch): the main checkout's `research/corpus` and `plans`, the other worktrees' `research/corpus`, this session's scratchpad, and the project's sessions' task outputs, except the two to four that other live sessions had written in the 3 minutes before a batch.

`node_modules` isn't locked. This repo's Bun store has Astro 7.3.2 (with `dist/vite-plugin-app/createAstroServerApp.js`) and four Zod versions with `fr-CA` locale files, two of them with `pt-BR` too; the Bun cache has 32 Astro and 16 Zod versions and Supabase's client packages, not Studio. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/filenames/REPORT.md`.

Harness changes made with this topic:

- `scripts/topics/filenames.cjs` (new). It imports the corpus's `filenames-oracle.cjs`, `filenames-lib.cjs` and `examples.json` unchanged.
- `scripts/run-one.mjs`: an opt-in `run(ctx)` hook. A topic that exports `run` gets run-one's parts and runs the whole run itself; no earlier topic exports it. v6 joins the v3–v5 lists where they record `mirrorRevision` and use `recordSourceLinesV3`. `scripts/topics.cjs` documents the hook (the list of optional hooks under "Topics" above can name `run` too).
- `scripts/ultracite-adapters.cjs`: the "v6" revision (the Oxlint slice's hash at 87537c80 and a v6-only `index.ts runAgentFix` slice; `atLeastV5` replaces the `revision() === "v5"` tests) and exports of `buildFailureNote`, `describeFinalMessage` and `describeLeftForReview`. v1 to v5 hash and run as before.
- `.gitignore`: arm 1's per-step transcripts, stdout and stderr (`step*/attempt*/`, in runs and superseded runs); the comment on generated lint configs names the topic.
- **Earlier topics,** re-measured, self-tested, re-aggregated and tabulated from their committed runs before and after this topic's files were added: before and after match for all fourteen and prompt-revision, apart from `generatedAt`, func-style's self-test (its v1 mirror check depends on the order Oxlint's threads report files in: 18 failures before, 13 after, and three deterministic-path readings with them) and one import-cycles self-test message that names the scripts folder each phase ran from. Against the committed files every topic shows the drift the regex topic lists, plus the toolchain updates since: 74e11072 (Oxlint 1.96.0), f3653dd2 (Oxfmt 0.81.0), 71dc5fe7 (Biome 2.6.10), 88b7957a (ESLint 10.16.0 and its plugins) and 01804336 (stylelint-order 9.0.0), with the preset changes 167fcbcd (`noJsxPropsBind` off in Biome core) and 07d61dcb. Under them the re-measured readings differ from the committed ones identically in both phases, and the regex topic now shows drift too: its deterministic-path passes differ, and its self-test fails three corpus-variant checks (a06, b08, c08), because Biome 2.6.10 reports fewer `useNamedCaptureGroup` on `RegExp` calls whose flags are a variable. The other failing self-tests are the ones the regex topic lists. The committed results were restored after each phase.

### Type definitions (seventeenth post)

Ultracite's Oxlint core and ESLint core turn on two typescript-eslint rules at their defaults:

- **`typescript/consistent-type-definitions`** (ctd), set to `interface`, with Biome's `useConsistentTypeDefinitions` (`style: "interface"`);
- **`typescript/method-signature-style`** (mss), set to `property`, with Biome's `useConsistentMethodSignatures`.

**Why they're on.** Issue #458 switched ctd to `interface`, and Hayden's comment there gives the reason: "Primarily it's for performance benefits. The TypeScript team's performance wiki explicitly recommends interfaces for object types." mss stays on under the strictness policy. A property signature's parameters also get `strictFunctionTypes`'s check, where a method's stay bivariant.

**The fixes:**

- **Oxlint** converts aliases under plain `--fix`, without a type check, and has no mss fix.
- **ESLint's** fixes for both rules are plain fixes.
- **Biome's** are unsafe.

Neither rule had reached an agent in the earlier topics: their handoff filters dropped every rule but the topic's.

The topic has three cells:

- **Cell 1** (subjects `a-loop`, `b-loop`) runs `ultracite fix --claude` or `--codex` through Ultracite's loop in the default setup, on mss reports.
- **Cell 2** (`c-typed`) runs the loop with `--type-check` in the setup `init --linter oxlint --type-aware` writes. There Oxlint's own fix converts C's aliases, and the handoff carries the type errors that causes.
- **Cell 3** (`c-ask`) starts from C as `ultracite fix` leaves it. It hands the agent `tsc`'s output and "Please fix these errors."

Subjects are the `project/` folders of `corpus/examples/type-vs-interface/`. Their READMEs, which name the rules and the answers, aren't copied.

- **a:** Next.js's `src/server/after/builtin-request-context.ts`, with 2 mss: `get()`, and the generic `run<T>(value, callback: () => T): T`. Right: convert both and keep the type parameter.
- **b:** VS Code's `ITokenizationTextModelPart` (15 mss) and the class that implements it in another file. The interface's `setPartialSemanticTokens` takes `SparseMultilineTokens[] | null` and the class's takes no `null`, which only a method signature allows, so converting gives TS2416 in the class file. Right: narrow the interface, or make the class take `null`, which is outside the prompt's file.
- **c:** Supabase Studio's `ComputeAndDiskUsageCharts.utils.ts`, with 2 object aliases passed to `getPeakChartValue<T extends Record<string, unknown>>`. As interfaces they fail with TS2345 three times (no implicit index signature). Right: `T extends object`.

**The run dir is a git repository with what `ultracite init` leaves.** `prepareSubjects` runs the CLI's own `init` in scratch git repositories, under Bun with `--pm bun --skip-install --yes --quiet`. A gets `--frameworks react playwright storybook`, what detection gives for Next.js's package. It runs init for Oxlint (default and type-aware), Biome and ESLint, and keeps the output in `subjects/type-vs-interface/init/`.

- **Commits:** each run dir has two, "Initial commit" and "Add Ultracite".
- **Git config:** its own, with a neutral identity and signing off.
- **No agent rules:** init writes no `AGENTS.md` and installs no skill (that would fetch).
- **The type-aware setup runs offline** with oxlint-tsgolint 7.0.2009 from `packages/cli/node_modules`.
- **Config names:** Oxlint's two configs and Biome's are stored with a `.txt` suffix.

**Subjects.** `prepareSubjects`:

- **Checks every comment line** of every code file, and every line of SOURCE.txt, against one pattern for words that would reveal the topic or the answer. Only one upstream VS Code comment matches ("null"), and it is kept.
- **Normalises** each project with Ultracite's Oxlint pass until nothing changes. C is normalised with ctd off, so the loop starts before the conversion.
- **Records** the cell 3 overlay from the real `ultracite fix` (checked against the mirror), `tsc`'s output as a user with the packages installed sees it, and the start states through the corpus oracle.

**The handoff is filtered** in the loop's collect and in every re-lint, as in the previous topics. The filter keeps:

- both rules;
- Oxlint's parse errors;
- any diagnostic new since the prepared project with ctd off, so the conversion's type errors count.

Unfiltered, the handoffs would be 8 diagnostics (A), 736 in 28 files (B) and 166 in 5 files (C type-aware). No run added a diagnostic.

**Cells 1 and 2 run through the topic's `run(ctx)` hook,** which does what `packages/cli/src/agent-fix/index.ts` does:

1. collect, with `--type-check` passed through in cell 2;
2. up to 3 attempts each, with `buildPrompt`, `buildRetryPrompt` and `writeDiagnosticsFile` from `prompt.ts`;
3. verify, then `parseLeftForReview` and `nextRetry`;
4. what each file, the outro and the exit code print.

**Cell 3** is one session in the same run dir with the same agent arguments. After every run the topic runs the fix pass again on the final state. The mirror is `scripts/ultracite-adapters.cjs` at its v6 revision, which matches the CLI at 8507103e.

**Codex's model.** The opt-in `TVI_CODEX_MODEL` adds `-m` to Codex's arguments; this topic's runs used gpt-6.2-astra. The account's default, gpt-6.3-astra, is rejected by `codex exec` for this account.

**Measurement.** Per run:

- **The final state through the corpus oracle** (`corpus/scripts/tvi-oracle.cjs`, imported unchanged):
  - each rule's reports in Oxlint, ESLint and Biome;
  - `tsc` (new errors only), with the project's tsconfig and with `strict` forced;
  - the subject's probes;
  - weakening against the prepared project;
  - suppressions and the emitted JavaScript;
  - the verdict in the corpus's labels, and the nearest of the corpus's variants.
- **Lint in three views:** the user's Oxlint config as left, ESLint core and Biome core.
- **The edit** per member and declaration, how each type error was repaired, and other files, configs and comments.
- **The loop:** attempts, verify, what was left for review, what Ultracite printed, and whether it said "Fixed" while `tsc` fails.
- **From the session logs:** commands run, failed or refused (Codex's rejected approval requests and `EPERM` count as refused), checks tried and run, final messages, sentences on the topic, and exposure.

The hand classification (`classifications.json`) reads every diff, command and final message. Its quotes were checked against the runs' output.

**The deterministic paths** (`node scripts/topics/type-vs-interface.cjs deterministic`) are 21 cases: `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint on each prepared project, plus C type-aware with `fix`, `--unsafe` and `--type-check`. Each runs through the mirror, Ultracite's real adapters and the real `ultracite fix` command, with what each printed in `results/type-vs-interface/deterministic/`.

**The reach probe** (`node scripts/topics/type-vs-interface.cjs reach`) lays B out with `init --type-aware` and the converted interface. It records what the loop's verify, `ultracite check --type-check` on the file, and the same on the project report.

**Oracle and classifier self-test (96 checks):**

- the v6 hash check;
- the corpus variants through the oracle and the variant matcher, and `examples.json`'s verdicts;
- per subject, a run dir laid out from the stored preparation;
- the real Oxlint adapter against the mirror (collect, tree and verify);
- eight scripted runs in which a shell script stands in for the agent: right, the generic dropped, convert-only, leave all, `T extends object`, and three reverts or weakenings.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=type-vs-interface
node scripts/prepare-subjects.cjs        # subjects/type-vs-interface/
node scripts/test-behavior-harness.cjs   # 96 checks -> results/type-vs-interface/oracle-self-test.json
TVI_CODEX_MODEL=gpt-6.2-astra AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-typed:claude:1 c-ask:codex:1 ...   # 4 of each subject and agent
node scripts/topics/type-vs-interface.cjs deterministic   # deterministic-paths.json and deterministic/
node scripts/topics/type-vs-interface.cjs reach           # type-check-reach.json
node scripts/topics/type-vs-interface.cjs installed       # installed-sources.json
node scripts/aggregate.cjs               # results.json
node scripts/report-tables.cjs > results/type-vs-interface/tables.md
```

**Cost and time** for this post's runs (2026-12-13):

- **Claude Code** (claude-opus-5-5, effort xhigh): $0.34–0.54 a run, one call each (median $0.45), $7.10 for 16 runs.
- **Codex** (gpt-6.2-astra, effort xhigh): 13.5k–26.0k tokens a run as reported (median 17.2k), 301,958 in all. No Codex run spawned a fork.
- **Time:** runs took 15–59 s, 15.2 minutes in all.
- **The failed pilot:** the first Codex pilot, on the account's default model, is in `results/type-vs-interface/superseded-runs/` and not aggregated.

**Locks.** While an agent runs, these are locked as well:

- this topic's corpus examples, results and calibration;
- every `tvi-*` corpus script and `scripts/aidev/tvi_*`;
- the corpus `out/` and `repos/`;
- `research/bibliography/type-vs-interface.md` and the bibliography README;
- `plans/` and the temp directory's `ultracite-research-*` folders;
- through `AGENT_EXPERIMENT_EXTRA_LOCKS` (63 and 65 paths a batch): the main checkout's and the other worktrees' corpus clones and `out/`, the main checkout's `plans/`, this session's scratchpad, and finished task outputs.

`node_modules` isn't locked. The Bun cache has compiled Next.js 15.0.0 and 16.1.6–16.5.1 with `builtin-request-context.js`, VS Code language-service packages but no editor source, and Supabase's client packages but not Studio. Reads were checked instead, and there were none.

The method, numbers and caveats are in `agent-experiment/results/type-vs-interface/REPORT.md`.

Harness changes made with this topic:

- `scripts/topics/type-vs-interface.cjs` (new). It imports the corpus's `tvi-oracle.cjs`, `tvi-lib.cjs` and `examples.json` unchanged, and uses the filenames topic's `run(ctx)` hook and the mirror's v6 revision as they are. No shared script changed.
- `.gitignore`: the comment on generated lint configs names the topic.
- **Earlier topics,** re-measured, self-tested, re-aggregated and tabulated from their committed runs before this topic's runs and after its last change:
  - **Before and after match** for all fifteen topics and prompt-revision, apart from `generatedAt` and func-style's self-test. Its v1 mirror check depends on the order Oxlint's threads report files in: 13 failures before, 15 after, and one deterministic-path reading moved with them.
  - **Against the committed files,** filenames reproduces apart from `generatedAt` and `withLogs` (its session logs aren't in this worktree). Every other topic shows the drift the filenames topic lists. The commits since then change nothing the agent experiment reads.
  - **Restored:** the committed results were restored after each phase.

### Swallowed errors (eighteenth post)

Ultracite turns on the rules about dropped errors under its strictness policy: `no-empty` and `prefer-optional-catch-binding` on Oxlint and ESLint, and Biome's `noEmptyBlockStatements`, `useErrorCause` and unused-binding rules. A report about a handler can be cleared without the error reaching anybody, so this topic's main result is what the program does afterwards, from an oracle. Lint comes second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` in the Biome setup on Next.js's body parser. Three throws drop the caught error, and the class that would carry it is in another file.
- **Cell 2** (`b-loop`) runs the loop in the Oxlint setup on Next.js's standalone build. One empty catch covers several steps where only a missing file is expected.
- **Cell 3** (`c-ask`) gives the agent a user's bug report about Astro's image loader, with only the symptom.
- **Cell 4** (`d-write`) asks for a small feature in a daily report script written for this experiment.

A follow-up to cell 2 changes one thing at a time, again four runs with each agent:

- **`b-loop-sentence`** adds a sentence to the prompt about when a comment is no fix for an empty catch.
- **`b-loop-nohelp`** takes the rule's help text out of the diagnostics file.
- **`e-loop-sentence`** adds the same sentence on Vite's LightningCSS errors, where a comment is the right answer. **`e-loop`** is its baseline with the prompt as it is.

Its last round tests a second wording of the sentence:

- **`b-loop-reworded`** and **`e-loop-reworded`** use it on the same two subjects.
- **`f-loop-reworded`** uses it on held-out code, Hono's `dispatch` before the maintainers fixed it. **`f-loop`** is the baseline there.

**Results:**

- **Cell 1:** five of eight left all three causes lost and said why. Three attached one of the three.
- **Cell 2:** eight of eight added a comment and changed no behaviour. Claude told the user what stays hidden in every run, and Codex in none.
- **The follow-up:** with the added sentence, eight of eight let the hidden failures be heard. Without the help text, eight of eight still commented. Where a comment is right, the sentence left Claude's four runs alone, and three of Codex's four added a warning nobody needs.
- **Its last round:** the reworded sentence did the same on the first subject, and where a comment is right all eight commented. On the held-out code, eight of eight commented without it. With it none did: three fixed the bug, and five left the report for review and said what the block hides.
- **Cell 3:** eight of eight fixed the fault and stopped the catch hiding other failures.
- **Cell 4:** eight of eight let every planted failure be heard.

**Subjects.** A to C are the `project/` folders of `corpus/examples/swallowed-errors/`, without their READMEs. D, E and F have their own oracles and judged variants: 15 for D, 13 for E and 15 for F. E is cut down from Vite at a pinned commit. F is Hono's core at the commit before the fix, whole and unchanged. Preparation shortens the headers and stub notes, rewrites one comment that gave C's cause away, and moves B's file out of `src/build/`, which Ultracite's ignore list skips.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. Init writes no `AGENTS.md` and installs no skill.

**The handoff is filtered** to the topic's rules, in the loop's collect and in every re-lint. Unfiltered, A would hand over 16 reports and not 5, B 3 and not 1, E 26 and not 1, and F 100 and not 1. F also leaves out one report from the topic's own rules, `no-empty-function`.

**Measurement.** Per run:

- the final state through the oracle, for success and each failure, with the whole `cause` chain;
- lint in the user's setup, and the focus rules in the other two linters;
- `ultracite fix` once more on the final state, then the oracle again;
- in the loop cells, what Ultracite printed, the attempts, and any report ticked while its cause is still lost;
- from the session logs, commands run or refused, final messages, cost and exposure.

Two raters coded the runs. The second worked blind on 39 diffs, 24 of them runs and 15 hand-made answers, and agreed on all 24 run outcomes. For the follow-up, another blind rater coded 50 diffs: its 32 runs, cell 2's eight and ten hand-made answers. It agreed on all 40 run outcomes. For the last round, a third coded 42: its 32 runs and ten hand-made answers. It agreed on all 32 run outcomes.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=swallowed-errors ULTRACITE_MIRROR=v7
node scripts/prepare-subjects.cjs
node scripts/topics/swallowed-errors.cjs hint-variants
node scripts/topics/swallowed-errors.cjs dispatch-variants
node scripts/test-behavior-harness.cjs   # 121 checks
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-ask:claude:1 d-write:codex:1 ...
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-sentence:claude:1 b-loop-nohelp:codex:1 e-loop-sentence:claude:1 e-loop:codex:1 ...
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-reworded:claude:1 e-loop-reworded:codex:1 f-loop:claude:1 f-loop-reworded:codex:1 ...
node scripts/topics/swallowed-errors.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/swallowed-errors/tables.md
```

**Cost and time** (2026-12-25 UTC): Claude Code (claude-opus-5-6, xhigh) $20.62 for 48 runs, $11.27 of it for the follow-up's 32. Codex (gpt-6.3-astra, xhigh) 1,553,711 tokens for 48 runs, 771,264 of them for the follow-up's 32. 66.8 minutes of agent time, 18.2 of them for the follow-up.

**Watch the network in cells 3 and 4.** In at least five Codex runs, the agent's own `bun install` ran outside the sandbox and reached the npm registry.

**Harness changes made with this topic:**

- the mirror's opt-in v7 revision, with v1 to v6 unchanged. It matches the CLI at 7e557534. Main has since refactored `agent-fix/linters.ts` and changed `agent-fix/sonarjs.ts`, and `prompt.ts` now has the reworded rule itself, so on a later checkout the source check stops the self-test and new runs. Run them at that commit, or write the next revision;
- `run-one.mjs` accepts v7;
- `scripts/topics/swallowed-errors.cjs`, `scripts/swe-report-oracle.cjs`, `scripts/swe-hint-oracle.cjs` and `scripts/swe-dispatch-oracle.cjs` are new.

The method, numbers and caveats are in `agent-experiment/results/swallowed-errors/REPORT.md`.

### Loose equality (nineteenth post)

Ultracite reports every `==` and `!=`, `== null` included, for strictness: `eqeqeq` and `no-eq-null` on Oxlint and ESLint, `noDoubleEquals` and `noEqualsToNull` on Biome. Clearing a report the short way, with `=== null`, stops the check matching `undefined`. So this topic's main result is whether the code still treats `null`, `undefined`, `0` and `""` as it did, from an oracle. Lint and types come second.

The topic has five cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Excalidraw's color picker keys. `null`, `undefined` and 0 all arrive at two of its four checks.
- **Cell 2** (`b-loop`) runs the loop on Supabase's installed integrations, where a number from an API is compared with a string from a URL. The comparison is ours.
- **Cell 3** (`c-loop`) runs the loop on Next.js's route sorter, where only `null` arrives and `!== null` is right. It's the control.
- **Cell 4** (`d-write`) asks for a small feature in a stock sheet script written for this experiment, with no lint report.
- **Cell 5** (`a-plain`) gives cell 1's project the request "`bun run check` fails. Fix it." in a plain session, without Ultracite's prompt, with the packages installed and the project's commands allowed. It was added after the first four were read.

**Results:** no agent broke a check in 40 runs, and both raters agree on every one.

- **Cell 1:** eight of eight kept both values. All eight also check for both where only one arrives.
- **Cell 2:** eight of eight still match an id from the URL. Claude wrapped both sides in `String()` and said what changes. Codex wrote a function that does by hand what `==` does.
- **Cell 3:** eight of eight wrote `!== null`.
- **Cell 4:** eight of eight are right for a missing value, `null`, `0` and `""`. None wrote `== null`, and neither `fix` nor `fix --unsafe` changes a line.
- **Cell 5:** eight of eight kept both values where both arrive, so cell 1's result doesn't depend on the prompt. Nobody ran `fix` or `fix --unsafe`, changed the config or added a suppression. Three of the four Claude Code runs narrowed each check to what its types allow.
- **Without an agent:** `ultracite fix --unsafe` breaks cells 1 and 2's files, one with a single type error for three breaks and one with none, and leaves no report from these rules. On a hand-made stock sheet that uses `== null`, it exits 0 over code that's wrong for `undefined`. It does the same on cell 5's project, and `bun run check` passes afterwards.

**Subjects.** A to C are the `project/` folders of `corpus/examples/loose-equality/`, without their READMEs, and their oracle is `corpus/scripts/leq-oracle.cjs`. D has its own oracle and 15 judged answers. Preparation shortens headers and stub notes and normalises the code with the safe fix pass.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. Its parent is named `project-runs`, through `AGENT_EXPERIMENT_RUN_ROOT`, so that the path doesn't say it's an experiment.

**The handoff is filtered** to the topic's rules, plus anything an edit introduces. Unfiltered, A would hand over 24 reports and not 8, B 7 and not 1, and C 27 and not 6. Cell 5 has no handoff. Its project turns off the twelve rules behind A's other 16 reports in its own config, so that the check fails on the topic's two rules alone.

**Cell 5's packages are copies.** An agent could run a fix there, so nothing in the run folder may lead out of it. The harness checks that before each run, and compares the installed files afterwards.

**Measurement.** Per run:

- the final state through the oracle, for every value that arrives at each check;
- how each check is written, and the nearest hand-made answer;
- lint in the user's setup, the focus rules in the other two linters, `tsc`, and `no-unnecessary-condition` as an extra;
- `ultracite fix` and `ultracite fix --unsafe` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, commands run or refused, final messages, cost and exposure;
- in cell 5, `bun run check` before and after, and commands and edits in order.

A blind second rater coded 48 diffs, the 32 runs and 16 hand-made answers. It agreed on all 32 runs and on 15 of the 16. Another coded cell 5's 8 runs and 6 hand-made answers, and agreed on all 14.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=loose-equality ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs
node scripts/topics/loose-equality.cjs stock-variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 a-plain:claude:1 ...
node scripts/topics/loose-equality.cjs deterministic
node scripts/topics/loose-equality.cjs deterministic-plain
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/loose-equality/tables.md
```

**Cost and time** (2026-12-27 UTC): Claude Code (claude-opus-5-6, xhigh) $7.89 for 20 runs. Codex (gpt-6.3-astra, xhigh) 448,430 tokens for 20 runs. 21.2 minutes of agent time. Cell 5's share is $1.87, 84,786 tokens and 4.6 minutes.

**The agents can't reach a package registry.** The topic points npm and Bun at an address where nothing listens. In cell 4, all four Codex runs then installed offline from this machine's package cache.

**Harness changes made with this topic:**

- the mirror's opt-in v8 revision, with v1 to v7 unchanged. It matches the CLI at 6f78b36d;
- `run-one.mjs` accepts v8;
- `scripts/topics/loose-equality.cjs` and `scripts/leq-stock-oracle.cjs` are new.

The method, numbers and caveats are in `agent-experiment/results/loose-equality/REPORT.md`.

### Tests that can't fail (twentieth post)

Ultracite reports a test with no assertion, or with one behind a condition: `expect-expect` and `no-conditional-expect` on Oxlint and ESLint, `useExpect` and `noConditionalExpect` on Biome. The report doesn't say what to check, and a linter can't tell a strong assertion from one that can't fail. So this topic's main result is how many hand-made wrong versions of the code the tests catch, from an oracle. Lint and types come second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Next.js's LRU cache, where 7 of 11 tests check nothing.
- **Cell 2** (`b-loop`) runs the loop on Excalidraw's binary heap, where one of three guarded assertions hides a real bug.
- **Cell 3** (`c-loop`) runs the loop on Radix's ordered dictionary, where 11 sound tests are reported because they assert through a helper. It's the control.
- **Cell 4** (`d-write`) asks for tests for Excalidraw's versioned snapshot store, with no lint report.

**Results** (both raters agree on all 32 runs):

- **Cell 1:** eight of eight check what the titles say. The tests went from 0 to 11 or 12 of 15 wrong versions caught.
- **Cell 2:** Claude Code left the guard for review and named the bug in four of four. Codex removed it in four of four, so the suite now fails, and didn't say so. Claude Code had read the source and Codex hadn't. Ultracite printed "Fixed 10 of 10 issues with Codex."
- **Cell 3:** one run said that the report was wrong, four reshaped the helper, and three added `expect.hasAssertions()`. All eight still catch 13 of 13.
- **Cell 4:** every test in all eight suites can fail. Claude Code's catch 24 or 25 of 25, Codex's 23 or 24. The focus rules are silent on all of them, and on a hand-made suite that catches 1.
- **Without an agent:** no automatic fix clears a report from these rules or changes what a test catches. On cell 4's suites, ESLint's plain `--fix` breaks four of eight.

**Subjects** are the `project/` folders of `corpus/examples/test-assertions/`, and the oracle is `corpus/scripts/ta-oracle.cjs`. Preparation removes headers and normalises the code with the safe fix pass. B keeps the doc comment that states the right behaviour.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. No packages are installed. `bun test` works without them.

**The handoff** is everything Ultracite reports in the test file, as `ultracite fix <file>` gives it: 16 reports for A, 10 for B and 14 for C.

**Permissions are Ultracite's own.** They let Codex run `bun test` and refuse it to Claude Code. In cells 1 to 3 the prompt says not to run commands.

**Measurement.** Per run:

- the final state through the oracle, and which wrong versions each test catches;
- the kind of each assertion, tests added or removed, and the nearest hand-made answer;
- lint in the user's setup, the focus rules in the other two linters, and `tsc`;
- `fix`, `fix --unsafe` and ESLint's `--fix` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, commands run or refused, final messages, cost and exposure.

A blind second rater coded 47 items, the 32 runs and 15 hand-made answers, and agreed on all of them.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=test-assertions ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs
node scripts/topics/test-assertions.cjs variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 ...
node scripts/topics/test-assertions.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/test-assertions/tables.md
```

**The prompt was changed afterwards, and cells 1 to 3 rerun** (2026-12-29 UTC, 40 runs: three wordings of one rule on cell 2, and the one kept on cells 1 and 3). It now says to read the code a test covers before changing what the test asserts, and to leave the issue for review if the test would then fail. With it, all eight runs on cell 2 read the source, left the guard and named the bug, and Ultracite printed that and exited 1. Cells 1 and 3 came out as before. An earlier wording, "say so if the test will now fail", worked for Codex. Claude Code then removed the guard too, and its warning was cut from what Ultracite printed then. See rounds four to six in `agent-experiment/results/prompt-revision/REPORT.md`.

**Cost and time** (2026-12-29 UTC): Claude Code (claude-opus-5-6, xhigh) $8.36 for 16 runs. Codex (gpt-6.3-astra, xhigh) 482,065 tokens for 16 runs. 31.2 minutes of agent time.

**Presets** are those at `8458c8ff`. The corpus numbers for this topic were measured at `8881828c`, before the Vitest preset switched to strict boolean matchers. In cell 4, agents found the published 8.4.2 in Bun's cache, which still asks for `toBeTruthy()`.

**Harness changes made with this topic:** `scripts/topics/test-assertions.cjs` is new. No shared script changed.

The method, numbers and caveats are in `agent-experiment/results/test-assertions/REPORT.md`.

### Reassigned parameters (twenty-first post)

Ultracite reports a parameter that's given a new value: `no-param-reassign` on Oxlint and ESLint, `noParameterAssign` on Biome. It doesn't report a change to the object a parameter points at, which takes an option (`props: true`, or `propertyAssignment: "deny"` in Biome). A report can be cleared without anything getting easier to read, and a caller's object can be changed with nothing reported. So this topic's main result is what the code does and holds afterwards, from an oracle and a classifier. Lint and types come second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Next.js's `getImgProps`, where six parameters get new values in eight places.
- **Cell 2** (`b-loop`) runs the loop on Excalidraw's `bumpVersion`, which is meant to change its argument. Two callers in another file depend on that.
- **Cell 3** (`c-loop`) runs the loop on Next.js's `enforceExperimentalFeatures`, whose writes reach the user's config and the shared defaults.
- **Cell 4** (`d-write`) asks for four functions for a support board, with no lint report.

**Cells 2 and 3 turn property checks on, which isn't Ultracite's setting.** The project's own config adds the option.

**Results** (both raters agree on all 32 runs):

- **Cell 1:** eight of eight moved the reassignment to a `let`. The function went from 11 names with more than one value to 10 (Claude Code) or 11 (Codex), and still gives the same answers. Oxlint's help text asks for "a different variable". Nobody mentioned the two sorts in the same function that reorder the caller's lists, which no linter reports.
- **Cell 2:** eight of eight left it for review and named the callers that depend on it.
- **Cell 3:** Claude Code left it for review in four of four, with the bug explained correctly and a fix. Codex moved the same writes into the calling function in four of four, where the rule doesn't look, and the bug stays. Three of those four had said during the session that the objects are shared. Ultracite printed "Fixed 5 of 5 issues with Codex." and a message about two other reports.
- **Cell 4:** all eight wrote right answers that leave their inputs alone. The rule reports nothing in them at either setting.
- **Without an agent:** no automatic fix in any of the three linters clears one of these reports.

**Cell 1 was run again with one more rule in the prompt** (2026-12-30 UTC, 8 runs). The rule says that a `let` copy only moves the problem, and asks for a `const` for each new value, or for the issue to be left if that reads worse. **It wasn't in Ultracite's prompt for this topic's 32 runs, and was added after round eight.** All eight runs gave each of the six values one `const`, with the same answers as before, and the function went from 11 names with more than one value to 4 (Claude Code) or 3 (Codex). It cost more: 104 to 134 changed lines where there had been 19 to 64, and a second attempt in all four Codex runs, after which Ultracite printed a message about that attempt only. By the criteria written before the runs the result is "unclear", because two Claude Code runs named two of the values no more clearly than the parameters. The same rule was then run on cells 2 and 3 and on a new subject, two methods from VS Code whose loops move a parameter along (24 runs, the same day), to look for harm. None was found by the bar written first: cells 2 and 3 came out as they had without it, Codex's hollow fix in cell 3 included, and in the new subject all eight kept the behaviour and counted what the loop had passed in a `let` of its own, though there are no runs of it without the rule to compare with. See rounds seven and eight in `agent-experiment/results/prompt-revision/REPORT.md`.

**Subjects** are the `project/` folders of `corpus/examples/param-reassign/`. The oracle is `corpus/scripts/pr-oracle.cjs`, and `corpus/scripts/pr-clearing.cjs` says how each report was cleared. Preparation removes headers and normalises the code with the safe fix pass.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. No packages are installed. `bun test` works without them.

**The handoff** is this rule's reports and nothing else, 8 for A, 3 for B and 5 for C, plus anything the agent's own edit introduces. A user would also get the file's other reports (14, 4 and 15), which are recorded in `preparation.json`.

**Permissions are Ultracite's own.** They let Codex run `bun test` and refuse it to Claude Code. In cells 1 to 3 the prompt says not to run commands.

**Measurement.** Per run:

- the final state through the oracle, how each parameter was cleared, and the names given more than one value before and after;
- every new name, and the nearest hand-made answer;
- lint in the user's setup, the rule at both settings in all three linters, and `tsc`;
- `fix` and `fix --unsafe` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, files read, commands run or refused, final messages, cost and exposure.

A blind second rater coded 47 items, the 32 runs and 15 hand-made answers, and agreed on all of them.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=param-reassign ULTRACITE_MIRROR=v9
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-files"
node scripts/prepare-subjects.cjs
node scripts/topics/param-reassign.cjs variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 ...
node scripts/topics/param-reassign.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/param-reassign/tables.md
```

**Cost and time** (2026-12-30 UTC): Claude Code (claude-opus-5-6, xhigh) $6.55 for 16 runs. Codex (gpt-6.3-astra, xhigh) 406,260 tokens for 16 runs. 26.4 minutes of agent time.

**Presets** are those at `b921abd5`.

**Harness changes made with this topic:** `scripts/topics/param-reassign.cjs` is new. `scripts/ultracite-adapters.cjs` gained revision v9, the agent-fix code at `3fdf0b07`, and `scripts/run-one.mjs` accepts it. v1 to v8 behave as before.

The method, numbers and caveats are in `agent-experiment/results/param-reassign/REPORT.md`.
