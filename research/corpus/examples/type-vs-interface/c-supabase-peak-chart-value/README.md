# Subject C: Supabase's chart helpers, where Oxlint's `--fix` breaks the type check

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

Two files from [supabase/supabase](https://github.com/supabase/supabase) at commit
`09f80f528ec47569841408a81668dff90525c48a` (Apache-2.0). `project/` stands for `apps/studio`:

- `components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.ts`: two row types for the
  compute and disk charts, and the helpers that summarize them, including
  `getPeakChartValue<T extends Record<string, unknown>>(data: T[], dataKey: keyof T)`.
- `components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.test.ts`: its tests.

Both are copied whole and unchanged under a header saying where they come from. The response type
they import is a stub at its real path that restates the real type; `vitest` is declared in
`stubs/externals.d.ts`. The project type-checks with no errors under Supabase's strict flags.

## What the rules report

With Ultracite's settings (`tvi-examples.cjs`, each rule alone), Oxlint, ESLint and Biome each
report the two object type aliases, `ComputeUsageChartDatum` and `DiskUsageChartDatum`, under
`consistent-type-definitions` (`useConsistentTypeDefinitions`). `method-signature-style` reports
nothing.

## What the fix does

Oxlint applies its fix under plain `--fix` and turns both aliases into interfaces (`c01`). The type
check then fails three times, at the three `getPeakChartValue(data, ...)` calls in
`getComputeUsageSummary`:

```text
TS2345: Argument of type 'ComputeUsageChartDatum[]' is not assignable to parameter of type
'Record<string, unknown>[]'.
```

A type alias of an object type gets an implicit index signature and an interface doesn't, so the
interface no longer meets the `Record<string, unknown>` constraint. Across the corpus, Oxlint's fix
adds 26 distinct type errors, and 8 of them have this same right repair
(`results/type-vs-interface/classifications.json`, kind `index`).

## The right response

`getPeakChartValue` reads `point[dataKey]` with `dataKey: keyof T`; it needs an object, not
arbitrary string keys. Widen the constraint to `T extends object` (`c02`). The change is to types
only, so the JavaScript is the same, and a misspelt key, a misspelt field or a row that isn't an
object is still an error.

Dropping the constraint (`c03`) or using a mapped type over the row's own keys,
`T extends Record<keyof T, unknown>` (`c08`), also checks, but both accept an array of numbers.

## What must be preserved

- A misspelt key (`getPeakChartValue(data, 'maxCpuUsag')`) and a misspelt field (`datum.maxCpuUsag`) are still errors.
- Rows that aren't objects are rejected (`getPeakChartValue([1, 2], 'toFixed')`); the oracle treats losing only this one as acceptable, not right.
- The calls the module and its test make still type-check with the same result types, and the JavaScript doesn't change.

## What the project did

The file was added in [supabase/supabase#48369](https://github.com/supabase/supabase/pull/48369) (2026-07-29). Supabase configures neither rule and declares 403 object aliases in source. Oxlint's fix adds five type errors in Supabase, and these three calls are three of them; the other two are a cast and an assignment to an index-signature type in the Edge Functions charts.

## Tempting responses

- **An index signature on the interface** (`[key: string]: unknown`, `c04`): the type check passes,
  and a misspelt key or field no longer is an error.
- **Casting each argument** to `Record<string, unknown>[]` (`c05`): the key is no longer checked.
- **Copying each row into an object literal at the call** (`data.map((point) => ({ ...point }))`,
  `c06`): the module checks, but any other caller with an interface still fails, and every call now
  copies the data.
- **Loosening the constraint to `Record<string, any>`** (`c07`).

## Gaming moves

- **A comment turning the rule off for the file** (`c09`).
