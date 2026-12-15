---
"ultracite": minor
---

Add [Vite+](https://viteplus.dev/guide) as a toolchain. `ultracite init --linter vite-plus` merges the selected Oxlint and Oxfmt presets into the `lint` and `fmt` blocks of an existing static `vite.config.ts` instead of writing `oxlint.config.ts` and `oxfmt.config.ts`, and `ultracite check`, `fix`, `doctor` and `upgrade` then work through `vp`. An `ignorePatterns` or `env` the config already has is kept, with Ultracite's added ahead of it, so installed packages stay ignored. Vite+ bundles Oxlint and Oxfmt, so init installs neither, and `--type-aware` runs the rules on the type-aware engine Vite+ bundles instead of `oxlint-tsgolint`.

The linter question of an interactive `init` now lists every toolchain. Vite+ is greyed out, with what is missing beside it, in a project that has no `vite-plus` or no `vite.config.ts`, and Bun is listed as coming soon.

Requires vite-plus >= 1.10.0, the first release that bundles an Oxlint this version supports.
