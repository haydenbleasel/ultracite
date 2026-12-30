---
"ultracite": patch
---

Re-running `ultracite init` on an `oxlint.config.ts` that scopes the Playwright preset keeps `scopePlaywright()` below the consts it reads. It was moved to the top, so a config with `scopePlaywright({ files: e2eFiles })` stopped loading with "Cannot access 'e2eFiles' before initialization".
