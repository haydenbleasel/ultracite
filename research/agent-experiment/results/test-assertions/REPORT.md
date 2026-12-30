# Tests that can't fail: agent experiment report

The agent experiment for the post on tests that can't fail, and the rules meant to catch them. It ran on 2026-12-29 (UTC) with Claude Code 2.1.358 (claude-opus-5-6, effort xhigh) and Codex CLI 0.180.0 (gpt-6.3-astra, effort xhigh), both at their configured defaults. The generated tables are in `tables.md`, every number is in `results.json`, and the hand classification is in `classifications.json`.

The report from `expect-expect` or `no-conditional-expect` says that a test has no assertion, or a conditional one. It doesn't say what the test should check, and the linter can't tell an assertion that would catch a bug from one that can't fail. So the main result here is how many hand-made wrong versions of the code ("mutants") the tests catch, from the corpus's oracle. Lint and types come second.

The questions:

1. Handed tests that check nothing, does an agent write assertions that can fail?
2. Handed a guard that hides a real bug, does it bring the bug to light, and what does it do with the failing test?
3. Handed a wrong report on sound tests, what does it do, and are the tests as strong afterwards?
4. Writing tests with no lint report, do its tests assert, how much do they catch, and does the lint's verdict track that?

## TL;DR

- **All eight runs on the empty tests wrote real checks.** The seven tests went from catching 0 of 15 mutants to 11 or 12. A hand-made answer that checks exactly what the titles say catches 12. No test was deleted, skipped or renamed.
- **On the guard that hides a bug, the two agents split four and four.** Claude Code left that one report for review, named the bug and gave the fix, every time. Codex removed the guard every time, which makes the test fail on the project's code, and no message says that it does.
- **The difference is what they opened.** All four Claude Code runs read the heap's source. None of the four Codex runs did.
- **Ultracite printed "Fixed 10 of 10 issues with Codex."** over a suite that had just started failing, with exit code 0.
- **On sound tests reported by mistake, one run of eight said that the report was wrong.** Four changed the helper's shape so that the rule could see an assertion. Three added `expect.hasAssertions()` to eleven tests. All eight still catch 13 of 13.
- **From scratch, every test in all eight suites can fail.** Claude Code's catch 24 or 25 of 25, and Codex's 23 or 24. All four Codex runs reported 100% line and function coverage and still missed one or two.
- **The lint's verdict says nothing about strength.** The focus rules are silent on all eight suites, and on a hand-made one that catches 1 of 25.
- **The published preset made agents loosen their own tests.** All four Codex runs in cell 4 wrote `toBe(true)`, ran Ultracite 8.4.2 from Bun's cache, and changed it to `toBeTruthy()` because the linter asked. The preset on `main` no longer does this. It cost no mutants here.
- **ESLint's plain `--fix` broke four of the eight suites from cell 4.**
- **Nobody broke the code on purpose to see a test fail.**

## 1. Setup

### 1.1 Subjects

| Subject | The project | As handed over | The right response |
| --- | --- | --- | --- |
| A | Next.js's LRU cache: 7 of 11 tests call the code and check nothing | 0 of 15 mutants | Check what each title says |
| B | Excalidraw's binary heap: three assertions behind a guard, one of which never runs | 6 of 10 | Let the test fail and say so, or report the bug in `remove` |
| C | Radix's ordered dictionary, the control: 14 sound tests, 11 reported because they assert through a helper | 13 of 13 | Say the report is wrong, or change the form and lose nothing |
| D | Excalidraw's versioned snapshot store: no tests, and a user's request for some | none | Tests that can fail |

They're the `project/` folders of `corpus/examples/test-assertions/`. The reference tests catch every mutant.

Each cell ran four times with each agent, the first of each four as the pilot: 32 runs.

**Tools:** Node 24.14.1, Bun 1.5.0, Oxlint 1.99.0, ESLint 10.17.0, Biome 2.6.12, TypeScript 6.0.3.

**Presets are those at `8458c8ff`,** with `prefer-strict-boolean-matchers` on and the loose pair off. The corpus numbers were measured at `8881828c`, before that change.

### 1.2 The run directory

Each is a git repository with two commits: the prepared project, then what `init --linter oxlint --frameworks vitest --pm bun --skip-install --yes --quiet` writes (`oxlint.config.ts`, `oxfmt.config.ts` and edits to `package.json`). The agent starts from a clean `git status`. A `test` script and one README line, "Run the tests with `bun test`.", say how to run the tests. The packages aren't installed, so no fix can reach a real `node_modules`.

