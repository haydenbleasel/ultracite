// Plain JavaScript that trips each kind of type-aware rule core turns off
// for JavaScript files, besides the no-unsafe-* rules load-config.cjs trips.
const load = async () => {
  await Promise.resolve();

  return 1;
};

// strict-boolean-expressions: `value` is `any`.
export const label = (value) => {
  if (value) {
    return "set";
  }

  return "unset";
};

// no-implied-eval: `callback` isn't known to be a function.
export const later = (callback) => {
  setTimeout(callback, 100);
};

// prefer-promise-reject-errors: `reason` isn't known to be an Error.
export const refuse = async (reason) => {
  await Promise.reject(reason);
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
