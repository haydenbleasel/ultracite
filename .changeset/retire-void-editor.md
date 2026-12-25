---
"ultracite": patch
---

Remove Void from the editors `ultracite init` sets up. The VS Code fork it supported had its last release in June 2025, and [Void](https://github.com/voideditor/void) is now a different app, for running coding agents, that reads neither `.vscode/settings.json` nor VS Code extensions.

- `--editors void` now sets up `vscode`, with a warning. That writes the `.vscode/settings.json` the legacy Void editor reads, without the older `typescript.tsdk` setting, and installs the extension in VS Code, so install it in Void yourself.
- The new Void reads `AGENTS.md`, which `init --agents universal` writes.
