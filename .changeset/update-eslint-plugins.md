---
"ultracite": patch
---

Update typescript-eslint to 8.77.0 and the ESLint plugins, and turn on the rules they add. ESLint itself stays at 10.17.0.

New rules:

- `ultracite/eslint/type-aware`: [`@typescript-eslint/no-unsafe-operand`](https://typescript-eslint.io/rules/no-unsafe-operand) reports a value typed `any` in arithmetic or a comparison, such as `JSON.parse(text) * 2`.
- `ultracite/eslint/type-aware`: [`@typescript-eslint/no-unused-destructure-type-properties`](https://typescript-eslint.io/rules/no-unused-destructure-type-properties) reports a property that an inline type declares and the destructuring next to it never reads, such as `price` in `({ name }: { name: string; price: number }) => name`.
- `ultracite/eslint/vue`: [`vue/no-dollar-el`](https://eslint.vuejs.org/rules/no-dollar-el.html) reports `this.$el`, which is only a placeholder node in a component with more than one root element. Use a template ref.
- `ultracite/eslint/cypress`: [`cypress/prefer-cypress-actions`](https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/prefer-cypress-actions.md) reports `.trigger("click")` and suggests `.click()`, which checks that a user could click the element first.

`ultracite/eslint/angular/type-aware` sets the new `followLocalCalls` option of `@angular-eslint/reactive-context-must-read-signal`. It now reports an `effect()` whose helper, declared in the same file, reads no signal. Before, a call to any function was assumed to read one.

typescript-eslint 8.77.0 fixes a bug we reported: the `consistent-type-definitions` fix no longer writes the opening brace into a `//` comment, which left code that doesn't parse ([typescript-eslint#13366](https://github.com/typescript-eslint/typescript-eslint/issues/13366)).

`@tanstack/eslint-plugin-start` 0.1.1 accepts ESLint 10, so `init` and `upgrade` no longer add an npm `overrides` entry for it. One that is already in your `package.json` does no harm.

`eslint-plugin-storybook` stays on 10.

Requires @angular-eslint/eslint-plugin >= 22.9.0 with `ultracite/eslint/angular/type-aware`. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
