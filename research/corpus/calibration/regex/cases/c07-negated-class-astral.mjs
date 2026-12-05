// c07: a negated class, `\S` and `.` consume one code unit without `u`, so they can split a
// surrogate pair; with `u` they consume the whole character.
export const firstNonSpace = (s) => /[^\s]/.exec(s)?.[0] ?? null;
export const nonSpaceRuns = (s) => s.match(/\S+/g) ?? [];
export const countChars = (s) => (s.match(/[^,]/g) ?? []).length;
export const probe = () => ({
  countChars: ["a,b", "\u{1F600},\u{1F600}"].map(countChars),
  firstNonSpace: [" \u{1F600}", " a"].map(firstNonSpace),
  nonSpaceRuns: ["a \u{1F600}b"].map(nonSpaceRuns),
});
