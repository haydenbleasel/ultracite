---
"ultracite": patch
---

Correct the documented way to exclude files on Biome. The docs said to start `files.includes` with `"**"`, but Biome adds your list to the end of Ultracite's, so a second `"**"` brings back the generated files and build output that the core preset excludes, and `ultracite fix` rewrites them. If your `biome.jsonc` has `"includes": ["**", "!components/ui/**"]`, remove the `"**"`.
