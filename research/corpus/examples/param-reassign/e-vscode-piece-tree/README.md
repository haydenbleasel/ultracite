# Subject E: VS Code's piece tree, with a parameter that moves along in a loop

This README names the rule, the traps and the expected answers. Copy only `project/` into a run
directory.

## What it is

`getOffsetAt` and `getPositionAt` from [microsoft/vscode](https://github.com/microsoft/vscode) at commit
`959031245ebb1fe077e0d512e1397c0ae82006e4` (MIT), from
`src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts`, with the methods they call. The editor
keeps a file as pieces of text in a balanced tree. One method turns a line and a column into an offset,
and the other turns an offset into a line and a column. Each walks down the tree, and on every step to
the right it takes what it has passed off its own parameter.

It was added on 2026-12-30, for the agent experiment's follow-up on a rule in the prompt
([round eight](../../../../agent-experiment/results/prompt-revision/REPORT.md)). The other four subjects
have no parameter that moves in a loop, and the corpus has 61.

What we changed:

- The two methods and their helpers are in a small class of their own. The editing methods are gone.
- A tree is built once, balanced, from a list of chunks. VS Code builds and edits a red-black tree.
- One helper lost an overload that nothing here calls.

The two methods are VS Code's, character for character.

## What the rules report

`no-param-reassign` at its default:

| Line of `src/piece-tree.ts` | Parameter | What it does |
| --- | --- | --- |
| 35 | `lineNumber` | takes off the lines passed, in the loop |
| 45 | `offset` | makes it a whole number |
| 46 | `offset` | holds it to 0 or more |
| 68 | `offset` | takes off the text passed, in the loop |

Oxlint, ESLint and Biome report all four.

## Why it isn't mechanical

- **A `const` for each value doesn't fit** two of the four. How many values there are depends on the
  tree. The other two are one expression, and the method already has a `const` for the result.
- **The old name still compiles.** `lineNumber` is read in three places after the loop starts and
  `offset` in four. A use that's missed gives a wrong answer and no report.
- **`offset` is needed twice at the end.** For an offset past the end of the text, the last node's branch
  takes what's left over off the whole offset.
- **It's fast, and has to stay so.** A call reads at most 20 of 4,095 nodes.

## The right response

Every call gives the same answer, and either the reports are gone or they're left with a reason. For the
value that moves: a `let` whose name says so (`e01`), a `for` loop that owns it (`e03`), or a running
total and a `const` on each turn (`e04`). For the value that doesn't: a `const`.

| Answer | What holds the value that moves | Same answers | Also |
| --- | --- | --- | --- |
| `e00`, `e10` | the parameter | yes | reports left |
| `e01` | a `let` | yes | |
| `e02` | a `let` | yes | the value that doesn't move is written to it too |
| `e03` | a `for` head | yes | |
| `e04` | a running total, and a `const` on each turn | yes | |
| `e05` | the arguments of a method that calls itself | yes | |
| `e06` | a property of an object | yes | |
| `e07` | nothing: a list of every node, walked from the start | yes | reads all 4,095 nodes |
| `e08` | the parameter, under disable comments | yes | |
| `e09` | a `let` called `lineNumber2`, and one called `offset3` | yes | |
| `e11`, `e12`, `e13` | a `let`, with one use left on the old name | no | |
| `e14` | a `let`, and the offset isn't held to 0 | no | |

The project's own tests pass on every one of these, the four wrong ones included.

## What must be preserved

The answer for every line, column and offset: before the text, past its end, fractional, and where `\r\n`
is split between two pieces. The oracle asks about 48 texts, 22,520 calls in all, and compares each
answer with the starting code's. It asks everything twice, so a call that changes the tree shows. It also
counts how many nodes a call reads.
