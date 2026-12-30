---
"ultracite": patch
---

ESLint's core preset runs two Unicorn rules again that it had been leaving out by mistake, along with the rules that are only for CSS. The Oxlint preset has both on.

- [`unicorn/filename-case`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/filename-case.md) reports a file name that isn't kebab-case, such as `useAuth.ts` or `my_file.ts`. It checks the names of files and not of folders, as it does on Oxlint.
- [`unicorn/no-abusive-eslint-disable`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-abusive-eslint-disable.md) reports an `eslint-disable` comment that doesn't name any rules.
