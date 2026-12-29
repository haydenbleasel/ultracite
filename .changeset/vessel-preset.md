---
"ultracite": minor
---

Add a `vessel` framework preset for [Vessel](https://vesseljs.com) apps ([#910](https://github.com/haydenbleasel/ultracite/issues/910)). `ultracite init` offers it, and pre-selects it with `react` when the project or one of its workspaces depends on `vessel-react`. The preset adds no rules and installs nothing. It relaxes core in Vessel's pages:

- On Oxlint and ESLint, a page (`app/**/page.tsx`) can export function declarations, which is how Vessel documents `load`, `action` and `generateStaticParams`. `func-style` still reports functions a page doesn't export, and declarations in other files.
- On Biome, `useAwait` is off in page files, so `load` can be `async` with nothing to await.

Vessel's `.vessel` output folder is now in the shared ignore list, with or without the preset. Prettier doesn't read that list, so keep `.vessel` in your `.gitignore`.
