---
"ultracite": patch
---

`ultracite upgrade` and `ultracite doctor` now follow a workspace's config to the root's when run from a workspace that has a config of its own, such as the ones `init --workspace-framework` writes. `upgrade` installed the new versions into the workspace, beside the ones the root config uses, and `doctor` left out the lint plugins the root config loads.
