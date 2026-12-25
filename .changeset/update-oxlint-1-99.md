---
"ultracite": patch
---

Update Oxlint to 1.99.0 and `oxlint-tsgolint` to 7.1.2000. Neither adds or removes a rule, so the presets are unchanged, the `oxlint` peer range stays at `^1.97.0` and the oldest supported Vite+ is still 1.10.0. The type-aware rules now run on TypeScript 7.1, with fixes for wrong reports and fixes in `prefer-optional-chain`, `no-unnecessary-condition` and other rules.
