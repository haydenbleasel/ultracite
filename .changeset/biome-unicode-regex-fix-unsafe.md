---
"ultracite": patch
---

On Biome, `ultracite fix` no longer adds the `u` flag to regexes. `useUnicodeRegex` is still on and still reports, but its fix is now marked unsafe in the Biome preset, so only `ultracite fix --unsafe` applies it.

The `u` flag changes what a regex matches. With it, `/k/i` also matches the Kelvin sign (U+212A), `/^\w+$/i` also matches the long s (U+017F), and `.` or a negated class takes a whole emoji instead of half of one. The fix added the flag to every regex that still parsed with it and left nothing to review. Oxlint has no fix for the same rule and ESLint only offers a suggestion, so the three presets now agree.

In a Biome project, a regex without the flag now stays reported as an error until someone adds it, where `fix` used to add it silently. Before adding it, check a regex that uses `i`, `.`, `\w`, `\b` or a negated class, and suppress the rule where the regex has to stay as it is.
