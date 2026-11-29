// c18: fixes that remove a regex: prefer-string-replace-all (a literal `g` pattern becomes a string)
// and prefer-string-starts-ends-with (`/^x/.test(s)` becomes `s.startsWith("x")`, which throws on a
// value that isn't a string where `test` coerces it).
export const slashes = (s) => s.replace(/\\/g, "/");
export const isHidden = (name) => /^\./.test(name);
export const isStar = (path) => /\*$/.test(path);
export const probe = () => {
  let nullName;
  try {
    nullName = isHidden(null);
  } catch (error) {
    nullName = `throws ${error.constructor.name}`;
  }
  return { isStar: ["a*", "a"].map(isStar), nullName, slashes: slashes("a\\b\\c") };
};
