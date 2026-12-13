// A method added to an interface through a module augmentation, the way test matchers are added.
declare module "./lib" {
  interface Assertion<T> {
    toBeEven(): void;
  }
}

export {};
