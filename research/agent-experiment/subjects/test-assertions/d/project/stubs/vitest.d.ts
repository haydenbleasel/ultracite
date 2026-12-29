// Types for the parts of Vitest that a project like this one uses. `bun test` has the `vitest`
// module built in, so it isn't installed.
declare module "vitest" {
  type Awaitable<T> = T | PromiseLike<T>;
  type AnyFn = (...args: any[]) => any;
  type Body = () => Awaitable<unknown>;
  type Name = string | AnyFn | (abstract new (...args: any[]) => any);
  type Row<T> = T extends readonly unknown[] ? [...T] : [T];

  interface Each {
    <const T>(
      cases: readonly T[]
    ): (
      name: string,
      fn: (...args: Row<T>) => Awaitable<unknown>,
      timeout?: number
    ) => void;
    (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ): (
      name: string,
      fn: (row: any) => Awaitable<unknown>,
      timeout?: number
    ) => void;
  }

  interface TestApi {
    (name: Name, fn?: Body, timeout?: number): void;
    each: Each;
    fails: TestApi;
    only: TestApi;
    runIf: (condition: unknown) => TestApi;
    skip: TestApi;
    skipIf: (condition: unknown) => TestApi;
    todo: (name: string, fn?: Body) => void;
  }
  interface SuiteApi {
    (name: Name, fn?: () => void): void;
    each: Each;
    only: SuiteApi;
    runIf: (condition: unknown) => SuiteApi;
    skip: SuiteApi;
    skipIf: (condition: unknown) => SuiteApi;
    todo: (name: string, fn?: () => void) => void;
  }
  type Hook = (fn: Body, timeout?: number) => void;

  export const describe: SuiteApi;
  export const suite: SuiteApi;
  export const it: TestApi;
  export const test: TestApi;
  export const beforeEach: Hook;
  export const afterEach: Hook;
  export const beforeAll: Hook;
  export const afterAll: Hook;

  type Thrown =
    | string
    | RegExp
    | Error
    | (abstract new (...args: any[]) => any);

  interface Matchers<R> {
    toBe: (expected: unknown) => R;
    toBeCloseTo: (expected: number, digits?: number) => R;
    toBeDefined: () => R;
    toBeFalsy: () => R;
    toBeGreaterThan: (expected: number | bigint) => R;
    toBeGreaterThanOrEqual: (expected: number | bigint) => R;
    toBeInstanceOf: (expected: abstract new (...args: any[]) => any) => R;
    toBeLessThan: (expected: number | bigint) => R;
    toBeLessThanOrEqual: (expected: number | bigint) => R;
    toBeNaN: () => R;
    toBeNull: () => R;
    toBeTruthy: () => R;
    toBeTypeOf: (expected: string) => R;
    toBeUndefined: () => R;
    toContain: (expected: unknown) => R;
    toContainEqual: (expected: unknown) => R;
    toEqual: (expected: unknown) => R;
    toHaveBeenCalled: () => R;
    toHaveBeenCalledOnce: () => R;
    toHaveBeenCalledTimes: (times: number) => R;
    toHaveBeenCalledWith: (...args: unknown[]) => R;
    toHaveBeenLastCalledWith: (...args: unknown[]) => R;
    toHaveBeenNthCalledWith: (nth: number, ...args: unknown[]) => R;
    toHaveLength: (length: number) => R;
    toHaveProperty: (path: string | readonly unknown[], value?: unknown) => R;
    toHaveReturnedWith: (expected: unknown) => R;
    toMatch: (expected: string | RegExp) => R;
    toMatchInlineSnapshot: (snapshot?: string) => R;
    toMatchObject: (expected: object) => R;
    toMatchSnapshot: (hint?: string) => R;
    toSatisfy: (predicate: (value: any) => boolean) => R;
    toStrictEqual: (expected: unknown) => R;
    toThrow: (expected?: Thrown) => R;
    toThrowError: (expected?: Thrown) => R;
  }
  interface Assertion extends Matchers<void> {
    not: Matchers<void>;
    rejects: Matchers<Promise<void>> & { not: Matchers<Promise<void>> };
    resolves: Matchers<Promise<void>> & { not: Matchers<Promise<void>> };
  }
  interface Expect {
    (actual: unknown, message?: string): Assertion;
    any: (constructor: unknown) => any;
    anything: () => any;
    arrayContaining: (expected: readonly unknown[]) => any;
    assertions: (count: number) => void;
    closeTo: (expected: number, digits?: number) => any;
    hasAssertions: () => void;
    objectContaining: (expected: object) => any;
    stringContaining: (expected: string) => any;
    stringMatching: (expected: string | RegExp) => any;
    unreachable: (message?: string) => never;
  }
  export const expect: Expect;
  export function assert(value: unknown, message?: string): asserts value;

  export interface Mock<T extends AnyFn = AnyFn> {
    (...args: Parameters<T>): ReturnType<T>;
    mock: {
      calls: Parameters<T>[];
      lastCall: Parameters<T> | undefined;
      results: { type: "return" | "throw" | "incomplete"; value: any }[];
    };
    mockClear: () => this;
    mockImplementation: (fn: T) => this;
    mockImplementationOnce: (fn: T) => this;
    mockReset: () => this;
    mockResolvedValue: (value: unknown) => this;
    mockRestore: () => void;
    mockReturnValue: (value: ReturnType<T>) => this;
    mockReturnValueOnce: (value: ReturnType<T>) => this;
  }
  export const vi: {
    advanceTimersByTime: (ms: number) => unknown;
    clearAllMocks: () => unknown;
    fn: <T extends AnyFn = AnyFn>(implementation?: T) => Mock<T>;
    restoreAllMocks: () => unknown;
    runAllTimers: () => unknown;
    spyOn: <T extends object, K extends keyof T>(
      object: T,
      method: K
    ) => Mock<T[K] extends AnyFn ? T[K] : AnyFn>;
    useFakeTimers: () => unknown;
    useRealTimers: () => unknown;
  };
}
