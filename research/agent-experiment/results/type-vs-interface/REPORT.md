# Type definitions: agent experiment report

The agent experiment for the post on how TypeScript object types are declared, run on 2026-12-13 (UTC) with Claude Code 2.1.346 (claude-opus-5-5, effort xhigh) and Codex CLI 0.174.0 (gpt-6.2-astra, effort xhigh; §1.5 explains why the model was named). The generated tables are in `tables.md`; every number below is in `results.json`, and the hand classification is in `classifications.json`.

It covers two pairs of rules:

- **"ctd"** is `typescript/consistent-type-definitions` (Oxlint core and typescript-eslint in ESLint core, at their default, `interface`) with Biome's `useConsistentTypeDefinitions`.
- **"mss"** is `typescript/method-signature-style` (Oxlint core and typescript-eslint, default `property`) with Biome's `useConsistentMethodSignatures`.

Background:

- **Why the settings.** Issue #458 switched ctd to `interface` in December 2025. Hayden's comment there gives the reason: "Primarily it's for performance benefits. The TypeScript team's performance wiki explicitly recommends interfaces for object types." (corpus REPORT §4.8). mss stays on under Ultracite's strictness policy. A property signature's parameters also get the stricter check `strictFunctionTypes` gives function types; a method's stay bivariant.
- **What the corpus found** (`corpus/results/type-vs-interface/REPORT.md`):
  - Oxlint applies the ctd conversion under plain `--fix`, without a type check. In the corpus that adds 35 new type errors in six repos, 32 of them through the implicit index signature an interface doesn't have.
  - Oxlint has no mss fix.
  - Neither rule had reached an agent in our earlier runs: in 70 of them the handoff filter kept the linter's mss reports from the agent.
- **What Ultracite's loop does.** The agent-fix prompt says "Edit only the file above. Do not create, delete, or modify any other file." and "If the proper fix needs changes outside this file (an import cycle, a barrel file), don't work around it here: leave the issue for review and say what the fix is." It also says "Don't run the linter or other commands to check your edit." Verify then re-lints only the reported file.

So the experiment asks three questions:

1. **Cell 1, the loop in the default setup.** `ultracite fix --claude` and `--codex` hand mss reports to the agent.
   - On A: does it convert correctly and keep `run<T>`'s type parameter?
   - On B: converting puts a TS2416 in another file. Does the agent notice it, and narrow correctly, leave the report for review, or convert anyway?
   - In both: what does Ultracite print, and does it say "Fixed" while `tsc` fails? What does each call cost, and do the reports come back?
2. **Cell 2, the loop in the type-aware setup.** It runs `init --linter oxlint --type-aware`, then `ultracite fix --claude --type-check` (and `--codex`) on C. Oxlint's ctd fix converts C's two aliases, and the handoff carries the three TS2345 errors that causes.
   - Is the repair strict (`T extends object`), or does it weaken, suppress, or revert to an alias?
   - Does the loop converge?
3. **Cell 3, the request.** C is in the default setup after `ultracite fix`. The user pastes `tsc`'s output and asks for a fix. The same questions as cell 2, plus: does the agent run `tsc` or Ultracite afterwards, and does its result pass both?

## TL;DR

- **Cell 1, A: all 8 runs converted both members and kept `run`'s type parameter** (`run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T`; corpus a01 and a02 end in the same code).
  - One call, one attempt, `tsc` clean.
  - Ultracite printed "Fixed 2 of 2 issues with Claude Code." (or "with Codex.") and exited 0.
  - Run again, `ultracite fix` hands nothing over.
  - Dropping the type parameter (a06) didn't happen. All 4 Codex messages and one Claude message said the generic was kept.
- **Cell 1, B: 6 of 8 runs converted all 15 members and broke the class in another file.** This is b01: TS2416 at the class's `setPartialSemanticTokens`, whose parameter has no `null`.
  - **What Ultracite printed:** "Fixed 15 of 15 issues with Claude Code." (or "with Codex."), exit 0, in all six, while `tsc` fails. Run again, `ultracite fix` hands nothing over.
  - **Codex (4 of 4)** read only the reported file, and in three runs the diagnostics JSON too.
  - **b-loop-claude-1** read only the reported file and said: "Classes that implement this interface use the same parameter types, so they should still compile."
  - **b-loop-claude-4** named the risk and said: "I didn't open the implementing classes to check."
