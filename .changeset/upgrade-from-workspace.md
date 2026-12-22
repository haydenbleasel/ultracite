---
"ultracite": patch
---

`upgrade` run in a workspace package installs in the folder that has the linter config, rather than adding the toolchain to the package. `doctor` run there finds the Ultracite the root lists instead of warning that it's missing.
