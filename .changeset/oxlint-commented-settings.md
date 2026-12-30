---
"ultracite": patch
---

`ultracite init`, `doctor` and `upgrade` no longer read a commented-out setting in an Oxlint config as one that's on. A commented `"sonarjs"` in `selectJsPlugins([...])` was selected again when init re-ran, and a commented `typeAware: true` installed `oxlint-tsgolint`.
