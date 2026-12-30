---
"ultracite": patch
---

`ultracite init` now writes a Playwright `testMatch` such as `**/*.@(spec|test).?(c|m)[jt]s?(x)` with braces (`**/*.{spec,test}.{,c,m}[jt]s{,x}`) when it scopes the Playwright preset to your tests. Oxlint's globs don't support the first form, so the preset's rules ran on no files. For a pattern braces can't stand for, such as `!(*.unit).spec.ts`, init warns on Oxlint and leaves the preset on every test file.
