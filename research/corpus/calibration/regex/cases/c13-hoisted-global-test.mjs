// c13: a `g` regex kept in a module constant and used with `test` keeps lastIndex between calls, so
// the same input alternates true and false. A literal inside the function is a new object each call.
const DIGIT = /\d/g;
export const hasDigitHoisted = (s) => DIGIT.test(s);
export const hasDigitInline = (s) => /\d/g.test(s);
export const probe = () => ({
  hoisted: [hasDigitHoisted("a1"), hasDigitHoisted("a1"), hasDigitHoisted("a1")],
  inline: [hasDigitInline("a1"), hasDigitInline("a1"), hasDigitInline("a1")],
});
