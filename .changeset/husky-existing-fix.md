---
"ultracite": patch
---

`ultracite init` leaves a Husky `pre-commit` hook alone when it already runs `ultracite fix` outside Ultracite's `# ultracite` markers. It used to add its own section below, so every commit ran the fix twice. Lefthook and pre-commit configs already worked this way.
