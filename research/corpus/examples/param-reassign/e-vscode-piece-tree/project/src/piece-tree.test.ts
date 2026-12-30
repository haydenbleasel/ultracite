import { describe, expect, test } from "bun:test";

import { buildTree } from "./build-tree";

const poem = buildTree([
  "one\ntwo",
  " and a half\nthree\n",
  "four",
  "\nfive\n",
  "six",
]);

describe("getOffsetAt", () => {
  test.each([
    [1, 1, 0],
    [1, 4, 3],
    [2, 1, 4],
    [3, 2, 20],
    [4, 1, 25],
    [6, 3, 37],
  ])("line %d, column %d", (lineNumber, column, offset) => {
    expect(poem.getOffsetAt(lineNumber, column)).toBe(offset);
  });
});

describe("getPositionAt", () => {
  test.each([
    [0, 1, 1],
    [2, 1, 3],
    [4, 2, 1],
    [9, 2, 6],
    [20, 3, 2],
    [27, 4, 3],
    [37, 6, 3],
  ])("offset %d", (offset, lineNumber, column) => {
    expect(poem.getPositionAt(offset)).toMatchObject({ lineNumber, column });
  });

  test("a text in one piece", () => {
    const tree = buildTree(["ab\ncd"]);
    expect(tree.getPositionAt(4)).toMatchObject({ lineNumber: 2, column: 2 });
    expect(tree.getOffsetAt(2, 2)).toBe(4);
  });
});
