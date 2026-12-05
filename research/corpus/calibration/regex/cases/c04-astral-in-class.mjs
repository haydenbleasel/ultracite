// c04: an astral character inside a class is two code units without `u`, so the class matches either
// surrogate on its own (no-misleading-character-class reports it).
export const smileyClass = /[😀]/;
export const strip = (s) => s.replace(/[😀]/g, "");
export const probe = () => ({
  smileyClass: ["😀", "\uD83D", "\uDE00", "😁"].map((s) => smileyClass.test(s)),
  strip: ["a😀b", "a😁b"].map(strip),
});
