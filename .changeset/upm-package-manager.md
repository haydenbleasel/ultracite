---
"ultracite": patch
---

Add support for the [upm](https://github.com/unjs/upm) package manager: `ultracite init --pm upm` is now accepted, and projects with a `upm.lock` lockfile are detected automatically. Git and agent hooks run `upm exec ultracite fix`. upm doesn't run the `prepare` script on install, so with Husky or Lefthook, run `upm run prepare` once after cloning.
