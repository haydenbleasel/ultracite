// c03: `.` matches one UTF-16 code unit without `u` and one code point with it.
export const single = /^.$/;
export const truncate = (s) => s.replace(/^(.{0,3}).*$/s, "$1");
export const probe = () => ({
  single: ["a", "\u{1F600}", "\u{1F468}‍\u{1F469}‍\u{1F467}", "é"].map((s) => single.test(s)),
  truncate: ["abcdef", "\u{1F600}\u{1F600}\u{1F600}\u{1F600}", "ab\u{1F600}cd"].map(truncate),
});
