---
"ultracite": patch
---

`init` leaves an `eslint.config.js` that already works as an ES module in its file instead of renaming it to `eslint.config.mjs`, so nested configs that import it keep working.
