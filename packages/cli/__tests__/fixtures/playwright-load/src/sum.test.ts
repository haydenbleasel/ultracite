import { describe, expect, it } from "vitest";

// A Vitest test, which Playwright's rules misread: require-hook reports the
// top-level describe() and no-standalone-expect the expect() inside it().
describe("sum", () => {
  it("adds", () => {
    expect(1 + 1).toBe(2);
  });
});
