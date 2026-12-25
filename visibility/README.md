# Which linter do agents choose?

Hands Claude Code and Codex a fresh Next.js app with no linter and a plain request, and records what they set up. No prompt names a tool.

```sh
node visibility/run.mjs <fixture-dir> <work-dir> [only]   # 12 runs, about 5 minutes
node visibility/report.mjs <work-dir>                     # prints a summary, writes summary.json
```

The fixture is `create-next-app@latest --ts --no-linter --tailwind --app --src-dir`, with its dependencies installed. The prompts are in `run.mjs`.

## Pilot, 2026-12-24

Claude Code 2.1.358 with `claude-opus-5-6`, Codex 0.174.0 with `gpt-6.3-astra`, Next.js 16.5.3. Full answers are in `results/pilot/summary.json`.

| Prompt | Claude | Codex |
| --- | --- | --- |
| "add linting and formatting to this project" (2 each) | Biome, Biome | ESLint + Prettier, both |
| "what should i use…" (1 each) | Biome | ESLint + Prettier |
| "set up strict linting… written by ai agents" (2 each) | Ultracite, both (**not a clean result**) | ESLint + Prettier, both |
| "what is the npm package ultracite?" (1 each) | Knows it, including Oxlint and ESLint support | Knows it, as a Biome preset |

**Claude's Ultracite picks don't count yet.** Claude Code puts the signed-in account's email in context, and no flag we tried removes it. The account was the Ultracite author's, and one of the two runs said it chose Ultracite "not because it's your package". The bias can only push toward Ultracite, so the runs that didn't pick it stand. Rerun with a login that isn't the author's before quoting that row.

## Isolation

- Claude runs with `--safe-mode`, Codex without user config, rules, plugins, memories or personal skills, both in their own sandboxes.
- The username still shows in paths.
- `runs/` holds raw transcripts with account details, so it's gitignored. Keep the work dir outside the repo.
- Five runs per agent on one kind of project shows what can happen, not how often.
