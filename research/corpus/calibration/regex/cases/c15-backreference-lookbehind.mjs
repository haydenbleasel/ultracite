// c15: a backreference, a lookbehind, and duplicate named groups in alternatives (ES2025).
export const doubled = /(\w)\1/;
export const price = /(?<=\$)\d+/;
export const date = /(?<y>\d{4})-(?<m>\d\d)|(?<m>\d\d)\/(?<y>\d{4})/;
export const probe = () => ({
  date: ["2024-05", "05/2024"].map((s) => s.match(date)?.groups ?? null),
  doubled: ["book", "bok"].map((s) => doubled.test(s)),
  price: ["$42", "42"].map((s) => s.match(price)?.[0] ?? null),
});
