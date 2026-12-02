---
"ultracite": patch
---

`ultracite doctor` and `ultracite upgrade` no longer count an Oxlint JS plugin that a config only names in a comment. A commented-out `jsPlugins` entry, or a comment that mentions a package such as `@interfere/landmines/configs/recommended.json`, used to make `doctor` fail with "isn't installed, but the config loads it" and `upgrade` install the plugin. Both now read the names from the config's code, in `oxlint.config.ts` and in `.oxlintrc.jsonc`.
