export interface Diagnostic {
  column: number;
  /** The file doesn't parse, so no rule could run on it. */
  fatal?: boolean;
  file: string;
  help?: string;
  line: number;
  message: string;
  /** The linter's original diagnostic object, preserved for the handoff file. */
  raw: unknown;
  rule: string;
  severity: string;
  url?: string;
}

export interface LinterAdapter {
  /**
   * Run the linter's autofix pass with piped output and return the
   * diagnostics that remain unfixed.
   */
  fixAndCollect: (files: string[], passthrough: string[]) => Diagnostic[];
  name: string;
  /**
   * Lint without fixing or formatting, and return what is reported. Biome has
   * none: only a linter that can load SonarJS needs it.
   */
  report?: (files: string[], passthrough: string[]) => Diagnostic[];
  retryFormatting?: (files: string[], passthrough: string[]) => void;
  /** Re-run the fix pass on a single file and return what still remains. */
  verify: (file: string, passthrough: string[]) => Diagnostic[];
}
