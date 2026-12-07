---
"ultracite": patch
---

Update the Stylelint packages `init` and `upgrade` install: `stylelint-order` to 9.0.0, `postcss-less` to 8.1.0 and `stylelint-config-standard` to 41.1.0. The preset's rules and options are unchanged, and the `stylelint` peer range stays at `^18.0.0`.

`stylelint-order` 9.0.0 changes where `ultracite fix` puts some declarations. The preset sorts the properties in its list first and every other property alphabetically, except that a shorthand goes ahead of its longhands. 9.0.0 knows many more of those pairs, so `gap` now sorts ahead of `column-gap` and `row-gap`, `place-items` ahead of `justify-items`, `place-self` ahead of `justify-self`, `white-space` ahead of `text-wrap-mode`, and `columns` ahead of `column-height`. Expect `order/properties-order` to report blocks that passed before.

That fixes a sort that changed what the CSS did. With 8.1.3, `ultracite fix` moved `column-gap: 2rem` in front of `gap: 1rem`, so the shorthand then overrode it. The other direction can change a result too: in a block that already had the longhand first, which `declaration-block-no-shorthand-property-overrides` reports, the fix now moves the shorthand up and the longhand starts to apply. Look at those blocks before you run `ultracite fix`.

`postcss-less` 8.1.0 fixes how comments in Less files are parsed. See the [stylelint-order](https://github.com/hudochenkov/stylelint-order/releases/tag/9.0.0) and [postcss-less](https://github.com/shellscape/postcss-less/releases/tag/v8.0.0) release notes.

Stylelint 18.1.0 and later run the rules in several passes when fixing, so a fix no longer leaves a new problem behind for the next run. `ultracite upgrade` installs the newest Stylelint 18.
