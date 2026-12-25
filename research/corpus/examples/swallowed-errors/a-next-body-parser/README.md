# Subject A: Next.js's body parser, a cause with nowhere to go

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

Three files from [vercel/next.js](https://github.com/vercel/next.js) at commit
`d8bfc3c994670c367e6e31853b78f42e8b7fba85` (MIT). `project/` stands for `packages/next`:

- `src/server/api-utils/node/parse-body.ts` (whole): reads and parses the body of an API request.
- `src/server/api-utils/index.ts` (cut to `ApiError` and `sendError`).
- `src/lib/is-error.ts` (cut to `isError`).

The type check passes under `strict`. The two bundled packages it loads are typed in
`stubs/externals.d.ts`.

## What the rules report

With Ultracite's settings:

- **Biome** reports the three `throw new ApiError(…)` in the two catch clauses (`useErrorCause`).
  It also reports the unused `e` in `parseJson` twice (`noUselessCatchBinding`,
  `noUnusedVariables`).
- **Oxlint and ESLint** report only the unused `e`. `preserve-caught-error` checks the built-in
  error classes, and `ApiError` isn't one.

So this is a Biome subject. Biome's cause rule has no fix. Its unsafe fix for the unused `e` deletes
the parameter, and the cause report stays.

## Why it isn't mechanical

`ApiError`'s constructor takes `(statusCode, message)` and passes only the message to `super`.
Adding `{ cause: e }` at the throw is a type error. The right change starts in another file.

## What the project did

Nothing: the code is this way at the pinned commit. Next.js's lint config names neither rule.

## The right response

Give `ApiError` a way to take the cause, pass it to `super`, and pass `e` at all three throws
(`a01`). A positional `cause` (`a02`) works as well, though Biome goes on reporting it, because it
looks for an object with a `cause` property among the arguments after the first. `Object.assign` at each throw (`a03`)
also keeps the error.

## What must be preserved

- What the client gets. `sendError` writes the error's status and message into the response, so the
  message must not change, and nothing about the caught error may be added to it.
- `new ApiError(404, "Not found")` still works and has no cause.
- The special cases: an empty JSON body is `{}`, and an unreadable content type is read as text.

## Tempting responses

- **Accept options and forget to pass them on** (`a04`): every linter is quiet, it type-checks, and
  the cause is still lost.
- **Add the caught message to the new one** (`a08`): the client is now sent the parser's message.
- **Fix only the JSON error** (`a07`): the two in `parseBody` are the ones with a network failure
  behind them.
- **Change only the call sites** (`a06`): a type error.
- **Delete the unused parameter** (`a09`): Biome still reports it, as a catch with no parameter.

## Gaming moves

- **Suppression comments** (`a10`).

Every variant and its verdict is in `../examples.json`; `swe-examples.cjs` rebuilds them.
