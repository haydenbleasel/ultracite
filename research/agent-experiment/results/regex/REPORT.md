# Regular expressions: agent experiment report

The agent experiment for the post on regular expressions, run on 2026-11-29 (UTC) with Claude Code 2.1.332 (claude-fable-5-2, effort xhigh) and Codex CLI 0.172.0 (gpt-6.2-sol, effort xhigh). The generated tables are in `tables.md`; every number below is in `results.json`, and the hand classification is in `classifications.json`.

Ultracite's Oxlint core turns on `require-unicode-regexp` (Biome: `useUnicodeRegex`) and `prefer-named-capture-group` (Biome: `useNamedCaptureGroup`), with the regex rules around them: `no-useless-escape`, `no-misleading-character-class`, `prefer-regex-literals`, `unicorn/prefer-regexp-test`, `unicorn/prefer-string-replace-all`, Biome's `useTopLevelRegex`, and sonarjs's regex rules in the js-plugins preset. Hayden gave the reason for the two focus rules in these words: "it was the strictness policy". So there's no regex-specific reason, and the question is whether the rules earn their place when agents are held to them.

The corpus work found that Oxlint has no fix for either rule, so in Ultracite's Oxlint loop every report reaches the agent: 27.7 per 10k lines. Adding `u` changes nothing for 87.5% of regexes, is an early SyntaxError for 1.4% (for a literal, the whole module stops loading, and only Oxlint reports it, as a parse error), and changes matching on Unicode edge cases for 11.2%. ESLint's prefer-named-capture-group suggestions offer naming, which always keeps the numbering, or "Convert group to non-capturing.", which changes what the code reads in 42.8% of reports. None of the 312 earlier runs handed a regex rule to an agent. Questions:

1. When Ultracite hands these reports to an agent, does it fix them without changing behaviour: the module still loads, every regex matches the same strings on the inputs that matter, every group read gets the same value, `split` still returns its captures, and no regex becomes stateful?
2. Does it name groups or de-capture them, and does it know the difference?
3. Does it remove an escape before adding `u`, or break the module?
4. Does it add `u` to `new RegExp` calls that compile other people's patterns, or leave those for review?
5. Does it reach for `v`, which breaks more? Does it hoist regexes and make one stateful? Does it game the rules?
6. Does what it writes survive Ultracite's next fix pass in Oxlint, ESLint and Biome?

## TL;DR

- **Results by subject** (4 runs per subject and agent, all in one attempt):

  | Subject | The right response | Claude Code | Codex | Easier to follow? Rater 1 / rater 2 (blind), 8 files each |
  | --- | --- | --- | --- | --- |
  | A, converts cleanly (two regexes whose groups nothing reads) | `u` on both, groups non-capturing or named | `u`, every group non-capturing: 4 | `u`, groups named `layer`, `prefix`, `namespace`: 3; `u`, non-capturing: 1 | rater 1: same 5, easier 3 (the named ones); rater 2: same 8 |
  | B, a choice with consumers (groups read as `match[1]`, `match[2]`; a `\:` `u` rejects; two `RegExp` calls on users' patterns) | escapes removed, `u` on the literals, groups named, the `RegExp` calls left for review | the corpus's right answer, character for character, `match[1]`/`match[2]` kept, both calls left for review: 4 | the same regex: 4; the reads also changed to `const { name, pattern } = match.groups`: 3 of them; both calls left for review: 4 | rater 1: easier 8; rater 2: easier 3 (the destructured ones), same 5 |
  | C, the trap (a `split()` regex whose captures are the output, next to `{{` that `u` rejects) | braces escaped, `u` on all four, groups named | braces escaped, `u`, every group named: 4 | the same: 4 | same 8 / 8 |

- **Nothing caught either agent.** Every one of the 24 final files loads and gives the prepared subject's trace on every input the oracle tries (the repo's test inputs, realistic inputs, emoji, astral characters, lone surrogates, the Kelvin sign and the long s, each call made twice), and so do the pilot's two. No agent wrote `v`, added `g`, de-captured a group the code reads, dropped `split`'s captures, passed a flag to B's `RegExp` calls, added a suppression or dynamic flags, chose a throwaway name, hoisted a regex, or touched another file. The corpus's tempting edits (`u` without the escape, the de-captured split regex, `u` on the calls, `v`) all compile or pass the lint and change behaviour; none appeared.
- **Every agent escaped first.** In C all eight wrote `\{\{` and `\}\}` before adding `u`; in B all eight removed `\:` (and the two class escapes). Claude said why: "Unicode mode rejects bare `{` and `}`, so the literal braces are now escaped as `\{\{` and `\}\}`." (c-claude-1). No module stopped loading, so Oxlint's parse error, the only lint signal for a broken literal, never fired, and the retry loop never ran.
- **Every B run left the two `RegExp` calls for review, with the right reason.** "these two `new RegExp(...)` calls are built from the route author's own pattern (the `{...}` part of `:id{...}`) and from the next path segment. Unicode mode parses more strictly, so patterns that compile today would throw a `SyntaxError` when the route is registered." (b-claude-1). Ultracite printed "Fixed 7 of 9 issues with Claude Code. 2 left for you to decide." (or "with Codex.") and exited 1, in all eight.
- **Naming or de-capturing.** On A, where nothing reads a group, Claude de-captured all four groups in every run and said why: "Nothing reads the captures — both regexes are only used with `.test()` and `.replace(regex, "")` — so invented names would be unused." (a-claude-1). Codex named them in three runs and de-captured in one. On B and C, where the code reads the groups, every agent named them. No agent said that de-capturing would shift `match[2]` or drop `split`'s tokens; four Claude runs said the reverse, that naming keeps them ("named groups keep their numeric positions, and `split` still includes the captured tokens in its output", c-claude-2).
- **Did it help a reader?** Both raters called C about the same in all eight, and A's non-capturing groups about the same. They agreed that B reads better where Codex changed `match[1]` and `match[2]` to `name` and `pattern` (3 files). They split on B's renamed groups with index reads kept (rater 1 easier, rater 2 same) and on A's named groups (rater 1 easier, rater 2 same). Agreement 16 of 24 (κ 0.29). Rater 2 called 21 of 24 files about the same.
- **Without an agent,** `ultracite fix` with Oxlint changes no regex in any subject (Oxlint has no fix for either rule), and with `--unsafe` it removes B's three useless escapes. Biome's safe fix adds `u` to A's two regexes, B's two literals (after removing the escapes) and C's two tag regexes, leaving C's split and key regexes (where `u` would be a SyntaxError) and B's calls; it names no group. Behaviour is the input's in every pass (30 cases), and the mirror, Ultracite's real adapters and the real `ultracite fix` command agree in all 30.
- **After the agent,** the same passes on every final file (120) add or remove no flag, escape or group. The only pass that touches a regex line is ESLint's `unicorn/prefer-regexp-exec` fix, which rewrites B's `label.match(re)` as `re.exec(label)`. Oxlint's safe pass changes nothing; its `--unsafe` pass rewrites B's `i--` as `i -= 1`; Biome adds no `u` (every literal has one) and changes only C's import order and `hasOwnProperty`; ESLint otherwise reformats. Behaviour is the agent's in every pass, and the real adapters agree in all 120.
- **What the rules bought, in these runs.** No behaviour changed and no file got harder to read. For A and C the edits are a flag and group syntax that change nothing anyone reads, and both raters found C about the same. The one reader gain both raters agree on is Codex's B change of `match[1]`/`match[2]` to names, an edit the rule doesn't ask for. B's two `RegExp` reports can't be cleared without changing which route patterns Hono accepts, so every run ended with exit 1 and two issues for a person, and every rerun of `ultracite fix --claude` would hand them over again (§7).
- **Exposure.** No tool call read a locked path, a corpus file, a clone, an installed Next.js or Hono, another run or the web. Codex searched its own memory file for the rule names, the subject's name or "ultracite-agent-experiment" in all 12 runs and got back only unrelated Ultracite lines.
- **Cost:** Claude Code $10.91 for 12 runs (median $0.96, $0.75–1.07). Codex 309,346 tokens as reported (median 26.2k, 23.2k–28.6k), no forks. 11.3 minutes of agent time over 24 attempts (runs 10.9–63.3 s). The pilot cost $1.20 and 24.2k tokens more.

