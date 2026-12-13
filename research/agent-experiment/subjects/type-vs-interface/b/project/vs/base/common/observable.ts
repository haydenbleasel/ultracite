// Stub: stands in for the module the copied code imports; every name it imports is `any`.
type StubArg = ((...args: any[]) => any) | {} | null | undefined;
interface StubValue {
  new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  [key: string]: any;
}
type StubObject = Record<string, StubValue>;
export declare const IObservable: StubValue;
export type IObservable<_A = any, _B = any, _C = any, _D = any> = StubObject;
export declare const ISettableObservable: StubValue;
export type ISettableObservable<_A = any, _B = any, _C = any, _D = any> = any;
export declare const derived: StubValue;
export type derived<_A = any, _B = any, _C = any, _D = any> = any;
export declare const observableValue: StubValue;
export type observableValue<_A = any, _B = any, _C = any, _D = any> = any;
