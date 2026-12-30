---
"ultracite": patch
---

Re-running `ultracite init` updates the agent hooks that 7.2.5 and earlier wrote, such as `npx ultracite fix` or `pnpm dlx ultracite fix`. Cursor and Copilot kept the old hook beside the new one, so every edit fixed the whole project as well as the edited file, and Claude Code stayed on the old command.
