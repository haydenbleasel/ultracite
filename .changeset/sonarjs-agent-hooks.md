---
"ultracite": patch
---

Agent hooks no longer hand SonarJS's reports to the agent. After an edit, `ultracite fix --hook` still formats the file, applies automatic fixes and passes on what the other rules report, but leaves out anything from `eslint-plugin-sonarjs`, which `ultracite/eslint/core` and the full `ultracite/oxlint/js-plugins` preset include. When SonarJS's reports are all that's left, the hook succeeds and says nothing. Run `ultracite check` yourself to see them. `ultracite fix --claude` and `ultracite fix --codex` still stop when SonarJS is configured.
