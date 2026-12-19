---
"ultracite": patch
---

Remove Cursor CLI from the agents `ultracite init` sets up. SpaceX renamed Cursor to Grok Build on November 30, 2026, and the Cursor CLI merged into Grok Build's `grok` command ([Cursor is now Grok Build](https://grok.com/news/cursor-is-now-grok-build)). `--agents cursor-cli` still works and now means `--agents grok`, with a note to switch to the new ID. Both write the rules to `AGENTS.md`, so the files init writes don't change. The Cursor editor (`--editors cursor`) and its hook (`--hooks cursor`) stay as they are.
