---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now tell the agent to read the code a test covers before changing what the test asserts, and to leave the issue for you if the test would then fail. A report such as `no-conditional-expect` can sit on a check that never runs because the code has a bug. Clearing the report makes the test fail, and Codex did that without opening the code or saying so, in four of four runs of our [experiment](https://www.ultracite.ai/research/test-assertions). With this rule, it left the check alone and named the bug in four of four, as Claude Code did with and without it.

Expect some of these reports to be left for review. As with any issue left for review, the command then exits with code 1.
