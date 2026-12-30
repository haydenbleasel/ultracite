---
"ultracite": patch
---

Re-running `ultracite init` keeps the order of an `oxfmt.config.ts` that spreads other options before Ultracite's. In `{ ...company, ...ultracite }` it moved `...ultracite` to the top, so `company` won where the two disagree and files were formatted differently.
