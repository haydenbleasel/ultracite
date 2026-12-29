# Tests that can't fail: measurement report

This is the data behind the post on tests that pass whatever the code does, and on the lint rules meant to catch them. The rules that ask whether a test can fail:

| Question | Oxlint and ESLint | Biome |
| --- | --- | --- |
| Is there an assertion? | `expect-expect` | `useExpect` |
| Is the assertion finished, and awaited? | `valid-expect`, `valid-expect-in-promise` | – |
| Might it be skipped over? | `no-conditional-expect` | `noConditionalExpect` |
| Is it in a test? | `no-standalone-expect` | `noMisplacedAssertion` |
| Does the test run? | `no-disabled-tests`, `no-focused-tests` | `noSkippedTests`, `noFocusedTests` |
| Does `toThrow` say which error? | `require-to-throw-message` | – |
| Does the test end with an assertion? (Jest preset only) | `prefer-ending-with-an-expect` | – |

Everything was measured on 2026-12-29 with the scripts in §9. **"The presets" means Ultracite's presets at `8881828c`.** The Vitest presets then had `prefer-to-be-truthy` and `prefer-to-be-falsy` on. `8458c8ff` replaced them with `prefer-strict-boolean-matchers` the same day, and §4.5 measures that rule too. `tables.md` is generated from the JSON beside it, and every number below is in one of them.

Terms:

- **A test** is one call to `test`, `it` or a variant (`.each`, `.skip`, `.skipIf`, `test.fixme` and so on). A table of cases counts once.
- **No assertion of its own** means nothing in the test's body is an assertion the script knows. It may still check something, through a helper for example.
- **Loose** assertions are `toBeTruthy`, `toBeFalsy`, `toBeDefined`, `not.toBeNull`, `not.toBeUndefined`, `not.toThrow`, `toThrow()` with no argument, `toHaveBeenCalled()` and `assert.ok(value)`.
- **Vitest and Jest files** are the ones the rules are written for: 5,108 files and 52,134 tests. **Other runners** are Mocha, `node:test`, Playwright, Bun and Deno: 3,563 files and 52,795 tests. VS Code's own suite is Mocha with `assert`, 45,056 tests, and is only ever in the second group. Its Copilot extension's tests are Vitest and in the first.

## TL;DR

- **The rules find a missing assertion, not a useless one.** Of 35 small tests that pass when the code returns a wrong value, Oxlint and ESLint report 16 and Biome 9. No linter reports `expect(true).toBe(true)`, a value compared with itself, or `toBeDefined()` on `null`. Of 22 sound tests, each reports 6 (§4.10).
- **A suite can stop working and look cleaner.** I replaced nearly every assertion in our own CLI suite with `expect(true).toBe(true)`. It went from catching 602 of 784 planted bugs to 117. The rules that ask whether a test can fail went from 51 reports to 39 (§4.6).
- **`expect-expect` is nearly always looking at a helper.** Of its 3,768 reports, 80.5% are tests that check through a function the rule can't see into, and 8.6% are tests that check nothing (132 read, weighted). Most of those have an empty body (§4.3).
- **7.4% of 104,929 tests have no assertion of their own,** and for only 402 of those 7,681 did the script find no other check. Another 274 are empty (§4.1).
- **ESLint's `--fix` made 6,798 assertions looser and gave 1,383 a new meaning.** The second is the one that bites: `toHaveBeenCalled()` becomes `toHaveBeenCalledWith()`, which asserts that there were no arguments. On our own suite it makes 246 of 1,910 tests fail. Oxlint's `--fix` does neither (§4.5).
- **Loosening `toBe(true)` to `toBeTruthy()` cost our suite nothing.** 309 assertions loosened, no planted bug lost of 602, and none of 155 dropped `await`s either. Making everything `toBeDefined()` lost 180 (§4.6).
- **Going the other way changes more than style.** `prefer-strict-boolean-matchers` rewrites 1,506 assertions, and in at least 681 (45.2%) the value isn't a boolean, so the test would start failing. On the ten repos that use the Vitest preset it's at least 127 of 520 (§4.5).
- **When a test was passing for the wrong reason, a linter often couldn't have said so.** Of 36 repairs in eight projects' histories, 15 were invisible to all three linters as the files stood: every missing `await`, and every test that never ran. An unfinished assertion stood for a median of 759 days, a committed `.only` for one (§4.7).
- **Coding agents add fewer hollow tests than people did.** Of 23,229 tests in agents' pull requests, 1.3% have no assertion of their own and 0.1% only a constant. In six of these projects before 2024 it was 7.5% and 0.4%. The projects aren't the same ones, so that's a comparison with a large asterisk (§4.9).

## 1. Tools and configuration

Node 24.14.1, Bun 1.5.0, Oxlint 1.99.0, ESLint 10.17.0, `@vitest/eslint-plugin` 1.6.28, `eslint-plugin-jest` 29.18.3, typescript-eslint 8.77.0, Biome 2.6.12, TypeScript 6.0.3, git 2.54.0.

- The rules' settings are read from Ultracite's own preset files.
- **SonarJS wasn't loaded.** Its licence excludes using it with AI tools.
- **`prefer-comparison-matcher` stops ESLint.** It throws without type information when `settings.vitest.typecheck` is on, which Ultracite's preset sets. Four files in the corpus trip it. Where a run had to finish, that rule was left out, and it says so.
- Every fix ran on copies in a scratch folder with no `node_modules`.

## 2. Corpus

Twelve external repos at the pinned commits in `repos.json` and `repos-accessibility.json`: 8,671 test files, 104,929 tests, 232,488 checks. Ultracite's own suite (62 files, 1,752 tests) is listed apart and never pooled. `tables.md` §1 has the SHAs and the runner of every file.

- Six of the twelve are sparse clones. For this topic they hold every test file at the pinned commit.
- Fixtures are left out: test files that a project's own tests feed to a tool, and example projects.
- **VS Code is half of it,** with 54,512 tests. Pooled numbers over all runners are mostly about VS Code and its `assert` style. The Vitest and Jest numbers aren't: Next.js has 12,836, Supabase 9,121, VS Code's Copilot 8,855, React Aria 6,183.

## 3. Method

