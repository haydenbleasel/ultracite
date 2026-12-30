---
"ultracite": patch
---

`ultracite doctor` now reads a Biome config the way Biome does. It passes a config that starts with a byte order mark, which it used to report as a syntax error, and fails a `biome.json` with comments or trailing commas, which Biome only takes in a `biome.jsonc`.