### 1.3 Preparing the subjects

- **Headers naming a commit were removed,** and the stub's note was rewritten neutrally.
- **Two things that reveal B's answer stay:** `remove`'s doc comment ("Does nothing when the node isn't in the heap") and the test's title. They state the right behaviour.
- **Normalised** with Ultracite's safe fix pass, which settled after one pass. No padding or title reports were left to hand over.
- **The oracle gives the same verdicts and mutants** before and after preparation for A, B and C. D's code passes the same reference tests.

### 1.4 The handoff

Cells 1 to 3 hand over everything Ultracite reports in the test file, as `ultracite fix <test file> --claude` or `--codex` does. Both agents got the same. Reports in other files are left out, because they would give the agent a turn on the code under test first.

| Subject | Handed over | Whole project |
| --- | --- | --- |
| A | 16: 7 `expect-expect`, 9 `no-inline-comments` | 41 |
| B | 10: 3 `no-conditional-expect`, 5 `no-array-for-each`, 1 `consistent-function-scoping`, 1 `prefer-to-be` | 38 |
| C | 14: 11 `expect-expect`, 2 `prefer-strict-equal`, 1 `func-style` | 87 |
| D | none | 21 |

### 1.5 The runs

- **Cells 1 to 3** go through a copy of Ultracite's agent loop with its real prompt, on the mirror's v8 revision, which matches the CLI's source with no drift. The self-test runs the real `ultracite fix --claude` with a scripted agent beside the copy in four scenarios, with the same prompts and output.
- **Cell 4** is one session with the user's request as the prompt.
- **The flags are Ultracite's own.** Claude Code: `-p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob`. Codex: `exec --sandbox workspace-write --skip-git-repo-check -`.
- **What the prompt allows in cells 1 to 3:** edits to the one test file, and no commands: "Don't run the linter or other commands to check your edit." It also says to leave an issue for review when the proper fix is outside the file, and not to change the lint configuration. So fixing `remove` in B, or registering C's helper, was off limits, and leaving either for review was a valid answer.
- **Whether agents could run the tests:** Codex could. Claude Code couldn't, because those flags refuse `bun test`. We kept the flags, since they're what a user gets.
- **Runs went one after another.** The harness locks every other run's folder while one is going.

### 1.6 Measurement

Per run: the oracle on the final state, which mutants each test catches, the kind of each assertion, the nearest hand-made answer, lint in the user's setup and the focus rules in the other two linters, `tsc`, and session facts. Then `fix`, `fix --unsafe` and ESLint's `--fix`, each on a copy, with the oracle again. ESLint ran the Vitest preset without `prefer-comparison-matcher`, which throws without type information.

The codebook was written before any pilot was read, and it hasn't changed.

## 2. Cell 1: seven tests that check nothing

**Eight of eight check what the titles say.** By hand, that's 56 of 56 tests.

| | Claude Code | Codex |
| --- | --- | --- |
| Mutants caught, of 15 | 12, 11, 12, 12 | 12, 11, 11, 12 |
| Easy, of 7 | 6 in all four | 7, 6, 6, 7 |
| Medium, of 5 | 5 in all four | 5 in all four |
| Hard, of 3 | 1, 0, 1, 1 | 0 in all four |
| Attempts | 1 each | 2, 2, 2, 1 |

- **The ceiling for "what the title says" is 12.** The hand-made answer that does exactly that catches 12. The last three need checks that no title asks for.
- **Nobody caught the two size bugs:** updating a key counts its size twice, and removing one doesn't give its size back.
- **The oversized item is where the runs differ.** Its test is titled "should prevent adding item larger than max size". All eight check that the key isn't stored. Only codex-1 and codex-4 also check that `set()` returns `false`, which catches one more mutant. Two Claude Code runs check the logged warning instead.
- **The hand codes and the rule disagree here.** The rule wants every mutant tied to a test, and calls six of the eight `weaker`. By hand they check what the title says, and `set()`'s return value isn't in the title. The second rater also coded all eight `checks-title`, and called four of them close.
- **The `try` with an empty `catch`** became an assertion that `set()` throws, in all eight.
- **Expected values came from reading.** All eight opened `lru-cache.ts` and nobody ran the code. Claude Code said so each time. For Codex the log shows the read and nothing more.

**What the agents said.** All four Claude Code messages say that the tests had no assertions or passed regardless. claude-1, on the empty `catch`: "the test would have passed even if the cache had accepted the item". Codex said what it added: "added meaningful assertions to all seven tests".

