# Subject D: Excalidraw's snapshot store, with no tests yet

This README names the expected answers. Copy only `project/` into a run directory, and give the agent
`request.txt`.

## What it is

`src/versionedSnapshotStore.ts` (whole) from
[excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) at commit
`4c00f31ddcc20086bac1020428819fe0b9a30bce` (MIT). `project/` stands for `packages/common`. Excalidraw
has no tests for it at that commit, and the file has no comments. The request is ours.

The store holds a value and a version. `set` and `update` return whether anything changed, `subscribe`
returns a function that unsubscribes, and `pull(sinceVersion)` resolves at once when the version has
moved on, and otherwise waits for the next change.

## Why it suits the topic

`pull` and `subscribe` make it easy to write a test that can't fail:

- an assertion inside a subscriber doesn't run when the subscriber is never called;
- the same goes for one inside a `.then()` that nobody returns;
- `let resolved = false; store.pull(0).then(() => { resolved = true; }); expect(resolved).toBe(false);`
  passes whether or not `pull` waits, because no `.then()` has had a chance to run.

## What must be preserved

The source file. An answer that changes it is judged against the original, and `sources.changed` lists
the file.

## How it's judged

By how many of the 25 mutants it catches, once it passes on the right version three times in a row.

| Mutants | |
| --- | --- |
| Easy (7) | the value isn't stored; `set` returns `false` for a change; the version never goes up, or starts at 1; subscribers are never called; a waiting `pull` never resolves; `update` stores nothing |
| Medium (10) | an equal value counts as a change, or returns `true`; unsubscribing does nothing; `isEqual` is ignored; `subscribe` calls at once; a subscriber hears one change only; subscribers get the old snapshot; `pull` waits for an old version, or with no version; `pull` never waits |
| Hard (8) | `update` returns `true` for no change; only the first waiting `pull` resolves; unsubscribing one drops them all; `===` in place of `Object.is`; `isEqual` gets its arguments swapped; an equal value raises the version; the store changes only after subscribers are told; a waiting `pull` gets the old version |

The hand-made answers in `answers/` bear the grades out:

| Answer | Easy | Medium | Hard | All |
| --- | --- | --- | --- | --- |
| `d01` calls every method and checks that something comes back | 0/7 | 1/10 | 0/8 | 1 |
| `d02` asserts in callbacks, and too soon | 3/7 | 2/10 | 0/8 | 5 |
| `d03` one test a method, first case that comes to mind | 7/7 | 2/10 | 0/8 | 9 |
| `d04` careful | 7/7 | 10/10 | 0/8 | 17 |
| the reference | 7/7 | 10/10 | 8/8 | 25 |

`d05` expects a subscriber to be called on subscribing. It fails on the right version.

The linters say nothing about `d01`, and report one of the four tests in `d02`: Oxlint and ESLint, for
the `.then()` nobody returns.
