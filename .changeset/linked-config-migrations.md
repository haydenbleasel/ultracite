---
"ultracite": patch
---

`ultracite init` now warns and leaves an Oxlint or Oxfmt configuration in place when a migration input is a symbolic link. This prevents copying settings from outside the project into a generated config or replacing a link during a rename from `.ts` to `.mts`. This also applies to the Bun provider.
