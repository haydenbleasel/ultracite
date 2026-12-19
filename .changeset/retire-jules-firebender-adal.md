---
"ultracite": patch
---

Remove three agents from `ultracite init` that no longer ship as coding agents. Google is shutting Jules down on December 31, 2026 ([Jules turndown](https://jules.google/docs/changelog/2026-10-29)). Firebender's coding agent ended on October 31, 2026 ([shutdown notice](https://firebender.com/)). AdaL is now a video agent ([adalagent.ai](https://adalagent.ai)).

- `--agents jules`, `firebender` and `adal` now write `AGENTS.md` with a warning, as any agent ID init doesn't know does.
- The skill installer no longer installs into `.adal`.
- Init no longer removes the `.firebender/rules/ultracite.mdc` and `firebender.json` files that versions before 8.0.0 wrote. Delete them by hand if they're still in your project.
