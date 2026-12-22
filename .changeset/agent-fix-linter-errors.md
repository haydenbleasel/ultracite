---
"ultracite": patch
---

`fix --claude` and `fix --codex` print the linter's own error when it can't run, for an unknown rule in the config or an unknown flag, instead of "Failed to parse JSON output" and a stack trace.
