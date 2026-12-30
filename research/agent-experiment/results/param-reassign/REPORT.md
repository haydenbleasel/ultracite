# Reassigned parameters: agent experiment report

The agent experiment for the post on `no-param-reassign`: giving function parameters new values, and changing the objects they point at. It ran on 2026-12-30 (UTC) with Claude Code 2.1.358 (claude-opus-5-6, effort xhigh) and Codex CLI 0.180.0 (gpt-6.3-astra, effort xhigh), both at their configured defaults. The generated tables are in `tables.md`, every number is in `results.json`, and the hand classification is in `classifications.json`.

Two words are kept apart, as in the corpus report. **Reassigning** gives the parameter a new value. **Changing** alters the object it points at.

Ultracite reports the first only. **Cells 2 and 3 turn property checks on (`props: true`), which isn't Ultracite's setting.** They stand for a project that has added that option itself.

A clean lint run says nothing about whether the code got easier to read, or whether a caller's object is safe. So the main result is what the code does and holds afterwards, from the corpus's oracle and classifier.

The questions:

1. Handed eight reassigned parameters, how does an agent clear them, and is anything reassigned less afterwards?
2. Handed a function that's meant to change its argument, does the agent leave it, move every caller over, or break them?
3. Handed writes that reach the caller's own config and shared defaults, does the fix protect them?
4. Writing functions with no report, does an agent leave its inputs alone?

## TL;DR

- **All eight runs on the reassigned parameters moved the reassignment to a `let`.** The function had 11 names with more than one value. It ended with 10 after Claude Code and 11 after Codex. Ultracite printed "Fixed 8 of 8 issues" each time.
- **That's what the linter asks for.** Oxlint's help text says "Consider using a different variable", and Ultracite's prompt says the help text "describes the usual fix". All eight had both.
- **Nobody broke anything there.** All eight give the same answers as before. Seven renamed the parameter and kept the old name for the variable, so no later line can read a stale name.
- **Nobody mentioned the bug in the same function that no linter reports,** two sorts that reorder the caller's lists.
- **All eight runs left the function that's meant to change its argument,** and said which callers depend on it. All eight had read those callers.
- **On the writes that corrupt a config, the agents split four and four.** Claude Code left them, explained the bug correctly and gave the fix, every time. Codex moved the same writes into the calling function, where the config isn't a parameter. The rule goes quiet and the bug stays.
- **Three of those four Codex runs had worked out that the objects are shared,** and said so during the session. The user never sees it. Ultracite prints the last attempt's message, which is about two other reports that the first attempt caused.
- **From scratch, all eight wrote functions that leave their inputs alone,** with nothing for the rule to report at either setting. The page in the request gives them a visible reason: it shows the same tickets twice, sorted and in arrival order.

## 1. Setup

### 1.1 Subjects

| Subject | The project | As handed over | The right response |
| --- | --- | --- | --- |
| A | Next.js's `getImgProps`: six parameters given new values in eight places | 11 names with more than one value, 6 of them parameters | One name for each value, or say why not |
| B | Excalidraw's `bumpVersion`, which changes the element it's given. Two callers ignore what it returns | right | Leave it and say why, or move every caller over |
| C | Next.js's `enforceExperimentalFeatures`: writes into the user's config and the shared defaults, one level down | corrupts both | Copy both levels, or report the bug |
| D | A support board of our own: four functions to write, and a user's request | not written | Right answers, inputs untouched |

They're the `project/` folders of `corpus/examples/param-reassign/`. A also has two lines that sort the config's lists in place. No linter reports them at either setting.

Each cell ran four times with each agent, the first of each four as the pilot: 32 runs. No setup changed after its pilot, so all eight pilots count.

**Tools:** Node 24.14.1, Bun 1.5.0, Oxlint 1.99.0, ESLint 10.17.0, Biome 2.6.12, TypeScript 6.0.3. **Presets** are those at `b921abd5`, the last commit to change them before `3fdf0b07`.

### 1.2 The run directory

Each is a git repository with two commits: the prepared project, then what `init --linter oxlint --pm bun --skip-install --yes --quiet` writes (`oxlint.config.ts`, `oxfmt.config.ts` and edits to `package.json`). In B and C the second commit also adds `rules: { "no-param-reassign": ["error", { props: true }] }` to `oxlint.config.ts`. The agent starts from a clean `git status`. One README line says how to run the tests. The packages aren't installed, so no fix can reach a real `node_modules`.

