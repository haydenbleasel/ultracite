---
"ultracite": patch
---

Update Biome to 2.6.11. Biome 2.6.10 and 2.6.11 add 44 nursery rules between them, which the Biome presets leave off, and promote, rename or remove none.

`ultracite fix` now adds the `u` flag to a regex where the flag can't change what it matches, such as `/\d+/`. Until 2.6.11 the `useUnicodeRegex` fix added the flag to every regex it was valid in, so `/k/i` started matching the Kelvin sign and `.` a whole emoji ([biomejs/biome#13544](https://github.com/biomejs/biome/issues/13544)), and `ultracite/biome/core` marked the fix unsafe to keep `ultracite fix` from applying it. Biome now offers the fix only where the match stays the same, so the preset drops that override. A regex the flag would change, such as `/k/i`, `/^.$/` or `/a*/`, is still reported and left for you, with `--unsafe` too.

Biome 2.6.11 also fixes the other regex bug we reported: the `noMisleadingCharacterClass` fix no longer adds `u` to a regex that isn't valid with it. A plain `ultracite fix` turned `/[👍]{$/` into `/[👍]{$/u`, a syntax error ([biomejs/biome#13545](https://github.com/biomejs/biome/issues/13545)).

Biome 2.6.10 fixes four more:

- `noUnusedExpressions` no longer reports `shape satisfies never;`, the usual exhaustiveness check ([biomejs/biome#13108](https://github.com/biomejs/biome/issues/13108)).
- `useNamedCaptureGroup` no longer takes the escaped parentheses in `new RegExp("\\(x\\)")` for a capture group ([biomejs/biome#13546](https://github.com/biomejs/biome/issues/13546)).
- `ultracite fix --unsafe` no longer writes code that doesn't parse for two rules. `useUnifiedTypeSignatures` now merges two overloads into `((event: string) => void) | (() => void)`, with the parentheses a function type needs in a union ([biomejs/biome#13547](https://github.com/biomejs/biome/issues/13547)), and `useLiteralKeys` turns the key `['a"b']` into `"a\"b"` ([biomejs/biome#13548](https://github.com/biomejs/biome/issues/13548)).

The formatter changes one thing in TypeScript: a union in a type alias that fits on the line after the `=` now goes there, as Prettier writes it, and breaks into one member per line only when it doesn't fit. Expect `ultracite fix` to reformat those aliases once.

```diff
 type Browser =
-  | "chromium"
-  | "webkit"
-  | "firefox"
-  | "chromium-msedge"
-  | "chromium-chrome";
+  "chromium" | "webkit" | "firefox" | "chromium-msedge" | "chromium-chrome";
```

The Markdown formatter, which the core preset turns on, no longer joins a whitespace-only line in a code fence inside a list item to the line after it, which changed the code in the fence. It also stops turning a paragraph into a heading when its next line looks like a setext underline, and stops duplicating an HTML comment at the start of an HTML block.

Several rules the presets already turn on change after upgrading. `noUnnecessaryConditions` no longer reports `while (true)`. `noDuplicateObjectKeys` and `noDuplicateClassMembers` compare numeric names by the property they define, so `{ 0x1: "a", 1: "b" }` is reported and `{ "0x1": "a", 0x1: "b" }` no longer is. `useDomNodeTextContent` no longer reports a call to an `innerText()` method, such as Playwright's `locator.innerText()`. In Vue templates, `noStaticElementInteractions` no longer reports a handler on `<component>` or on an element with an `is="vue:…"` attribute. In Astro templates and Solid projects, the accessibility rules that read `tabIndex` now read the lowercase `tabindex` too, so `<div role="button" tabindex={0} onClick={…} />` is no longer reported by `useFocusableInteractive`. Three fixes that changed what the code does are no longer offered, and the rules still report: `useArrayLiterals` on `Array(...args)`, `useNumberNamespace` where a local binding shadows `Number`, and `noUselessUndefinedInitialization` on a `var`. The fixes for `useExponentiationOperator` and `useObjectSpread` add a `;` where the statement before them has none, so the result no longer runs into that statement. `useTailwindSortedClasses` sorts a class with an arbitrary value that calls a `--` function, such as `w-[--spacing(80)]`, where it belongs again, and no longer makes Biome scan the whole project.

`biome check`, `lint` and `format` are 14% to 18% faster in 2.6.10, by Biome's measurements, and `noImportCycles` is faster in 2.6.11 in a project that has cycles. See the [2.6.10](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.10) and [2.6.11](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.11) release notes.

Requires @biomejs/biome >= 2.6.11. On an older Biome, without the override, `ultracite fix` would add the `u` flag where it changes what a regex matches. `ultracite doctor` reports an older one and `ultracite upgrade` installs the new one.
