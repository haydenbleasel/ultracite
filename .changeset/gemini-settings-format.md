---
"ultracite": patch
---

`ultracite init --agents gemini` now writes the `fileName` list in `.gemini/settings.json` on one line when it fits, the way Oxfmt, Biome and Prettier print it. `ultracite check` used to report the file init had just written.
