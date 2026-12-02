---
"ultracite": minor
---

Add an opt-in `ultracite/oxlint/typed-javascript` preset, for projects whose JavaScript declares its types with JSDoc and `checkJs`.

With type-aware linting on, `ultracite/oxlint/core` turns off, for `.js`, `.jsx`, `.cjs` and `.mjs` files, the type-aware rules that untyped code can't pass, such as `typescript/no-unsafe-assignment` and `typescript/strict-boolean-expressions`. This preset turns them back on for those files, with core's settings. Extend it after `core`:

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

`ultracite init` doesn't add it.
