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
