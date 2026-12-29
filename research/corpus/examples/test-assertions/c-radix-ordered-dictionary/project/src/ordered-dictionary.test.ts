// Adapted from radix-ui/primitives packages/react/collection/src/ordered-dictionary.test.ts at commit eb3a2b7091293e27df8f9ba906632d8daa3d81a3
// (MIT; LICENSE in this folder): https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/packages/react/collection/src/ordered-dictionary.test.ts#L1

import { describe, expect, it } from 'vitest';
import { OrderedDict } from './ordered-dictionary';

function expectEntries<K, V>(dict: OrderedDict<K, V>, expected: Array<[K, V]>) {
  // native Map iteration order and index-based access are tracked separately,
  // so both must be checked
  expect([...dict.entries()]).toEqual(expected);
  expect(Array.from({ length: dict.size }, (_, index) => dict.entryAt(index))).toEqual(expected);
}

describe('OrderedDict', () => {
  describe('constructor', () => {
    it('accepts any iterable and keeps the last value for duplicate keys', () => {
      expectEntries(
        new OrderedDict(
          new Map([
            ['a', 1],
            ['b', 2],
          ]),
        ),
        [
          ['a', 1],
          ['b', 2],
        ],
      );
      expectEntries(
        new OrderedDict([
          ['a', 1],
          ['b', 2],
          ['a', 3],
        ]),
        [
          ['a', 3],
          ['b', 2],
        ],
      );
    });
  });

  describe('size', () => {
    it('tracks the number of entries', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      expect(dict.size).toBe(3);
      dict.delete('b');
      expect(dict.size).toBe(2);
      dict.set('d', 4);
      expect(dict.size).toBe(3);
      dict.set('d', 5);
      expect(dict.size).toBe(3);
      dict.clear();
      expect(dict.size).toBe(0);
    });
  });

  describe('insert', () => {
    it('updates the value of an existing key at its current index', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      dict.insert(1, 'b', 4);
      expectEntries(dict, [
        ['a', 1],
        ['b', 4],
        ['c', 3],
      ]);
    });

    it('moves an existing key to a lower index', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
        ['d', 4],
      ]);
      dict.insert(0, 'c', 30);
      expectEntries(dict, [
        ['c', 30],
        ['a', 1],
        ['b', 2],
        ['d', 4],
      ]);
    });

    it('moves an existing key relative to the end for a negative index', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
        ['d', 4],
      ]);
      dict.insert(-1, 'a', 10);
      expectEntries(dict, [
        ['b', 2],
        ['c', 3],
        ['d', 4],
        ['a', 10],
      ]);

      dict.insert(-2, 'a', 100);
      expectEntries(dict, [
        ['b', 2],
        ['c', 3],
        ['a', 100],
        ['d', 4],
      ]);
    });

    it('adds a new key in the middle and preserves every other value', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['d', 4],
        ['e', 5],
      ]);
      dict.insert(2, 'c', 3);
      expectEntries(dict, [
        ['a', 1],
        ['b', 2],
        ['c', 3],
        ['d', 4],
        ['e', 5],
      ]);
    });

    it('truncates non-integer indices and treats NaN as 0', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
      ]);
      dict.insert(NaN, 'c', 3);
      dict.insert(1.9, 'd', 4);
      expectEntries(dict, [
        ['c', 3],
        ['d', 4],
        ['a', 1],
        ['b', 2],
      ]);
    });

    it('returns the same instance', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      const next = dict.insert(0, 'b', 1);
      expect(next).toBe(dict);
    });
  });

  describe('setBefore', () => {
    it('moves an existing key that comes before the target key', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
        ['d', 4],
      ]);
      dict.setBefore('d', 'a', 10);
      expectEntries(dict, [
        ['b', 2],
        ['c', 3],
        ['a', 10],
        ['d', 4],
      ]);
    });

    it('does nothing when the target key is missing', () => {
      const dict = new OrderedDict([['a', 1]]);
      dict.setBefore('z', 'b', 2);
      expectEntries(dict, [['a', 1]]);
    });
  });

  describe('setAfter', () => {
    it('moves an existing key that comes after the target key', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
        ['d', 4],
      ]);
      dict.setAfter('a', 'd', 40);
      expectEntries(dict, [
        ['a', 1],
        ['d', 40],
        ['b', 2],
        ['c', 3],
      ]);
    });

    it('updates the value in place when the key is the target key', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
      ]);
      dict.setAfter('a', 'a', 10);
      expectEntries(dict, [
        ['a', 10],
        ['b', 2],
      ]);
    });
  });

  describe('with', () => {
    it('returns a new instance', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      const next = dict.with(0, 'b', 1);
      expect(next).not.toBe(dict);
    });

    it('inserts into the copy without modifying the original', () => {
      const dict = new OrderedDict([
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      const next = dict.with(0, 'b', 1);
      expectEntries(dict, [
        ['a', 1],
        ['b', 2],
        ['c', 3],
      ]);
      expectEntries(next, [
        ['b', 1],
        ['a', 1],
        ['c', 3],
      ]);
    });
  });
});
