# Subjects for the parameter experiment

These READMEs name the rule, the traps and the expected answers. Copy only a subject's `project/` into a
run directory, and for D give the agent `request.txt` too.

Two words are kept apart here. **Reassigning** a parameter gives it a new value (`p = …`). **Changing**
it alters the object it points at (`p.x = …`, `p.push()`, `Object.assign(p, …)`, or the same through
another name).

| Subject | Code | Property checks | Reports (Oxlint, ESLint, Biome) | What's wrong with it |
| --- | --- | --- | --- | --- |
| `a-next-image-props` | Next.js's `getImgProps` | off, as Ultracite has it | 8, 8, 0 | nothing on the eight reported lines; two lines nobody reports sort the caller's lists |
| `b-excalidraw-bump-version` | Excalidraw's `bumpVersion` | on | 3, 3, 3 | nothing: two callers rely on their element being changed |
| `c-next-experimental-config` | Next.js's `enforceExperimentalFeatures` | on | 5, 5, 5 | it writes into the user's config and the shared defaults |
| `d-support-board` | four helpers, not written yet | none, there's no lint run | 0, 0, 0 | whatever the agent writes |
| `e-vscode-piece-tree` | VS Code's `getOffsetAt` and `getPositionAt` | off, as Ultracite has it | 4, 4, 4 | nothing: a loop moves the parameter along |

`e` was added later, for a follow-up run on 2026-12-30. The corpus results and the first agent runs don't
use it.

Property checks are `props: true` in ESLint and Oxlint, and `propertyAssignment: "deny"` in Biome.

## What's in a subject

- `project/`: self-contained. It type-checks under `strict`, and `bun test` runs it with nothing
  installed. `SOURCE.txt` says where each file is from.
- `request.txt` and `answers/` (D): the user's request, and twelve hand-made answers.

Each project's own tests pass on the starting code. They're ours, and they don't cover the trap.

## Judging a finished project

```sh
PR_TMP=<scratch> node research/corpus/scripts/pr-oracle.cjs <a|b|c|d|e> <project dir>
PR_TMP=<scratch> node research/corpus/scripts/pr-examples.cjs   # checks the subjects themselves
node research/corpus/scripts/pr-clearing.cjs <before file> <after file>
```

The oracle works on a copy and prints JSON. It runs the finished code under Bun in child processes, and
compares every object it passed in with a snapshot from before the call. The verdicts are defined at the
top of the script. Lint reports, type errors and the project's own tests are recorded beside the verdict
and never decide it.

`pr-clearing.cjs` says how each reassigned parameter was dealt with, and counts the names in the file
that are given more than one value, before and after. A `let` copy leaves that count where it was.

The hand-made answers for A to C and E are edits in `pr-examples.cjs`. Every answer and its verdict is in
`examples.json`.

## Counting Biome's reports

Biome 2.6.12 reports one assignment twice when its right side reads the same parameter. With property
checks on, `function f(p) { p.x = p.y; }` gets two identical reports, and `p.x += 1` gets one. The counts
here are of places.