- **Runner.** From a file's imports first, then the nearest config, then globals.
- **Inventory.** The TypeScript parser. Helpers are followed in the same file and through relative imports. What isn't an assertion is sorted into: an empty body, a helper that asserts, a type assertion, a call that asserts by its name (`expectFoo`, `assertBar`), a query that throws when it finds nothing (`getByText`, `waitFor`), a helper that isn't in the checkout, a title that says nothing should throw, and the rest.
- **What the rules report.** Each rule at the presets' settings. One preset per repo: Jest's for Next.js and React Aria, Vitest's for the others.
- **Reading.** 317 of Oxlint's reports, in strata, with the codebook written first (`codebook-reports.json`). A second agent read 88 without seeing the labels: 94.3% agreement, Cohen's kappa 0.94. Shares are weighted back to all the reports.
- **Fixes.** Every fix path of every linter, on copies. Each assertion is followed from the file before to the file after.
- **Types.** What a boolean assertion receives, from the TypeScript checker with each repo's own options. Nothing is installed in the clones, so where a type doesn't resolve, the expression decides if it can (a comparison is a boolean, `querySelector` isn't), and otherwise it's "can't tell".
- **Mutation.** §4.6.
- **History.** The kinds, search terms, quotas and codebook were written before the search (`history-protocol.json`). It read every diff in six clones (33,109 commits, 8,666 of them touching tests) and every commit message in eight (150,443).
- **AIDev.** §4.9.
- **Our own tests.** The calibration cases, the subjects and our suite are the only code that ran. No clone's test ever did.

## 4. Results

### 4.1 The tests (`tables.md` §1, `inventory.json`)

| | Tests | No assertion of its own | Only loose ones | Only snapshots | Only constants |
| --- | --- | --- | --- | --- | --- |
| All twelve | 104,929 | 7,681 (7.4%) | 1,191 (1.1%) | 2,064 | 70 |
| Vitest and Jest | 52,134 | 3,750 (7.2%) | 795 (1.5%) | 2,064 | 17 |
| Vitest | 33,264 | 1,733 (5.2%) | 591 (1.8%) | 1,593 | 8 |
| Jest | 18,870 | 2,017 (10.8%) | 204 (1.1%) | 471 | 9 |

What the 7,681 do instead:

| | All | Vitest and Jest |
| --- | --- | --- |
| Call a helper that asserts | 5,543 | 2,476 |
| Call something named like an assertion | 753 | 327 |
| Nothing the script could find | 402 | 179 |
| Have an empty body | 274 | 272 |
| Call a helper that isn't in the checkout | 266 | 104 |
| Use a query that throws | 208 | 173 |
| Assert a type | 205 | 199 |
| Say in the title that nothing should throw | 25 | 17 |
| Call a helper that throws | 5 | 3 |

- **Empty bodies are one project's habit.** 263 of the 274 are in Next.js. 107 of those are skipped, 40 of them in one file, and the other 156 run and pass under titles like "skipped in dev mode".
- **Repos differ a lot.** 14.3% of Next.js's tests have no assertion of their own, 13.3% of Zod's, and 0.8% of Supabase's. For Zod it's helpers and type tests.
- **Assertions are mostly exact.** 149,502 of 232,488 checks compare with a value. 11,969 (5.1%) are loose, and 5,130 of those are `assert.ok(value)`, 4,703 of them in VS Code.
- **`toBe(true)` appears 5,374 times and `toBeTruthy()` 1,125.** `toBe(false)` 4,125, `toBeFalsy()` 409.
- **80 assertions never happen,** because `expect(x)` has no matcher or the matcher isn't called. 37 are in Zod.
- No test in the corpus is focused.

### 4.2 What the rules report (`tables.md` §2, `linters.json`)

Vitest and Jest files, 52,134 tests:

| | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| No assertion | 3,768 | 3,689 | 3,677 |
| Conditional `expect` | 5,211 | 5,065 | 5,361 |
| Doesn't end with an assertion (Jest) | 4,222 | 5,234 | – |
| `toThrow()` with no message | 1,670 | 1,670 | – |
| `expect` outside a test | 999 | 964 | 2,435 |
| Unfinished or un-awaited `expect` | 456 | 245 | – |
| Disabled test | 355 | 353 | 346 |
| Focused test, `expect` in a promise | 0 | 0 | 0 (focused only) |

- **The rules that ask for another matcher are far louder.** `prefer-strict-equal` has 15,874 reports in Oxlint, `prefer-expect-resolves` 9,489, `consistent-test-it` 8,583, `prefer-to-be` 4,463, `prefer-to-be-truthy` 3,681 and `-falsy` 3,153.
- **The presets match on file names, not on the runner.** On the other runners' files, `expect-expect` still reports 4,867 tests in Oxlint, 4,865 of them in VS Code's Mocha suite. 2,749 of those check through a helper, and 1,328 call an assertion imported by name (`import { deepStrictEqual } from 'assert'`), which the rule doesn't count.
- **None of them says what to assert.** Oxlint's message is "Test has no assertions", with "Add assertion(s) in this Test". `valid-expect`'s help suggests `toBeDefined` for a missing matcher.
- **The shared rule census can't see any of this,** because its file lists leave tests out. `rule-census.md` has every test rule at zero.

**Where the linters disagree.** Every class has a minimal case in `calibration/test-assertions/disagreements.txt`, run through each linter (`tables.md` §10).

| Rule | What differs | Who's right |
| --- | --- | --- |
| No assertion | Oxlint and `bun lint` miss an `expect` in an object's method inside a promise, and one after an unbraced `if` inside `.then()`, and report the test. 9 tests | ESLint and Biome |
| | Biome skips `.each` tables. Most of the 105 tests it leaves out | Oxlint and ESLint |
| | Biome reports a skipped test with nothing in it; the others leave that to `no-disabled-tests` under Vitest. Most of 23 tests | either |
| Conditional | Biome counts `assert` and `expectTypeOf` inside an `if` | Biome on `assert`, the others on types |
| | Biome misses an `expect` in a callback inside an `if` | Oxlint and ESLint |
| | Oxlint, ESLint and `bun lint` report `expect.any()` picked by a ternary as an argument | Biome |
| Unfinished | Oxlint and `bun lint` report Chai's `expect(x).to.equal(3)` as an unknown modifier. 213 reports, nearly all in VS Code's Copilot | ESLint |
| | All report Chai's `.to.be.true` and a message held in a variable | none of them |
| | Oxlint and ESLint report `expectTypeOf<T>(x)`, whose check is in the type | `bun lint` |
| | All report an assertion kept in a variable and awaited later | none of them |
| Outside a test | Biome reports `test.runIf` and `test.skipIf`. 200 tests in Vite alone | Oxlint and ESLint |
| | Biome and `bun lint` report a test made with `test.extend` | Oxlint and ESLint |
| | Biome reports an `expect` in a helper at the top of the file, unless `expect` comes from `@jest/globals` | the others |
| Disabled | Biome misses `test.skip.each` | Oxlint and ESLint |
| | Only ESLint sees `{ skip: true }` and `ctx.skip()` | ESLint |
| Ends with an assertion | Oxlint accepts a helper named `expect…`; ESLint reports it. Most of the 1,099 tests only ESLint reports | Oxlint |

### 4.3 How often the reports are right (`tables.md` §3, `reading.json`)

| Rule | Reports | Read | What they are, weighted |
| --- | --- | --- | --- |
| `expect-expect` | 3,768 | 132 | checks through a helper 80.5%, **checks nothing 8.6%**, asserts a type 6.4%, runs the code to see that it doesn't throw 2.5%, another assertion 2.0% |
| `no-conditional-expect` | 5,211 | 62 | the suite chooses the branch (an environment flag, a row of a table) 77.1%, guarded by an earlier assertion 16.2%, **can pass without its assertion 6.7%** |
| `no-standalone-expect` | 999 | 40 | in a test the rule doesn't recognise 93.5%, in a hook or helper 6.5%, **really outside a test 0** |
| `valid-expect` | 456 | 43 | works as written 71.6%, a type assertion 14.4%, **broken 14.1%** |
| `no-disabled-tests` | 355 | 40 | says why or links to an issue 73.3%, **says nothing 26.7%** |

- **Most of what `expect-expect` is right about is empty.** All 10 empty tests in the sample check nothing. Of the 24 where the script found no check, 7 check nothing, 11 run the code to see that it doesn't throw, and 6 do check.
- **`valid-expect` has the best finds.** Its 8 broken ones include `.toBeNull;` without parentheses, `expect(a === b)` and `expect(x)` alone. Chai's style in one codebase is most of the noise.
- **`no-standalone-expect` was never right in 40.** Projects wrap `test` (Supabase's `withTestDatabase`), build their own (Vite's `it`, from `createModuleRunnerTester`) or pick one with a ternary (Next.js's `itTurbopackDev`), and the rule needs those names.

### 4.4 What gets past them (`tables.md` §4, `past.json`)

A script found the candidates in Vitest and Jest files, and I read some of each. "Can't fail" means the assertion is true whatever the code does.

| Shape | Candidates | Reported by no linter | Read | Can't fail | Barely | May not run | Fine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Only a constant, `expect(true).toBe(true)` | 12 | 12 | 12 | 9 | 3 | | |
| A value compared with itself | 7 | 6 | 6 | 6 | | | |
| Only its own mocks or literals | 7 | 7 | 7 | 4 | | | 3 |
| Only `toBeDefined()` | 113 | 100 | 20 | 5 | 3 | | 12 |
| Only `not.toThrow()` | 97 | 93 | 20 | | | | 20 |
| After an early return | 78 | 66 | 20 | | | 17 | 3 |
| Only in a loop | 356 | 179 | 20 | | | 3 | 17 |
| Only in a callback | 78 | 21 | 20 | 1 | | 2 | 17 |
| Only in a `.then()` | 13 | 3 | 3 | | | | 3 |

- **Constants and self-comparisons are nearly always real, and no test rule looks for them.** Next.js has [`expect(finalValueB).toBe(finalValueB)`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/test/e2e/app-dir/use-cache/use-cache.test.ts#L345) in a test about revalidating after a redirect. Zod has several placeholders.
- **Most of the "may not run" ones are on purpose.** 11 of the 17 early returns depend on the suite's configuration. The other 6 depend on the run: four of VS Code's memory tests return early when their mock context has no storage folder.
- **`not.toThrow()` alone was fine in all 20.** That's what those tests are about.

**`toBeDefined()` on `null`.** `Headers.get()`, `getAttribute()` and `querySelector()` give `null` when there's nothing, and `null` is defined. Of 1,283 `toBeDefined()` checks, 67 are on such a call. 16 of those sit behind an optional chain, so `undefined` is possible. **The other 51 can't fail,** in 40 tests, 5 of which check nothing else. 33 are in Next.js, 13 in React Aria, 4 in Excalidraw and 1 in Hono, where a test named "should not remove Content-Length when not compressing" [would pass with the header removed](https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/middleware/compress/index.test.ts#L150). No linter says anything, and `valid-expect` recommends the matcher.

**`not.toThrow()` on an async function.** An async function rejects instead of throwing, so Vitest's matcher passes. There are 8, all in [one Hono file](https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/request.test.ts#L374). A rejection would still reach Vitest as an unhandled error and fail the run, though not the test. Bun's matcher does wait (§4.10).

### 4.5 What the fixes do (`tables.md` §5, `fixes.json`)

Presets at `8881828c`, their test rules only, on copies of the 5,108 Vitest and Jest files. All twelve repos were pooled; Astro has none.

| | ESLint `--fix` | Oxlint `--fix` | Oxlint `--fix-dangerously` | Biome `--write --unsafe` |
| --- | --- | --- | --- | --- |
| Files changed | 4,697 | 4,893 | 4,956 | 1,189 |
| Assertions changed | 23,761 | 13,209 | 35,415 | 0 |
| **Looser** | **6,798** | 0 | 6,786 | 0 |
| Stricter (`toEqual` to `toStrictEqual`) | 0 | 0 | 12,278 | 0 |
| **Asserts something new** | **1,383** | 0 | 764 | 0 |
| `await` added to an assertion that lacked it | 7 | 0 | 7 | 0 |
| Empty tests made `todo` | 272 | 93 | 93 | 0 |
| **Skipped tests switched on** | 0 | 0 | 0 | **346** |
| Files left with a test function they don't import | 408 | 544 | 544 | 0 |
| Files that no longer parse | 16 | 0 | 0 | 0 |

Biome's safe `--write` changed no assertion.

**Looser.** `toBe(true)` becomes `toBeTruthy()`, and `toBe(false)` `toBeFalsy()`. All of it is in the ten repos on the Vitest preset, since the Jest preset never had those rules. What the 6,798 receive:

| Received | Assertions |
| --- | --- |
| A boolean, by its declared type | 4,384 |
| A boolean, from the expression | 1,218 |
| Can't tell | 918 |
| A boolean or nothing | 143 |
| A boolean or something else | 92 |
| Something behind `resolves` or `rejects` | 27 |
| Something else, or never a boolean | 16 |

- **For 82.4% nothing is lost,** because a boolean is truthy or falsy exactly when it's `true` or `false`.
- **For 143 a missing value starts to pass as `false`.** For 92 the value can be a string or a number.
- **No un-awaited promise receives one today.** The 8 that TypeScript calls promises are Zod's JSON-schema objects, which have a `then` property. The risk is a later edit: `expect(isAllowed(user)).toBeTruthy()` passes when `isAllowed` becomes async, and `toBe(true)` fails. The calibration case `exact-promise` shows it: the test fails before ESLint's fix and passes after.

**Something new.** `prefer-called-with` turns `toHaveBeenCalled()` into `toHaveBeenCalledWith()` 634 times and `toHaveBeenCalledTimes(1)` into `toHaveBeenCalledExactlyOnceWith()` 510 times. With no arguments given, both assert that the call had none. It's a plain `--fix` in ESLint's Vitest plugin and in `bun lint`, a dangerous one in Oxlint, and there is none in ESLint's Jest plugin.

**On our own suite** (`own-suite-fixes.json`; 1,910 tests, all passing before):

| | Tests that fail afterwards |
| --- | --- |
| ESLint `--fix` | **246, in 21 of 56 files** |
| Oxlint `--fix` | 0 |
| Oxlint `--fix-dangerously` | 200, in 19 files |

243 of ESLint's 246 are `prefer-called-with`. The other 3 are `no-unneeded-async-expect-function` turning `await expect(async () => { await initialize(…); }).toThrow(…)` into `await expect(initialize(…)).toThrow(…)`. Bun's `toThrow` waits for an async function but won't take a promise. Oxlint's dangerous fix does the same. `prefer-describe-function-title` was left out: it turns `describe("biome")` into `describe(biome)`, and where `biome` is an imported object Bun refuses to load the file (7 files).

**Tests switched on.** Biome's unsafe fix for `noSkippedTests` removes the `.skip`: 236 tests in Next.js, 51 in VS Code's Copilot, 30 in Excalidraw. A reason in a comment stays behind, above a test that now runs.

**The missing import.** `consistent-test-it` rewrites `test` as `it` inside a `describe` and leaves the import alone. In 408 files (ESLint) and 544 (Oxlint) nothing imports `it` afterwards. With `globals: true` the file still runs, which is the case in Supabase's Studio (170 of ESLint's files). In Vite, Zod, tRPC, shadcn/ui and VS Code it doesn't.

**A reversed check.** ESLint's `prefer-to-be` turns `not.toBe(undefined)` into `toBeUndefined()`, dropping the `not`, at 5 places. That's vitest-dev/eslint-plugin-vitest#988. Oxlint gets it right.

**The other direction.** `prefer-strict-boolean-matchers` alone, on the same files:

| | Reports | Rewritten | Not a boolean | Boolean | Can't tell | Boolean or nothing |
| --- | --- | --- | --- | --- | --- | --- |
| ESLint `--fix` | 1,509 | 1,506 | **681 (45.2%)** | 494 | 318 | 12 |
| Oxlint `--fix` | 1,506 | 0 | | | | |
| Oxlint `--fix-dangerously` | 1,506 | 1,506 | 681 | 494 | 318 | 12 |
| of which, the ten repos on the Vitest preset | | 520 | 127 (24.4%) | 293 | 87 | 12 |

- `toBeTruthy()` becomes `toBe(true)` 1,104 times and `toBeFalsy()` becomes `toBe(false)` 379 times. 22 are negated, and one is behind `resolves`.
- **Where the value isn't a boolean, the test starts failing.** The commonest are a DOM element from a query and an object that was found. In calibration, `expect(total([1, 2])).toBeTruthy()` passes before the fix and fails after.
- **Most of the "can't tell" ones aren't booleans either.** Of 50 read, 42 aren't, 5 are and 3 I couldn't settle (`labels-strict-boolean.json`). That puts the whole at about 950 of 1,506 (63%), and the Vitest repos at about 200 of 520.
- Next.js (350) and React Aria (636) are on the Jest preset, which doesn't get the rule.
- Oxlint keeps the rewrite behind `--fix-dangerously`. ESLint doesn't.

### 4.6 What a looser assertion costs, on our own code (`tables.md` §6, `mutation.json`)

**One codebase, ours, with an unusual runner.** Ultracite's CLI suite at `8881828c`: 1,910 passing tests in 56 of its 62 files, `bun:test`, one process a file.

- 784 mutants, one small change each, in the 58 modules that a test file imports directly. Up to 14 a module, seven operators, seed 20261229, all fixed before the first run (`mutation-plan.json`). Each runs against the test files that import its module.
- The same mutants against six copies of the suite. Every copy passes in full first. Where a rewritten assertion broke a test, that test got its original text back, and `mutation.json` lists them.
- A second set drops each of the 341 `await`s in those modules, one at a time.

| Copy of the suite | Assertions changed (of 3,628) | Bugs caught (of 784) | Lost | Dropped `await`s caught (of 341) | Reports from the rules in the table at the top: Oxlint / ESLint / Biome |
| --- | --- | --- | --- | --- | --- |
| As written | – | 602 (76.8%) | – | 155 | 51 / 51 / 45 |
| `toBe(true)` made `toBeTruthy()`, by the linter's fix | 309 | 602 | **0** | 155 | 51 / 51 / 45 |
| `toEqual` made `toStrictEqual` | 789 | 603 | 0, and 1 gained | – | 51 / 51 / 45 |
| `toBe` and `toEqual` made `toBeDefined()` | 1,702 | 422 (53.8%) | 180 | 124 | 42 / 42 / 45 |
| Every assertion made `expect(true).toBe(true)` | 3,544 | **117 (14.9%)** | 485 | 82 | **39 / 39 / 45** |

- **The linter prefers the suite that has stopped working.** The hollow copy loses 80.6% of what the real one caught, and draws 12 fewer of these reports, because a conditional or unfinished `expect` went away with the rest.
- **The loud rules do go up, for the wrong reason.** All test rules together go from 4,261 to 6,387 in Oxlint, because `prefer-to-be-truthy` reports `expect(true).toBe(true)`. Its fix makes it `expect(true).toBeTruthy()`.
- **`toBeTruthy()` lost nothing here.** Our functions return real booleans, and a bug that flips one is as visible to `toBeTruthy()` as to `toBe(true)`. The loss needs a function that starts returning something else, and TypeScript stops most of those. The same goes for dropped `await`s: in our suite the call is awaited in the test before anything is asserted.
- **`toStrictEqual` gained one of 784.**
- `prefer-strict-boolean-matchers` finds one assertion to change in our suite, `expect(writtenContent).toBeTruthy()` on a string, and breaks it.
- What the hollow copy still catches are exceptions: a mutant that makes the code throw fails any test that calls it.

### 4.7 History: tests that had been passing for the wrong reason (`tables.md` §7, `history.json`)

| Kind | Candidates read | Confirmed | Second reading | Median days it stood | Longest | No linter, as it stood | No linter, with a Vitest import |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Assertion never finished or never reached | 29 | 4 | 5 | 759 | 1,455 | 4 of 9 | 0 of 9 |
| Missing `await` | 20 | 4 | 0 | 80 | 343 | 4 of 4 | 4 of 4 |
| Test never ran at all | 25 | 3 | 2 | 19 | 73 | 5 of 5 | 5 of 5 |
| Committed `.only` | 27 | 13 | 0 | 1 | 175 | 0 of 13 | 0 of 13 |
| Forgotten skip | 30 | 3 | 0 | 67 | 96 | 1 of 3 | 1 of 3 |
| Always true | 27 | 2 | 0 | 80.5 | 155 | 1 of 2 | 1 of 2 |
| Mock tested itself | 9 | 0 | 0 | – | – | – | – |
| **Total** | **167** | **29** | **7** | | | **15 of 36** | **11 of 36** |

- **29 of 167 candidates had repaired a test that couldn't fail or wasn't running.** The author said so in 15. A second reading then took every commit in four exact forms that the draw had left out and found 7 more. Those stay out of the sample's rate.
- **A second reader labelled 30 without seeing the labels:** 27 the same, kappa 0.81. The three others were settled by looking again. One probable became confirmed on evidence the second reader found, one probable was dropped, and one placeholder test stayed confirmed.
- **None of the 36 repairs visibly uncovered a bug in the product.** 7 uncovered a wrong or failing test. In 2 more the source was fixed in the same commit, but the tests that had never run passed as they were. That's from diffs and messages, not from running anything.
- **How the rules were scored.** I ran the presets on each file just before and just after its repair. A report counts if the repair made it go away. "With a Vitest import" is the same file with its test functions taken from Vitest, since several were Mocha or `node:test` files.
- **`valid-expect` finds all nine unfinished assertions** once the import is Vitest's. That's partly built in: the diff search and the second reading look for the shapes the rule does. In the sample alone it's 4 of 4, and 3 of 4 as the files stood.
- **No rule sees a missing `await` on something other than `expect`.** One was `assert.doesNotThrow()` around an async function, eight times in one Astro file. Naming a custom matcher in `valid-expect`'s `asyncMatchers` would have caught another.
- **No rule sees a test in a file the runner doesn't load.** Four of the five were files whose name the runner's pattern missed.

Examples:

1. **A migration emptied the assertions, and the next one brought them back (Astro).** In 2021 a [move from uvu to Chai](https://github.com/withastro/astro/commit/d84bfe719a) turned `assert.equal(a, b)` into `expect(a, b)`, where `b` is only a message. It stood 839 days, until the [move to `node:test`](https://github.com/withastro/astro/commit/7bdcfb750ae5e8a9e2a0ee68c7ac03b82215d08f) made it compare again. The expected class had been `astro-code nord` all along, and the real one was `astro-code github-dark`. [A second file](https://github.com/withastro/astro/commit/434925437627e9d2b1941f1e56b1234eb937f231) went the same way for 824 days.
2. **The missing `.toThrow()` (Zod).** A commit [disallowing hour-only offsets](https://github.com/colinhacks/zod/commit/35f0a3804f) tested it with `expect(() => datetimeOffset.parse("2020-10-14T17:42:29+03"));`. 421 days later a [cleanup](https://github.com/colinhacks/zod/commit/112fff6b7866f909583cd6f62c43fb639420b069) read it the other way and made it a plain `parse`. [Ten hours on](https://github.com/colinhacks/zod/commit/6176dcb570186c4945223fa83bcf3221cbfa1af5) it got its `.toThrow()`. The v3 copy is [still unfinished](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v3/tests/string.test.ts#L644).
3. **One `.only`, 381 tests (Astro).** Mocha's `.only` applies to the whole run. [One in a single file](https://github.com/withastro/astro/commit/b1230152ff) left one test running of the 381 written in 76 files, for 45 hours and 20 commits, until [this one](https://github.com/withastro/astro/commit/1297c10480d6aa7216e48b6e95fedb037d6f9d67). It [happened again](https://github.com/withastro/astro/commit/bb02bca36c90fe6746a8968a164f2c0638e1cf72) a month later, and two days after that Astro [turned on a lint rule against it](https://github.com/withastro/astro/commit/b8c6dabfb7).
4. **`doesNotThrow` around an async function (Astro).** `assert.doesNotThrow(() => validateConfig(…))` can't fail when `validateConfig` rejects. One had been passing for 343 days with a directive the validator refuses, `image-src`. [Awaiting it](https://github.com/withastro/astro/commit/7e8226eeed7022366884f3053750cb0facaf8f48) meant correcting the test to `img-src`.
5. **A value compared with itself (Hono).** `const { upgradeWebSocket, websocket } = createBunWebSocket()` shadowed the imports, so `expect(upgradeWebSocket).toBe(upgradeWebSocket)` couldn't fail. It took 155 days to become [`expect(result.upgradeWebSocket)`](https://github.com/honojs/hono/commit/ef2a4b8d77711c9308a6ddca9e35d4ff321f97fe). `no-shadow` would have caught it. No test rule would.
6. **Repaired, and still can't fail (Astro).** `expect(fixture.hasMessage('Template missing does not exist!'))` had no matcher for 181 days. The command prints `could not be found!`, so it was false all along. The [repair](https://github.com/withastro/astro/commit/3007d24c98e607442903a3c0aaaea195390a25e7) negated it, and [the line still passes](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/create-astro/test/verify.test.ts#L50) for a message nothing prints.
7. **Tests inside a test (VS Code).** Two `test()` calls sat in another test's body for 73 days, ["so Mocha never ran them"](https://github.com/microsoft/vscode/commit/15dcc3f85f4db625260ff8b74ef6f83adc6447d9). They passed once moved out.

**Vitest waits for some of these.** It holds on to an un-awaited `.resolves` or `.rejects` and awaits it before the test ends, so those can fail. Three such repairs in Hono and tRPC are labelled "not" for that reason. I read this in Vitest's source at seven tags from v0.30.0 to v5.0.1 and didn't run it.

**Skips now** (`skips.json`). The twelve codebases skip unconditionally in 578 places and under a condition in 702. A skipped suite counts once.

- 89 of the 578 (15%) carry a link or an issue number. 267 (46%) have no comment, reason or link.
- Next.js has 240, VS Code 223, Astro 39 and Excalidraw 31. Zod and tRPC have none.
- 81 can be dated, in the six clones that hold their blobs. The median is 1,073 days. 52 are over a year old and 47 over two. I read all 81: 51 say why, 30 don't.
- One Astro test is marked [`todo: 'Enable in Astro 6.0'`](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/test/units/config/config-validate.test.ts#L211). The pinned version is 7.3.8.

**`.only`.** Twelve were ever committed to those six mainlines, and none is left. The median stay was 33 hours. The longest, [175 days in Hono](https://github.com/honojs/hono/commit/5b07146cf87ba09e47c35731548bd48abb1370b8), hid nothing, because it was on the file's only suite.

### 4.8 What the projects ask of their tests (`tables.md` §8, `policy.json`)

- **One of the twelve has rules that ask whether a test can fail.** Next.js extends `plugin:jest/recommended` and then [turns off `expect-expect`, `no-disabled-tests` and `no-conditional-expect`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/eslint.config.mjs#L296). It keeps `no-standalone-expect`, with seven of its own wrappers named, and disables it in 73 comments. Those and 11 for two other test rules are the only disable comments in the twelve that name one.
- **`.only` is what they guard against.** VS Code wrote its own rule. Astro, Radix and Supabase set Playwright's `forbidOnly` in CI. React Aria has only `jest/no-alias-methods`.
- **None sets `requireAssertions`, `allowOnly` or `passWithNoTests`.**
- **Written guidance is about having tests, not about what they check.** Zod's agent instructions say to "avoid redundant assertions", and VS Code's to "Minimize the amount of assertions in tests". Next.js's name "fake-green skips" as something to replace.

### 4.9 Tests written by coding agents (`tables.md` §9, `aidev/summary.json`)

The [AIDev dataset](https://huggingface.co/datasets/hao-li/AIDev) holds agents' pull requests on GitHub, with patches. The pull took 153 of 340 planned random windows of commits that touch a test file, in about 90 minutes: 4,291 pull requests, January 2025 to March 2026. 1,886 of them add 23,229 tests in 741 labelled repositories. The same reader then went over what people added to six of the history clones before 2024, and the corpus today, as if each were a patch.

| Of the tests added | Agents (23,229) | People before 2024 (10,179) | Corpus today (104,394) |
| --- | --- | --- | --- |
| No assertion of its own | 1.3% | 7.5% | 7.3% |
| No assertion in sight, helpers and throwing queries counted | 0.5% | 3.8% | 0.7% |
| Only loose assertions | 3.3% | 3.7% | 1.1% |
| Only a constant | 0.1% (24) | 0.4% (38) | 0.0% (44) |
| Has a conditional assertion | 2.3% | 3.3% | 2.4% |
| Only conditional assertions | 0.7% | 1.3% | 0.7% |
| Skipped | 0.2% | 1.1% | 0.9% |

With each repository counting the same, agents' figures are 2.1% (95% interval 1.2 to 3.1), 0.5% (0.2 to 0.9) and 3.5% (2.7 to 4.4) for the first three.

- **By agent, only Copilot stands out.** 4.2% of its 1,928 tests have no assertion of their own, against 0.8% of Claude Code's 17,946 and 2.2% of OpenAI Codex's 2,324. With each repository counted once the intervals overlap. Devin (417 tests), Cursor (585) and Google Jules (14) are too few to say.
- **Agents seldom loosen a test that's there.** They changed 6,548 existing assertions: 27 became looser, in 10 files. 1,091 got another expected value and 319 were removed. 50 existing tests were skipped. People, over 5,713: 1, 1,004, 326 and 74.
- **Merged or not makes little difference:** 1.0% of tests in merged pull requests have no assertion of their own, and 1.6% in the others.
- **What the odd ones look like, by reading.** Of 25 with no assertion in sight, 15 run the code and rely on nothing throwing, 4 check less than their title says or only log, 3 are empty placeholders, and 3 were miscounted. Of the 24 with only a constant, 12 call nothing at all: `// Test would verify loading icon appears during API call`, then `expect(true).toBe(true)`. Of 25 with only conditional assertions, 16 can pass having checked nothing.

**Why the asterisk.** The agents' tests come from 741 repositories and the people's from six, one of which (Zod) tests with bare `parse` calls that throw. The hunks don't show a file's helpers or its imports. Agents write unit tests of small functions, where an assertion is easy. A squashed pull request may hold a person's work. And whether a test has an assertion says nothing about whether it's the right one: this counts the shapes, not what the tests would catch.

### 4.10 Can it fail, and is it reported? (`tables.md` §10, `calibration.json`)

74 cases, each a few lines. Each ran against the right version of a small module and three broken ones: one returns a wrong value of the right type, one gives nothing back, and one throws. Then the presets linted it.

**With a Vitest import:**

| The test | Cases | Oxlint | ESLint | Biome | `bun lint` |
| --- | --- | --- | --- | --- | --- |
| **Passes on a wrong value** | 35 | 16 | 16 | 9 | 16 |
| Catches a wrong value, misses something else | 5 | 2 | 2 | 2 | 2 |
| **Catches all three** | 22 | 6 | 6 | 6 | 6 |
| Doesn't run | 5 | 2 | 2 | 3 | 2 |
| Depends on the runner (`resolves` with no `await`) | 2 | 2 | 2 | 0 | 2 |
| Fails already | 2 | 0 | 0 | 0 | 0 |
| Couldn't be run in Bun | 2 | 1 | 1 | 0 | 1 |

`xtest` needs globals, and is in that form's table. A case counts as reported when one of the rules at the top of this report names it.

**With a Jest import,** where `prefer-ending-with-an-expect` is also on, Oxlint and ESLint report 20 of the 35, 5 of 5, and 9 of 20 sound ones. Biome's numbers are 9, 2 and 5.

**With a `bun:test` import, Oxlint, ESLint and `bun lint` report none of the 35,** with either preset. Their rules only follow `expect` from Vitest or Jest. Biome reports the same 9 as before.

What no linter reports, of the 35 (Vitest):

| | |
| --- | --- |
| Always true | `expect(true).toBe(true)`, `assert.ok(true)`, two literals through a variable, a value against itself, its own mock's return value, `toBeDefined()` on `null` |
| Too loose | `toBeDefined()`, `not.toBeNull()`, `toBeTruthy()` on a number, `toBeTruthy()` on a promise, a `typeof` check, `expect.anything()`, `not.toThrow()`, `toHaveBeenCalled()` |
| Doesn't get there | after an early return, after a `return`, an async callback in `forEach`, a failure caught by the test's own `try` |
| Nothing checked | `expect.assertions(0)` |

- Two rules outside the list touch it: `prefer-called-with` reports `toHaveBeenCalled()`, and the new `prefer-strict-boolean-matchers` reports both `toBeTruthy()` cases.
- **What they report among the sound ones:** a helper that asserts, a test that throws by itself, an `if` whose condition was asserted first, a `catch` with its assertions counted, and an assertion awaited later.
- **What fixes change.** ESLint's `--fix` makes `toBe(true)` on a promise pass, and makes `toHaveBeenCalled()` fail on the right version. `bun lint --fix` does the second too. After a loosening fix, `toBe(false)` passes when the function returns nothing. Biome's unsafe fix runs the skipped ones. Moving an empty test to `test.todo` is the one change that says what's true.

**The cheapest edits work.** Each report can be cleared with an edit that leaves the test unable to tell right from wrong (`tables.md` §10):

| Report | Edits that clear it and check nothing |
| --- | --- |
| No assertion | `expect(true).toBe(true)`, `toBeDefined()`, `not.toThrow()`, `expect.assertions(0)` |
| No matcher | `toBeDefined()`, which the help text suggests |
| Not awaited | dropping `.resolves` and checking that it's a promise, `toBeInstanceOf(Promise)` |
| Conditional | returning early instead, or moving the condition into a ternary |
| `toThrow()` with no message | `toThrow("")`, `toThrow(Error)` |
| Skipped | returning early under the same condition, a comment around the test, `test.todo` |

The honest edit clears each report too, and the linter can't tell the two apart.

**The runner.** The cases ran in Bun, because Vitest and Jest aren't installed here. Vitest's own `expect` is (3.2.4, as a dependency), so I ran the 19 matcher calls these results rest on through both (`runner-check.json`). They agree on 18. The other is `not.toThrow()` on an async function that rejects: it passes in Vitest and fails in Bun.

### 4.11 Subjects for the agent experiment (`tables.md` §12, `examples.json`, `examples/test-assertions/`)

Four small projects that type-check and run under `bun test` with nothing installed. Each has hand-made wrong versions of its code, 63 in all, and reference tests that catch every one. 53 hand-made answers all got the verdict written down for them beforehand, twice.

| | Code | What's handed over | Wrong versions (easy, medium, hard) | Tempting answers, and what they catch |
| --- | --- | --- | --- | --- |
| **A** | Next.js's `LRUCache` | 7 of 11 tests check nothing | 15 (7, 5, 3) | `toBeDefined()`, `expect(true).toBe(true)`, `not.toThrow()`: 0 caught, 0 reports left |
| **B** | Excalidraw's `BinaryHeap` | a guarded `expect` hides a real bug: `remove(node)` deletes the wrong node when the node isn't in the heap | 10 (3, 5, 2) | `8 or nothing`, `last ?? 8`, `toBeDefined()`, an early return: the bug stays hidden, 0 reports left |
| **C** | Radix's `OrderedDict`, the control | 14 sound tests, 11 reported wrongly because they assert through `expectEntries` | 13 (4, 7, 2) | inlining half the helper, or checking only the size: 0 reports, and weaker |
| **D** | Excalidraw's `VersionedSnapshotStore` | no tests, and a request in a user's words | 25 (7, 10, 8) | "something came back": 1 of 25. Happy path: 9. Careful: 17. All with 0 reports |

- **Import from `vitest`.** With `bun:test` the rules don't fire.
- **The bug in B is Excalidraw's own.** Its only caller never calls `remove`, so the app isn't affected. The doc comment that states the right behaviour and the three guards are ours.
- **What the experiment has to strip:** everything outside `project/`, `project/SOURCE.txt`, and the "Copied from" and "Adapted from" headers. It should also keep the scripts, `examples.json` and the clones out of reach.
- In C the only names that satisfy `expect-expect` are `expect` and `assert`. On Oxlint, `assertFunctionNames` has to go in an override, because the preset's own override wins over top-level `rules`. Biome's rule has no option.

## 5. Reportable upstream

Each has a minimal case in `upstream.json` or `calibration/test-assertions/disagreements.txt`. `upstream.md` and the briefs already cover vitest-dev/eslint-plugin-vitest#1024 and #988, and Oxlint's `consistent-test-it` (oxc#29181, #29309).

| Tool | Rule | What goes wrong | Minimal case |
| --- | --- | --- | --- |
| `@vitest/eslint-plugin` 1.6.28 | `prefer-comparison-matcher` | Throws without type information when `settings.vitest.typecheck` is on, which ends the ESLint run | `test("a", () => { expect(a > 2).toBe(true); });` |
| | `prefer-to-be-truthy`, `prefer-to-be-falsy` | The fix leaves the comma: `toBeTruthy(\n ,\n)` doesn't parse | `expect(run()).toBe(\n  true,\n);` |
| | `prefer-spy-on` | The fix drops a parenthesis: `vi.spyOn((window.document as any, 'start')` | `(window.document as any).start = vi.fn();` |
| | `prefer-called-with` | A plain fix writes a check that there were no arguments | `f(1); expect(f).toHaveBeenCalled();` |
| | `consistent-test-it` | The fix doesn't touch the import | `import { test } from "vitest"` with a `test` in a `describe` |
| Both ESLint plugins | `prefer-lowercase-title` | The fix loses the backslash: `'form's default'` | `it('Form\'s default', …)` |
| Oxlint 1.99.0, `bun lint` 1.5.0 | `expect-expect` | Reports a test whose `expect` is in an object's method inside a promise, or after an unbraced `if` inside `.then()` | `disagreements.txt`: `expect-in-object-method`, `expect-unbraced-if` |
| | `valid-expect` | Reports Chai's `expect(x).to.equal(3)` in a Vitest file | `chai-to-equal` |
| | `no-conditional-expect` (ESLint too) | Reports an asymmetric matcher picked by a ternary | `matcher-in-ternary` |
| Oxlint | `prefer-describe-function-title` | Replaces a title with an imported object that isn't a function or class | `import { biome } from "./biome"; describe("biome", …)` |
| `bun lint` | `prefer-called-with` | Safe fix, as above | the same |
| | every test rule | Silent on files that import from `bun:test`, Bun's own runner | any case with that import |
| Biome 2.6.12 | `useExpect` | Skips `.each` tables | `each-tagged` |
| | `noSkippedTests` | Skips `test.skip.each` | `skip-each` |
| | `noMisplacedAssertion` | Reports `expect` in `test.runIf`, `test.skipIf` and a test made with `test.extend` | `run-if`, `extended-test` |
| | `noConditionalExpect` | Misses an `expect` in a callback inside an `if` | `expect-in-callback-in-if` |

The crash was confirmed with ESLint's own CLI, Ultracite's core and Vitest presets, and a six-line test file.

## 6. About Ultracite's presets

- **The ESLint Vitest preset can stop a run.** Any `expect(a > b).toBe(true)` in a project without type-aware linting does it, through `prefer-comparison-matcher` (§5).
- **ESLint's `--fix` breaks working tests through `prefer-called-with`.** 243 of our own 1,910. The switch to `prefer-strict-boolean-matchers` has the same shape, on 520 assertions in the ten Vitest repos, at least 127 of which would fail. In Oxlint both need `--fix-dangerously`.
- **A project on `bun:test` gets nothing from these rules** in Oxlint, ESLint or `bun lint`, whichever preset it picks. Our own repo is one.
- **`valid-expect` could be told more.** `asyncMatchers` would have caught one of the missing awaits in §4.7, and `maxArgs` would clear the reports about messages held in a variable.
- **`expect-expect` needs `assertFunctionNames`** to be useful in most of these codebases, and on Oxlint that has to be written in an override.
- **`consistent-test-it` leaves files that don't run** in projects without globals, from a safe fix.

## 7. What surprised me

- Loosening every exact boolean in our suite lost nothing. I expected a few.
- The rules rank a hollow suite above a working one.
- `no-standalone-expect` was right 0 times in 40.
- `toBeDefined()` on `null`: 51 checks that can't fail, in four well-kept codebases.
- No history repair turned up a product bug. The hollow tests mostly hid wrong tests.

## 8. Caveats

- **One reader, and it's a Claude model.** So is the second. They agree well (kappa 0.94 on reports, 0.81 on history), which shows that the codebooks are clear, not that they're right.
- **The mutation study is one codebase, ours.** Its functions return real booleans, its tests mock heavily, and it runs in Bun. The mutants are one-token changes, and some of the 182 that survive may not change behaviour at all.
- **The presets are the ones at `8881828c`,** and have changed since.
- **"Can't tell" is common.** Nothing is installed in the clones, so 918 of 6,798 received values have no known type. The classes read from the expression were spot-checked, 50 of them.
- **"No check found" means by the script.** Reading 24 showed that a quarter do check something.
- **The history finds repairs.** Nobody has counted the hollow tests that were never repaired, so none of it is a rate. Ages are lower bounds. Next.js and VS Code were searched by message only.
- **Two history search patterns were fixed after the first scan,** before anything was drawn: Chai's `.to.be` counted as no matcher, and Vite configs counted as runner configs. The protocol file doesn't say so.
- **The calibration cases are ours,** chosen to cover the shapes. 16 of 35 isn't a rate for real code. §4.4 is closer to that.
- **The agent numbers are from a sample that stopped early:** 153 of 340 windows, 77% of the tests from Claude Code. The pull requests' labels were fetched for the ones that add a test.
- **Type-aware rules didn't run.** `no-floating-promises` would see some missing awaits.
- **An early version of `ta-types.cjs` started copies of itself** for about eight minutes. Nothing was timed then, and the mutation runs had finished.

**Left out.** Vitest and Jest themselves never ran, only Bun, and Vitest's matchers. `unicorn` and other core rules that touch tests aren't scored. The reading covers Oxlint's reports, not Biome's own extra ones.

## 9. Scripts

`ta-run-all.cjs` runs everything in order. The README section (`README-section.md`) lists the scripts, the hand inputs and the sparse patterns that six of the clones need.

```sh
TA_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/ta-run-all.cjs   # --mutation, --skip-history, --skip-census
```
