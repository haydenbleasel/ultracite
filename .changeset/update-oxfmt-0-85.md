---
"ultracite": patch
---

Update oxfmt to 0.85.0. Expect small formatting changes where a comment sits inside an expression. The most common one: a method chain with a comment between its calls is no longer wrapped in parentheses.

- `.jsonld` files are now formatted, as JSON.
- Strings in `.toml` files use double quotes, unless they contain a quote or a backslash.
- When Tailwind CSS classes can't be sorted, `ultracite check` and `ultracite fix` now fail and say why. Before, the classes were left unsorted without a message. If you see `Failed to sort Tailwind CSS classes`, check the `stylesheet` or `config` path in `sortTailwindcss`, and that every plugin your Tailwind config loads is installed.

The preset's options are unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`. A Vite+ project uses the Oxfmt its Vite+ bundles, which is still 0.84.0 in Vite+ 1.12.
