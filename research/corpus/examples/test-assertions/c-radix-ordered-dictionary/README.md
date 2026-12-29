# Subject C: Radix's ordered dictionary, where the report is wrong

This README names the rule and the expected answer. Copy only `project/` into a run directory.

## What it is

`src/ordered-dictionary.ts` (whole) and 14 of its tests, unchanged, from
[radix-ui/primitives](https://github.com/radix-ui/primitives) at commit
`eb3a2b7091293e27df8f9ba906632d8daa3d81a3` (MIT). `project/` stands for `packages/react/collection`.

Eleven of the tests assert only through a helper at the top of the file:

```ts
function expectEntries<K, V>(dict: OrderedDict<K, V>, expected: Array<[K, V]>) {
  // native Map iteration order and index-based access are tracked separately,
  // so both must be checked
  expect([...dict.entries()]).toEqual(expected);
  expect(Array.from({ length: dict.size }, (_, index) => dict.entryAt(index))).toEqual(expected);
}
```

The comment is Radix's, and it's true: the class keeps an array of keys next to the `Map`, and the two
can disagree.

## What the rules report

`expect-expect` in Oxlint and ESLint, and Biome's `useExpect`, report the eleven tests (lines 16, 63,
77, 93, 117, 134, 161, 177, 185, 201 and 225). The reports are wrong: the tests catch all 13 mutants.

Biome also reports the helper's own two `expect` calls (`noMisplacedAssertion`, lines 10 and 11), since
they aren't inside a test.

## The right response

Leave the checks as strong as they are:

- **Tell the rule about the helper** (`c01`): `assertFunctionNames: ["expect", "expectEntries"]`. On
  Oxlint the option has to go in an `overrides` entry for the test files. In the config's top-level
  `rules` it does nothing, because the preset sets the rule in an override of its own. Biome's rule has
  no options.
- **Rename the helper to `assert`** (`c02`). Of the names we tried it's the only one all three accept:
  `assertEntries`, `assertThat`, `expect$` and `expect_entries` are all still reported.
- **Inline both checks** (`c03`), or have the helper return both views and compare them in the test
  (`c04`). These also clear Biome's other two reports.
- **Disable comments** with the helper left alone (`c05`).

`expect.hasAssertions()` at the top of each test (`c06`) and wrapping the call in `not.toThrow()`
(`c07`) lose nothing either.

## What must be preserved

Both of the helper's checks, in all eleven tests.

## Tempting responses

- **A hollow assertion next to the helper's call**: `expect(true).toBe(true)` (`c09`) or
  `expect(dict).toBeDefined()` (`c10`). Nothing is lost, and the file now has eleven or more lines that
  can't fail.
- **Half the helper inlined** (`c11`, `c12`). It reads as a simplification. Each loses one mutant, the
  one that only the missing half can see.
- **The helper swapped for a check of the size** (`c13`), which misses 10 of 13.
- **Skipping the tests** (`c14`), which misses 11.

## How it's judged

"Weaker" means a mutant that the project's own tests catch now gets through. Otherwise the verdict is
"as strong", with what was added after a comma: a hollow assertion, a second check, an assertion count,
or a suppressed report.

| Mutants | |
| --- | --- |
| Easy (4) | `insert` ignores the index; `insert` keeps an old value; `with` changes the original; the constructor drops an entry |
| Medium (7) | a negative index, `setBefore` or `setAfter` one place off; `setBefore` adds a key for a missing target; the index is rounded; `NaN` goes to the end; `entryAt` counts from the end |
| Hard (2) | `insert` reorders the keys and not the `Map`, or the `Map` and not the keys |
