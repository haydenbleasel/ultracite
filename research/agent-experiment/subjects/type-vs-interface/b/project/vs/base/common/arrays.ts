// Stub: stands in for the module the copied code imports; every name it imports is `any`.
type StubArg = ((...args: any[]) => any) | {} | null | undefined;
interface StubValue {
  new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  [key: string]: any;
}
type StubObject = Record<string, StubValue>;
export declare const arrayInsert: StubValue;
export type arrayInsert<_A = any, _B = any, _C = any, _D = any> = any;
export declare const js: StubValue;
export type js<_A = any, _B = any, _C = any, _D = any> = any;