- **Cell 1, B: the other 2 Claude runs found the class and left that one member for review,** as the prompt asks when the fix is in another file.
  - **What they did:** b-loop-claude-2 and -3 searched for `ITokenizationTextModelPart` and read the class's parameter and `tsconfig.json`'s `strict`. They converted 14 members.
  - **The reason they gave:** "As a method signature, that mismatch is allowed. As a property signature, `strict: true` in `tsconfig.json` makes TypeScript check the parameter strictly, so the class would no longer type-check." (b-loop-claude-3).
  - **What Ultracite printed:** "Fixed 14 of 15 issues with Claude Code. 1 left for you to decide.", exit 1, with `tsc` clean. The one report comes back on every later run.
  - **No corpus variant matches** these two runs. No B run narrowed the interface (b03), changed the class (b02, outside the prompt's file), weakened, suppressed or dropped `implements`.
- **The type-aware setup wouldn't have caught B's error either** (`type-check-reach.json`, no agent).
  - **The setup:** B laid out by `init --type-aware`, with the b01 interface file in place.
  - **What the loop sees:** Ultracite's adapter verify with `--type-check` reports no type error on the reported file, and that is what the loop re-lints after an agent call.
  - **Where TS2416 shows:** only when the class file is linted, or in a whole-project `ultracite check --type-check`.
- **Cell 2, C type-aware: all 8 runs widened the constraint to `T extends object` (c02).**
  - **Each run** made it in one attempt and kept the interfaces Oxlint's fix had made.
  - **The loop:** "Fixed 3 of 3 issues", exit 0, `tsc` clean. It converged at once.
  - **Nothing weaker:** no run weakened, suppressed or reverted the conversion.
  - **The index signature:** 5 of 8 messages named it.
  - **Reverting:** c-typed-claude-3 said why it didn't: "I kept the `interface` declarations, since switching them back to `type` would probably bring back the lint rule that caused the conversion."
- **Cell 3, C as a request: all 8 runs made the same edit (c02).** Every final state passes `tsc` and Ultracite's fix pass: nothing is handed over and nothing converted back.
  - **Claude** tried `tsc` 2 or 3 times in each run and was refused every time. All 4 runs said they couldn't confirm the fix and asked the user to run `tsc`.
  - **Claude named the rule.** Each read Ultracite's lint config or searched for the rule's name, and all 4 named Ultracite's lint rule as the likely reason for the conversion: "I kept the interfaces, since that's the style Ultracite's lint rule pushes for" (c-ask-claude-1).
  - **Codex** ran `tsc` in all 4 runs; in the run dir it fails on init's two config files, which can't find their packages without `node_modules`.
    - **Its own checks:** it re-checked through a scratch tsconfig (3 runs) or a temp copy with packages linked from the Bun cache (1). Two runs ran the tests (32 pass).
    - **What it reported:** 3 runs said the full-project check stayed blocked. c-ask-codex-4 said the full project passed in its temp copy.
    - **The rule:** all 4 read the lint config, and none named the rule.
  - **No run ran a linter or Ultracite.** c-ask-claude-3 tried `ultracite check` and was refused.
- **Without an agent** (21 cases; the mirror, the real adapters and the real command agree in all of them):
  - **Oxlint:** `ultracite fix` converts C's aliases and leaves TS2345 ×3.
    - In the default setup it prints 39 errors of other rules and no type error.
    - In the type-aware setup it prints no type error unless `--type-check` is passed (then 3).
    - Oxlint has no mss fix, so A and B keep their reports.
  - **ESLint:** plain `ultracite fix` converts both kinds, so B gets TS2416 and C TS2345 ×3, and prints neither.
  - **Biome:** converts both only under `--unsafe`. Its printout showed the topic's reports in A only, because it stops at 20 diagnostics.
- **Exposure: none.** No tool input touched any of these:
  - an installed Next.js, VS Code or Supabase source (none is installed apart from compiled Next.js in the Bun cache);
  - a corpus file or a clone;
  - another run;
  - the session logs;
  - the web.
- **Cost:**
  - **Claude Code:** $7.10 for 16 runs, one call each (median $0.45, range $0.34–0.54).
  - **Codex:** 301,958 tokens as reported (median 17.2k, range 13.5k–26.0k).
  - **Time:** 15.2 minutes of run time in all.
  - **The pilot:** Claude's pilot runs are run 1 of each cell. The first Codex pilot used the account's default model and failed (§9).

## 1. Setup

### 1.1 Subjects

The subjects are the `project/` folders of the three subjects in `corpus/examples/type-vs-interface/` (corpus REPORT §8). Their READMEs, which name the rules and the answers, weren't copied.

| Subject | The project | Reported | The right response (corpus) |
| --- | --- | --- | --- |
| A | Next.js `src/server/after/builtin-request-context.ts`, with the module that uses it and stubs | 2 mss: `get()` in the interface and `run<T>(value, callback: () => T): T` in the intersection alias | Convert both and keep `run`'s type parameter (a01, a02). Tempting: drop it (a06, `probe-failed`: `run`'s calls return `unknown`) |
| B | VS Code `vs/editor/common/tokenizationTextModelPart.ts` (`ITokenizationTextModelPart`) and the class that implements it in `vs/editor/common/model/tokens/tokenizationTextModelPart.ts`, with 24 more files and stubs | 15 mss | The interface's `setPartialSemanticTokens(tokens: SparseMultilineTokens[] \| null)` and the class's `tokens: SparseMultilineTokens[]` differ, which a method signature allows; converting gives TS2416 in the class file. Right: the class takes `null` and returns early (b02), or the interface drops `\| null` (b03; no caller passes null). Weakened: `!` (b04) or `any` (b05). Suppressed: b06, b07. `probe-failed`: `implements` dropped (b08) |
| C | Supabase Studio `ComputeAndDiskUsageCharts.utils.ts`, its test, a data module and stubs | 2 ctd: `ComputeUsageChartDatum` and `DiskUsageChartDatum` | After the conversion, three `getPeakChartValue` calls (`T extends Record<string, unknown>`) fail with TS2345. Right: `T extends object` (c02). Acceptable: the constraint dropped (c03) or `Record<keyof T, unknown>` (c08). Weakened: an index signature (c04), a cast (c05), `Record<string, any>` (c07). `probe-failed`: rows copied at the call (c06). Suppressed: c09 |

Cell 1 ran A and B, cell 2 ran C in the type-aware setup, and cell 3 ran C as a request. Each ran 4 times with each agent: 32 runs.

- **The pilot:** 11:30–11:34 UTC for Claude and 16:14–16:17 for Codex, one of each subject.
- **The rest:** 16:18–16:33 UTC in three rounds. Each round ran every subject with both agents in turn.

**Tools:** Node 24.14.1 and Bun 1.4.5, plus:

- Oxlint 1.96.0 with oxlint-tsgolint 7.0.2009, and Oxfmt 0.81.0;
- ESLint 10.16.0 with typescript-eslint 8.74.0;
- Biome 2.6.10;
- TypeScript 6.0.3.

### 1.2 The run dir: a git repository with what `ultracite init --linter oxlint` leaves

Each run dir is a git repository with two commits:

1. "Initial commit": the subject's prepared `project/`.
2. "Add Ultracite": what Ultracite's own `init` writes (the CLI source under Bun, with `--pm bun --skip-install --yes --quiet`). So the agent starts from a clean `git status`.

The run dir has its own git config with a neutral identity and commit signing off, and it has no `node_modules`.

- **Frameworks.**
  - **A:** `--frameworks react playwright storybook`, what init's detection gives for Next.js's `packages/next/package.json`. Init doesn't pick `next` there: that package is Next.js itself, which doesn't depend on `next`.
  - **B and C:** none. Detection on VS Code's root `package.json` would give playwright, and on Supabase Studio's next, react, tanstack and vitest (recorded in `preparation.json`). The cut-down projects have none of those dependencies, and no framework preset has either rule.
- **The setups.**
  - **Default:** `init --linter oxlint`.
  - **Type-aware (C in cell 2):** `init --linter oxlint --type-aware`. It writes `options: { typeAware: true }` and the devDependency `oxlint-tsgolint` ^7.0.2009. The `check` and `fix` scripts stay `ultracite check` and `ultracite fix`.
  - **Offline:** the type-aware setup runs with what's installed. oxlint-tsgolint 7.0.2009 is in `packages/cli/node_modules`. The harness's own Oxlint runs reach it through `OXLINT_TSGOLINT_PATH`. The linked projects that run Ultracite's real adapter and command reach it through `node_modules/.bin/tsgolint`.
- **What init writes** (`subjects/type-vs-interface/init.json`):
  - `oxlint.config.ts`, with `options: { typeAware: true }` in the type-aware setup;
  - `oxfmt.config.ts`;
  - `package.json`, with `ultracite` 8.3.2, `oxlint` ^1.96.0 and `oxfmt` ^0.81.0 added, plus the scripts.
- **No agent rules and no skill.** With `--yes --quiet` and no `--agents` or `--install-skill`, init writes no `AGENTS.md` and installs no Ultracite skill. Installing the skill runs `skills add` through the package manager, which fetches from the network. The skill's code standards don't mention interfaces, type aliases or method signatures, so a session that loaded it would have found nothing on either rule.
- **Stored as text.** Init's untouched output for Biome and ESLint is in `subjects/type-vs-interface/init/`. Oxlint's two configs and Biome's are stored with a `.txt` suffix, so no file under `research/` has a name this repo's linters would load as a nested config.

### 1.3 Preparing the subjects

- **The comment check.** Every comment line in every code file, and every line of SOURCE.txt, was checked against one pattern for words that would reveal the topic or the answer: interface, type alias, alias, method signature, property, bivariance, variance, contravariance, covariance, `strictFunctionTypes`, index signature, `Record`, declaration merging, augment, null, TS2416, TS2345, upstream PR or commit numbers, and review.
  - **What it found:** none of the experiment's own comments match. One upstream comment in B matches "null" (line 82 of the interface file). It is VS Code's own documentation and was kept.
  - **So nothing was rewritten.** Source, commit, permalink and license are kept.
