import { readFile, rm } from "node:fs/promises";

import { log } from "@clack/prompts";

import { readPackageJsonSync } from "../schemas";
import {
  canHoldEsmConfig,
  editPackageJson,
  findRootConfig,
  stylelintConfigNames,
  writeProjectFile,
} from "../utils";

const packageJsonPath = "./package.json";

const defaultConfigPath = "./stylelint.config.mjs";

const ULTRACITE_STYLELINT = "ultracite/stylelint";

// Stylelint reads the "stylelint" key in package.json before any config file.
const getStylelintConfigPath = (): string | null =>
  readPackageJsonSync(packageJsonPath)?.stylelint === undefined
    ? findRootConfig(stylelintConfigNames)
    : packageJsonPath;

// A spread, because ESLint's core preset flags the other ways to hand on
// Ultracite's config: `export { default } from` is a barrel file
// (unicorn/no-barrel-files), and importing it to `export default` it as is
// breaks unicorn/prefer-export-from. Extending it (`extends:
// ["ultracite/stylelint"]`) would resolve its ignoreFiles from
// node_modules/ultracite, so they'd stop matching the project's files.
const generateStylelintConfig =
  (): string => `import config from "ultracite/stylelint";

export default { ...config };
`;

// What versions before 8 wrote, which the ESLint core preset reports as a
// barrel file. Re-running init replaces it, and any other config that uses
// Ultracite's is left as it is.
const LEGACY_GENERATED_CONFIG =
  'export { default } from "ultracite/stylelint";';

const warnReplaced = (source: string, target: string): void => {
  log.warn(
    `Replaced ${source} with ${target}, which uses Ultracite's Stylelint config. Its previous settings were not carried over; recover anything you need from version control.`
  );
};

export const stylelint = {
  create: async () => {
    const config = generateStylelintConfig();
    await writeProjectFile(defaultConfigPath, config);
  },
  exists: () => {
    const path = getStylelintConfigPath();

    return path !== null;
  },
  // A config that already uses Ultracite's (it re-exports or extends
  // ultracite/stylelint, perhaps with overrides of its own) is left as it is:
  // the generated config holds nothing it could be missing. The one exception
  // is the exact config earlier versions generated.
  /** Resolves to whether it wrote the config. */
  update: async (): Promise<boolean> => {
    const existingPath = getStylelintConfigPath() ?? defaultConfigPath;

    if (existingPath === packageJsonPath) {
      const existing = readPackageJsonSync(packageJsonPath)?.stylelint;

      if (JSON.stringify(existing).includes(ULTRACITE_STYLELINT)) {
        return false;
      }

      // Stylelint reads the package.json key before any config file, so the
      // new file only takes effect once the key is gone.
      await writeProjectFile(defaultConfigPath, generateStylelintConfig());
      await editPackageJson((manifest) => {
        delete manifest.stylelint;

        return true;
      });
      warnReplaced(
        'the "stylelint" key in package.json',
        defaultConfigPath.slice(2)
      );

      return true;
    }

    const contents = await readFile(existingPath, "utf-8");

    if (contents.trim() === LEGACY_GENERATED_CONFIG) {
      await writeProjectFile(existingPath, generateStylelintConfig());

      return true;
    }

    if (contents.includes(ULTRACITE_STYLELINT)) {
      return false;
    }

    // Only overwrite a config file that can hold the generated ESM module;
    // JSON/YAML/CJS configs get the default .mjs file instead, and the stale
    // file is removed so Stylelint's config resolution doesn't keep picking
    // it up over the new one.
    const targetPath = canHoldEsmConfig(existingPath)
      ? existingPath
      : defaultConfigPath;

    await writeProjectFile(targetPath, generateStylelintConfig());

    if (existingPath !== targetPath) {
      await rm(existingPath, { force: true });
    }

    warnReplaced(existingPath.slice(2), targetPath.slice(2));

    return true;
  },
};
