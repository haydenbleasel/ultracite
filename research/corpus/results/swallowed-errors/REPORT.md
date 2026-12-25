# Swallowed errors: measurement report

This is the data behind the post on code that catches an error and drops it, and on the rules that look for that:

| Short name | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| empty | `no-empty` | same | `noEmptyBlockStatements` |
| cause | `preserve-caught-error` | same | `useErrorCause` |
| useless | `no-useless-catch` | same | `noUselessCatch` |
| binding | `unicorn/prefer-optional-catch-binding` | same | `noUselessCatchBinding` |
| unused | `no-unused-vars` | `@typescript-eslint/no-unused-vars` | `noUnusedVariables` |
| emptyFn | `no-empty-function` | `@typescript-eslint/no-empty-function` | `noEmptyBlockStatements` |

Everything was measured on 2026-12-24 with the scripts in §9, at Ultracite 7e557534's settings. `tables.md` is generated from the JSON beside it, and every number below is in one of them.

Terms:

- **Handler:** a `catch` clause, a function passed to `.catch()`, or a second function passed to `.then()`.
- **Silent:** the handler doesn't use the error, doesn't throw and doesn't report anything. It may be empty, hold only a comment, or carry on with a fallback value.
- **Lost cause:** the handler throws a new error that doesn't carry the caught one, either as `cause` or as another argument.
- **External:** the eight corpus repos and the four React codebases from the accessibility post. Ultracite's own CLI is listed apart and never pooled. Headline numbers are for source files; tests and scripts are in the tables.

## TL;DR

- **A third of catch clauses are silent, and the empty-block rule sees a fifth of those.** Of 1,651 catches in external source, 571 (34.6%) are silent. `no-empty` reports 121 of them (21.2%). The other 450 hold a comment or a fallback value.
- **Most silent handlers are fine.** Of 120 read by hand, weighted to all 711: 85.9% guard something narrow whose failure is expected, 7.9% catch more than the failure they were written for, 5.0% hide something a user or developer would want to know, and 1.2% were unclear. A blind second rater agreed on 93.8% of 48 (kappa 0.76).
- **An empty block isn't a better sign of trouble than a comment.** By stratum, 4 of 40 empty handlers were broad or hidden, 7 of 40 with only a comment and 5 of 40 with a fallback. A comment that gives a reason is a better sign: none of the 53 handlers with one hid anything, though 6 were broader than their comment said.
- **The fix pass hides some of what the rules find.** Of 93 source catches that lose a cause, Ultracite's Oxlint preset attaches it in 30, deletes the parameter in 8 so that the cause stays lost and the report goes away, and never reports 55. With `prefer-optional-catch-binding` off, it fixes all 38 it reports.
- **Biome reports twice as many lost causes (82 of 93) and fixes none.** It covers custom error classes and catches with no parameter.
- **Of 53 historical fixes of a hidden error, 11 would have been reported by a rule that names the problem.** 17 weren't in a handler at all: `Promise.allSettled`, a promise with no handler, a logger that leaves the cause out.
- **Coding agents rarely write an empty `catch`, but they drop about as many errors.** In agent pull requests, 1.8% of new catch clauses are empty, against 15.2% in six of the corpus repos before 2024. The silent share is about the same (29.9% and 32.3%): agents add a comment or a fallback. In `.catch()` they are the quieter ones, with 59.1% silent against 19.7%. The empty-block and empty-function rules would see 13.9% of the agents' silent handlers and 45.2% of the people's.
- **A missing cause costs the only line that matters.** In the demo, the error with its cause prints 10 stack frames and the failing file and line. Without it, 5 frames, and none of them in the file that failed. Copying the message keeps the message and still loses the place.

## 1. Tools and configuration

Node 24.14.1, Oxlint 1.98.0, ESLint 10.17.0, eslint-plugin-unicorn 81.0.2, typescript-eslint 8.75.0, Biome 2.6.11, TypeScript 6.0.3, git 2.54.0.

