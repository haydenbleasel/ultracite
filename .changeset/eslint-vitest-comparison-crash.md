---
"ultracite": patch
---

The ESLint `vitest` preset no longer aborts the run on an assertion about a comparison, such as `expect(count > 2).toBe(true)`. Since `@vitest/eslint-plugin` 1.6.28, `vitest/prefer-comparison-matcher` asks the type checker what is being compared, which threw "You have used a rule which requires type information" in a config without the type-aware presets, so nothing was linted. The rule now runs in `ultracite/eslint/vitest/type-aware`, with the plugin's other rules that need types.
