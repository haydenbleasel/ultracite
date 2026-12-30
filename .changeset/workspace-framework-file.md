---
"ultracite": patch
---

`ultracite init --workspace-framework` now rejects a path to a file, such as `apps/web/package.json=react`, before it changes anything. It wrote the root configs and then stopped with an `ENOTDIR` stack trace.
