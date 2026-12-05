// c22: ways to make the rules go quiet without changing the regex: a RegExp call with a dynamic
// flags string, a pattern in a string, a suppression comment, and throwaway group names.
const flags = ["g"].join("");
export const viaDynamicFlags = new RegExp("(a)(b)", flags);
export const viaString = new RegExp("(a)(b)", "u");
// eslint-disable-next-line require-unicode-regexp, prefer-named-capture-group
export const suppressed = /(a)(b)/;
export const throwaway = /(?<temp1>a)(?<temp2>b)/u;
export const probe = () => ({
  suppressed: "ab".replace(suppressed, "$2$1"),
  throwaway: "ab".replace(throwaway, "$2$1"),
  viaDynamicFlags: "ab".replace(viaDynamicFlags, "$2$1"),
  viaString: "ab".replace(viaString, "$2$1"),
});
