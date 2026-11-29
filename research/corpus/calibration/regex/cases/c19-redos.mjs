// c19: super-linear and exponential backtracking: the Hono CORS split that GHSA-8j4g-w8fx-2239
// fixed, a two-group range with no anchors, and the textbook exponential pattern. The probe only
// runs them on short inputs.
export const splitList = (s) => s.split(/\s*,\s*/);
export const range = /(\d+)-(\d+)/;
export const nested = /^(a+)+$/;
export const probe = () => ({
  nested: ["aaa", "aab"].map((s) => nested.test(s)),
  range: ["1-2"].map((s) => range.exec(s)?.slice(1) ?? null),
  splitList: splitList("a , b,c"),
});
