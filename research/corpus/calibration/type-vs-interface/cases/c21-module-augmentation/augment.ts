// A new alias inside a module augmentation.
declare module "./lib" {
  type Extra = { timeout: number };
}

export {};
