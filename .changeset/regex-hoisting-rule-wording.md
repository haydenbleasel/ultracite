---
"ultracite": patch
---

The agent rules that `ultracite init` writes (`AGENTS.md`, `CLAUDE.md` and the editor rules files), and the code standards in the bundled skill, now say when not to hoist a regex. The line was "Use top-level regex literals instead of creating them in loops", with no exception. A regex with the `g` or `y` flag keeps its position between calls, so moving one to the top level and sharing it changes what `test` and `exec` return, and no lint rule reports that. The line now leaves those regexes out, as Biome's `useTopLevelRegex` already does.
