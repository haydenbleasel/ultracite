---
"ultracite": patch
---

When you keep an existing Biome config while running `ultracite init` for another linter, the agent hook and `AGENTS.md` are now written for Biome, which is what `ultracite check` and `ultracite fix` run in that project. The hook was missing `--skip=correctness/noUnusedImports`, so it deleted imports an agent had just added.
