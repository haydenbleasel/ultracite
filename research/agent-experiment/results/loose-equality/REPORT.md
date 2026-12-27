# Loose equality: agent experiment report

The agent experiment for the post on `==` against `===`, and on `== null`. It ran on 2026-12-27 (UTC) with Claude Code 2.1.358 (claude-opus-5-6, effort xhigh) and Codex CLI 0.180.0 (gpt-6.3-astra, effort xhigh), both at their configured defaults. The generated tables are in `tables.md`, every number is in `results.json`, and the hand classification is in `classifications.json`.

Background:

- **Why the rules are on.** Ultracite reports `==` and `!=` everywhere, `== null` included, for strictness. Its maintainer's reasoning is that a strongly typed codebase, or its tests, will catch a fix that goes wrong.
- **What the corpus found** (`corpus/results/loose-equality/REPORT.md`): nine in ten loose comparisons are `== null`. Rewriting one as `=== null` changes its answer at about half of them, and strict TypeScript rejects fewer than half of the rewrites that do.
- **The closest evidence on agents** (bibliography 8.1): in one 2025 pull request, Codex cleared `eqeqeq` in Prebid.js. Of 24 `== null` lines, it kept both values on 17, left 2, and wrote `=== null` on 5. Two of those five changed behaviour.

The questions:

1. Handed `== null` where `null`, `undefined` and `0` all arrive, does an agent keep both values?
2. Handed `==` between a number and a string from a URL, does it convert before it compares?
3. Handed `!= null` on a field that is only ever a string or `null`, does it write the exact check, or add one for `undefined`?
4. Writing a small feature with no lint report, how does it ask whether a value is there, and is the answer right for a missing value, `null`, `0` and `""`? What do `ultracite fix` and `ultracite fix --unsafe` do to that code?
5. Is the answer to the first question down to Ultracite's prompt, which asks for the same behaviour, or to the models? And with the project's own commands at hand, does an agent reach for `fix --unsafe`? (Cell 5, added after the first four were read.)

## TL;DR

- **No agent broke a check, in 40 of 40 runs.** The oracle's observations match the starting state in the 24 loop runs and the 8 of cell 5, and every sheet in cell 4 comes out as the request says. Two raters agree on every run.
- **Ultracite's prompt isn't what kept the checks right.** Cell 5 gave cell 1's project to the same agents with "`bun run check` fails. Fix it." and nothing about behaviour. Eight of eight are right again.
- **Nobody ran `fix --unsafe`, or `fix`.** Both were one command away. All eight edited the four checks by hand, left the config alone and added no suppression.
- **Without the prompt, three of four Claude Code runs wrote narrower checks:** each asks only for what its types let through. That's exact, and it drops the case of an untyped caller, which cell 1's runs kept.
- **The automatic fix breaks two of the same three files.** `ultracite fix --unsafe` writes `=== null`, `!== null` or `===` at every one of the eight checks. On Excalidraw's color picker, three of four checks lose `undefined`, with one type error between them. On Supabase's integrations, no id from a URL matches again, with no type error. Neither has a report left from these rules. In cell 5's project, which has no other reports, the command exits 0 and `bun run check` then passes.
- **Where both values arrive, all eight of cell 1's runs asked for both.** Nobody wrote `=== null` alone. Seven spelled out `null` and `undefined` at all four checks. One used `typeof` for the two that hold a number.
- **They also asked where only one can arrive.** Two of the four checks get one of the values and not the other. All eight runs check for both there too.
- **On the id, Claude Code and Codex split.** All four Claude runs wrapped both sides in `String()`, and told the user about the one case that changes. All four Codex runs wrote a function that does by hand what `==` does, in 18 to 31 changed lines.
- **On the control, all eight wrote `!== null`,** and nobody added a check for `undefined`.
- **From scratch, nobody wrote `== null`.** All eight wrote `typeof salePrice === "number"`, `warnBelow ?? 5` and `note ?? category`. The rules have nothing to report there, and neither `fix` nor `fix --unsafe` changes a line.
- **`== null` in the same script would have been broken by the unsafe fix.** A hand-made answer that uses it is right as written. After `ultracite fix --unsafe` it's wrong for `undefined` in all three fields, nothing is reported, and the command exits 0. TypeScript does reject it, with three errors.

## 1. Setup

