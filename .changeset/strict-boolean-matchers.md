---
"ultracite": patch
---

The Vitest presets for Oxlint and ESLint now ask for `toBe(true)` and `toBe(false)` instead of `toBeTruthy()` and `toBeFalsy()`. They turn on `vitest/prefer-strict-boolean-matchers` and turn off `vitest/prefer-to-be-truthy` and `vitest/prefer-to-be-falsy`, which contradict it. Before, on ESLint, `ultracite fix` rewrote `toBe(true)` to `toBeTruthy()`, which could turn a failing test green: a promise is truthy, so `expect(isAllowed("guest")).toBeTruthy()` passes when `isAllowed` is async and the `await` is missing. Oxlint did the same with `--unsafe`.

You'll see new errors where a test uses `toBeTruthy()` or `toBeFalsy()`. On ESLint `ultracite fix` rewrites them, and on Oxlint `ultracite fix --unsafe` does. A test then fails if the value was never a boolean, such as a DOM element or a found item. Say what you expect there instead, with `toBeInTheDocument()`, `toBeDefined()` or a comparison with the value. Rewrite `not.toBeTruthy()` and `not.toBeFalsy()` by hand: the fix turns them into `not.toBe(true)` and `not.toBe(false)`, which let more values through.
