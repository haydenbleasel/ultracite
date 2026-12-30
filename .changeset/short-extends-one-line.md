---
"ultracite": patch
---

`ultracite init` and `ultracite upgrade` keep a short `extends` in `oxlint.config.ts` on one line when it holds a config of your own, so `ultracite check` no longer reports the file they just wrote for its formatting.
