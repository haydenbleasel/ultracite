---
"ultracite": patch
---

Fix both rules in the `ultracite/eslint/remix` preset. [`eslint-plugin-remix`](https://www.npmjs.com/package/eslint-plugin-remix) was last released in 2022, and each of its rules relied on an API that ESLint 10 or typescript-eslint 8 removed:

- `remix/node-server-imports` stopped the whole run with `context.getFilename is not a function` on any `.jsx` or `.tsx` file with an import like `import fs from "fs"`. It now reports the import.
- `remix/use-loader-data-types` reported every `useLoaderData()` call, including a correct `useLoaderData<typeof loader>()`. It now accepts those, and is off in `.jsx` files, where a type argument can't be written.
