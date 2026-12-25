---
"ultracite": patch
---

Update oxfmt to 0.84.0, which formats `.astro` and `.svelte` files with formatters of its own.

**Svelte:** `ultracite fix` now formats `.svelte` files, and `ultracite check` reports the ones that aren't formatted. Oxfmt skipped them before. Nothing needs installing, and Tailwind classes are sorted as they are in JSX.

**Astro:** `.astro` files are now formatted whether or not your config sets `astro`. If your project is on Astro 6 or earlier and `oxfmt.config.ts` has no `astro` option, add `astro: { compressHTML: "html" }`, or re-run `ultracite init`, before you run `ultracite fix`. Without it, Oxfmt puts inline tags on lines of their own as Astro 7 allows, and those versions of Astro show the line breaks as spaces on the page. `init` has written the option for Astro 6 and earlier since it started setting up Astro formatting.

`astro: false` no longer leaves `.astro` files alone. To skip either kind of file, add it to `ignorePatterns`:

```ts
ignorePatterns: [...ultracite.ignorePatterns, "**/*.astro", "**/*.svelte"],
```

`init` still sets `astro` and installs `@astrojs/compiler-rs` for Astro projects, which Oxfmt now needs only for `astro` code blocks in MDX files. A Vite+ project uses the Oxfmt its Vite+ bundles, so there this applies to Astro files from Vite+ 1.11 and to Svelte files from 1.12. The preset's options are unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`. See [Formatting Astro files](https://www.ultracite.ai/docs/configuration#formatting-astro-files-oxfmt).
