// Stub: the packages the copied code imports; every name is `any`.
declare module "vitest" {
  type StubArg = ((...args: any[]) => any) | {} | null | undefined
  interface StubValue {
    new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any
    <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any
    [key: string]: any
  }
  interface StubObject {
    [key: string]: StubValue
  }
  export const describe: StubValue
  export type describe<_A = any, _B = any, _C = any, _D = any> = any
  export const expect: StubValue
  export type expect<_A = any, _B = any, _C = any, _D = any> = any
  export const test: StubValue
  export type test<_A = any, _B = any, _C = any, _D = any> = any
}