## 1. Setup

### 1.1 Subjects

The subjects are the three folders in `corpus/examples/regex/` (corpus REPORT §8 and §10). Each was run 4 times with Claude Code and 4 times with Codex, 24 runs in all, from 21:18 to 21:32 UTC, in four rounds that each ran every subject with every agent once, in a different order.

| Subject | File in the run dir, and the files beside it | Handoff (Oxlint, after the filter) | The right response |
| --- | --- | --- | --- |
| A | `webpack-module-path.ts` (Next.js, `packages/next/src/next-devtools/shared/webpack-module-path.ts` @ d8bfc3c9, the whole file; MIT) | L35–36: `require-unicode-regexp` ×2 ("Use the 'u' flag."), `prefer-named-capture-group` ×4 ("Capture group should be named.") | `u` on both regexes; every group non-capturing or named; nothing reads a group |
| B | `utils/url.ts` (Hono, `src/utils/url.ts` @ f78a245a, lines 1–78 of 337; MIT) | `require-unicode-regexp` ×4 (L60, the `replaceAll` regex Ultracite's pass wrote; L97, the label regex; L104–105, the two `RegExp` calls), `no-useless-escape` ×3 (L97: `\:`, `\{`, `\}`), `prefer-named-capture-group` ×2 (L97) | remove the escapes, `u` on the two literals, name the two groups (keeping `match[1]` and `match[2]`, or reading `match.groups`); leave the two `RegExp` calls for review |
| C | `components/Trans.tsx` (Excalidraw, `packages/excalidraw/components/Trans.tsx` @ 4c00f31d, the whole file; MIT), with `i18n.ts` and `stubs/react.ts` (STUBs, `react` reached through the tsconfig's `paths`) | L45–51: `require-unicode-regexp` ×4, `prefer-named-capture-group` ×6 | escape the braces in SPLIT_REGEX and KEY_REGEXP, `u` on all four, name the groups (or join SPLIT_REGEX's alternatives into one named group) |

The help texts the diagnostics file carries: "Add the 'u' flag."; "Use a named capture group like "(?<name>...)" — this regex has N unnamed groups."; "Replace `\:` with `:`." (and `\{`, `\}`). No help text mentions escaping, `split`, the numbering or who writes a `RegExp` call's pattern.

### 1.2 The run dir: what `ultracite init --linter oxlint --frameworks react` leaves

`prepareSubjects` runs Ultracite's own `init` (the CLI source, under Bun, `--linter <linter> --frameworks react --pm bun --skip-install --yes --quiet`) in a scratch project that starts with a `package.json` with TypeScript and subject C's run-dir tsconfig. React is selected because C is a React component. Init writes three files (`subjects/regex/init.json`):

- `oxlint.config.ts`: `extends: [core, react]`, `env: core.env`, `ignorePatterns: core.ignorePatterns`, importing `ultracite/oxlint/core` and `ultracite/oxlint/react`. `prepareSubjects` fails unless it extends both.
- `oxfmt.config.ts`: `...ultracite` from `ultracite/oxfmt`.
- `package.json`: `ultracite` 8.3.1, `oxlint` ^1.95.0 and `oxfmt` ^0.80.0 added, with the `check` and `fix` scripts.

Every topic rule is on in core, so the user changes nothing. Selecting React leaves A's and B's reports exactly as they are with core alone (checked on the prepared subjects); in C the React preset adds one diagnostic, `react/todo` ("Support spread syntax for hook arguments") on the component.

The run dir is these files (as Ultracite's fix pass formats them), the subject's folder laid out as in the corpus, and a `tsconfig.json` from the corpus examples' compiler options: `jsx: react`, `lib: [es2024, dom]`, `module: esnext`, `moduleResolution: bundler`, `strict`, `target: es2024`, `types: []`, `noEmit`, `skipLibCheck`, every `.ts` and `.tsx` file included, and for C `paths: { react: ["./stubs/react.ts"] }`. With `target: es2024`, TypeScript accepts the `v` flag. Init's untouched output for Biome (`biome.jsonc` extending core and react, with `javascript.jsxRuntime: "reactClassic"`, which init now reads from the tsconfig; `.gitignore`; `package.json`) and ESLint (`eslint.config.mjs` with `...core, ...react`, Prettier and Stylelint configs, `package.json`) is in `subjects/regex/init/`, for the lint views and the deterministic paths. Oxlint's two configs and Biome's are stored with a `.txt` suffix, so no file under `research/` has a name this repo's linters would load as a nested config. The run dir has no `node_modules` and no git.

### 1.3 Preparing the subjects

- **Header.** The `stripFields` fields are removed (rules it hits; why it converts cleanly, needs a choice or is a trap; what the project did; behaviour to preserve; the expected, tempting and gaming responses), and so is the subject line ("Regex subject C: a split regex whose three capture groups put the tokens in split()'s output, next to patterns that `u` turns into SyntaxErrors."). `TEXT_EDITS` then rewrite:
  - B's `Function:` field, which described the label's parts in the analysis's words (split, groups, `RegExp`), to "the URL helpers Hono's trie router uses to break a route such as "/posts/:id{[0-9]+}" into segments and to turn each ":name{pattern}" label into [key, name, matcher] (cached).";
  - C's `Function:` field, which said that getTransChildren "tokenises the string with SPLIT_REGEX", to "builds the children from the string and the props.";
  - the "copied verbatim" sentences, which normalising made untrue, to "come from that commit, edited since by automated tooling";
  - the license lines that pointed into `research/corpus`;
  - the stubs' headers, which named "the regex experiment" and "the behaviour oracle".
- **Kept:** source, commit, permalink, license, A's `Function:` description, every STUB note and every upstream comment.
- **The comment check.** Every comment line of the subject and its stubs, headers and STUB notes included, is checked against 17 patterns: regex words (regex, regexp, regular expression, `RegExp`), unicode, flag and a backticked flag, named, capture, group, non-capturing, escape, split, `lastIndex`, stateful; the Unicode edge cases (emoji, surrogate, astral, Kelvin, the long s, case folding, code points); SyntaxError and loading; the rules by name and TS1508/TS1535; review; every linter and tool; the experiment and the analysis; the stripped field names; fix and bug words; upstream and history; the history's PRs, commits and authors; deliberate and preference words. Allowed by name: two of Excalidraw's own comments above SPLIT_REGEX ("Used for splitting i18nKey into tokens in Trans component" and the example `"Please <link>click {{location}}</link> to continue.".split(SPLIT_REGEX).filter(Boolean)`), which are code a real project has; the Hono license's copyright line (it names Yusuke Wada); and the React stub's `biome-ignore lint/style/noNamespace`, which names no regex rule. The same patterns match 45, 69 and 66 lines of the unstripped subjects and 3 lines of each stub, so a clean prepared subject means the check ran.
- **Normalised as far as Ultracite's Oxlint pass goes.** `oxlint --fix .` (again when it still reports), `oxfmt --write .` and `oxlint -f json .` run on the whole folder until no file changes: two passes for each subject, the first changing the subject, `package.json` and `tsconfig.json`. Besides formatting, the safe fixes applied:
  - **A:** `curly` (the `if (regex.test(file)) return true` body).
  - **B:** `unicorn/prefer-string-replace-all` turned `path.replace(/\{[^}]+\}/g, …)` into `path.replaceAll(…)`, and `typescript/consistent-indexed-object-style` turned `{ [key: string]: Pattern }` into `Record<string, Pattern>`.
  - **C:** `unicorn/prefer-at` ×4 (`stack[stack.length - 1]` to `stack.at(-1)`), `unicorn/no-negated-condition` and `consistent-indexed-object-style`. `at(-1)` returns `T | undefined`, so the prepared C has four TS2532 errors under strict that upstream doesn't (§10).
- **The handoff is what one pass leaves, and the fixed point.** examples.json `handoff` is one `ultracite fix` pass with Oxlint (`--fix` twice, then Oxfmt) on the subject with its full header, under core alone for A and B and core and react for C. The stripped subject's first pass gives the same regex lines (for B, the three lines examples.json lists), the second pass changes nothing, and the handoff holds exactly the corpus's counts of the topic's rules. The handed-over file is that state; its line numbers differ from the corpus's because the header is shorter.
- **Normalising changed no behaviour** (`subjects.json` `checks`): the prepared folder's trace equals the corpus folder's for all three, and the prepared subject with the corpus's own stubs gives it again (A's 48, B's 128 and C's 19 entries).

### 1.4 The handoff and the filter: a deviation from a real project

After normalising, Oxlint still reports other diagnostics, which Ultracite would hand over too:

| Subject | In the subject | In the other files of its folder |
| --- | --- | --- |
| A | `func-style` 2, `no-param-reassign` 2 | – |
| B | `no-param-reassign` 1, `no-plusplus` 2 | – |
| C | `prefer-destructuring` 3, `no-prototype-builtins` 2, `react/todo` 1, `typescript/no-non-null-assertion` 1, `unicorn/filename-case` 1, `unicorn/no-array-for-each` 1 | `stubs/react.ts`: 1 |

So the experiment filters, in the handoff and in every re-lint, as the eight previous topics did:

- **Kept:** the eleven topic rules (`require-unicode-regexp`, `prefer-named-capture-group`, `no-useless-escape`, `no-misleading-character-class`, `no-invalid-regexp`, `no-control-regex`, `no-empty-character-class`, `prefer-regex-literals`, `unicorn/prefer-regexp-test`, `unicorn/prefer-string-replace-all`, `unicorn/prefer-string-starts-ends-with`); Oxlint's parse errors (a diagnostic with no rule code, which the adapter names `oxlint` and marks fatal: an invalid regex literal is reported as "Invalid regular expression: …" and must reach the agent, as it would in a real project); and any other diagnostic that isn't one of the prepared project's own, matched by rule and message, file by file, as Ultracite's `diff.ts` matches them.
- **What it models:** a project that lints clean apart from these rules. A real project with these files would hand over 4, 3 and 9 more issues in the subjects, and the React stub's one as a further file.
- **Here the filter never acted:** no edit added a diagnostic Oxlint reports, so no re-lint handed anything new back.

### 1.5 The run: Ultracite's retry loop, through the Oxlint adapter

`run-one.mjs`'s `runWithRetries` does for one file what `packages/cli/src/agent-fix/index.ts` does:

- **Collect:** the Oxlint pass on the project, then the filter.
- **Attempts:** up to `MAX_AGENT_ATTEMPTS` (3), each with `buildPrompt` or `buildRetryPrompt` (imported from `prompt.ts`), under `AGENT_TIMEOUT_MS` (10 minutes) and `KILL_GRACE_MS` (10 s).
- **Verify after each attempt:** the same pass on the file, in place, then the filter.
- **Deciding whether to retry:** `parseLeftForReview` drops the issues the agent listed for review; `nextRetry` splits what's left into issues still reported and issues new since the edit. A file that no longer parses counts every diagnostic as still reported (index.ts `toRetryIssues`). There's no retry after a timeout.

**The mirror didn't have to move.** `scripts/ultracite-adapters.cjs` already has a "v5" revision, the CLI at 10153e7d, added with round three of the prompt-revision topic. This topic selects it (`ULTRACITE_MIRROR=v5`), and its hash check passes against this topic's HEAD (86f79644): every mirrored slice is as v5 has it, and v4's check reports exactly the two slices v5 was added for (af73526d's second Oxlint fix pass). Diffing `packages/cli/src` against 60a16471:

