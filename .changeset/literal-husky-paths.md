---
"ultracite": patch
---

The standalone Husky pre-commit hook now treats filenames literally when re-staging fixes. A route such as `[id].ts` could previously stage unrelated changes to `i.ts` or `d.ts` in the same directory. Run `ultracite init --integrations husky` again to update an existing standalone hook. Hooks that use lint-staged or Bun's `--staged` mode are unaffected.
