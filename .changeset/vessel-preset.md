---
"ultracite": minor
---

Add a `vessel` framework preset for [Vessel](https://vesseljs.com) apps ([#910](https://github.com/haydenbleasel/ultracite/issues/910)). `ultracite init` offers it, and pre-selects it with `react` when the project or one of its workspaces depends on `vessel-react`. The preset adds no rules and installs nothing. It turns off two of core's where they report the code Vessel's docs have you write:

- `func-style`, on Oxlint and ESLint, in pages and `route.ts` handlers, so `load`, `action`, `generateStaticParams` and `GET` can be declared with `function`. Biome's core preset has no such rule.
- `require-await` on Oxlint and ESLint, and `useAwait` on Biome, in pages, so `load` can be `async` with nothing to await.

Both still apply to the rest of the app.

Vessel's `.vessel` output folder is now in the shared ignore list, with or without the preset. Prettier doesn't read that list, so keep `.vessel` in your `.gitignore`.
