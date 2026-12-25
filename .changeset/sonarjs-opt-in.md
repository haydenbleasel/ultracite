---
"ultracite": patch
---

SonarJS is now opt-in on ESLint. The `ultracite/eslint/core` and `ultracite/eslint/type-aware` presets no longer load `eslint-plugin-sonarjs`, and `init` no longer installs it. Its [license](https://github.com/SonarSource/SonarJS/blob/master/LICENSE.txt) restricts using AI on what it reports, and a coding agent that runs your linter reads those reports.

- To keep its rules, install `eslint-plugin-sonarjs` and spread the new `ultracite/eslint/sonarjs` preset after core. If you use `ultracite/eslint/type-aware`, add `ultracite/eslint/sonarjs/type-aware` too. The rules and their settings are the same as before, except that the preset doesn't check inline scripts in HTML files.
- To go without, uninstall `eslint-plugin-sonarjs` and remove any `eslint-disable` comments that name a `sonarjs/` rule, since ESLint reports a rule it can't find as an error.
- If your ESLint config turns on or tunes a `sonarjs/` rule, ESLint stops with "could not find plugin" until you add the preset or remove the setting.

`npx ultracite upgrade` tells you whether your project needs any of this, and `npx ultracite upgrade --claude` or `--codex` makes the changes. `ultracite fix --claude` and `--codex` now run on projects that use the ESLint core preset, and still stop when your config loads SonarJS.

Oxlint, Bun, Vite+ and Biome projects aren't affected. Oxlint's `js-plugins` preset still includes SonarJS, and it was already opt-in.
