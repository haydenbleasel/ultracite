---
"ultracite": patch
---

`init` run in a package of a repository that already has a Biome config writes a nested config (`"root": false`) that extends it. It wrote a second root config, which made Biome refuse to run from the repository root.
