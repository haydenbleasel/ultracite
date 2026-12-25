---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now tell the agent when a comment is the right fix for an empty `catch`, and when it isn't. A comment clears the lint error, so agents added one even when the block hid real failures. The prompt now says a comment is only a fix when carrying on is right whichever step in the block fails. Otherwise the agent handles the failure it expects and lets the rest through, or leaves the issue for you and says what the block hides. In our [experiment](https://www.ultracite.ai/research/swallowed-errors), 16 of 16 runs only added a comment to such a block without this rule, and none did with it.

Expect more empty `catch` blocks to be left for review. As with any issue left for review, the command then exits with code 1.
