// c16: groups read by index, by destructuring and by name: what naming each group changes (nothing)
// and what de-capturing the first one changes (every later index).
export const parseRange = (s) => {
  const m = /(\d+)-(\d+)/.exec(s);
  return m ? [Number(m[1]), Number(m[2])] : null;
};
export const parsePair = (s) => {
  const [, key, value] = /^(\w+)=(.*)$/.exec(s) ?? [];
  return { key, value };
};
export const probe = () => ({
  parsePair: ["a=1", "bad"].map(parsePair),
  parseRange: ["10-20", "x"].map(parseRange),
});
