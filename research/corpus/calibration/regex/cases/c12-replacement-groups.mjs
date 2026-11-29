// c12: `$2$1` and a replace callback read groups by position; naming keeps the numbering,
// de-capturing shifts it, and a named group adds a trailing groups argument to the callback.
export const swap = (s) => s.replace(/(a)(b)/, "$2$1");
export const lastArg = (s) => s.replace(/(\d)/g, (...args) => `[${typeof args.at(-1)}]`);
export const offsets = (s) => s.replace(/(x)(y)/g, (match, x, y, offset) => `${offset}`);
export const probe = () => ({
  lastArg: lastArg("a1b2"),
  offsets: offsets("xy-xy"),
  swap: swap("abab"),
});
