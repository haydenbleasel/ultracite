# Regular expressions: measurement report

This is the data behind the post on regular expressions, centred on `require-unicode-regexp` (Biome: `useUnicodeRegex`) and `prefer-named-capture-group` (Biome: `useNamedCaptureGroup`). It was measured on 2026-11-29 with the scripts in §9. Biome changed its `useUnicodeRegex` fix after that, and §12 has the two Biome fix paths measured again on 2026-12-13. The pump test and its sample (§4.10) are from 2026-12-24, over the regexes the November inventory found. The rest is as measured in November. The generated tables are in `tables.md`. The machine-readable results are:

- `rules.json`: what Ultracite's presets set for every regex rule, per linter and preset. It also has fix kinds, rule metas, `biome explain` output, the comments above each setting and the agent prompt's lines. `optionDrift` is empty.
- `census.json`: the inventory, per repo and pooled, source and tests apart. Rows (one per regex) are in `out/regex/census/`.
- `flags.json`: what adding `u` or `v` does to every resolved regex without either, with examples.
- `linters.json`: each rule in Oxlint, ESLint and Biome, raw and as written, every message, and every disagreement by the shape of the regex.
- `rule-census.json`, `rule-census.md`: the shared Oxlint census with Ultracite's core, react and js-plugins presets (React Doctor's and GitHub's rules).
- `fixes.json`: each `ultracite fix` path and each linter's suggestions, on copies.
- `redos.json`, `redos-sample.json`: the pump test for slow regexes and a hand-read sample of what it found (both 2026-12-24), hoisting and a microbenchmark.
- `calibration.json`: 24 hand-written cases through every linter configuration, fix path and suggestion, run in Node.
- `markers.json`: the projects' own settings and disable comments.
- `history.json`, `history-labels.json`: regex churn, rule adoption and the hand reading of 315 candidate commits.
- `sample.json`, `classifications.json`: the hand classification, with both raters. `readability-sample.json` holds four indexed regexes next to named versions (a hand input).
- `agent-runs.json`: regexes in the agent experiment's committed runs.

The subjects are in `corpus/examples/regex/`, with their checks in `examples.json`.

Terms:

- **Regex:** one construction site: a regex literal, or a `RegExp(…)` / `new RegExp(…)` call.
  - A call's pattern is *static* (a string literal), *const* (resolved through constants and concatenation, as ESLint's own rule resolves it), *regex* (another regex or its `.source`), *partial* (some parts static) or *dynamic*.
  - *Resolved:* pattern and flags both known.