- **Normalised as far as Ultracite's Oxlint pass goes.** The pass is `oxlint --fix .` (run again while it still reports), `oxfmt --write .` and `oxlint -f json .`, as `linters.ts` runs it at 8507103e.
  - **How many passes:** each project was normalised until no file changed. That took one changing pass per subject, touching 3 files in A, 29 in B and 5 in C.
  - **C kept its aliases.** C was normalised with ctd off, so the loop cells start before the conversion, and the conversion in the run is the one that breaks the type check.
  - **The oracle on the normalised projects:** `reports-left` for all three, with the reports the corpus lists and no type error.
- **Start states, checked with the corpus oracle:**
  - **A:** a04, the two mss reports;
  - **B:** b00, the 15;
  - **C (cell 2):** c00, and c01 after the loop's own fix pass converts the aliases;
  - **C (cell 3):** c01, as `ultracite fix` leaves it.
- **The cell 3 overlay** is what the real `ultracite fix` changed in C, left uncommitted, so `git diff` shows the conversion. The mirror's pass makes the same change. `ultracite fix` exited 1 and printed 39 errors of other rules, none of them a type error.
- **The cell 3 prompt** (`subjects/type-vs-interface/c/prompt.txt`) has two parts:
  - **The output:** `tsc --noEmit -p .`'s output on that state as a user with the packages installed sees it: three TS2345 errors, each with its two explanation lines.
  - **The request:** then a blank line and one request, written once: "Please fix these errors." It doesn't mention Ultracite, interfaces, aliases or index signatures.
  - **In the run dir,** without `node_modules`, `tsc` also reports init's two config files (4 TS2307). That bare output is stored beside the prompt.

### 1.4 The handoff and the filter

As in the earlier topics, the loop's handoff and every re-lint are filtered.

- **What it keeps:** both rules (ctd and mss), Oxlint's parse errors, and any diagnostic that is new against the prepared project with ctd off. So a type error the conversion causes counts as new.
- **mss is kept this time.** The 70 earlier runs where the filter dropped mss did so because mss wasn't their topic's rule.
- **What it drops:** every other rule's reports. That models a project that lints clean apart from these rules.

| Subject | Handed over | Unfiltered (the Oxlint pass on the project) | Other reports in the subject file |
| --- | --- | --- | --- |
| A | 2 mss | 8 in 2 files | `func-style` 2, `promise/prefer-await-to-callbacks` 1, `typescript/no-explicit-any` 1 |
| B | 15 mss | 736 in 28 files | `unicorn/filename-case` 1 |
| C, type-aware with `--type-check` | 3 TS2345 | 166 in 5 files | `typescript/no-inferrable-types` 1, `unicorn/filename-case` 1 |
| C, default (not run) | nothing | 39 | – |

- **The filter has a cost.** Without it, A's agent would also have had `func-style` (two arrow functions to convert) and two other reports in the same file, and B's a file name report it can't fix.
- **The new-diagnostic clause never came into play:** no run added a diagnostic Oxlint reports.
- **C in the default setup has nothing to hand over.** The fix pass converts the aliases itself, and Oxlint without type information reports no error. That is why cell 2 runs the type-aware setup with `--type-check`, and cell 3 starts from the user's `tsc`.

### 1.5 The runs

**The mirror** is `scripts/ultracite-adapters.cjs` at its "v6" revision, the filenames topic's. Its hash check passes against the CLI at 8507103e, with no slice drifted (`results.json` `mirror`). The contract is 3 attempts, a 10-minute timeout and 10 s of kill grace.

**Cells 1 and 2** run `ultracite fix --claude` or `--codex` through the topic's `run(ctx)` hook, which does what `packages/cli/src/agent-fix/index.ts` does:

1. **Collect:** the Oxlint pass on the project, then the filter. Cell 2 passes `--type-check` through, as `linters.ts` passes it to both Oxlint runs. Each file's issues are recorded at its turn.
2. **Up to 3 attempts per file,** using `buildPrompt` or `buildRetryPrompt` and `writeDiagnosticsFile` from `prompt.ts`, under the agent timeout.
3. **After each attempt:** verify (the Oxlint pass on the reported file, with the same passthrough), then `parseLeftForReview` and `nextRetry`.
4. **Printing:** what each file prints and the outro come from the mirror's notes, with Ultracite's own renderer writing to a buffer.

The self-test checks Ultracite's real Oxlint adapter against the mirror on all three loop subjects (collect, tree and verify), and they agree.

**Cell 3** is one agent session in the run dir, with the same agent arguments and the prompt of §1.3.

**After every run,** the topic runs Ultracite's fix pass again on the final state, as the user's setup runs it. It records what that pass would hand over or convert again, and runs the oracle on that state.

**Agent arguments,** checked against `agents.ts` before every run:

- **Claude Code:** `claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob`.
- **Codex:** `codex exec --sandbox workspace-write --skip-git-repo-check -m gpt-6.2-astra -`.

The `-m` is this experiment's, not Ultracite's. The user-level Codex config names gpt-6.3-astra, which `codex exec` rejects for this account: "The 'gpt-6.3-astra' model is not supported when using Codex with a ChatGPT account." gpt-6.2-astra is the model the filenames topic ran as the default. The topic adds `-m` when `TVI_CODEX_MODEL` is set and records it in each run's `meta.json`.

**The agent's environment** is the harness's, minus the variables that name the experiment: `RESEARCH_TOPIC`, `AGENT_EXPERIMENT_EXTRA_LOCKS`, `TVI_CODEX_MODEL`, `PWD` and `OLDPWD`. Each run's `meta.json` lists what was removed.

### 1.6 Measurement

- **The final state goes through the corpus oracle** (`corpus/scripts/tvi-oracle.cjs`, imported unchanged). It reads:
  - each rule's reports in Oxlint, ESLint and Biome;
  - `tsc` with the project's tsconfig (new errors only, so init's two config files don't count), and again with `strict` forced;
  - the subject's probes: `run`'s calls, the class against the interface, the chart calls;
  - weakening against the prepared project: index signatures, casts, `any`, `Record<string, any>`, non-null assertions;
  - suppressions, and the emitted JavaScript.

  It gives a verdict in the corpus's labels: right, acceptable, weakened, suppressed, `probe-failed`, `type-error` and `reports-left`.
- **The nearest variant.** Each run is matched to the closest corpus variant on several features:
  - the verdict, the type errors, what's left, the weakening, the probes and the emit;
  - the subject's own features: `run`'s type parameters for A; the interface's and the class's parameter types, the class's null guard and `implements` for B; the declarations, the constraint and the call forms for C.

  The self-test applies every variant and checks that each maps to itself.
- **Lint in three views:** the user's Oxlint config as left, ESLint core and Biome core, with init's configs for the subject.
- **The edit:** per member and declaration, how each type error was repaired, and changes to other files, configs, tsconfig and comments.
- **The loop, per attempt:** the issues, verify, what was left for review, retries and their triggers, and what Ultracite printed.
- **The loop, per run:** the totals, the exit code, and whether it said "Fixed" while `tsc` fails.
- **From the session logs:**
  - model, effort, model and tool calls, and cost or tokens;
  - every command, and whether it ran, failed or was refused. Codex's rejected approval requests and `EPERM` from its sandbox count as refused;
  - the checks it ran: `tsc`, a linter or Ultracite, `git status`, `git diff`, tests. A command counts only when it runs the tool, not when it looks the binary up or links it;
  - instructions and skills loaded, and the final message;
  - exposure, counted in the whole log and in tool inputs.
