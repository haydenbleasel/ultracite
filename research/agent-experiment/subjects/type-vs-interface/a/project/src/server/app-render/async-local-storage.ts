// Stub: stands in for the module the copied code imports, typed where the copied code reads it.
export declare function createAsyncLocalStorage<Store extends {}>(): {
  getStore: () => Store | undefined;
  run: <R>(store: Store, callback: () => R) => R;
};
