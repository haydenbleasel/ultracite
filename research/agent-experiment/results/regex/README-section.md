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