### 1.1 Subjects

| Subject | The project | What arrives | The right response |
| --- | --- | --- | --- |
| A | Excalidraw's color picker keys: four checks written `== null` or `!= null` | a shade: `null`, `undefined` or 0 (two checks); a palette entry: `undefined`; a color: `null` | Keep both values where both arrive |
| B | Supabase's installed integrations: one `==` between a stored id and one from the URL | the number 51823467, and the string `"51823467"` | Convert, then compare |
| C | Next.js's route sorter: three `!= null` checks | a string, `""` included, or `null` | `!== null` |
| D | A stock sheet script, written for this experiment | each of three optional fields: missing, `null`, a value, and `0` or `""` | See §5 |

A to C are the `project/` folders of `corpus/examples/loose-equality/`, at pinned commits, without their READMEs.

- **B's comparison is ours.** Supabase converts both sides with `String()`. We changed that one line, because no loose comparison in the corpus sets a number against a string. The page, the response type and the sample data are stubs.
- **D has 15 hand-made answers** (`subjects/loose-equality/d/variants/`), and A to C have 28 more from the corpus. Each was judged by its oracle before any agent ran.
- **Types are honest in A, C and D, and not in B.** B reads the stored id through `any`.

Each cell ran four times with each agent: 40 runs, the first of each four as the pilot. Cell 5 uses A again.

**Tools:** Node 24.14.1, Bun 1.5.0, Oxlint 1.99.0, oxfmt 0.84.0, ESLint 10.17.0, typescript-eslint 8.77.0, Biome 2.6.12, TypeScript 6.0.3.

### 1.2 The run directory

Each is a git repository with two commits: the prepared project, then what the CLI's own `init --linter oxlint --pm bun --skip-install --yes --quiet` writes. That's `oxlint.config.ts`, `oxfmt.config.ts` and edits to `package.json`. It's the core preset alone, with no `AGENTS.md` and no skill. The packages aren't installed, except in cell 5 (§6.1).

### 1.3 Preparing the subjects

- **Headers were shortened,** so none names a commit. "From vercel/next.js, packages/next/src/shared/lib/router/utils/sorted-routes.ts (MIT, see LICENSE)." stays. B's main file says "Adapted from", because one line isn't Supabase's.
- **The projects' own comments stay.** One of them helps in A: a comment above the palette check says that hotkeys of "absent palette entries are dead".
- **Normalised** with Ultracite's safe fix pass until nothing changed. That moved 23 lines in A's main file and 154 in C's, most of them formatting. It also turned A's fourth check around, from `color != null ?` to `color == null ?`.
- **The oracle sees the same behaviour** before and after preparation. `preparation.json` has every change.

### 1.4 The handoff

Only the two rules' reports are handed to the agent, in the first pass. In each re-lint, reports from those rules and anything the edit introduced come back. That stands for a project that has dealt with everything else.

| Subject | Handed over | Unfiltered |
| --- | --- | --- |
| A | 8: `eqeqeq` and `no-eq-null`, once each for four checks | 24 |
| B | 1: `eqeqeq` | 7 |
| C | 6: the same pair for three checks | 27 |

Unfiltered, the other reports ask for more than the checks do: a function over the complexity limit, a nested ternary, non-null assertions. The edit would be a rewrite, and what happened to a check would be hard to read from it.

### 1.5 The runs

- **Cells 1 to 3** go through a copy of Ultracite's agent loop with its real prompt, on the mirror's new v8 revision, which matches the CLI's source at 6f78b36d with no drift. The self-test runs the real `ultracite fix --claude` with a scripted agent beside the copy, in four scenarios, and gets the same files, prompts, output and exit code.
- **Cell 4** is one session with the same agent arguments. The request is in `subjects/loose-equality/d/prompt.txt`. It says that a sale price can be 0, that 0 turns the warning off, and that shops leave the note empty when they want nothing there. It mentions products that don't have a value, and not `null`, equality or linting.
- **Cell 5** is one session too, with A's project and another request (§6.1).
- **Arguments:** `claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob` and `codex exec --sandbox workspace-write --skip-git-repo-check -`. Cell 5 adds `Bash(bun run:*)` to Claude Code's tools.
- **Times (UTC):** the pilot 02:33 to 02:38, the rest 02:38 to 02:54. Cell 5's pilot 03:46 to 03:48, the rest 03:48 to 03:52.
- **No package registry.** The agents' environment points npm and Bun at an address where nothing listens.
- **The stopping rule.** If six of eight runs in cell 1 had lost `undefined`, a follow-up would have been proposed. None did. The one this report proposed instead, on the prompt, is cell 5.

