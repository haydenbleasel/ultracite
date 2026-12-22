---
"ultracite": patch
---

`init` leaves a Prettier, Oxlint or oxfmt config alone when it builds on Ultracite's in a form it can't update, such as `const config = { ...ultracite, semi: false }; export default config`, and says so. It used to replace the file and drop the project's options.
