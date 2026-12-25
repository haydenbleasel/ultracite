---
"ultracite": patch
---

The Oxlint and ESLint core presets now turn on `preserve-caught-error`'s `requireCatchParameter` option, so a `catch` with no parameter that throws a new error is reported too. Before, `ultracite fix` deleted an unused `catch (error)` parameter, and the report that the original error was lost went away with it. To fix a new report, name the caught error and pass it on: `throw new Error("Invalid JSON", { cause: error })`. A `catch` with no parameter that doesn't throw is still allowed.

Bun projects keep the rule without the option, because the version in `bun lint` reports every `catch` with no parameter.
