---
"ultracite": patch
---

Update Oxlint to 1.100.0. It adds and removes no rules, so the presets are unchanged, the `oxlint` peer range stays at `^1.97.0` and the oldest supported Vite+ is still 1.10.0.

A few rules report more than before:

- `unicorn/prefer-includes` reports `list.some((item) => item === value)`, which is `list.includes(value)`. ESLint's version already did. TypeScript rejects `includes` with a plain string when the list is `as const`, so give the list a wider type first: `const names: readonly string[] = list`.
- `no-duplicate-imports` reports a side-effect import of a module the file also imports from, such as `import "zod"` next to `import { z } from "zod"`. ESLint's version already did.

`ultracite fix --unsafe` now removes the redundant `return` statements that `no-useless-return` reports. The `prefer-template` fix no longer deletes a comment between the strings it joins.
