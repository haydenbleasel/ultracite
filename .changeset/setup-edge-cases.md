---
"ultracite": patch
---

Fixes for `ultracite init` and `ultracite upgrade`:

- `init` works in a folder that has no `package.json` yet. It crashed before the package manager could create one.
- `upgrade` works from a subfolder of a Vite+ project. It now moves to the folder that has the `vite.config.ts` first, as it does for the other linters.
- `upgrade` looks for commands it has to update in every config file lint-staged and Lefthook read, such as `lint-staged.config.ts` and `lefthook.json`.
- When you move to Biome, the list of what `init` will remove includes the packages it installed for an Oxlint JS plugin.
- `package.json` and `biome.jsonc` files that start with a byte order mark can be updated.
- Oxlint, Oxfmt, ESLint and Prettier configs with CRLF line endings keep them. They ended up with a mix of both.
- `init` finds a parent Biome config in a folder whose name starts with two dots.
