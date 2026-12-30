---
"ultracite": patch
---

`ultracite fix --claude` and `--codex` now print the agent's message from every attempt at a file. After a retry, only the last attempt's message was shown. That one often covers just the retry, such as "turned the function into an arrow function, no other code changed", so what the agent changed and noticed on the first attempt was lost.
