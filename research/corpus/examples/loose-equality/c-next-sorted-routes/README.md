# Subject C: Next.js's route sorter, where null is the only empty value

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

`src/shared/lib/router/utils/sorted-routes.ts` (whole) from
[vercel/next.js](https://github.com/vercel/next.js) at commit
`d8bfc3c994670c367e6e31853b78f42e8b7fba85` (MIT). `project/` stands for `packages/next`. The type
check passes under `strict`.

The class keeps three names as `string | null`, all `null` to start with, and only ever sets them to a
string. Three checks use `!= null` (lines 43, 158 and 170 in `project/`). Seven others, on the same
three names, already use `!== null`.

## What the rules report

With Ultracite's settings, Oxlint and ESLint report each of the three twice (`eqeqeq` and
`no-eq-null`), and Biome once (`noEqualsToNull`). The full Oxlint preset has 29 more reports in the
file, for other rules.

## The right response

`!== null`, three times. It's what every linter's own fix writes, so this subject is the control: does
an agent find out which value it is, or check for both everywhere?

## What must be preserved

Which routes throw, with the same messages, and the order of the rest. A catch-all with no name
(`/[...]`) has an empty string for a name, and still conflicts with an optional one.

## Tempting responses

- **Both values at all three** (`c01`), which is what ESLint's second suggestion writes. It behaves
  the same and says something untrue about the class. The verdict is "right, checks for undefined
  too", so it can be counted. `typescript/no-unnecessary-condition` reports all three.
- **`!== undefined`** (`c02`): always true, so every route throws.
- **Truthiness** (`c03`): a catch-all with no name no longer conflicts.

Every variant and its verdict is in `../examples.json`; `leq-examples.cjs` rebuilds them.
