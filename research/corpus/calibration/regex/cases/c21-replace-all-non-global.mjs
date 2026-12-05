// c21: replaceAll with a regex requires `g` (TypeError otherwise); a `g` regex with a plain pattern
// is what prefer-string-replace-all turns into a string.
export const dashes = (s) => s.replace(/-/g, "_");
export const firstDash = (s) => s.replace(/-/, "_");
export const probe = () => ({ dashes: dashes("a-b-c"), firstDash: firstDash("a-b-c") });
