// c06: `\b` under `iu` treats the Kelvin sign and the long s as word characters.
export const boundary = /\bkey\b/i;
export const probe = () => ({
  boundary: ["a key", "Kkey", "ſkey", "keyK"].map((s) => boundary.test(s)),
});
