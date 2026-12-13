// Stub: stands in for the module the copied code imports; every name it imports is `any`.
type StubArg = ((...args: any[]) => any) | {} | null | undefined;
interface StubValue {
  new <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  <_A = any, _B = any, _C = any, _D = any>(...args: StubArg[]): any;
  [key: string]: any;
}
type StubObject = Record<string, StubValue>;
export declare const ILanguageConfigurationService: StubValue;
export type ILanguageConfigurationService<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const LanguageConfigurationServiceChangeEvent: StubValue;
export type LanguageConfigurationServiceChangeEvent<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
export declare const ResolvedLanguageConfiguration: StubValue;
export type ResolvedLanguageConfiguration<
  _A = any,
  _B = any,
  _C = any,
  _D = any,
> = any;
