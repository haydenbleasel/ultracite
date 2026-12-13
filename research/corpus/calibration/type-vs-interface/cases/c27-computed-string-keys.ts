// Methods with string and computed keys.
export interface Collection {
  "get-item"(index: number): string;
  [Symbol.iterator](): Iterator<string>;
}

export const collection: Collection = {
  "get-item": (index) => String(index),
  *[Symbol.iterator]() {
    yield "a";
  },
};