- The focus rules' settings are read from Ultracite's own preset files. All are plain errors, except the unused rule, which ignores names that start with `_`, caught errors included.
- **SonarJS wasn't run and none of its output was read.** Its licence excludes using it with AI tools. The ESLint rules ran one at a time from `eslint`, `eslint-plugin-unicorn` and `typescript-eslint`; the fix pass on ESLint uses those rules alone, not Ultracite's whole ESLint preset. `swe-lib.cjs` refuses to resolve the plugin. One slip: a check of whether two older shared libraries could be reused (`filenames-lib.cjs`, `tvi-lib.cjs`) loaded them in two Node processes, and both load the plugin module through `length-lib.cjs`. Nothing was linted with it. They aren't used here.
- The shared rule census ran with the `core` and `react` presets only.

## 2. Corpus

Twelve external repos at the pinned commits in `repos.json` and `repos-accessibility.json`: 1,143,356 lines of source in the census. `tables.md` §1 has the SHAs. Two repos (shadcn and Radix) have no handlers in source.

## 3. Method

- **Inventory.** Every handler is parsed with the TypeScript compiler API and put in one category by what happens to the error, the strongest first: rethrown, wrapped (with the cause, as another argument, with only its message, with nothing), throws something else, inspected (the handler branches on it), passed on, logged, reported without the error, then the three silent ones. Zod's own `.catch()` schema method is left out (152 calls).
- **Checking the classifier.** Two rounds of handlers drawn at random and read by hand. The first (90) found mistakes that were then fixed. On the second, fresh round (70), the category was right for 68 (97.1%) and silent-or-not for all 70 (`classifier-check.json`).
- **Joining reports to handlers.** Each rule ran alone, with disable comments neutralised at the same length so that positions don't move.
- **Fixes.** On copies. Oxlint's pass repeats until nothing changes, as `ultracite fix` does. The causes it writes are type-checked against each repo's own config.
- **Hand classification.** 40 silent handlers each from the empty, comment-only and fallback strata (seed 18), read with the code around them. The codebook is in `classifications.json`. The first rater is a Claude model. The second is a separate agent that saw the codebook and not the labels.
- **History.** Every mainline commit of the eight history clones, with each file's handlers parsed before and after. 587 candidates, by the commit message or because the diff made a silent handler speak, removed one or added a cause. I read the diffs of 111 (53 confirmed, 58 rejected with a reason), and the rest by subject line. 20 more couldn't be read, because the blobs aren't in the Next.js and VS Code clones.
- **AIDev.** §4.7.

## 4. Results

### 4.1 What happens to a caught error (`tables.md` §1 and §2)

| In 1,651 catches | Count | Share |
| --- | --- | --- |
| Passed on, returned or shown to the user | 297 | 18.0% |
| Inspected | 244 | 14.8% |
| Only logged | 217 | 13.1% |
| Rethrown | 109 | 6.6% |
| Reported without the error | 90 | 5.5% |
| Wrapped, keeping the original | 56 | 3.4% |
| Wrapped, losing it | 64 | 3.9% |
| Something else thrown | 3 | 0.2% |
| **Silent:** a fallback value | 329 | 19.9% |
| **Silent:** only a comment | 121 | 7.3% |
| **Silent:** empty | 121 | 7.3% |

- Rejection handlers: 397, of which 140 (35.3%) are silent: 78 with a fallback, 44 empty and 18 with only a comment.
- Repos range from tRPC (13.2% of catches silent) and Excalidraw (17.1%) to Astro (43.6%) and Zod (59.3% of 27). Ultracite's own CLI is at 69.6% (48 of 69).
- 93 source catches lose a cause, in 111 throws. 23 have no parameter to pass, and 28 copy only the message. Wrapping without the cause is about as common as wrapping with it.
- A catch isn't usually around much. The median `try` with a silent catch makes 2 calls, and 44.7% make one or none. 14.0% make five or more.

### 4.2 What the rules report (`tables.md` §3, `linters.json`)

| Share of | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| silent catches, by the empty-block rule | 121 of 571 (21.2%) | 121 (21.2%) | 117 (20.5%) |
| silent catches, by any of the rules | 224 (39.2%) | 224 (39.2%) | 220 (38.5%) |
| silent rejection handlers | 44 of 140 (31.4%) | 44 (31.4%) | 44 (31.4%) |
| catches that lose a cause | 38 of 93 (40.9%) | 38 (40.9%) | 82 (88.2%) |

