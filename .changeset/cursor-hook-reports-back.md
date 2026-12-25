---
"ultracite": patch
---

The hook `ultracite init --hooks cursor` writes now tells the agent what it couldn't fix. It runs on `postToolUse` instead of `afterFileEdit`, whose output never reaches the agent, and `ultracite fix --hook` adds the problems that are left to the conversation in Grok Build Desktop (formerly Cursor), up to 4,000 characters at a time. Re-run `ultracite init --hooks cursor` to replace the old hook; until then it keeps fixing files as before. Grok Build Desktop also runs the hooks in `.claude/settings.json`, so a hook from `--hooks claude` now reports back there too.