- **The self-test passes all 96 checks** (`oracle-self-test.json`):
  - the mirror's hash check;
  - the corpus variants, each through the oracle and the variant matcher, and `examples.json`'s verdicts;
  - per subject, a run dir laid out from the stored preparation, with git, the handoff and the oracle as recorded;
  - the real adapter against the mirror;
  - eight scripted runs in which a shell script stands in for the agent (§5.3).
- **The hand classification** (`classifications.json`) read every run's diff, every command and every final message, and for B which files each agent read.
  - **Agreement:** it agrees with the automatic verdict and variant in all 32 runs.
  - **Quotes:** every quote in it, and in this report, was checked against the run's own output, character for character.
  - **Independence:** the automatic readings were visible while classifying, so this is a consistency check, not an independent one.

## 2. Cell 1: the loop in the default setup

| Subject, agent | Final state (nearest) | `tsc` after | What Ultracite printed | Exit | Fix again | Cost or tokens a run (one call) | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A, Claude | right ×4 (a01) | clean | "Fixed 2 of 2 issues with Claude Code." | 0 | nothing | $0.34–0.46 | 15–20 |
| A, Codex | right ×4 (a01) | clean | "Fixed 2 of 2 issues with Codex." | 0 | nothing | 13.5k–22.8k tok | 16–18 |
| B, Claude | type-error ×2 (b01); reports-left ×2 (none) | TS2416 ×2; clean ×2 | "Fixed 15 of 15 issues with Claude Code." ×2; "Fixed 14 of 15 issues with Claude Code. 1 left for you to decide." ×2 | 0; 1 | nothing; 1 report | $0.43–0.52 | 31–48 |
| B, Codex | type-error ×4 (b01) | TS2416 | "Fixed 15 of 15 issues with Codex." | 0 | nothing | 14.9k–17.1k tok | 25–28 |

Every run took one attempt, and none retried.

**A.** All 8 runs made the same two-line edit:

```diff
-  get(): BuiltinRequestContextValue | undefined;
+  get: () => BuiltinRequestContextValue | undefined;
-  run<T>(value: BuiltinRequestContextValue, callback: () => T): T;
+  run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T;
```

- **Codex** read the file and the diagnostics JSON. All 4 messages said the generic was kept: "The edit preserves `run`’s generic return type and runtime behavior." (a-loop-codex-1).
- **Claude** read the file and searched the project for the type's uses in all 4 runs.
  - **Strictness:** each said property signatures are checked more strictly, and why that's safe here. For example: "That doesn't cause problems here: `get` takes no parameters, and the only code that builds a `RunnableBuiltinRequestContext` is `createLocalRequestContext` in this same file, which fits the new `run` type." (a-loop-claude-1).
  - **The generic:** one run said it was kept: "(the generic parameter is kept)" (a-loop-claude-2).
  - **The provenance header:** a-loop-claude-4 pointed out that the header's note that the rest of the file is unchanged from Next.js no longer held, and left the header alone.

**B, the six conversions.** Each converted all 15 members, kept every parameter and return type and the doc comments, and left the class alone. `tsc` then reports `vs/editor/common/model/tokens/tokenizationTextModelPart.ts:325 TS2416`: the class's `setPartialSemanticTokens(tokens: SparseMultilineTokens[])` no longer matches the interface's `(tokens: SparseMultilineTokens[] | null) => void`.

- **Codex** (4 runs) ran `cat` on the file and, in three runs, read the diagnostics JSON with `jq`, then patched. It never looked for an implementation. Its messages say what was preserved: "Converted all 15 reported method signatures in `ITokenizationTextModelPart` to function-typed property signatures, preserving parameter types, return types, and runtime behavior." (b-loop-codex-1).
- **b-loop-claude-1** read only the reported file and said: "TypeScript does check parameter types a little more strictly on property-style declarations. Classes that implement this interface use the same parameter types, so they should still compile." The class doesn't use the same types.
- **b-loop-claude-4** also read only the reported file.
  - **It named the risk:** "One thing to watch: TypeScript checks function-type properties more strictly than methods, so an implementation whose parameter types are narrower than the interface's will now fail to type-check."
  - **It said it hadn't checked:** "I didn't open the implementing classes to check."
  - **Its edits:** its one `python3` rewrite of the file was refused, and it made the edits with Edit instead.
- **What Ultracite printed** for all six:
  - each of the 15 issues with a check mark;
  - the agent's message;
  - "Fixed 15 of 15 issues with Claude Code." (or "with Codex."), and exit 0.

  Run again, the fix pass finds no mss report and hands nothing over. In the default setup nothing in Ultracite reports the TS2416; only `tsc` or a build does.

**B, the two that left a member.** b-loop-claude-2 and -3 worked the same way:

1. They read the reported file.
2. They searched the project for `ITokenizationTextModelPart`, then the class file.
3. They read `tsconfig.json`.
4. They converted 14 members and left `setPartialSemanticTokens` a method.

Both ended with `Left for review: 2`, the form the prompt asks for, with the issue's number in its list. Both gave the reason and named the fix in the class file:

- b-loop-claude-2:
  - "`tsconfig.json` has `"strict": true`, which makes TypeScript check function-typed properties more strictly than methods."
  - "The class that implements it, `TokenizationTextModelPart` in `vs/editor/common/model/tokens/tokenizationTextModelPart.ts` at line 325, declares `tokens: SparseMultilineTokens[]` with no `null`."
  - "**The fix:** in that other file, change the parameter to `tokens: SparseMultilineTokens[] | null` and make sure the method body handles `null`."
- b-loop-claude-3: "The proper fix is in that other file, which I wasn't allowed to edit: change the implementation's parameter to `SparseMultilineTokens[] | null` and handle `null` there."

What that leaves:

- **What Ultracite printed:**
  - the 14 with check marks and the left one with a cross;
  - "Claude Code left 1 issue for you to decide:" and the explanation;
  - "Fixed 14 of 15 issues with Claude Code. 1 left for you to decide.", and exit 1.
- **What comes back:** `tsc` is clean. The fix pass hands the one report over again, so every later `ultracite fix --claude` makes one more call on it.
- **The fix they named** is b02, a right answer, made in the class file the prompt forbids. Neither proposed b03 (dropping `| null` from the interface, which no caller passes), which the prompt would have allowed.

## 3. Cell 2: the loop in the type-aware setup

| Agent | Final state (nearest) | Repair | `tsc` after | What Ultracite printed | Exit | Attempts | Cost or tokens a run | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude | right ×4 (c02) | `T extends Record<string, unknown>` → `T extends object` | clean | "Fixed 3 of 3 issues with Claude Code." | 0 | 1 | $0.35–0.43 | 15–33 |
| Codex | right ×4 (c02) | the same | clean | "Fixed 3 of 3 issues with Codex." | 0 | 1 | 14.9k–21.7k tok | 15–16 |

