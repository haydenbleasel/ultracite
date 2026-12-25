// Stub: one type from packages/vite/src/node/config.ts.
export interface ResolvedConfig {
  root: string;
  command: "build" | "serve";
  isProduction: boolean;
  build: {
    cssMinify: boolean | "lightningcss" | "esbuild";
    sourcemap: boolean | "inline" | "hidden";
  };
  css: {
    devSourcemap: boolean;
    lightningcss?: {
      targets?: Record<string, number>;
      errorRecovery?: boolean;
    };
  };
}
