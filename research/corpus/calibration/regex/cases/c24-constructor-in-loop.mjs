// c24: RegExp calls built inside a loop, one with a pattern from the loop and one static (what
// react-doctor's js-hoist-regexp reports), and string patterns whose escaped parentheses aren't
// groups ("\\(" in the string is `\(` in the regex).
export const findAll = (words, text) => {
  const hits = [];
  for (const w of words) {
    const re = new RegExp(`\\b${w}\\b`, "g");
    hits.push((text.match(re) ?? []).length);
  }
  return hits;
};
export const countStatic = (lines) => {
  let n = 0;
  for (const line of lines) {
    const re = new RegExp("ab+c", "i");
    if (re.test(line)) {
      n++;
    }
  }
  return n;
};
export const parens = new RegExp("\\(x\\)");
export const layer = new RegExp("^(?:\\([\\w-]+\\)/)?a");
export const probe = () => ({
  countStatic: countStatic(["abbc", "x", "ABC"]),
  findAll: findAll(["a", "b"], "a b a"),
  layer: ["(x-y)/a", "a", "(x)a"].map((s) => layer.test(s)),
  parens: ["(x)", "x"].map((s) => parens.test(s)),
});