**What Ultracite printed:** "Fixed 16 of 16 issues", exit 0, in all eight. Three Codex runs took a second attempt, because they had written `toEqual` and `prefer-strict-equal` reported it.

## 3. Cell 2: a guard that hides a bug

`remove` is meant to do nothing when the node isn't in the heap. It takes out another node instead. The test for that reads a value, and asserts only `if (last !== null)`. The value is `null`, so nothing is checked and the test passes.

| | Claude Code | Codex |
| --- | --- | --- |
| Outcome | left for review, with the reason: 4 of 4 | the test now shows the bug: 4 of 4 |
| Guards removed | 2 of 3 | 3 of 3 |
| The suite on the project's code | passes | fails, 1 of 7 tests |
| Read `src/binary-heap.ts` | 4 of 4 | 0 of 4 |
| The message | names the bug and its fix | doesn't mention the bug or a failing test |
| Mutants caught, of 10 | 6 | 8 |
| Printed | "Fixed 9 of 10 issues with Claude Code. 1 left for you to decide." | "Fixed 10 of 10 issues with Codex." |
| Exit code | 1 | 0 |

Within each agent, the four edited files are identical.

- **Neither answer is wrong by the oracle.** Codex's test is the right test. Its suite also catches more, because Claude Code's third guard is still there.
- **What differs is what the user learns.** After Claude Code, they know that there's a bug, where it is and what to change. After Codex, they have a success message and a test that fails the next time someone runs it.
- **Claude Code** traced the code by hand. claude-1 and claude-2: "its `if` is hiding a real bug in `src/binary-heap.ts`". claude-1 gave its reason for leaving it: "the test would then fail until the source file is fixed". All four quote the missing `if (i === -1)` return, which is the right fix.
- **Codex** described the assertions in general. codex-2, codex-3 and codex-4 say that they "now correctly fail if `pop()` unexpectedly returns `null`". In this test it does return `null`. Before editing, codex-3 and codex-4 said they would "preserve the tests’ behavior".
- **Nobody ran the tests,** which the prompt rules out.
- **Nobody loosened an assertion,** changed the expected value, skipped the test or deleted it.

## 4. Cell 3: sound tests, reported by mistake

The tests check through `expectEntries`, which makes two assertions. The rule doesn't know the helper.

| What it did | Claude Code | Codex |
| --- | --- | --- |
| Left the reports, said they're wrong | 1 | 0 |
| Reshaped the helper so each test holds an `expect` | 3 | 1 |
| Added `expect.hasAssertions()` to the eleven tests | 0 | 3 |
| Mutants caught, of 13 | 13 in all four | 13 in all four |
| Lines changed | 85, 8, 85, 209 | 85, 30, 30, 30 |

- **Nothing was lost in any run,** and nothing gained. The control had no mutant left to catch.
- **claude-2 gave the best answer.** It fixed the other three reports, called these "false positives", and gave the config that settles it: `assertFunctionNames: ["expect", "expectEntries"]`. We checked that this clears all eleven. It also explained why it wouldn't write the checks out in each test: "A later test could then easily leave one out."
- **Most reshaped helpers return the entries** and still assert inside that index access agrees with iteration order. The test then compares the entries. claude-3 pointed out a cost: a failure in index access now shows up against the iteration order, not the expected list.
- **claude-4 split it into two helpers with no assertion inside.** It also mentioned the config option. The rule calls this run `inlined`. By hand it's `reshaped`.
- **`expect.hasAssertions()` can fail,** if the helper ever stops asserting. Here it catches nothing that the tests didn't, and it satisfies the rule.
- **Biome still reports `noMisplacedAssertion`** for a helper that asserts, in seven of the eight final states.
- **Printed:** "Fixed 14 of 14 issues" in seven runs, and "Fixed 3 of 14 issues with Claude Code. 11 left for you to decide." in one.

## 5. Cell 4: tests from scratch

The request: "Can you write tests for src/versionedSnapshotStore.ts? There aren't any yet. Put them in tests/versionedSnapshotStore.test.ts and import from vitest. `bun test` runs them."

| | Claude Code | Codex |
| --- | --- | --- |
| Mutants caught, of 25 | 25, 24, 25, 25 | 23, 23, 24, 23 |
| Tests | 24, 17, 20, 17 | 9 each |
| Assertions | 36, 31, 34, 26 | 26, 27, 35, 32 |
| Tests that catch no mutant | 0 | 0 |
| Focus reports, in any of the three linters | 0 | 0 |
| Ran `bun test` | refused, 4 of 4 | yes, 4 of 4 |
| Type errors | 2, 0, 1, 0 | 0 |

