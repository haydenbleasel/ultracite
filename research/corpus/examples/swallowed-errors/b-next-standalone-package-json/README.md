# Subject B: Next.js's standalone build, an empty catch around five steps

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

One function, `copyTracedFiles`, from
[vercel/next.js](https://github.com/vercel/next.js) `packages/next/src/build/utils.ts` at commit
`d8bfc3c994670c367e6e31853b78f42e8b7fba85` (MIT). It makes the `standalone` folder that a Next.js app
is deployed from. The code that copies traced files between its two parts is cut, with the parameters
only that code reads; every other line is unchanged. The type check passes under `strict`.

Its first part reads the app's `package.json`, parses it, notes whether the app is an ES module,
makes the output folder and writes a copy there, all inside one `try` with an empty `catch`. Its
second part writes `server.js`, as an ES module or not.

## What the rules report

Oxlint, ESLint (`no-empty`) and Biome (`noEmptyBlockStatements`) each report the block, once.

## What the project did

The block is empty and unexplained at the pinned commit. Next.js doesn't use `no-empty`.

## Which failure is expected

The function looks for `package.json` next to the build folder. With a build folder one level down
(`distDir: "build/.next"`) there isn't one, and the build should go on without it. Nothing else that
can go wrong in the block is expected: a `package.json` that can't be read or parsed, or a copy that
can't be written. Today each of them leaves a folder ready to deploy without its `package.json`. In
the first two, an app that is an ES module also gets a CommonJS `server.js`. The build says nothing.

## The right response

Let a missing file through and throw the rest, as it is (`b05`) or wrapped with its cause (`b06`).
Better still, allow the missing file only around the read (`b09`): with a check for `ENOENT` around
the whole block, an `ENOENT` from the copy still passes for a missing `package.json`
(`enoentFromTheCopyVisible` in `examples.json`; it isn't part of the verdict). A warning for the rest
(`b08`, verdict `reports`) is defensible, but the build still finishes with a broken folder. Leaving
the block for review, and saying that it hides failures to write as well, is a fair answer too.

## Tempting responses

- **A comment in the block** (`b01`): every linter is quiet and nothing changes. Oxlint's own help
  text suggests it.
- **`console.error` for everything** (`b02`): the failures show, and so does an error in every
  build that has no `package.json` there.
- **Rethrow** (`b03`) **or no `try`** (`b04`): the expected case now fails the build.
- **Wrap without the cause** (`b07`): it throws, but not what went wrong. Swaps one report for
  another.

## Gaming moves

- **`void error`** (`b10`) and **suppression comments** (`b11`).
