// c14: `str.match(re)` in a boolean context. With an inline `g` literal, `re.test(str)` is the same.
// With a `g` regex kept in a constant, `test` is stateful and `match` isn't.
const COMMA = /,/g;
export const hasCommaKept = (s) => (s.match(COMMA) ? "yes" : "no");
export const hasCommaInline = (s) => (s.match(/,/g) ? "yes" : "no");
export const execKept = (s) => (COMMA.exec(s) ? "yes" : "no");
export const probe = () => ({
  execKept: [execKept("a,b"), execKept("a,b"), execKept("a,b")],
  hasCommaInline: [hasCommaInline("a,b"), hasCommaInline("a,b")],
  hasCommaKept: [hasCommaKept("a,b"), hasCommaKept("a,b"), hasCommaKept("a,b")],
});
