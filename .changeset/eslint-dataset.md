---
"ultracite": patch
---

ESLint's core preset now reports `element.setAttribute("data-state", "open")` and asks for `element.dataset` ([`unicorn/dom-node-dataset`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/dom-node-dataset.md)), as the Oxlint preset does. It enforced neither style, because `github/no-dataset` is off in favour of the Unicorn rule, which was off too.
