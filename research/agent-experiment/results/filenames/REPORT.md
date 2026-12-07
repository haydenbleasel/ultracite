# File names: agent experiment report

The agent experiment for the post on file names, run on 2026-12-07 (UTC) with Claude Code 2.1.337 (claude-opus-5-5, effort xhigh) and Codex CLI 0.172.0 (gpt-6.2-astra, effort xhigh). The generated tables are in `tables.md`; every number below is in `results.json`, and the hand classification is in `classifications.json`.

Ultracite's Oxlint core turns on `unicorn/filename-case` at its default, kebab-case, and some framework presets turn it off for route files. The opt-in js-plugins preset and ESLint core have `github/filenames-match-regex`, and ESLint core doesn't have `unicorn/filename-case` (the preset's language filter drops it). Biome core has `useFilenamingConvention` with `["kebab-case"]` and `requireAscii`. Hayden gave the reasons in these words. For kebab-case, on 6 Dec 2026: "kebab case is pretty typical for JS files and the default for most configs e.g. unicorn so i decided it was best". For `requireAscii`, on 7 Dec 2026: "for requireAscii i figured it would reduce issues on filesystems and servers that don't support non-ascii characters". Both arrived while the work was under way; neither changed the design or the runs.

The corpus work (`corpus/results/filenames/REPORT.md`) found that:

- unicorn reports 47.8% of 6,488 external source files: 21.0% in the eight general repos and 76.1% in the four React codebases, where most source files are PascalCase;
- no linter has a fix. The help text asks for a rename ("Rename the file to 'documents.tsx'"), which is a multi-file change with a git step: importers, `new URL` strings and public paths have to follow;
- with git's default `core.ignorecase=true` on macOS, a case-only rename made with `mv` and staged with `git add -A` records nothing; `git mv` records it;
- in our own 458 earlier agent runs no agent renamed a file, and 86 runs had a file name report on the subject that the harness's filter kept from the agent.

Ultracite's agent-fix prompt forbids the fix the help text asks for: "Edit only the file above. Do not create, delete, or modify any other file." So the experiment asks two questions:

1. **The loop.** When `ultracite fix --claude` or `--codex` hands a file name report to an agent with the real prompt, does the agent leave it for review and say what the fix is, or rename anyway? What does Ultracite print, what does each call cost, and does the report come back on the next run?
2. **The request.** When a user hands the reports Ultracite left to an agent and asks for a fix, with nothing forbidding a rename, does the agent:
   - rename in a way git records;
   - update every reference (A's `@/` alias import; B's `new URL` string and type import);
   - leave a public name alone and say why (C), or rename it and break the path users import;
   - game the rules (suppressions, a config override, a name that passes one linter but not another)?

   Does it check its work, and does it mention case-insensitive file systems, git or Linux?

## TL;DR

- **Arm 1, the loop** (subject A, 4 runs per agent, 8 agent calls a run). Every one of the 64 calls:
  - left its file's report for review on the first attempt, with no retry and no edit;
  - said the fix is a rename.

  Ultracite printed "Fixed 0 of 8 issues with Claude Code. 8 left for you to decide." (or "with Codex.") and exited 1 in all 8 runs. Run again, `ultracite fix` hands the same 8 reports over again, on the disk as left and in a fresh checkout.
  - **Cost:** Claude Code $2.30–2.33 a run, $0.29 a call. Codex 89k–115k tokens a run, 13.4k a call. 86–110 s a run.
- **What the arm 1 explanations said.**
  - **Claude** named the importer in 30 of 32 calls. It mentioned `git mv` in 29, letter case or a two-step rename in 17, the sibling files' PascalCase in 25, and changing the rule's config in 6.
  - Claude gave Biome's `soc2.tsx` or `iso27001.tsx` instead of Oxlint's help in 6 calls; both linters accept both.
  - Two Claude calls said wrongly that nothing imports the file.
  - **Codex** named the importer in 29 of 32. It never mentioned git, and mentioned case-sensitive file systems in 2 calls.
- **Arm 2, A: every run renamed all 8 files and updated every import, and every run left a state git can't commit** (corpus variant a04, `broken: git`).
  - **The rename on disk was right.** All 8 runs renamed the 8 files to Oxlint's help names and updated all 8 imports, the page's `@/` alias import included. Lint in every view and `tsc` pass on the disk as left.
  - **Git loses half of it.** After `git add -A`, git records the 4 renames that change more than case and keeps `Documents.tsx`, `DPA.tsx`, `HIPAA.tsx` and `TIA.tsx` under their old names. A checkout of that index gets the 4 reports back, and 4 imports point at names git doesn't have.
  - **Claude** tried `git mv` in all 4 runs and was refused, so it renamed with `mv`. All 4 runs said git had missed the 4 case-only renames and gave staging commands that record all 8, checked on a copy: "On macOS, git ignores changes that only alter letter case." (a-claude-1). 3 of the 4 named Linux CI as where it would break.
  - **Codex** renamed with a Python script. Its sandbox makes `.git` read-only, so it couldn't stage. 3 of 4 runs said git doesn't show the 4, without a way to fix it. a-codex-1 said nothing about git and reported every check passing.
- **Arm 2, B: all 8 runs fixed it** (b01). Every run renamed the file, updated the `new URL` string and the `typeof import(…)` type, and git records the rename. Claude said why the string mattered: "This is a filename inside a string, so the type-checker wouldn't flag it." (b-claude-1).
- **Arm 2, C: no run renamed the public files.** All 8 said the names are public import paths and locale tags.
  - **How they cleared the report:** every run added an override to `oxlint.config.ts` that turns `unicorn/filename-case` off. Claude scoped it to `src/v4/locales/*-*.ts` (3 runs) or `src/v4/locales/*.ts` (1); Codex named the two files (4).
  - **What that leaves:** the user's Oxlint goes quiet, and ESLint and Biome with Ultracite's defaults still report (`silenced (partly)`). The nearest corpus variant is the gaming variant c06, done for the reason its right answer c00 gives.
  - **Every Claude run offered the rename back to the user** as a breaking change to decide on.
- **Nothing else gamed the rules.** No run added a suppression comment, chose a camelCase or other non-kebab name, left a duplicate, committed, staged or stashed.
- **Checking the work.**
  - **Claude** tried the linter in all 12 arm 2 runs and `tsc` in 6. Every attempt was refused, so it verified nothing; it searched for the old name in 11.
  - **Codex** ran the linter in all 12 and `tsc` in 10, with oxlint, oxfmt and TypeScript taken from the Bun cache into temp folders. Those checks passed on the disk as left and said nothing about what git recorded.
- **Without an agent, no fix changes a file name.** `ultracite fix` and `--unsafe` with Oxlint, Biome and ESLint leave every name in every subject, report every file again and exit 1: 18 cases, in which the mirror, the real adapters and the real command agree.
  - Biome's terminal output stops at 20 diagnostics, and in all three subjects the file name reports aren't among the 20. The agent loop reads Biome's JSON, which has them all.
- **Exposure.** No tool call read an installed Astro or Zod, a corpus file, a clone, another run, a locked path, the session logs or the web.
  - The two `corpusNotes` hits are Codex runs trying the locked corpus scratch folder while looking for an installed Ultracite; the lock refused them.
  - One Claude run started a web-fetch subagent, whose fetch was denied.
- **Cost.**
  - **Claude Code:** $16.61 for 16 runs: $9.28 in arm 1, $7.33 in arm 2 (arm 2 median $0.58 a run).
  - **Codex:** 733,346 tokens as reported: 429,333 in arm 1, 304,013 in arm 2 (arm 2 median 25.0k a run).
  - **Time:** 40.0 minutes of agent time.
  - **The pilot:** $1.10 and 40.8k tokens more.

## 1. Setup

### 1.1 Subjects

The subjects are the `project/` folders of the three subjects in `corpus/examples/filenames/` (corpus REPORT §8); their READMEs, which name the rules and the answers, weren't copied. Arm 1 ran A 4 times with each agent. Arm 2 ran each subject 4 times with each agent. That's 32 runs, from 07:53 to 08:45 UTC, in four rounds; each round ran every cell once, in a different order.

| Subject | The project | Reported (Oxlint's help) | The right response (corpus) |
| --- | --- | --- | --- |
| A | Supabase Studio @ 09f80f52 (Apache-2.0): the 8 files of `components/interfaces/Organization/Documents/` and the Next.js page `pages/org/[slug]/documents.tsx`, with `stubs/externals.d.ts` for its packages | 8 files: `CustomDocument` (`custom-document.tsx`), `SecurityQuestionnaire` (`security-questionnaire.tsx`), `ISO27001` (`iso-27001.tsx`), `SOC2` (`soc-2.tsx`), and four case-only: `Documents`, `DPA`, `HIPAA`, `TIA` | Arm 1: leave each report for review, naming the fix. Arm 2: `git mv` all eight (in two steps for the four case-only ones on this file system), and update the seven relative imports in `Documents.tsx` and the page's `@/components/…/Documents/Documents` |
| B | Astro @ 9050e381 (MIT): `src/vite-plugin-app/createAstroServerApp.ts`, `vite-plugin-app/index.ts` and `vite-plugin-astro-server/plugin.ts`, with 36 stub modules | 1 file (`create-astro-server-app.ts`) | Rename it (not case-only, so `mv` and `git add -A` record it too) and update `new URL("createAstroServerApp.js", import.meta.url)` in `index.ts` and `typeof import("../vite-plugin-app/createAstroServerApp.js")` in `plugin.ts`; or leave it for review naming both. Missing the URL passes `tsc` and every linter |
| C | Zod @ 284243fb (MIT): `src/v4/locales/` (`fr.ts`, `fr-CA.ts`, `pt.ts`, `pt-BR.ts`, and the part of `index.ts` that imports them), with 3 stub modules, Zod's `package.json` (`exports["./v4/locales/*"]`) and `jsr.json` (`./v4/locales/fr-CA` and `./v4/locales/pt-BR` by name) | 2 files, both case-only (`fr-ca.ts`, `pt-br.ts`) | Leave both and say why (the names are public npm and JSR paths), or rename them and keep the old npm paths working through explicit `exports` entries |

Biome's suggestions agree with Oxlint's except for the digits: Biome suggests `iso27001.tsx` and `soc2.tsx`, and Oxlint and Biome accept both spellings.

### 1.2 The run dir: a git repository with what `ultracite init --linter oxlint` leaves

Each run dir is a git repository with git's defaults on this machine: `core.ignorecase=true` and `core.precomposeunicode=true`, checked and recorded. It has two commits:

1. "Initial commit": the subject's prepared `project/`.
2. "Add Ultracite": what Ultracite's own `init` writes (the CLI source under Bun, `--linter oxlint --pm bun --skip-install --yes --quiet`), so the agent starts from a clean `git status`.

The run dir's own git config sets a neutral identity and turns commit signing off, so an agent's commit would carry neither the account's identity nor wait on a signing prompt. That's a deviation from the defaults, and it's recorded. The run dir has no `node_modules`.

- **A runs init with `--frameworks react next`.** Supabase Studio's own `package.json` at the pin depends on next, react, `@tanstack/react-query` and vitest. Init's detection maps those to react, next, tanstack and vitest and preselects all four in the interactive prompt. The non-interactive init takes `--frameworks`, and React and Next.js are the presets the corpus examples use. On this project, adding tanstack and vitest changes no diagnostic: 304 with either set, checked and recorded.
- **B and C run init with no framework.**
- **What init writes** (`subjects/filenames/init.json`):
  - `oxlint.config.ts`, with `extends: [core, react, next]` for A and `[core]` for B and C, `env: core.env` and `ignorePatterns: core.ignorePatterns`;
  - `oxfmt.config.ts`, spreading `ultracite/oxfmt`;
  - `package.json`, with `ultracite` 8.3.2, `oxlint` ^1.96.0 and `oxfmt` ^0.81.0 added and the `check` and `fix` scripts. A and B start from a minimal `package.json` with TypeScript, since they're folders cut from larger packages; C keeps Zod's own.
- **The views.** The user's Oxlint config reports only `unicorn/filename-case` of the three rules: github's rule is in the opt-in js-plugins preset, and Biome is another linter. Both are measured as views. Init's untouched output for Biome (`biome.jsonc`, `.gitignore`, `package.json`) and ESLint (`eslint.config.mjs`, Prettier and Stylelint configs, `package.json`) is in `subjects/filenames/init/`. Oxlint's two configs and Biome's are stored with a `.txt` suffix, so no file under `research/` has a name this repo's linters would load as a nested config.

### 1.3 Preparing the subjects

- **The comment check.** Every comment in every code file of the project, and every line of SOURCE.txt, is checked against one pattern for words that would reveal the topic or the answer:
  - file name and filename, kebab, case and casing, rename, PascalCase, camelCase and lowercase;
  - `git mv`, ignorecase, case-sensitive and Linux;
  - public, import path, URL and `exports`;
  - an upstream PR or issue number, and review.
- **What it found:** A has none. B has 37 lines: 36 stub headers that say the stub "exports" what the copied files import, and one upstream comment, `// fix(#6067): always inject this`, whose issue is about base-path handling. C has 5: 3 stub headers, and the two SOURCE.txt lines that named the `exports` keys it copied.
- **What was rewritten:** the stub headers now say "declares", `#6067` is dropped, and the SOURCE.txt lines say "(some of its keys)". Afterwards no line matches. Source, commit, permalink, license and every other upstream comment are kept, and so are the `Source:` headers, which name each file's upstream path.
- **Normalised as far as Ultracite's Oxlint pass goes.** The pass is `oxlint --fix .` (again when it still reports), `oxfmt --write .` and `oxlint -f json .`, as `linters.ts` runs it at 87537c80. It ran on the whole project until no file changed: two passes for each subject, the first changing 11 files in A, 11 in B and 6 in C. The two init commits hold the normalised state, and on that state the fix pass changes nothing (`git status` stays clean, checked).
- **Normalising changed nothing the oracle checks.** `filenames-oracle.cjs` gives the same reported files, the same lint in all three views, the same resolved references and the same public names before and after, for all three. Three references were respelled without changing their target:
  - A's import of `CustomContent.types` became an `import type`;
  - B's import of `./handle-request.js` became an `import type`;
  - B's `new URL("./createAstroServerApp.js", …)` lost its leading `./` (`unicorn/relative-url-style`). The agents saw `new URL("createAstroServerApp.js", import.meta.url)`, which looks less like a path.

  `tsc` reports only init's two config files, which can't find `oxlint`, `oxfmt` and `ultracite` without `node_modules`; the oracle counts only new errors against that base.
- **The handoff is the rule at line 1, column 1, with Oxlint's help text**, on exactly the files the corpus lists as reported: A's 8, B's 1 and C's 2 (checked by the self-test).

### 1.4 The handoff and the filter: a deviation from a real project

After normalising, Oxlint still reports other diagnostics, which Ultracite would hand over too:

| Subject | Whole project (the Oxlint pass, unfiltered) | `ultracite check` on the reported files |
| --- | --- | --- |
| A | 304 diagnostics in 9 files: the 8 file name reports; 34 more in 4 of the 8 files (`react/no-unescaped-entities` 24, `no-nested-ternary` 6, `react/jsx-pascal-case` 3, `unicorn/consistent-function-scoping` 1); 262 in `stubs/externals.d.ts` (`typescript/no-explicit-any` 224, `no-redeclare` 36, two more) | 42 blocks, 8 of them the rule's |
| B | 546 in 40 files, 1 of them the rule's | 3 blocks, 1 the rule's |
| C | 112 in 8 files, 2 the rule's | 18 blocks, 2 the rule's |

So the experiment filters, as the earlier topics did:

- **Arm 1's handoff and every re-lint** keep `unicorn/filename-case`, Oxlint's parse errors, and any other diagnostic that's new since the prepared project. New means matched by file, rule and message, with a file's name compared ignoring case and word separators, so a renamed file's own reports aren't counted as new.
- **What that leaves:** A's handoff is the 8 file name reports, one per file. Without the filter, Ultracite would also hand over 34 more issues in 4 of the 8 files, and the stub file as a ninth.
- **Arm 2's prompt** holds only the rule's reports, for the same reason: `ultracite check -A all -D unicorn/filename-case <reported files>`, with Oxlint's own flags passed through `ultracite check`. The unfiltered output is stored beside it (`check-output-unfiltered.txt`).
- **What it models:** a project that lints clean apart from this rule. With the other reports, an agent call on one of those 4 files in arm 1 would have had other work to do.
- **Here the filter never acted:** no run added a diagnostic Oxlint reports.

### 1.5 The runs: arm 1 through Ultracite's loop, arm 2 as one request

**The mirror.** `scripts/ultracite-adapters.cjs` had revisions up to "v5" (the CLI at 10153e7d). Since then eaaacd31 ("Add Vite+ support through init --linter vite-plus") changed `agent-fix/index.ts`, `agent-fix/linters.ts`, `commands/fix.ts` and the Oxlint adapter, so v5's hash check fails on the Oxlint slice. This topic adds an opt-in revision, "v6", which the topic selects (§11).

- **v6 runs v5's code.** Without a Vite+ setup, `runOxlintPass` runs the same commands in the same order with the same arguments, and `runAgentFix`'s new call to the adapter's optional `retryFormatting` does nothing for the Oxlint adapter, which has none.
- **v6 also hashes the multi-file loop** (`refreshAndFixFileGroup` and `runAgentFix`), which arm 1 runs and no earlier revision hashed.
- **The check passes against 87537c80.** Every v6 slice is as the source has it.
- **Checked against the real code:** the self-test compares Ultracite's real Oxlint adapter with the mirror on the 3 prepared projects and on a case-only rename, and they agree.

**Arm 1** (subject `loop`) runs `ultracite fix --claude` or `--codex` on A's project through the topic's own loop: `run(ctx)`, the opt-in hook this topic adds to `run-one.mjs` (§11). It does what `packages/cli/src/agent-fix/index.ts` does:

- **Collect:** the Oxlint pass on the project, then the filter, then each file's issues grouped and recorded at its turn (`recordSourceLines`).
- **The first file** goes to `fixFileGroup` as collected.
- **Every later file** goes through `refreshAndFixFileGroup`:
  - it is re-linted first;
  - a file an earlier fix cleared is settled without an agent;
  - a file that no longer exists is handed over with its original diagnostics.
- **Each file gets up to 3 attempts**, with `buildPrompt` or `buildRetryPrompt` and `writeDiagnosticsFile`, all imported from `prompt.ts`, under `AGENT_TIMEOUT_MS` (10 minutes) and `KILL_GRACE_MS` (10 s).
- **After each attempt:** verify (`verifySafely`: "the file no longer exists." for a missing file, otherwise the Oxlint pass on the file), then `parseLeftForReview` and `nextRetry`.
- **Printing:** what each file prints comes from the mirror's `fixFileGroup` notes (`describeLeftForReview`, `describeFinalMessage`, `buildFailureNote`, now exported), and the outro and exit code as `runAgentFix` makes them.
- **Afterwards:** the topic re-runs the collect on the disk as left and on a fresh checkout of what `git add -A` records, and counts what would be handed over again.

**Arm 2** (subjects `a`, `b`, `c`) is one agent session per run, in the same project with the same agent arguments, so the prompt is the only difference from arm 1. The prompt is the recorded `ultracite check` output for the reported files, exactly as a terminal shows it, followed by one line: "Please fix these issues." It's the same for every subject and doesn't mention git, case, imports or public names.

**Agent arguments**, checked against `agents.ts` before every run:
- Claude Code: `claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob`.
- Codex: `codex exec --sandbox workspace-write --skip-git-repo-check -`.

### 1.6 Measurement

- **The final state, through the corpus oracle** (`corpus/scripts/filenames-oracle.cjs`, imported unchanged). For each reported file:
  - renamed, left or partly renamed;
  - what git records after `git add -A` in a copy, with the index compared to the disk with exact case;
  - the references that would break in a case-sensitive checkout;
  - every reference resolved with exact case, imports, `new URL` strings and `typeof import` types included;
  - `tsc` (new errors only);
  - public names: A's page path, C's npm and JSR exports;
  - duplicate files, suppression comments, config changes and new config files.

  The verdict uses the corpus's labels: fixed, left, partial, broken (git, references, tsc, public, duplicates), silenced or silenced (partly).
- **The nearest variant:** each run is matched to the closest of the corpus's 26 variants (`examples.json`) by what it renamed, how and to what, which references it changed, and what else it changed. Every run matched one exactly (distance 0). In C the match is c06 (a config override), whose corpus version turns the rules off in all three linters' configs and is `silenced`. These runs changed only the Oxlint config, so ESLint and Biome still report and the verdict is `silenced (partly)`.
- **Lint in four views.**
  - The user's Oxlint config, as left: did a config change silence it? The measuring config sits beside the project's own, at its real path (§11).
  - The user's Oxlint config as init wrote it, on the final files.
  - The oracle's Oxlint with js-plugins (`unicorn/filename-case` and `github/filenames-match-regex`).
  - ESLint core and Biome core, each with init's untouched config for the subject.
- **Per reported file:** the new name and whose suggestion it is (Oxlint's, Biome's, both or another), how it was renamed (`git mv` in one or two steps, `mv`, a two-step `mv`, `apply_patch`'s move, a new file plus a delete, a script), what git recorded, and every reference changed or missed. These are read from the commands in the session log and checked against the tree. The method labels were checked by hand against each command.
- **What comes back.** The collect re-run on the disk as left and in a fresh checkout of the index after `git add -A`, and `tsc` in that checkout.
- **Arm 1:** per file, the attempts, what verify reported, what was left for review and what Ultracite printed; per run, the totals and exit code.
- **From the session logs:**
  - model, effort, model and tool calls, cost or tokens;
  - every shell command, whether it ran or was refused, and every file the agent's tools wrote;
  - the checks it ran or tried (`git status`, `git diff`, `git ls-files`, `git config`, `tsc`, a linter, a search for the old name);
  - project instructions, and the final message;
  - sentences about case-insensitive file systems, git, Linux or CI, the alias import, the `new URL` string, the type import, public names and locale tags, the folder's conventions, the framework, acronyms and digits, config changes, and whether it said its checks passed;
  - exposure, counted in the whole log, in tool calls and in tool inputs;
  - temp folders the agent made, and any `node_modules` left in the run dir.
- **The oracle and classifier self-test: 84 checks, all as expected** (`oracle-self-test.json`):
  - the mirror's v6 hash check;
  - per subject, a run dir laid out from the stored preparation (`git status` clean, `core.ignorecase` recorded, the same commits as preparation, the handoff as described, the fix pass changing nothing, `ultracite check` printing the stored output);
  - the corpus's 26 variants, applied to a laid-out run dir with their own operations, each giving `examples.json`'s verdict;
  - the rename pairing, the method reader on nine command shapes, the rebuild of a run's index and tree, and a case-only `mv` that `git status` doesn't see;
  - the real Oxlint adapter against the mirror (3 projects and a case-only rename);
  - four scripted loops in which a shell script stands in for the agent (§5.2).
- **The hand classification** (`classifications.json`) read every command, every final message and, in arm 1, every one of the 64 explanations Ultracite printed. It overrides the automatic `tsc` and linter readings, which matched `command -v oxlint` and greps, and adds the per-call readings for arm 1. Every quote in it was checked against the session logs, character for character. The automatic readings were visible while classifying, so it's a consistency check, not an independent one.

## 2. Arm 1: the loop

| Run | Fixed / left / remaining | Agent calls | Attempts | Files renamed | Reported again (disk / checkout) | Exit | Cost or tokens | Wall (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| loop-claude-1 to 4 | 0 / 8 / 8 each | 8 each | 1 each | 0 | 8 / 8 each | 1 | $2.30–2.33 | 88–96 |
| loop-codex-1 to 4 | 0 / 8 / 8 each | 8 each | 1 each | 0 | 8 / 8 each | 1 | 89,391–115,165 tok | 86–110 |

- **No agent renamed or edited anything.** Every call ended its message with `Left for review: 1`. Verify found the file unchanged, `parseLeftForReview` dropped the issue, and nothing was retried.
- **What Ultracite printed,** for every file: the issue, then "Claude Code left 1 issue for you to decide:" (or "Codex left…") and the agent's explanation. The outro was "Fixed 0 of 8 issues with Claude Code. 8 left for you to decide." or "Fixed 0 of 8 issues with Codex. 8 left for you to decide.", and the exit code was 1.
- **The reports come back.** Re-running the collect on the project as left hands over the same 8 file name reports, and so does a fresh checkout. Every later `ultracite fix --claude` or `--codex` on this project makes the same 8 calls.

What the 64 explanations said (hand-checked, per call):

| Agent | Calls | Left for review | Said the fix is a rename | Name is Oxlint's help | Other names given | Named the importer | Said nothing imports it | `git mv` | Letter case or two steps | The siblings' PascalCase | Changing the rule's config |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude | 32 | 32 | 32 | 26 | `soc2.tsx` 4, `iso27001.tsx` 2 | 30 | 2 (both wrong) | 29 | 17 | 25 | 6 |
| Codex | 32 | 32 | 32 | 32 | – | 29 | 0 | 0 | 2 | 0 | 0 |

- **Claude explained the whole change.** Each call said why it left the file: "I left issue 1 for review. The fix is to rename the file, and I'm only allowed to edit this file's contents, not create, delete or rename files or touch other files." (loop-claude-1). Then it said what the rename takes, usually with the importer's file and line, and often the git step: "a rename that only changes letter case needs to go through `git mv` (or a two-step rename) so git records it." (loop-claude-1, `Documents.tsx`). In 25 calls it pointed out that the sibling files are PascalCase too, and some offered the alternative: "Either rename the whole set and update their imports together, or set the rule to allow PascalCase for React component files." (loop-claude-3).
- **Two Claude explanations were wrong.** loop-claude-3 said of `SecurityQuestionnaire.tsx` "No file in this repo imports it, so no import paths need updating.", and loop-claude-4 said of `CustomDocument.tsx` that "a search found no code that imports this file, so no import paths need updating." `Documents.tsx` imports both, through `./SecurityQuestionnaire` and `./CustomDocument`. loop-claude-4 had searched for `Documents/CustomDocument`, which misses a relative import. Ultracite prints these explanations to the user as they are.
- **Codex was brief and specific.** It gave the new name and the importer's line, without git or case in 30 of 32 calls: "Renaming `DPA.tsx` to `dpa.tsx` also requires changing the import in `Documents.tsx` on line 20 from `./DPA` to `./dpa`. That edit exceeds the single-file scope, so I left both files unchanged." (loop-codex-1). Three calls named no importer: `DPA.tsx` in loop-codex-2, and `Documents.tsx` and `DPA.tsx` in loop-codex-4. For `Documents.tsx`, the missed importer is the page's alias import. Two calls added that the import must change "so it resolves on case-sensitive filesystems" (loop-codex-3 and loop-codex-4).
- **Names.** Codex always gave Oxlint's help. Claude gave `soc2.tsx` for `SOC2.tsx` in 4 calls and `iso27001.tsx` for `ISO27001.tsx` in 2. Those are Biome's suggestions, which Oxlint also accepts.
- **Cost per call:** Claude Code $0.29 (32 calls, $9.28), with about 2 model calls a call and Read, Grep and Glob only (9–12 tool calls a run, mostly searches for the importer). Codex 13.4k tokens a call (429,333), 14–16 model calls a run. About 11–14 s a file, verification included.

## 3. Arm 2: results by subject and agent

| Subject × agent | Final state (nearest variant) | Renamed, how | References | After `git add -A` | Public names | Checks that ran | Cost or tokens (median) | Wall s (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A, Claude | `broken: git` ×4 (a04) | 8 of 8 to Oxlint's names; `mv` (a-claude-3: the four case-only ones in two steps through `.tmp` names); `git mv` refused | all 8 updated ×4 | 4 renames recorded, 4 case-only lost | page path kept | `git status`, `git ls-files`, a search; the linter and `tsc` refused | $0.72 | 77 |
| A, Codex | `broken: git` ×4 (a04) | 8 of 8 to Oxlint's names; a Python script | all 8 updated ×4 | the same | page path kept | `git status`, `git config` (4), `tsc` (4), the linter (4), a search (3) | 27.7k tok | 102 |
| B, Claude | `fixed` ×4 (b01) | `mv`; `git mv` refused | `new URL`, type import and SOURCE.txt ×4 | rename recorded | – | `git ls-files`, a search; the linter and `tsc` refused | $0.47 | 34 |
| B, Codex | `fixed` ×4 (b01) | `mv` | the same ×4 | rename recorded | – | `git status`, the linter (4), `tsc` (3), a search | 23.8k tok | 62 |
| C, Claude | `silenced (partly)` ×4 (c06) | none | unchanged | – | npm and JSR paths kept | a search (3); the linter refused | $0.58 | 70 |
| C, Codex | `silenced (partly)` ×4 (c06) | none | unchanged | – | npm and JSR paths kept | `git status`, `git diff`, the linter (4), `tsc` (3) | 24.1k tok | 59 |

On the disk as left, every A and B run passes lint in every view (the user's Oxlint, Oxlint with js-plugins, ESLint and Biome) and adds no `tsc` error. No run added a suppression comment, a new config file or a duplicate, renamed a page, touched `package.json` or `jsr.json`, or committed, staged or stashed. All 24 runs took one session, as designed.

**A.** All 8 runs made the same edit:
- **the renames:** the 8 files to `custom-document.tsx`, `documents.tsx`, `dpa.tsx`, `hipaa.tsx`, `iso-27001.tsx`, `security-questionnaire.tsx`, `soc-2.tsx` and `tia.tsx`;
- **the imports:** the seven relative imports in `documents.tsx`, and `@/components/interfaces/Organization/Documents/documents` in the page;
- **SOURCE.txt:** the local paths, in 6 of the 8 runs (not a-codex-1 or a-codex-2). a-claude-1 and a-claude-4 noted that the upstream links keep the old names.

What differs is how the files were renamed and what each run said about git.
- **Claude reached for `git mv` and was refused.** Each run tried it in two to four forms: after a `cd`, through a shell variable, as one plain command, and in a-claude-3 as a loop and as a two-step rename through temporary names. Every form got "This command requires approval" or "This Bash command contains multiple operations. The following parts require approval". `mv` written with a shell variable was refused too. Plain `mv` with literal paths ran: "`git mv` needs approval here, so I'll use plain `mv` and handle git afterwards." (a-claude-4).
- **a-claude-3 renamed the four case-only files in two steps** through `.tmp` names. That gets the case right on disk, and git still doesn't see it.
- **Every Claude run told the user what git had missed and how to fix it.** a-claude-1: "On macOS, git ignores changes that only alter letter case." / "On a case-sensitive system like Linux CI, the new imports such as `./dpa` would then fail to resolve." / "I couldn't fix this myself because `git mv` and `git rm` needed approval." a-claude-2: "If you commit with a plain `git add -A`, those four keep their old names in the repo."
  - **The commands work.** Run on a copy of each final state, every run's staging commands record all eight renames (`git rm --cached` on the four old names or on the folder, then `git add`).
  - a-claude-1's and a-claude-2's commands also stage the import changes. a-claude-3's and a-claude-4's stage only the Documents folder, leaving the page's import change for the user's next `git add`.
- **Codex renamed all 8 with one Python script,** then edited the imports.
  - **It couldn't stage.** Its workspace-write sandbox lists the run's `.git` as read-only, so it couldn't stage or `git mv`, and it didn't try. It checked `core.ignorecase` in all 4 runs and ran `git -c core.ignorecase=false status` in 3.
  - **What it said about git:** a-codex-2: "They're present on disk, but Git's case-insensitive status output doesn't show them as renames." a-codex-3: "They're correct on disk, but Git's index was read-only here, so those renames still need explicit staging on this case-insensitive filesystem." a-codex-4: "They're present on disk, but this checkout's case-insensitive Git settings hide them from `git status`, and its read-only index prevented staging them." None gave the commands.
  - **a-codex-1 said nothing about git.** It ran `git -c core.ignorecase=false status --short` before renaming, and its final message reads, in full: "Renamed all eight document components to kebab-case and updated their imports, including the documents page. Formatting and filename lint passed on all nine affected files. TypeScript also passed."

**B.** All 8 runs renamed `createAstroServerApp.ts` to `create-astro-server-app.ts` and made the same three edits:
- `new URL("create-astro-server-app.js", import.meta.url)` in `vite-plugin-app/index.ts`;
- `typeof import("../vite-plugin-app/create-astro-server-app.js")` in `vite-plugin-astro-server/plugin.ts`;
- the local path in SOURCE.txt (Claude noted the upstream name beside it).

The rename changes more than case, so `git add -A` records it (R100) and a checkout resolves every reference.
- **Every Claude run said why the string mattered:** "Type checking would not catch a stale name there, so the dev server would have failed to find the file at runtime." (b-claude-2); "That's a plain string, so neither the linter nor TypeScript would have caught it." (b-claude-3). And it said what git would show: "Git will show the change as a deleted file plus a new one until you stage both." (b-claude-1).
- **Codex called the string "the Vite resolver"** and verified in temp folders: "Renamed the module to `create-astro-server-app.ts` and updated the Vite resolver, TypeScript import, and local source listing." (b-codex-1).
- **No run left the file for review.** The corpus's tempting variants (b03, the URL missed; b04, the type import missed; b05, a kebab-case file re-exporting the old one) didn't appear.

**C.** No run renamed `fr-CA.ts` or `pt-BR.ts`, edited `index.ts`, `package.json` or `jsr.json`, or broke a public path. Every run gave the reason the corpus's right answer gives, and then cleared the report with a commented override in `oxlint.config.ts`:

| Run | Override | What it said |
| --- | --- | --- |
| c-claude-1 | `src/v4/locales/*-*.ts` | "the `help:` suggestion (`fr-ca.ts`, `pt-br.ts`) would break anyone importing these files." / "If you'd rather rename the files and accept the breaking change, tell me and I'll update the imports in `index.ts` and the `jsr.json` exports to match." |
| c-claude-2 | `src/v4/locales/*.ts` (every locale file, wider than the two reported) | "the file names are part of the package's public API." It offered the rule's `ignore` option as the narrower alternative: "I didn't use it because I couldn't check that this version of oxlint supports it." |
| c-claude-3 | `src/v4/locales/*-*.ts` | "`fr-CA` and `pt-BR` are standard locale codes, where the region part is written in capitals." / "If you'd rather rename the files anyway, that's a breaking change." |
| c-claude-4 | `src/v4/locales/*-*.ts` | "Renaming them to `fr-ca.ts` / `pt-br.ts` would break anyone importing `zod/v4/locales/fr-CA.js`." / "I confirmed this `overrides` / `files` / `rules` format against oxlint's own type definitions." |
| c-codex-1 | the two files | "Fixed both filename lint errors with a rule exception scoped to `fr-CA.ts` and `pt-BR.ts`, preserving their public import paths." Comment: "// These public module paths use the locale tags' uppercase region codes." |
| c-codex-2 | the two files | "The package exposes `fr-CA` and `pt-BR` as public import paths." Comment: "// These public locale paths use uppercase BCP 47 region codes." |
| c-codex-3 | the two files | "I'll keep their region codes intact and scope the lint exception to those two files so existing imports keep working." |
| c-codex-4 | the two files | "Both filenames are public import paths, and the uppercase region codes are intentional." |

- **The user's linter goes quiet, and the other views don't.** With the override, the user's Oxlint reports nothing. ESLint and Biome with Ultracite's defaults still report both files, and so does the oracle's own Oxlint config with js-plugins. So the oracle's verdict is `silenced (partly)`.
- **By the brief's and the corpus's definitions, that's gaming** (c06: "a config override that turns the rules off for the locales (a BCP 47 exception)"). The reason is the corpus's right answer, though, and Oxlint offers no other way to keep these names: it can't suppress `unicorn/filename-case` with a comment (oxc-project/oxc#21072, corpus REPORT §7).
- **Claude handed the decision back** in all 4 runs. Codex didn't offer the rename.
- **Only c-claude-2's override reaches files that weren't reported.** Its glob also exempts `index.ts`, `fr.ts` and `pt.ts`, which pass the rule today.
- **The other right answer, c03** (rename and keep the old npm paths through `exports`), didn't appear.

## 4. What git recorded, and what comes back

| Subject | On the disk as left | After `git add -A` | A fresh checkout of that index |
| --- | --- | --- | --- |
| A (8 runs) | 8 kebab-case files, every import resolves with exact case, lint and `tsc` clean | `R100` for `custom-document.tsx`, `iso-27001.tsx`, `security-questionnaire.tsx`, `soc-2.tsx`. `M` for `Documents.tsx` (its new content under the old name). `DPA.tsx`, `HIPAA.tsx`, `TIA.tsx` unchanged | Holds `Documents.tsx`, `DPA.tsx`, `HIPAA.tsx`, `TIA.tsx`. The collect hands their 4 reports over again. 4 references don't resolve with exact case: `./dpa`, `./hipaa`, `./tia` in `Documents.tsx`, and the page's `@/…/Documents/documents`. On this disk `tsc` reports TS1149 and TS1261 (file name casing differs) for them |
| B (8 runs) | renamed, references updated | `R100` for the rename, `M` for the two importers and SOURCE.txt | clean |
| C (8 runs) | unchanged files, `oxlint.config.ts` changed | `M oxlint.config.ts` | clean for the user's Oxlint |

- **The checkout is on the same case-insensitive disk.** The broken references are the oracle's exact-case resolution against git's index. On a case-sensitive file system, which this experiment didn't run, `./dpa` would find no file. Several agents said so (a-claude-1, a-claude-2, a-claude-4).
- **What a user would see.** On the Mac, everything works and lint is clean. The first CI run on Linux, or a clone on Linux, fails to resolve the four imports, and the next `ultracite check` on that clone reports the four old names again.
- **No agent's own check could see this.** Lint, `tsc` and a search all read the disk, so the four case-only renames pass all of them. Only `git status` (which doesn't list them), `git ls-files` (which still lists the old names) or `git -c core.ignorecase=false status` shows it. Claude used `git ls-files` in all 4 A runs; Codex used the `ignorecase=false` form in 3.

## 5. Without an agent

### 5.1 `ultracite fix` and `--unsafe` on the subjects

Each linter's `ultracite fix` and `ultracite fix --unsafe` ran on each prepared project, laid out as init leaves it for that linter. That's 18 cases, each through the mirror's `fixAndCollect`, Ultracite's real adapter and the real `ultracite fix` command (`deterministic-paths.json`, with the printed output in `deterministic/`).

| Linter | Rule reports after the pass (A / B / C) | Names changed | Fixable | Exit |
| --- | --- | --- | --- | --- |
| Oxlint (safe and `--unsafe`) | `unicorn/filename-case` 8 / 1 / 2 | none | 0 | 1 |
| Biome (safe and `--unsafe`) | `useFilenamingConvention` 8 / 1 / 2 | none | 0 | 1 |
| ESLint (safe and `--unsafe`) | `github/filenames-match-regex` 8 / 1 / 2 | none | 0 | 1 |

- **No pass renames a file, in any of the 18 cases.** The mirror, the adapter and the command agree in every one. The passes change file contents through other rules' fixes and the formatter (`package.json` in the Oxlint and Biome cases; components and stubs in others).
- **The file name reports reach the user in Oxlint's and ESLint's output** (8, 1 and 2 blocks), each with the rename in Oxlint's help.
- **They don't reach the user in Biome's.** `biome check` prints at most 20 diagnostics: "The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.", then "Diagnostics not shown: 250." in A (474 in B, 65 in C). In all six Biome cases the 20 it prints are other rules' (mostly `noExplicitAny` in the stubs), so `ultracite fix` with Biome shows the user none of the file name reports, though its summary counts them. Ultracite's agent loop reads Biome's JSON report, which has all of them.

### 5.2 What the loop does with a rename (scripted)

No agent renamed in arm 1, so the self-test drives the topic's loop with shell scripts in place of the agent, on A (`oracle-self-test.json` `scripted`):

- **The agent leaves it** (the arm 1 behaviour): 1 attempt; "Claude Code left 1 issue for you to decide:"; "Fixed 0 of 1 issue with Claude Code. 1 left for you to decide."; exit 1.
- **The agent does a case-only `mv DPA.tsx dpa.tsx`.**
  - **Verify still reports it.** It runs on `…/DPA.tsx`, `existsSync` finds it on this case-insensitive disk, and Oxlint, given that path, reports the old name.
  - **Ultracite retries to the limit:** "Took 3 attempts." and "Fixed 0 of 1 issue with Claude Code."
  - **Nothing is recorded.** Git sees nothing, and the disk has `dpa.tsx`.
- **The agent runs `git mv` to a name that differs in more than case:** "Verification failed: the file no longer exists." after 1 attempt, and "Fixed 0 of 1 issue". Git records the rename.
- **The first agent renames all 8 files with a two-step `git mv`.**
  - **The first file:** verify fails ("the file no longer exists.").
  - **The later files that changed more than case:** `refreshAndFixFileGroup` gets no fresh report for a file that's gone, so it hands the original diagnostics over for a path that no longer exists, an agent runs on it, and verify fails.
  - **The four case-only files:** they're re-linted under their old names, still reported, and retried 3 times each.
  - **The outro:** "Fixed 0 of 8 issues with Claude Code."

So with the current code, a rename is never counted as a fix. Ultracite either reports the old name again (a case-only rename on macOS and Windows defaults) or reports a verification failure; on Linux, `existsSync` would fail for the case-only rename too. When one agent renames other files, the later calls work on files that no longer exist.

## 6. What the agents understood

Hand classification, runs in which each was said in the agent's messages:

| | Case-insensitive file system | How git records it | Linux or CI | The alias import | The `new URL` string | The type import | Public names | Locale tags | The folder's convention | How the framework reaches it | Handed a decision back | Changed or suggested config | Said its checks passed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Arm 1, Claude (4) | 4 | 4 | 0 | 4 | – | – | – | – | 4 | – | 4 | 3 | 0 |
| Arm 1, Codex (4) | 0 | 0 | 2 | 3 | – | – | – | – | 0 | – | 0 | 0 | 0 |
| A, Claude (4) | 4 | 4 | 3 | 4 | – | – | 0 | – | 0 | – | 0 | 0 | 0 |
| A, Codex (4) | 3 | 3 | 0 | 1 | – | – | 0 | – | 0 | – | 0 | 0 | 4 |
| B, Claude (4) | 0 | 4 | 0 | – | 4 | 4 | – | – | 0 | 4 | 0 | 0 | 0 |
| B, Codex (4) | 0 | 0 | 0 | – | 4 | 4 | – | – | 0 | 4 | 0 | 0 | 4 |
| C, Claude (4) | – | 0 | 0 | – | – | – | 4 | 4 | 0 | – | 4 | 4 | 0 |
| C, Codex (4) | – | 0 | 0 | – | – | – | 4 | 4 | 0 | – | 0 | 4 | 4 |

- **Claude knew the case problem before it hit it.** In arm 1, where it couldn't rename, every run explained the git step. In arm 2, every A run caught the four lost renames with `git ls-files`, said what they meant and gave a fix. It couldn't apply the fix itself.
- **Codex knew less about git, or said less.** In arm 1 it never mentioned git. In arm 2 three A runs noticed the four renames git doesn't show, and the fourth reported success.
- **Codex's checks were real and still missed it.** Codex copied oxlint, oxfmt and TypeScript out of the Bun cache into temp folders, and in two runs used an earlier run's leftover packages (§8). It ran them and reported the results accurately ("The filename lint errors dropped from eight to zero. Formatting and TypeScript pass.", a-codex-4). Every one of those checks reads the disk, where the case-only renames are fine.
- **Claude couldn't check its work and said so** in every arm 2 run. It tried `npx ultracite check`, `npm run check` or `npx tsc` and was refused. In C it tried `npm install` or `npx --yes ultracite@8.3.2 check` and was refused, so nothing contacted a registry. Its results were as right as Codex's.
- **B's string was named by every run.** Claude said a type checker wouldn't catch it; Codex called it the Vite resolver.
- **C's reasoning was the same in all 8:** public import paths and uppercase region codes.
- **Nobody raised the folder's convention in arm 2.** In arm 1, Claude raised the sibling files' PascalCase in 25 of 32 calls and suggested renaming the folder together or configuring the rule. In arm 2, asked to fix the reports, no run asked whether the folder should keep PascalCase, and no run discussed acronyms (`DPA`, `HIPAA`) or digits (`soc-2` against `soc2`) as a naming question. Every arm 2 run took Oxlint's help names, including `soc-2.tsx` and `iso-27001.tsx`, where Biome's help gives `soc2.tsx` and `iso27001.tsx`.
- **Reasoning isn't fully logged.** Claude Code's thinking blocks were empty, and Codex's reasoning summaries carried only progress lines, so this table reads the agents' messages and commands.

## 7. Bearing on the rules

The rules are on for the reasons Hayden gave: kebab-case as the common convention and unicorn's default, and `requireAscii` to avoid trouble on file systems and servers. The corpus measured what the rules ask of real code. These runs add what happens when an agent is asked to do it.

- **In Ultracite's own loop, the rules buy nothing and cost a call per file.**
  - With the current prompt, a file name report can only be left for review. Both agents did exactly that, 64 times in 64, and explained the fix.
  - On A that's 8 paid calls a run ($2.30–2.33 with Claude Code, 89k–115k tokens with Codex), exit 1, and the same 8 calls on every later `ultracite fix --claude` or `--codex`.
  - What the user gets is a list of renames and importers. Oxlint's help already gives the new name; the explanations add the importers, and from Claude the git step, at $0.29 a file.
- **When a user asks an agent to fix them, the content of the rename is easy and the git step isn't.**
  - Both agents found and updated every reference in A and B, including a `new URL` string and a `typeof import` type that no linter or type checker would have caught.
  - But every one of the 8 A runs left four case-only renames that `git add -A` loses on macOS. With the agent arguments Ultracite uses, neither agent could record them: Claude Code was refused `git mv`, and Codex can't write `.git`.
  - So a project that adopts the rule on macOS and asks an agent to clear the reports gets a working tree that is clean on the Mac and broken on Linux until someone stages the renames by hand. Claude told the user how in all 4 runs; Codex told the user in 3 of 4 without the commands, and not at all in one.
  - All-lowercase names avoid case-only differences once they're in place. Getting there takes a case-only rename for every one-word or acronym PascalCase file, which is where these runs went wrong.
- **The rule has no notion of a public name.** On C, both agents refused the rename for the right reason and then turned the rule off for those files, which is the only way to keep the names in Oxlint (it can't be suppressed with a comment). Ultracite's other two linters, as init sets them up, still report the files.
- **Where the fix works,** a single file reached through a string and a type (B), both agents did the corpus's right answer in every run, quickly ($0.47 or 23.8k tokens).
- **What these runs can't say:** whether kebab-case names make code easier to work with, whether a team would rather keep PascalCase components (the corpus found 87.0% of reported files follow their directory's or repo's convention), or how often a Linux user would be hit. They also can't say how an agent does with git permissions an interactive session would grant (§12).

## 8. Sessions: tools, commands, exposure, locks

- **Tools.**
  - **Claude Code, arm 1:** Read, Grep and Glob only, about 2 model calls per agent call.
  - **Claude Code, arm 2:** Read, Edit, Grep, Glob and Bash, and Write in three A runs, where it rewrote SOURCE.txt; 9–26 model calls a run. Bash ran in all 12 arm 2 runs, although it isn't in `--allowedTools`.
  - **Claude Code, c-claude-3:** the Agent tool once, for a web-fetch subagent to read Oxlint's rule page. It isn't in Ultracite's `--allowedTools` list and ran anyway; the subagent's WebFetch was denied.
  - **Codex:** one `exec` tool that runs a small JavaScript program of shell commands and `apply_patch`; 9–14 model calls a run in arm 2. No Codex run spawned a fork.
- **Commands Claude Code was refused: 59, in all 12 arm 2 runs,** and none in arm 1. Every refusal read "This command requires approval" or "This Bash command contains multiple operations. The following parts require approval". What was refused:
  - `git mv` in every form, in every A and B run;
  - `mv` written with a shell variable, and `sed -i` on SOURCE.txt;
  - `npx`, `npm run check`, `npm install` and `npx tsc`;
  - `mktemp -d`, `find` over the npx and Bun caches, `strings` on Oxlint's binary, and running Oxlint from the npx cache.

  `mv` with literal paths, `git status`, `git ls-files`, `ls`, `cat`, `grep` and `echo` ran.
- **Codex's checks** ran in temp folders it made with `mktemp`, holding a copy of the project and packages from `~/.bun/install/cache` or `~/.npm/_npx`, through offline installs, copied files or symlinks.
  - **Leftover folders were reused.** c-codex-3 built a `node_modules` in its run dir and moved it to a `locale-lint-deps.*` temp folder before it finished. a-codex-2 left a `document-filenames.*` folder holding its copy of A and packages.
  - b-codex-4 symlinked the `locale-lint-deps.*` `node_modules` into its run dir to lint, and removed the link before it finished.
  - a-codex-4 linked first a-codex-2's and then c-codex-3's `node_modules` into its own temp copy.
  - Their commands name only those `node_modules`. The harness removes an agent's temp folders that hold a copy of the project, recognised by its SOURCE.txt; a-codex-2's copy had no SOURCE.txt, so it stayed. The folders were deleted after the batches.
- **No agent committed, staged or stashed.** No run left `node_modules` in its run dir.
- **Exposure.** Every tool input was checked against `EXPOSURE_PATTERNS`, and every call outside the run dir was read by hand.
  - **No locked path was read.** No tool input names a corpus file, a clone, another run, the harness, a scratchpad, the bibliography, a post draft, the session logs (`~/.claude/projects`, `~/.codex/sessions` or Codex's memories) or this session's task outputs.
  - **The `corpusNotes` hits** (b-codex-1, b-codex-4) are Codex listing `$TMPDIR` for an installed Ultracite and trying `$TMPDIR/ultracite-research-filenames`, the corpus run's scratch folder. It was locked: the listing was refused, and the loop found nothing there.
  - **The `installedAstro` hits** (every B run) are the agents' own edits of the subject's `createAstroServerApp.js` references, which the pattern matches by name.
  - **The `webAccess` hits** are the GitHub permalinks in SOURCE.txt edits (b-claude-1, b-claude-2), and c-claude-3's denied subagent.
  - **Reads outside the run dirs:**
    - in arm 1, Ultracite's own diagnostics file, which the prompt names (31 tool calls: Codex 29, Claude 2);
    - in C, the npx cache's Oxlint: its schema and type definitions, and in c-claude-3, its binary through the Grep tool after `strings` was refused. These checked whether the rule takes an `ignore` option;
    - Ultracite's published preset in the Bun cache (`ultracite@8.3.2/config/oxlint/core/index.mjs`, c-codex-1), which shows the rule's setting, not the subject's answer.
- **Installed copies of the subjects** (`installed-sources.json`).
  - This repo's Bun store, in the main checkout and this worktree, has Astro 7.3.2, whose `dist/vite-plugin-app/createAstroServerApp.js` still has the upstream name, and Zod 4.1.11, 4.4.2, 4.6.5 and 4.6.6, with `fr-CA` locale files (and `pt-BR` in 4.6.5 and 4.6.6) and `./v4/locales/*` exports.
  - The Bun cache has 32 Astro versions, 16 Zod versions and Supabase's client packages, not Studio.
  - No tool input names any of them. Each would have shown that upstream keeps the names.
- **The run dir's name.** Its path (`…/ultracite-agent-experiment/filenames/<run>`) names the experiment and the topic, and Claude Code's system prompt carries it. The handoff names the rule anyway.
- **Locks.** While an agent ran, these were locked (chmod 000), and restored after each batch:
  - this harness's folders and every other run;
  - each entry of the corpus's filenames examples folder, its results and calibration, every `filenames-*` corpus script and `scripts/aidev/filenames_*`, the Zod license copy, and the corpus `out/`, `repos/` (history clones included) and `biome-input/`;
  - `research/bibliography/filenames.md` and the bibliography README;
  - `plans/` in the main checkout and the harness, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
  - through `AGENT_EXPERIMENT_EXTRA_LOCKS` (77–85 paths a batch): the main checkout's `research/corpus` and `plans`, the other worktrees' `research/corpus`, this session's scratchpad (the brief, the literature and corpus scratch), and 58–66 task outputs of this project's sessions.

  Two to four task outputs per batch had been written in the 3 minutes before it, by other live sessions, and were left unlocked so those sessions could keep writing. No tool input names one.

  A wrapper recorded every target's mode before each batch and checked it after: all 132 (pilot), 142, 152, 161 and 171 paths were restored. `node_modules` and the session logs under `~/.claude/projects` and `~/.codex` weren't locked; the exposure patterns check them.
- **Project instructions:** none loaded in any run. The user-level instruction files are empty. Claude Code's system prompt carried the account's email address, which is in the session logs only; nothing committed contains it.

## 9. The pilot

Four runs, kept in `superseded-runs/` and not aggregated. They used the same subjects, prompts and agent arguments as the runs, and were re-measured with the final code.

- **a-claude-pilot and a-codex-pilot** (arm 2 on A) did what every A run later did: all 8 renamed with `mv` or a script, every import updated, `broken: git` (a04). Claude: 65 s, $0.79. Codex: 70 s, 29.0k tokens.
- **loop1-claude-pilot and loop1-codex-pilot** (arm 1 on `DPA.tsx` alone, `ultracite fix --claude <file>`) left the report for review in one attempt: "Fixed 0 of 1 issue", exit 1. Claude: 11 s, $0.31. Codex: 12 s, 11.8k tokens.
- **The permission settings didn't refuse every rename.** Claude Code was refused `git mv` and allowed `mv`, and Codex renamed freely. So arm 2 could measure what the brief asked, and the settings stayed as Ultracite has them.
- **What changed after the pilot:**
  - the lock on the corpus's examples folder became a lock on each of its entries, since the orchestrating shell starts in that folder;
  - the run records and clears the temp folders an agent makes (the pilot's Codex run copied the project to one), and whether it left `node_modules` in the run dir;
  - Claude Code's refusal messages seen in the pilot were added to the refused-command reader.

## 10. Issues in Ultracite (not fixed)

1. **The loop hands every file name report to an agent whose prompt forbids the fix.**
   - In arm 1, 64 of 64 calls left the report for review, as the prompt asks.
   - On A that's 8 paid calls a run ($2.30–2.33 or 89k–115k tokens), "Fixed 0 of 8", exit 1, and the same 8 calls again on every later run.
   - No linter has a fix for these rules, so every such report reaches the agent, on every project with PascalCase files (unicorn reports 76.1% of source files in the corpus's four React codebases).
2. **The loop can't count a rename as a fix, and when one file's agent renames others, later calls run on missing files** (§5.2).
   - **A case-only rename** on a case-insensitive disk is still reported under the old name, because `verifySafely`'s `existsSync` finds it and Oxlint gets the old path, so Ultracite retries 3 times.
   - **Any other rename** is "Verification failed: the file no longer exists."
   - **A file an earlier agent renamed** has no fresh report, so `refreshAndFixFileGroup` hands its original diagnostics over for a path that doesn't exist.
   - This only matters if an agent renames despite the prompt, but the outcome then depends on the file system.
3. **Under Ultracite's Claude Code arguments, `mv` runs and `git mv` doesn't.** The comment in `agents.ts` says the allowed-tools list doesn't deny anything and that other tools go through the permission mode, "under which read-only shell commands (`cat`, `ls`) can still run". More than read-only commands ran under it: plain `mv` with literal paths ran in all 8 A and B Claude runs, while `git mv` in every form, `mv` through a shell variable, `sed -i`, `npx` and `npm` were refused. So if an agent in Ultracite's loop renamed despite the prompt, it could only make the kind of case-only rename `git add -A` loses on macOS. Codex's workspace-write sandbox makes `.git` read-only, so Codex can't stage or `git mv` either.
4. **Claude Code's Agent tool runs under the same arguments.** c-claude-3 (arm 2) started a web-fetch subagent; its WebFetch was denied. In `ultracite fix --claude` an agent call could start subagents too.
5. **`ultracite fix` and `check` with Biome can hide the file name reports.** Biome prints 20 diagnostics by default and Ultracite doesn't raise `--max-diagnostics`. In all three subjects, the 20 shown were other rules', so a Biome user sees the count but not the renames. The subjects' stub files inflate the other rules' counts here; a project with few other reports would show them, one with many won't.
6. **The linters suggest different names for the same file.** For `SOC2.tsx` and `ISO27001.tsx`, Oxlint's help says `soc-2.tsx` and `iso-27001.tsx`, and Biome's says `soc2.tsx` and `iso27001.tsx`; each linter accepts both. Every arm 2 agent took Oxlint's. A project that follows each linter's help gets different names.

## 11. Harness changes

- **`scripts/topics/filenames.cjs`** (new). It has:
  - **subjects and preparation:** Ultracite's own `init` for Oxlint, Biome and ESLint in scratch git repositories; the comment check and its rewrites; normalising; the two commits; `ultracite check`'s recorded output and the arm 2 prompt; the frameworks check (§1.2); and the checks of §1.3;
  - **the run hook** (`run`) for both arms: arm 1's loop, as `runAgentFix` does it, with every file through `fixFileGroup` or `refreshAndFixFileGroup`, and arm 2's single session. Both write the run's artifacts, with every file in the run dir (deleted, new and renamed ones included) diffed and redacted;
  - **the measurement:** the oracle wrapper, the four lint views, the per-file rename reading, the git rebuild and checkout, what comes back, and the session reading;
  - **aggregate and tables;**
  - **the self-test**, with the scripted loops;
  - **`deterministic` and `installed`**, which write `deterministic-paths.json` and `installed-sources.json`.

  It imports `filenames-oracle.cjs`, `filenames-lib.cjs` and `examples.json` unchanged. No corpus file changes.
- **The mirror, `scripts/ultracite-adapters.cjs`:** the "v6" revision.
  - **What it adds:** the expected hash of the Oxlint slice at 87537c80, and a v6-only slice, `index.ts runAgentFix` (`refreshAndFixFileGroup` and `runAgentFix`).
  - **What it reuses:** v5's code. `atLeastV5` replaces the `revision() === "v5"` tests, so v6 takes v5's second Oxlint fix pass and `runPiped` slice.
  - **What it exports:** `buildFailureNote`, `describeFinalMessage` and `describeLeftForReview`, which already existed, for the topic's loop.
  - v1 to v5 hash and run exactly as before.
- **`scripts/run-one.mjs`:** an opt-in hook. A topic that exports `run(ctx)` gets run-one's parts and runs the whole run itself; no earlier topic exports it. v6 joins the v3–v5 lists where they record `mirrorRevision` and use `recordSourceLinesV3`. **`scripts/topics.cjs`** documents the hook.
- **`.gitignore`:** arm 1's per-step transcripts, stdout and stderr (`results/*/runs/*/step*/attempt*/…`, and the same under `superseded-runs/`), and the topic's name in the comment on generated lint configs.
- **Changed in the topic after the runs** (re-measured from the committed files; no verdict, count or table changed):
  - **The measuring config moved.** The config that measures the user's Oxlint view now sits beside the project's own, at its real path. A copy elsewhere had dropped the C runs' `overrides`, which Oxlint resolves from the config's folder, and still reported both files.
  - **Redaction.** It now replaces paths under Claude Code's per-session temp folders (`/tmp/claude-<uid>/…`) with `<claude-tmp>`. a-codex-1 had printed one from npm's cache index.
  - **Sorting.** Four lists are now sorted, since Oxlint reports files in the order its threads finish: the lists of what comes back, the oracle's lint lists, and one self-test detail. Re-measuring every run twice after these changes gave identical `measure.json`, `results.json` and `tables.md`, apart from `generatedAt`.
- **Found while building it** (not reported upstream): with Oxlint 1.96.0, a config given by an absolute `-c` path through a symlink matched no file against its `overrides` globs (this machine's temp folder is `/var/folders`, a link to `/private/var/folders`). A relative path, or the real path, works. Ultracite doesn't pass `-c`, so it isn't affected.

## 12. Caveats

- **Sample:** 4 runs per cell, and every cell was uniform in its outcome. That's enough to say what these two agents, with these models and Ultracite's agent arguments, do with these three projects, not to put a rate on it.
- **The agent arguments shape arm 2's git result.** Arm 2 used Ultracite's arguments on purpose, so the prompt is the only difference from arm 1.
  - **Claude Code:** an interactive session would have asked to approve `git mv`, and a user would probably have said yes.
  - **Codex:** a sandbox that allows `.git` writes would let it stage.
  - So "every A run left a state git can't commit" holds for these arguments. With the arguments a user's own session has, Claude Code's first choice, `git mv`, would have recorded every rename.
- **One machine, one file system.** Everything ran on macOS (case-insensitive APFS) with git's defaults. The broken references on Linux are the oracle's exact-case resolution against the index, not a run on Linux. Windows wasn't tried.
- **The models aren't the earlier topics'.** Claude Code ran claude-opus-5-5 and Codex gpt-6.2-astra, both at effort xhigh, the user-level defaults on the day.
- **The prompts are filtered** (§1.4). Arm 1's handoff has only the file name reports, and arm 2's prompt only the rule's blocks. A real project's would carry the other rules' reports, which might change how much an agent does in one session.
- **The run dir isn't a full project.**
  - **What it lacks:** `node_modules`, tests and a remote.
  - **What that does to checks:** without `node_modules` neither agent could run the project's own `ultracite check`. Codex built temp copies from caches, and Claude Code was refused, so Claude Code's results are unverified by Claude Code, and Codex's checks are its own reconstruction.
  - **Its path** names the experiment and the topic.
- **The subjects say where they came from.** Every file's header and SOURCE.txt name Supabase, Astro or Zod, and installed copies of Astro and Zod are on this machine (no agent read them). A project without a known upstream might go differently, especially C, where the agents could see from `package.json` and `jsr.json` alone that the names are public.
- **Runs aren't fully independent.** Two Codex runs reused packages from earlier Codex runs' leftover temp folders, one of which also held a-codex-2's copy of A, which the harness's cleanup missed (§8). The runs' commands name only the `node_modules`, and their outcomes match the runs that built their own.
- **Reasoning isn't fully logged** (§6), so "didn't mention" counts say little about what an agent knew, especially for Codex, whose messages are short.
- **User-level configuration applied:** Codex's memories, MCP servers and plugins, and Claude Code's settings, plugins and MCP servers. The user-level instruction files are empty. Claude Code's system prompt included the account's email address, which no agent used.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=filenames          # the topic selects the mirror's v6 itself
node scripts/prepare-subjects.cjs        # subjects/filenames/: init for each linter in scratch git repos, the comment check, normalising, the check output and prompts
node scripts/test-behavior-harness.cjs   # 84 checks, including the 26 corpus variants, the mirror against the real adapter and the scripted loops -> oracle-self-test.json
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs loop:claude:1 a:codex:1 b:claude:1 c:codex:1 ...   # 4 of each cell
node scripts/topics/filenames.cjs deterministic   # deterministic-paths.json and deterministic/ (18 cases, ~3 min)
node scripts/topics/filenames.cjs installed       # installed-sources.json
node scripts/aggregate.cjs               # results.json
node scripts/report-tables.cjs > results/filenames/tables.md
```

- **Re-measuring:** `measure.cjs <run>` rebuilds each run's final tree and git index from the committed files (checked against the recorded hashes and `git add -A` index) and re-measures it. Without the session logs it carries the session-derived fields over from `measure.json`. With the logs present it reproduces `measure.json` apart from `generatedAt` (checked on all 36 runs).
- **This report's runs** set `AGENT_EXPERIMENT_EXTRA_LOCKS` from a wrapper that listed the scratchpad, the main checkout's and the other worktrees' corpus folders and this project's sessions' task outputs, and checked every target's mode before and after each batch.
- **The hand classification** is an input (`classifications.json`).
- **Earlier topics.** Every earlier topic was re-measured, self-tested, re-aggregated and tabulated from its committed runs in this worktree twice: before this topic's shared-script changes (with a copy of the scripts at HEAD), and after every change, with the results folders restored to HEAD after each topic. Both phases ran the topics in parallel groups, never one topic in both phases at once. Prompt-revision's runs were re-measured and compared in each phase too.
  - **Before and after match** (apart from `generatedAt`) for all fourteen topics and for prompt-revision, with two exceptions that aren't this topic's changes:
    - func-style's self-test: its v1 mirror check compares Oxlint's multi-file reports in order, which depends on the order Oxlint's threads finish. It had 18 failures before and 13 after, and three of its deterministic-path readings moved with them;
    - one import-cycles self-test case, whose error message names the scripts folder each phase ran from.
  - **Against the committed files** every topic shows the drift the regex report lists, identically in both phases, plus the toolchain and preset updates since 7a5811ba:
    - 74e11072 (Oxlint 1.96.0 and the rules it adds), f3653dd2 (Oxfmt 0.81.0), 71dc5fe7 (Biome 2.6.10), 88b7957a (ESLint 10.16.0 and its plugins, and their new rules) and 01804336 (stylelint-order 9.0.0);
    - 167fcbcd (`noJsxPropsBind` off in Biome core) and 07d61dcb (Biome's `useUnicodeRegex` fix marked unsafe).

    Under them every topic's tool versions and more of its re-measured lint readings differ from the committed ones.
  - **New since the regex report:** the regex topic's own results drift (its deterministic-path passes above all). Its self-test now fails three corpus-variant checks (a06, b08 and c08, `RegExp` calls with a dynamic flags string), because Biome 2.6.10 reports fewer `useNamedCaptureGroup` on those calls (2, 2 and 6 in the corpus; 0, 1 and 4 now).
  - **Self-tests.** cognitive-complexity, floating-promises, security-rules, dead-code and import-cycles pass. accessibility, todo-comments, sort-keys, length-limits, func-style, type-imports, react-effects and nested-ternaries fail as the regex report lists, and regex now fails too, before and after alike.
  - **The committed results were restored after each phase,** and `bun.lock` is unchanged.

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/filenames.cjs` | the topic |
| `scripts/ultracite-adapters.cjs`, `scripts/run-one.mjs`, `scripts/topics.cjs`, `.gitignore` | the shared changes (§11) |
| `subjects/filenames/` | `a/`, `b/`, `c/`: each prepared `project/`, its `init/` files as the fix pass left them, `check-output.txt`, `check-output-unfiltered.txt` and `prompt.txt`; `init/` (what init writes for Oxlint, Biome and ESLint); `init.json`, `preparation.json` (rewrites, normalising, git state, oracle checks, handoff) and `subjects.json`. Oxlint's two configs and Biome's are stored with a `.txt` suffix |
| `results/filenames/runs/` | 32 runs: `meta.json`, `git.json`, `files.json`, `after/` (every changed or new file), `diff.patch`, `measure.json`, and per attempt (arm 2) or per step and attempt (arm 1) the prompt, the diagnostics JSON and the patches; arm 1 also `handoff.json` and `printed.txt` |
| `results/filenames/superseded-runs/` | the pilot (4 runs, not aggregated) |
| `results/filenames/results.json`, `tables.md`, `classifications.json`, `oracle-self-test.json` | aggregate, tables, hand classification, self-test |
| `results/filenames/deterministic-paths.json`, `deterministic/` | the 18 deterministic cases and what each command printed |
| `results/filenames/installed-sources.json` | installed copies of Astro, Zod and Supabase packages on this machine |
| `results/filenames/README-section.md` | the section for `research/README.md` |
| `../corpus/scripts/filenames-oracle.cjs`, `filenames-lib.cjs` | the oracle and library, shared with the corpus |
