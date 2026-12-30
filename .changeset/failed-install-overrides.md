---
"ultracite": patch
---

When installing ESLint's packages with npm fails, `ultracite init` now takes the `overrides` it had added back out of `package.json`. It only restored the file when it had also removed another linter's packages.
