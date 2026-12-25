---
"ultracite": patch
---

`ultracite init` keeps more of the files it edits as you wrote them:

- Agent hook files, such as `.claude/settings.json`, and `.gemini/settings.json` keep their tabs or indent width, and hook files keep their line endings.
- `.aider.conf.yml` keeps its list style, and long commands stay on one line.
- Lefthook, lint-staged and pre-commit YAML files with CRLF line endings keep them.
- A hooks file that holds something other than an object is left alone with a warning. It was overwritten before.

It also no longer adds a second pre-commit hook beside one of your own that runs `ultracite fix`, warns that it couldn't add Ultracite to a CommonJS `lint-staged.config.cts` that already runs it, or refuses an `AGENTS.md` that links into a folder whose name starts with two dots.
