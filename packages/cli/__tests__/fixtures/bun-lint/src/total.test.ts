import { describe, expect, it } from "vitest";

import { isOffset } from "./total";

describe("offsets", () => {
  it.only("matches the offset", () => {
    expect(isOffset(1)).toBeTruthy();
  });
});
