---
"ultracite": patch
---

Print all of a long report on Node.js when the output goes to a pipe. `ultracite fix --hook` lost everything past the first 64 KB of the problems it hands to your agent, because the CLI exited before the pipe had taken the rest.
