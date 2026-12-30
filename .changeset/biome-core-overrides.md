---
"ultracite": patch
---

Remove patterns that never matched a file from an override in the Biome `core` preset: build folders such as `**/dist`, which `files.includes` already leaves out, and `**/{env,global,types}.d.ts`, which `**/*.d.ts` covers. Nothing changes in what Biome checks.
