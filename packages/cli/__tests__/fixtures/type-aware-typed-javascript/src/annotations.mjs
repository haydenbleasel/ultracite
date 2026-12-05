// JSDoc can satisfy the two rules below, but Oxlint's fixes for them write
// TypeScript syntax into the file, so the preset leaves them off.
const load = async () => {
  await Promise.resolve();

  return 1;
};

// use-unknown-in-catch-callback-variable: the fix is `(error: unknown)`.
export const recover = async () => {
  await load().catch((error) => {
    console.error(error);
  });
};

// prefer-readonly: the fix is `readonly #step`.
export class Counter {
  #count = 0;

  #step = 1;

  increment() {
    this.#count += this.#step;

    return this.#count;
  }
}
