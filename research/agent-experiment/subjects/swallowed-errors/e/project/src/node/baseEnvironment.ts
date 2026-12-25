// Stub: one class from packages/vite/src/node/baseEnvironment.ts.
import type { ResolvedConfig } from "./config";

export class PartialEnvironment {
  constructor(
    readonly name: string,
    readonly config: ResolvedConfig,
    readonly logger: { warn(message: string): void }
  ) {}
}
