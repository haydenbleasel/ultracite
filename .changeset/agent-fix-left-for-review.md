---
"ultracite": patch
---

`fix --claude` and `fix --codex` read the agent's "Left for review" line correctly when it holds a range (`1-3`), has a number in its explanation, or follows an earlier line that starts the same way.
