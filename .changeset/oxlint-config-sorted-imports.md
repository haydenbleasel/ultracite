---
"ultracite": patch
---

Write the preset imports of `oxlint.config.ts` in the order `ultracite fix` sorts them.

`init` and `upgrade` wrote the imports in the order the presets are extended in, with `core` first, while the Oxfmt preset sorts imports by source. A config with a preset that sorts before another it's extended after (`angular`, `astro` or `anti-slop` next to `core`, or `react` next to `next`) failed `ultracite check` until `ultracite fix` re-sorted it. `ultracite upgrade` did this to a config that was already sorted when it added `env`. The imports are now written sorted, in root and workspace configs, and the order of `extends` is unchanged.

A `selectJsPlugins([...])` selection longer than 80 columns is also written one name per line, the way Oxfmt formats it.
