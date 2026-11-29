// c09: RegExp calls with a dynamic pattern, with no flags, with static flags and with dynamic flags.
export const noFlags = (pattern) => new RegExp(pattern);
export const staticFlags = (pattern) => new RegExp(pattern, "g");
export const dynamicFlags = (pattern, flags) => new RegExp(pattern, flags);
const ESCAPED = "a\\-b";
export const constant = new RegExp(ESCAPED);
export const probe = () => ({
  constant: ["a-b", "ab"].map((s) => constant.test(s)),
  dynamicFlags: dynamicFlags("x", "i").test("X"),
  noFlags: noFlags("^\\d+$").test("123"),
  staticFlags: "a1b2".match(staticFlags("\\d")),
});