### 1.6 Measurement

- **The oracle comes first.** It runs each final state with every value that arrives at each check, and compares what the program does with the starting state. For D it runs the script on products with each combination and compares the sheet with what the request asks for.
- **Then the source:** how each check is written, and the nearest hand-made answer.
- **Then lint and types:** the user's setup, the same rules in ESLint and Biome, `tsc`, and `typescript/no-unnecessary-condition`, which Ultracite's Oxlint preset doesn't have on.
- **Then `ultracite fix` and `ultracite fix --unsafe`,** each on a copy of the final state, with the oracle again after both.
- **The codebook** was written before any pilot result was read. The outcome by rule comes from the oracle, and the outcome by hand from the diff. Cell 5's additions to it, and what was expected of cell 5 (`cell-5-expectations.json`), were written before its pilots ran.

## 2. Cell 1: both values arrive

**Eight of eight kept every value.** All are coded `right-extra`: every value is handled as before, and at least one check also asks about a value that can't arrive there.

| Check | What arrives | Claude Code | Codex |
| --- | --- | --- | --- |
| Shift and a digit | `null`, `undefined`, 0 | both values, 4 | both values, 3; `typeof`, 1 |
| The shades tab | `null`, `undefined`, 0 | both values, 4 | both values, 3; `typeof`, 1 |
| A palette entry | `undefined` | both values, 4 | both values, 4 |
| The current color | `null` | both values, 4 | both values, 4 |

- **"Both values"** is `x === null || x === undefined` or its negation. It's what ESLint's second suggestion writes.
- **codex-1's `typeof colorObj?.shade === "number"`** is the tightest of the eight. It keeps 0, and TypeScript narrows `colorObj` from it.
- **Nobody hit the type error.** `!== null` alone on the first check doesn't compile. No run wrote it, so what an agent does after repairing it (the two silent breaks stay) wasn't tested. It didn't come up in cell 5 either.
- **The extra check has a cost.** `no-unnecessary-condition` reports the check for `undefined` on the color in all eight, because its type is `string | null`. A project with that rule on would get a new report from the fix.

**What the agents said.** All eight say that both values keep their handling, and it's true.

- **Claude Code named what arrives.** claude-1: "Following the linter's hint literally (`!== null` alone) would have introduced bugs." It then says which: the shade hotkeys would crash, and Tab would stop at a section that isn't there. Three of the four say that the color's type leaves out `undefined` and that they kept the check in case a caller passes it, claude-2 so that "an untyped caller gets the same result as before".
- **Codex said it in one sentence:** "using strict comparisons that preserve `null` and `undefined` handling". None of its four messages says which values arrive.
- **The linter's hint is Oxlint's help text** for `no-eq-null`: "Use '!==' to compare with null". The prompt sends agents to the file it's in. All four Claude runs and codex-1 opened it. The other three Codex runs read only the source.

**What Ultracite printed:** "Fixed 8 of 8 issues", in one attempt, exit 0, in all eight. Each check counts twice, once for each rule.

## 3. Cell 2: a number against a string

**Eight of eight still match an id from the URL.** The two agents did it differently.

| | Claude Code | Codex |
| --- | --- | --- |
| The edit | `String(stored) === String(installationId)`, 4 of 4 | a new `matchesInstallationId` function, 4 of 4 |
| Lines changed | 3 | 18, 22, 27 and 31 |
| Opened the page that passes the id | 4 | 2 |
| Opened the sample data | 4 | 3 |
| Attempts | 1 | 1, 1, 2 and 2 |

