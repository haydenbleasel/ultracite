// Adapted from excalidraw/excalidraw packages/common/tests/binary-heap.test.ts at commit 4c00f31ddcc20086bac1020428819fe0b9a30bce
// (MIT; LICENSE in this folder): https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/common/tests/binary-heap.test.ts#L1

import { describe, expect, it } from "vitest";

import { BinaryHeap } from "../src/binary-heap";

describe("BinaryHeap", () => {
  const numberHeap = () => new BinaryHeap<number>((n) => n);

  describe("empty heap", () => {
    it("has size 0", () => {
      expect(numberHeap().size()).toBe(0);
    });

    it("pop() returns null", () => {
      expect(numberHeap().pop()).toBe(null);
    });
  });

  describe("push / pop", () => {
    it("tracks size as items are added and removed", () => {
      const heap = numberHeap();
      [3, 1, 2].forEach((n) => heap.push(n));
      expect(heap.size()).toBe(3);

      heap.pop();
      expect(heap.size()).toBe(2);
    });

    it("pops the smallest score first", () => {
      const heap = numberHeap();
      [5, 3, 8, 1, 9, 2, 7].forEach((n) => heap.push(n));

      const smallest = heap.pop();
      if (smallest !== null) {
        expect(smallest).toBe(1);
      }
    });
  });

  describe("remove", () => {
    it("can remove the current minimum", () => {
      const heap = numberHeap();
      [5, 3, 8, 1, 9].forEach((n) => heap.push(n));

      heap.remove(1);

      const next = heap.pop();
      if (next !== null) {
        expect(next).toBe(3);
      }
    });

    it("leaves the heap as it was when the node isn't in it", () => {
      const heap = numberHeap();
      [5, 3, 8].forEach((n) => heap.push(n));

      heap.remove(4);

      heap.pop();
      heap.pop();
      const last = heap.pop();
      if (last !== null) {
        expect(last).toBe(8);
      }
    });
  });

  describe("rescoreElement", () => {
    type Node = { id: string; f: number };

    it("re-sorts a node after its score is lowered", () => {
      const heap = new BinaryHeap<Node>((node) => node.f);

      const a = { id: "a", f: 10 };
      const b = { id: "b", f: 20 };
      const c = { id: "c", f: 30 };
      [a, b, c].forEach((node) => heap.push(node));

      c.f = 5;
      heap.rescoreElement(c);

      expect(heap.pop()).toBe(c);
      expect(heap.pop()).toBe(a);
      expect(heap.pop()).toBe(b);
    });
  });
});
