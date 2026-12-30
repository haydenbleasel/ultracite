---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now print the first line of a long final message from the agent, as well as its end. Only the last 8 lines, or 800 characters, were shown before. Claude Code often opens with what matters most, such as "one test should now fail because it exposes a real bug", and that was cut.
