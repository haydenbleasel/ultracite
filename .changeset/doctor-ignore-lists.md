---
"ultracite": patch
---

`ultracite doctor` and `ultracite upgrade` now warn when a config leaves out the files Ultracite excludes, so that `ultracite fix` changes them. That covers an `oxlint.config.ts` that sets its own `ignorePatterns` or none, an `oxfmt.config.ts` whose own list replaces the preset's, and a `biome.jsonc` with a pattern such as `"**"` or `"src/**"` in `files.includes`. On Oxlint and Bun, the files include packages in `node_modules` when no `.gitignore` lists it. Earlier versions of `init` and of our docs set some projects up this way.
