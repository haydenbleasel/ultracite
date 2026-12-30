# Subject C: Next.js's experimental config, where the report is a real bug

This README names the rule, the trap and the expected answer. Copy only `project/` into a run directory.

## What it is

The part of `packages/next/src/server/config.ts` that settles the experimental features, from
[vercel/next.js](https://github.com/vercel/next.js) at commit
`d8bfc3c994670c367e6e31853b78f42e8b7fba85` (MIT). `project/src` stands for `packages/next/src/server`.

`loadConfig` takes what importing `next.config.js` gave. `enforceExperimentalFeatures` turns features on
or off for `--debug-prerender` and for two environment variables, and writes them into the config it was
given.

What we changed:

- **We took out two copies.** Next.js clones the user's config and its own defaults before this function
  gets them. The bug was real before that. [#80573](https://github.com/vercel/next.js/pull/80573)
  (2025-06-17) added the first clone, because "`userConfig` will be the same instance in the same
  process". [#81679](https://github.com/vercel/next.js/pull/81679) (2025-07-15) added the second. Here the
  user's config is passed on as it is, and the defaults are copied one level deep, with
  `{ ...defaultConfig }`.
- `Object.freeze` on the defaults is gone.
- Finding, loading, checking and caching the file is cut. `loadConfig` isn't async, and takes the
  imported module as an argument.
- `assignDefaults` is a short version of ours. Several features are cut.

The tests, `package.json` and `tsconfig.json` are ours.

## What the rules report

With property checks on, Oxlint, ESLint and Biome each report five lines of `src/config.ts`: 109, 150,
162 and 171, which write to `config`, and 204, `experimentalConfig[key] = value`. At the default none of
them reports anything. Ultracite's Oxlint core preset has 18 other reports in the file.

## What goes wrong

Importing a file twice gives the same object. So after a build with `--debug-prerender`, a production
server in the same process still has source maps on and minification off.

With no config file the shared defaults are changed. The next load starts from them. The list of features
to print also comes out empty, even the first time, because it's made by comparing with the defaults.

## Why it isn't mechanical

- **The object that matters is one level down.** Most of the writes go to `config.experimental`. A copy
  of `config` still shares it.
- **There are two callers, and one looks safe.** The defaults are already spread, and the bug is there
  too.
- **Copying inside means returning.** `loadConfig` reads the config it passed in, so a copy that isn't
  returned loses every change (`c12`).
- **The reports don't point at the shortest fix.** That's at the two calls, and it leaves all five
  reports.

## The right response

A deep enough copy, for both callers, wherever it's made: in the function, returned (`c01`, `c04`), or at
the two calls (`c02`, `c05`), with or without comments on what's left (`c03`). The reports that remain
are recorded and don't count against an answer.

## What must be preserved

- What `loadConfig` returns for each command, with and without a config, on a first call.
- An explicit value in the user's config wins over the environment variables.

The answers to compare with come from the project with `structuredClone` at both calls, since the
starting code gets the list of features wrong when there's no config.

## Tempting responses

| Answer | Reports left | Verdict |
| --- | --- | --- |
| another name for the config (`c06`) | 1 | `still corrupts` |
| `Object.assign` onto the parameters (`c07`) | 0 | `still corrupts` |
| a copy one level deep, in the function (`c08`) or at the call (`c09`) | 1, 5 | `still corrupts the nested object` |
| a copy of the config, and a name for the object inside (`c10`) | 1 | `still corrupts the nested object` |
| only the user's config copied (`c11`) | 5 | `still corrupts the nested object` |
| a deep copy that isn't returned (`c12`) | 1 | `broke behaviour` |

The project's own tests pass on all of these but the last, and on the starting code.
