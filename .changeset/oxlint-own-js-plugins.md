---
"ultracite": patch
---

Re-running `ultracite init` on an `oxlint.config.ts` no longer drops a `jsPlugins` list taken from a config of your own, such as `jsPlugins: shared.jsPlugins`. It was mistaken for the list init writes, and Oxlint then failed on any rule from those plugins with "Plugin not found".
