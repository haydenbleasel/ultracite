---
"ultracite": patch
---

`init` no longer corrupts a `.lintstagedrc` written as a YAML flow mapping (`{ "*.js": eslint --fix }`).
