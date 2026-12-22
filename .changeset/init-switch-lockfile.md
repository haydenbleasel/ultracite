---
"ultracite": patch
---

`init` no longer leaves the lockfile out of date when a project changes linter. It took the previous linter's packages out of `package.json` after installing, so the next `bun install --frozen-lockfile` or `pnpm install --frozen-lockfile`, which CI runs, failed.