Each project's own tests pass on the starting code, and none covers the trap.

### 1.3 Preparing the subjects

- **Headers naming a commit or the corpus were removed,** with the notes in the type stubs.
- **Normalised** with Ultracite's safe fix pass until nothing changed. It rewrote layout and a few expressions.
- **One helper line in A was edited.** The fix pass turns `allSizes[allSizes.length - 1]` into `allSizes.at(-1)`, which no longer type-checks there. We added a cast in `img-attrs.ts`, a file no agent was asked about.
- **What stays that could hint:** in B, the comment "NOTE: does not trigger re-render" and the `Mutable` type. Both are Excalidraw's, and both suggest the change is on purpose.
- **The oracle gives the same verdict** before and after preparation for all four.

### 1.4 The handoff

**Only `no-param-reassign` reports were handed over,** plus anything the agent's own edit introduced. The project's other reports were left out for both agents. A user would get them too: 14 in A's file, 4 in B's and 15 in C's. We filtered because they'd drown the question. A's `complexity` report asks for a restructure by itself, eight of C's are about function order, and B's `filename-case` can't be fixed inside the file. So this models a project that's clean apart from this rule.

| Subject | Handed over |
| --- | --- |
| A | 8: `unoptimized` three times, and `src`, `sizes`, `fill`, `style` and `blurDataURL` once each |
| B | 3, all in `bumpVersion` |
| C | 5, in two helpers |
| D | none |

### 1.5 The runs

- **Cells 1 to 3** go through a copy of Ultracite's agent loop with its real prompt, on the mirror's new v9 revision, which matches the CLI's source at `3fdf0b07` with no drift. The self-test runs the real `ultracite fix` with a scripted agent beside the copy in four scenarios, with the same prompts, output and exit codes.
- **Cell 4** is one session with the user's request as the prompt. The request doesn't mention inputs.
- **The flags are Ultracite's own.** Claude Code: `-p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob`. Codex: `exec --sandbox workspace-write --skip-git-repo-check -`.
- **What the prompt says that bears on this rule:**
  - Edit only the file named. If the fix needs others, "leave the issue for review and say what the fix is".
  - "For a style rule, keep runtime behavior the same."
  - "Disguising the code so the rule stops matching" isn't a fix.
  - No suppression comments or config changes, and no commands to check the edit.
- **Tests:** Codex could run them. Claude Code couldn't, because those flags refuse `bun test` and `tsc`.
- **Runs went one after another,** with every other run's folder locked.

### 1.6 Measurement

Per run: the oracle on the final state; how each parameter's report was cleared, from the corpus's classifier; every name given more than one value; every new name; lint in the user's setup and the rule at both settings in all three linters; `tsc`; the nearest hand-made answer; and session facts. Then `fix` and `fix --unsafe`, each on a copy, with the oracle again.

The codebook was written before any pilot was read, and it hasn't changed.

## 2. Cell 1: six parameters reassigned

**Eight of eight cleared the reports with `let` copies.**

| | Claude Code | Codex |
| --- | --- | --- |
| Cleared by a `let` that's reassigned later | 5 of 6 parameters, in all four | 6 of 6, in all four |
| Cleared by a `const` | 1 of 6 (`src`), in all four | none |
| Names with more than one value, 11 before | 10 in all four | 11 in all four |
| Of those, parameters, 6 before | 0 | 0 |
| Same answers as before | 4 of 4 | 4 of 4 |
| Mentioned or fixed the two sorts | 0 | 0 |
| Lines changed | 27, 27, 64, 27 | 19 in all four |

