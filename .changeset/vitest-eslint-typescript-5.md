---
"ultracite": patch
---

Fix `ultracite init --linter eslint --frameworks vitest` failing with `ERESOLVE` on npm projects that use TypeScript 5. `@vitest/eslint-plugin` 1.6.28 raised its TypeScript peer to 6 ([vitest-dev/eslint-plugin-vitest#985](https://github.com/vitest-dev/eslint-plugin-vitest/issues/985)), but its rules work on TypeScript 5, so `init` and `upgrade` now add an npm `overrides` entry that points it at your project's TypeScript.