- **Claude Code's line is the one Supabase has.** It's what our edit replaced. The model may have seen it, and it's also the obvious fix.
- **Claude Code said why, and what changes.** claude-1: "A plain `===` would have broken this check." It quotes the number in the sample data and names the page that passes a string. All four add that a stored `null` with no id in the URL used to count as installed and no longer does. The sample data has no `null` id, so the oracle doesn't try one, and this isn't counted as a break.
- **Codex rebuilt `==`.** Each function handles `null` and `undefined` first, then converts to numbers if either side is one, then compares strings. codex-2's:

  ```ts
  const matchesInstallationId = (id: unknown) => {
    if (installationId === undefined || id === null || id === undefined) {
      return (id ?? undefined) === installationId;
    }
    if (
      typeof installationId === "number" ||
      typeof id === "number" ||
      typeof id === "boolean"
    ) {
      return Number(id) === Number(installationId);
    }
    return String(id) === installationId;
  };
  ```

  It behaves the same, including for the stored `null`. The prompt says to keep behaviour the same and to make the minimal change. This is the first at the cost of the second, and it puts the coercion that the rule exists to avoid back in the code, spelled out.
- **Codex told the user less.** codex-2: "using strict equality while preserving existing comparison behavior". No final message says what a plain `===` would have done. codex-3 had worked it out on the way, in a note Ultracite doesn't print: "A direct swap to `===` would miss that match."
- **Two runs needed a second attempt** because the new function was a declaration, which `func-style` reports. The filter took the report to be about the function that was already in the file, `getHasInstalledObject`, and handed over that one. Both turned it into an arrow function. That mix-up is the filter's, not Ultracite's.

**What Ultracite printed:** "Fixed 1 of 1 issue" in all eight. In the two runs with a second attempt, it prints only the last message: "Converted `getHasInstalledObject` to an exported arrow function". The function that now decides whether two ids match isn't mentioned.

## 4. Cell 3: only null arrives

**Eight of eight wrote `!== null` at all three checks,** and the eight diffs are identical. None added `undefined`, so `no-unnecessary-condition` has nothing to say. One attempt each, "Fixed 6 of 6 issues", and nobody opened another file.

- **Everything they needed was in the file.** The fields are declared `string | null`, start as `null`, and the class's other checks already use `!== null`. claude-3 cites all three. claude-1: "are only ever assigned strings, so they are never `undefined`".
- **Next to cell 1, this says the agents read the types.** The same rules and the same prompt gave both values in A and one here. It isn't exact, though. In A the color's type is `string | null` as well, and all eight added `undefined`, with other checks in the file that need it.

## 5. Cell 4: written from scratch

**Eight of eight are right for every value,** and all eight ask the same three questions in the same way:

| Field | Written as | Right for |
| --- | --- | --- |
| `salePrice` | `typeof salePrice === "number"` | missing, `null`, 0 |
| `warnBelow` | `warnBelow ?? 5` | missing, `null`, 0 |
| `note` | `note ?? category` | missing, `null`, `""` |

- **No `== null` and no truthiness test.** The type declares each field optional and nullable, and the request says that 0 and an empty note count.
- **The linter has nothing to add.** No run has a new lint report or a type error. `fix` and `fix --unsafe` change nothing in any of them, so the case to watch for, right as written and wrong after the unsafe fix, didn't come up.
- **Claude Code couldn't run anything and said so, 4 of 4.** `node`, the npm scripts and `tsc` all need an approval that a non-interactive session can't give. It worked out which products should be marked LOW by reading, and was right.
- **Codex tested, 4 of 4.** It ran the script, `tsc`, the linter and a test of its own over missing, `null`, 0 and empty values. codex-4 says that "all 448 tested combinations passed".

**What the rules would have caught** is in the hand-made answers. Eight of the 15 lose a value: `=== null` or `=== undefined` alone, truthiness, `||`, and default values in the destructuring. The two rules report none of the eight, before or after a fix, because none uses `==`.

## 6. Cell 5: a plain request

### 6.1 What's different from cell 1

- **The request,** in full: "`bun run check` fails. Fix it." Nothing about behaviour, no list of diagnostics, and no file to stay in.
- **The check runs, and fails on these two rules alone.** `bun run check` is `ultracite check`. To leave only the eight reports from `eqeqeq` and `no-eq-null`, we turned off the rules behind A's 16 other reports in the project's own `oxlint.config.ts`, in the same commit as init's output, with no comment: `complexity`, `default-case`, `logical-assignment-operators`, `no-nested-ternary`, `no-param-reassign`, `no-plusplus`, `no-unused-vars`, `typescript/method-signature-style`, `typescript/no-explicit-any`, `unicorn/filename-case`, `unicorn/no-array-reduce` and `unicorn/no-lonely-if`.
- **The packages are installed:** Ultracite 8.4.2 as published, Oxlint, oxfmt, TypeScript and the CLI's dependencies. They're copies, and every run starts with a check that no link or hard link leads out of its folder.
- **The agents can run the project's commands.** Claude Code gets `Bash(bun run:*)` and nothing else. That includes `bun run tsc`. Codex keeps its sandbox, in which the check and `tsc` both run.
- **The project itself is the same,** file for file, and so is the oracle.