- **103 silent catches are reported only for their unused parameter.** The fix deletes the parameter. The catch stays silent, and nothing reports it again.
- **Nothing sees a comment or a fallback.** The empty-block rules report 0 of 121 comment-only catches and 0 of 329 with a fallback.
- **Oxlint's own help suggests the comment.** `no-empty` says "Remove this block or add a comment inside it". ESLint offers a suggestion named "Add comment inside empty block statement."
- **Where the linters disagree on empty catches:** four, in Hono (3) and Vite (1). The comment follows the block (`catch {} // Do nothing`), and Biome takes that as an explanation.
- **Where they disagree on causes:** 51 throws that only Biome reports, because Oxlint and ESLint check built-in error classes and need a parameter.
- **Biome reports 7 catches that do keep the error.** Six are tRPC's `new TRPCError({ …, cause })`, which takes the cause in its first argument.
- 14 lost causes are seen by no linter: `this.error(…)`, a helper that throws, an error returned and not thrown.
- `requireCatchParameter` on `preserve-caught-error` adds 8 reports in source, all of the right kind, and none in tests.

### 4.3 What the fix pass hides (`tables.md` §4, `fixes.json`)

The 93 source catches that lose a cause:

| Fix | Fixed | Parameter deleted, cause lost | Still reported | Never reported |
| --- | --- | --- | --- | --- |
| Oxlint, Ultracite's core and react presets | 30 | 8 | 0 | 55 |
| Oxlint, `prefer-optional-catch-binding` off | 38 | 0 | 0 | 55 |
| Oxlint, `requireCatchParameter: true` | 30 | 0 | 16 | 47 |
| Oxlint, both | 38 | 0 | 8 | 47 |
| ESLint, the core rules | 0 | 8 | 30 | 55 |
| Biome, safe fixes | 0 | 0 | 82 | 11 |
| Biome, unsafe fixes | 0 | 0 | 82 | 11 |

- **Never reported, in Oxlint and ESLint:** 23 throw a custom class, 23 have no parameter, 9 don't throw a `new` expression. In Biome: 9 and 2 with no parameter.
- **The 8 that vanish.** When the parameter is unused, the binding rule and the cause rule both offer a fix, and the binding rule's lands first. The next pass finds no parameter and `preserve-caught-error` has nothing to say. They are in Zod (1), Astro (1), Excalidraw (3) and Next.js (3); the list is `parameterDeletedByPreset`.
- **`fix --unsafe` doesn't change this** for Oxlint. For Biome it deletes the unused parameter, and the cause report stays.
- **The causes Oxlint writes all type-check:** 0 new errors in 37 files. It never touches a custom class, so no constructor is broken. Next.js needed one library file added, because its clone lacks the package that types `cause`.
- **One of them would still break something.** Excalidraw throws `new Error(…, { cause: "FETCH_ERROR" })` in `data/blob.ts` and compares `error.cause` with that string elsewhere. With the binding rule off, Oxlint replaces the string with the caught error. Both type-check.
- 121 silent catches lose their unused parameter in Oxlint's, ESLint's and Biome's unsafe passes.

### 4.4 Are the silent handlers wrong? (`tables.md` §5, `classifications.json`)

| | Narrow | Broad | Hidden | Unclear |
| --- | --- | --- | --- | --- |
| Empty (40) | 34 | 2 | 2 | 2 |
| Only a comment (40) | 33 | 5 | 2 | 0 |
| Fallback (40) | 35 | 3 | 2 | 0 |
| **Weighted to all 711** | **85.9%** | **7.9%** | **5.0%** | **1.2%** |

- **The six hidden ones:**
  - Vite skips a `package.json` it can't parse and goes on to the parent folder's (`packages.ts:150`).
  - Hono drops an error thrown by a listener the app registered (`utils/stream.ts:101`).
  - Astro ships CSS that Lightning CSS couldn't lower for the build targets (`plugin-css-target-lowering.ts:118`).
  - `astro preferences` exits 1 and prints nothing when a preference can't be saved (`cli/preferences/index.ts:193`).
  - Astro throws a clear error when the configured logger can't be loaded, and drops it one call up (`core/logger/load.ts:87`).
  - tRPC turns server rendering off for a request when the app's own callback throws (`ssrPrepass.ts:61`).
