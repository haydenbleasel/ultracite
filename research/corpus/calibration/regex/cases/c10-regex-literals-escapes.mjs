// c10: prefer-regex-literals on string patterns with escapes: the string's escapes are not the
// regex's (a "\\." in the string is "\." in the regex; "\t" is a tab character).
export const dotted = new RegExp("a\\.b");
export const tabbed = new RegExp("a\tb");
export const slashy = new RegExp("a/b");
export const probe = () => ({
  dotted: ["a.b", "axb"].map((s) => dotted.test(s)),
  slashy: ["a/b"].map((s) => slashy.test(s)),
  tabbed: ["a\tb", "a\\tb"].map((s) => tabbed.test(s)),
});
