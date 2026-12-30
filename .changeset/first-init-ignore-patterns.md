---
"ultracite": patch
---

The first `ultracite init` in a project with an `oxlint.config.ts` or `oxfmt.config.ts` adds Ultracite's `ignorePatterns` and `env` to the ones already there, as it does for `.oxlintrc.json`, `.oxfmtrc.json` and Vite+ configs. It kept only the project's own, so without a `.gitignore`, `ultracite fix` rewrote files in `node_modules`. A config that already extends Ultracite is left as written: if yours lists its own patterns, check that it also has `...core.ignorePatterns` or `...ultracite.ignorePatterns`.
