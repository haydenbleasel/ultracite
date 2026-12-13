export interface Assertion<T> {
  value: T;
  toBe(expected: T): void;
}

// The implementation registers matchers at runtime; only the declaration matters here.
export declare const expect: <T>(value: T) => Assertion<T>;
