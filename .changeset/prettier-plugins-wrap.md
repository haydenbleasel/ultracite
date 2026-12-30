---
"ultracite": patch
---

`ultracite init --linter eslint` now writes a `plugins` list too long for one line, such as the one for a project with Astro and Svelte, with a plugin per line in `prettier.config.mjs`. It was always on one line, so `ultracite check` reported the file init had just written.
