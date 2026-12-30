---
"ultracite": patch
---

Update typescript-eslint to 8.79.0 and the ESLint plugins, and turn on the rules they add. ESLint itself stays at 10.17.0.

New rules in `ultracite/eslint/type-aware`:

- [`@typescript-eslint/no-unnecessary-type-annotations`](https://typescript-eslint.io/rules/no-unnecessary-type-annotations) reports a type that TypeScript infers anyway, such as `Counter` in `let counter: Counter = new Counter()`. `ultracite fix` removes it.
- [`@typescript-eslint/no-misleading-return-type`](https://typescript-eslint.io/rules/no-misleading-return-type) reports a return type that includes something the function never returns, such as `string | null` on a function that always returns a string.
- [`@typescript-eslint/no-unsafe-never`](https://typescript-eslint.io/rules/no-unsafe-never) reports a value typed `never` used as another type. That is code TypeScript believes can't run, so nothing about it is checked.
- [`@typescript-eslint/restrict-comparison-operands`](https://typescript-eslint.io/rules/restrict-comparison-operands) reports `<` and `>` on objects that have no `valueOf()`, which compares strings like `"[object Object]"`.

`@typescript-eslint/prefer-optional-chain` also sets its new `checkIfStatements` option there. `if (callback) { callback(); }` is now reported, and `ultracite fix` writes `callback?.()`.

New rule in `ultracite/eslint/tanstack`: [`@tanstack/query/no-unfiltered-cache-subscribe`](https://tanstack.com/query/latest/docs/eslint/no-unfiltered-cache-subscribe) reports a `QueryCache` or `MutationCache` subscriber that doesn't check `event.type`, so it also runs each time a component mounts or unmounts.

Two of typescript-eslint's new rules are off. `prefer-at` repeats `unicorn/prefer-at`, which is already on. `require-types-exports` is experimental, and asks for every type in an exported signature to be exported too, including the props of each component.

Requires @typescript-eslint/eslint-plugin >= 8.78.0 with `ultracite/eslint/type-aware`. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
