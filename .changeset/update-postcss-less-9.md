---
"ultracite": patch
---

Update `postcss-less`, which `init` and `upgrade` install for Stylelint, to 9.0.0. A `//` comment inside a Less selector list no longer makes Stylelint report "Cannot parse selector" and `selector-no-invalid` for a selector that is fine. The preset's rules and options are unchanged, and the `stylelint` peer range stays at `^18.0.0`.
