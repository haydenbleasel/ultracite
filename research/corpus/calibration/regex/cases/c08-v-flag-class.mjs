// c08: classes that are fine with `u` and a SyntaxError with `v`, which reserves `-`, `(`, `)`, `[`,
// `{`, `}`, `/`, `|` and doubled punctuators inside classes.
export const slug = /^[a-z0-9-]+$/;
export const brackets = /[(){}]/g;
export const doubled = /[&&]/;
export const probe = () => ({
  brackets: ["f(x){y}"].map((s) => s.replace(brackets, "")),
  doubled: ["a&b", "ab"].map((s) => doubled.test(s)),
  slug: ["my-post-1", "My Post"].map((s) => slug.test(s)),
});
