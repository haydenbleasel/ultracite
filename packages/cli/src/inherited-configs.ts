import { readFileSync } from "node:fs";
import path from "node:path";

import { readModuleImports } from "./linters/config-module";

/**
 * The linter configs a config imports by relative path. A workspace's config
 * written by `init` imports the root's this way and spreads or extends it.
 * `names` are the names the linter's configs go by.
 */
export const importedConfigs = (
  configPath: string,
  source: string,
  names: readonly string[]
): string[] =>
  (readModuleImports(source) ?? []).flatMap((entry) =>
    !entry.typeOnly &&
    entry.source.startsWith(".") &&
    names.includes(path.basename(entry.source))
      ? [path.resolve(path.dirname(configPath), entry.source)]
      : []
  );

export interface LinterConfig {
  path: string;
  source: string;
}

/**
 * A linter config and every one it imports, itself first and the config the
 * others come from, usually the root's, last. One that can't be read is left
 * out.
 */
export const readInheritedConfigs = (
  configPath: string,
  names: readonly string[]
): LinterConfig[] => {
  const configs: LinterConfig[] = [];
  const paths = new Set([configPath]);

  // A Set visits what's added to it on the way, and each config once, even in
  // a cycle of imports.
  for (const file of paths) {
    let source: string;

    try {
      source = readFileSync(file, "utf-8");
    } catch {
      continue;
    }

    configs.push({ path: file, source });

    for (const imported of importedConfigs(file, source, names)) {
      paths.add(imported);
    }
  }

  return configs;
};