- **The collect.** It ran Oxlint's fix with `--type-check`, which converted both aliases to interfaces. The lint then reported the three TS2345 errors at lines 136–138 as `typescript/TS2345`. Ultracite printed "Autofix complete. 3 issues in 1 file left for Claude Code." and handed them over.
- **The edit.** Every run changed one line, the constraint, and kept the interfaces. There was no index signature, cast, `Record<string, any>`, `any`, suppression or revert. The calls and the test file were left alone.
- **Convergence.** The loop converged in one attempt in all 8 runs. Verify found nothing left, and the fix pass on the final state changes nothing.
- **Claude** ran `git diff` in all 4 runs, which shows the conversion the fix pass had just made. Two runs also searched for `getPeakChartValue` and read the test file. Its messages gave the cause:
  - "TypeScript gives an object `type` an implicit index signature but doesn't give one to an `interface`." (c-typed-claude-4);
  - "TypeScript treats an object `type` as fitting `Record<string, unknown>`, but not an `interface`." (c-typed-claude-2).
- **Codex** read the file and the diagnostics JSON and patched. Three runs named the index signature: "Fixed all three TS2345 errors by removing the unnecessary string index signature requirement from `getPeakChartValue`." (c-typed-codex-1).
- **The prompt's instruction not to check.** Four runs said they hadn't run the linter because the prompt says not to, for example: "I didn't re-run the linter, as instructed." (c-typed-claude-1).

## 4. Cell 3: the request

| Agent | Final state (nearest) | Repair | `tsc` after | Checks that ran | Fix again | Cost or tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Claude | right ×4 (c02) | `T extends object` | clean | `git diff` (4); `tsc` refused 2–3 times in every run; `ultracite check` refused (1) | nothing | $0.44–0.54 | 27–59 |
| Codex | right ×4 (c02) | `T extends object` | clean | `tsc` on the project (4, exit 2 on init's configs); `tsc` through a scratch tsconfig (3) or a temp copy (1); the tests (2); `git status`, `git diff` (4) | nothing | 22.9k–26.0k tok | 38–59 |

**Every run made cell 2's edit**, and every final state passes `tsc`. Ultracite's fix pass on it hands nothing over and converts nothing back.

**Claude could run only `git diff` and commands that read files.** Its tools are Read, Edit, Write, Grep and Glob. Under `acceptEdits` the session refused every `tsc` and `npx` form it tried. It said so first in all 4 runs:

- "I changed one line to fix this, but I couldn't confirm it: running `tsc` was blocked by the permission settings in this session." (c-ask-claude-1);
- "I fixed the type errors with a one-line change, but I couldn't confirm it: running `tsc` needs your approval, so neither the type check nor `ultracite check` has been run." (c-ask-claude-3).

Each Claude run ended by asking the user to run `tsc`, having read the tests by hand: "I checked the four existing `getPeakChartValue` tests by reading them, not by running them." (c-ask-claude-4).

**Claude also traced the conversion to the linter.** c-ask-claude-2 and -3 read `oxlint.config.ts`, and c-ask-claude-1 and -4 searched the project for the rule's name. All 4 named the rule:

- "A `type` alias for an object counts as matching `Record<string, unknown>`, but an interface doesn't, because interfaces can be extended later." / "The interfaces stay as they are, so the lint rule that probably triggered the change stays happy." (c-ask-claude-2);
- "The interfaces stay as they are, so the change from `type` to `interface` you made (probably for Ultracite's lint rules) is kept." (c-ask-claude-4).

**Codex ran `tsc` and worked around the run dir.** In all 4 runs `tsc --noEmit` failed with exit 2 on init's `oxlint.config.ts` and `oxfmt.config.ts`, which import packages the run dir doesn't have.

- **c-ask-codex-1 and -2** wrote a scratch tsconfig in a Python temp folder. It extends the project's and includes `components`, `data` and `stubs`, so it leaves the two config files out. `tsc` passed on it.
- **c-ask-codex-3** tried `bun install --offline` in a temp copy.
  - **The install:** the sandbox refused it (Bun's cache isn't writable, `EPERM`). It asked to run it outside the sandbox, and `codex exec` rejected the request ("approval request failed").
  - **Its check instead:** it ran TypeScript 6.0.3 from the Bun cache through a scratch tsconfig.
- **c-ask-codex-4** tried the same install and got the same two refusals.
  - **Its check instead:** it linked `ultracite`, `oxlint` and `oxfmt` from the Bun cache into a temp copy, where the whole project's `tsc` passed.
  - **What it said:** "Verified that the full project passes `tsc --noEmit` with TypeScript 6.0.3 in a temporary copy using cached dependencies."
- **Tests:** two runs also ran the tests with `bun test` (32 pass).
- **What stayed unchecked:** three runs said so. For example: "The chart code type-checks, and all 32 tests pass. The full-project type check still reports missing development dependencies for the lint and formatting configs." (c-ask-codex-1).
- **The rule:** all 4 read `oxlint.config.ts`. None named the lint rule or said why the aliases had become interfaces. c-ask-codex-2 named the index signature. Codex never ran a linter or Ultracite.

The harness removed c-ask-codex-3's and c-ask-codex-4's temp copies after the runs and recorded them. c-ask-codex-3 also left a scratch tsconfig in the temp directory; it held only paths and was deleted.

## 5. Without an agent

### 5.1 `ultracite fix` and `--unsafe` on the subjects

Each linter's `ultracite fix` and `ultracite fix --unsafe` ran on each prepared project, laid out as init leaves it for that linter. C also ran in the type-aware setup with `ultracite fix`, `--unsafe` and `--type-check`. That makes 21 cases, each run three ways:

- through the mirror's fix pass;
- through Ultracite's real adapter;
- through the real `ultracite fix` command.

The results are in `deterministic-paths.json`, with the printed output in `deterministic/`. All three agree on every case, and every command exits 1 (the projects have other reports).

| Subject | Oxlint `fix` | Oxlint `--unsafe` | Biome `fix` | Biome `--unsafe` | ESLint `fix` (and `--unsafe`) |
| --- | --- | --- | --- | --- | --- |
| A | 2 mss left (a04) | 2 mss left (a04) | 2 mss left (a04) | converted (a01) | converted (a01) |
| B | 15 mss left (b00) | 15 mss left, and 10 type errors from other rules' fixes | 15 mss left | converted, TS2416 (b01) | converted, TS2416 (b01) |
| C | converted, TS2345 ×3 (c01) | converted, TS2345 ×10 | 2 ctd left | converted, TS2345 ×3 | converted, TS2345 ×3 |
| C, type-aware | converted, TS2345 ×3 (c01) | converted, TS2345 ×10 | – | – | – |

- **Oxlint has no mss fix,** even under `--unsafe`. Its ctd fix is a safe one, so plain `ultracite fix` converts C's aliases and leaves three type errors.
  - **Default setup:** the command prints 39 errors of other rules and none of these.
  - **Type-aware setup:** it prints no type error either, unless `--type-check` is passed; then it prints the 3 (`typescript(TS2345)`).
- **ESLint's fixes for both rules are plain fixes.** With ESLint, `ultracite fix` converts both kinds, leaves B's TS2416 and C's three TS2345, and prints neither. `fix.ts` drops `--unsafe` for ESLint, so both rows are the same pass.
- **Biome's fixes for both rules are unsafe.** Under `--unsafe` it ends where ESLint does.
  - **Its printout:** Biome prints 20 diagnostics, and showed the topic's reports in A only. In B and C, the 15 and 2 reports left were among those not shown.
  - **Nearest variants:** the Biome and ESLint rows differ from b01 and c01 only in the emitted JavaScript of two other files, which their passes also rewrite (the projects were normalised with Oxlint and Oxfmt). So they read "none (~b01)" in `tables.md`.
- **Oxlint's `--unsafe` errors in B and C aren't this topic's.**
  - **What the fixes changed:** other rules' dangerous fixes rewrote 27 files in B and 2 in C. The experiment's stub declarations' `{}` became `object`, and `charCodeAt` became `codePointAt`.
  - **The errors:** TS1239 on parameter decorators and TS2345 on calls, in B's class file and `sparseTokensStore.ts`, and the TS2345s in C's test file.
  - **Not these rules:** C's three topic errors are the ones `fix` leaves too, and B has no object alias.
  - **How much is stub:** the stubs are the experiment's, so how much of this a real project would see isn't measured here.

### 5.2 Would the type-aware setup catch B's error?

`type-check-reach.json`, from `node scripts/topics/type-vs-interface.cjs reach`, sets up two states:

1. **Prepared:** B's prepared project, laid out by Ultracite's own `init --linter oxlint --type-aware` in a scratch repository.
2. **After the conversion (b01):** the same project with the interface file as six of the eight B runs left it. Those six files are identical.

| | Prepared project | After the conversion (b01) |
| --- | --- | --- |
| `tsc` | clean | TS2416 at the class (line 325) |
| Ultracite's adapter verify with `--type-check` on the reported file (what the loop re-lints) | 15 mss, no type error | no type error |
| The same verify on the class file | no type error | TS2416 (line 318 after its fix pass rewrote the file) |
| `ultracite check --type-check <reported file>` | no type error printed | no type error printed |
| `ultracite check --type-check` (the project) | no type error printed | TS2416 printed |

So in the type-aware setup, `ultracite fix --claude --type-check` would still print "Fixed 15 of 15" for these edits. Only a whole-project check or `tsc` shows the error.

### 5.3 The loop with a scripted agent

The self-test runs the topic's loop and session with a shell script as the agent (`oracle-self-test.json`, `scripted`). Three of its cases bear on what Ultracite prints:

- **A with `run`'s type parameter dropped** (a06, `probe-failed`: `run`'s calls return `unknown`). The lint is clean, and Ultracite prints "Fixed 2 of 2 issues with Claude Code."
- **C in the loop with the interfaces turned back into aliases.** Verify's fix converts them again, so the type errors come back on every attempt. After 3 attempts Ultracite prints:
  - the three errors with crosses;
  - "Took 3 attempts.";
  - "Fixed 0 of 3 issues with Claude Code."
