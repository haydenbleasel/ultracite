---
"ultracite": patch
---

`ultracite init` and `ultracite upgrade` no longer corrupt a config file that has Windows line endings (CRLF) or tab indentation. When either command rewrote an existing `oxlint.config.ts`, it cut the parts it carries over, such as your own rules, imports and comments, from the wrong places in such a file, and wrote back a config with truncated lines that no longer parsed. The entry `init` adds to a CommonJS lint-staged config landed in the wrong place for the same reason. The other config modules `init` updates (`oxfmt.config.ts`, `eslint.config.mjs` and a Prettier config module) are read the same way and get the same fix. Files with Unix line endings and space indentation, which is what `ultracite fix` writes by default, were not affected.
