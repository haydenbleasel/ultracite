// Copied whole from vercel/next.js packages/next/src/server/after/builtin-request-context.ts at commit d8bfc3c994670c367e6e31853b78f42e8b7fba85
// (MIT; LICENSE in this folder): https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/after/builtin-request-context.ts#L1
// These three lines were added; the rest of the file is unchanged.

import { createAsyncLocalStorage } from "../app-render/async-local-storage";

export function getBuiltinRequestContext():
  | BuiltinRequestContextValue
  | undefined {
  const _globalThis = globalThis as GlobalThisWithRequestContext;
  const ctx = _globalThis[NEXT_REQUEST_CONTEXT_SYMBOL];
  return ctx?.get();
}

const NEXT_REQUEST_CONTEXT_SYMBOL = Symbol.for("@next/request-context");

type GlobalThisWithRequestContext = typeof globalThis & {
  [NEXT_REQUEST_CONTEXT_SYMBOL]?: BuiltinRequestContext;
};

/** A request context provided by the platform. */
export interface BuiltinRequestContext {
  get: () => BuiltinRequestContextValue | undefined;
}

export type RunnableBuiltinRequestContext = BuiltinRequestContext & {
  run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T;
};

export interface BuiltinRequestContextValue {
  waitUntil?: WaitUntil;
}
export type WaitUntil = (promise: Promise<any>) => void;

/** "@next/request-context" has a different signature from AsyncLocalStorage,
 * matching [AsyncContext.Variable](https://github.com/tc39/proposal-async-context).
 * We don't need a full AsyncContext adapter here, just having `.get()` is enough
 */
export function createLocalRequestContext(): RunnableBuiltinRequestContext {
  const storage = createAsyncLocalStorage<BuiltinRequestContextValue>();
  return {
    get: () => storage.getStore(),
    run: (value, callback) => storage.run(value, callback),
  };
}
