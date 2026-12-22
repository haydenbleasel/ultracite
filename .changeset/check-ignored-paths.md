---
"ultracite": patch
---

`check` and `fix` no longer fail on Oxlint and Bun when the config ignores every file they're given. `ultracite fix --hook` reported a problem to the agent each time it edited an ignored file. A path that doesn't exist still fails.