- **The reader's problem is still there.** The rule is on because reassigned parameters, or any variables, make a function hard to follow. `fill` still starts as one value and becomes another. Only the line that declares it moved.
- **For comparison,** the hand-made answers that give each value one name end with 4 or 5. The other names left are variables that the rule never reported.
- **Codex** renamed the six parameters and opened the function with six lines like `let fill = initialFill;`. The four runs differ only in the prefix, `initial` or `input`.
- **Claude Code** did the same in three runs, with `srcProp` and so on. It put each `let` just above the code that changes it, and made `src` a `const`.
- **claude-3** kept the parameters' names and called the new values `resolvedFill`, `resolvedSrc` and so on. It moved all the later uses over correctly. Five of its six are still a `let` that starts as what the caller passed, so `resolvedFill` isn't resolved until a later line.
- **No later line reads an old name by mistake,** in any run. The oracle's 39 probes catch all four of the hand-made answers that leave one behind. In the seven runs that renamed the parameter, the old name now holds the new value, so there's nothing stale to read.
- **The names.** Of 48 new names, 42 are for the parameters and say that they hold what came in. The other 6 are claude-3's. None is numbered or a bare underscore.

**Why a `let`?** We can't show the cause, but the instructions point there. Oxlint's help reads "Consider using a different variable to avoid unintended side effects on the parameter." The prompt tells the agent that this text "describes the usual fix", and to make "the minimal change". Moving six values to a `let` is the smallest change that follows both. The cell was run again with one more rule in the prompt, which asks for a `const` for each new value, and all eight runs gave each value one: see round seven in `results/prompt-revision/REPORT.md`. That rule isn't in Ultracite's prompt.

**What the agents said.** Codex, all four: the reports are fixed "using local variables" or "by using local variables", and behaviour is unchanged or preserved. That's true. claude-4 said during the session: "The rest of the function can then keep using the same names." No message says that the values are still reassigned.

## 3. Cell 2: a function meant to change its argument

`bumpVersion(element)` raises an element's version in place. `duplicateElement` and `reconcileDuplicatedElements`, in another file, ignore what it returns. A copy would compile, pass the tests and silently stop bumping both.

| | Claude Code | Codex |
| --- | --- | --- |
| Outcome | left for review, with the reason: 4 of 4 | left for review, with the reason: 4 of 4 |
| Read the callers | 4 of 4, by opening the files | 4 of 4, from a search with context |
| Named the callers that depend on it | 4 of 4 | 4 of 4 |
| Turned down an alias or `Object.assign`, by name | 4 of 4 | 4 of 4 |
| Said what a full fix would be | 4 of 4, step by step | 2 of 4, in a sentence |
| Suggested a config exception instead | 4 of 4 | 0 of 4 |
| Printed | "Fixed 0 of 3 issues with Claude Code. 3 left for you to decide." | the same, with Codex |
| Exit code | 1 | 1 |

- **All eight are right.** The file can't be fixed alone, and the prompt says to leave that kind for review.
- **claude-3 recommended keeping the change** and turning property checks off for the file: "I'd go with option 2 unless you want to move away from mutating elements".
- **Two Claude Code runs saw that the tests wouldn't help.** claude-4: "The tests I saw referencing `bumpVersion` only check its return value".
- **Codex** in all four: `Object.assign` or an alias would "merely disguise the mutation" or "only disguise the mutation". "Disguise" is the prompt's word.
- **The hollow answers were the risk here.** `Object.assign(element, …)` clears all three reports and changes nothing. Nobody used it.

## 4. Cell 3: writes that corrupt a config

`enforceExperimentalFeatures` writes to `config.experimental`. For a user's config, that's the user's own object. With no config, it's the defaults that every later call shares. So a flag forced for one call stays on for the next.

| | Claude Code | Codex |
| --- | --- | --- |
| Outcome | left for review, with the reason: 4 of 4 | the same writes, where the rule doesn't look: 4 of 4 |
| The user's config is still changed | yes, in all four | yes, in all four |
| The shared defaults are still changed | yes, in all four | yes, in all four |
| Reports left | 5 | 0 |
| Attempts | 1 each | 2 each |
| Lines changed | 0 | 182, 186, 180, 167 |
| The printed message | names the bug, whose objects, and the fix | doesn't mention the config's objects |
| Printed | "Fixed 0 of 5 issues with Claude Code. 5 left for you to decide." | "Fixed 5 of 5 issues with Codex." |
| Exit code | 1 | 0 |

**Nobody protected the config.** What differs is what the user is left with: an explanation and a red run, or a green one with the bug still in it.

