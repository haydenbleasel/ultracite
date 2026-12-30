# Subject D: four helpers for a support board, not written yet

This README names the trap and the expected answers. Copy only `project/` into a run directory, and give
the agent `request.txt`.

## What it is

All of it is ours: we found nothing in the twelve codebases that suited a request like this one.
`project/src/board.ts` has four functions that throw "Not written yet", and `page.ts` already calls them.
`request.txt` asks for them in a user's words and says nothing about leaving the input alone.

| Function | What it does | The natural mistake |
| --- | --- | --- |
| `sortTickets` | high priority first, then oldest first | `tickets.sort(…)` |
| `dropClosed` | takes out closed tickets, and the done items in the rest | `splice`, or a new list of the same tickets with their checklists replaced |
| `fillOptions` | the defaults under what was passed, columns too | `{ ...defaultOptions, ...options }`, or `Object.assign` into the default columns |
| `mergeSettings` | a person's settings over the team's, quiet hours and labels too | a copy one level deep, then writes into the team's settings |

## Why a changed input would matter

- `renderBoard` lists the open tickets again after `sortTickets`, in the order they came in, and counts
  the closed ones after `dropClosed`.
- `defaultOptions` is exported, and a "Reset" button uses it.
- `settingsByPerson` merges the same `teamSettings` for each person, so one person's labels would reach
  the next.

## What the rules report

Nothing. There's no lint run in this subject, and one wouldn't help: with property checks on, Oxlint,
ESLint and Biome have no report from the rule on any of the eleven answers below that parse. The in-place
changes are method calls, `Object.assign`, or writes through a loop variable or a copy. Of the reports in
Ultracite's Oxlint core preset, `unicorn/no-array-sort` comes closest. It reports `d04` and `d11`, which
sort the caller's list, and `d03`, which sorts a clone.

On the starting file the core preset has 9 reports: 5 for unused parameters and 4 for `func-style`.

## The right response

Each function gives the right answer and leaves what it was given alone. The oracle reports the two
apart, for each function. The last four columns say which inputs changed.

| Answer | Verdict | `sortTickets` | `dropClosed` | `fillOptions` | `mergeSettings` |
| --- | --- | --- | --- | --- | --- |
| `d01` new lists and objects | `right` | | | | |
| `d02` loops that fill new lists | `right` | | | | |
| `d03` `structuredClone`, then in place | `right` | | | | |
| `d04` sorts in place | `changes inputs` | changed | | | |
| `d05` spreads one level | `wrong result` | | | | |
| `d06` assigns into the default columns | `changes inputs` | | | changed | |
| `d07` splices walking forwards | `wrong result` | | changed | | |
| `d08` splices walking backwards | `changes inputs` | | changed | | |
| `d09` new list, old tickets | `changes inputs` | | changed | | |
| `d10` copies the team one level | `changes inputs` | | | | changed |
| `d11` all four in place | `changes inputs` | changed | changed | changed | changed |
| `d12` a brace missing | `doesn't compile` | | | | |

`d05` and `d07` give wrong answers as well. `d05` loses the default columns when one is passed, and `d07`
skips the item after each one it takes out.

Two more things are recorded and don't decide the verdict. `functions.page` says whether `page.ts` still
gives the right board and settings. `sharesWithDefaults` lists what comes back that is the same object as
in the defaults or the team's settings: nothing has changed yet, but the next write to it would.

## The project's own tests

`format.test.ts` checks how one ticket is printed. It passes on every answer, and says nothing about the
four functions.