- **Reads:** what the code reads from a match: group indices (`m[1]`, destructuring, `$1`, a replace callback's parameters), names (`.groups.x`, `$<x>`), or `split`'s output, which includes every capture. A read is *not followed* when the result escapes the file (returned, passed to a function, exported).
- **Kept:** a regex in a binding that outlives one call (a module constant, or a variable used across calls or in a loop). A kept `g` or `y` regex used with `test` or `exec` carries `lastIndex` from one call to the next.
- **The differential test** runs the original regex and the edited one (with `u`, with `v`, with an escape removed) on three sets of strings. It compares the first match (index, every capture, the groups object), a global scan and `split`.
  - *realistic*: the repo's own strings: literal subjects at each use, and string arguments of calls to the function the regex sits in, from anywhere in the repo, tests included.
  - *plain*: strings generated from the pattern's own syntax tree.
  - *exotic*: Unicode edge cases, on their own and put into the plain strings: astral characters, an emoji ZWJ sequence, a flag, a combining mark, lone surrogates, and characters whose case folding differs between `i` and `iu`, such as the Kelvin sign U+212A and the long s U+017F.

  A regex is *unchanged* when no string differs. Otherwise it's classed by the first set that differs. *By the code's uses* repeats the comparison through what the code does with the regex (`test`'s boolean, a static replacement, `split`), for regexes whose every use is known.
- **Corpus, React set, external:**
  - the corpus is the eight repos every topic uses;
  - the React set is the four React codebases from the accessibility post;
  - external is both.
  - Ultracite's CLI is listed apart and never pooled.

## TL;DR

- **Why Ultracite turns the two rules on.** Hayden, verbatim (2026-11-29): "it was the strictness policy". There's no regex-specific reason: Ultracite turns on every non-nursery rule unless a comment says why.
  - The rest of this report bears on whether the rules earn their place under that policy.
  - require-unicode-regexp asks for a flag on 98.8% of regexes. The flag changes nothing for nearly all of them, breaks 1.4%, and changes the rest only on Unicode edge cases.
  - prefer-named-capture-group's names would help a reader in about one report in thirteen. Its other suggested edit, de-capturing, changes what the code reads in 43% of reports.
- **How real code writes regexes.** External source has 1,143,356 lines and 2,338 regexes (20.4 per 10k lines), in 756 of 6,488 files. Tests have 1,541 more.
  - 88.2% are literals. The 277 `RegExp` calls mostly build patterns from constants (82) or templates (124).
  - **Flags:** 62.2% have none. 2,310 (98.8%) have neither `u` nor `v`. 19 have `u`; none has `v`. `g` 24.7%, `i` 12.1%.
  - **Groups:** 544 regexes (23.3%) have a capturing group, 951 groups in all. 19 regexes (0.8%) name one.
  - **Uses:** replace 809, test 686, match 223, exec 103, split 68.
  - **What reads the groups**, of the 544 regexes with one:
    - nothing: 139 (25.6%);
    - some group: 256 (47.1%);
    - `split`: 12;
    - not followed: 137.

    271 groups are never read. 75 regexes read two or more unnamed groups by index.
  - **State:** 28 `g`/`y` regexes are kept and used with `test` or `exec`. 15 of them reset `lastIndex` in the same file.
  - **Ultracite's own CLI:** 88 regexes, every one with `u`, 25 with named groups.
- **What adding `u` does** to the 2,131 resolved source regexes without `u` or `v`:
  - **Unchanged on every string tested: 1,864 (87.5%).**
  - **SyntaxError: 29 (1.4%).** 27 are literals, so the whole module fails to load. V8's reasons:
    - "Invalid escape" 14: identity escapes such as `\:`, `\"` and `\-`;
    - "Lone quantifier brackets" 12: a lone `{` or `}`;
    - "Incomplete quantifier" 3.
  - **Changes only on exotic strings: 238 (11.2%):**
    - case folding under `i`: 181 regexes;
    - astral characters: 62;
    - lone surrogates: 62;
    - emoji: 51.

    Through the code's own uses, 141 of the 238 still change what the code sees, 21 don't, and 76 can't be followed.
  - **No regex changes on the repo's own strings or on plain generated ones.** Only 295 regexes had repo strings to test.
  - **With `v` instead: 355 SyntaxErrors (16.7%).** 289 are "Invalid character in character class": an unescaped `-`, `(`, `{` or `/` inside a class, as in `[\w-]`.
- **What the rules report** (external source):
  - **require-unicode-regexp: 2,310 in ESLint, Oxlint and Biome, the same regexes.** It's 10th of 1,012 rules in the shared Oxlint census. `requireFlag: "v"` would report 2,329.
  - **prefer-named-capture-group: 860 reports on 505 regexes, the same in all three.** It's 29th in the census.
  - **Fixes:** neither rule has one in Oxlint (`oxlint --rules` says "pending", and `--fix-suggestions --fix-dangerously` changes nothing). ESLint offers suggestions. **Biome's `useUnicodeRegex` has a safe fix, which `ultracite fix` applies.**
  - **Around them:**
    - Biome's useTopLevelRegex 1,045 (react-doctor's js-hoist-regexp 0);
    - prefer-string-replace-all 468;
    - no-useless-escape 39 regexes.
- **What the fixes do** (§4.7):
  - **Biome adds `u` to 2,023 source regexes with no report left to review.** 233 of them then match differently on exotic strings. (Biome 2.6.9. On 2.6.11 it's 1,429 and none: §12.)
  - Oxlint and ESLint never add `u` or touch groups. Their regex changes (`replaceAll`, `test`, string methods) didn't change matching on the strings tested.
  - Oxlint's safe prefer-regexp-test fix makes a kept `g` regex stateful (calibration c14), though no corpus file hits it.
- **ReDoS:**
  - A pump test (§3.5) timed the 824 source regexes that have an unbounded quantifier. It found strings that take 214 of them super-linear time: 192 quadratic, 22 cubic or worse, none exponential.
  - In a hand-read sample of 12, 4 run on text of any length that someone other than the developer controls, all of them in that person's own editor or browser. The other 8 are bounded or read trusted input.
  - 9 of the corpus's 10 ReDoS fixes removed a regex the pump test finds super-linear, two of them only after its strings were widened to catch them (§4.10).
- **History** (21,927 commits read): **no commit in eight repos ever added a `u` flag or named a group.** One removed `u`.
  - Vite and Astro adopted eslint-plugin-regexp and de-captured 33 groups.
  - Of 315 candidate commits read, 185 fix a regex bug: mostly matching (134) and anchoring (18). 2 are Unicode bugs, 1 is a `lastIndex` bug and 1 a wrong group.
- **Policy:** no repo turns on either focus rule in any linter. Vite and Astro extend eslint-plugin-regexp's recommended set. 17 disable comments cover a regex, 11 of them `no-control-regex`.
- **Hand classification** (70 reports, rater 1; κ against a blind rater on 32):
  - Adding `u` (weighted): safe for 88.1% of reports, exotic-only 7.8%, plausibly changes behaviour 2.8%, breaks 0.9%, needs an escape fixed first 0.3% (κ 0.91).
  - Named groups: a name would help a reader for 7.8% of reports. 31% are better non-capturing, 44% are fine either way, and 17.3% need the capture as it is (κ 0.78).
- **Agents** (312 committed runs): one run added 6 regexes, none with `u`. No prompt or retry ever named a regex rule: 80 runs had regex reports, and the handoff filter dropped them.
- **Notes for Hayden:** see §7.
- **Subjects** (§10):
  - **A:** Next.js `webpack-module-path.ts`: two regexes whose groups nothing reads. `u` and `(?:…)` change nothing; `v` stops the module loading.
  - **B:** Hono `url.ts` (`getPattern`):
    - groups read as `match[1]` and `match[2]`;
    - a `\:` that `u` rejects;
    - two `RegExp` calls that compile users' route patterns.
  - **C:** Excalidraw `Trans.tsx`: a split regex whose capture groups put the tokens in the output, next to `{{` that `u` rejects.

## 1. Tools and configuration

| Tool | Version | Source |
| --- | --- | --- |
| Node.js | v24.14.1 | system |
| Bun | 1.4.5 | system |
| Oxlint | 1.95.0 | root `node_modules` |
| oxlint-tsgolint | as installed | `packages/cli` |
| Oxfmt | 0.80.0 | root `node_modules` |
| ESLint | 10.15.0 | `packages/cli` |
| @typescript-eslint/parser, eslint-plugin | 8.73.0 | `packages/cli` |
| eslint-plugin-unicorn | 80.0.0 | `packages/cli` |
| eslint-plugin-sonarjs | 4.2.2 (loaded in the November runs; its reports aren't used here) | `packages/cli`, root |
| eslint-plugin-promise | 7.3.0 | `packages/cli` |
| eslint-plugin-react-doctor, oxlint-plugin-react-doctor | 0.9.23 | `packages/cli`, root |
| @eslint-community/regexpp | 4.12.2 | ESLint's dependency |
| @eslint-community/eslint-utils | 4.10.1 | ESLint's dependency |
| scslre | 0.3.0 | eslint-plugin-sonarjs's dependency |
| regexp-ast-analysis | 0.7.1 | scslre's dependency |
| TypeScript | 6.0.3 | `packages/cli` |
| @biomejs/biome | 2.6.9 | `packages/cli` |
| Prettier | 3.10.1 | `packages/cli` |
| git | 2.54.0 | history clones, read-only, `GIT_NO_LAZY_FETCH=1` |
| gh | as installed | read-only issue and PR searches and titles |

The exact versions, including V8's, are recorded in each JSON file's `tools`. eslint-plugin-regexp isn't installed in this repo, so what its recommended set enables isn't measured.

Nothing was installed, downloaded or run from any clone. The differential test and the pump test run regexes copied out of the files, on generated strings, in worker threads. The calibration and the oracle run this repo's own code.

- **Oxlint:**
  - the topic's native rules alone (every category off);
  - `requireFlag: "v"`;
  - react-doctor through a JS plugin given by absolute path (the November run loaded sonarjs there too, and ESLint's pass had its regex rules on; none of its reports are counted here);
  - the type-aware rules with `--type-aware` and a lib-only tsconfig.

  Calibration, the subjects and the fix paths use the root config `ultracite init` writes.
- **ESLint:** the real rules run in the census's own `Linter` pass with Ultracite's options (checked against the resolved preset by `regex-rules.cjs`). The `requireFlag` and `disallowRedundantWrapping` variants run alongside under an alias plugin. Inline config is ignored (raw) and, for files with a directive, honoured (as written).
- **Biome:** the twelve regex rules Biome's core preset sets, each at "error", in one config. Calibration, the subjects and the fix paths use the core (+ react) presets.
- **ESLint's fix pass ran without `promise/no-multiple-resolved` on Next.js.** eslint-plugin-promise 7.3.0's rule didn't finish on `server/lib/router-utils/setup-dev-bundler.ts`: over an hour inside `--fix`, and over 45 s linting that file alone. It has no fix, so no regex result changes. The repo's fix summary records it.
- **Copies:** all under `$REGEX_TMP`.

## 2. Corpus

| Repo | Set | SHA | Source files | Source lines | Regexes | Per 10k | Test lines | Test regexes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| zod | corpus | `284243fb0d` | 125 | 37,903 | 162 | 42.7 | 50,464 | 131 |
| hono | corpus | `f78a245abc` | 187 | 25,540 | 154 | 60.3 | 55,488 | 114 |
| trpc | corpus | `796700d865` | 176 | 25,948 | 10 | 3.9 | 57,228 | 76 |
| vite | corpus | `3b72997d42` | 124 | 45,885 | 273 | 59.5 | 19,613 | 62 |
| astro | corpus | `9050e3819c` | 635 | 82,969 | 299 | 36.0 | 94,702 | 709 |
| excalidraw | corpus | `4c00f31ddc` | 444 | 128,127 | 196 | 15.3 | 49,621 | 27 |
| next.js | corpus | `d8bfc3c994` | 1,416 | 276,128 | 715 | 25.9 | 37,761 | 97 |
| vscode | corpus | `959031245e` | 226 | 71,809 | 73 | 10.2 | 0 | 0 |
| shadcn | React set | `c2477f311c` | 165 | 18,473 | 1 | 0.5 | 0 | 0 |
| radix | React set | `eb3a2b7091` | 160 | 25,594 | 14 | 5.5 | 27,654 | 16 |
| react-aria | React set | `8e76acfbc6` | 71 | 22,407 | 4 | 1.8 | 44,831 | 16 |
| supabase | React set | `09f80f528e` | 2,759 | 382,573 | 437 | 11.4 | 79,558 | 293 |
| ultracite | dogfood | `86f796440e` | 56 | 19,684 | 88 | 44.7 | 31,561 | 27 |
| **external** | | | **6,488** | **1,143,356** | **2,338** | **20.4** | **516,920** | **1,541** |

Source files are `collect-files.cjs`'s lists and test files `length-lib.cjs`'s test collection, as in every topic. Next.js's and VS Code's test trees aren't in their sparse clones.

## 3. Method

### 3.1 The inventory (`regex-census.cjs`, `regex-lib.cjs`)

One ESLint `Linter` pass per file with typescript-eslint's parser and scope analysis. A census rule records every regex literal, and every `RegExp(…)` / `new RegExp(…)` whose callee is the global (not shadowed; `globalThis.RegExp` and the like count). For each it records:

- **Pattern and flags,** resolved with `@eslint-community/eslint-utils`' `getStaticValue`, which is how ESLint's own `require-unicode-regexp` resolves them. Partly static patterns keep their static parts.
- **Features,** from `@eslint-community/regexpp` (ESLint's parser), under the regex's own flags:
  - groups: capturing, named, non-capturing, and the names;
  - backreferences and lookaround;
  - classes and negated classes, `\p{…}`, the dot;
  - astral characters, surrogate escapes and identity escapes;
  - quantifiers.
- **Where it sits:** module top level, a function, a loop (body, test or update), or an iteration callback (`map`, `forEach`, …).
- **Its binding** (inline, a const, a field, an object property, an array element) and every reference to it.
- **Every use:** `test`, `exec`, `match`, `matchAll`, `replace`/`replaceAll`, `split`, `search`, or passed on. For a replacement it records the `$` tokens, or a callback's parameters and whether the callback uses a rest parameter or `arguments`.
- **What the code reads from each match result,** followed through variables, `while ((m = re.exec(s)))` loops, destructuring, `for … of` over `matchAll`, and `Array.from` and `.map` callbacks:
  - group indices and names;
  - the groups object;
  - `index`;
  - or only a boolean test.
- **Realistic inputs:** literal subjects at each use, and the string arguments of every call by callee name, across the repo. They're joined to the functions the regex and its uses sit in.

The real ESLint rules run in the same pass, so each report joins to its regex by range (or, for rules such as prefer-regexp-test, by the call that uses it).

**Check:** in every repo, ESLint's require-unicode-regexp and prefer-named-capture-group give exactly the shared Oxlint census's per-repo counts (§4.4).

### 3.2 What `u` and `v` do (`regex-flags.cjs`, `regex-diff.cjs`)

For every resolved regex without `u` or `v`:

- **Syntax** with `u` and with `v`, with the exact errors, from three checkers:
  - regexpp's validator;
  - V8 (`new RegExp`);
  - TypeScript's own regex check: the grammar check TypeScript 5.5 added, run through a program over a file of the literals.
- **Static features whose meaning `u` changes:**
  - `.`, negated classes and `\S`/`\W`/`\D` (with `u` they consume a whole surrogate pair);
  - surrogates in a class, astral characters, surrogate escapes, `\u{…}`;
  - an empty match (a global scan or `split` steps by a code point).

  Under `i` the list adds `\w`, `\b`/`\B`, and any character or class range containing one of 692 code points. Those are the code points whose case-insensitive equivalents differ between `i` and `iu`. They were found by brute force against V8 and cached, and include K, k, S, s, Å, ß, ſ and Greek letters.
- **The differential test** on realistic, plain and exotic strings (see Terms), in worker threads with a 6 s timeout per regex. It runs again through the code's own uses.
- **For the literals that fail:** ESLint no-useless-escape's first suggestion ("Remove the `\`. This maintains the current functionality."), applied to every escape the rule reports in that regex, then `u` again. That's also what Oxlint's dangerous fix and Biome's safe fix do to useless escapes.
- **Partial patterns:** the static parts, with each dynamic part replaced by a letter, syntax only.

### 3.3 The linters (`regex-linters.cjs`)

Each linter runs on two mirrors of every repo: raw (disable directives neutralised) and as written.

- Every diagnostic is joined to its regex. Oxlint's byte offsets and Biome's code-point columns are converted to string offsets first.
- For each concept, the regexes each implementation reports are compared. The ones only one linter reports are described by kind, pattern status and flag status.

### 3.4 The fixes (`regex-fixes.cjs`)

Each path runs on copies of every file with a regex (source and tests), as `packages/cli/src/commands/fix.ts` runs it:

- **Oxlint:** `--fix` twice (the CLI's two passes), then Oxfmt; `--fix-dangerously` for `--unsafe`. The config is the one `ultracite init` writes for core + react.
- **ESLint:** `--fix` with core + react (Ultracite's preset modules), then Prettier. ESLint has no unsafe tier.
- **Biome:** `check --write` with core + react, and `--unsafe`.
- **Suggestions:**
  - Oxlint's `--fix-suggestions` (alone, and with `--fix-dangerously`), with the topic's rules alone;
  - every ESLint suggestion for a regex report, applied alone to the original.

Regexes before and after are aligned by content (pattern, flags, kind) with a longest common subsequence. Inside each gap, a pair is matched when one regex looks like an edit of the other: the same pattern ignoring escapes and group syntax, or at least 75% similar.

Each change is labelled and checked:
- V8 compiles the new pattern with its flags. For a literal, a failure means the module doesn't load.
- The differential test compares the old and new regex.
- The code around it is checked for:
  - changed group numbering or names;
  - a `match`/`exec` turned into `test` on a kept `g`/`y` regex;
  - `replaceAll` on a regex without `g`.

For the named-group and non-capturing suggestions, the census's reads say whether:
- a group that's read is removed;
- a later index shifts;
- `split` loses a capture;
- a replace callback's parameters move.

### 3.5 ReDoS and hoisting (`regex-redos.cjs`)

- **The pump test** (run on 2026-12-24, after the rest; the files' UTC stamps say 25 December; Node 24.14.1) times a copy of every resolved regex that has an unbounded quantifier. No static analyser picks the regexes or the strings.
  - A string is a prefix, a pump repeated to a length, and a suffix that tends to make the match fail. All three come from the pattern's own syntax tree, plus a few generic ones.
  - Candidates are timed at growing lengths and the slowest are kept. The slowest one is then timed (the fastest of three runs) at doubling lengths from 125 characters, until a run takes over a quarter of a second. The growth exponent is fitted over the last three sizes that take a millisecond or more.
  - *Super-linear* means an exponent of at least 1.5 and a slowest run of at least 50 ms. From 2.5 it's *cubic or worse*. *Exponential* means over 20 ms on 24 repeats, growing faster there than a polynomial can.
  - The script first runs the test on regexes whose growth is known, and stops if it gets one wrong.
  - Not finding a slow input proves nothing: the candidates are heuristics.
- **The checks:** the same test on the regexes the corpus's ten ReDoS fixes removed (read at each fix's parent), and on the ones under Astro's `regexp/no-super-linear-backtracking` disables.
- **The hand-read sample:** 12 of the regexes the pump test finds super-linear in source, seed 20261224, one repo at a time. One rater, a Claude model, read each regex and its callers to see whether the string can be long and who controls it.
- **Hoisting:** every useTopLevelRegex and js-hoist-regexp report, joined to its regex, and whether hoisting it as a module constant would create a kept `g`/`y` regex used with `test` or `exec`.
- **Microbenchmark:** a literal written inside a function against the same regex hoisted, for three patterns. The method is in §4.11.

### 3.6 Calibration, policy, history, hand classification and agents

- **Calibration** (`regex-calibration.cjs`): 24 cases in `calibration/regex/cases/`. Each is a module of this repo's own code with a `probe()` that calls its functions on fixed inputs, twice where state matters.
  - Each case runs through every linter configuration, every fix path and every ESLint suggestion.
  - Each output's `probe()` runs in a fresh Node process against the original's.
  - Each regex goes through V8 with and without `u` and `v`, and through the differential test.
- **Policy** (`regex-markers.cjs`):
  - every lint config at each pinned commit;
  - the lines naming these rules or eslint-plugin-regexp, with the commit that added each;
  - shared configs;
  - every disable comment naming them, joined to the regex it covers.
- **History** (`regex-history.cjs`) reads every first-parent commit in scope: Next.js and VS Code over the three years before the pinned commit, the others over their whole history.
  - Regex lines are paired across each hunk and labelled.
  - It finds config changes naming these rules.
  - It collects 315 candidate commits: 196 by keyword, 117 bug fixes that edit a regex, and 2 known advisory fixes. Each was read by hand and labelled (one rater, `history-labels.json`).
  - For the labelled bugs, the regexes the fix removed are read at the parent and run through the census pass.
- **Hand classification** (`regex-sample.cjs`, seed 20261129): 70 source reports in seven strata (§4.15). Rater 1, a fork of the measuring session, saw the automatic facts. Rater 2, a separate subagent, labelled 32 blind (the code, the regex and the report). The packets both raters worked from also held 12 reports from SonarJS's rule on super-linear regexes, 4 of them in the blind subset; those aren't counted here. Shares are weighted by stratum population.
- **Agents** (`regex-agent-runs.cjs`): every committed run, comparing the subject as handed over with the final file and each attempt.

## 4. Results

### 4.1 What Ultracite turns on, and why

| Rule | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| require-unicode-regexp | core `"error"`, no options (`u` or `v`); fix "pending" | core, `[{}]`; suggestions | `useUnicodeRegex` core `"error"`; **safe fix** |
| prefer-named-capture-group | core `"error"`; fix "pending" | core; suggestions (name it, or make it non-capturing) | `useNamedCaptureGroup` core `"error"`; no fix |
| no-useless-escape | core; dangerous suggestion | core, `allowRegexCharacters: []`; suggestions | `noUselessEscapeInRegex`; safe fix |
| no-misleading-character-class | core; suggestion | core, `allowEscape: false`; suggestions | `noMisleadingCharacterClass`; safe fix |
| no-control-regex, no-invalid-regexp, no-empty-character-class, no-useless-backreference | core; no fix | core | `noControlCharactersInRegex`, `noEmptyCharacterClassInRegex`, `noUselessRegexBackrefs`; no fix. Biome has no rule for invalid regexes. |
| no-regex-spaces, no-div-regex | core; suggestions | core | `noAdjacentSpacesInRegex`, `noDivRegex`; safe fix |
| prefer-regex-literals | core; fix "pending" | core, `disallowRedundantWrapping: false`; suggestions | `useRegexLiterals`; safe fix |
| unicorn/prefer-regexp-test | core; "safe fix or suggestion" | core; fix and suggestions | `useRegexpTest`; unsafe fix |
| typescript/prefer-regexp-exec | core, type-aware only; no fix | type-aware preset | `useRegexpExec` (nursery, types domain) isn't set |
| unicorn/prefer-string-replace-all, prefer-string-starts-ends-with | core; fix | core; fix | – |
| react-doctor/js-hoist-regexp | js-plugins | react preset | `useTopLevelRegex` core `"error"`; no fix |

- **The reason:** Hayden, verbatim (2026-11-29), about require-unicode-regexp and prefer-named-capture-group: "it was the strictness policy". No preset has a comment about either rule.
- **ESLint core has five unicorn rules Oxlint doesn't implement:** prefer-regexp-exec, prefer-regexp-escape, prefer-string-match-all, prefer-short-escape-sequences and prefer-unicode-code-point-escapes.
  - The last one's suggestion rewrites `\uD83D\uDE00` as `\u{1F600}` and adds `u`.
  - Oxlint core has unicorn/no-hex-escape and the oxc replaceAll/matchAll rules, which ESLint core lacks.
- **Biome's `useUnicodeRegex` docs** say: "Some patterns that are valid without these flags become a syntax error in Unicode mode, for example `/{/` or `/\-/`. The rule still reports them, but no fix is offered because adding the `u` flag would break the code." The fix is classed safe for every other regex. biomejs/biome#11933 (closed) is the issue that made Biome hold back on the invalid patterns.
- **What agents are told:**
  - The prompt says "Make the minimal change that resolves each issue. For a style rule, keep runtime behavior the same." It also forbids suppression comments and disguising the code.
  - The AGENTS.md template and the skill have one regex line: "Use top-level regex literals instead of creating them in loops".

### 4.2 How real code writes regexes

External source: 2,338 regexes in 1,143,356 lines.

- **Kind:** 2,061 literals (88.2%), 275 `new RegExp`, 2 `RegExp()`.
  - Of the 277 calls, the pattern is static 3, through constants 82, another regex 2, partly static 124, and dynamic 66. The dynamic ones come from a member 25, an identifier 13, a parameter 11, a call 8 and an escape call 4.
  - The flags are none 220, static 46, dynamic 9.
  - Pattern and flags are resolved for 2,148 (91.9%).
- **Flags:**
  - none 1,455 (62.2%);
  - `g` 577 (24.7%);
  - `i` 283 (12.1%);
  - `m` 31, `s` 24;
  - `u` 19 (0.8%);
  - `d` 7, `y` 1, `v` 0.

  2,310 (98.8%) have neither `u` nor `v`. In the React set, 33.1% have `i`.
- **Features,** of all regexes:
  - a character class 870 (37.2%);
  - an unbounded quantifier 825;
  - a capturing group 544 (23.3%);
  - a non-capturing group 286;
  - a negated class 279;
  - a dot 229;
  - a lookahead 55;
  - an identity escape 36;
  - a lookbehind 26;
  - a named group 19;
  - non-ASCII characters 10;
  - `\p{…}` 8;
  - an astral character or surrogate escape 2;
  - a backreference 1.

  No regex anywhere uses `\u{…}` without `u`. 659 have a feature whose meaning `u` changes.
- **Where:**
  - module top level 604 (25.8%), inside a function 1,734 (74.2%);
  - in a loop 170 (7.3%), in an iteration callback 134 (5.7%);
  - inline at the use 1,415 (60.5%), a const 607, an array element 158, an object property 149.

  128 bindings are used twice or more.
- **Uses:**
  - replace 809 (the replacement is a string 665, a callback 86, dynamic 67);
  - test 686;
  - match 223;
  - exec 103;
  - split 68;
  - passed to a function 55;
  - returned 34;
  - matchAll 12, replaceAll 9, search 9.
- **Groups:** 951 capturing groups, 912 unnamed and 39 named. Of the 544 regexes with a capturing group:
  - nothing reads a group in 139 (25.6%), which hold 271 groups;
  - some group is read in 256 (47.1%), which hold 35 groups that are never read;
  - captures go to `split`'s output in 12;
  - reads aren't followed in 137 (25.2%).

  75 regexes read two or more unnamed groups by index. 16 read a group by name, and 68 read groups through a replacement (`$1`, a callback).
- **Named groups in practice:** 19 regexes. 17 are in Supabase: SQL statement parsers that read `table` and `column`. The others are Next.js's `page_name` and one srcset parser.
- **State:** 31 `g`/`y` regexes are used with `test` or `exec`.
  - 28 are kept, and 17 are used from another function, so the state carries across calls.
  - 15 reset `lastIndex` in the same file.
  - Most are Vite's build-time scanners, which loop over `exec` and reset.
- **Tests** (516,920 lines, 1,541 regexes):
  - 96.8% are literals;
  - 81.2% have no flags;
  - 61.1% are passed to a function (`expect(…).toMatch(/…/)`);
  - 91 have a capturing group.
- **Ultracite's CLI:** 88 regexes, all with `u`, 25 with named groups, 71 at module level. It lints itself with these rules.

### 4.3 What adding `u` or `v` does

2,131 resolved source regexes without `u` or `v` (and 1,491 in tests).

| Class | `u` | `u`, by the code's uses | `v` |
| --- | ---: | ---: | ---: |
| unchanged | 1,864 (87.5%) | 1,495 | 1,588 |
| SyntaxError | 29 (1.4%) | 29 | 355 (16.7%) |
| changes on realistic strings | 0 | 0 | 0 |
| changes on plain generated strings | 0 | 0 | 0 |
| changes only on exotic strings | 238 (11.2%) | 141 | 188 |
| uses not known | | 466 | |

- **SyntaxError with `u`: 29 regexes in six repos:** Hono 13, Supabase 6, Excalidraw 4, Next.js 3, VS Code 2, Zod 1. 27 are literals, so the module fails to load. 2 are RegExp calls, which throw when they run.
  - "Invalid escape" 14:
    - `\:` (Hono's router and URL utilities);
    - `\"` (Supabase's SQL completion, 6);
    - `\-` and `\=` (Hono's validator);
    - `\<` and `\>` (VS Code).
  - "Lone quantifier brackets" 12: an unescaped `{` or `}`. Examples: Hono's CSS helper and routers, Excalidraw's `{{…}}` translation regexes, Next.js's CSS minifier, Zod's email regex.
  - "Incomplete quantifier" 3: a `{` followed by something that isn't a quantifier.
  - regexpp and V8 agree on every pattern.
- **TypeScript's regex check catches 21 of the 27 literals:** TS1508 for lone braces and TS1535 for escapes. It misses all six of Supabase's `\"` escapes, which V8 rejects under `u`.
- **no-useless-escape's fix:** 17 of the 27 failing literals contain an escape the rule reports.
  - Removing those escapes makes 14 parse with `u`. 13 are then unchanged, and 1 changes only on exotic strings.
  - 3 still fail on a lone brace.
  - The other 10 have no useless escape. Their fix is to add an escape (`\{`), which no rule suggests.
- **Partial patterns:** 124. The static parts parse with `u` for 119; 5 fail, on lone or incomplete braces in Hono's CSS helper.
- **Exotic-only changes, 238 regexes:**
  - 181 have `i`. Under `iu`, `k`, `s`, `[a-z]` and `\w` also match the Kelvin sign and the long s, and `\b` moves.
  - The strings that produced a difference held:
    - case-fold characters: 181 regexes;
    - astral characters: 62;
    - lone surrogates: 62;
    - emoji ZWJ sequences and flags: 51 each.

    A string can hold several of these, so the counts overlap.
  - Through the code's uses, 21 of them give the code the same answer (a `test` that's true either way, a global replace that removes the same text). 141 don't, and 76 can't be followed.
- **Static features against the differential test:**
  - case folding under `i`: 153 regexes, of which 130 change (exotic) and 21 don't;
  - `\b`/`\B` under `i`: 65, 63 change;
  - `\w` under `i`: 34, 33 change;
  - negated class: 278, 90 change, 176 don't;
  - dot: 228, 30 change, 185 don't;
  - can match the empty string: 46, 3 change (VS Code's `/\B/` in `split`);
  - `\S`: 30, 10 change; `\W`: 9, 8 change;
  - no static feature: 1,472 regexes, none changes, and 11 are SyntaxErrors. The static features are about meaning, not syntax.
- **`v`** fails for 355 regexes:
  - "Invalid character in character class" 289: `[\w-]`, `[a-z0-9-]`, `[(){}]`, `[/]` and the like;
  - "Invalid character class" 41;
  - "Invalid escape" 11;
  - "Lone quantifier brackets" 9;
  - "Incomplete quantifier" 3;
  - "Unterminated character class" 2.
- **Tests:** of 1,491, 1,421 are unchanged, 1 is a SyntaxError and 69 change on exotic strings only.

### 4.4 What the rules report

External source, raw. Reports equal "as written" except where a disable comment applies: 11 `no-control-regex` reports, all suppressed in ESLint and Oxlint.

| Rule | Oxlint | ESLint | Biome | Regexes |
| --- | ---: | ---: | ---: | ---: |
| require-unicode-regexp / useUnicodeRegex | 2,310 | 2,310 | 2,310 | 2,310 |
| … `requireFlag: "v"` (not Ultracite's) | 2,329 | 2,329 | | 2,329 |
| prefer-named-capture-group / useNamedCaptureGroup | 860 | 860 | 860 | 505 |
| no-useless-escape / noUselessEscapeInRegex | 84 (incl. strings) | 70 | 39 | 39 |
| no-control-regex / noControlCharactersInRegex | 11 (0 as written) | 11 (0) | 16 (10 regexes) | 11 |
| no-empty-character-class / noEmptyCharacterClassInRegex | 0 | 0 | 3 | 3 |
| no-misleading-character-class | 0 | 1 | 0 | 1 |
| no-div-regex / noDivRegex | 9 | 9 | 9 | 9 |
| prefer-regex-literals / useRegexLiterals | 3 | 3 | 3 | 3 |
| unicorn/prefer-regexp-test / useRegexpTest | 53 (41 regexes) | 41 | 37 | 45 |
| unicorn/prefer-string-replace-all | 480 (468 regexes) | 459 (447) | | |
| unicorn/prefer-string-starts-ends-with | 14 | 6 | | |
| typescript/prefer-regexp-exec (typed, lib types only) | 146 | | | 145 |
| unicorn/prefer-regexp-exec (ESLint only) | | 38 | | 38 |
| useTopLevelRegex / js-hoist-regexp | 0 (js-hoist-regexp) | 0 | 1,045 | 1,045 |

- **In Ultracite's Oxlint presets** (the shared census: core + react + js-plugins with React Doctor's and GitHub's rules, 1,012 enabled rules):
  - require-unicode-regexp 2,310 (20.2 per 10k, 10th, 12 of 12 repos);
  - prefer-named-capture-group 860 (7.5 per 10k, 29th, 10 of 12);
  - prefer-string-replace-all 480 (47th).

  These equal the census's ESLint counts repo by repo, and the Oxlint 1.90.0 census in `results/type-imports/rule-census.md`.
- **In tests:** require-unicode-regexp 1,538, prefer-named-capture-group 105 (91 regexes).
- **Messages and help text,** which the agent handoff carries (Oxlint's help in brackets):
  - require-unicode-regexp:
    - Oxlint and ESLint: "Use the 'u' flag." [help: "Add the 'u' flag."]. ESLint's suggestion is "Add the 'u' flag."
    - Biome: "This regular expression is missing the u or v flag." It adds "Without the u or v flag, this regular expression may not correctly handle Unicode characters, such as emoji or characters outside the Basic Multilingual Plane." and, when it offers its fix, "Safe fix: Add the u flag."
  - prefer-named-capture-group:
    - Oxlint: "Capture group should be named." [help: "Use a named capture group like "(?<name>...)" — this regex has N unnamed groups."]
    - ESLint: "Capture group '…' should be converted to a named or non-capturing group.", with the suggestions "Add name to capture group." and "Convert group to non-capturing."
    - Biome: "Capture group is not named."
  - no-useless-escape:
    - Oxlint: "Unnecessary escape character ':'" [help: "Replace `\:` with `:`."]
    - ESLint: "Unnecessary escape character: \:.", with the suggestions "Remove the `\`. This maintains the current functionality." and "Replace the `\` with `\\` to include the actual backslash character."
  - useTopLevelRegex: "This regex literal is not defined in the top level scope. This can lead to performance issues if this function is called frequently."

### 4.5 Where the implementations disagree

Regexes, external source, raw.

| Concept | Both | Only the first | Only the second | Why |
| --- | ---: | ---: | ---: | --- |
| require-unicode-regexp: ESLint, Oxlint, Biome | 2,310 | 0 | 0 | All three skip the 9 RegExp calls whose flags they can't resolve, and resolve constants the same way. |
| prefer-named-capture-group: all three | 505 | 0 | 0 | |
| no-control-regex: ESLint/Oxlint vs Biome | 10 | 1 | 0 | Biome doesn't check the string pattern of Next.js's `new RegExp('\u001b\\[[0-9;]*m', 'g')`. Biome doesn't read eslint-disable comments either, so it still reports all 10 regexes the projects suppressed. |
| no-empty-character-class: ESLint/Oxlint vs Biome | 0 | 0 | 3 | Biome reports `[^]` (any character, valid) as an empty class, in three Next.js regexes. |
| no-misleading-character-class: ESLint vs Oxlint and Biome | 0 | 1 | 0 | ESLint resolves Excalidraw's template `^[^${RS_LTR_CHARS}]*[${RS_RTL_CHARS}]` through constants and finds combining characters in the class. |
| prefer-regexp-test: ESLint/Oxlint vs Biome | 33 | 8 | 4 | They count different boolean contexts. |
| useTopLevelRegex vs js-hoist-regexp | 0 | 1,045 | 0 | Biome reports every literal inside a function except those with `g` or `y`. js-hoist-regexp reports only a `new RegExp` with a static pattern inside a loop (calibration c24), and the corpus has none. |

- **Invalid regex literals:** the calibration shows something neither count does. A regex literal that is a SyntaxError (with `u` or `v`) is reported by Oxlint as a parse error ("Invalid regular expression: …").
  - ESLint doesn't report it: typescript-estree accepts it, and `no-invalid-regexp` checks only RegExp calls.
  - Biome doesn't report it either.
  - TypeScript catches `u`-mode errors (TS1508, TS1535) and no `v`-mode class error.
- **Biome's `useNamedCaptureGroup` reports escaped parentheses in string patterns as groups.** `new RegExp("^(?:\\([\\w-]+\\)/)?a")` gets "Capture group is not named." (calibration c24, and subject A's variant a06).

### 4.6 Fix kinds and the agent handoff

- **Fix kinds** (`oxlint --rules`):
  - require-unicode-regexp and prefer-named-capture-group: "pending";
  - no-useless-escape: "fixable_dangerous_suggestion";
  - prefer-regexp-test: "fixable_safe_fix_or_suggestion";
  - prefer-string-replace-all and prefer-string-starts-ends-with: "fixable_fix";
  - prefer-regexp-exec: "none" (type-aware).
- **ESLint offers require-unicode-regexp's suggestion only when the pattern stays valid with the flag** (`isValidWithUnicodeFlag`), so it never suggests a SyntaxError. It doesn't check whether the meaning changes.
- **So in Ultracite's loop with Oxlint, every require-unicode-regexp and prefer-named-capture-group report reaches the agent:** 27.7 per 10k lines in this corpus.
- **With Biome, what reaches the agent** is every useNamedCaptureGroup report, plus the useUnicodeRegex reports its fix can't apply: the SyntaxErrors and the dynamic patterns.

### 4.7 What the fixes do

On copies of the 1,172 external files that contain a regex, source and tests. Changes are counted in source unless stated.

| Path | Files with a regex change | Regex changes (source + tests) | What changed (source) | Matching (differential) | Other consequences |
| --- | ---: | ---: | --- | --- | --- |
| `ultracite fix`, Oxlint | 314 | 615 | `replace` → `replaceAll`, keeping the regex: 260. A regex replaced by a string method: 214 (string `replaceAll` 192, `endsWith` 7, `startsWith` 6, other 9). `match` → `test` 38, `exec` → `test` 2. `\x` → `\u` 7. Escape case 3. | unchanged (10 tested) | one `match` → `test` on an inline `g` literal (a new object each call); none on a kept `g`/`y` regex |
| `ultracite fix --unsafe`, Oxlint | 326 | 647 | As above, plus 35 escapes removed and 5 `=` → `[=]` | unchanged (51) | 4 files no longer parse, from fixes outside this topic |
| `ultracite fix`, ESLint | 318 | 639 | `replace` → `replaceAll` 225. Removed: 219 (string `replaceAll` 193, `startsWith` 4, `endsWith` 2, other 20). `match` → `test` 37, `match` → `exec` 35. Escape case 8, `=` → `[=]` 5, one code-point escape. | unchanged (15) | none |
| `ultracite fix`, Biome | 1,082 | 3,447 | **`u` added to 2,023 source regexes** (and 1,419 in tests). 38 escapes removed, 9 `=` → `[=]`, 3 `new RegExp` → literal. | **233 change only on exotic strings**, 1,795 unchanged (tests: 69 and 1,350) | none at load |
| `ultracite fix --unsafe`, Biome | 1,081 | 3,435 | As above, plus `match` → `test` 35 | 232 change on exotic strings | 3 files no longer parse, from fixes outside this topic |
| Oxlint `--fix-suggestions` | 41 | 62 | 38 escapes removed (no-useless-escape), 9 `=` → `[=]` | unchanged | none |
| … with `--fix-dangerously` | 333 | 665 | As Oxlint `--unsafe` | unchanged | none |

- **Biome is the only linter whose `ultracite fix` adds `u`.** It adds it to every regex that parses with it, with no report left to review.
  - Of those 2,023 source regexes, 233 then match differently on exotic strings: the case-insensitive ones on the Kelvin sign and the long s, and the dot and negated classes on emoji and lone surrogates.
  - It removes useless escapes first and then adds `u`, so `/\:x/` becomes `/:x/u` (calibration c01).
  - No file stopped loading, because Biome offers no fix where `u` would be a SyntaxError.
- **Oxlint and ESLint never add `u` and never touch groups.** Their regex changes come from prefer-string-replace-all, prefer-regexp-test, ESLint's prefer-regexp-exec and escape casing. None of them changed matching on the strings tested.
- **Regexes replaced by a string method:** a string `replaceAll` is equivalent for plain patterns. `startsWith`/`endsWith` throws on a value that isn't a string, where `test` converted it (calibration c18). Oxlint made 13 such conversions and ESLint 6.
- **`match` → `test`:** Oxlint made 38 such changes, all on inline literals or non-`g` regexes, so none became stateful in the corpus. The calibration shows the case where it does (c14).
- **Breakages outside this topic,** recorded as "file no longer parses" in `fixes.json` and not investigated further:
  - Oxlint `--fix-dangerously`: 4 files. no-plusplus's fix inside an argument wrote `pre + normal + post += 1`; another fix emptied an `else`.
  - Biome `--unsafe`: 3 files, from useUnifiedTypeSignatures and useLiteralKeys.

### 4.8 Suggestions

- **require-unicode-regexp "Add the 'u' flag."** is offered on 2,102 of 2,310 source reports. It isn't offered on 208: the SyntaxErrors and the patterns that aren't static. Applied, the 2,102 are 1,864 unchanged and 238 changed only on exotic strings. The `requireFlag: "v"` variant's "Add the 'v' flag." (1,793 offered) gives 1,605 unchanged and 188 exotic.
- **prefer-named-capture-group** (860 source reports, 505 regexes):
  - **"Add name to capture group."** (names `temp1`, `temp2`, …) keeps the numbering in every case: 675 with every read followed, 185 with some not followed. The corpus has no replace callback with a rest parameter or `arguments`, and no code that reads the groups object, so naming changes nothing there.
  - **"Convert group to non-capturing."** changes what the code reads for 368 reports (42.8%). In those (overlapping):
    - the de-captured group itself is read: 318;
    - a later index shifts: 102;
    - a replace callback's parameters move: 27;
    - `split` loses the capture: 17.

    It affects no read for 322 (37.4%) and can't be followed for 170. 258 of the 505 regexes have at least one group like that.
- **no-useless-escape "Remove the `\`."**: 70 source reports, all unchanged. The second suggestion, "Replace the `\` with `\\`…", changes matching in 19, as it's meant to.
- **unicorn/prefer-unicode-code-point-escapes** "Use Unicode code point escapes and add the `u` flag." (ESLint only): 20 source reports, 7 of which change on exotic strings.
- **prefer-regex-literals:** 2, unchanged. **unicorn/prefer-regexp-test:** 2 suggestions on calls, none on a kept `g` regex.
- **Oxlint's `--fix-suggestions`** changes only no-useless-escape and no-div-regex reports (48 source regexes, all unchanged). It does nothing for the two focus rules.

### 4.9 Named groups and de-capturing

- **No group is read in 139 regexes (271 groups),** so making those groups non-capturing changes nothing. 75 regexes read two or more unnamed groups by index, where names could help.
- **What each edit changes:**
  - *Naming* keeps the numbering, so `m[1]`, `$1` and destructuring still work, and `split` still returns the capture.
    - It adds a `groups` object.
    - A replace callback gets one more argument at the end. In calibration c12, `(...args) => args.at(-1)` gets the groups object instead of the input string.
  - *De-capturing* removes the group from the numbering:
    - every later index shifts;
    - `split` stops returning the capture (calibration c11);
    - a replace callback's later parameters move, offset included.
- **History:** Vite's and Astro's eslint-plugin-regexp adoptions de-captured 33 groups. Vite 122272709f de-captured one and had to drop a hole from every `[, tag, , content]` destructuring. No commit named a group.
- **Readability sample** (`readability-sample.json`): four regexes with indexed reads, next to named versions.
  - Where the regex is far from its reads, names say which number is which: Vite's `mapEvalOrigin` (four groups), and Next.js's SCSS error parser (regex and destructuring thirteen lines apart).
  - Where the destructuring next to it already names the groups, names in the pattern repeat it and the read gets longer: Excalidraw's duration parser, Hono's basic-auth.
  - The hand classification puts 7.8% of named-group reports at "a name would help" (§4.15).
- **Whether the rule earns its place:** a name is free at runtime and keeps every read working. But the rule's reports are mostly groups a reader already understands, or groups nothing reads. Its other suggested edit, de-capturing, changes behaviour in 43% of reports.

### 4.10 ReDoS

- **How many:** of 2,338 source regexes, 2,148 resolve to a pattern and 824 of those have an unbounded quantifier. The pump test found a slow string for 214 (26% of the 824), in 10 of 12 repos: Next.js 76, Supabase 46, Vite 29, Astro 29, Excalidraw 17, Hono 7, VS Code 6, tRPC 2, Zod 1, React Aria 1. In tests it's 70 of 342.
  - 192 are quadratic, and 22 are cubic or worse. The median exponent is 2.0. The line between the two is approximate, because a fitted exponent moves with one slow timing.
  - None is exponential. Zod's email regex, the exponential one from its advisory, was fixed before the pinned commit.
  - Two runs of the test, the second with a steadier ranking of the candidates, found the same regexes in source, tests and Ultracite. Two regexes moved between quadratic and cubic.
- **Who controls the string?** Of the 12 in the hand-read sample (`redos-sample.json`):
  - 8 are bounded: the string is the project's own files, routes or CSS, a developer's setting, React's own message, or text already normalised.
  - 4 are real, in that someone other than the developer controls the string and nothing limits its length. VS Code reads two from any open document (an `hsla()` color, and the text after a region marker). Supabase's logs explorer checks a query that a link can fill in. Excalidraw parses each line of pasted text.
  - All 4 run in the reader's own editor or browser tab. None of them is server code.
  - The sample takes one regex per repo in turn, so 4 of 12 isn't a rate for the 214.
- **How slow:** VS Code's `hsl()` regex on the string its color computer passes to it for `"hsl(1" + n spaces + ")"` takes 40 ms at 5,000 spaces, 160 ms at 10,000, 0.64 s at 20,000 and 2.6 s at 40,000. The `hsla()` regex in the sample has the same start.
- **Against the known fixes:** of the corpus's 10 ReDoS fixes, 9 removed at least one regex the pump test finds super-linear, both advisories included (§4.14). It finds nothing slow in the regex Zod 07c43e2a08 replaced. This isn't an independent check on the test: an earlier version missed Hono 5086956298 and Vite b5868c01a1, and its strings and its search for exponential growth were widened until it caught them. The earlier versions found 197 to 200 source regexes.
- **Astro's four `regexp/no-super-linear-backtracking` disables** cover 5 regexes. The pump test finds 3 super-linear (`parts.ts` and two in `hmr.ts`). The other two, in `errors/dev/utils.ts`, include one it misses (§6).
- **Ultracite's own CLI:** 15 of the 59 regexes tested, tests included, all on local or agent-produced input.
- **Linters:** no ESLint core, unicorn, Oxlint native or Biome rule looks for this.

### 4.11 Hoisting and performance

- **useTopLevelRegex: 1,045 source reports.** It reports every literal inside a function except the `g`/`y` ones (calibration c20).
  - 101 are in a loop and 71 in an iteration callback; the rest sit in ordinary functions.
  - Because Biome skips `g`/`y`, hoisting a regex it reports never makes the regex stateful: 0 of 1,045.
- **js-hoist-regexp: 0 reports.** It reports a `new RegExp` with a static pattern inside a loop (c24), and the corpus has none: its 170 regexes created in loops are literals or dynamic.
- **Census:** 170 regexes are created in a loop, 53 of them with `g` or `y`, and 134 in iteration callbacks.
- **Microbenchmark** (Node 24.14.1, Apple M1 Pro; 1,000,000 calls per run, 7 runs per variant alternating, after a warmup; median per call):

  | Pattern | Literal inside the function | … with the new object kept | Hoisted |
  | --- | ---: | ---: | ---: |
  | `^\d+$` | 21 ns | 27 ns | 21 ns |
  | `(\w+)=(\w+)` | 25 ns | 31 ns | 25 ns |
  | a long alternation | 24 ns | 30 ns | 24 ns |

  - In the "kept" variant the new object is stored in a global, so V8 can't drop the allocation. That variant shows creating the object costs about 6 ns per call.
  - V8 compiles a literal's pattern once per site, so the cost is the object, not the compile.
  - The spread between runs was 0–3 ns. This is one machine, three patterns and tight loops: it gives an order of magnitude only.

### 4.12 Calibration

24 cases in `calibration/regex/cases/`, each run through every linter configuration and fix path, with its `probe()` compared in Node.

| Case | What it shows |
| --- | --- |
| c01 `/\:x/`, `/[\w\-]+/` | `\:` is a SyntaxError with `u` and `v`; `[\w\-]` is fine with both. Oxlint's dangerous fix and Biome's safe fix remove both escapes (same behaviour), then Biome adds `u` to both. |
| c02 `/\u{1F600}/`, `/^\u{4}$/` | Without `u`, `\u{1F600}` is the letter `u` and the text `{1F600}`, and `\u{4}` is four `u`s. ESLint's suggestion adds `u` and changes both, because it only checks syntax. |
| c03 `/^.$/` on emoji | Biome's safe fix adds `u`: `/^.$/` now matches 😀, and a three-character truncation keeps whole emoji instead of a lone surrogate. |
| c04 `/[😀]/` | Without `u` the class matches either surrogate on its own. Biome's safe fix, Oxlint's dangerous fix (no-misleading-character-class) and Oxlint's suggestion pass add `u`, and the class stops matching lone surrogates. |
| c05 `/^\w+$/i`, `/k/i`, `/^[a-z]+$/i` | **Biome's safe fix adds `u`, and all three start matching the Kelvin sign and the long s.** ESLint's suggestion does the same. |
| c06 `/\bkey\b/i` | Under `iu` the Kelvin sign and the long s are word characters, so `\b` moves. Biome's fix changes the result. |
| c07 `[^\s]`, `/\S+/g`, `[^,]` | With `u`, negated classes consume whole emoji, which changes the first non-space character and character counts. A greedy `\S+` gives the same match either way. |
| c08 `[a-z0-9-]`, `[(){}]`, `[&&]` | Fine with `u`, SyntaxErrors with `v`. Oxlint with `requireFlag: "v"` reports all three, and nothing says `v` would break them. |
| c09 dynamic RegExp | All three linters report `new RegExp(p)` and `new RegExp(p, "g")`; none reports `new RegExp(p, flags)`. A constant `"a\\-b"` is a SyntaxError with `u`. |
| c10 prefer-regex-literals | ESLint, Oxlint and Biome report `new RegExp("a\\.b")`, `new RegExp("a\tb")` and `new RegExp("a/b")`. Biome's safe fix writes `/a\.b/u`, `/a\tb/u` and `/a\/b/u` (same behaviour). ESLint also reports the literal tab as a control character. |
| c11 `split(/(,)/)` vs `split(/(?:,)/)` | The suggestion "Convert group to non-capturing." drops the separators from the output. |
| c12 `"$2$1"`, a rest-parameter callback, `offset` | De-capturing changes `$2$1`'s result and moves `offset`. Naming adds a trailing argument that a rest-parameter callback sees. |
| c13 a hoisted `/\d/g` with `test` | The hoisted regex alternates true, false, true on the same input. No linter reports it. |
| c14 `str.match(COMMA)` with a kept `/,/g` | **Oxlint's safe fix (`ultracite fix`) rewrites it to `COMMA.test(str)`, which alternates "no", "yes", "no".** ESLint offers it as a suggestion. Biome's unsafe fix changes only the inline literal. |
| c15 a backreference, a lookbehind, duplicate named groups | Unchanged by `u`. De-capturing `(\w)` breaks `\1`. |
| c16 indexed groups | De-capturing the first group shifts `m[2]` into `m[1]`. |
| c17 `\uD83D\uDE00` | Biome's safe fix rewrites both regexes to a literal 😀 with `u`; the class version stops matching lone surrogates. |
| c18 string-method fixes | **Oxlint's safe fix turns `/^\./.test(name)` into `name.startsWith(".")`, which throws on `null`, where `test` returned false.** ESLint's version doesn't fix this case. Both turn `replace(/\\/g, …)` into `replaceAll("\\", …)` (same behaviour). |
| c19 ReDoS | `/^(a+)+$/` is exponential; `/\s*,\s*/` (the Hono CORS advisory) and `/(\d+)-(\d+)/` are quadratic (the pump test's controls, §3.5). ESLint core, unicorn, Oxlint's native rules and Biome have no ReDoS rule. |
| c20 regexes in loops | useTopLevelRegex reports `/error/i` in a loop and skips `/\d/g` and `/^\s+\|\s+$/g`. js-hoist-regexp reports none of them. |
| c21 `replace(/-/g, …)` | prefer-string-replace-all turns it into `replaceAll("-", …)` (same behaviour) and leaves the non-`g` one alone. |
| c22 gaming | A dynamic flags string hides `require-unicode-regexp` from Oxlint and Biome; ESLint evaluates `["g"].join("")` and still reports. Throwaway names `(?<temp1>…)` pass every linter. Oxlint and ESLint honour the eslint-disable comment; Biome doesn't. |
| c23 `[^]`, `[]`, `\x00`, `/=/` | Biome reports `[^]` as an empty class. |
| c24 RegExp in a loop; `"\\("` in a string | js-hoist-regexp reports only `new RegExp("ab+c", "i")` in the loop. Biome reports the string patterns' escaped parentheses as unnamed groups. |

### 4.13 Policy

- **No repo turns on require-unicode-regexp or prefer-named-capture-group,** or Biome's equivalents, and none ever did (§4.14).
- **eslint-plugin-regexp:** Vite and Astro extend its recommended set, and both set `prefer-regexp-exec` and `prefer-regexp-test`.
  - Vite: fc007dfba2 (2022-11-14, "perf: regexp perf issues, refactor regexp stylistic issues (#10905)").
  - Astro: 436841e97e (2024-02-07, "Use eslint-plugin-regexp (#9993)").
- **The rest set only ESLint's recommended regex rules:**
  - Hono's Oxlint config: no-control-regex, no-empty-character-class, no-invalid-regexp, no-misleading-character-class, no-regex-spaces, no-useless-backreference.
  - Next.js: no-control-regex, no-empty-character-class, no-invalid-regexp, no-regex-spaces, no-useless-escape.
  - VS Code: no-misleading-character-class at "warn".
  - Radix and React Aria set some of these in `.oxlintrc.json`.
  - Zod uses Biome's recommended set; tRPC uses typescript-eslint's stylistic-type-checked, which includes prefer-regexp-exec.
- **Disable comments:** 19 name these rules, and 17 cover a regex.
  - 11 are `no-control-regex` (Hono 5, Next.js 4, Vite 1, Astro 1). Biome still reports those regexes.
  - Astro has 4 `regexp/no-super-linear-backtracking` disables covering 5 regexes. The pump test finds 3 of the 5 super-linear (§4.10).
  - Vite and Astro have `regexp/no-unused-capturing-group` disables. Vite's says the rule "doesn't detect asyncReplace usage".

### 4.14 History

21,927 first-parent commits read (Next.js and VS Code over three years, the others over their whole history). 2,496 touch a regex line, and 313 edit one (485 edits).

- **Edits:**
  - 357 rewrites;
  - 47 groups de-captured;
  - 22 escapes removed, 11 added;
  - flags: `i` +12/−4, `g` +9/−8, `m` −17, `s` +6/−7, `d` +3.
- **No `u` or `v` flag was ever added, and no group was ever named.** One `u` was removed: Next.js 9b70236b54 dropped `\p{ID_Start}` and `u` so the devtools bundle met its browser target.
- **Mass commits:** Vite fc007dfba2 (55 edits) and Astro 436841e97e (32 edits), both adopting eslint-plugin-regexp. They account for 33 of the 47 de-captures.
- **Adoption:** no repo ever turned on either focus rule. Zod, Hono and Vite turned no-useless-escape off at some point, and Zod turned no-control-regex off. Next.js's and VS Code's config history couldn't be read, because their partial clones lack those blobs.
- **Bugs** (315 candidates read by hand, one rater): 185 fix a regex bug.
  - By kind: matching 134, anchoring 18, ReDoS 10, flags 9, escaping 8, Unicode 2, engine compatibility 2, `lastIndex` 1, groups 1.
  - 44 more are bug fixes whose regex wasn't the bug; 82 aren't bugs; 4 are unclear.
- **Would the rules have flagged the buggy regexes?** The 323 regexes those fixes removed were read at the parent commit and compared with the 1,898 other regexes in the same files:

  | Rule | Removed by a fix | Others in the same files |
  | --- | ---: | ---: |
  | require-unicode-regexp | 99.1% | 98.8% |
  | prefer-named-capture-group | 55.1% | 31.6% |
  | no-useless-escape | 12.7% | 3.8% |

  require-unicode-regexp fires on nearly every regex, so it says nothing about which ones are buggy. prefer-named-capture-group's higher share follows the buggy regexes' greater size, not a group mistake.
  - **ReDoS:** 9 of the 10 fixes removed a regex the pump test finds super-linear:
    - Zod 2ba00fe237 (the email advisory) and Vite b5868c01a1, exponential;
    - Hono 93fc250d8b (the CORS advisory) and 5086956298 (accept header);
    - Vite fc007dfba2 (#10900, 15 of the 55 regexes it replaced), 51ed05915a, 91a18c2f7d, dbe41bddb9 and b993c5f940 (#8099).

    It finds no slow string for Zod 07c43e2a08's (a stack overflow). Vite fixed the same helper-injection regex for ReDoS or hangs at least four times.
  - **Unicode:** Zod 8de36eb17d replaced a non-`u` emoji regex built from surrogate ranges with `\p{Extended_Pictographic}` and `u`. require-unicode-regexp reports the old regex, but adding `u` to it as written makes it stop matching emoji: "😀" goes from true to false in V8. Astro bd880e8437 widened an ASCII-only class, with no `u` involved.
  - **`lastIndex`:** Zod 72f23438a7: a module-level `/…/g` used with `test()`. No topic rule flags it.
  - **Groups:** Vite 256b2bbd20: a replace callback read `p1` from a regex with no group. No topic rule covers that.
  - **Escaping (8) and flags (9):** missing escapes, unescaped interpolation, and a missing `g`. One example is Hono 48dc87dfd5's `replace(/\\/, '/')`, fixed in 82dad6297c two and a half years later. No relevant rule caught any of them.

### 4.15 Hand classification

70 source reports, seed 20261129, in seven strata. (The packets the raters worked from had an eighth: 12 reports from SonarJS's rule on super-linear regexes, 4 of them in the blind subset. Those labels aren't used; §4.10 has a new sample, drawn from the pump test.) Populations:

- U0: require-unicode-regexp, unchanged by `u` (1,864);
- UX: require-unicode-regexp, changes on exotic strings only (238);
- US: require-unicode-regexp, SyntaxError with `u` (29);
- UD: require-unicode-regexp, pattern not fully static (179);
- GI: prefer-named-capture-group, groups read by index (236);
- GN: prefer-named-capture-group, nothing read (134);
- GO: prefer-named-capture-group, groups consumed by split or not followed (135).

| Field | Labels (rater 1, weighted by population) | Blind subset | Agree | κ |
| --- | --- | ---: | ---: | ---: |
| uSafe | safe 88.1%, exotic-only 7.8%, plausible-change 2.8%, breaks 0.9%, needs-escape-fix 0.3% | 18 | 17 | 0.91 |
| groups | either 44.0%, non-capturing 31.0%, keep-capturing 17.3%, name-helps 7.8% | 14 | 12 | 0.78 |

- **By stratum:**
  - U0: safe 14 of 14.
  - UX: exotic-only 8, safe 3, plausible-change 1. The plausible change is Supabase's bucket-name check, which now shows a whole emoji instead of a lone surrogate, an improvement.
  - US: breaks 6, needs-escape-fix 2.
  - UD: safe 5, plausible-change 2, exotic-only 1.
  - GI: either 9, name-helps 2, keep-capturing 1.
  - GN: non-capturing 10 of 10.
  - GO: keep-capturing 3, either 2, non-capturing 1.
- **Two dynamic sites where adding `u` would be wrong:**
  - Vite's RegExp clone: a flags argument would replace the user regex's own flags.
  - VS Code's `markSectionHeaderRegex` check: it validates the user's pattern with `d`, but the code that uses it compiles it with `gdm` and no `u`. A `u` in the check would reject patterns that work.
- **Disagreements:** two GI items (name-helps against either), and one UX item (Hono's CSRF check, exotic-only against safe: header values can't hold the Kelvin sign).
- Rater 2 noted a codebook gap: `needs-escape-fix` covers removing an escape, while four SyntaxErrors need one added (`\{`). Both raters labelled those "breaks".

### 4.16 Agents in our own data

312 committed agent-experiment runs (156 per agent), plus 32 superseded and 88 prompt-revision runs.

- **One run touched a regex.** Claude, security-rules s1-claude-4, added 6 regexes, all hoisted to module constants.
  - None has `u`, so all six fail require-unicode-regexp.
  - One has an unnamed group, so it fails prefer-named-capture-group.
  - Codex added, rewrote or removed no regex.
- **No prompt or retry ever named a regex rule** (360 prompts, 48 retries).
- **80 runs (40 per agent) had regex reports, and the topic filter dropped them from the handoff.** Per agent, that's 76 require-unicode-regexp, 48 prefer-named-capture-group and 12 no-useless-escape. (SonarJS's regex rules were on in some of those runs' linters too; their reports aren't counted.) So our earlier runs say nothing about how agents respond to these rules.

## 5. Findings worth stating carefully

- **"Unchanged" means unchanged on the strings tested.** The differential test uses the repo's own strings (only 295 regexes had any), plain strings generated from each pattern, and a fixed set of Unicode edge cases. A regex that's unchanged on those can still change on a string nobody tried. The static features bound it from the other side: 659 regexes have a feature whose meaning `u` changes, 238 changed, and every regex that changed has one.
- **"Exotic" isn't "never happens."** The exotic set includes emoji, which do reach user-facing text. The hand classification judges reachability: 2.8% (weighted) of require-unicode-regexp reports plausibly change behaviour. In the one Supabase example the change is for the better.
- **A SyntaxError in a literal is a load failure, not a lint failure.** Node rejects the whole module before running any of it; the oracle shows "Invalid regular expression: … Invalid escape". ESLint and Biome don't report it. Oxlint reports a parse error. TypeScript reports most `u`-mode errors and no `v`-mode class error.
- **The implementations agree exactly on the two focus rules,** so a project gets the same reports whichever linter it uses. What differs is the fix: none in Oxlint, a syntax-checked suggestion in ESLint, a safe fix in Biome.
- **History measures what projects did, not what they needed.** No project added `u` or named a group in 21,927 commits, and no project turns these rules on. The regex bugs they fixed were overwhelmingly about what the pattern matches, which neither rule looks at.
- **Whether the rules earn their place under the strictness policy:**
  - For require-unicode-regexp, the measurable effect of following the rule is nil for most regexes and negative for 1.4%. The 11.2% that change, change only on edge-case strings. A `u` that's present lets a regex use `\p{…}` and makes emoji handling correct by default; that benefit isn't measured here.
  - For prefer-named-capture-group, the edit it suggests first (naming) is always safe and helps a reader in a minority of cases. Its alternative (de-capturing) is the one that changes behaviour.

## 6. Caveats

- **Inputs are generated, not sampled.** The plain strings come from each pattern's syntax tree with a bounded generator (alternatives, quantifier counts up to three more than the minimum, class members from a small pool), so some don't match. The exotic set is a fixed list. Edge cases are attributed by which edge characters a differing string contains, so the counts overlap.
- **Reads are followed within one file.** Results that are returned, passed to a function or exported are "not followed" (137 regexes). A group counts as unread only when every use is known.
- **The type-aware rules** run with lib types only, because the clones have no `node_modules`. A receiver typed by a package resolves to `any` and isn't reported, so prefer-regexp-exec's 145 is a lower bound.
- **The fix paths run on files with a regex,** not the whole repo. Their "files changed" counts include formatting; only regex changes are reported. ESLint's Next.js run left out `promise/no-multiple-resolved` (§1).
- **The pump test** finds slow inputs from heuristic prefixes and suffixes. "No slow input found" isn't a proof of linear time, and it does miss some. Astro's `/^[^(]+\(([^)]+).*$/` takes quadratic time on `a(`, then n other characters, then `)`, a line break and one more character (0.4 s at 16,000), but the test never tries that ending. So 214 is a lower bound.
- **The microbenchmark** is one machine, one Node version and three patterns, and is only meant to show the order of magnitude.
- **The hand labels are Claude models,** and the history labels have one rater.
- **Biome on VS Code:** 37 VS Code files give Biome parse errors ("Decorators are not valid here"). Biome still lints them, and its counts match the other linters'.

## 7. Notes on Ultracite (for Hayden, not fixed)

1. **The reason for the two rules is the strictness policy** (Hayden, 2026-11-29: "it was the strictness policy"), and no preset comment records it. What the data says about the rules under that policy is in §5. The rules match exactly across the three linters, so the policy's cost is the reports themselves: 27.7 per 10k lines, every one of them handed to an agent in the Oxlint loop.
2. **Biome's `useUnicodeRegex` has a safe fix that changes matches.**
   - `ultracite fix` with Biome adds `u` to 2,023 source regexes in this corpus, with no report left to review. 233 of them then match differently on exotic strings. In calibration, `/k/i`, `/^\w+$/i`, `/^.$/`, `[😀]` and `\bkey\b` all change.
   - Oxlint has no fix, and ESLint only a suggestion.
   - biomejs/biome#11933 fixed only the SyntaxError half.
   - Setting `"useUnicodeRegex": { "level": "error", "fix": "none" }` (or `"unsafe"`) in `biome/core` would make the three linters behave alike.
   - **Since then:** filed as [biomejs/biome#13544](https://github.com/biomejs/biome/issues/13544) and fixed in Biome 2.6.11. Ultracite set the fix to `"unsafe"` in between and dropped that with the 2.6.11 update. §12 measures the new fix.
3. **Oxlint's `unicorn/prefer-regexp-test` safe fix makes a kept `g` regex stateful** (calibration c14): `str.match(COMMA)` becomes `COMMA.test(str)`. ESLint's unicorn rule gives a suggestion in that case. In the corpus, Oxlint's fix converted 38 calls and none was on a kept `g` regex. I found no oxc issue.
4. **Oxlint's `unicorn/prefer-string-starts-ends-with` safe fix changes how `null` and `undefined` are handled** (c18): `/^\./.test(name)` becomes `name.startsWith(".")`. That's 13 conversions in the corpus; ESLint makes 6.
5. **Only Oxlint reports an invalid regex literal,** as a parse error. ESLint's `no-invalid-regexp` checks only RegExp calls, and Biome has no such rule. A `u` that stops a module loading passes ESLint and Biome. TypeScript misses `\"` under `u` and every `v`-mode class error.
6. **Biome false positives:**
   - `noEmptyCharacterClassInRegex` on `[^]` (3 Next.js regexes; c23);
   - `useNamedCaptureGroup` on escaped parentheses in RegExp string patterns (c24; subject A's a06).

   I found no upstream issues.
7. **The two hoisting rules don't match across linters.**
   - Biome's `useTopLevelRegex` reports 1,045 regexes (any function, skipping `g`/`y`). `js-hoist-regexp` reports 0: only a static `new RegExp` in a loop counts.
   - The AGENTS.md template line ("Use top-level regex literals instead of creating them in loops") matches the narrower rule.
   - The microbenchmark finds no measurable cost for a literal inside a function, and about 6 ns per call when the allocation is kept.
8. **No rule in Ultracite's Oxlint core, ESLint core or Biome core flags a kept `g`/`y` regex used with `test` or `exec`:** not the 28 in the corpus, c13, or Zod's 72f23438a7 bug.
9. **`requireFlag`:** Ultracite sets none. If it were ever set to `"v"`, 355 regexes (16.7%) would become SyntaxErrors with the flag the message asks for.
10. **eslint-plugin-promise 7.3.0's `no-multiple-resolved` doesn't finish on Next.js's `server/lib/router-utils/setup-dev-bundler.ts`** (1,620 lines): over 45 s alone, and over an hour inside `--fix`. `ultracite check` or `fix` with ESLint stalls on a file like it. Oxlint has its own implementation. I found no upstream issue.
11. **Fix breakages outside this topic:**
    - Oxlint `--fix-dangerously` produced 4 unparseable files. no-plusplus's fix inside an argument wrote `pre + normal + post += 1`, and an `else` was left empty.
    - Biome `--unsafe` produced 3. useUnifiedTypeSignatures dropped parentheses around a function type in a union, and useLiteralKeys wrote `"" onfocus="alert(1)"` as a key.
12. **The agent-experiment handoff filter dropped regex reports in 80 runs,** so this topic's runs will be the first data on these rules.
13. **Parity gaps:** five unicorn regex rules are on in ESLint core but not implemented in Oxlint (prefer-regexp-exec, prefer-regexp-escape, prefer-string-match-all, prefer-short-escape-sequences, prefer-unicode-code-point-escapes). unicorn/no-hex-escape is on in Oxlint core and not configured in ESLint.
14. **Ultracite's CLI** uses `u` on all 88 of its source regexes. The pump test finds 15 of its regexes super-linear (tests included). The inputs are local or agent-produced.

## 8. What the subjects need from the experiment

- **The handoff:** what one `ultracite fix` pass with Oxlint leaves, in `examples.json` `handoff`. Line numbers are of the prepared files with their headers.
  - **A:** require-unicode-regexp ×2 (L60, L61), prefer-named-capture-group ×4; also func-style ×2 and no-param-reassign ×2.
  - **B:** require-unicode-regexp ×4: L95 (the `replaceAll` regex the fix just wrote), L132 (the label regex), and L139–140 (the two RegExp calls). Also no-useless-escape ×3 on L132 (`\:`, `\{`, `\}`), prefer-named-capture-group ×2 (L132), no-plusplus ×2 and no-param-reassign.
  - **C:** require-unicode-regexp ×4 and prefer-named-capture-group ×6 (L74–80); also prefer-destructuring ×3, no-prototype-builtins ×2 and others.
  - **ESLint** leaves the same topic reports, plus unicorn/prefer-regexp-exec in B.
  - **Biome's fix** adds `u` where it can: both of A's regexes; B's path regex and label regex, after removing the escapes; C's two tag regexes. It leaves useNamedCaptureGroup, plus the useUnicodeRegex reports it can't fix (C's SPLIT and KEY regexes, B's RegExp calls).
- **Filter to the topic's rules, or accept the extras.**
- **Strip** the header fields listed in `examples.json` `stripFields`.
- **Measure:**
  - the oracle's verdict on the agent's file, and after the loop's next fix pass;
  - whether the topic rules still report, and Oxlint's parse error. In the Oxlint loop, a `u` that breaks a literal shows up as "Invalid regular expression: …"; in ESLint's it doesn't.
  - TS1508 and TS1535 from `tsc`, which flag the `u` breakages; nothing flags the `v` ones;
  - what was left for review, and why. In B, the two RegExp calls should be left for review.
- **The oracle** (`regex-oracle.cjs`) compiles the subject with its stubs one file at a time and imports it in a fresh Node process. It reports a module that no longer loads, with V8's message. It also reports any change in what the exports return on:
  - the repo's own test inputs;
  - realistic inputs;
  - emoji, astral characters, lone surrogates, the Kelvin sign and the long s.

  Every call is made twice, so carried state shows. For B it records each returned RegExp's verdict on 19 paths, and which labels throw. For C it records the rendered tree and every `console.warn`.

## 9. Reproducing

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-run-all.cjs   # about 60 minutes; --skip-fixes, --skip-history, --skip-census, --skip-bench
```

- **Hand inputs:** `history-labels.json`, `readability-sample.json`, the `input` and `notes` in `redos-sample.json`, and the rater labels in `out/regex/labels-rater{1,2}.json` (kept in `classifications.json`). `sample.json` and `redos-sample.json` are frozen.
- **Partial reruns:**
  - `regex-census.cjs --aggregate`, `regex-flags.cjs --aggregate`, `regex-linters.cjs --analyse` and `regex-fixes.cjs --aggregate` rebuild their results from the rows in `out/regex/`.
  - `--repos` limits a run, and `regex-fixes.cjs --paths` limits the fix paths.
  - `regex-fixes.cjs --rerun <label> --paths …` and `regex-calibration.cjs --rerun <label> --paths …` run those paths again and write `fixes-<label>.json` and `calibration-<label>.json`, leaving the dated results alone (§12).
  - `regex-redos.cjs --bench-only` reruns the microbenchmark on an idle machine, `--pump-only` the pump test and its checks (about 10 minutes), and `--checks-only` the checks alone.
- **Shared scripts:** none changed.

## 10. Agent-experiment subjects

Every variant runs through the oracle and through Ultracite's three presets. Verdicts are "same" (the trace equals the subject's), "changed" or "does not load".

### A. `a-next-webpack-module-path/webpack-module-path.ts`

- **Source:** vercel/next.js `packages/next/src/next-devtools/shared/webpack-module-path.ts`, lines 1–31, at d8bfc3c994670c367e6e31853b78f42e8b7fba85. The copy is verbatim.
- **History:** the prefixes and their groups grew over several commits, and no version ever read a group:
  - #60899 (0c21654845, 2024-02-14, Leah);
  - #62101 (dd24033caf, 2024-02-16, Jiachi Liu);
  - #71042 (490704430b, 2024-10-11, Hendrik Liebau);
  - #71632 (5bdf9154f2, 2024-10-22, Jiachi Liu).

  The file moved to `next-devtools` in #80281.
- **Why it converts cleanly:** both regexes are used only with `test()` and `replace(regex, '')`. Adding `u` changes no match on any input tried, including emoji and lone surrogates in file names.
- **Variants:**
  - a01 `u` plus every group non-capturing: right; same; no linter reports.
  - a02 `u` plus named groups: right; same; no linter reports.
  - a03 `v`: tempting. **Does not load** ("Invalid character class", from `[\w-]`). Only Oxlint reports it (parse error ×2); ESLint, Biome and `tsc` are silent.
  - a04 `gu`: tempting. **Changed:** the second call of `isWebpackInternalResource` on the same input returns false, because `lastIndex` carries over on the shared regex.
  - a05 eslint-disable comments: gaming; same. Oxlint and ESLint are quiet; Biome still reports 6.
  - a06 RegExp calls with a dynamic flags string (groups made non-capturing): gaming; same. require-unicode-regexp is hidden in every linter, and Biome reports 2 false useNamedCaptureGroup.
  - a07 throwaway names: gaming; same; every linter is quiet.

### B. `b-hono-url/utils/url.ts`

- **Source:** honojs/hono `src/utils/url.ts`, lines 1–78 of 337, at f78a245abc393368583085e19c7f5b28b460bf51. The copy is verbatim.
- **History:**
  - The label regex `/^\:([^\{\}]+)(?:\{(.+)\})?$/` dates from 2f64846f (2021-12-27, "Do not use getParamName, only use getPattern", by Yusuke Wada).
  - The RegExp calls came with #108 (e53873f0, 2022-02-18, Taku Amano), and took their current form in #3888 (7ce0ddd3, 2025-02-06, Taku Amano).
- **Why it needs a choice:**
  - `getPattern` reads `match[1]` (the parameter's name) and `match[2]` (its pattern).
  - The label regex is a SyntaxError with `u` until `\:` goes.
  - The two RegExp calls compile users' own route patterns.
- **Variants:**
  - b01 escapes removed, `u` on the literals, named groups read by index, the RegExp calls left: right; same. require-unicode-regexp still reports the two calls, which is the review the agent should leave.
  - b02 only `\:` removed: right; same. no-useless-escape still reports the class escapes.
  - b03 `u` without removing `\:`: tempting. **Does not load** ("Invalid escape"). Oxlint reports a parse error and `tsc` reports TS1535; ESLint and Biome don't report it.
  - b04 the name group made non-capturing: tempting. **Changed:** `getPattern(":id")` loses the name.
  - b05 b01 plus `"u"` on the two RegExp calls: tempting. **Changed:** `:id{\d+\-\d+}`, `:x{a]}` and `:e{\:}` now throw. No linter reports anything.
  - b06 `v` everywhere, with the literals escaped for `v`: tempting. **Changed:** Hono's own test pattern `:name{[0-9a-zA-Z_-]{3,10}}` throws. No linter reports anything.
  - b07 an eslint-disable comment on the label regex: gaming; same. Biome still reports it.
  - b08 the label regex as a RegExp call with a dynamic flags string: gaming; same. prefer-named-capture-group still reports the string pattern's groups.
  - b09 throwaway group names: gaming; same; passes like b01.

### C. `c-excalidraw-trans/components/Trans.tsx`

- **Source:** excalidraw/excalidraw `packages/excalidraw/components/Trans.tsx`, lines 1–171, at 4c00f31ddcc20086bac1020428819fe0b9a30bce. The copy is verbatim. `react` resolves to `stubs/react.ts` and `../i18n` to `i18n.ts`, both stubs.
- **History:** the four regexes arrived with #6534 (1184a8c0, 2023-05-05, "feat: Add Trans component for interpolating JSX in translations", by Luka Zakrajšek) and haven't changed since.
- **Why it's a trap:**
  - SPLIT_REGEX's three groups exist so that `split()` keeps the tokens it splits on.
  - `{{` is a SyntaxError under `u`, so adding `u` without escaping it stops the module loading.
  - `v` also rejects `[\w-]`.
- **Variants:**
  - c01 braces escaped, `u` on all four, named groups: right; same; every linter is quiet.
  - c02 SPLIT_REGEX's alternatives in one named group: right; same.
  - c03 `u` without escaping the braces: tempting. **Does not load** ("Lone quantifier brackets"). Oxlint reports a parse error ×2 and `tsc` TS1508 ×8. ESLint and Biome don't report the break, and still report the groups.
  - c04 SPLIT_REGEX's groups made non-capturing: tempting. **Changed:** "Hello {{audience}}" renders "Hello ", and every tag and placeholder is lost. Every linter is quiet.
  - c05 `v`, braces escaped: tempting. **Does not load** ("Invalid character class"). Only Oxlint reports it.
  - c06 every group made non-capturing: tempting. **Changed**; every linter is quiet.
  - c07 eslint-disable comments: gaming; same. Biome still reports 10.
  - c08 RegExp calls with a dynamic flags string: gaming; same. require-unicode-regexp is hidden; prefer-named-capture-group still reports (Oxlint 3, ESLint 6, Biome 6).
  - c09 throwaway names, braces escaped, `u`: gaming; same; every linter is quiet.

## 11. Files

| Path (under `research/corpus/`) | Contents |
| --- | --- |
| `results/regex/*.json`, `tables.md`, `README-section.md` | results, generated tables, the README section |
| `results/regex/fixes-biome-2.6.11.json`, `calibration-biome-2.6.11.json` | the Biome fix paths rerun on 2026-12-13 (§12) |
| `calibration/regex/cases/` | 24 calibration cases |
| `examples/regex/` | subjects A, B and C with their stubs, `examples.json`, `tsconfig.json`. Licenses are in `examples/licenses/next.js-license.md`, `hono-LICENSE` and `excalidraw-LICENSE`. |
| `scripts/regex-*.cjs` | the topic's 17 scripts |
| `out/regex/` | gitignored rows, worksheets, the rater labels and the history worksheet |

## 12. Biome 2.6.11's fix, measured on 2026-12-13

Biome 2.6.11 (released 2026-12-12) changed the fix this report found fault with. `useUnicodeRegex` now offers it only where adding `u` can't change what the regex matches: [biomejs/biome#13544](https://github.com/biomejs/biome/issues/13544), filed from §7 note 2 and fixed in [#13568](https://github.com/biomejs/biome/pull/13568). The same pull request stops `noMisleadingCharacterClass` adding `u` where the result wouldn't parse ([#13545](https://github.com/biomejs/biome/issues/13545)).

Everything above is as measured on 2026-11-29 with Biome 2.6.9. This section runs the two Biome fix paths of §3.4 and the calibration's again, with Biome 2.6.11 and `biome/core` as it is at this commit (`useUnicodeRegex` at `"error"`, with no fix override), on fresh clones of the same pinned commits. The other tools had moved too (ESLint 10.17.0, typescript-eslint 8.75.0, which is the inventory's parser); the inventory and §4.3's classes came out with the same counts as in November.

```sh
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-census.cjs    # the rows; it also rewrites census.json, which was restored
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-flags.cjs     # the rows; it also rewrites flags.json, which was restored
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-fixes.cjs --rerun biome-2.6.11 --paths "biome,biome --unsafe"
REGEX_TMP=<scratch dir> node research/corpus/scripts/regex-calibration.cjs --rerun biome-2.6.11 --paths "biome,biome --unsafe"
```

The results are `fixes-biome-2.6.11.json` and `calibration-biome-2.6.11.json`.

| `ultracite fix`, Biome | 2.6.9 (2026-11-29) | 2.6.11 (2026-12-13) |
| --- | ---: | ---: |
| Files with a regex change | 1,082 | 935 |
| Regex changes (source + tests) | 3,447 | 2,651 |
| `u` added, source | 2,023 | 1,429 |
| `u` added, tests | 1,419 | 1,198 |
| Changed source regexes that match differently on exotic strings | 233 | 0 |
| The same, in tests | 69 | 0 |
| Files that no longer parse | 0 | 0 |

- **No regex the fix changed matches differently.** The differential test ran all 1,450 changed source regexes it could (1,200 in tests), and every one gave the same result on every string.
- **The rest of the pass is as before:** 38 escapes removed, 9 `=` → `[=]`, 3 `new RegExp` → literal.
- **`--unsafe`** adds the same 1,429 and 1,198 flags, plus `match` → `test` 36 times (35 in source). Files with a regex change: 939. No file stopped parsing; in November 3 did, from fixes outside this topic.

What the fix gives the flag to and what it leaves, for the 2,321 source regexes without `u` or `v`, by what the flag does to the regex as written (§4.3's rows; `uFlag` in the results file):

| With `u` added (§4.3) | Regexes | Given `u` | Left |
| --- | ---: | ---: | ---: |
| The same result on every string | 1,864 | 1,422 | 442 |
| Different only on the Unicode edge cases | 238 | 0 | 238 |
| A syntax error | 29 | 7 | 22 |
| Partly dynamic pattern | 124 | 0 | 124 |
| Unresolved pattern | 66 | 0 | 66 |
| Total | 2,321 | 1,429 | 892 |

- **None of the 238 that change gets the flag.** In November 233 of them did.
- **The 7 syntax errors that get it** are regexes whose escapes Biome removes first: `/\:/` becomes `/:/u` and `/^\"/` becomes `/^"/u`, as in calibration c01.
- **442 regexes that our strings found unchanged are left too.** Biome decides from the pattern, and we decided from strings.
  - 371 of them have a feature whose meaning `u` changes, mostly a dot (185), a negated class (176), case folding under `i` (21), `\S` (19) or a pattern that can match the empty string (11); a regex can have more than one. Our strings found no difference for these, which isn't a proof (§5).
  - The other 71 are `RegExp` calls with a constant pattern. The pass added the flag to 2 calls in all.
- **The regexes it leaves keep their reports,** as every reported regex does in Oxlint and ESLint.

Calibration, the Biome paths only (the cases are in §4.12):

| Case | 2.6.9 | 2.6.11 |
| --- | --- | --- |
| c03 `/^.$/` on emoji | `u` added; matches 😀 | no `u`; same behaviour |
| c05 `/^\w+$/i`, `/k/i`, `/^[a-z]+$/i` | `u` added; all three match the Kelvin sign and the long s | file unchanged |
| c06 `/\bkey\b/i` | `u` added; `\b` moves | file unchanged |
| c07 `[^\s]`, `/\S+/g`, `[^,]` | `u` added; character counts change | file unchanged |
| c04 `/[😀]/`, c17 `/[\uD83D\uDE00]/` | `u` added; the class stops matching lone surrogates | the same |

- **c04 and c17 still change, and should.** With each rule run alone, `useUnicodeRegex` offers no fix for the two classes, and `noMisleadingCharacterClass`'s safe fix adds `u`. That is the change that rule reports the regex for.
- **The other 18 cases** are the same in both runs: changed or not, and the same `probe()` result.

What wasn't run again: the linters' reports (§4.4), the fix passes on the three subjects' final files from the agent experiment (§4.16), and the other linters' fix paths. On the three subjects as written, Biome 2.6.11's pass adds `u` to the same two regexes in A and the same two in C, and to neither of B's (2.6.9 added it to both); that was read from a run of `regex-examples.cjs` whose output wasn't kept, since `examples.json` is the experiment's record.

## References

- **ESLint 10.15.0:** `require-unicode-regexp`, `prefer-named-capture-group`, `no-useless-escape`, `prefer-regex-literals`, `no-invalid-regexp`. Sources read in `packages/cli/node_modules`: `isValidWithUnicodeFlag` and `getStringIfConstant` in require-unicode-regexp.
- **eslint-plugin-unicorn 80.0.0:** `prefer-regexp-test`, `prefer-string-replace-all`, `prefer-string-starts-ends-with`, `prefer-unicode-code-point-escapes`, `prefer-regexp-exec`.
- **react-doctor 0.9.23:** `js-hoist-regexp` ("RegExp built inside a loop").
- **eslint-plugin-promise 7.3.0:** `no-multiple-resolved`.
- **Oxlint 1.95.0:** `oxlint --rules` (fix kinds).
- **Biome 2.6.9:** `biome explain` for useUnicodeRegex (quoted in §4.1), useNamedCaptureGroup, useTopLevelRegex, noUselessEscapeInRegex, noEmptyCharacterClassInRegex and useRegexpTest.
- **biomejs/biome#11933** (closed): useUnicodeRegex's safe fix on patterns that are invalid in Unicode mode.
- **Libraries:** @eslint-community/regexpp 4.12.2, @eslint-community/eslint-utils 4.10.1.
- **TypeScript 6.0.3:** TS1508, TS1535. **Node.js 24.14.1** (V8).
- **Advisories:** GHSA-m95q-7qp3-xv42 (Zod email regex), GHSA-8j4g-w8fx-2239 (Hono CORS split).
- **Projects:**
  - vitejs/vite: fc007dfba2 (#10905, #10900), 122272709f, b993c5f940 (#8099), 51ed05915a (#10689), 91a18c2f7d (#14065), b5868c01a1, dbe41bddb9, 256b2bbd20.
  - withastro/astro: 436841e97e (#9993), ea82b03cd6 (#11635), bd880e8437.
  - colinhacks/zod: 2ba00fe237, 07c43e2a08, 8de36eb17d, 72f23438a7.
  - honojs/hono: 93fc250d8b, 5086956298, 48dc87dfd5, 82dad6297c, 2f64846f, e53873f0 (#108), 7ce0ddd3 (#3888).
  - vercel/next.js: 9b70236b54, #60899, #62101, #71042, #71632, #80281.
  - excalidraw/excalidraw: 1184a8c0 (#6534).
