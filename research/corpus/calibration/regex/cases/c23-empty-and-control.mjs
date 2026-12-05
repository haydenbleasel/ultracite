// c23: `[^]` (any character, valid), an empty class, a control character escape and a regex that
// starts with `=` (no-div-regex).
export const anything = /^[^]*$/;
export const never = /a[]/;
export const nul = /\x00/;
export const equals = (s) => s.replace(/=/g, ":");
export const probe = () => ({
  anything: anything.test("a\nb"),
  equals: equals("a=b"),
  never: never.test("a"),
  nul: nul.test("\u0000"),
});
