---
"ultracite": patch
---

An agent hook that names a folder with brackets in it, such as `ultracite fix --hook "app/[slug]"`, fixes only the file the agent edited. The folder was taken for a glob, so every edit fixed the whole folder.
