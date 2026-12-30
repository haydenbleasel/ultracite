---
"ultracite": patch
---

`ultracite init` now recognises a git hook that runs `ultracite fix` with a version, such as `npx ultracite@latest fix`. It used to add its own command to the Husky, Lefthook or pre-commit config beside it, so every commit was fixed twice.