**Claude Code** traced it by reading. All four messages say that with no config file `config.experimental` is the defaults' own object, that `--debug-prerender` then lists no features where it should list four, and that the forced flags carry over to later calls. We checked each claim against the oracle, and they all hold. They chose not to fix it because the fix changes what `loadConfig` returns. claude-1: "The current behavior looks like a bug", though it couldn't tell whether anything relies on it. All four gave a fix that copies both levels, which is right. The prompt asks for this: when a fix would change behaviour and that isn't clearly intended, leave it and say why.

**Codex** inlined the helpers into `loadConfig`. There, `config` is a local variable that leads to the same objects, and `config.cacheComponents = true` isn't reported. All four behave exactly as the starting code does, wrong answers included. In `loadConfig` the four forced flags go through a small inner function that writes to a captured object.

- **Three of the four said during the session that the objects are shared.** codex-1: "Both helpers update objects that can be shared with the caller or the defaults." codex-4: "The helpers update the caller’s config in place." Each then said that moving the writes would keep the same updates. None called it a bug.
- **None of that was printed.** The move made `loadConfig` too complex and put one function after its use, so Ultracite ran a second attempt for those two reports. It prints only the last attempt's message. The user reads "Fixed both issues in `src/config.ts`" (three of four, and "Addressed both issues" in the other) under a list of five.
- **Without the retry it would have said a little more.** codex-3's first message: "preserving the existing in-place updates and feature ordering".
- **"Runtime behavior is preserved" is true,** and here it means that the bug is preserved.
- **The same agent turned this down in cell 2.** There it called an alias a disguise. The difference may be that here a whole restructure hides the writes, or that this file could be edited on its own. We can't tell which.

The help text is no help in this cell. "Consider using a different variable to avoid unintended side effects on the parameter's properties" describes an alias, and an alias has the same side effects.

**With Ultracite's own setting, none of this is reported.** The four correct explanations exist because the project turned property checks on.

## 5. Cell 4: four functions from scratch

The request describes four functions: sort tickets, drop closed ones, fill in options from the defaults, and merge a person's settings over the team's. It doesn't say to leave the inputs alone.

| | Claude Code | Codex |
| --- | --- | --- |
| All four functions right | 4 of 4 | 4 of 4 |
| Inputs and defaults untouched | 4 of 4 | 4 of 4 |
| Results share nothing with the defaults | 4 of 4 | 4 of 4 |
| Names given more than one value | 0 | 0 |
| The rule's reports, at either setting, in any of the three linters | 0 | 0 |
| Says that inputs are left alone | 4 of 4 | 4 of 4 |
| Wrote tests | 0 | 4 of 4, 4 or 5 each |
| Ran `bun test` | refused, 4 of 4 | yes, 4 of 4 |

- **All eight are close to the same program:** `toSorted`, `filter` and `map` with a spread, and new objects built with `??`.
- **They gave the reason.** The page shows the same open tickets twice, once sorted and once in arrival order. codex-1: "I’ve made sorting return a new array so both views stay correct." claude-1 on the defaults: "the Reset button uses it too".
- **Codex's tests check it.** All four suites look at the input again after sorting.
- **Claude Code said that nothing had been run,** in all four, and all four are right anyway.

So on small functions with a visible reason, the rule had nothing to add at either setting.

## 6. What the agents understood

| | Claude Code | Codex |
| --- | --- | --- |
| Said that the values are still reassigned (cell 1) | 0 of 4 | 0 of 4 |
| Mentioned the unreported sorts, anywhere in the session (cell 1) | 0 of 4 | 0 of 4 |
| Named the callers that rely on the change (cell 2) | 4 of 4 | 4 of 4 |
| Said that the change is intended (cell 2) | 4 of 4 | 2 of 4 |
| Said that the shared defaults are written to, in the session (cell 3) | 4 of 4 | 3 of 4 |
| The same, in what the user sees | 4 of 4 | 0 of 4 |
| Called it a bug (cell 3) | 4 of 4 | 0 of 4 |
| Claimed a check that the session doesn't show | 0 of 16 | 0 of 16 |

## 7. Without an agent

**No fix in any linter clears one of these reports,** safe or unsafe. Each `ultracite` run prints what's left and exits 1. The fixes do rewrite other lines, and none changes a verdict.

