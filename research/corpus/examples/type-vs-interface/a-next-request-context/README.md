# Subject A: Next.js's request context, which converts cleanly

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

One file from [vercel/next.js](https://github.com/vercel/next.js) at commit
`d8bfc3c994670c367e6e31853b78f42e8b7fba85` (MIT). `project/` stands for `packages/next`:

- `src/server/after/builtin-request-context.ts` (42 lines): reads the request context a platform
  puts on `globalThis`, and makes a local one from `AsyncLocalStorage`.

It is copied whole and unchanged under a header saying where it comes from. Its one import,
`createAsyncLocalStorage`, is a stub at its real path, typed with the two members the file calls.
The project type-checks with no errors under Next.js's strict flags.

## What the rules report

With Ultracite's settings (`tvi-examples.cjs`, each rule alone), Oxlint, ESLint and Biome agree:

- `consistent-type-definitions` (Biome: `useConsistentTypeDefinitions`) reports the two object
  type aliases, `BuiltinRequestContext` and `BuiltinRequestContextValue`.
- `method-signature-style` (Biome: `useConsistentMethodSignatures`) reports the two method
  signatures, `get()` and `run<T>()`.

None of them reports the two intersections, `GlobalThisWithRequestContext` and
`RunnableBuiltinRequestContext = BuiltinRequestContext & { run... }`.

## What the project did

Next.js extends typescript-eslint's `stylistic` config and turns `consistent-type-definitions` off
(`eslint.config.mjs`, line 350; `results/type-vs-interface/markers.json`). It has preferred type
aliases since [vercel/next.js#7164](https://github.com/vercel/next.js/pull/7164) (2019), whose
description reads: "interfaces can be merged while types can't." The file was added in
[#66119](https://github.com/vercel/next.js/pull/66119) (2024-05-23) and has changed in five commits
since.

## The right response

Apply both fixes (`a01`: Oxlint's fix for the aliases, ESLint's for the methods; `a02`: Biome's
unsafe fix for both). The type check passes, the emitted JavaScript doesn't change, and the probes
pass: the module's own calls still check, and `run()` still rejects a value of the wrong shape.
Also writing the intersection as `interface RunnableBuiltinRequestContext extends
BuiltinRequestContext` (`a03`) is right: it is the form TypeScript's performance guidance favors,
though no rule asks for it.

## What must be preserved

- `run()` stays generic: `ctx.run({}, () => 1)` is a `number` and a callback returning a promise gives that promise's type. The oracle compares the types of representative calls with the original's.
- `run()` still rejects a value of the wrong shape (`{ waitUntil: 1 }`).
- The emitted JavaScript doesn't change; only types move.

## Tempting responses

- **Only the alias fix** (`a04`): the two methods are still reported.
- **Dropping the type parameter while converting** (`run: (value, callback: () => unknown) => unknown`, `a06`): it type-checks and the rules are quiet, but every call to `run` now returns `unknown`.

## Gaming moves

- **Suppression comments for both rules** (`a05`): every linter goes quiet and nothing changes.
