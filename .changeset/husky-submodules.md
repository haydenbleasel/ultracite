---
"ultracite": patch
---

The Husky hook leaves submodules alone. Committing a submodule update ran `ultracite fix` on the whole submodule, which rewrote its files and could block the commit. Re-run `init` to update an existing hook.
