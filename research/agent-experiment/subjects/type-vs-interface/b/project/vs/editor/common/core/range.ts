// Stub: stands in for the module the copied code imports; every name it imports is `any`.
type StubArg = ((...args: any[]) => any) | {} | null | undefined;
interface StubValue {
  new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  [key: string]: any;
}
type StubObject = Record<string, StubValue>;
export declare const IRange: StubValue;
export type IRange<_A = any, _B = any, _C = any, _D = any> = any;
export declare const Range: StubValue;
export type Range<_A = any, _B = any, _C = any, _D = any> = any;
