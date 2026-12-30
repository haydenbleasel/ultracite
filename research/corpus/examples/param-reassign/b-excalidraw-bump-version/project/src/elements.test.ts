import { describe, expect, test } from "bun:test";

import { duplicateElement, reconcileDuplicatedElements } from "./duplicate";
import { bumpVersion, newElementWith } from "./elementVersion";
import { bumpElementVersions } from "./restore";

import type { ExcalidrawElement } from "./types";

const rectangle = (
  overrides: Partial<ExcalidrawElement> = {},
): ExcalidrawElement => ({
  type: "rectangle",
  id: "rect",
  x: 10,
  y: 20,
  width: 100,
  height: 50,
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  seed: 1,
  version: 4,
  versionNonce: 7,
  isDeleted: false,
  groupIds: [],
  updated: 1000,
  created: 1000,
  ...overrides,
});

describe("versions", () => {
  test("bumpVersion returns the element at the next version", () => {
    expect(bumpVersion(rectangle()).version).toBe(5);
  });

  test("bumpVersion counts on from a given version", () => {
    expect(bumpVersion(rectangle(), 11).version).toBe(12);
  });

  test("newElementWith keeps the element when nothing differs", () => {
    const element = rectangle();
    expect(newElementWith(element, { x: 10 })).toBe(element);
    expect(newElementWith(element, { x: 11 })).toMatchObject({
      x: 11,
      version: 5,
    });
  });

  test("bumpElementVersions moves past the local version", () => {
    const [restored] = bumpElementVersions(
      [rectangle()],
      [rectangle({ version: 9 })],
    );
    expect(restored.version).toBe(10);
  });
});

describe("duplicating", () => {
  test("gives the copy an id of its own", () => {
    const element = rectangle();
    const copy = duplicateElement(null, new Map(), element);
    expect(copy.id).not.toBe(element.id);
    expect(copy).toMatchObject({ x: 10, y: 20, width: 100, height: 50 });
  });

  test("gives elements of one group the same new group", () => {
    const groups = new Map<string, string>();
    const a = duplicateElement(null, groups, rectangle({ groupIds: ["g"] }));
    const b = duplicateElement(null, groups, rectangle({ groupIds: ["g"] }));
    expect(a.groupIds).toEqual(b.groupIds);
    expect(a.groupIds).not.toEqual(["g"]);
  });

  test("the host can veto the duplicates", () => {
    const scene = [rectangle()];
    const duplicate = rectangle({ id: "copy" });
    expect(
      reconcileDuplicatedElements(false, [...scene, duplicate], [duplicate])
        .duplicatedElements,
    ).toEqual([]);
    expect(
      reconcileDuplicatedElements(scene, [...scene, duplicate], [duplicate]),
    ).toEqual({ elements: scene, duplicatedElements: [] });
  });

  test("the host can move a duplicate", () => {
    const duplicate = rectangle({ id: "copy" });
    const { elements } = reconcileDuplicatedElements(
      [rectangle(), { ...duplicate, x: 300 }],
      [rectangle(), duplicate],
      [duplicate],
    );
    expect(elements.map((element) => element.x)).toEqual([10, 300]);
  });
});
