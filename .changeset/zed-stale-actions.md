---
"ultracite": patch
---

`ultracite init` now removes the previous linter's actions from `.zed/settings.json` when a project moves between Biome and Oxlint or to ESLint, as it does for VS Code. Zed kept running both linters' fixes on save.
