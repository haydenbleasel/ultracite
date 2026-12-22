---
"ultracite": patch
---

`init` and `doctor` say when a project's TypeScript is too new for ESLint. typescript-eslint can't load on TypeScript 7, so every ESLint run crashed while `init` reported success and `doctor` found nothing wrong. Both now explain how to install [TypeScript 6's API beside TypeScript 7](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0), and so does the error for an npm install that fails over it, which used to suggest `legacy-peer-deps`.