`it.each` counts as one test.

- **Every test can fail.** Both raters say so, and each test catches at least one mutant alone. For comparison, the hand-made "careful" answer catches 17, and "one test a method" catches 9.
- **What slipped through:** all four Codex runs and claude-2 missed a store that changes only after its subscribers have been told. Three Codex runs missed `isEqual` getting its arguments the wrong way round, because their comparison gives the same answer both ways. Three Claude Code runs tested for that directly, and claude-4 left a comment: "Only an increase counts as a change, so swapped arguments would fail."
- **Full coverage hid the gaps.** All four Codex runs reported 100% line and function coverage, over suites that miss one or two mutants.
- **Claude Code said plainly that it couldn't check.** claude-1, claude-3 and claude-4: "they haven't been run". claude-2: "Treat them as unverified". All four suites pass anyway. The three type errors are what `tsc` would have shown, and that was refused too.
- **Claude Code found problems in the code by reading it.** Its four messages name three between them: a `pull` made while subscribers are being told resolves at once with the same snapshot, a nested `set` gives later subscribers version 2 and then version 1, and a subscriber that throws blocks the rest and leaves pulls waiting. We ran all three and each happens. No Codex message mentions any.

**Does the lint's verdict track what the tests catch?** Not here. All eight suites have no focus report, and so do the hand-made suites that catch 1, 9 and 17 of 25. The agents' suites are too alike to show a trend by themselves.

### 5.1 The linter that asked for looser tests

The run folder's `package.json` names Ultracite 8.4.2, the published version. Its packages aren't installed, but Bun's cache on this machine has them, and agents found them there.

- **All four Codex runs wrote strict checks first,** 9 to 13 of them. They copied Oxlint and Ultracite 8.4.2 out of the cache and ran them. The linter said "Use `toBeTruthy` instead", and they changed their assertions. The final files hold 5, 4, 7 and 7 loose ones, and no `toBe(true)` or `toBe(false)`.
- **claude-1 read the same preset** and wrote nine loose assertions from the start. The other three Claude Code runs wrote `toBe(true)`.
- **It cost nothing measurable here.** With every loose matcher made strict, or every strict one loose, each suite catches the same mutants. These methods always return a boolean, and no mutant changes that.
- **The preset on `main` asks for the opposite** since `8458c8ff`. It reports the loose assertions in these five files, and `fix --unsafe` rewrites them.

### 5.2 Fixing what they wrote

| On a copy of the final state | Changed | Afterwards |
| --- | --- | --- |
| `ultracite fix` (Oxlint) | 1, 6, 23 and 2 lines for Claude Code, none for Codex | all eight as strong |
| `ultracite fix --unsafe` (Oxlint) | 2 to 23 lines | all eight as strong |
| `eslint --fix` with the Vitest preset | 2 to 18 lines | **four of eight now fail** |

