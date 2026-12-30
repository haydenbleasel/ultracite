---
"ultracite": patch
---

Merge duplicated code in `init`: the linter, Husky, Lefthook and lint-staged installs run through one function, and ESLint and Oxlint share the warning for a Playwright config that can't be read.
