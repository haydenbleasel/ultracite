import { agents } from "./agents";
import { editors } from "./editors";
import type { HooksConfig } from "./types";

export interface HookIntegration {
  /** IDs the host had before a rename, which `--hooks` still accepts. */
  aliases?: string[];
  hooks: HooksConfig;
  id: string;
  name: string;
}

export const hooks: HookIntegration[] = [...editors, ...agents].flatMap(
  ({ aliases, hooks: config, id, name }) =>
    config ? [{ aliases, hooks: config, id, name }] : []
);
