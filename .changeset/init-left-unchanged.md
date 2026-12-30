---
"ultracite": patch
---

`ultracite init` no longer says it updated a file it left alone. After a warning that it couldn't edit your Biome, ESLint, Prettier, lint-staged or pre-commit config, your agent's hooks or `AGENTS.md`, it said the file was updated. It says "left unchanged" now, for a file that already had everything too.