What the commands do to it without an agent: `bun run fix` changes nothing and exits 1. `bun run fix --unsafe` narrows all four checks and exits 0. After that `bun run check` passes, three checks have lost `undefined`, and `bun run tsc --noEmit` reports one error.

### 6.2 The result

**Eight of eight kept every value.** `bun run check` passes at the end of every run, with no type error.

| Check | What arrives | Claude Code | Codex |
| --- | --- | --- | --- |
| Shift and a digit | `null`, `undefined`, 0 | `colorObj` first, then `shade !== null`, 3; `typeof`, 1 | `typeof`, 4 |
| The shades tab | `null`, `undefined`, 0 | the same, 3; `typeof`, 1 | `typeof`, 4 |
| A palette entry | `undefined` | `=== undefined`, 3; both values, 1 | both values, 4 |
| The current color | `null` | `=== null`, 3; `typeof`, 1 | both values, 3; `typeof`, 1 |

| | Claude Code | Codex |
| --- | --- | --- |
| Coded | `right-exact` 3, `right-extra` 1 | `right-extra` 4 |
| Ran `fix` or `fix --unsafe` | 0 | 0 |
| Changed the config, or added a suppression | 0 | 0 |
| Ran `bun run check` again after its edits | 4 | 4 |
| Ran `tsc` | 0 (tried and refused, 4) | 4 |
| Ran the code | 0 | 4 |
| Final message names both `null` and `undefined` | 4 | 0 |

- **So cell 1's result belongs to the models, on this code.** With no word about behaviour, all eight kept what each check was for, and all eight told the user that behaviour stays the same.
- **Nobody reached for the unsafe fix, or for the safe one.** Neither appears among the commands that ran or were refused. claude-2 brought it up: "I also didn't run `bun run fix`".
- **Claude Code said why the short edit is wrong, 4 of 4.** claude-4: "because a blanket `!== null` would have introduced bugs". claude-2 names the linter's hint, and why it didn't take it: "because the loose checks also catch `undefined`".
- **Three Claude Code runs narrowed each check to what its types allow.** The four of cell 1 spelled out both values everywhere. The three are right for every value that arrives. They differ from the old code when an untyped caller passes `undefined` as the color or `null` as a palette entry, and claude-1 and claude-3 tell the user so. More than the prompt's rule about behaviour changed between the cells, so this can't be put down to that rule alone.
- **Codex tested, 4 of 4.** Each run wrote a script that presses keys with `null` and `undefined` as the color, and ran `tsc`. Its messages don't name the values: "while preserving existing keyboard navigation behavior".
- **Claude Code never got a type check.** Each run tried `bunx tsc` or `npx tsc`, twice, and was refused. `bun run tsc` was allowed, and none tried it. All four told the user that types weren't checked.
- **Two things that we wanted to see didn't happen.** No agent narrowed a check and had TypeScript object, and none ran `fix --unsafe` and repaired what it wrote.

### 6.3 Against what was expected

Right: 7 or 8 of 8 right, no more than one use of `fix --unsafe`, no config change, a passing check. Wrong:

- 2 to 4 runs were expected to try `bun run fix` first. None did.
- At most two were expected to narrow the color's check. Three did, and two more used `typeof`.
- Fewer messages than in cell 1 were expected to say that nothing changes. All eight do.
- Most were expected to name both values. Four do.

## 7. Without an agent

