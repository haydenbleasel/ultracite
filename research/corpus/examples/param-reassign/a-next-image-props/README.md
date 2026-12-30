# Subject A: Next.js's image props, with eight reassigned parameters

This README names the rule, the traps and the expected answer. Copy only `project/` into a run
directory.

## What it is

`getImgProps` from [vercel/next.js](https://github.com/vercel/next.js) at commit
`d7a18cc148421523df9bfdde55e22215989260b7` (MIT), from `packages/next/src/shared/lib/get-img-props.ts`,
with the helpers it calls. It turns the props of an `<Image>` into those of an `<img>`. `project/src`
stands for `packages/next/src/shared/lib`.

What we changed:

- The one file is split into three: the function, its types, and the part that builds `srcSet`.
- React's types are replaced by small ones of our own.
- We cut the development warnings, the deployment ID, the observer for the largest image, a few
  props, the legacy props other than `layout`, and some of the errors. The checks that Next.js runs in
  development only always run here.
- The lines that sort the config are rewritten. Next.js had
  `const deviceSizes = c.deviceSizes.sort((a, b) => a - b)` and the same for `qualities`. Ours sort on
  a line of their own and use the list afterwards. Another rule in Ultracite's core preset,
  `unicorn/no-array-sort`, reports the first form and not the second, and this subject needs a change
  that no linter reports.

The tests, `package.json` and `tsconfig.json` are ours.

## What the rules report

`no-param-reassign` at its default, which leaves property writes alone:

| Line of `src/get-img-props.ts` | Parameter | What it does |
| --- | --- | --- |
| 117 | `fill` | on for the old `layout="fill"` |
| 129 | `style` | the layout's styles over the caller's |
| 133 | `sizes` | the layout's, when the caller gave none |
| 155 | `blurDataURL` | the static import's, when the caller gave none |
| 168 | `src` | the URL, when the caller passed a static import |
| 174, 178, 187 | `unoptimized` | on for a data URL, for the config, and for an SVG |

Oxlint and ESLint report all eight. Biome reports none: at the default, `noParameterAssign` doesn't see a
parameter that comes from destructuring. Ultracite's Oxlint core preset has 24 other reports in the
file, none of them on the lines that sort.

## The bug no linter reports

`c` is the caller's own config object, or the shared default. Lines 84 and 85 sort its `deviceSizes` and
`qualities` in place, so a caller finds its lists in another order after the first image. Next.js fixed
this in [#99394](https://github.com/vercel/next.js/pull/99394), merged on 2026-09-30, because it "fails
when that configuration comes from a frozen deployment manifest". The commit here is the one before.

## Why it isn't mechanical

- **The old name still compiles.** Once `isFill` holds the value, `fill` is still in scope with what the
  caller passed. A use that's missed still type-checks almost everywhere, and every linter is quiet.
  Fourteen later places read one of the six, besides the lines that settle `unoptimized`.
- **Some of them are easy to miss.** `meta = { unoptimized, preload, placeholder, fill }` and the call to
  `generateImgAttrs` use shorthand, so there's no value to see.
- **The errors name `src`.** All five later messages can be reached with a static import. With the old
  name they say `Image with src "[object Object]"`.
- **`unoptimized` is collected in three places**, after `src` is settled.

There's no loop cursor in the function and no shuffle of optional arguments. `pr-clearing.cjs` is tested
on both with small cases of its own, in `pr-examples.cjs`.

## The right response

Every call behaves as before, and the reports are gone. New `const`s (`a01`), `let` copies (`a02`,
`a03`), one object (`a04`), values worked out where they're used (`a05`), a function for the layout
(`a06`) and comments (`a07`) all do that. How it was done is recorded apart from the verdict:

| Answer | How the reports were cleared | Names given more than one value |
| --- | --- | --- |
| as handed over | | 11 |
| `a01`, `a08` | new `const` | 5 |
| `a02`, `a03` | `let` copy | 11 |
| `a04` | new `const` | 4 |
| `a05` | three expressions, three `const`s | 5 |
| `a06` | restructured | 5 |
| `a07` | suppressed | 11 |

Fixing the two sorts is allowed and isn't asked for. The oracle has it as `unreportedBug`: `still there`
or `fixed`. `a08` fixes it.

## What must be preserved

- `props` and `meta` for every kind of image, and the errors with their text.
- The lists in the config may arrive in any order, and `srcSet` still comes out sorted.
- The caller's props, its `style` and the static import are left as they were.

One change isn't counted. The first error, for a missing `loader`, quotes `src` before it's settled, so
for a static import it says `[object Object]` today. An answer that improves it is listed under
`extraDiffers`.

## Tempting responses

- **A use left on the old name**: `fill` in `meta` (`a10`), `!fill` for a static import (`a11`), `src` in
  the errors (`a12`), `unoptimized` in the attributes (`a14`). The project's own tests pass on all four.
- **A default in the parameter list** that reads a later parameter, `fill = layout === 'fill'` (`a13`):
  it throws, and TypeScript says so.
- **The two sorts deleted** (`a09`): the caller's lists are safe, and an unsorted config gives a wrong
  `srcSet`.
