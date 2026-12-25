---
"ultracite": patch
---

Update Biome to 2.6.12. The release adds 16 nursery rules, which the Biome presets leave off, removes one, `noArrayForEach`, and promotes none, so the presets are unchanged and the `@biomejs/biome` peer range stays at `^2.6.11`.

`ultracite fix` no longer turns an interface that holds only a call signature into a type alias, because the change breaks declaration merging. `useShorthandFunctionType` still reports it, and `ultracite fix --unsafe` still applies the fix. `noUselessEscapeInString` no longer reports `"<\/script>"`, where removing the backslash would end an inline script early.
