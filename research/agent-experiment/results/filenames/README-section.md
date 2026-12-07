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
