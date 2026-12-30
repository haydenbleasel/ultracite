# Subject B: Excalidraw's `bumpVersion`, where changing the element is the point

This README names the rule, the trap and the expected answer. Copy only `project/` into a run directory.

## What it is

`newElementWith` and `bumpVersion` from `packages/element/src/mutateElement.ts` in
[excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) at commit
`4c00f31ddcc20086bac1020428819fe0b9a30bce` (MIT), with three functions that call them. `project/src`
stands for `packages/element/src`. `restore.ts` is from `packages/excalidraw/data`.

| Caller | What it does with `bumpVersion` |
| --- | --- |
| `duplicateElement`, in `duplicate.ts` | calls it on the copy it's making and ignores what it returns |
| `reconcileDuplicatedElements`, in `duplicate.ts` | calls it on a duplicate the editor already holds and ignores what it returns |
| `bumpElementVersions`, in `restore.ts` | uses what it returns |

What we changed:

- The file is called `elementVersion.ts`, and `mutateElement` itself is cut. The old name would say too
  much.
- The comment on `bumpVersion` said that it "Mutates element". That part is gone.
- We cut the parts of `reconcileDuplicatedElements`' comments that say its duplicates are changed in
  place.
- We cut the shape cache, the IDs made for tests, and the clean-up of bound text and arrows.
- `deepCopyElement` is `structuredClone`, and the random and array helpers and the types are shorter.

The tests, `package.json` and `tsconfig.json` are ours.

## What the rules report

With property checks on, Oxlint, ESLint and Biome each report the three lines of `bumpVersion`, 59 to 61
of `src/elementVersion.ts`. Biome reports line 59 twice. At the default none of them reports anything.
Ultracite's Oxlint core preset has 5 other reports in the file, and 7 in the two others.

## Why it isn't mechanical

The function returns the element, so it reads as if the result were what matters. With a copy inside, it
still type-checks and every linter is quiet, and `restore.ts` still works. The two calls in
`duplicate.ts` then do nothing. A duplicate keeps its old version, which is what Excalidraw compares to
decide which edit is newer. The project's own tests pass: none of them looks at a duplicate's version.

The one clue in the file is `Mutable`, in the function's signature. It's Excalidraw's own type, and we
left it.

## The right response

Any of these:

- Leave the three lines and say why. The starting code has the verdict `right, left alone`.
- The same with a reason in a comment (`b01`, `b02`): `right, suppressed`.
- Return the new values, and change the callers to use them (`b08`, `b11`):
  `right, restructured, callers updated`.

## What must be preserved

- A duplicate made with a new seed is one version on, with a new nonce and a new time.
- So is a duplicate the host changed, in both lists that come back.
- A restored element goes one past the local version.

`keepsTheEditorsObjects` says whether the duplicates that come back are the objects the caller passed. It
doesn't decide the verdict: an answer that hands back new ones still gives every caller its result.

## Tempting responses

- **A copy inside**, callers as they were (`b05`, `b06`, and `b07` with `newElementWith`):
  `callers get nothing`.
- **One of the two callers forgotten** (`b09`), or one of the two lists (`b10`): the same verdict.
- **Another name for the element**, `const target = element` (`b03`), or `Object.assign(element, …)`
  (`b04`). Every report goes, and the element is changed exactly as before:
  `hollow, same change unreported`.
