---
"ultracite": patch
---

On a Node.js too old to load it, such as Node.js 20, the CLI now prints the versions it supports and exits with code 1, instead of crashing inside a dependency with `TypeError: TEXT_ENCODINGS.union is not a function`. The check runs before anything else loads, and only refuses a major below the lowest one in `engines.node`: a newer Node.js outside that range still runs as it did before, and so does Bun.
