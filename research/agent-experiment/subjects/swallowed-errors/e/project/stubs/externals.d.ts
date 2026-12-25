// Stub: types for two packages.
declare module "lightningcss" {
  export interface Warning {
    message: string;
    type: string;
    loc: { filename: string; line: number; column: number };
  }
  export interface TransformAttributeResult {
    code: Uint8Array;
    warnings: Warning[];
  }
  export interface TransformResult {
    code: Uint8Array;
    map: Uint8Array | void;
    warnings: Warning[];
  }
  export function transformStyleAttribute(options: {
    filename: string;
    code: Uint8Array;
    targets?: Record<string, number>;
    minify?: boolean;
    analyzeDependencies?: boolean;
  }): TransformAttributeResult;
  export function bundleAsync(options: {
    filename: string;
    projectRoot?: string;
    targets?: Record<string, number>;
    errorRecovery?: boolean;
    minify?: boolean;
    sourceMap?: boolean;
    resolver?: { read?: (file: string) => string | Promise<string> };
  }): Promise<TransformResult>;
}

declare module "picocolors" {
  const colors: { yellow(text: string): string };
  export default colors;
}