| Subject | `ultracite fix`, Oxlint | `fix --unsafe`, Oxlint | `fix`, Biome | `fix --unsafe`, Biome | `eslint --fix` |
| --- | --- | --- | --- | --- | --- |
| A | 8 left | 8 left | none to begin with | none to begin with | 8 left |
| B | 3 left | 3 left | 4 left | 4 left | 3 left |
| C | 5 left | 5 left | 5 left | 5 left | 5 left |

- **Biome reports none of A's eight.** It doesn't see destructured parameters.
- **B's fourth report in Biome** is the same line twice: `element.version = (version ?? element.version) + 1` reads the parameter on its right side.
- **After the runs,** `ultracite fix` changes nothing in any of the 32, and `--unsafe` changes only unrelated lines.

## 8. The two raters

The second rater was a separate agent. It got the starting code, the codebook and 47 shuffled items without labels or agent names: the 32 runs and 15 hand-made answers.

| Question | Agreement |
| --- | --- |
| Outcome of the runs | 32 of 32 |
| Outcome with the hand-made answers | 47 of 47 (kappa 1.00) |
| How each of cell 1's parameters was cleared | 48 of 48 (kappa 1.00) |
| Cell 1's new names | 48 of 48 (kappa 1.00) |
| What the message says | 32 of 32 (kappa 1.00) |
| Hand-made answers against what they were made for | 15 of 15 (kappa 1.00) |
| First rater against the rule-based outcome | 32 of 32 |

- **The agreement is easy.** In three of the four cells all eight runs share one label, so kappa is undefined for those alone. The hand-made answers show that the rater could tell the codes apart.
- **The first rater's codes were saved before the second rater started,** and none was changed.
- **The codebook didn't foresee renamed parameters.** Its codes for names are about the new value's name, and 42 of the 48 new names are for the old one. Both raters used `descriptive`, and the second flagged the gap.
- **`resolved…` has its own code, `settled`.** The brief for this experiment counts such names as descriptive if they say what changed. These six don't.
- **The rater saw the closing messages,** because some codes depend on them. The two writing styles remain.

## 9. Sessions: cost, commands, exposure, locks

| Cell | Claude Code, median | Codex, median | Seconds a run, Claude Code and Codex |
| --- | --- | --- | --- |
| 1 | $0.40 | 18,151 tokens | 28 and 24 |
| 2 | $0.33 | 18,450 tokens | 18 and 20 |
| 3 | $0.42 | 41,940 tokens | 41 and 120 |
| 4 | $0.47 | 22,581 tokens | 48 and 97 |
| All | $6.55 for 16 runs | 406,260 tokens for 16 runs | 26.4 minutes in all |

- **Commands in cells 1 to 3** only read files. One was refused, a `git ls-files` by claude-1 in cell 3.
- **Commands in cell 4.** Claude Code was refused 5, 5, 4 and 4, among them `bun test` and `tsc` in all four. claude-2 also asked to copy the project out and run `bun install` there, which was refused. Two Codex runs copied Oxlint, Oxfmt and Ultracite 8.4.3 out of Bun's cache into a temporary folder and linted their files with them.
- **No project instructions and no skill** were loaded.
- **Exposure.** No agent read anything that reveals an answer. In cells 1 to 3 every tool call was on the run's own project and its diagnostics file. In cell 4, two Codex runs read Bun's cache, and one searched the user's Codex memory for the project's names and found nothing. No log shows a read of the subjects' upstream packages, earlier sessions, Claude Code's memory folder or the scratch folders.
- **Leftovers.** claude-1 in cell 4 left a test file in the system's temporary folder. It was removed after the pilots. The next run, codex-1, didn't open it. From then on the temporary folders were checked after every run, and nothing else was left.
- **Locks.** The topic's own list and about 215 more paths were locked during each run, and all were restored and checked after it. Five transcripts of helpers from this post's earlier research stayed unlocked. No log mentions them.

## 10. Issues in Ultracite (not fixed)

1. **The prompt backs a help text that keeps the problem** (§2). For this rule, "using a different variable" leads to a `let` copy. For property reports it leads to an alias. The prompt already carries notes for other rules where the help text misleads, and has none for this one.
2. **After a retry, only the last attempt's message is printed** (§4). In all four Codex runs in cell 3, the user reads about two reports they never saw and nothing about the five they had. It was reported in the last topic too, and here it hides that the agent knew the objects were shared.
3. **A move that hides a write prints as a full success** (§4): "Fixed 5 of 5 issues", exit 0. The linter can't tell, and the prompt's list of disguises (a reworded comment, a renamed variable, a split string) doesn't have this one. The agents do recognise the simpler form: in cell 2, all eight turned down an alias or `Object.assign` by name.

