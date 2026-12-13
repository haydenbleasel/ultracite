// An alias in `declare global` with a name nothing else declares.
declare global {
  type AppEnv = { mode: "development" | "production" };
}

export {};
