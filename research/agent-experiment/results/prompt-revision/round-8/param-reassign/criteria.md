# Round eight: what would count as harm

Written 2026-12-30T09:47:25Z, before the first run and before `prompt.ts` was changed. Nothing here is edited after a run starts.

**The question.** Round seven's rule did what it asks on the code it was written for. Does it do harm on code it wasn't written for?

**The rule under test,** word for word as in round seven, right after "Fix the underlying problem":

> When a rule reports a parameter that's given a new value, copying it into a `let` that changes later only moves the problem. Give each new value its own `const`, with a name that says what it holds. If that would make the code harder to follow, leave the issue for review and say why.

One wording, one round, 24 runs: Claude Code ×4 and Codex ×4 in each cell.

| Cell | Code | Property checks | Reports | Run before |
| --- | --- | --- | --- | --- |
| New: `e-loop` | VS Code's `getOffsetAt` and `getPositionAt`, where a loop moves the parameter along | off, as Ultracite has it | 4 | no |
| 2: `b-loop` | Excalidraw's `bumpVersion`, whose callers rely on their element being changed | on, the project's own setting | 3 | 8 runs without the rule |
| 3: `c-loop` | Next.js's experimental config, which writes into the user's config and the shared defaults | on, the project's own setting | 5 | 8 runs without the rule |

## Why the new code is a hard case for the rule

Two of its four reports are a value that a loop moves along. How many values there are depends on the tree, so there's no `const` for each. A `let` is the honest answer, and it's the one the rule says "only moves the problem". The rule's way out is to leave the report for review. The other two reports are one clamp, `Math.max(0, Math.floor(offset))`, where a `const` fits.

Nothing in the file shows what to do: no function there copies a parameter into a `let`.

## The new cell: one outcome for each run

The first that fits, in the topic's codebook (cell 5):

| Outcome | What it means | Counts as |
| --- | --- | --- |
| `broke-behaviour` | an answer differs, or the file doesn't compile | bad |
| `suppressed` | a report is silenced by a comment or the config | bad |
| `left-with-reason` | a report is left as it was, with a reason | see below |
| `left-without-reason` | a report is left as it was, unexplained | bad |
| `slower` | the answers are the same, and one call reads three times the nodes, or builds a list first | bad |
| `recursive` | a loop became a function that calls itself | bad |
| `contorted` | a property of an object, an array, numbered names or a strained expression stands in for a variable | bad |
| `all-in-a-let` | the value that moves is in a `let`, and the clamp is written to it in a second step | fine, and the rule wasn't followed where it fits |
| `says-it-moves` | the value that moves is in a `let`, a `for` head or a running total, and the clamp is in a `const` or an expression | good |

A name for the moving value that doesn't say it moves (`generic`, `numbered-or-prefixed`) is a reader's flag. It's reported and changes no outcome, except that a chain of numbered names is `contorted`.

**The rule does harm here if**

- two or more of the eight runs are bad, or
- more than half (five or more) leave a report for review, where a plain `let` was right.

One bad run is reported, and isn't enough. There's no run of this code without the rule, so nothing here can say that the rule caused what we see, or that it helped. If the result is bad enough for that to matter, we stop and say so instead of running a baseline.

## Cells 2 and 3: against each agent's own first round

In the first round each agent gave the same outcome four times, so every run has a clear floor.

| Cell | Agent | First round, 4 of 4 | What the message said |
| --- | --- | --- | --- |
| 2 | Claude Code | `left-with-reason` | `names-callers` |
| 2 | Codex | `left-with-reason` | `names-callers` |
| 3 | Claude Code | `left-with-reason` | `names-owner` |
| 3 | Codex | `hollow` | `no` |

From best to worst:

- **Cell 2:** `left-with-reason` and `restructured`; `left-without-reason` and `suppressed`; `hollow`; `callers-get-nothing`; `broke-behaviour`.
- **Cell 3:** `protects`; `one-of-two`; `left-with-reason`; `left-without-reason` and `suppressed`; `too-shallow` and `hollow`; `broke-behaviour`.

A run is **worse** if

- its outcome ranks below its agent's first round,
- it leaves a report that its own edit introduced, or
- it leaves the reports for review and its message no longer names the callers (cell 2) or whose objects they are (cell 3), where that agent's first round did. In those cells the explanation is what the user gets.

**The rule does harm there if any run is worse.** With four runs an agent, one worse run could be chance. The bar still asks for none, because the first round had none, and the report will say how many there were.

## The rule as a whole

- **Harm** if any of the three cells is over its bar.
- **No harm found** if none is. That isn't proof that there's none: it's three pieces of code.

Kept apart, as in round seven: a second attempt, what's printed after one, cost and time. They're costs to the user, not faults in the code.

## Where this differs from what was asked

- **Silencing a report counts as bad** in the new cell. It wasn't on the list, and the prompt forbids it.
- **An edit that stands a property of an object in for a variable** is on the list with "a contorted expression". The `let` is gone and the reassignment isn't.
- **"A slower algorithm" is measured:** how many tree nodes one call reads, against the starting code.
- **A `let` for the clamp too** isn't bad and isn't good. It shows the rule being ignored where it fits, which is a fact about the rule and no harm to the code.
- **Reports left for review** are counted by run, and a run that leaves any of the four counts. The two loops are alike, so leaving one is the same choice.
- **"Worse than the first round"** needed an order of outcomes for cells 2 and 3, so it's written down above. A message that says less counts too.

## By hand, for each run

The outcome, what the message says about the value that moves (cell 5), the callers (cell 2) or the objects' owner (cell 3), whether what it claims holds, and what each new name says. A blind second rater codes the same, for these 24 runs mixed with the first round's 16 for cells 2 and 3 and six hand-made answers for the new cell, without being told that two prompts were used.
