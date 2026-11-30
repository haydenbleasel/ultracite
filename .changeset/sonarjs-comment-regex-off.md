---
"ultracite": patch
---

`sonarjs/comment-regex` is now off in the ESLint preset and the Oxlint JS plugins preset. The rule reports comments that match a `regularExpression` option and does nothing without one, so it was listed as on and never reported. Nothing changes in what gets reported. To use the rule, turn it on in your own config with a pattern.
