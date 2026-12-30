---
"ultracite": patch
---

`ultracite check srcc` now fails on Oxlint and Bun when there is no `srcc`, as it does on Biome. A path that doesn't exist and has no file extension Oxlint lints was dropped, so the command checked nothing and passed. `ultracite fix` does the same.
