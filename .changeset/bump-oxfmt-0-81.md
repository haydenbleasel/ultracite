---
"ultracite": patch
---

Update oxfmt to 0.81.0. The release changes no options, so the preset is unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`.

A file named `README` with no extension is no longer formatted as Markdown, so `ultracite fix` leaves it as written. Angular templates and TOML files are now printed by oxfmt's own formatters, and CSS, GraphQL and YAML get fixes for comments that moved or were dropped. See the [0.81.0 release notes](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.81.0).
