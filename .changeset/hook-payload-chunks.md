---
"ultracite": patch
---

`ultracite fix --hook` reads a file path with non-ASCII characters in it correctly when the agent's message arrives in several pieces. A character split between two of them was garbled, and the edited file wasn't fixed.
