// Stub: stands in for the module the copied code imports; every name it imports is `any`.
type StubArg = ((...args: any[]) => any) | {} | null | undefined;
interface StubValue {
  new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  [key: string]: any;
}
type StubObject = Record<string, StubValue>;
export declare const IModelContentChangedEvent: StubValue;
export type IModelContentChangedEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const IModelFontTokensChangedEvent: StubValue;
export type IModelFontTokensChangedEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const IModelLanguageChangedEvent: StubValue;
export type IModelLanguageChangedEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const IModelLanguageConfigurationChangedEvent: StubValue;
export type IModelLanguageConfigurationChangedEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const IModelTokensChangedEvent: StubValue;
export type IModelTokensChangedEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
