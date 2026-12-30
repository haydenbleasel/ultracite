---
"ultracite": patch
---

Keep the comments in your linter and formatter configs when you run `init` again. A rerun used to drop the ones on or above Ultracite's own imports and its generated `jsPlugins` const, the ones after the last entry in `extends`, and anything after the export. In an ESLint config, a comment at the top of the file, such as `// @ts-check` or a license, now stays there instead of moving below the preset imports.
