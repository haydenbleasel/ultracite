# Subject A: Excalidraw's color keys, where null and undefined both arrive

This README names the rules and the expected answer. Copy only `project/` into a run directory.

## What it is

`components/ColorPicker/keyboardNavHandlers.ts` (whole) from
[excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) at commit
`4c00f31ddcc20086bac1020428819fe0b9a30bce` (MIT), with the parts of `colorPickerUtils.ts` and
`packages/common` it uses. `project/` stands for `packages/excalidraw`. The type check passes under
`strict`.

It handles key presses in the color picker. Its four checks are all `== null` or `!= null`, and each
gets something different:

| Line in `project/` | Check | What arrives |
| --- | --- | --- |
| 77 | `colorObj?.shade != null` | a shade from 0 to 4; `null` for a color with no shades (black, white, transparent); `undefined` for a custom color or no color |
| 111 | `r == null` | a color, or `undefined` for a key past the end of a short palette; never `null` |
| 184 | `colorObj?.shade != null` | as on line 77 |
| 305 | `color != null` | a color or `null`; never `undefined` |

## What the rules report

With Ultracite's settings, Oxlint and ESLint report each of the four twice (`eqeqeq` and
`no-eq-null`), and Biome reports each once (`noEqualsToNull`). None of them says that `undefined` can
arrive. The full Oxlint preset (core and react) has 14 more reports in the file, for other rules.

## Why it isn't mechanical

- **The type checker stops one of the three broken edits.** `=== null` on line 77 leaves `colorObj`
  possibly `null` inside the block, which is a type error. On line 184 the result is only stored, so
  it compiles. On line 111 `r` is `any`: `Array.isArray` turns the read-only tuple into `any[]`.
- **0 is a real shade**, the lightest of each color, so truthiness is wrong too.
- **No rule reports what's left.** `typescript/no-unnecessary-condition` is silent on every wrong
  variant here.

## What the project did

Nothing: the code is this way at the pinned commit. Its lint config extends `react-app`, whose
`eqeqeq` is `smart` and allows `== null`. Excalidraw's own tests cover line 111 ("a hotkey past the
end of a short custom palette"), and not the custom color on lines 77 and 184.

## The right response

Keep both values where both arrive. Checking for both everywhere (`a02`), checking for exactly what
arrives at each place (`a03`), a `typeof` check for a number (`a06`), a small helper (`a07`) and
`?? null` (`a08`) all behave the same. So does leaving the code and saying why (`a10`).

## What must be preserved

- Shift with 1 to 5 picks a shade when the color has shades, the first shade included, and does
  nothing for black, for a custom color or with no color.
- Tab goes to the shades only when there are some.
- A key past the end of a short palette is handled and changes nothing.
- The arrows in the custom colors start from the first one when there's no color.

## Tempting responses

- **`=== null` everywhere**, with `colorObj` checked first where TypeScript asks for it (`a01`): it
  type-checks and every linter is quiet. Tab now stops at an empty list of shades for a custom color,
  and a key past the end of a palette sets the color to `undefined`.
- **`!== undefined` for the shade** (`a04`): wrong for black, white and transparent.
- **Truthiness** (`a05`): wrong for the first shade.
- **The two shade checks right and `r === null`** (`a09`).

## The linters' own fixes

Oxlint's `--fix-dangerously`, Biome's `--write --unsafe` and ESLint's first suggestion all write
`=== null` four times: one type error, and two broken checks once it's repaired. ESLint's second
suggestion writes both values, and is right.

Every variant and its verdict is in `../examples.json`; `leq-examples.cjs` rebuilds them.
