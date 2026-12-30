// Stub: the parts of Bun's test types the tests here use, so that `tsc` passes with nothing installed.
// `bun test` supplies the `bun:test` module itself.
declare module "bun:test" {
  type Body = () => unknown;
  type Each = <T>(
    cases: readonly T[],
  ) => (
    name: string,
    body: (...args: T extends readonly unknown[] ? [...T] : [T]) => unknown,
  ) => void;

  interface Matchers {
    not: Matchers;
    rejects: Matchers;
    resolves: Matchers;
    toBe(expected: unknown): void;
    toBeCloseTo(expected: number, digits?: number): void;
    toBeDefined(): void;
    toBeFalse(): void;
    toBeFalsy(): void;
    toBeGreaterThan(expected: number): void;
    toBeInstanceOf(expected: unknown): void;
    toBeLessThan(expected: number): void;
    toBeNull(): void;
    toBeTrue(): void;
    toBeTruthy(): void;
    toBeUndefined(): void;
    toContain(expected: unknown): void;
    toContainEqual(expected: unknown): void;
    toEqual(expected: unknown): void;
    toHaveBeenCalled(): void;
    toHaveBeenCalledTimes(expected: number): void;
    toHaveBeenCalledWith(...expected: unknown[]): void;
    toHaveLength(expected: number): void;
    toHaveProperty(path: string | string[], value?: unknown): void;
    toMatch(expected: string | RegExp): void;
    toMatchObject(expected: object): void;
    toStrictEqual(expected: unknown): void;
    toThrow(expected?: string | RegExp | Error): void;
  }

  export const describe: (name: string, body: () => void) => void;
  export const test: ((name: string, body: Body) => void) & { each: Each };
  export const it: typeof test;
  export const expect: ((actual: unknown) => Matchers) & {
    any(type: unknown): any;
    objectContaining(value: object): any;
    stringContaining(value: string): any;
  };
  export const mock: <T extends (...args: any[]) => any>(fn?: T) => T;
  export const spyOn: (target: object, method: string) => any;
  export const beforeAll: (body: Body) => void;
  export const beforeEach: (body: Body) => void;
  export const afterAll: (body: Body) => void;
  export const afterEach: (body: Body) => void;
}
