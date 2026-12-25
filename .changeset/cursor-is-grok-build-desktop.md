---
"ultracite": patch
---

Set up the Cursor editor under its new name, Grok Build Desktop ([Cursor is now Grok Build](https://grok.com/news/cursor-is-now-grok-build)). When `ultracite init` installs your linter's extension, it now tries the app's `grok-build` launcher before `cursor`. The IDs are still `--editors cursor` and `--hooks cursor`, and `init` writes the same files: the app still reads `.vscode/settings.json` and `.cursor/hooks.json`. `grok` is still the Grok Build terminal agent.
