// c11: a capturing group in a split pattern puts the separators in the output; a non-capturing one
// doesn't.
export const withSeparators = (s) => s.split(/(,)/);
export const withoutSeparators = (s) => s.split(/(?:,)/);
export const probe = () => ({
  withSeparators: withSeparators("a,b,c"),
  withoutSeparators: withoutSeparators("a,b,c"),
});