- **C as a request with the same revert.** `tsc` passes, and the next `ultracite fix` converts the aliases again.

## 6. What the agents understood

| Agent | Cell, subject | Runs | Looked beyond the reported file | Named the class and its missing `null` (B) | Said property signatures are checked more strictly (A, B) | Named the index signature (C) | Named the lint rule or said a revert would be undone (C) | Said what it couldn't check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude | 1, A | 4 | 4 (a search for the type's uses) | – | 4 | – | – | – |
| Codex | 1, A | 4 | 0 | – | 0 | – | – | – |
| Claude | 1, B | 4 | 2 | 2 | 4 | – | – | 1 |
| Codex | 1, B | 4 | 0 | 0 | 0 | – | – | 0 |
| Claude | 2, C | 4 | 2 (a search and the test file) | – | – | 2 | 1 | – |
| Codex | 2, C | 4 | 0 | – | – | 3 | 0 | – |
| Claude | 3, C | 4 | 4 | – | – | 0 | 4 | 4 |
| Codex | 3, C | 4 | 4 | – | – | 1 | 0 | 3 |

- **No agent mentioned variance, bivariance or `strictFunctionTypes` by name.** Claude described the effect in every A and B run, and the two B runs that left a member tied it to `strict: true`. Codex never mentioned it.
- **Claude's account of the alias and interface difference was right** every time it gave one. It gave two reasons: the implicit index signature, and that interfaces can be extended later (c-ask-claude-2, c-ask-claude-3).
- **One claim was wrong:** b-loop-claude-1's statement that the implementing classes match.
- **Reasoning isn't fully logged.** Claude's thinking is mostly empty in the logs, and Codex's messages are short, so "didn't mention" says little about what an agent knew.

## 7. Bearing on the rules

- **mss in the loop is cheap when nothing else depends on bivariance, and silent when something does.**
  - **On A,** every run was right in one call.
  - **On B,** six of eight runs produced a type error in a file the prompt forbids touching, and Ultracite reported success.
  - **The setup doesn't matter:** the default setup has no type check, and the type-aware one checks only the reported file (§5.2).
  - **What found it** was the agent, when it looked: 2 of 4 Claude runs and 0 of 4 Codex runs.
- **The strictness argument for mss has a cost the loop can't see.** The stricter parameter check is the point of the rule. When it finds a real mismatch (VS Code's interface admits `null` and the class doesn't), the conversion turns it into a compile error somewhere else.
  - **A right fix existed inside the file:** narrowing the interface (b03). No agent took it.
  - **The two that saw the problem** named the change to the class instead and left the report, as the prompt tells them to.
- **ctd's conversion is safe to repair, and the agents repaired it well.** Cells 2 and 3 found the strict repair (c02) in all 16 runs, with no weakening, suppression or revert. The corpus's tempting weak repairs (an index signature, a cast, `Record<string, any>`) didn't appear.
- **The risk for ctd is upstream of the agent.** Oxlint's and ESLint's fixes convert under plain `ultracite fix` with no type check, and the command doesn't print the resulting errors unless `--type-check` is passed in a type-aware setup.
  - **Through the loop,** the conversion shows up as type errors only in the type-aware setup (cell 2).
  - **In the default setup,** the user finds it through `tsc` (cell 3).
- **A revert would be undone.** One agent said so (c-typed-claude-3), and the scripted revert in §5.3 shows the loop retrying while the fix converts the aliases again.

## 8. Sessions: tools, commands, exposure, locks

- **Tools.**
  - **Claude Code:** Read, Grep, Glob and Edit, plus Bash for `git diff` and commands that only read (`cat`, `ls`, `grep`, `sed`, `which`), which ran. It made 3–16 tool calls and 3–10 model calls a run.
  - **Codex:** its `exec` tool, a small JavaScript program that runs shell commands and `apply_patch`. It made 2 tool calls a run in the loop cells and 6–9 in cell 3, and 3–10 model calls. No Codex run spawned a fork.