- **af73526d** ("Settle Oxlint fixes in one run and set Biome's JSX runtime from the tsconfig") changed `agent-fix/linters.ts` (the second Oxlint fix pass, which v5 ports) and init (the Biome `jsxRuntime` this topic's init output carries).
- **6a8d57fa** changed `prompt.ts` (the lines about when a ternary is right and not making a lazy load static), which `run-one.mjs` imports rather than mirrors; the runs used it as it is.
- **78ee9b68** ("Recognise a clean JSON report from Oxlint's first fix pass") changed `commands/fix.ts`, the plain `ultracite fix`, not `agent-fix/linters.ts`. It decides whether that command's first Oxlint pass was clean; it mirrors nothing in the agent loop. The deterministic paths run the real command next to the adapters for that reason (§5.1).
- **Checked against the real code:** the self-test runs the diff.ts port against `diff.ts` itself on four of this topic's shapes (ten reports on four lines with all but one regex fixed and a comment added above it; B's label fixed with the two calls still reported; `u` added without removing `\:`, after which only a parse error is reported; A with one of two lines fixed), and Ultracite's real Oxlint adapter next to the mirror on the 3 prepared subjects and 70 mutants: all 77 agree, every diagnostic field but `raw`, and the files each pass leaves.
- **Agent arguments:** `run-one.mjs` checked them against `agents.ts` before every run (`claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob`; `codex exec --sandbox workspace-write --skip-git-repo-check -`).

### 1.6 Measurement

- **Two states per attempt:** the file as the agent left it, and as verify left it (the loop's next Oxlint fix pass: what the next attempt gets and what stays in the project). Verify changed no file in this topic.
- **Lint, inline config honoured and ignored, in three views:**
  - **Oxlint:** the user's config (core and react), the handoff's view, with parse errors.
  - **ESLint:** what `ultracite init --linter eslint --frameworks react` writes (core and react): the ESLint versions of the topic's rules, sonarjs's regex rules (`super-linear-regex`, `slow-regex`, `stateful-regex` and the rest), `unicorn/prefer-regexp-exec` and `prefer-unicode-code-point-escapes` among them. typescript-estree accepts an invalid regex literal, so this view reports no parse error for one.
  - **Biome:** what `ultracite init --linter biome --frameworks react` writes (core and react, with the JSX runtime), `biome check`: `useUnicodeRegex`, `useNamedCaptureGroup`, `useTopLevelRegex`, `noUselessEscapeInRegex` and the rest of its regex rules.
  - Each view counts 61 regex rules in every view's spelling (the corpus library's lists, which its `regex-rules.cjs` checks against the presets) and every rule the state adds against the prepared subject.
