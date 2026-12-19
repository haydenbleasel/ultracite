---
"ultracite": patch
---

`ultracite fix --claude` and `ultracite fix --codex` now stop when Ultracite detects SonarJS in the lint configuration or in a report, keeping SonarJS diagnostics out of agent prompts. This includes `ultracite/eslint/core` and the full `ultracite/oxlint/js-plugins` preset. Run `ultracite fix` without either flag to apply automatic fixes as usual.
