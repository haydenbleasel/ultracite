---
"ultracite": patch
---

`ultracite init` now keeps the format of the lint-staged config it adds its task to. A `.lintstagedrc.json` keeps its indentation and line endings, instead of being rewritten with two spaces and LF, and a JavaScript or TypeScript config with CRLF line endings keeps them.
