// c02: `\u{1F600}` without `u` is an identity escape for the letter u followed by the literal text
// `{1F600}` (Annex B); `/\u{4}/` would be u repeated four times. With `u` it's one code point.
export const smiley = /\u{1F600}/;
export const four = /^\u{4}$/;
export const probe = () => ({
  four: ["uuuu", "\u0004"].map((s) => four.test(s)),
  smiley: ["\u{1F600}", "u{1F600}", "x"].map((s) => smiley.test(s)),
});
