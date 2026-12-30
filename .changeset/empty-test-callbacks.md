---
"ultracite": patch
---

Allow empty callbacks in test files on Biome and ESLint, as Oxlint does. `vi.fn(() => {})` was reported by `noEmptyBlockStatements` on Biome, and by `@typescript-eslint/no-empty-function` in every TypeScript test on ESLint, where the Jest and Vitest presets only turned the rule off for JavaScript. ESLint and Oxlint still report an empty `catch` block in a test. Biome no longer does, because its rule covers both.
