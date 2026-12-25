---
"ultracite": patch
---

`ultracite init` no longer sets `astro: true` in the Oxfmt config, or installs `@astrojs/compiler-rs`, for a project on Astro 7. Oxfmt formats `.astro` files without either since 0.83.

Two kinds of project still get the option and the compiler. On Astro 6 or earlier, `init` sets `astro: { compressHTML: "html" }`, because Oxfmt follows Astro 7's whitespace rules by default. On Astro 7 with Vite+ 1.10, it sets `astro: true`, because the Oxfmt that Vite+ bundles skips `.astro` files otherwise.

A config that already has `astro: true` keeps it. On Astro 7 you can delete it, unless you want Oxfmt to format `astro` code blocks in MDX files, which is all it does now. `@astrojs/compiler-rs` can go from your `package.json` too, since Astro 7 depends on it.
