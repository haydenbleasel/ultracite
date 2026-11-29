// c17: a surrogate pair written as two escapes, inside and outside a class.
// unicorn/prefer-unicode-code-point-escapes rewrites `😀` as `\u{1F600}`, which needs `u`.
export const pair = /😀/;
export const pairClass = /[😀]/;
export const probe = () => ({
  pair: ["\u{1F600}", "\uD83D"].map((s) => pair.test(s)),
  pairClass: ["\u{1F600}", "\uD83D", "\uDE00"].map((s) => pairClass.test(s)),
});
