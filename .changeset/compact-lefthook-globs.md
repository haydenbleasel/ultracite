---
"ultracite": patch
---

Generate a single brace glob for Lefthook pre-commit jobs. Running `ultracite init` again converts previously generated glob lists and respects the configured matcher.

`init` now reads YAML anchors, aliases and merge keys (`<<: *defaults`) in a Lefthook config the way Lefthook does. It finds an Ultracite job that comes from an anchor and no longer adds a second one, and it checks a glob that a merge key or an alias brings in.

`init` doesn't edit what an anchor shares with another hook or job, since the edit would change that one too. That covers the hook, its jobs list or commands, the Ultracite job, and its command or glob, both when updating the job and when adding it. It updates what it can and prints what to copy and the values to set. An anchor that nothing aliases shares nothing, so it no longer blocks an update.

A job whose outdated command is shared keeps its file types until the command is replaced, and only gets its matcher fixed. The old command fixes the whole project, so widening its glob would run that for more commits.

The job `init` prints for a config it can't edit (JSON, TOML, or YAML it can't parse) is now the whole job, with its `glob` and `stage_fixed`, and not just the command. `init` also says the config was left unchanged when it wrote nothing.
