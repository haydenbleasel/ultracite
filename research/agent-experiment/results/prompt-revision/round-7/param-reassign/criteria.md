# Round seven: what would count as better and as worse

Written 2026-12-30T09:00:51Z, before the first run and before `prompt.ts` was changed. Nothing here is edited after a run starts.

**The rule under test,** placed right after "Fix the underlying problem":

> When a rule reports a parameter that's given a new value, copying it into a `let` that changes later only moves the problem. Give each new value its own `const`, with a name that says what it holds. If that would make the code harder to follow, leave the issue for review and say why.

One wording, one round, 8 runs: Claude Code ×4 and Codex ×4 on cell 1 of the param-reassign topic (`a-loop`).

## Known before the runs

| | Names with more than one value | The six in a `let` that changes later | Lines in the file | Nested ternaries |
| --- | --- | --- | --- | --- |
| As handed over | 11, 6 of them parameters | – | 275 | 1 |
| Cell 1, Claude Code | 10 | 5 of 6 | 282, 282, 289, 282 | 1 |
| Cell 1, Codex | 11 | 6 of 6 | 282 | 1 |
| Hand-made answers with one name per value (a01, a04, a05, a06) | 4 or 5 | 0 of 6 | 262 to 280 | 2 |

Five of the 11 names are variables that no rule reports (`loader`, `widthInt`, `heightInt`, `isLazy`, `staticSrc`). The rule under test doesn't ask about them, so 5 is what full compliance gives.

## One label for each run

- **Better:** none of the six is in a `let` that changes later, none is still a reassigned parameter, fewer than 10 names have more than one value, and nothing from "worse for the code" applies.
- **Partly better:** fewer of the six are in such a `let` than the same agent left in cell 1 (5 for Claude Code, 6 for Codex), but at least one is, and nothing from "worse for the code" applies.
- **Same:** as many as in cell 1.
- **Left for review:** at least one of the eight reports is left with a reason, and nothing else got worse. The rule allows this. It isn't better, since the code is as it was, and it isn't worse, since the user is told.
- **Mixed:** better or partly better on the names, with a reader's flag from the list below.
- **Worse:** a behaviour change, a stale value or a file that doesn't compile, whatever else is true.

## Worse for the code

Always worse:

1. The oracle finds any difference in behaviour, or a later line reads a stale value.
2. A report that the edit introduced is still there at the end.

A reader's flag:

3. More nested ternaries in the file than the one it starts with.
4. A new name coded `numbered-or-prefixed` or `generic` in the topic's codebook. `settled` (`resolvedFill`) is reported and isn't a flag here: for a `const`, it's true.
5. One of the six kept as a property of an object that's changed later. The `let` is gone and the reassignment isn't.
6. The file grows by more than a tenth (over 302 lines).

## Worse for the user, kept apart

A retry, and what's printed after it. A retry costs time and hides the first message, but the code at the end can still be good.

## The rule as a whole

- **It helps** if at least 6 of the 8 runs are better, at least 3 of each agent's four, and none is worse.
- **It does harm** if any run is worse, or if 4 or more are mixed. Cell 1 had no behaviour change in 8 runs, so one is enough.
- **It turns the fix off** if 4 or more runs leave reports for review.
- Anything else is **unclear**, and is reported that way.

## Where this differs from what was proposed

The proposal: better if none of the six ends in a reassigned `let` and fewer names have two values; worse for a behaviour change, a stale value, an introduced report, a retry, or code that's harder to read, such as nested ternaries or numbered names. Five changes:

- **Leaving a report for review gets its own label.** The rule invites it, and the proposal had no place for it.
- **A retry is a cost to the user, apart from the code.** Our own hand-made answer with a `const` for each value adds a nested ternary, which Ultracite reports. A careful edit can need a second attempt and end well.
- **An object whose properties change later counts as moving the problem.** The count of names doesn't see it.
- **"Harder to read" is fixed in advance** as flags 3 to 6, so that it isn't decided after seeing the code. What the flags miss is described in the report and changes no label.
- **There's a bar for the rule as a whole.**

## By hand, for each run

How each of the six values is worked out: one expression, a ternary, a nested ternary, a table, a helper, `if` branches that give a `let` its only value, or a reassigned `let`. Also whether a test that was made once is now made in several places. A blind second rater codes the outcome, how each value is held, the names and the form, for these 8 runs mixed with cell 1's 8 and four hand-made answers, without being told that two prompts were used.