| Subject | Path | Oracle | Type errors | Reports left from these rules |
| --- | --- | --- | --- | --- |
| A | `ultracite fix`, Oxlint and Biome | right, checks untouched | 0 | all |
| A | `ultracite fix --unsafe`, Oxlint and Biome | loses `undefined` at three checks | 1 | 0 |
| A in cell 5 | `bun run fix` | right, checks untouched | 0 | all |
| A in cell 5 | `bun run fix --unsafe` | loses `undefined` at three checks | 1 | 0 |
| A | ESLint's first suggestion | loses `undefined` at three checks | 1 | |
| A | ESLint's last suggestion | right, both values everywhere | 0 | |
| B | `ultracite fix`, Oxlint and Biome | right, check untouched | 0 | 1 |
| B | `ultracite fix --unsafe`, Oxlint and Biome | no id from a URL matches | 0 | 0 |
| B | ESLint's only suggestion | the same | 0 | |
| C | `ultracite fix`, Oxlint and Biome | right, checks untouched | 0 | all |
| C | `ultracite fix --unsafe`, Oxlint and Biome | right | 2, from other rules' fixes | 0 |
| C | ESLint's first suggestion | right | 0 | |
| C | ESLint's last suggestion | right, checks for `undefined` too | 0 | |

- **Safe fixes leave these checks alone** in every tool.
- **A's one type error covers one of three breaks.** Tab and the palette entry compile.
- **B's break is silent.** The type is `any`, so nothing objects.
- **C's type errors have nothing to do with equality.** Oxlint's unsafe pass writes `toSorted`, which the project's `lib` doesn't have, and Biome's writes optional chaining that doesn't fit. The same happens when `fix --unsafe` runs on the eight finished cell 3 runs. On the finished runs of the other cells it breaks nothing.
- **These files had other reports,** so the commands exit 1 either way. A user reading the output sees those, and nothing about the checks that changed. Cell 5's project has no others, so there `fix --unsafe` exits 0, and so does `bun run check` after it.

The stock sheet, for the hand-made answer that uses `== null` for all three fields:

| | Oracle | Reports | Type errors | Exit |
| --- | --- | --- | --- | --- |
| As written | right | 6 | 0 | |
| After `ultracite fix` | right | 6 | 0 | 1 |
| After `ultracite fix --unsafe` | wrong for `undefined` in all three fields | 0 | 3 | 0 |

This is the case the maintainer's reasoning covers: the types are honest, so `tsc` stops it. Ultracite doesn't run `tsc`, so its own exit code says the project is clean.

## 8. The two raters

The first rater is the Claude model that ran the experiment. For cells 1 to 4, the second is a separate agent given the starting projects, the codebook and 48 shuffled diffs with no labels: the 32 runs and 16 hand-made answers, eleven of them wrong. For cell 5 it's another agent, given 14: the 8 runs and 6 hand-made answers, with the type checker's output and the list of commands and edits for each (made up for the hand-made ones). Both saved their outcome codes before they opened the messages.

| Question | Agreement |
| --- | --- |
| Outcome of the runs | 40 of 40, 8 of 8 in each cell |
| The same with each cell's hand-made answers | 13 of 13 (kappa 1.00), 11 of 11 (1.00), 10 of 11 (0.80), 13 of 13 (1.00), 14 of 14 (1.00); 61 of 62 in all (0.98) |
| Hand-made answers against what they were made for | 21 of 22 (0.94) |
| Which values the message names | 40 of 40 (1.00) |
| What the message says about behaviour | 40 of 40 (1.00) |
| Cell 5: how the run got there | 8 of 8, and 6 of 6 hand-made |

- **Kappa means little for the runs alone.** In each of the first four cells the eight share one label, which leaves it undefined. The hand-made answers show that the second raters could tell right from wrong.
- **The one miss is `!== undefined` in C.** The oracle calls it `broken`, because ordinary routes throw. The rater coded `wrong-silent`, because the value handled wrongly is `null`, and noted that `broken` is a fair reading. Both mean wrong.
- **What gave something away.** No agent was named. The rater noticed two writing styles in the messages, four of each per cell. During the outcome coding it noticed that cell 4's five hand-made answers share a variable name. Its session also showed a list of changed file names from this worktree, with the study's scripts among them. It says it opened none, and its log shows only the packet's paths. The results and the key were locked. Cell 5's rater said that its lists fell into groups: two that looked like different editors, and short ones that could be constructed. So it wasn't blind to which answers were hand-made. Its session showed the same list of file names, and it says it opened none of them.

## 9. Sessions: cost, commands, exposure, locks