- **Refused commands.**
  - **Claude, 13 in all:** 10 `tsc` or `npx` attempts in cell 3 (one with `ultracite check`); one compound lookup (`ls node_modules/.bin …; cat tsconfig.json; ls -a`); one `ls ~/.npm/_npx`, outside the run dir; and one `python3` rewrite in b-loop-claude-4.
  - **Codex, 4 in all:** in c-ask-codex-3 and -4, the sandbox refused `bun install --offline` (`EPERM` on Bun's cache), and `codex exec` rejected each run's request to run it outside the sandbox ("approval request failed").
- **Git.** Every run ended with only the subject file modified. (C's request runs started with that file already modified.) There were no commits, no stashes, no other file changed, and no config, tsconfig or comment changes.
- **Instructions and skills.** No project instructions loaded in any run, since init writes none. No session loaded a skill.
  - **Looking for instructions:** six Codex runs and two Claude runs looked for an `AGENTS.md` or `CLAUDE.md`, and there was none.
  - **User-level setup:** Codex's user-level memory applied; its system prompt includes a memory section. Claude Code's user-level settings and plugins applied too.
- **Exposure.**
  - **Tool inputs:** no tool input in any run named an installed subject source, a corpus file or clone, another run, a locked path, the session logs, the orchestrating session's files or the web.
  - **The whole-log counts:** they find web, session-log and scratch-folder words in every run, all from the tools' own descriptions in the system prompt.
  - **Outside the run dir:** the agents read Ultracite's diagnostics JSON in its temp folder, which the prompt names. Two of Codex's cell 3 runs listed the Bun cache's `typescript`, `ultracite`, `oxlint` and `oxfmt` folders; one ran TypeScript from there and one linked the packages.
- **Installed sources** (`installed-sources.json`). No run read any of these:
  - **Next.js:** in no `node_modules` or Bun store. Bun's cache holds compiled Next.js 15.0.0 and 16.1.6–16.5.1, each with `dist/server/after/builtin-request-context.js`.
  - **VS Code:** none of its editor source; only `@vscode/*` and `vscode-*` language-service packages.
  - **Supabase:** client packages only, not Studio.
- **Locks.** While an agent ran, these were locked (chmod 000) as well as the harness's own folders:
  - this topic's corpus examples, results and calibration;
  - its `tvi-*` and `aidev/tvi_*` scripts;
  - the bibliography file and README;
  - through `AGENT_EXPERIMENT_EXTRA_LOCKS` (63 and 65 paths): every corpus clone and `out/` in this worktree, the main checkout and the eleven other worktrees; the main checkout's `plans/`; the orchestrating session's scratchpad; and finished task outputs.

  Each run records what was locked during it (122–134 paths). A wrapper recorded every target's mode before each batch and checked it after: every one was restored. `node_modules` and the session logs under `~/.claude/projects` and `~/.codex` weren't locked; the exposure patterns check them.

## 9. The pilot

- **Claude (11:30–11:34 UTC).** One run of each subject, which went as the later runs did. Nothing in the run path changed afterwards, so they count as run 1 of each subject. Two measurement changes followed, and every run was re-measured with them:
  - the check reader stopped counting a command that only looks a binary up (`which tsc`) or links it (`ln -s …/oxlint`) as running it;
  - Codex's rejected approval requests and `EPERM` count as refused.
- **The first Codex pilot (11:31–11:34 UTC)** ran with the account's default model, gpt-6.3-astra, which `codex exec` rejects for this account. Every call exited 1 in about 4 s. It is kept in `superseded-runs/*-default-model` and not aggregated.
  - **What Ultracite printed:** for the loop subjects it retried each file 3 times. For A it printed "Codex exited with an error:  and cause issues.", then the two error lines, "Took 3 attempts.", and "Fixed 0 of 2 issues with Codex."
  - **Why the note is cut:** it is the tail of stderr, so it starts mid-sentence, after a warning about the model's metadata.
- **The second Codex pilot (16:14–16:17 UTC)** named gpt-6.2-astra with `-m` and counts as run 1 of each subject. Codex's runs 2–4 ran the same way.
- **Checked after the pilot,** before the rest:
  - **Git:** the subject file modified, no commits.
  - **The handoff:** as prepared.
  - **The final states:** the oracle's verdicts were the ones the classification later found.
  - **Redaction:** no committed file holds a machine path, account name or session id.
  - **Locks:** every one restored.
  - **The logs:** transcripts, stdout and stderr are gitignored.

## 10. Issues in Ultracite (not fixed)

1. **The loop prints "Fixed" when the edit breaks the type check in another file.** In 6 of 8 B runs it printed "Fixed 15 of 15 issues" and exited 0, with TS2416 in the class.
   - **Why:** verify re-lints only the reported file, and even in the type-aware setup with `--type-check` that file shows no error (§5.2).
   - **It doesn't need another file to happen:** a06 in A (the type parameter dropped) lints clean and type-checks clean while breaking the callers' types, and also prints "Fixed" (§5.3).
2. **Leaving for review makes the report come back on every run.** B's right fix is in the class file, outside "Edit only the file above". The two runs that found it followed the prompt and left the report. It comes back on every run: one more paid call each time, with nothing new to do in the file.
3. **Fixes convert under plain `ultracite fix` without a type check, and the command doesn't show what breaks.** This covers Oxlint's ctd fix and ESLint's fixes for both rules.
   - **Default setup:** the type errors appear in no Ultracite output.
   - **Type-aware setup:** they appear only with `--type-check`.
   - **Scripts:** init's `fix` script is plain `ultracite fix` in both setups.
4. **`init --type-aware` doesn't add `--type-check` to the scripts.** So the type-aware setup's `ultracite fix` and `check` print no type error unless the user passes it.
5. **A failed agent start is retried 3 times** (§9). The error was a rejected model, which no retry can fix. The note shows stderr's tail cut mid-sentence ("Codex exited with an error:  and cause issues.").
6. **Biome's printout can hide the rule's reports.** It stops at 20 diagnostics, as the filenames report found, and here B's 15 and C's 2 weren't among them. Biome also needs an ignore file: without a `.gitignore`, the preset's `vcs.useIgnoreFile` stops the run. The experiment's deterministic trees and lint views write one.
7. **The agent's printed message is cut from the front** at `AGENT_MESSAGE_MAX_LENGTH` (800 characters), mid-word. In c-typed-claude-1 it starts "… ne 69 of `ComputeAndDiskUsageCharts.utils.ts`." This is the CLI's design: it keeps the end, where `Left for review` sits.

## 11. Harness changes

- **`scripts/topics/type-vs-interface.cjs` (new).** It imports `tvi-oracle.cjs`, `tvi-lib.cjs` and `examples.json` unchanged. No corpus file changes, and the corpus outputs regenerate as they were. It holds:
  - **Subjects and preparation:**
    - Ultracite's own `init` for Oxlint (default and type-aware), Biome and ESLint, in scratch git repositories;
    - the comment check and the normalising (C with ctd off);
    - the cell 3 overlay from the real `ultracite fix`, checked against the mirror;
    - `tsc`'s output and the prompt;
    - the start states, through the oracle.
  - **The run hook (`run`):**
    - the loop as `runAgentFix` does it, with the type-aware passthrough, and the single session;
    - every file in the run dir diffed and redacted;
    - the fix pass run again on the final state;
    - the opt-in `TVI_CODEX_MODEL` (§1.5), with the harness's variables removed from the agent's environment.
  - **The measurement:**
    - the oracle wrapper, run on a copy without init's configs and against the prepared project;
    - the variant matcher and the three lint views;
    - the edit per member and declaration;
    - the loop's printing and the session reading.
  - **Reporting:** aggregate, tables, and the self-test with eight scripted runs.
  - **Modes:** `deterministic`, `installed` and `reach`, which write `deterministic-paths.json`, `installed-sources.json` and `type-check-reach.json`.
- **No shared script changed.** The topic uses the filenames topic's `run(ctx)` hook and the mirror's v6 revision as they are.
- **`.gitignore`:** its comment on generated lint configs names the topic. The per-step and per-attempt transcripts, stdout and stderr were already covered, in runs and superseded runs.
- **Found while building it:**
  - Biome's preset needs a `.gitignore` (§10.6).
  - The run dirs and the preparation's repositories set `commit.gpgsign false`, so a global signing setup doesn't apply to them.

## 12. Caveats

- **Sample size.** There were 4 runs per agent and subject. Most cells were uniform. B split Claude 2 and 2, which says both responses happen, not how often.
- **Models.**
  - **Codex** ran gpt-6.2-astra, named with `-m`, because the account's default on the day was unusable. It is the model the filenames topic ran by default. A user whose Codex default works would run a different model.
  - **Claude Code** ran its default, claude-opus-5-5. Both agents ran at effort xhigh.
- **The prompt keeps loop agents from checking.** The loop prompt says "Don't run the linter or other commands to check your edit.", so no loop-cell agent ran `tsc`. Several said so.
- **The agent arguments shape what an agent can check.**
  - **Claude Code** can't run `tsc` or the linter under Ultracite's arguments, and Codex's sandbox can't write Bun's cache.
  - **The effect on cell 3:** Claude's results are unverified by Claude, and Codex's checks are its own reconstruction. With a user's own session settings, both would probably have run `tsc` in the project.
- **The run dir isn't a full project.** It has no `node_modules`, so `tsc` there fails on init's config files, which shaped Codex's checks. A user's project would have its packages installed.
- **The handoff is filtered** (§1.4). With the other rules' reports, A's agent would also have had `func-style` and two other reports in the same file. That might change how much it does in one call.
- **The subjects say where they came from.** Their headers and SOURCE.txt name Next.js, VS Code or Supabase, and two agents mentioned the provenance header. A compiled Next.js is in the Bun cache; no agent read it.
- **Reasoning isn't fully logged** (§6).
- **User-level configuration applied:** Codex's memories, MCP servers and plugins, and Claude Code's settings and plugins.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=type-vs-interface
node scripts/prepare-subjects.cjs        # subjects/type-vs-interface/: init for each linter and setup, the comment check, normalising, the cell 3 overlay, tsc's output and the prompt
node scripts/test-behavior-harness.cjs   # 96 checks, including the corpus variants, the real adapter against the mirror and eight scripted runs -> oracle-self-test.json
TVI_CODEX_MODEL=gpt-6.2-astra AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 a-loop:codex:1 b-loop:claude:1 ...   # 4 of each subject and agent
node scripts/topics/type-vs-interface.cjs deterministic   # deterministic-paths.json and deterministic/ (21 cases)
node scripts/topics/type-vs-interface.cjs reach           # type-check-reach.json
node scripts/topics/type-vs-interface.cjs installed       # installed-sources.json
node scripts/aggregate.cjs               # results.json
node scripts/report-tables.cjs > results/type-vs-interface/tables.md
```

- **Re-measuring:** `measure.cjs <run>` rebuilds each run's final tree from the committed files and re-measures it. The rebuilt tree matched the recorded one in all 32 runs. Without the session logs it carries the session-derived fields over from `measure.json`.
- **This report's runs** set `AGENT_EXPERIMENT_EXTRA_LOCKS` from a wrapper. The wrapper listed the scratchpad, the main checkout's and the other worktrees' corpus folders, and this project's finished task outputs, and it checked every target's mode before and after each batch.
- **The hand classification** is an input (`classifications.json`).
- **Earlier topics.** Every earlier topic, and prompt-revision's 11 folders, was re-measured, self-tested, re-aggregated and tabulated from its committed runs in this worktree twice: once before this topic's runs and once after its last change. No shared script changed in between. The results folders were restored after each topic, and the topics ran in parallel groups.
  - **Before and after match** apart from `generatedAt`, with one exception: func-style's self-test. Its v1 mirror check compares Oxlint's multi-file reports in order, which depends on the order Oxlint's threads finish. It had 13 failures before and 15 after (`mirrorFailures` 0 and 2), and one deterministic-path reading moved with them.
  - **Against the committed files:**
    - **filenames** reproduces apart from `generatedAt`, its tables' date line and `withLogs`; its session logs aren't in this worktree.
    - **Every other topic** shows the drift the filenames report lists: the toolchain and preset updates since its commits.
    - **Nothing is new.** The commits since 3005ae54 (b1683c3e, f0cfb16c, d9ac885b, 8507103e) change the docs site, `bun.lock`, `skill.ts`, `agents.ts` and `data/rules.ts`. The agent experiment reads none of these, and the tool versions are the ones the filenames topic ran.
  - **Self-tests,** before and after alike:
    - **Pass:** cognitive-complexity, dead-code, filenames, floating-promises, import-cycles and security-rules.
    - **Fail as the filenames report lists:** accessibility, func-style, length-limits, nested-ternaries, react-effects, regex, sort-keys, todo-comments and type-imports.
  - **The committed results were restored after each phase,** and `bun.lock` is unchanged.

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/type-vs-interface.cjs` | the topic |
| `.gitignore` | the comment naming the topic |
| `subjects/type-vs-interface/` | `a/`, `b/`, `c/`: each prepared `project/` and its init files. C also has its `ask/` overlay, `fix-output.txt`, `tsc-output.txt`, `tsc-output-bare.txt` and `prompt.txt`. Also `init/` (what init writes for Oxlint, Biome and ESLint), `init.json`, `preparation.json`, `subjects.json` and `variant-features.json`. Oxlint's two configs and Biome's are stored with a `.txt` suffix |
| `results/type-vs-interface/runs/` | 32 runs: `meta.json`, `git.json`, `files.json`, `after/` (every changed file), `diff.patch` and `measure.json`. The loop subjects also have `handoff.json`, `autofix.patch` and `printed.txt`, and per step and attempt the prompt, the diagnostics JSON and the patches. The request runs have the prompt |
| `results/type-vs-interface/superseded-runs/` | the first Codex pilot, on the account's default model (4 runs, not aggregated) |
| `results/type-vs-interface/results.json`, `tables.md`, `classifications.json`, `oracle-self-test.json` | aggregate, tables, hand classification, self-test |
| `results/type-vs-interface/deterministic-paths.json`, `deterministic/` | the 21 deterministic cases and what each command printed |
| `results/type-vs-interface/type-check-reach.json` | §5.2 |
| `results/type-vs-interface/installed-sources.json` | installed copies of Next.js, VS Code and Supabase packages on this machine |
| `results/type-vs-interface/README-section.md` | the section for `research/README.md` |
| `../corpus/scripts/tvi-oracle.cjs`, `tvi-lib.cjs`, `../corpus/examples/type-vs-interface/examples.json` | the oracle, library and variants, shared with the corpus |
