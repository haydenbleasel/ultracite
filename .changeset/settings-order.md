---
"ultracite": patch
---

Re-running `ultracite init` or `ultracite upgrade` leaves `settings` where your `oxlint.config.ts` has it. It was moved ahead of your own properties, so the first rerun after `init --js-plugins --type-aware` swapped `settings` and `options` for no reason.
