---
"ultracite": patch
---

Add an opt-in `ultracite/oxlint/drizzle/js-plugins` preset, which runs [`eslint-plugin-drizzle`](https://orm.drizzle.team/docs/eslint-plugin) through Oxlint's JS plugin support (#907). Oxlint has no Drizzle rules of its own, so `ultracite/oxlint/drizzle` adds none. The new preset turns on the two rules the ESLint preset has, with the same options: `drizzle/enforce-delete-with-where` and `drizzle/enforce-update-with-where` report a `db.delete()` or `db.update()` with no `.where()`, which changes every row in the table.

Pick `eslint-plugin-drizzle` in the JS plugins prompt, or pass it to `--js-plugins`:

```sh
npx ultracite init --linter oxlint --frameworks drizzle --js-plugins eslint-plugin-drizzle
```

The plugin requires `@typescript-eslint/utils` without listing it as a dependency ([drizzle-team/drizzle-orm#1910](https://github.com/drizzle-team/drizzle-orm/pull/1910)), and Oxlint can't load the plugin without it, so `init` and `upgrade` install both and `doctor` reports it when it's missing. On npm they also add an `overrides` entry that lets `@typescript-eslint/utils` install next to TypeScript 7. Bun and Vite+ run the preset too.
