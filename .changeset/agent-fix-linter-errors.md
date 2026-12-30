---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now stop with the linter's own message when it couldn't lint. Oxlint and Bun failures, such as a path that doesn't exist or a rule Bun doesn't have, used to end in "No issues remaining", and a config they couldn't load printed a stack trace. On Biome, a file it can't read or that is over its size limit is no longer handed to the agent as an issue to fix.
