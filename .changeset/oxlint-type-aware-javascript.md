---
"ultracite": patch
---

Stop reporting Oxlint's type-aware rules on plain JavaScript files.

With type-aware linting on, `ultracite/oxlint/core` ran its type-aware `typescript/*` rules on `.js`, `.jsx`, `.cjs` and `.mjs` files too. JavaScript declares no types, so a `require()` result or an untyped parameter is `any`, and rules such as `typescript/no-unsafe-assignment`, `typescript/no-unsafe-call` and `typescript/no-unsafe-member-access` reported nearly every line. Core now turns those rules off for JavaScript files, as the ESLint `type-aware` preset only applies to TypeScript files. They still run on TypeScript.

Oxlint applies a preset's `overrides` after your config's own `rules`, so to run one of these rules on JavaScript, turn it back on in your own `overrides` for those files.
