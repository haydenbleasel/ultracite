---
"ultracite": patch
---

`ultracite init --editors universal trae` now sets up Trae as `--editors trae` does. Naming `universal` skipped every other editor that shares `.vscode/settings.json`, so Trae missed the TypeScript settings it reads and its extension. CodeBuddy and Antigravity are fixed the same way.
