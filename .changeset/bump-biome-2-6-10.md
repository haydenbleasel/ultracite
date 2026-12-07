---
"ultracite": patch
---

Update Biome to 2.6.10. The release adds 36 nursery rules, which the Biome presets leave off, and promotes, renames or removes none, so the presets are unchanged and the `@biomejs/biome` peer range stays at `^2.6.7`.

Biome 2.6.10 fixes four bugs we reported:

- `noUnusedExpressions` no longer reports `shape satisfies never;`, the usual exhaustiveness check ([biomejs/biome#13108](https://github.com/biomejs/biome/issues/13108)).
- `useNamedCaptureGroup` no longer takes the escaped parentheses in `new RegExp("\\(x\\)")` for a capture group ([biomejs/biome#13546](https://github.com/biomejs/biome/issues/13546)).
- `ultracite fix --unsafe` no longer writes code that doesn't parse for two rules. `useUnifiedTypeSignatures` now merges two overloads into `((event: string) => void) | (() => void)`, with the parentheses a function type needs in a union ([biomejs/biome#13547](https://github.com/biomejs/biome/issues/13547)), and `useLiteralKeys` turns the key `['a"b']` into `"a\"b"` ([biomejs/biome#13548](https://github.com/biomejs/biome/issues/13548)).

The Markdown formatter, which the core preset turns on, no longer joins a whitespace-only line in a code fence inside a list item to the line after it, which changed the code in the fence. It also stops turning a paragraph into a heading when its next line looks like a setext underline, and stops duplicating an HTML comment at the start of an HTML block.

Several rules the presets already turn on change after upgrading. `noUnnecessaryConditions` no longer reports `while (true)`. In Astro templates and Solid projects, the accessibility rules that read `tabIndex` now read the lowercase `tabindex` too, so `<div role="button" tabindex={0} onClick={…} />` is no longer reported by `useFocusableInteractive`. Three fixes that changed what the code does are no longer offered, and the rules still report: `useArrayLiterals` on `Array(...args)`, `useNumberNamespace` where a local binding shadows `Number`, and `noUselessUndefinedInitialization` on a `var`. `useTailwindSortedClasses` sorts a class with an arbitrary value that calls a `--` function, such as `w-[--spacing(80)]`, where it belongs again, and no longer makes Biome scan the whole project.

`biome check`, `lint` and `format` are 14% to 18% faster, by Biome's measurements. See the [2.6.10 release notes](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.10).
