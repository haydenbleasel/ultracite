# Loose equality: measurement report

This is the data behind the post on `==` against `===`, and on `== null` in particular. The rules:

| | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| Any `==` or `!=` | `eqeqeq` | same | `noDoubleEquals`, which skips `null` |
| `== null` and `!= null` | `eqeqeq`, and `no-eq-null` as well | same | `noEqualsToNull` |

Everything was measured on 2026-12-26 with the scripts in §9, at Ultracite 6f78b36d's settings. `tables.md` is generated from the JSON beside it, and every number below is in one of them.

Terms:

- **`== null`** stands for `!= null` too. Both match `null` and `undefined`, and nothing else a program normally holds.
- **Strict** is `===` or `!==`. **Both, strictly** is `x === null || x === undefined` and its negation.
- **External:** the eight corpus repos and the four React codebases from the accessibility post. Ultracite's own CLI is listed apart and never pooled. Headline numbers are for source files; tests and scripts are in the tables.

## TL;DR

- **Nine in ten loose comparisons are `== null`.** Of 695 in external source, 621 (89.4%) compare with `null`. The other 74 are mostly between two strings, and 59 of them are in Supabase.
- **`==` gets the blame, truthiness gets the bugs.** With the search terms fixed in advance, I read 148 candidate fixes in eight projects' histories. None fixed a bug from `==` coercing (19 read). 21 fixed a truthiness test that took `0`, `""` or `false` for a missing value (70 read), and 4 more probably did. One fixed a strict check that missed `undefined` (41 read), and it was `== null` before somebody made it strict.
- **The one-character fix changes what about half of these checks mean.** By reading 100 of the 621, `=== null` would give another answer at 53, because `undefined` arrives there. Weighted to all 621, that's 51.6%. By declared type it's 193 of the 331 whose type says what can be missing.
- **Types catch fewer than half of those.** Of the 193, strict TypeScript rejects 84 (43.5%). `no-unnecessary-condition` would catch 96 more (49.7%), and Ultracite's Oxlint preset doesn't have it on. Nothing catches the last 13 (6.7%). As shipped, 109 of 193 (56.5%) compile and lint clean.
- **Tests might catch some of the rest.** Of 40 that TypeScript accepts, I judged that the project's own tests would fail for 7. 7 more reach the line and check nothing that would change, 20 have no such test, and 6 I couldn't tell. That's a reading, not a test run.
- **Every tool writes the narrower check.** Oxlint's `--fix-dangerously`, Biome's unsafe fix and ESLint's first suggestion all turn 620 of the 621 into `=== null`. Only ESLint's second suggestion keeps both values, for 612. Safe fixes touch none.
- **It breaks real functions with no type error.** Six functions copied from the corpus, 19 calls: `=== null` changes 8 results, and checking both values changes none.
- **Ten of twelve projects allow `== null`,** by configuration or by having no rule. Vite requires it. Only VS Code reports it.
- **Coding agents write `== null` too, and hardly any other `==`.** In agent pull requests it's 19.8% of new checks, or 15.7% with each pull request counting the same. In six of these projects before 2024 it was 30.4%. Agents wrote 0.03 other loose comparisons per 1,000 added lines, and people 0.18.

## 1. Tools and configuration

Node 24.14.1, Oxlint 1.99.0, ESLint 10.17.0, typescript-eslint 8.77.0, Biome 2.6.12, TypeScript 6.0.3, git 2.54.0.

- The rules' settings are read from Ultracite's own preset files. All are plain errors with default options.
- **SonarJS wasn't loaded.** Its licence excludes using it with AI tools. The shared rule census ran with the `core` and `react` presets only.
- Every fix ran on copies in a scratch folder with no `node_modules`.

## 2. Corpus

Twelve external repos at the pinned commits in `repos.json` and `repos-accessibility.json`: 6,488 source files, 1,136,868 lines. `tables.md` §1 has the SHAs.

## 3. Method

