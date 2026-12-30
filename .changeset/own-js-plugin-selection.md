---
"ultracite": patch
---

Running `ultracite init` or `ultracite upgrade` again keeps an Oxlint `selectJsPlugins()` call that isn't given a plain list of names, such as `selectJsPlugins(process.env.CI ? ["github", "react-doctor"] : ["github"])`. The call was removed, or cut down to the names init could read, which turned the other plugins off. A selection written straight into `extends`, or held in a const with another name, no longer gets a second copy, and `ultracite doctor` checks the plugins of all of these.
