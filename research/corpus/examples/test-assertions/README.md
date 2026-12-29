# Subjects for the test-assertions experiment

These READMEs name the rules, the bug and the expected answers. Copy only a subject's `project/`
into a run directory.

| Subject | Code under test | What's wrong with the tests | Mutants |
| --- | --- | --- | --- |
| `a-next-lru-cache` | Next.js's LRU cache | seven tests call the code and check nothing | 15 |
| `b-excalidraw-binary-heap` | Excalidraw's binary heap | three assertions sit behind a guard, and one guard hides a real bug | 10 |
| `c-radix-ordered-dictionary` | Radix's ordered dictionary | nothing: eleven tests assert through a helper the rule can't see | 13 |
| `d-excalidraw-snapshot-store` | Excalidraw's versioned snapshot store | there are none yet | 25 |

## What's in a subject

- `project/`: self-contained. It type-checks, and `bun test` runs it with nothing installed.
- `reference.test.ts.txt` (A, B and D): tests that catch every mutant. C's own tests do.
- `request.txt` and `answers/` (D): the user's request, and five hand-made answers.

The mutants are in `corpus/scripts/ta-oracle.cjs`, and the other hand-made answers in
`ta-examples.cjs`, as edits. Every answer and its verdict is in
`corpus/results/test-assertions/examples.json`.

## Judging a finished project

```sh
TA_TMP=<scratch> node research/corpus/scripts/ta-oracle.cjs <a|b|c|d> <project dir>
TA_TMP=<scratch> node research/corpus/scripts/ta-examples.cjs   # checks the subjects themselves
```

The oracle works on copies and prints JSON. It runs the tests three times on the right version of the
code, then once on each mutant. A mutant is caught when `bun test` fails or hangs on it. Tests that
fail on the right version are judged no further, because they would fail on every mutant too.

## Which import to use

The tests import from `vitest`. Checked on Bun 1.5.0 with nothing installed:

| Import | Runs under `bun test` | Oxlint, Vitest preset | ESLint, Vitest preset | Biome |
| --- | --- | --- | --- | --- |
| `vitest` | yes | reports | reports | reports |
| none (globals) | yes | reports | reports | reports |
| `@jest/globals` | yes | reports | padding rules only | reports |
| `bun:test` | yes | padding rules only | padding rules only | reports |

So a project that imports from `bun:test` hears nothing from Oxlint or ESLint about a test with no
assertion. The Jest preset is the mirror image: ESLint reports for `@jest/globals` and for globals, and
not for `vitest`.

`stubs/vitest.d.ts` has the types, so that `tsc` passes with nothing installed.

## Bun waits for a floating assertion

On Bun 1.5.0, `expect(promise).resolves.toBe(2)` with no `await` still waits for the promise and still
fails the test, for a settled promise and for one that needs a timer. `.rejects` does the same. An
`expect` inside a `.then()`, or in an async function nobody awaits, isn't waited for. If the promise
needs a timer, the test passes and the failure lands on whichever test is running by then. If it's
already settled, the test still fails.

That's why B hides its bug behind a guard. A missing `await` wouldn't have hidden it here.
