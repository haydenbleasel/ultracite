// c20: regexes created inside functions and loops: what useTopLevelRegex and js-hoist-regexp report,
// and the `g` regex in a loop whose hoisting would make it stateful.
export const countMatches = (lines) => {
  let n = 0;
  for (const line of lines) {
    if (/error/i.test(line)) {
      n++;
    }
  }
  return n;
};
export const allDigits = (lines) => {
  const out = [];
  for (const line of lines) {
    const re = /\d/g;
    while (re.exec(line)) {
      out.push(re.lastIndex);
    }
  }
  return out;
};
export const trimAll = (xs) => xs.map((x) => x.replace(/^\s+|\s+$/g, ""));
export const probe = () => ({
  allDigits: allDigits(["a1b2", "c3"]),
  countMatches: countMatches(["Error: x", "ok", "error"]),
  trimAll: trimAll([" a ", "b "]),
});
