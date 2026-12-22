---
"ultracite": patch
---

`init --workspace-framework` with Biome reads the workspace's own `jsx` setting. A workspace that compiles JSX with the classic runtime (`"jsx": "react"`) lost its React imports to `ultracite fix`.
