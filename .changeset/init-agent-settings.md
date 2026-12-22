---
"ultracite": patch
---

`init` warns about a `.gemini/settings.json`, `.aider.conf.yml` or other agent settings file it can't parse and finishes the setup, instead of stopping partway. It also keeps the flags on an Aider lint command such as `npx ultracite fix --unsafe`.
