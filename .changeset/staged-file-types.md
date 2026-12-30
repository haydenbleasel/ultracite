---
"ultracite": patch
---

The Lefthook, lint-staged and pre-commit hooks that `ultracite init` writes now also fix staged `.toml`, `.json5`, `.geojson`, `.webmanifest`, `.code-workspace`, `.pcss`, `.postcss`, `.htm`, `.hbs`, `.handlebars`, `.markdown` and `.graphqls` files. The formatters handle these types but the hooks skipped them, so a commit could pass its hook and then fail `ultracite check`. Re-run `ultracite init` with the same `--integrations` to widen a hook that an earlier version wrote.
