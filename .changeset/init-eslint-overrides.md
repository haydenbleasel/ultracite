---
"ultracite": patch
---

`init` removes the `"$eslint"` entries from npm's `overrides` when a project moves from ESLint to another linter. Left behind, they could crash the next `npm install`.
