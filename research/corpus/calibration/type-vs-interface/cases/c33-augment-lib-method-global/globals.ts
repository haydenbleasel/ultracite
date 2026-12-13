// Augmenting a lib interface with an overload of a method it already has, in `declare global`.
declare global {
  interface Array<T> {
    includes(searchElement: unknown, fromIndex?: number): boolean;
  }
}

export {};
