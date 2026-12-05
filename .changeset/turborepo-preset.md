---
"ultracite": minor
---

Add a `turborepo` framework preset ([#883](https://github.com/haydenbleasel/ultracite/issues/883)). It reports code that reads an environment variable `turbo.json` doesn't declare, which Turborepo leaves out of its caching, so a change to it can give a wrong cache hit. `ultracite init` offers it, and pre-selects it when the project has a `turbo.json` or `turbo.jsonc` and depends on a `turbo` above 2.0.0, the range `eslint-plugin-turbo` asks for (npm won't install the plugin next to an older `turbo`).

- `ultracite/biome/turborepo` turns on Biome's [`noUndeclaredEnvVars`](https://biomejs.dev/linter/rules/no-undeclared-env-vars/), the rule in Biome's Turborepo domain. Core still turns it off, so projects without the preset see no change.
- `ultracite/eslint/turborepo` turns on `turbo/no-undeclared-env-vars` from [`eslint-plugin-turbo`](https://turborepo.dev/docs/reference/eslint-plugin-turbo), which `init` installs. It checks JavaScript and TypeScript files only, so a variable read in a `.vue`, `.svelte` or `.astro` file isn't reported on ESLint. In a project without a `turbo.json`, it reports every variable, so add the preset only to a Turborepo project.
- `ultracite/oxlint/turborepo` adds no rules, because Oxlint has no Turborepo plugin. It keeps the framework selectable with every linter, as the Drizzle preset does.

The two rules don't report the same things, so expect more errors on ESLint. Biome allows `NODE_ENV`, `CI`, `VERCEL_*` and framework prefixes such as `NEXT_PUBLIC_` without a declaration. ESLint reports `NODE_ENV`, `CI` and `VERCEL_URL` until `turbo.json` declares them, and allows a framework's prefix only in a package that depends on that framework. The [monorepos guide](https://www.ultracite.ai/docs/monorepos#environment-variables-in-turbojson) lists the differences.

To allow a variable that `turbo.json` doesn't declare, set the rule's `allowedEnvVars` option on Biome, or its `allowList` option on ESLint, in your own config.
