---
"ultracite": patch
---

Update oxfmt to 0.82.0. Neither 0.81.0 nor 0.82.0 changes an option, so the preset is unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`.

A file named `README` with no extension is no longer formatted as Markdown, so `ultracite fix` leaves it as written. Angular templates and TOML files are now printed by oxfmt's own formatters, and CSS, GraphQL and YAML get fixes for comments that moved or were dropped. 0.82.0 formats more of an Angular template: the conditions of a `@defer` block, every pipe expression, and the tags of an `i18n` element. A `<script>` or `<style>` body that oxfmt can't format is now left as written, and so is a raw Less variable value. See the [0.81.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.81.0) and [0.82.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.82.0) release notes.