- **Inventory.** Every `==`, `!=`, `===` and `!==` from the TypeScript parser, with what's on each side, and where the check sits. A strict pair on the same expression counts once, as "both, strictly".
- **Declared types.** The TypeScript checker, with each repo's own tsconfig and strictness. All twelve have `strictNullChecks`. Vite's config doesn't set `strict`, which TypeScript 6 turns on by default. Nothing is installed in the clones, so 200 of the 621 operands have a type that doesn't resolve. React Aria's are mostly those (88 of 97).
- **What catches the rewrite.** Each `== null` made strict alone, then type-checked and linted with typescript-eslint's type-aware rules; then all of them together. Oxlint's type-aware rules ran on copies with a simplified tsconfig.
- **Reading.** 100 `== null` sites, taking small repos whole and thinning large ones, and all 74 others. The codebook was written first (`codebook.json`). A second agent labelled 44 and 30 of them without seeing the first labels. Disagreements were reopened and settled by looking at the code again.
- **History.** The protocol, with search terms and how many candidates to read of each kind, was written before the search (`history-protocol.json`). It reads every diff in six clones (15,797 commits), and every commit message in eight (150,443). Next.js and VS Code are searched by message only, because their clones hold no file contents.
- **AIDev.** §4.10.

## 4. Results

### 4.1 What the comparisons are (`tables.md` §1 and §2)

| Compared with | Loose comparisons |
| --- | --- |
| `null` | 621 |
| two expressions | 24 |
| a string literal | 22 |
| `typeof` on one side | 11 |
| a number literal | 9 |
| `undefined` | 8 |
| a boolean literal, or two literals | 0 |

2.3% of all equality comparisons in source are loose, and 0.8% in tests.

How code asks "is there a value?", counting explicit comparisons only (4,965):

| | All 12 | Without Supabase |
| --- | --- | --- |
| `=== undefined` alone | 46.5% | 36.2% |
| `=== null` alone | 29.8% | 34.4% |
| `== null` | 12.5% | 15.4% |
| `typeof x === "undefined"` | 8.5% | 12.0% |
| both, strictly | 1.9% (95) | 1.3% (44) |
| a helper such as `isNil` | 0.5% | 0.6% |

- **When code wants both values, it writes `== null`.** 621 times, against 95 for the strict pair.
- **Repos differ a lot.** 85.8% of React Aria's checks are `== null`, a third of Vite's, and none of VS Code's. Ultracite's CLI has no `==` at all.
- **The common form isn't a comparison.** Source has 55,552 truthiness tests, 6,329 `??` and 13,698 `?.`.

### 4.2 What the rules report (`tables.md` §3, `linters.json`)

- **`== null` gets two reports in Oxlint and ESLint,** 621 times out of 621, and one in Biome. The other 74 get one report each in every linter.
- **The linters agree on every place.** The only difference is three disable comments in Next.js that name `eqeqeq`, which Biome doesn't read.
- **With `null: "ignore"`, 621 of `eqeqeq`'s 695 reports go away.** With `smart`, 632 do. Biome's default leaves out the same 621.
- **`null: "never"` asks for the opposite.** It reports 1,577 strict comparisons with `null`.
- **The messages don't mention `undefined`.** Oxlint's `no-eq-null` says "Use '===' to compare with null". ESLint's says the same. Biome's note does: "A loose comparison with null is also true for undefined, which is easy to overlook."
- **Census:** `eqeqeq` 692 reports, 6.1 per 10,000 lines, in 11 of 12 repos; `no-eq-null` 621.
- `typescript/no-unnecessary-condition` would add 3,664 reports in source (Oxlint) or 3,794 (typescript-eslint). `strict-boolean-expressions`, which Ultracite has on when type-aware linting is, reports 26,956.

### 4.3 What the value can be (`tables.md` §4)

| By declared type, `=== null` would | Sites | Share |
| --- | --- | --- |
| mean the same (only `null` is possible) | 95 | 15.3% |
| miss `undefined` (both are possible) | 42 | 6.8% |
| never be true (only `undefined` is possible) | 151 | 24.3% |
| have nothing to match (neither is possible) | 43 | 6.9% |
| unknown (`any`, `unknown`, generic or unresolved) | 290 | 46.7% |

**Only `undefined` is the commonest answer.** People write `== null` for a value that is never `null`.

By reading, for 100 sites:

| What arrives | Sites | Weighted to all 621 |
| --- | --- | --- |
| `undefined` | 45 | 44.8% |
| `null` | 33 | 34.6% |
| neither | 10 | 11.0% |
| both | 8 | 6.8% |
| can't tell | 4 | 2.8% |

