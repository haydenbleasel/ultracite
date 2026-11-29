// c05: under `iu`, `\w`, `k` and `s` also match the Kelvin sign (U+212A) and the long s (U+017F),
// because Unicode simple case folding maps them to k and s; without `u`, `i` uses toUpperCase and
// doesn't.
export const word = /^\w+$/i;
export const kay = /k/i;
export const ess = /^[a-z]+$/i;
export const probe = () => ({
  ess: ["fuss", "fuſs", "FUSS"].map((s) => ess.test(s)),
  kay: ["k", "K", "K"].map((s) => kay.test(s)),
  word: ["key", "Key", "ſs"].map((s) => word.test(s)),
});
