---
"ultracite": minor
---

Rewrite the block `init` writes into `AGENTS.md`. It used to list Ultracite's code standards in 131 lines, which restated rules the linter already enforces and reports by name, and gave every project the same React and Next.js guidance whatever its frameworks. It's now about 35 lines on how to use Ultracite: the `fix`, `check` and `doctor` commands, when to run them after an edit, and how to fix what they report without silencing it. That last part keeps the cases where we measured agents making an edit that quiets the linter and leaves the problem, such as a `role` on a clickable `<div>` or a hook dependency that changes when an effect runs.

The block now sits between `<!-- BEGIN:ultracite-agent-rules -->` and `<!-- END:ultracite-agent-rules -->`, and `init` replaces what's between them. Run `init --agents` with your agents again to replace the old `# Ultracite Code Standards` block in place, in `AGENTS.md` and in `replit.md`. Your own content around it is kept. The code standards are still in the Ultracite skill's reference, which an agent loads on demand.
