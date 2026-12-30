---
"ultracite": patch
---

Remove ESLint's editor actions when a project moves off ESLint, so VS Code and Zed do not keep running it on save. They stay while any folder of the project still has an ESLint config.