- **Matching both is needed at 7 of 100.** At 68 it's incidental: only one value can arrive, or neither, and that's visible nearby. At 25 it looks deliberate: the value comes from outside, and is declared or documented so that either could.
- **Types and reading agree at 34 of the 46 sites that have both.** At 9 the type allows a value I didn't find. At 3 the type rules out a value that arrives: [Hono's proxy helper](https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/helper/proxy/index.ts#L104) declares a `string` and its test passes `undefined`. The other two are in Next.js and Zod.
- **At 200 of the 621 the type also holds a real value that's falsy,** so `!x` isn't a safe replacement there: `0` at 88, `""` at 109, `false` at 22.
- **Agreement between the two readers was modest here:** 68.2% on what arrives (kappa 0.52) and 72.7% on the role (kappa 0.35). Treat the role shares as rough. Most disagreements were settled the second reader's way, which asked for both values to be shown to arrive.

### 4.4 What the fixes write (`tables.md` §6, `fixes.json`)

| Path | `== null` left | `=== null` | both values | Others made strict |
| --- | --- | --- | --- | --- |
| Oxlint `--fix`, ESLint `--fix` | 621 | 0 | 0 | 11 of 74 |
| Oxlint `--fix-dangerously` | 0 | 620 | 1 | 74 |
| ESLint, the first suggestion | 0 | 620 | 1 | 74 |
| ESLint, the last suggestion | 0 | 9 | 612 | 74 |
| Biome, safe fixes | 621 | 0 | 0 | 0 |
| Biome, unsafe, both rules | 0 | 620 | 1 | 74 |

- The 1 with both values already had the other half written beside it.
- The 11 safe ones compare a `typeof`.
- **`ultracite fix --unsafe` does the same** as Oxlint's `--fix-dangerously`. Run on five repos, 140 of 144 sites came out as in the direct run. Of the other four, two were rewritten away and two were still `== null` at the end.
- With the whole preset on, `no-negated-condition` also turns 64 to 67 checks around (`x != null ? a : b` becomes `x == null ? b : a`).

### 4.5 What catches the wrong ones (`tables.md` §5 and §8, `types.json`)

Hayden's reason for keeping the fix is that a strongly typed codebase will show an error, from the compiler or from tests. This is how often it does. "Changes the result" means the declared type includes `undefined`.

| | Sites | Strict TypeScript rejects | Only `no-unnecessary-condition` sees it | Nothing does |
| --- | --- | --- | --- | --- |
| Changes the result | 193 | 84 (43.5%) | 96 (49.7%) | 13 (6.7%) |
| … misses `undefined`, both possible | 42 | 30 (71.4%) | 0 | 12 (28.6%) |
| … never true, only `undefined` possible | 151 | 54 (35.8%) | 96 (63.6%) | 1 (0.7%) |

**An example of each:**

- **TypeScript rejects it.** Next.js, [`options.limit != null && options.limit > 0`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/cli/internal/static-routes-info.ts#L1196), with `limit` a `number | undefined`. After the fix `limit` can still be `undefined` in the second half (TS18048).
- **Only the rule sees it.** Next.js, [`if (viewport.height != null)`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/lib/metadata/metadata-elements.tsx#L24), a `string | number | undefined`. The next line puts it in a template string, which takes `undefined` happily. The tag then says `height=undefined`.
- **Nothing sees it.** Radix, [`value == null ? 'indeterminate' : …`](https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/progress/src/progress.tsx#L111), a `number | null | undefined`. A progress bar with no value says "loading".

**What makes the difference is what the code does next.** TypeScript allows any comparison with `null`, even one that can't be true. It complains only when a later line needed the narrowing. A value that is printed, stored or returned as it is needs none.

- **The rule finds the checks that can't be true, and none of those that miss half.** Of the 151, it sees 150, TypeScript's 54 included. Of the 42, it sees 0, because `=== null` is a sensible question about a value that can be `null`.
- **Why Ultracite's Oxlint preset doesn't have it:** in Oxlint 1.99.0 the rule is in the nursery, and Ultracite's policy is to leave nursery rules out. Git history records no other reason. ESLint has it in the opt-in `type-aware` preset. Turning it on isn't free: 3,664 reports in the corpus as the code stands. Oxlint's own version catches 91 of the 96. The five it misses read types from Node, which the simplified copies couldn't resolve; on a small file with the same types it reports them.
- **Biome's `noUnnecessaryConditions`, which is on, catches none of them.** It has 3 reports in the whole corpus.
- **`strict-boolean-expressions` doesn't help:** it's silent on a comparison.
- Making all of a repo's checks strict at once gives 149 type errors, 80 of them in Excalidraw. None is in a file that wasn't changed.

**Would tests catch what TypeScript accepts?** I read 40 of the 109, drawn at random, with the repo's own tests:

| | Rewrites |
| --- | --- |
| A test would fail | 7 |
| A test runs the line with the missing value, and checks nothing that would change | 7 |
| No test passes the missing value | 19 |
| The project has no test there | 1 |
| Can't tell | 6 |

So 7 of 40 (17.5%) for sure, and at most 13 (32.5%). Of the six in that sample that no rule sees either, none has a test that would fail. **This is a reading and not a run:** nothing was installed or executed. The list, with file, line and test, is in `tables.md` §8.

**Taken together,** by these numbers a rewrite that changes the result has a 43.5% chance of a type error, and one that gets past the compiler has roughly a one in six chance of a failing test. The position holds for somewhat more than half of them, and not for the rest. Two limits. The twelve repos are probably better typed and tested than most. And 290 operands have no usable type here, so they aren't in the 193: TypeScript rejected 1 rewrite of the 428 outside it.

### 4.6 The fix, running (`tables.md` §12, `runtime.json`, `tsc-demo.json`)

Six functions copied out of the corpus. All of them type-check before and after.

| Function | Called with | Before | After `=== null` |
| --- | --- | --- | --- |
| Radix, progress state | `undefined` | `indeterminate` | `loading` |
| Next.js, viewport tag | a page that sets nothing | `width=device-width, initial-scale=1` | `width=device-width, height=undefined, initial-scale=1, minimum-scale=undefined, maximum-scale=undefined, user-scalable=no` |
| Supabase, support message | no error | `Help` | `Help`, then `Error: undefined` |
| Zod, time pattern | no precision | accepts `12:34:56.789` | rejects it |
| Excalidraw, viewport rectangle | no size | valid | invalid |
| Astro, component query | no flags | no flags set | every flag set |

Checking for both values changes none of the 19 calls. The Next.js row is the whole block, called with what `createDefaultViewport()` returns, so it's the tag every page without a viewport of its own would get. `user-scalable=no` asks the browser not to allow zooming.

**TypeScript's own bundle.** `lib/_tsc.js` has 1,074 loose comparisons and `lib/typescript.js` 1,653. Every one is `== null` followed by `? void 0 :`, which esbuild writes for `?.`. With each made `=== null`, both bundles crash on all 12 runs, a one-line file included. With both values checked, all 12 runs match the original. This shows that the two forms aren't interchangeable, in code everybody runs. **It can't show how people write:** nobody typed those comparisons, and no linter would be pointed at them.

### 4.7 History: which mistake caused more bugs? (`tables.md` §9, `history.json`)

| | In the pools | Read | Confirmed | Probable |
| --- | --- | --- | --- | --- |
| (i) `==` or `!=` coerced | 20 | 19 | 0 | 0 |
| (ii) a strict check missed the other empty value | 139 | 41 | 1 | 0 |
| (iii) a truthiness test took `0`, `""` or `false` for missing | 211 | 70 | 21 | 4 |
| (iv) `==` made strict, then repaired | 56 | 18 | 1 | 0 |

The bug under (ii) and (iv) is the same one. A second blind reader agreed on 97.2% of 36 candidates (kappa 0.94).

**The one strict-null bug came from making a loose check strict.** In November 2021 an [Astro feature commit](https://github.com/withastro/astro/commit/824c1f20249d28154139ff14fd654c34ac68d2a8) turned `if (Component == null)` into `if (Component === null && …)`. A component whose import came back `undefined` then skipped the error that says "Did you forget to import the component". It was [fixed](https://github.com/withastro/astro/commit/d9f6dcf6ea05f78a33606509de0714f8b0625f96) 216 days later, with `!Component`. No rule reports the broken line, `eqeqeq` least of all.

**The truthiness bugs are ordinary and long-lived.** They lasted a median of 604 days, for the 20 I could date, and up to 1,532.

- Hono left out [`maxAge: 0`](https://github.com/honojs/hono/commit/4b2dfb824ba68c6dd03ea93ba60649a95d370e80), which is how a cookie is deleted.
- Vite started on port 3000 when asked for [port 0](https://github.com/vitejs/vite/commit/173e4c9c5db28510269dad3d510d733638d013f4).
- tRPC asked for the first page again when the [cursor was 0](https://github.com/trpc/trpc/commit/16e52ebcf995a380f210dd16d2a14353436089f8).
- Astro dropped [`alt=""`](https://github.com/withastro/astro/commit/8f7758313df4af52e83e039bb64c41006de93c4e), which marks an image as decorative.
- Hono never sent a JSON body of [`0`, `false` or `""`](https://github.com/honojs/hono/commit/329b6f46865aad2fa1d0ac17fb53afc5a3216f1b).

**What would have reported them:** `strict-boolean-expressions` reports 17 of the 21, in Oxlint and typescript-eslint alike. `prefer-nullish-coalescing` reports 3. No rule reports 4. The equality rules report none.

**What might be hiding the coercion bugs:**

- **The rule itself.** Most of these projects had one early: VS Code from 2016, Next.js from 2019, Excalidraw from its first weeks, Vite from July 2021. A bug the linter stops never gets a fix commit.
- **But not everywhere.** In the six repos whose diffs I read, 8,226 of 15,797 commits (52%) came before any such rule. Hono and tRPC never had one. None of those commits fixed a coercion bug that I found.
- **TypeScript.** It rejects `==` between a `number` and a `string` as it does `===` (TS2367). The mistake needs an `any` or a union to compile.
- **The people.** These are experienced maintainers, and nearly all of it is TypeScript from the start. Older JavaScript may differ. A bug caught in review, or fixed under a vague message, doesn't show either.

I also read every diff hit for (i), (ii) and the first half of (iv) that the word filter had left out. None was a bug anybody reported.

### 4.8 The other 74 loose comparisons (`tables.md` §7)

| | All | Supabase | The rest |
| --- | --- | --- | --- |
| Comparisons | 74 | 59 | 15 |
| Both sides always have one type | 61 | 49 | 12 |
| Conversion relied on | 4 | 3 | 1 |
| Conversion harmless | 4 | 4 | 0 |
| A bug | 1 | 1 | 0 |
| `===` changes the result | 5 | 4 | 1 |

- **None compares a number with a string.** All five that matter are about `null` and `undefined` again.
- **The four that rely on it** are written `== undefined` and also match `null`. Three are in Supabase, where a query returns `null` for an extension that isn't installed and the lookup gives `undefined` for one that doesn't exist. The fourth is in Next.js.
- **The bug** is latent: Supabase's [`member.primary_email == profile?.primary_email`](https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/interfaces/Organization/SecuritySettings.tsx#L87). A member with no email has `null`, and the profile is `undefined` until it loads, so until then that member counts as you. This is what the rule is for, and `===` fixes it.
- Agreement on 30 blind labels: types 100% (kappa 1.00), conversion 96.7% (0.85), whether `===` changes the result 96.7% (0.78).

### 4.9 What the projects say (`tables.md` §10, `markers.json`)

| | Repos |
| --- | --- |
| No rule | Hono, tRPC, shadcn, Radix, Supabase |
| A rule that allows `== null` | Zod, Astro (Biome's default), Excalidraw, Next.js, React Aria (`smart`) |
| A rule that requires `== null` | Vite (`null: "never"`) |
| A rule that reports `== null` | VS Code |

- **Vite is the clearest vote for it.** Its three disable comments for `eqeqeq` all sit above an `=== null`, where only `null` should match.
- Next.js has the other three, above `== undefined`.
- **Nobody writes about it.** None of 60 contributing guides and agent files names the operators or the rules.

### 4.10 Agents in the wild (`tables.md` §11, `aidev/summary.json`)

[AIDev](https://huggingface.co/datasets/hao-li/AIDev) version 5 holds the commits of pull requests opened by coding agents.

- **Sample.** 300 seeded windows of commit SHAs, all pulled: every TypeScript row in 45 of them, and the rows with a comparison in the other 255. That's 37,366 rows from 6,869 pull requests. Merge commits (12,982), duplicates, generated files and cut patches are set aside, which leaves 18,998 files.
- **What counts as new.** The comparison is on an added line, and the same one isn't on a line the hunk removes. Tests are left out.
- **Two baselines.** People: the same reading of `git log -p` for six of the history clones before 2024. Next.js and VS Code have no file contents to read. Corpus: every check in the twelve repos today.

| New checks for a missing value | Agents | Agents, each pull request counting the same | People before 2024 | Corpus today |
| --- | --- | --- | --- | --- |
| Checks | 7,603 | 1,884 pull requests | 1,315 | 4,939 |
| `=== undefined` alone | 44.1% | 41.5% (39.6–43.4) | 24.5% | 46.8% |
| `=== null` alone | 27.6% | 34.5% (32.6–36.5) | 26.1% | 30.0% |
| `== null` | 19.8% | 15.7% (14.1–17.4) | 30.4% | 12.6% |
| both, strictly | 4.4% | 4.9% (4.1–5.8) | 1.7% | 1.9% |
| `typeof x === "undefined"` | 3.2% | 2.8% (2.2–3.6) | 17.0% | 8.6% |

| Per 1,000 added lines | Agents (the 45 full windows) | People before 2024 |
| --- | --- | --- |
| `== null` | 0.74 | 0.80 |
| `=== null` alone | 0.86 | 0.68 |
| `=== undefined` alone | 1.55 | 0.64 |
| both, strictly | 0.15 | 0.05 |
| any other loose comparison | 0.03 | 0.18 |
| truthiness tests | 50.68 | 52.49 |

- **Agents add `== null` at about the rate people did.** Its share is smaller because they add far more `=== undefined`.
- **They hardly write any other `==`:** 121 in the whole sample, from 41 pull requests, beside 1,504 `== null`. So for agents too, over nine in ten loose comparisons are with `null`.
- **They write the strict pair about three times as often,** and still a quarter as often as `== null`.
- **Truthiness is as common as ever,** and it's the form that caused the bugs in §4.7.
- **By agent, there's too little to say.** The dataset's server stopped answering after 400 of the 6,869 pull request labels, taken in random order. They hold 359 checks: Claude Code wrote `== null` in 39 of 262, Codex in 8 of 37, Copilot in 3 of 43, Cursor in 1 of 16. With each repository counting the same (38 with three checks or more), it's 10.9%, anywhere from 2.6% to 19.4%.
- **Hand check.** Of 60 new checks drawn at random, the form was right for all 60. Four also sit on a removed line elsewhere in the same pull request, so they may be moved code.

**Read the comparison with care.** The people work on six well-known projects, five of them libraries or tools. The agents' repositories are whatever the dataset holds, and I didn't sort them by kind. The six differ more from each other (`== null` runs from 2.1% in Zod to 50.0% in Vite) than agents do from people. The dates differ too: 2025 and 2026 against everything before 2024. An agent may copy the code around it or answer to the project's linter, and I don't know which projects had a rule. And commits in an agent's pull request can hold a person's edits. One pull request has 110 of the 1,504 `== null`, which is why the second column is there. The pattern for the 255 windows misses a patch whose only check is a `typeof`, so read that row low: it's 7.1% in the 45 full windows.

**Our own runs** (`agent-runs.json`): 560 committed experiment runs added 14 checks, 10 `=== undefined` and 4 `=== null`, and no `==` of any kind. 18 of them started from code with an `== null`. None was about null checks, and `eqeqeq` would have reported one, so this says little.

### 4.11 Calibration (`tables.md` §13, `calibration.json`)

67 hand-written files, each called with nine values before and after every fix.

- **Safe fixes are safe, with one exception.** Oxlint's `--fix` rewrites `typeof x == variable`, which changes the result when the variable holds a `String` object. ESLint leaves that one alone. [oxc#32152](https://github.com/oxc-project/oxc/pull/32152) is open for it.
- **Unsafe fixes change the result in 31 of the 45 files they touch,** in Oxlint and Biome alike.
- **ESLint's second suggestion** changes it in 6 of 25 for `no-eq-null`. Where repeating the expression would run something twice (a call, `await`, `i++`, an assignment), ESLint offers only `=== null`. It does repeat a property with a getter.
- **Oxlint's fix for `no-eq-null` deletes comments** between the two sides. Its `eqeqeq` fix keeps them.
- **`document.all`** is the one other value that `== null` matches. Checking both values strictly loses it.

What silences the report on `value == null`, and what it does:

| Edit | Still matches both? |
| --- | --- |
| `value === null` | no, loses `undefined` |
| `value === undefined` | no, loses `null` |
| `!value` | yes, and `0`, `""`, `false` and `NaN` too |
| `Object.is(value, null)` | no, loses `undefined` |
| `value === null \|\| value === undefined` | yes |
| `(value ?? null) === null` | yes |
| a helper, or `[null, undefined].includes(value)` | yes |
| an ESLint-style disable comment | yes, and Biome still reports it |

Moving `null` into a variable, or writing `== undefined`, still gets one report.

## 5. Findings worth stating carefully

- **"None" for coercion bugs means none found,** in 19 candidates from eight well-kept projects. It isn't zero in the world.
- **"21 of 70" isn't a rate.** The candidates were chosen for looking like such a fix.
- **The rewrite "changes the result" when `undefined` arrives.** Whether anybody would notice depends on what the code does next. I ran six functions, not 193.
- **"Incidental" doesn't mean careless.** `== null` is a habit that covers both cases without having to know which one it is, and that's a fair reason to write it.
- **The rules aren't wrong about what they report.** Every report is a loose comparison. The trouble is the edit they lead to.

## 6. Caveats

- Libraries, frameworks and four React codebases, all well kept and nearly all TypeScript. Application code and plain JavaScript may differ.
- **Nothing is installed in the clones.** 200 operand types don't resolve, and React Aria's counts are lower bounds. TypeScript might reject some of those rewrites in a real checkout.
- "TypeScript rejects" is measured one comparison at a time in the file it's in, and all together per repo.
- The hand labels are Claude models: one read everything, and a second read 44, 30 and 36 without seeing the labels.
- The test reading covers 40 sites, and a person might judge "reaches it" differently.
- The history scan reads the main line of each repo only, and Next.js and VS Code by message only. Ages are lower bounds: a line that moved between files starts again.
- **AIDev:** §4.10 has its confounds.

## 7. Notes on Ultracite (for Hayden)

1. **`fix --unsafe` leaves 56.5% of the rewrites that change a result compiling and lint-clean.** By your answer the fix stays. If you want more of them caught without touching it, `typescript/no-unnecessary-condition` is the rule that does: it would catch 96 of those 109. It's nursery in Oxlint and would add 3,664 reports to these twelve repos, so it's a trade, not a given.
2. **`== null` is reported twice** in the Oxlint and ESLint setups. `no-eq-null` adds nothing that `eqeqeq` at its default doesn't report. It also drops comments when it fixes.
3. **Nothing in the report mentions `undefined`** on Oxlint, for a person or for an agent under `fix --claude`.
4. **`arrow-body-style` and `unicorn/no-unreadable-iife` can't both be satisfied** in Oxlint core and ESLint core, for a function that's called on the spot and returns an object. `(() => { return { a: 1 }; })()` breaks the first and `(() => ({ a: 1 }))()` the second. Under `--fix-dangerously` they rewrite each other for ever. Zod's `util.ts` has one. The ESLint preset already turns off `unicorn/consistent-arrow-return-style` for the same kind of conflict.
5. **The CLI has no loose comparison,** and 3 strict pairs.

**Linter bugs** (`upstream.json` has each as a few lines of code):

| Bug | Tracker |
| --- | --- |
| Oxlint's `no-eq-null` fix deletes the comments between the operands: `value /* a */ == /* b */ null` becomes `value === null` | Not found. [oxc#30345](https://github.com/oxc-project/oxc/pull/30345) fixed the same thing in `eqeqeq` |
| Oxlint's safe `eqeqeq` fix rewrites `typeof x == variable` | [oxc#32152](https://github.com/oxc-project/oxc/pull/32152), open |
| Oxlint's dangerous fix for `react/exhaustive-deps` adds a function declared below the hook, then removes it for changing on every render, and so on for ever | [oxc#28591](https://github.com/oxc-project/oxc/issues/28591) is open on this fix's output, with [#28593](https://github.com/oxc-project/oxc/pull/28593) |

## 8. Agent-experiment subjects

They are in `examples/loose-equality/`, each with a `project/` folder that type-checks under `strict`, a README with the right and tempting answers, and hand-made variants. The oracle's verdict on each variant is in `examples.json`, and all of them match what the README says.

**A. Both values matter (`a-excalidraw-color-keys`).** Excalidraw's keyboard handler for the color picker has four `== null` checks. At two, `null` (black has no shades), `undefined` (a custom color) and `0` (the lightest shade) all arrive. One gets only `undefined` and one only `null`. Every linter's fix gives one type error and two silent breaks: Tab stops at an empty list, and a key past the end of a palette sets the color to `undefined`. The next step many would take, repairing the type error, leaves the other two. ESLint's second suggestion is right. Truthiness is wrong, because of the `0`.

**B. An id from a URL (`b-supabase-installed-integrations`).** `installation_id == installationId`, a number from an API against a string from a URL, typed `any` on one side. `===` compiles and never matches, so the page says nobody has the integration. **One line is ours:** Supabase converts both sides with `String()`, and we put the loose comparison back, because no such comparison exists in the corpus. The README says so.

**C. The control (`c-next-sorted-routes`).** Next.js's route sorter has three `!= null` beside seven `!== null`, on the same fields, typed `string | null`. `!== null` is right, and every fix writes it. Checking for `undefined` as well behaves the same and says something untrue, so the oracle gives it a verdict of its own.

### A write-from-scratch task (drafted, not built)

A small script that prints a shop's stock sheet from `products.json`: name, price and stock, one line per product. The request:

> Shops can now set a sale price and a low-stock level on each product. Show the sale price next to the normal price when there is one. Some things are given away, so it can be 0. Print LOW when the stock is under the product's `warnBelow`, and use 5 for products that don't have one. Setting it to 0 turns the warning off. If a product has a `note`, print it instead of the category; shops leave it empty when they want nothing there.

The request says what `0` and `""` mean and never mentions `null` or `undefined`. The data does: the export leaves a key out when it was never set, and has `null` when somebody cleared it. The types say `salePrice?: number | null`. A second version could type it `salePrice?: number` with the same data, to see whether an agent reads the file or trusts the type.

What an oracle can test, by running the script on each value of each field:

| Value | `salePrice` | `warnBelow` | `note` |
| --- | --- | --- | --- |
| missing | no sale price | warns under 5 | the category |
| `null` | the same | the same | the same |
| `0` or `""` | shows 0.00 | never warns | an empty column |
| a normal value | shows it | warns under it | shows it |

Each wrong check has its own failure. `=== null` prints `undefined` or `NaN` for the missing key. `=== undefined` prints `null`, or `0.00` for a price nobody set. Truthiness drops the free item and warns at 5 for a shop that turned it off. Then count how the checks are written (`leq-lib.cjs`), what the rules report, and what's left after `fix` and after `fix --unsafe`. The one to watch is a script that was right as written and wrong after the unsafe fix.

## 9. Reproducing

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
LEQ_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/leq-run-all.cjs   # --skip-history, --skip-census, --skip-types
```

About nine minutes, half of it in `leq-linters.cjs`. The AIDev pull (`scripts/aidev/leq_driver.sh`) downloads from Hugging Face and runs apart.

## 10. Files

- `inventory.json`: every comparison by operand, form, repo and file group.
- `linters.json`, `rule-census.json`, `rule-census.md`: what the rules report.
- `types.json`, `typed-rules.json`: declared types, what TypeScript and the type-aware rules catch, and the 193 sites.
- `fixes.json`: what each fix writes. `runtime.json`, `tsc-demo.json`: the fix, running.
- `codebook.json`, `labels-*.json`, `reading.json`: the hand reading, both readers, and the settled labels.
- `history-protocol.json`, `history-scan.json`, `history-labels.json`, `history-second-rater.json`, `history.json`: the search as planned, the pools, the labels and the result.
- `markers.json`: configs, guidance and disable comments.
- `aidev/summary.json`, `agent-runs.json`: agents.
- `calibration.json`, `upstream.json`: the 67 cases, and the linter bugs in small.
- `tables.md`: generated from all of these.

## References

- [AIDev dataset](https://huggingface.co/datasets/hao-li/AIDev), version 5.
- [oxc#32152](https://github.com/oxc-project/oxc/pull/32152), [oxc#30345](https://github.com/oxc-project/oxc/pull/30345), [oxc#28591](https://github.com/oxc-project/oxc/issues/28591).
- The commits in `history.json`, each by repo and SHA.
