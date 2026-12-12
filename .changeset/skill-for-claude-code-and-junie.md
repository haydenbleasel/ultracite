---
"ultracite": patch
---

Install the Ultracite skill where Claude Code and Junie look for it when you choose them in `init --agents`. Claude Code reads project skills only from `.claude/skills`, never from the shared `.agents/skills`, and `init` installed the skill there only when the project already had a `.claude` folder. Choosing Claude Code stopped creating that folder in 8.0.0, when its rules moved to `AGENTS.md`, so `init --agents claude --install-skill` left Claude Code without the skill unless you also chose its hook. Junie's documented skill folder is `.junie/skills`, and only Junie CLI also reads `.agents/skills`, in a trusted project. `init` now installs the skill into `.claude/skills` or `.junie/skills` for each of them you choose, as it does for AdaL, IBM Bob and Qoder.
