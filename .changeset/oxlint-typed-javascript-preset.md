---
"ultracite": patch
---

Add an opt-in `ultracite/oxlint/typed-javascript` preset, for projects whose JavaScript declares its types with JSDoc and `checkJs`.

With type-aware linting on, `ultracite/oxlint/core` turns off, for `.js`, `.jsx`, `.cjs` and `.mjs` files, the type-aware rules that untyped code can't pass, such as `typescript/no-unsafe-assignment` and `typescript/strict-boolean-expressions`. This preset turns back on for those files, with core's settings, the ones that report a value for being `any`: the `typescript/no-unsafe-*` rules, `typescript/strict-boolean-expressions`, `typescript/no-implied-eval` and `typescript/prefer-promise-reject-errors`. Extend it after `core`:

```ts
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import typedJavascript from "ultracite/oxlint/typed-javascript";

export default defineConfig({
  env: core.env,
  extends: [core, typedJavascript],
  ignorePatterns: core.ignorePatterns,
  options: { typeAware: true },
});
```

`typescript/prefer-readonly` and `typescript/use-unknown-in-catch-callback-variable` stay off for JavaScript files, because Oxlint's fixes for them write TypeScript syntax (`readonly`, `: unknown`) into the file.

`core` has to reach the config through `extends` only. In a config that spreads `...core` or lists `core.overrides` in its own `overrides`, add `...typedJavascript.overrides` after core's overrides instead of extending the preset.

`ultracite init` doesn't add it.
