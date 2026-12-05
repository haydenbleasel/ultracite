// c01: identity escapes that are valid without `u` and a SyntaxError with it: `\:` outside a class
// and `\-` inside one (valid under `u`, invalid under `v`).
export const colon = /\:x/;
export const dash = /[\w\-]+/;
export const probe = () => ({
  colon: ["a:x", "ax", "a\\:x"].map((s) => colon.test(s)),
  dash: ["foo-bar", "foo_bar", "--"].map((s) => s.match(dash)?.[0] ?? null),
});
