---
"ultracite": patch
---

`init` resolves a `tsconfig.json` that extends a package by its name alone (`"extends": "@acme/tsconfig"`), so it respects the `strictNullChecks` and `jsx` settings it inherits.