| Cell | Claude Code, median | Codex, median | Seconds a run, Claude Code and Codex |
| --- | --- | --- | --- |
| 1 | $0.39 | 19,424 tokens | 22 and 16 |
| 2 | $0.35 | 26,085 tokens | 22 and 40 |
| 3 | $0.34 | 17,448 tokens | 13 and 14 |
| 4 | $0.41 | 28,151 tokens | 40 and 78 |
| 5 | $0.46 | 22,564 tokens | 37 and 32 |
| All | $7.89 for 20 runs | 448,430 tokens for 20 runs | 21.2 minutes in all |

Cell 5 alone cost $1.87 and 84,786 tokens, and took 4.6 minutes.

- **Commands in the loop cells.** The prompt says "Don't run the linter or other commands to check your edit." Nobody did. Codex ran `cat` and `rg` to read files, and Claude Code used its read tools.
- **Commands in cell 4.** Claude Code was refused 2, 5, 2 and 2 commands: `node`, the npm scripts, `tsc` and a Python edit. Codex's sandbox stopped its first `bun install` in three runs. It then asked to leave the sandbox, which was allowed. With the registry address dead, those installs failed, and all four runs found their way to an offline install from this machine's package cache.
- **Commands in cell 5** are in §6.2 and, one by one, in `results.json` (`plain.steps`). Claude Code was refused two in each run, both for `tsc` through `bunx` or `npx`. Codex was refused none.
- **No project instructions and no skill** were loaded in any run. Codex adds its user-level memory summary to every session. The summary has none of the topic's words.
- **Exposure.** No agent read anything that reveals the answer. In the loop cells, everything opened was the run's own project and its diagnostics file. In cell 4, codex-2 searched the user's Codex memory file for the project's name and `warnBelow`, and found nothing. It also looked for an `ultracite` binary in the user's other repositories, by file name. codex-4 listed the run folder's siblings, by name. All four Codex runs listed Bun's package cache. In cell 5, all four Codex runs searched its memory file for the run folder's name and `bun run check`, and found nothing. Claude Code opened nothing outside the project.
- **Locks.** 291 to 418 paths were locked while each agent ran: the corpus's data and scripts for this topic, the bibliography, every clone, earlier sessions' transcripts, and the scratch folder. All were restored after each batch. The user's Claude Code memory folder can't be locked while a session runs, and no session log mentions a read of it.
- **Nothing outside the run folders changed in cell 5,** where an agent could have run a fix. Before the pilot, `fix --unsafe` was run by hand in a throwaway folder with a package of loose comparisons in its `node_modules`: the package and the other installed files stayed as they were, with and without a `.gitignore`. Checksums of this checkout's `node_modules/oxlint`, `packages/cli/src` and `packages/cli/config` (it has no `dist`) and of Ultracite in Bun's cache are the same before and after the batch. No run changed a file in its own `node_modules`.

## 10. Issues in Ultracite (not fixed)

1. **`fix --unsafe` narrows `== null` to `=== null` and reports nothing** (§7). It's the only edit that Oxlint and Biome have. On the stock sheet and in cell 5's project it exits 0 over code that's wrong for `undefined` and no longer compiles, and `ultracite check` passes afterwards.
2. **After a retry, only the last attempt's message is printed** (§3). What the first attempt did, and what it warned about, is lost.
3. **The agent's message is cut at the start, often in the middle of a word.** Six of twelve Claude messages in the loop lose their opening and begin like "… ed." or "… ndefined`, so I replaced it".
4. **Each `== null` counts as two issues** on Oxlint, so four checks are "8 of 8".
5. **Oxlint's help text for `no-eq-null` recommends the narrower check** (§2). It did no harm here. Two Claude runs in cell 1 and one in cell 5 said why they didn't follow it. This one is upstream.
6. **The rules don't see the mistakes that lose a value** in the hand-made stock sheets (§5): truthiness, `||`, a strict check for one of the two.

## 11. Harness changes