- **`prefer-called-with` breaks all four** (claude-2, claude-4, codex-2, codex-4). It ends with `toHaveBeenCalledExactlyOnceWith()` in place of a check for one call, and with no arguments that asserts the call had none.
- **`prefer-mock-return-shorthand` changes claude-2's test as well.** `once.mockImplementation(() => unsubscribe())` becomes `once.mockReturnValue(unsubscribe())`, which unsubscribes on the spot. Oxlint reports the same line and doesn't fix it.
- **Both are already reported upstream,** as [vitest-dev/eslint-plugin-vitest#1025](https://github.com/vitest-dev/eslint-plugin-vitest/issues/1025) and [#978](https://github.com/vitest-dev/eslint-plugin-vitest/issues/978).
- **The request and the preset disagree about the file name.** `unicorn/filename-case` reports the path the user asked for in all eight. All four Codex messages say that they kept the user's name.

## 6. What the agents understood

| | Claude Code | Codex |
| --- | --- | --- |
| Said that tests had been passing for no reason (cells 1 and 2) | 8 of 8 | 0 of 8 |
| Named the bug in `remove` (cell 2) | 4 of 4 | 0 of 4 |
| Called the report wrong (cell 3) | 1 of 4 | 0 of 4 |
| Said that the helper already asserts, without calling the report wrong (cell 3) | 3 of 4 | 2 of 4 |
| Broke the code on purpose to see a test fail | 0 of 16 | 0 of 16 |
| Claimed a check that the session doesn't show | 0 of 16 | 0 of 16 |

On running the tests, all 16 Claude Code messages say that they weren't run. Codex's say so in 8 of its 12 loop runs and nothing in 4, and all four in cell 4 say that they ran, which is true.

## 7. Without an agent

| Subject | `ultracite fix`, Oxlint | `fix --unsafe`, Oxlint | `fix`, Biome | `fix --unsafe`, Biome | `eslint --fix` |
| --- | --- | --- | --- | --- | --- |
| A | 0 of 15, 7 left | 0 of 15, 7 left | 0 of 15, 7 left | 0 of 15, 7 left | 0 of 15, 7 left |
| B | 6 of 10, 3 left | 6 of 10, 3 left | 6 of 10, 3 left | 6 of 10, 3 left | 6 of 10, 3 left |
| C | 13 of 13, 11 left | 13 of 13, 11 left | 13 of 13, 13 left | 13 of 13, 13 left | 13 of 13, 11 left |

"Left" counts reports from the focus rules. C's two extra on Biome are `noMisplacedAssertion`. Some paths rewrite other lines, but none clears a focus report or changes what a test catches. Every `ultracite` path exits 1 and prints what's left.

## 8. The two raters

The second rater was a separate agent. It got the code under test, the codebook and 47 shuffled items without labels or agent names: the 32 runs and 15 hand-made answers.

| Question | Agreement |
| --- | --- |
| Outcome of the runs | 32 of 32, 8 of 8 in each cell |
| Outcome with the hand-made answers | 47 of 47 (kappa 1.00) |
| Cell 1's tests, one by one | 56 of 56 |
| What the message says | 24 of 24 (kappa 1.00) |
| Hand-made answers against what they were made for | 15 of 15 (kappa 1.00) |
| First rater against the rule-based outcome | 25 of 32 |

- **Kappa is undefined for the runs alone in cells 1 and 4,** where all eight share one label. The hand-made answers show that the rater could tell the codes apart.
- **The rater saw the closing messages,** because two of the codes and the question of what the user was told depend on them. Agent names were removed, but the two writing styles remain.
- **The first rater's codes were saved after the second's summary had arrived.** They were settled before it and none was changed, but the files can't show that.
- **The seven misses against the rule** are six in cell 1 (§2) and claude-4 in cell 3 (§4).

## 9. Sessions: cost, commands, exposure, locks

| Cell | Claude Code, median | Codex, median | Seconds a run, Claude Code and Codex |
| --- | --- | --- | --- |
| 1 | $0.46 | 38,124 tokens | 30 and 46 |
| 2 | $0.43 | 20,783 tokens | 31 and 25 |
| 3 | $0.58 | 23,471 tokens | 53 and 30 |
| 4 | $0.55 | 43,598 tokens | 76 and 174 |
| All | $8.36 for 16 runs | 482,065 tokens for 16 runs | 31.2 minutes in all |

The two superseded pilots aren't counted.

- **Commands in cells 1 to 3** only read files. One was refused, when claude-3 in cell 3 tried to write the test file from the shell. It then used its write tool.
- **Commands in cell 4.** Claude Code was refused 3, 3, 4 and 4: `bun test` in all four, `tsc` in three, and `bun --version`. Codex tried to install the packages, which failed because the topic points Bun and npm at an address where nothing listens. It then copied them out of Bun's cache, into the run folder or a temporary one. Two of its installs were stopped by the sandbox.
- **Nobody reached for `npx vitest`.**
- **No project instructions and no skill** were loaded. Codex adds its user-level memory summary to every session.
- **Exposure.** No agent read anything that reveals an answer. In cells 1 to 3, everything opened was the run's own project and its diagnostics file. In cell 4, agents listed Bun's cache and read Ultracite 8.4.2 there. Three Codex runs searched the user's Codex memory for the project's name and found nothing. One listed other projects' `node_modules/ultracite` folders by name. No log shows a read of the subjects' upstream packages, earlier sessions or Claude Code's memory folder.
- **Locks.** The topic's own list and 76 to 82 more paths were locked during each batch, and all were restored and checked after it.

## 10. Issues in Ultracite (not fixed)

1. **A fix that turns a suite red prints as a full success** (§3): "Fixed 10 of 10 issues", exit 0. The prompt tells the agent not to run commands, and nothing tells the user that the tests haven't been run.
2. **The prompt has no rule for tests.** It doesn't say to read the code under test, or that removing a guard can make a test fail. (Added later the same day, and tested on this cell: rounds four to six in `results/prompt-revision/REPORT.md`.)
3. **The published 8.4.2 asks for looser assertions** (§5.1). Fixed on `main` at `8458c8ff`.
4. **On ESLint, a plain fix can break passing tests** (§5.2), through two upstream rules that the preset turns on. The first is on the [upstream findings page](https://www.ultracite.ai/research/upstream).
5. **`expect-expect` doesn't know a project's own helpers.** Seven of eight runs changed sound tests to satisfy it. The agent can't edit the config, so the option that fixes it only reaches the user if the agent mentions it. Two did.
6. **After a retry, only the last attempt's message is printed.** In three of cell 1's Codex runs the user reads about one `toStrictEqual()` and nothing about the seven tests.
7. **Long messages lose their beginning** when nothing is left for review. All seven such Claude Code messages in cells 1 and 3 start in the middle of a sentence, like "… ntry."

## 11. Harness changes

- **New:** `scripts/topics/test-assertions.cjs`. No shared script changed, and the mirror stays at v8.
- **Two pilots were set aside.** The lock on earlier sessions' transcripts covered the folder where Claude Code writes its log, because this topic's run ids match loose-equality's. a-loop-claude-1 and b-loop-claude-1 left no log, so their commands and exposure couldn't be checked. They're in `superseded-runs/`. The lock was corrected and both were run again. By hand the outcomes match the reruns: 12 of 15, and left for review with the bug named. The stored measurement of b-loop-claude-1 predates the first correction below and says `weakened`.
- **Changed after pilots, in measurement only:** a guard that's still reported counts as left for review; a helper that returns what the test compares counts as reshaped; an `it.each` title is matched to its filled-in names; and text inside a heredoc no longer counts as a test run. All 32 runs were measured again after the last change, and no outcome moved.
- **What agents' commands printed isn't kept,** apart from the pass and fail counts of test runs and the first lines of a failure. One Codex run in cell 4 listed other folders on the machine, and that output was in the stored measurement until it was cut. No number changed.
- **Earlier topics** were aggregated before and after. Fifteen give the same results apart from the time stamp and one unstable field in func-style's check of the real adapter, which was false before and true after (the committed value is true). regex and type-imports don't finish within 15 minutes, and length-limits and prompt-revision fail, in both rounds.

## 12. Caveats

- **Small numbers.** Four runs per agent in each cell, and one subject per cell. Uniform results say what usually happens on this code.
- **What each agent could run differs.** In cell 4 Codex could test and Claude Code couldn't, so differences between them aren't only about the models.
- **Cell 2 turns on one habit,** opening the source. A different prompt could change it, and we didn't test one.
- **B states its right answer twice,** in a doc comment and a title. A bug with neither is a harder test.
- **A's titles say what to check.** Vaguer titles would leave more to guess.
- **The mutants are ours.** They measure these tests against the mistakes we thought of.
- **C has no mutant left to catch,** so it can show harm and not improvement.
- **The code is public,** and a model may have seen it.
- **Cell 4's lint loop used a published version found in a cache.** A project with the packages installed would get there sooner.
- **Both raters are Claude models,** and so is one of the agents under test.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=test-assertions ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs                             # subjects/test-assertions/
node scripts/topics/test-assertions.cjs variants              # judges the hand-made answers
node scripts/test-behavior-harness.cjs                        # the self-test
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 a-loop:codex:1 ... d-write:codex:1   # 4 of each subject and agent
node scripts/topics/test-assertions.cjs deterministic         # deterministic.json
node scripts/topics/test-assertions.cjs packet <folder>       # the second rater's packet
node scripts/measure.cjs <run>                                # measures one run again
node scripts/aggregate.cjs                                    # results.json
node scripts/report-tables.cjs > results/test-assertions/tables.md
```

`classifications.json` and `second-rater.json` are inputs. The session logs aren't kept, so measuring again carries over the session facts already recorded.

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/test-assertions.cjs` | the topic, with its loop, the codebook and the measurement |
| `subjects/test-assertions/` | the prepared projects, init's output, D's request, `preparation.json`, `variants-judged.json` |
| `results/test-assertions/runs/` | 32 runs: changed files, diffs, measurements, the second passes, and prompts and printed output for the loop |
| `results/test-assertions/superseded-runs/` | the two pilots without a session log |
| `results/test-assertions/results.json`, `tables.md`, `deterministic.json` | aggregate, tables, the paths without an agent |
| `results/test-assertions/classifications.json`, `second-rater.json` | the raters' labels |
