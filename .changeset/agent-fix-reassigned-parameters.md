---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now tell the agent not to clear `no-param-reassign` by copying the parameter into a `let` that changes later, since that keeps the problem the rule reports. The agent is asked to give each new value its own `const` with a name that says what it holds, or to leave the issue for you if that would be harder to follow. In our [experiment](https://www.ultracite.ai/research/param-reassign), all eight runs made the `let` copy without this rule, and none did with it.

Expect larger edits for these reports.