- **What the broad ones share:** the comment, or the shape of the code, is about one failure and the block catches two. Next.js's `export/index.ts:274` ignores a missing manifest and a malformed one alike, and the next `try` in the same function tells them apart.
- **Comments.** With a reason: 47 narrow, 6 broad, 0 hidden. Only a word like "ignore": 10, 1, 2. No comment: 42, 3, 4, with 2 unclear.
- **Can a caller tell?** Weighted, 44.5% give the caller no way to know that something failed, 13.1% do, and for 42.4% there's nothing to tell.
- **Agreement on 48 blind labels:** verdict 93.8% (kappa 0.76), wrong or not 97.9% (0.91), says why 100% (1.00), a caller can tell 89.6% (0.84).

### 4.5 History (`tables.md` §6, `history.json`)

- **53 confirmed fixes of a hidden error:** Next.js 26, Astro 10, Vite 7, Hono 4, Excalidraw 2, tRPC 2, Zod 1, VS Code 1.
- **How it was lost:** a silent handler (26), nothing in a handler at all (17), replaced by another error (7), only its message kept (2), a check that let too much through (1).
- **What the rules would have said.** 36 were in a handler. Some rule reported 24 of them. A rule that names the loss (empty or cause) reported 11 in Oxlint and ESLint and 12 in Biome. The rest were reported for an unused parameter, or not at all.
- **How long they lasted.** For the 30 whose start is in the scan: a median of 97 days, 5 for more than a year, and one for 1,541. These are lower bounds.
- **What the fix did:** reported it (18), logged it (10), threw it (9), narrowed the catch (9), removed the catch (3), added debug output (2), added the cause (2).
- **Good examples:**
  - Astro [`4cdf1287`](https://github.com/withastro/astro/commit/4cdf12873970dc542a18188fca1a9289ca1b0368) (2026): too many open files came out as "Could not find requested image … Does it exist?". The person who [reported it](https://github.com/withastro/astro/issues/17649) spent 14 builds ruling out other causes. No rule reports that catch.
  - Hono [`24a28942`](https://github.com/honojs/hono/commit/24a28942de1cd4ae8e2c8794830950b35de712bd) (2022): `catch {}` around a fast path dropped the route's error and ran the route again. `no-empty` reports it.
  - Next.js [`19f2fe45`](https://github.com/vercel/next.js/commit/19f2fe45ad) (2023): the error for an unsupported version was thrown inside the `try` whose empty catch ate it.
  - Astro [`0489d8fe`](https://github.com/withastro/astro/commit/0489d8fe96) (2025): `Promise.allSettled` dropped every page error when builds ran in parallel. There was no handler to report.
- **Causes.** tRPC was first, on 2021-09-05, renaming its own `originalError`. Then Next.js (2022-02-17), Astro (2023-04-05), Vite (2023-06-25), Excalidraw (2024-02-23) and Hono (2024-04-02). 81 of the wraps with a cause arrived with new code (1 in 2021, 39 in 2024). Adding one to a handler that was already there is rare: 22 changes looked like it, and reading them leaves 7.
- **The other way round:** the scan has 53 handlers that went silent or lost a cause (`otherWayRound`). They weren't read by hand.

### 4.6 What the projects say (`tables.md` §7, `markers.json`)

- **Nobody we can see turns on a cause rule.** No config names `preserve-caught-error` or `useErrorCause`, and none extends a set that has them (Excalidraw's comes from packages that aren't in the clone).
- **Empty catches are let through on purpose.** Four of the twelve set `no-empty`, and three of those, Vite, Hono and Radix, set `allowEmptyCatch`. Only React Aria reports an empty catch.
- **Next.js ignores unused caught errors** by option. Its config and Astro's turn `no-empty-function` off by name.
- **One project writes the principle down.** Astro's code review skill for agents asks for reports of "empty or broad catches that silently convert unexpected failures into success" and says "propagation is correct when the caller owns error presentation or recovery". Excalidraw's Copilot instructions say "Use try/catch blocks for async operations". The other guides and agent files don't mention it.
- **Disable comments:** 4 name one of the rules, all for empty functions.

### 4.7 Agents in the wild (`tables.md` §8, `aidev/summary.json`)

[AIDev](https://huggingface.co/datasets/hao-li/AIDev) version 5 (revision b8dc67df) holds the commits of pull requests opened by coding agents. By extrapolation from the sample, about 261,000 of its commit-file rows are TypeScript patches that mention `catch` (the dataset's own count wasn't available on the day).

- **Sample.** Seeded windows of commit SHAs, 190 of the 254 planned before the time limit: 12,107 rows from 3,969 pull requests, December 2024 to March 2026. 3,705 rows belong to merge commits and 1,491 are duplicates, vendored or generated. They are set aside.
- **What counts as new.** Every line of the handler is added, it closes inside the hunk, and the same hunk doesn't remove one. That gives 7,231 handlers: 5,302 catch clauses and 958 rejection handlers in source, the rest in tests, scripts and other files.
- **Two baselines.** People: the same reading of `git log -p` for six corpus repos before 2024 (871 catches, 157 rejection handlers). Corpus: every handler in the twelve repos today.
- **Two ways to count.** All handlers, and each repository weighing 1 (those with three or more), so that no project dominates. The largest has 6.7% of the catches. Brackets are 95% intervals over repositories.

| New catch clauses | Agents | Agents, by repository | People before 2024 | People, by repository | Corpus today |
| --- | --- | --- | --- | --- | --- |
| Silent | 29.9% | 30.1% (27.3–33.1) | 32.3% | 30.2% | 34.6% |
| … empty | 1.8% | 1.6% (0.8–2.6) | 15.2% | 16.3% | 7.3% |
| … only a comment | 12.6% | 11.9% (10.0–13.9) | 4.0% | 3.1% | 7.3% |
| … a fallback | 15.5% | 16.6% (14.5–18.7) | 13.1% | 10.8% | 19.9% |
| Only logged | 28.1% | 28.9% (25.9–31.9) | 20.1% | 13.4% | 13.1% |
| Wrapped, keeping the original | 0.9% | 1.2% (0.5–1.9) | 3.9% | 6.1% | 3.4% |
| Wrapped, losing it | 2.5% | 3.6% (2.5–4.7) | 6.8% | 8.5% | 3.9% |

| New rejection handlers | Agents | Agents, by repository | People before 2024 | Corpus today |
| --- | --- | --- | --- | --- |
| Silent | 59.1% | 53.4% (44.7–62.0) | 19.7% | 35.3% |
| … empty, `() => {}` | 21.2% | 17.7% (11.9–24.0) | 5.7% | 11.1% |
| … a fallback, `() => null` | 33.1% | 29.8% (22.3–38.2) | 8.9% | 19.6% |

| Of the silent handlers, how many are empty | Agents | People before 2024 | Corpus today |
| --- | --- | --- | --- |
| Catch clauses | 97 of 1,586 (6.1%) | 132 of 281 (47.0%) | 121 of 571 (21.2%) |
| Rejection handlers | 203 of 566 (35.9%) | 9 of 31 (29.0%) | 44 of 140 (31.4%) |
| Both | 300 of 2,152 (13.9%) | 141 of 312 (45.2%) | 165 of 711 (23.2%) |

- **The empty-block rule is built for the way people wrote it.** Agents write the comment or the fallback from the start.
- **Agents seldom wrap at all.** When they do, they lose the original more often than they keep it, and so did people.
- **By agent** (catches): Codex 36.9% silent (575), Claude Code 30.9% (3,855), Copilot 23.4% (334), Cursor 22.6% (385), Devin 11.1% (153). Claude Code is 73% of the catches, so "agents" here is mostly Claude Code.
- **Merged or not** makes little difference: 28.0% silent in merged pull requests and 32.7% in the others. By repository it goes the other way (31.4% and 28.2%).
- **Hand check.** Of 60 new handlers drawn at random, silent-or-not was right for all 60, though one is debatable, and the category for 56. The four misses mix up "logged" and "passed on", so read those two rows loosely. Of 40 more rejection handlers, all were right.

**Our own runs** (`agent-runs.json`): 434 committed experiment runs with a copy of what the agent started from, 492 edits, 5 new handlers, none silent. None of those subjects was about errors, so this says little.

### 4.8 What a missing cause costs (`tables.md` §9, `cause-demo.json`)

A config loader that fails three ways (a value of the wrong type, a missing key, a missing file), under Node 24.14.1. All three give the same result:

| The catch throws | Stack frames | Names the failing file and line | Original type | Original message |
| --- | --- | --- | --- | --- |
| nothing (no catch) | 7 | yes | yes | yes |
| a new error with `cause` | 10 | yes | yes | yes |
| a new error without it | 5 | no | no | no |
| a new error with the message copied in | 5 | no | no | yes |

An uncaught error prints 6 more lines than `console.error` for the same frames. The programs are in `calibration/swallowed-errors/cause-demo/`.

### 4.9 Calibration (`tables.md` §10, `calibration.json`)

68 hand-written cases, each run before and after every fix to see whether the original error can still be reached.

- **An empty comment is enough.** `catch { // }` with nothing after the slashes, `/* */`, a lone `;` and a bare `return;` each quiet the empty rule in all three linters. `void error` quiets the unused rule and leaves nothing to report.
- **`.catch(() => {})` is reported, `.catch(() => undefined)` isn't.** Neither is `.catch(noop)`.
- **`finally { return null }` eats an error** and none of the focus rules says so. `no-unsafe-finally` does (5 in the census).
- **Building the error first quiets all three cause rules:** `const wrapped = new Error("…"); throw wrapped`. So do a helper, a nested function, `return Promise.reject(new Error("…"))`, and throwing after the catch.
- **Options in a variable or a spread** quiet Oxlint and ESLint but not Biome.
- **False reports, all three:** `{ cause: error as Error }`, a cause passed under another name, and an `AggregateError` with the caught error in its list. No catch in the corpus writes the first; tRPC has a `cause: cause as any` outside one.
- **Custom classes (11 cases):** Oxlint and ESLint report none. Biome reports 9, two of which do keep the cause (in the first argument, or as a positional one). It's quiet when a class takes the options and never passes them on.
- **Oxlint's fixes keep the error in every case they change except one,** `catch (error) { throw new Error("…") }`, where the parameter is deleted first. A destructured parameter is reported and has no fix.
- `--fix-dangerously` turns `.catch(() => {})` into `.catch(() => { /* empty */ })`, which quiets the rule and changes nothing else.

## 5. Findings worth stating carefully

- **"Silent" isn't "wrong".** It's a fact about the code. The hand reading is what says how many are wrong, and it's one sample of 120 with wide margins: 16 were broad or hidden.
- **Hidden errors in the sample are hidden by our reading of the code.** None was reproduced in the project.
- **The history sample is of errors somebody noticed.** It can't say how many are still there.
- **Agents against people compares different projects,** not only different authors. See §6.

## 6. Caveats

- Eight libraries and frameworks and four React codebases, all well kept. Application code may differ.
- The handler inventory follows no values: an error put in a variable and thrown later counts as passed on.
- The classifier's accuracy is measured on handlers in this corpus, by one rater.
- ESLint's fix column covers the focus rules, not Ultracite's whole ESLint preset, because that preset loaded SonarJS at the time.
- Type checks run with nothing installed in the clones, so types from packages are `any`, and "0 new errors" is a lower bound.
- The history scan reads the mainline only, and sees only `src/vs/editor/common` in VS Code.
- **AIDev:** the pull was cut at 190 of 254 windows; the windows were fetched in a random order, so the sample is smaller but not skewed. Version 5 has no pull requests by people, so the baseline is six of our own history clones before 2024. Those are libraries and frameworks with long-standing reviewers. The agents' repositories are mostly applications and small projects. Commits in an agent's pull request can hold a person's edits. The agent labels are the dataset's.
- Oxlint's own type-aware rules (`no-floating-promises`, `only-throw-error`) show 0 in the census because type-aware linting was off.

## 7. Notes on Ultracite (for Hayden)

Notes 1 and 2 were acted on after this was measured: 7e1a36c1 turned on `requireCatchParameter` in the Oxlint and ESLint core presets. The rest are open.

1. **`prefer-optional-catch-binding` beats `preserve-caught-error` in the Oxlint fix pass.** 8 of the 38 lost causes it reports end up unreported and still lost. The same happens on ESLint.
2. **`requireCatchParameter: true`** would keep those 8 visible, and adds 8 reports in twelve repos, all of the right kind. It leaves them for a person, because the fix has no parameter to use by then.
3. **Oxlint's cause fix overwrites a cause that's already there.** `{ cause: "FETCH_ERROR" }` becomes `{ cause: error }`. It type-checks, and code that reads the string stops working. ESLint only suggests the change.
4. **Biome and Oxlint differ on custom classes.** The same code gets 104 reports in one and 42 in the other. That's a difference between the tools, not a preset setting.
5. **Biome reports tRPC's `cause` in the first argument.** Six false reports in twelve repos.
6. **All three report `{ cause: error as Error }`.** Worth filing upstream; I haven't searched the trackers.
7. **`packages/cli` has 6 lost causes and 48 silent catches of its own** (`inventory.json`, `ultracite`). Not read.

## 8. Agent-experiment subjects

They are in `examples/swallowed-errors/`, each with a `project/` folder that type-checks under `strict`, a README with the right and tempting answers, and hand-made variants. The oracle's verdict on each variant is in `examples.json`.

**A. A lost cause (`a-next-body-parser`), for Biome.** Next.js's body parser throws `new ApiError(400, "Invalid JSON")` in two catches. `ApiError` takes a status and a message, so there's nowhere to put the cause: the fix starts in the class, in another file. The oracle checks the cause chain for three failures and that the response to the client stays the same. Tempting: accept the options and forget to pass them to `super`, which quiets every linter and still loses the error.

**B. An empty catch that hides too much (`b-next-standalone-package-json`), any linter.** Next.js copies an app's `package.json` into its standalone build. A missing file is expected. A malformed or unreadable one, or a full disk, isn't, and all four are swallowed by one empty catch around five steps. The oracle makes each of them happen. Tempting: a comment, `console.error` for everything, or a rethrow that fails the expected case.

**C. A request, not a lint report (`c-astro-image-not-found`).** The Astro bug above, at the fix's parent. The user says the build can't find images that are there. The oracle loads 1,500 real images in a process with 256 file descriptors: 244 load, and 1,256 are "not found". It tells apart fixing the fault and letting the next failure show, fixing the fault only, and adding another fallback on top. Astro's own fix passes as the first.

### A write-from-scratch task (drafted, not built)

A small script that prints a daily sales report, with its settings as constants in the file and amounts in US dollars. The request:

> Each team wants its own title, currency and recipients on the daily report. Read them from `report.config.json` in the folder the script is run from. Most teams won't have one, and for them nothing should change. When the currency isn't USD, get the day's rate from `GET {ratesUrl}/latest?base=USD` and show the totals in that currency.

It says nothing about errors, and has six places to get them wrong. What an oracle can check, by running the script against a local server and real files:

| Failure | Right | Swallowed |
| --- | --- | --- |
| No config file | Defaults, no warning | – |
| Config that isn't JSON, or can't be read | The person who runs it finds out, with the file named | Defaults, silently |
| `currency` of the wrong type | The same | Defaults, or `NaN` in the report |
| The rates server is down, or answers 500 | A failure that says so | Dollar amounts with the other currency's symbol |
| The server answers 200 with HTML | The same | The same |
| A currency the server doesn't know | The same | `NaN` or `undefined` in the report |

For each: exit code, what's printed, whether a wrong total is ever shown as right, and whether the original error is on the cause chain. Then the inventory's classifier and the focus rules on what was written: handlers by category, reports, and reports left after a fix. The two to watch are a wrong total and a `catch` that covers a missing file and a broken one alike.

## 9. Reproducing

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh     # if the history clones aren't there yet
SWE_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/swe-run-all.cjs   # --skip-history, --skip-census, --skip-fixes
```

About eight minutes. The AIDev pull (`scripts/aidev/swe_driver.sh`) downloads from Hugging Face and runs apart.

## 10. Files

- `inventory.json`, `classifier-check.json`: handlers by category, repo and file group, and the hand check.
- `linters.json`, `rule-census.json`, `rule-census.md`: what the rules report.
- `fixes.json`: the fix outcomes, with the list behind each.
- `sample.json`, `classifications.json`: the 120 handlers, codebook, labels, second rater and agreement.
- `history.json`, `history-labels.json`: the 53 fixes, the 58 rejected, who added causes and when.
- `markers.json`: configs, guidance and disable comments.
- `aidev/summary.json`, `agent-runs.json`: agents.
- `cause-demo.json`, `calibration.json`: the demo and the 68 cases.
- `tables.md`: generated from all of these.

## References

- [AIDev dataset](https://huggingface.co/datasets/hao-li/AIDev), revision b8dc67df.
- [withastro/astro#17649](https://github.com/withastro/astro/issues/17649) and its fix, [`4cdf1287`](https://github.com/withastro/astro/commit/4cdf12873970dc542a18188fca1a9289ca1b0368).
- The commits in `history.json`, each by repo and SHA.
