// Stub: the class the copied file imports, cut down.
import type { ResolvedConfig } from './config'

export class PartialEnvironment {
  constructor(
    readonly name: string,
    readonly config: ResolvedConfig,
    readonly logger: { warn(message: string): void },
  ) {}
}