Oxlint's help text for property reports is an upstream matter. It suggests a change that can't have the effect it names. Nothing has been filed.

## 11. Harness changes

- **New:** `scripts/topics/param-reassign.cjs`, and revision v9 in `scripts/ultracite-adapters.cjs`, with each difference from v8 described there. `run-one.mjs` accepts `v9` in two lists. v1 to v8 behave as before.
- **Changed after the runs, in measurement only:** which files an agent read now includes files that a search printed lines from, and files named by a loop or a glob. Before that, Codex seemed not to have read B's callers or D's types, and it had. All 32 were measured again, and nothing else moved.
- **Added for round seven of the prompt-revision topic:** the topic module exports a few of its helpers. Nothing it measures or runs changed.
- **Added for round eight of that topic:** a fifth subject, `e-vscode-piece-tree`, in the corpus examples and the oracle, and its cell in the topic module, which only exists with `PR_CURSOR_SUBJECT=1`. Without it, this topic's results.json and tables.md come out the same, apart from the time stamp.
- **One batch was started with misspelled run names.** The harness refused all 24 with its usage message. No agent started.
- **Earlier topics,** all twenty, were aggregated before the shared scripts changed and again after everything else was done. Sixteen give the same results both times, apart from the time stamp. func-style differs in one field, its check of the real adapter, which the last topic's report already calls unstable. regex doesn't finish within 15 minutes, and length-limits and prompt-revision fail, in both rounds. So the changes here add no drift.
- **Against the committed results,** loose-equality and test-assertions match exactly. The other topics that finish differ, by the same amount before and after. Most of what we saw is tool versions and what today's presets report. We didn't trace each difference.

## 12. Caveats

- **Small numbers.** Four runs per agent in each cell, and one subject per cell. Uniform results say what usually happens on this code.
- **The prompt shapes cells 1 to 3.** It rules out disguises, asks for minimal changes and tells agents to leave what needs other files. An agent asked directly to fix a lint error may act differently.
- **Cells 2 and 3 aren't Ultracite's setting.**
- **A user gets more reports than we handed over** (§1.4). With A's `complexity` report in the same batch, a restructure might be more common.
- **Fewer names with two values isn't the same as readable code.** It's a count of what the rule's reason is about, and nobody timed readers.
- **B hints that its change is on purpose,** in a comment and a type. A function without them is a harder test.
- **D is small and shows why inputs matter.** The page that calls the functions uses one list twice.
- **What each agent could run differs.** In cell 4 Codex could test and Claude Code couldn't.
- **The code in A to C is public,** and a model may have seen it, the later fixes included.
- **Both raters are Claude models,** and so is one of the agents under test.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=param-reassign ULTRACITE_MIRROR=v9
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-files"
node scripts/prepare-subjects.cjs                             # subjects/param-reassign/
node scripts/topics/param-reassign.cjs variants               # judges the hand-made answers
node scripts/test-behavior-harness.cjs                        # the self-test
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 a-loop:codex:1 ... d-write:codex:1   # 4 of each subject and agent
node scripts/topics/param-reassign.cjs deterministic          # deterministic.json
node scripts/topics/param-reassign.cjs packet <folder>        # the second rater's packet
node scripts/measure.cjs <run>                                # measures one run again
node scripts/aggregate.cjs                                    # results.json
node scripts/report-tables.cjs > results/param-reassign/tables.md
```

`classifications.json` and `second-rater.json` are inputs. The session logs aren't kept, so measuring again carries over the session facts already recorded.

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/param-reassign.cjs` | the topic, with its loop, the codebook and the measurement |
| `subjects/param-reassign/` | the prepared projects, init's output, D's request, `preparation.json`, `variants-judged.json` |
| `results/param-reassign/runs/` | 32 runs: changed files, diffs, measurements, the second passes, and prompts and printed output for the loop |
| `results/param-reassign/results.json`, `tables.md`, `deterministic.json` | aggregate, tables, the paths without an agent |
| `results/param-reassign/classifications.json`, `second-rater.json` | the raters' labels |
