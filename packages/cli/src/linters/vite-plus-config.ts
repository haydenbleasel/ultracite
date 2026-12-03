import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { any as findUpAny } from "empathic/find";
import { findWorkspacesRoot } from "find-workspaces";

import { readPackageJsonSync } from "../schemas";
import {
  arrayEntries,
  identifierName,
  objectEntries,
  objectExpression,
  parseConfigModule,
} from "./config-module";
import type { ConfigEntry, ConfigModule, ConfigObject } from "./config-module";

export const VITE_CONFIG = "vite.config.ts";

const viteConfigNames = [
  "vite.config.js",
  "vite.config.mjs",
  VITE_CONFIG,
  "vite.config.cjs",
  "vite.config.mts",
  "vite.config.cts",
];

export const viteConfigFile = (dir: string): string | null =>
  findUpAny(viteConfigNames, { cwd: dir, last: dir }) ?? null;

export const VITE_PLUS = "vite-plus";
export const OXFMT_PRESET = "ultracite/oxfmt";
export const OXLINT_CORE_PRESET = "ultracite/oxlint/core";

export const vitePlusWorkspaceRoot = (cwd: string): string | null => {
  const workspace = findWorkspacesRoot(cwd)?.location;
  const pnpm = findUpAny(["pnpm-workspace.yaml"], { cwd });
  const pnpmRoot = pnpm ? path.dirname(pnpm) : null;

  if (pnpmRoot && (!workspace || pnpmRoot.length >= workspace.length)) {
    return pnpmRoot;
  }

  return workspace ? path.resolve(workspace) : null;
};

export const declaresVitePlus = (dir: string): boolean => {
  const manifest = readPackageJsonSync(path.join(dir, "package.json"));

  return Boolean(
    manifest?.devDependencies?.[VITE_PLUS] ??
    manifest?.dependencies?.[VITE_PLUS]
  );
};

export const presetAliases = (module: ConfigModule, source: string): string[] =>
  module.imports.flatMap((entry) =>
    !entry.typeOnly && entry.source === source && entry.defaultLocal
      ? [entry.defaultLocal]
      : []
  );

interface StaticViteConfig {
  fmt: ConfigEntry | undefined;
  lint: ConfigEntry | undefined;
  module: ConfigModule;
  object: ConfigObject;
}

export const readViteConfig = (
  source: string,
  readCallbacks = false
): StaticViteConfig | null => {
  const parsed = parseConfigModule(source, { readCallbacks });

  if (parsed.kind !== "module" || !parsed.module.object) {
    return null;
  }

  const { module } = parsed;

  const supported =
    module.callee === null ||
    module.imports.some(
      (entry) =>
        !entry.typeOnly &&
        (entry.source === VITE_PLUS || entry.source === "vite") &&
        (entry.namedSpecifiers.some(
          ({ imported, local }) =>
            imported === "defineConfig" && local === module.callee
        ) ||
          (entry.namespaceLocal !== null &&
            module.callee === `${entry.namespaceLocal}.defineConfig`))
    );

  if (!supported) {
    return null;
  }

  const lint = module.entries.find(({ key }) => key === "lint");
  const fmt = module.entries.find(({ key }) => key === "fmt");

  return { fmt, lint, module, object: parsed.module.object };
};

export const vitePlusLintConfig = (source: string): ConfigModule | null => {
  const config = readViteConfig(source, true);
  const lint = objectExpression(config?.lint?.value ?? null);

  return config && lint
    ? { ...config.module, ...objectEntries(source, lint) }
    : null;
};

export const vitePlusPresetUsage = (source: string) => {
  const config = readViteConfig(source, true);

  if (!config) {
    return null;
  }

  const { fmt, lint, module } = config;

  const lintObject = objectExpression(lint?.value ?? null);

  const lintEntries = lintObject
    ? objectEntries(source, lintObject).entries
    : [];

  const fmtObject = objectExpression(fmt?.value ?? null);
  const fmtEntries = fmtObject ? objectEntries(source, fmtObject).entries : [];
  const extendsValue = lintEntries.find(({ key }) => key === "extends")?.value;
  const coreImports = presetAliases(module, OXLINT_CORE_PRESET);
  const fmtImports = presetAliases(module, OXFMT_PRESET);

  const lintUsesPreset = arrayEntries(source, extendsValue ?? null)?.some(
    (entry) =>
      entry.identifier !== null && coreImports.includes(entry.identifier)
  );

  const fmtIdentifier = identifierName(fmt?.value ?? null);

  return {
    fmt:
      (fmtIdentifier !== null && fmtImports.includes(fmtIdentifier)) ||
      fmtEntries.some(
        ({ spreadOf }) => spreadOf !== null && fmtImports.includes(spreadOf)
      ),
    lint: lintUsesPreset ?? false,
  };
};

export interface VitePlusSetup {
  configPath: string;
  dir: string;
  fmt: boolean;
  lint: boolean;
}

export const detectVitePlus = (
  startDir = process.cwd()
): VitePlusSetup | null => {
  const nearest = findUpAny(viteConfigNames, { cwd: startDir });

  if (!nearest) {
    return null;
  }

  const workspace = vitePlusWorkspaceRoot(startDir);
  const configPath = workspace ? viteConfigFile(workspace) : nearest;

  if (!configPath) {
    return null;
  }

  const dir = path.dirname(configPath);

  if (!declaresVitePlus(dir)) {
    return null;
  }

  try {
    const presets = vitePlusPresetUsage(readFileSync(configPath, "utf-8"));

    return presets && (presets.lint || presets.fmt)
      ? { configPath, dir, ...presets }
      : null;
  } catch {
    return null;
  }
};
