---
"ultracite": patch
---

Stop reporting untyped values in plain JavaScript files when Oxlint's type-aware linting is on.

With `options: { typeAware: true }`, `ultracite/oxlint/core` ran every type-aware `typescript/*` rule on `.js`, `.jsx`, `.cjs` and `.mjs` files. In JavaScript with no type annotations, a `require()` result or an untyped parameter is `any`, so `typescript/no-unsafe-assignment`, `typescript/no-unsafe-call`, `typescript/no-unsafe-member-access` and the other `no-unsafe-*` rules reported nearly every line.

Core now turns off, for JavaScript files, the type-aware rules that untyped code can't pass:

- `typescript/no-unsafe-argument`, `typescript/no-unsafe-assignment`, `typescript/no-unsafe-call`, `typescript/no-unsafe-member-access` and `typescript/no-unsafe-return`, which report every `any` value.
- `typescript/strict-boolean-expressions`, `typescript/no-implied-eval` and `typescript/prefer-promise-reject-errors`, which report an `any` value because it isn't known to be a boolean, a function or an `Error`. The base `no-implied-eval` and `prefer-promise-reject-errors` rules still run on JavaScript.
- `typescript/prefer-readonly`, `typescript/prefer-readonly-parameter-types` and `typescript/use-unknown-in-catch-callback-variable`, whose only fix is a type annotation.

The other type-aware rules, such as `typescript/no-floating-promises` and `typescript/no-misused-promises`, work from the types TypeScript infers and still run on JavaScript. TypeScript files are unchanged.

Remove any `oxlint-disable` or `eslint-disable` comment for these rules from your JavaScript files. It no longer suppresses anything, so Oxlint reports it as unused in editors and with `--report-unused-disable-directives`.

Oxlint applies a preset's `overrides` after your config's own `rules`, so a setting for one of these rules in `rules` no longer reaches JavaScript files. To run one there, set the rule in your own `overrides` for those files, or extend the new `ultracite/oxlint/typed-javascript` preset, which turns the first two groups back on.