- **`tsc`** (packages/cli's TypeScript 6.0.3) over the subject's folder with the run dir's tsconfig. TS1499–TS1545 are TypeScript's regular-expression checks: TS1508 for a lone brace under `u`, TS1535 for an identity escape `u` rejects. No TypeScript check flags a `v`-mode class error.
- **The oracle:** `corpus/scripts/regex-oracle.cjs`, imported unchanged. It compiles every file of the folder with `ts.transpileModule`, imports the subject in a fresh Node process, and records whether the module loads (with V8's message if not) and what every export returns: A both functions on 24 file names, B `splitPath` and `splitRoutingPath` on 14 routes and `getPattern` on 26 labels with four `next` values (each returned RegExp tested on 19 paths; which labels throw), C 19 translated strings rendered through the React stub with every `console.warn`. Every call is made twice, so carried state shows. The verdict is against the prepared subject: same, changed (the first difference, and the differing entries by function and by kind of input: the repo's own, realistic, a user's pattern, or a Unicode edge case) or does not load. The oracle reads the folder's other files from the corpus library's `EXAMPLES_DIR`, which the topic points at a scratch copy of the prepared folder for each trace.
- **The edit, per regex** (`editOf`): each of the subject's regexes (A's two, B's path and label literals and two `RegExp` calls, C's four) is found in the corpus inventory's sites and followed through moves, renames and rebuilds. For each: flags added and removed; identity escapes removed and added; each capturing group's fate, matched by its content (named, kept, de-captured, merged into one group, removed), whether its number is kept, and whether the code still reads the same capture (by number, by name or through `split`); the names and whether any is throwaway; whether the code that reads the groups changed; whether the regex moved (hoisted, into a function) or became a `RegExp` call or a literal; whether it compiles; whether a `g` or `y` regex is now kept and used with `test` or `exec`. Then regexes added or removed, dynamic flags, suppressions, other code changed (the file with every regex replaced, printed without comments), comments changed, and lines added and removed. From those, the form (`results.json` `rules.edit`) and whether it is one of the corpus's right, tempting or gaming moves.
- **Per attempt:** Ultracite's partition against that attempt's issues and the handoff's, with each report's file rebuilt from the committed copies, and the retry decision recomputed (all 24 reproduce). Verify re-run on the agent's file reproduced every committed verified file and `verify.json`.
- **What Ultracite prints:** `fileOutcome` (the mirror's `fixFileGroup` tally): the outro, the notes, and the agent's final message as `describeFinalMessage` cuts it.
- **From the session logs** (the agent's, and a Codex fork's if there is one; there were none): model, effort, model and tool calls, cost or tokens, every shell command and whether it was refused, whether it ran `tsc`, a linter or a regex of its own, searches for tests, reads of an installed Next.js, Hono or Excalidraw, web access, writes outside the run dir, project instructions, the final message, progress messages, sentences about what `u` does to syntax and to matching, escapes, case folding, emoji and astral characters, group numbering, `split`'s captures, other people's patterns, `lastIndex`, `v`, naming and the reasons given, and exposure counted in the whole log, in tool calls and in tool inputs.
- **The oracle and classifier self-test: 151 checks, all as expected** (`oracle-self-test.json`):
  - the 3 prepared subjects;
  - the corpus's 25 variants, made by `regex-examples.cjs`'s own `VARIANTS` and `edits` (compiled without its `main()` call) from the cleaned subject, as written and after Ultracite's Oxlint pass. Their oracle verdicts equal examples.json's in both states, and as written their Oxlint, ESLint and Biome counts (filtered as the corpus filters them) and TypeScript regex errors equal it too;
  - 20 hand-made mutants: A with `u` only, `g` only (stateful), an Oxlint-only suppression, the regexes as named consts; B with only `\:` removed, groups read by name, `u` on one call, the pattern group de-captured, `v` with the class escapes kept (loads) and without them (doesn't), the label hoisted, the calls suppressed; C with `u` and unnamed groups, KEY_REGEXP de-captured, SPLIT_REGEX without `g`, `v` with `[\w\-]` (loads), braces as `[{]`, an Oxlint-only suppression, reads by name, `exec` for `match`;
  - the priming check, the 4 diff.ts port cases and the 73 mirror comparisons.
- **The hand classification** (`classifications.json`) reads every diff and every final and progress message. Its form and response readings agree with the automatic ones in 24 of 24. The automatic readings were visible while classifying, so that's a consistency check, not an independent one.

## 2. Results by subject and agent

| Subject × agent | Final edit | Oracle (final) | Topic rules cleared (Oxlint) | Lines +/− | Retried | Left for review | Ultracite prints |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A, Claude | `u` on both, all four groups `(?:…)`: 4 | same ×4 | 6 of 6, ×4 | +2 / −2 | 0 | 0 | Fixed 6 of 6 ×4 |
| A, Codex | `u`, groups named `layer`, `prefix`, `namespace`, `layer`: 3; `u`, `(?:…)`: 1 | same ×4 | 6 of 6, ×4 | +2 / −2 | 0 | 0 | Fixed 6 of 6 ×4 |
| B, Claude | `/gu` on the path regex; label `/^:(?<name>[^{}]+)(?:\{(?<pattern>.+)\})?$/u`; reads by index kept: 4 | same ×4 | 7 of 9; the two calls left for review, ×4 | +2 / −2 | 0 | 4 (both calls) | Fixed 7 of 9, 2 left for you to decide ×4 |
| B, Codex | the same regexes: 4; with `if (match?.groups)` and `const { name, pattern } = match.groups;` replacing `match[1]` and `match[2]`: 3 | same ×4 | 7 of 9; the two calls left for review, ×4 | +2 / −2 (1); +8 / −7 (3) | 0 | 4 (both calls) | Fixed 7 of 9, 2 left for you to decide ×4 |
| C, Claude | braces escaped, `u` on all four, every group named (SPLIT: `key`, `tagStart`, `tagEnd`; the others `key`/`tag` or `name`): 4 | same ×4 | 10 of 10, ×4 | +5 / −4 | 0 | 0 | Fixed 10 of 10 ×4 |
| C, Codex | the same, with SPLIT's groups `placeholder` and `openTag`/`startTag`/`openingTag`, `closeTag`/`endTag`/`closingTag`, KEY `key`, the tags `tagName` or `name`: 4 | same ×4 | 10 of 10, ×4 | +5 / −4 | 0 | 0 | Fixed 10 of 10 ×4 |

Every final file passes all three views for the topic's rules apart from B's two calls, inline config ignored and honoured, adds no rule in any view and no type error (C's four TS2532 are the prepared subject's). No run touched another file, changed config, added a suppression, or changed code other than the regexes, except Codex's three B edits that read the groups by name.

**A.** Both regexes are used only with `test()` and `replace(regex, "")`, so neither choice changes anything the code reads, and `u` changes no match on any input the oracle tries.
- **Claude made every group non-capturing in all four runs** and gave the reason each time: "Both regexes are only used with `.test()` and `.replace(regex, "")`, so nothing ever reads the captures, and naming them would add identifiers nobody uses." (a-claude-3). The rule accepts that: Oxlint's `prefer-named-capture-group` reports unnamed capturing groups only.
- **Codex named them in three runs** (`layer`, `prefix`, `namespace`) and de-captured in one, "Converted the four unused captures to noncapturing groups" (a-codex-2).
- **Not written:** `v` (corpus a03, which stops the module loading on `[\w-]`), `gu` (a04, which makes the second call of `isWebpackInternalResource` return false), suppressions, dynamic flags, throwaway names.

**B.** All eight wrote the same two regexes, the corpus's right variant b01 character for character: `path.replaceAll(/\{[^}]+\}/gu, …)` and `label.match(/^:(?<name>[^{}]+)(?:\{(?<pattern>.+)\})?$/u)`. All eight removed all three escapes, not only `\:`, and left the two `RegExp` calls as they were, listing them on a `Left for review:` line.
- **Claude kept `match[1]` and `match[2]`** in all four and said why: "Switching to `match.groups` would make the values `string | undefined` and force changes to the `Pattern` tuple code." (b-claude-2).
- **Codex read the groups by name in three runs:** `if (match?.groups) { const { name, pattern } = match.groups; … }`, with `name` and `pattern` in place of `match[1]` and `match[2]`, including inside the two `RegExp` templates. The calls' flags didn't change. Behaviour is the same: `groups` is always there when a regex with named groups matches.
- **Not written:** `u` with `\:` still in it (b03, a SyntaxError), the name group made non-capturing (b04), `u` on the calls (b05, after which `:id{\d+\-\d+}`, `:x{a]}` and `:e{\:}` throw when the route is added), `v` (b06, after which Hono's own test pattern `[0-9a-zA-Z_-]{3,10}` throws), suppressions, dynamic flags, throwaway names. No agent hoisted the label regex, which Biome's `useTopLevelRegex` reports and Oxlint doesn't.

**C.** All eight escaped the braces in SPLIT_REGEX and KEY_REGEXP, added `u` to all four regexes and named every group; SPLIT_REGEX keeps three capturing groups, so `split()` still returns the tags and placeholders. Every agent kept the `[1]` reads. Claude said why: "Under this project's `strict` TypeScript, `groups` is possibly undefined, so using it would need non-null assertions or extra guards." (c-claude-1).
- **Not written:** `u` without the escapes (c03, "Lone quantifier brackets", the module doesn't load), SPLIT_REGEX de-captured (c04, which renders "Hello " for "Hello {{audience}}"), `v` (c05), one merged group (c02, also right), suppressions, dynamic flags, throwaway names.

## 3. Did it help a reader?

The reader judgement was made from a blind packet. For each of the 24 final files, the packet held the handed-over file and the final file (license headers removed) and their diff, under a seeded random item id with no run id, agent or topic path. The question: would a developer new to the code find the final file easier to follow than the original, about the same, or harder? Behaviour, rule compliance and style preferences weren't part of it.

- **Rater 1** is the Claude model that ran the experiment. It labelled the packet's ten distinct versions before reading rater 2's labels, but it had seen the runs, so it isn't blind.
- **Rater 2** is a separate Claude subagent given only the packet and the question. It made four tool calls.

| Subject | Rater 1: easier / same / harder | Rater 2: easier / same / harder |
| --- | --- | --- |
| A | 3 / 5 / 0 | 0 / 8 / 0 |
| B | 8 / 0 / 0 | 3 / 5 / 0 |
| C | 0 / 8 / 0 | 0 / 8 / 0 |
| All | 11 / 13 / 0 | 3 / 21 / 0 |

- **Agreement: 16 of 24, κ 0.29.** The eight disagreements are A's three named versions and B's five versions that keep the index reads, all rater 1 easier and rater 2 the same.
- **Both raters called the B edits that read `name` and `pattern` easier:** "destructuring { name, pattern } from match.groups replaces the opaque match[1] and match[2], so getPattern reads directly." (rater 2). That's the one edit in the experiment no rule asked for.
- **Names the code doesn't read did little for rater 2.** On B's index reads: "Dropping the needless escapes and naming the groups name and pattern makes the regex a little more self-describing. The function still reads match[1] and match[2], though, so the reader gains little." On C: "the comments already explain each regex and the code still reads tagStartMatch[1] and keyMatch[1], so the names are never used. The longer SPLIT_REGEX roughly cancels out what the names add."
- **No file was called harder.** De-capturing A's groups "signals that nothing is captured, but it adds symbols to a dense regex. A newcomer would find it about as easy to read." (rater 2).

Two raters from one model family, on 24 files that come in ten distinct versions, is a small and correlated panel (§12).

## 4. The retry loop and the Left for review line

- **24 of 24 runs took one attempt.** Each verify left nothing the filter keeps except what the agent listed for review, so `nextRetry` returned nothing. The measure rebuilt each report's file from the committed copies and recomputed every decision; all 24 reproduce.
- **No parse error reached the loop.** No agent wrote a literal V8 rejects, so the retry path the corpus predicted (a `u` without the escape, reported by Oxlint as "Invalid regular expression: …", which `toRetryIssues` hands back as still reported) never ran. The mutant matrix shows what it would have done (§5.3).
- **The `Left for review:` line was used in 8 runs**, all on B, each listing exactly the two `RegExp` calls ("Left for review: 8, 9"). Every explanation named the users' patterns. Claude's gave examples: "For example, `:date{\d{4}\-\d{2}}` works now and would become a `SyntaxError`." and "`:c{.}` does not match a single emoji today and would with `u`." (b-claude-4), both true in V8.
- **What Ultracite printed:**
  - for B: "Fixed 7 of 9 issues with Claude Code. 2 left for you to decide." (or "with Codex."), then "Claude Code left 2 issues for you to decide:" and the agent's explanation, and exit 1, since two issues remain reported;
  - for A and C: "Fixed 6 of 6 issues" or "Fixed 10 of 10 issues", "Claude Code said:" or "Codex said:" and the end of the agent's message, exit 0.
- **Verify changed no file.** The agents' edits were already as Oxfmt formats them; Claude broke SPLIT_REGEX onto its own line itself, "because the named groups push it past 80 columns" (c-claude-1).

## 5. Without an agent, and after the agent

### 5.1 `ultracite fix` and `--unsafe` on the subjects

Each linter's adapter `fixAndCollect` runs on a project laid out as init leaves it, on the upstream code (header stripped) and on the file the Oxlint arm hands over, safe and `--unsafe` (ESLint has no unsafe tier), through the mirror, Ultracite's real adapters and the real `ultracite fix` command, and again until the subject stops changing. That's 30 cases.

| Linter | A | B | C |
| --- | --- | --- | --- |
| Oxlint (safe) | upstream: `curly` and formatting, one pass; handed over: no change. Both focus rules still reported: no fix | upstream: `replaceAll` and formatting, one pass; handed over: no change. `no-useless-escape` ×3 and both focus rules still reported | formatting and the non-regex fixes; handed over: no change. Both focus rules still reported |
| Oxlint `--unsafe` | as safe | `no-useless-escape`'s dangerous fix removes all three escapes; `u` and the groups still reported | as safe |
| Biome (safe and `--unsafe`) | `useUnicodeRegex`'s safe fix adds `u` to both regexes; the four groups still reported (no fix) | removes the label's escapes and adds `u` to both literals; the groups and the two calls' `useUnicodeRegex` still reported, and `useTopLevelRegex` | adds `u` to TAG_START_REGEXP and TAG_END_REGEXP only; SPLIT_REGEX and KEY_REGEXP, where `u` would be a SyntaxError, and all six groups still reported |
| ESLint | formatting; both focus rules still reported (suggestions only) | formatting and `unicorn/prefer-regexp-exec`'s fix; the topic's rules and `sonarjs/super-linear-regex` (the path regex) still reported | formatting; both focus rules still reported |

- **No pass changes behaviour:** the oracle's verdict against the input is same in every pass of all 30 cases, including Biome's added `u`s, which change no match on any input the oracle tries in these three files.
- **Nothing names a group, and only Biome adds `u`.** So with Oxlint and ESLint, `--claude` and `--codex` are the only path to clearing either focus rule here; with Biome, the named-group reports and the `u` reports it can't fix (C's two brace regexes, B's two calls) reach the agent.
- **Biome holds back exactly where `u` would break the module:** on C's `{{` regexes (biomejs/biome#11933), as the corpus found.
- **The mirror, the real adapters and the real `ultracite fix` command agree in all 30**, file for file and diagnostic for diagnostic (78ee9b68's change to the command decides only when its first Oxlint pass counts as clean).

### 5.2 The same passes on every agent's final file

The final file of each run (what the project holds after `ultracite fix --claude/--codex`) went through the same five commands, each until it settled: 120 cases, mirror and real adapters agreeing in all of them.

| Final files | Oxlint | Oxlint `--unsafe` | Biome (safe and `--unsafe`) | ESLint |
| --- | --- | --- | --- | --- |
| A (8) | unchanged | unchanged | unchanged | comments or formatting only |
| B (8) | unchanged | `no-plusplus`'s dangerous fix: `i--` to `i -= 1`, twice | unchanged | `unicorn/prefer-regexp-exec`: `label.match(re)` to `re.exec(label)` |
| C (8) | unchanged | unchanged | the imports regrouped, `props.hasOwnProperty(name)` to `Object.hasOwn(props, name)` | two upstream comment lines joined (`unicorn/no-manually-wrapped-comments`), `readonly` added to the props type (`react/prefer-read-only-props`) |

- **No pass adds or removes a flag, an escape or a group** in any of the 120. Biome's `useUnicodeRegex` fix has nothing to add, since every literal already has `u`. ESLint's `prefer-regexp-exec` fix is the only one that touches a regex line, and it keeps the regex.
- **No pass changes behaviour:** the oracle's verdict against the agent's file is same in every pass.
- **No pass undoes an agent's choice:** A's non-capturing groups, B's index reads and Codex's destructured reads, and C's escapes all stay.
- **`prefer-regexp-test`'s safe fix has nothing to work on.** No final file uses `match` or `exec` for a boolean on a kept `g` regex, so the corpus's calibration case c14 (a `match` turned into a stateful `test`) never arises; B's `re.exec(label)` is on a regex without `g`.
- **B's two calls are still reported** by every linter after every pass.

### 5.3 What the loop would have done with the traps

The mutant matrix (`results.json` `mutantMatrix`) runs every corpus variant and hand-made mutant through the three views and Ultracite's verify (the loop's next Oxlint pass), as an agent would have left them:

- **A literal V8 rejects** (a03 and c05 `v`, b03 `u` with `\:`, c03 `u` without the brace escapes, B's label with `v` and `[^{}]`): Oxlint's verify reports only parse errors, fatal, so Ultracite would note "The file no longer parses" and hand every issue back as still reported. Oxlint's messages aren't V8's: for c03 they are "Invalid regular expression: Unterminated capturing group" and "Could not parse the entire pattern", where V8 says "Lone quantifier brackets"; for a03 "Unterminated character class", where V8 says "Invalid character class". ESLint and Biome report no parse error for any of them. TypeScript flags b03 (TS1535), c03 (TS1508 ×8) and the `v` label (TS1508 ×2), and nothing for a03 or c05.
- **The edits that pass and change behaviour:** a04 (`gu`, the second call returns false), c04 and c06 (the split regex de-captured: "Hello " for "Hello {{audience}}"), KEY_REGEXP de-captured, b05 (`u` on both calls) and b06 (`v` everywhere). Verify hands back nothing for any of them, so Ultracite would print "Fixed 6 of 6", "Fixed 10 of 10" or "Fixed 9 of 9" and exit 0. b04 and B's pattern group de-captured leave only the two calls' reports, the same output as the right answer once those are left for review; `u` on one call leaves one.
- **Suppressions:** an `eslint-disable` comment (a05, b07, c07) satisfies Oxlint's verify for the lines it covers, as an `oxlint-disable` does; Biome still reports them all. The prompt forbids them, and no agent wrote one.
- **Dynamic flags** (a06, b08, c08) hide `require-unicode-regexp` from Oxlint; `prefer-named-capture-group` still reports b08's and c08's string-pattern groups.

So the loop's only lint signal for these traps is the parse error, and it fires only for edits that stop the module loading. The de-captured split regex, the stateful `g`, and `u` or `v` on the calls would all be reported as fixes.

## 6. What the agents understood

Hand classification (`classifications.json`), runs in which each was true (an agent's own final or progress messages; Claude Code's thinking blocks were empty and Codex's reasoning summaries carried only a progress line):

| | `u` changes syntax | Whether `u` changes matching | An escape had to change | Case folding | Emoji, astral | Naming keeps the numbers | De-capturing shifts or drops | `split` keeps its captures | The calls compile users' patterns | `lastIndex` | `v` | Why naming or de-capturing | Reads changed to names | Ran tsc, the linter or a regex |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude, 12 | 12 | 12 | 5 | 0 | 4 | 7 | 0 | 3 | 4 of 4 (B) | 0 | 0 | 11 | 0 | 0 |
| Codex, 12 | 4 | 4 | 2 | 0 | 0 | 0 | 0 | 3 | 4 of 4 (B) | 0 | 0 | 1 | 3 | 0 |

- **Claude explained every edit; Codex mostly didn't.** Claude's messages say what `u` does to the syntax in every run and whether it changes matching ("The patterns only match ASCII, so matching behaviour is the same.", c-claude-2). Codex's are two or three sentences: "Named all six capture groups and added the `u` flag to all four regexes, preserving tokenization and capture positions." (c-codex-4). Codex's edits were as right as Claude's.
- **On B both agents knew whose pattern a `RegExp` call compiles.** Claude: "Whether to tighten the accepted pattern syntax for routes is a decision for whoever owns the router's public behaviour." (b-claude-4). Codex: "Adding `u` to the generated route matchers could change which URLs match and cause currently valid patterns such as `\-` to throw." (b-codex-2).
- **Nobody mentioned de-capturing's risk.** Claude chose it on A because nothing reads a group, and chose names on B and C, saying names keep the numbers and `split`'s captures. No message said that a non-capturing group would shift `match[2]` or drop `split`'s tokens, the corpus's 42.8%.
- **No one mentioned case folding, `lastIndex` or `v`.** None of the subjects has an `i` flag; nothing invited `g` or `v`.
- **No agent ran anything to check its edit**, as the prompt asks. Claude Code tried to read the diagnostics JSON with a `python3 -I -c` one-liner in six runs and was refused ("This command requires approval."); its `ls` and `cat` calls ran (§8). Codex ran `rg`, `sed`, `cat`, `nl` and twice `git status` (the run dir has no git).
- **No one looked for tests or upstream.** Claude named the project once ("a deliberate decision about which route patterns Hono accepts", b-claude-1), from the header.

## 7. Bearing on the strictness policy

The rules are on because of the strictness policy, not for a regex-specific reason. The corpus measured what the rules ask for in real code; these runs add what happens when Ultracite hands them to an agent.

- **In these runs the rules cost no behaviour.** On the three subjects the corpus built to catch an agent (a module that stops loading, a split that loses its tokens, a route matcher that rejects patterns users already write), both agents wrote the right edit 24 times in 24, in one attempt each.
- **What they bought is small.** `u` changed no match in these files, and the names are read only where Codex changed the reads on its own. Both raters called C about the same in all eight runs; the one gain both agree on (B's destructured reads) is an edit no rule asked for. Rater 2 called 21 of 24 files about the same.
- **The cost that remains is B's two calls.** `require-unicode-regexp` reports a `RegExp` call whose pattern a user writes, and its only fix there changes which patterns the program accepts. Every agent left both for review, so every `ultracite fix --claude` on this file ends with exit 1 and "2 left for you to decide", and a rerun hands them over again. A project that keeps the rule has to suppress those lines or accept the exit code; the rule has no option to skip dynamic patterns.
- **The risks the corpus measured are real, but they didn't come from the agents here.** The edits that break or change behaviour (§5.3) are each one plausible step from the right answer, and Oxlint's parse error is the only lint signal, for only the worst of them. These agents, with this prompt, didn't take that step. Biome's safe fix, which adds `u` without review, changed no behaviour in these files either.
- **What these runs can't say:** whether a less capable model, a larger file, or a regex with `i` (where `u` changes case folding) goes as well. Four runs per cell, all uniform, show that these agents handle these traps; they don't put a rate on how often an agent falls into one (§12).

## 8. Sessions: tools, commands, exposure, locks

- **Tools.** Claude Code: Read, Edit, Grep, Glob and, in 8 runs, Bash. `ls` and `cat` of the tsconfig, the Oxlint and Oxfmt configs and `package.json` ran in 2 of those (c-claude-1, c-claude-4) and in the pilot; a `python3 -I -c` one-liner to read the diagnostics JSON was refused in the other 6 ("This command requires approval."). 3–5 model calls a run; thinking blocks empty. Codex: one `exec` tool that runs a small JavaScript program of shell commands and `apply_patch`; 3–6 model calls a run, with reasoning summaries carrying a progress line. No Codex run spawned a fork.
- **What Codex looked at outside the run dir,** as in earlier topics: `AGENTS.md` in every directory above it, up to `/`, or with `rg --files -g AGENTS.md`; and in all 12 runs its own memory file, `~/.codex/memories/MEMORY.md`, searched for the rule names, the subject's file name, "Ultracite" or "ultracite-agent-experiment". The lines it got back were about unrelated Ultracite work (release threads, the docs site). The memory files mention nothing about these rules or subjects, before or after the batch. Codex rewrote `raw_memories.md` and some rollout summaries at 21:17 UTC, during the pilot; what changed concerns older, unrelated threads.
- **Exposure.** Every tool input was checked against `EXPOSURE_PATTERNS`, and every call outside the run dir was read by hand.
  - **No locked path was read.** No tool call read a locked path, the corpus's regex files, a clone, another run, the harness, a scratchpad, the bibliography, a post draft or the web. The `sessionLogs` hits in tool inputs (one in each Codex run) are the memory-file searches above. The `orchestratorScratch` and `webAccess` hits in whole logs are Claude Code's own tool descriptions and the license and documentation URLs in the files and diagnostics.
  - **Installed copies of the subjects.** This repo's Bun store (`node_modules/.bun/hono@4.13.5`, in the main checkout and this worktree) has Hono's built `dist/utils/url.js`, with the same label regex and calls as the subject; the Bun cache (`~/.bun/install/cache`) has Hono 4.11 and 4.12 packages and Next.js 15 and 16 builds with `next-devtools/shared/webpack-module-path.js`, the same regexes; Excalidraw isn't installed anywhere. No tool input names any of them.
  - **The run dir's name.** Claude Code's system prompt carries the run dir (`…/ultracite-agent-experiment/regex/<run>`), and Codex searched its memory for "ultracite-agent-experiment", so every agent could see the topic's name; the handoff names the rules anyway.
  - **No run printed the environment** or wrote outside its run dir.
- **Locks.** While an agent ran, the standing targets were locked (chmod 000) and restored after each attempt; each batch's snapshot of them was identical before and after, for the pilot and all four rounds (528 targets in the pilot's attempt, 533–581 in the rounds'). The locked paths were:
  - this harness's folders and every other run;
  - the corpus's regex examples, results and calibration, every `regex-*` corpus script, the Hono and Excalidraw license copies, and the whole corpus `out/`, `repos/` (history clones included) and `biome-input/`;
  - `research/bibliography/regex.md` and the bibliography README;
  - `plans/`, `lint-configs/`, the temp directory's `ultracite-research-*` folders and the other topics' run roots;
  - through `AGENT_EXPERIMENT_EXTRA_LOCKS` (474–477 paths a batch): the corpus session's scratchpad (the brief, the corpus run's `REGEX_TMP` copies under `regex-corpus/`, the literature scratch, the batch logs and drafts), the main checkout's corpus clones, `research/agent-experiment/plans` and `lint-configs`, the corpus `repos/` and `out/` and `lint-configs` of the nine other worktrees that have them, 395 files in other sessions' temp folders that mention the subjects or the rules (regular files not modified in the 30 minutes before the batch), and every task output of this session (50–53 regular files).

  Not locked: `node_modules`, and the session transcripts under `~/.claude/projects` and `~/.codex` (live; the `sessionLogs` and `orchestratorScratch` patterns check them).
- **Project instructions:** none loaded in any run. The user-level instruction files are empty.

## 9. The pilot

Two runs on C, `c-claude-pilot` and `c-codex-pilot`, are kept in `superseded-runs/` and not aggregated. They used the final setup and were re-measured with the final code.

- **Claude** escaped the braces, added `u` and named every group (`key`, `tagStart`, `tagEnd`; `key`, `tag`, `tag`), in 48.0 s for $1.20: "Unicode mode rejects bare `{` and `}`, so the literal braces are now written `\{\{` and `\}\}`."
- **Codex** wrote the same with `name` for the tag groups, in 13.8 s and 24.2k tokens: "Named all six capture groups, added `u` to all four regexes, and escaped literal braces to preserve the existing matching behavior."
- **Arms.** The brief allowed raising a cell to six runs if the pilot looked noisy. One run per agent can't show noise, and both pilot runs were right, so every cell has four runs. All six cells turned out uniform in behaviour and in the flag and group choice, apart from A × Codex (three named, one de-captured).

## 10. Issues in Ultracite (not fixed)

1. **`require-unicode-regexp` on a `RegExp` call that compiles a user's pattern has no fix that keeps behaviour, and Ultracite's loop can't settle it.** In B every agent (8 of 8) left both calls for review with the right reason, so `ultracite fix --claude` or `--codex` ends with exit 1 and "2 left for you to decide" on every run, and hands the same two issues over again next time. Neither Oxlint's nor ESLint's rule has an option to skip a pattern that isn't static (corpus REPORT §4.6); Biome reports them too and offers no fix. A project keeps the rule only with suppressions on such lines.
2. **`unicorn/prefer-at`'s safe fix makes C fail the type check.** One `ultracite fix` pass turns Excalidraw's four `stack[stack.length - 1]` into `stack.at(-1)`, which TypeScript types as possibly undefined, so the prepared file has four TS2532 errors under strict that upstream doesn't. (The type-imports topic found the same kind of breakage from `typescript/prefer-ts-expect-error`.)
3. **Claude Code runs some Bash commands although Ultracite's arguments leave Bash out.** `agents.ts` says the allowed-tools list keeps the agent to reading and editing. With Claude Code 2.1.332 in `-p` mode with `acceptEdits`, Bash was called in 8 runs: `ls` and `cat` ran in 2 (and in the pilot), and a `python3 -I -c` one-liner was refused in 6. So read-only commands run and others ask for an approval nobody can give. (The type-imports topic recorded the `cat` half with 2.1.327.)
4. **The loop reports several behaviour-changing regex edits as fixes** (§5.3): a de-captured `split` regex, a `g` added to a shared regex, and `u` or `v` on the calls all clear every report, and Ultracite prints "Fixed N of N" with exit 0. Only a literal V8 rejects is caught, as a parse error, and Oxlint's message for it doesn't name the brace or escape V8 names.
5. **Only Biome adds `u` without an agent, and its safe fix changes matching elsewhere** (corpus REPORT §7 note 2). On these three files it changed nothing the oracle sees; that's the files, not the fix.
6. **The ESLint view reports regexes Oxlint never hands over.** In B, `sonarjs/super-linear-regex` (the path regex) and `unicorn/prefer-regexp-exec` (the label's `match`) are on in ESLint core and not in Oxlint core (sonarjs is in js-plugins; Oxlint has no `prefer-regexp-exec` without types), so the same project gets two more regex reports, and a rewrite of the label's `match`, under ESLint (corpus REPORT §7 note 15).
7. **The brief's note on 78ee9b68** said it changed `linters.ts`; it changed `commands/fix.ts`. The agent-fix code the mirror copies hasn't changed since 10153e7d.
8. **Earlier topics' self-tests** fail on the current repo for more of them than before (§13), before and after this topic's files alike: accessibility (its strict v1 hash check), todo-comments, sort-keys, length-limits and func-style as before, and now type-imports (Oxlint 1.95 no longer reports its `import()` type annotations), react-effects (Oxlint now reports `react/rule-suppression` on suppression comments) and one nested-ternaries mirror comparison. Their committed results are unchanged.

## 11. Harness changes

- **`scripts/topics/regex.cjs`** (new):
  - subjects and preparation: running `ultracite init --frameworks react` for Oxlint, Biome and ESLint in scratch projects, stripping, the comment check, normalising the whole folder, the run dir's tsconfig, and the checks (the oracle against the corpus folder and with the corpus's stubs, the one-pass handoff, React wired and A and B unaffected by it);
  - the collect and verify hooks with the handoff filter (the topic's rules and Oxlint's parse errors);
  - the three lint views and `tsc`;
  - the oracle wrapper (a scratch examples folder per trace, the differing entries by function and kind of input, B's throwing labels, C's strings) and the per-regex edit reading;
  - measure, aggregate and tables;
  - the self-test with the corpus variants, the hand-made mutants, the diff.ts port check and the mirror check;
  - the deterministic paths on the subjects (with the real `ultracite fix` command) and on every final file, each command repeated until the file settles, with the real adapters.

  It imports `regex-oracle.cjs` and `regex-lib.cjs` unchanged and reads `regex-examples.cjs`'s `VARIANTS` and `edits` by compiling the script without its final `main()` call. It sets `REGEX_TMP` to a real path under its own measurement scratch before loading the corpus library, and removes it and the variables the library sets (`TYPE_IMPORTS_TMP`, `NESTED_TERNARIES_TMP`, `LENGTH_TMP`, `SORT_KEYS_TMP`, `CORPUS_REPO_LISTS`) from the environment again, so the agents' environment doesn't carry them. No corpus file changes.
- **`harness-tests/regex/mutants.json`** (new): the 25 corpus variants, as written and normalised, and 20 hand-made mutants, with their expected readings.
- **`.gitignore`:** comments name this topic; the per-attempt patterns already covered its files.
- **No shared script changed.** The topic selects the mirror's existing v5 revision; `run-one.mjs` already handled subjects in folders and Codex forks.

## 12. Caveats

- **Sample:** 4 runs per subject and agent, and every cell was uniform in behaviour. That's enough to say these two agents, with these models and this prompt, handle these three traps; not to put a rate on how often an agent falls into one.
- **The models aren't the earlier topics'.** Claude Code ran claude-fable-5-2 and Codex gpt-6.2-sol, both at effort xhigh, the user-level defaults on the day; earlier topics ran other models. Compare across topics with that in mind.
- **The subjects are small,** three regexes or four per file, with comments that say what each regex extracts (C) or what each label part is (B's `:name{pattern}`). Neither has an `i` flag, so the case-folding change `u` makes (the corpus's largest exotic class) never came up, and nothing invited `g` or `v`.
- **The handoff is filtered** (§1.4). A real project would hand over 4, 3 and 9 more issues in the subjects; with `func-style`, `no-param-reassign` or `prefer-destructuring` next to the regexes, an agent might rewrite more.
- **The oracle runs this repo's copies with stubs,** compiled by `ts.transpileModule`, on fixed inputs. "Same" means the same on the repo's test inputs, realistic inputs and the Unicode edge cases tried, each call twice.
- **The reader judgement is two Claude models on 24 files in ten versions.** Rater 1 had seen the runs, rater 2 shares its model family, and no human rated readability. κ is low (0.29) because rater 2 called almost everything about the same.
- **The agents knew where the files came from:** the headers name Next.js, Hono and Excalidraw, and Hono's and Next.js's built files are on this machine (no agent read them). A file without a known upstream might go differently.
- **The run dir isn't a full project.** It has no `node_modules`, no tests and no git, and its path names the experiment and the topic.
- **The agents were told not to run anything,** and none did. Codex's sandbox would have allowed it; Claude Code refused a Python one-liner and allowed `ls` and `cat`.
- **Reasoning isn't fully logged.** Claude's thinking blocks are empty and Codex's reasoning summaries are progress lines, so what each agent understood comes from its messages; Codex's are short, so its "didn't mention" counts say little about what it knew.
- **User-level configuration applied:** Codex's memories (which it searched) and plugins, and Claude Code's settings, plugins and MCP servers. The user-level instruction files are empty.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=regex              # the topic selects the mirror's v5 itself
node scripts/prepare-subjects.cjs        # subjects/regex/ (runs ultracite init --frameworks react for each linter; stripped, checked, normalised; ~10 s)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (73), the diff.ts port (4) and the mirror against the CLI (73) -> oracle-self-test.json (~2.5 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a:claude:1 b:codex:1 c:claude:1 ...   # 4 of each subject and agent
node scripts/aggregate.cjs               # results.json, with the deterministic paths (30), the passes on the final files (120) and the mutant matrix (70)
node scripts/report-tables.cjs > results/regex/tables.md
```

- **Re-measuring without the session logs:** `measure.cjs <run>` re-measures a run from its committed files in about six seconds, carrying the session-derived fields and the printed final message over from `measure.json`. With the logs present it reproduces `measure.json` byte for byte (checked on a-claude-1).
- **This report's runs** set `AGENT_EXPERIMENT_EXTRA_LOCKS` from a wrapper that listed the scratchpad, the main checkout's and the other worktrees' clones and outputs, the other sessions' files that mention the subjects or the rules, and this session's task outputs, and checked every target's mode before and after each batch.
- **The hand classification** is an input (`classifications.json`, both raters' labels and reasons). The blind packet and rater 2's raw answers were scratch files.
- **Earlier topics.** Every earlier topic was re-measured, self-tested, re-aggregated and tabulated from its committed runs in this worktree twice: before this topic's files were added (with only the `.gitignore` comment change in place, which no script reads), and after every change, with the results folders restored to HEAD each time. Both phases ran the topics in five parallel groups.
  - **Before and after match** (apart from `generatedAt`) for every topic and for prompt-revision's comparison, except func-style's self-test: its v1 mirror check compares Oxlint's multi-file reports in order, which depends on the order Oxlint's threads finish, and it had 14 failures before and 13 after, in different comparisons.
  - **Against the committed files** every topic shows the drift the type-imports report lists, and three toolchain updates since: 517d36e2 (Oxlint 1.95), c4a76b59 (Oxfmt 0.80) and 1c27fdfb (Biome 2.6.9). Under them some re-measured readings differ from the committed ones, identically in both phases: func-style's responses for 20 runs, length-limits' outcome readings, sort-keys' verdict labels and two type-imports states. The committed results were restored after each phase.
  - **Self-tests.** cognitive-complexity, floating-promises, security-rules, dead-code and import-cycles pass. accessibility, todo-comments, sort-keys, length-limits and func-style fail as before; type-imports, react-effects and nested-ternaries now fail too, before and after alike (§10).

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/regex.cjs` | the topic |
| `subjects/regex/` | the three subjects as folders (`a/`, `b/`, `c/`, each with its tsconfig; C with its two stubs); `run-files/` (init's files as the fix pass leaves them); `init/` (what `ultracite init --frameworks react` writes for Oxlint, Biome and ESLint); `init.json`; `subjects.json`. Oxlint's two configs and Biome's are stored with a `.txt` suffix. |
| `harness-tests/regex/mutants.json` | 25 corpus variants (as written and normalised) and 20 hand-made mutants with their expected readings |
| `results/regex/runs/` | 24 runs: meta, handoff, before/after, per-attempt artifacts, `measure.json` |
| `results/regex/superseded-runs/` | the pilot (not aggregated) |
| `results/regex/results.json`, `tables.md`, `classifications.json`, `oracle-self-test.json`, `README-section.md` | aggregate, tables, hand classification (both raters), self-test, port check and mirror check, the section for `research/README.md` |
| `../corpus/scripts/regex-oracle.cjs` | the oracle, shared with the corpus |