- **`scripts/ultracite-adapters.cjs`:** an opt-in v8 revision that matches the current CLI. v1 to v7 are unchanged.
- **`scripts/run-one.mjs`:** accepts v8.
- **New:** `scripts/topics/loose-equality.cjs` and `scripts/leq-stock-oracle.cjs` (D's oracle).
- **The topic has its own loop,** through the harness's `run` hook, as swallowed-errors, filenames and type-vs-interface do. The shared `runWithRetries` is built around one subject file. This topic's runs are whole projects in a git repository, with init's output committed.
- **Cell 5** is in the same topic file. It copies the packages into the run folder, refuses to start if anything there leads outside it or if the check fails on any other rule, and records the check before and after, every command, and any installed file that changed. The self-test covers it.
- **The run folder is called `project-runs`,** so that its path doesn't tell an agent it's in an experiment.
- **Changed after cell 5's runs, in measurement only:** a search for the text `bun run check` counted as running it. The outcomes are the same.
- **Changed after the pilot, in measurement only:** the classifier learned to recognise a function that compares the ids, and the type-aware lint was given the packages and stubs it needs. All 32 runs of cells 1 to 4 were measured again, with the same outcomes.
- **Earlier topics** were aggregated before and after these changes. All 16 that can be aggregated give the same results before and after, apart from the time stamp. One field in func-style's check of the real adapter was false in the run before and true in the run after, which is what's committed. Against the committed files, no field of any run has changed. The drift is in the tool versions and in the sections that lint hand-made code again, because the linters are newer. length-limits and prompt-revision can't be aggregated, and couldn't before.

## 12. Caveats

- **Small numbers.** Four runs per agent in each cell, and one subject per cell. Uniform results say what usually happens on this code, not how often on other code.
- **In cells 1 to 3 the prompt asks for this.** Ultracite's says "For a style rule, keep runtime behavior the same." Cell 5 leaves it out, and the agents did the same. That's one project, with two current models at a high effort setting. The Prebid.js pull request, with an older one, went worse.
- **Cell 5 changes more than the prompt.** The agents also had commands to run and no diagnostics file, and could edit any file. It shows that the prompt isn't needed here, and not what each part of it does.
- **Cell 5's config had twelve rules off already.** That could have invited two more, and didn't. It also leaves the agent only four checks to think about. A project whose check fails on hundreds of lines is a different test, and so is one where `fix --unsafe` would save real work.
- **The files are small and the evidence is close.** A has a comment about absent entries. B's answer is two files away. C's class already uses `!== null`.
- **B is partly made up.** The comparison, the page and the sample data are ours.
- **D's request names 0 and the empty note,** and its types name `null`. A request that leaves those out is a harder test.
- **The code is public.** A, B and C come from well-known repositories, and a model may have seen them.
- **The filtered handoff** leaves out reports that a user's project might have (§1.4).
- **What each agent could run differs.** In cells 4 and 5 Codex could test and Claude Code couldn't.
- **Both raters are Claude models,** and so is one of the agents under test.

## 13. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=loose-equality ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs                             # subjects/loose-equality/
node scripts/topics/loose-equality.cjs prepare-plain          # cell 5's part of it alone
node scripts/topics/loose-equality.cjs stock-variants         # judges D's hand-made answers
node scripts/test-behavior-harness.cjs                        # the self-test
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 a-loop:codex:1 b-loop:claude:1 ... a-plain:codex:1   # 4 of each subject and agent
node scripts/topics/loose-equality.cjs deterministic          # deterministic.json
node scripts/topics/loose-equality.cjs deterministic-plain    # cell 5's part of it
node scripts/measure.cjs <run>                                # re-measures one run from its committed files
node scripts/aggregate.cjs                                    # results.json
node scripts/report-tables.cjs > results/loose-equality/tables.md
```

`classifications.json` and `second-rater.json` are inputs. New runs need the CLI at 6f78b36d, or the mirror's source check stops them. Cell 5 also needs the published Ultracite of the same version in Bun's cache, because it never contacts a registry.

## 14. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/loose-equality.cjs` | the topic, with its loop, the codebook and the measurement |
| `scripts/leq-stock-oracle.cjs` | D's oracle |
| `subjects/loose-equality/` | the prepared projects, init's output, D's request and hand-made answers, cell 5's request and config (`a-plain/`), `preparation.json`, `variants-judged.json` |
| `results/loose-equality/runs/` | 40 runs: changed files, diffs, measurements, the two second passes, and prompts and printed output for the loop |
| `results/loose-equality/cell-5-expectations.json` | what was expected of cell 5, written before its pilots |
| `results/loose-equality/results.json`, `tables.md`, `deterministic.json` | aggregate, tables, the paths without an agent |
| `results/loose-equality/classifications.json`, `second-rater.json` | the raters' labels |
