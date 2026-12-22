---
"ultracite": patch
---

`init` moves VS Code settings to the new linter when a project changes provider. Switching to ESLint left each language formatting with the Biome or Oxc extension. It also keeps the actions of an `editor.codeActionsOnSave` that is a list.
