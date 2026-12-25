import path from "node:path";
import process from "node:process";

import { intro, log, outro, spinner } from "@clack/prompts";
import { addDevDependency, detectPackageManager } from "nypm";
import type { PackageManager } from "nypm";
import { gtr, lt, valid, validRange } from "semver";

import packageJson from "../../package.json" with { type: "json" };
import { agentAdapters, assertAgentAvailable } from "../agent-fix/agents";
import {
  findInstalledPackage,
  UltraciteSetupError,
  detectToolchain,
} from "../config-resolution";
import type { InstalledPackage } from "../config-resolution";
import {
  getConfiguredEslintFrameworks,
  getConfiguredOxlintJsPlugins,
} from "../configured-plugins";
import {
  biomeVersion,
  eslintCoreDevDependencies,
  eslintFrameworkDevDependencies,
  eslintPeerOverridesFor,
  isOxlintNpmJsPlugin,
  OXLINT_TOOLCHAIN_DEV_DEPENDENCIES,
  oxfmtFrameworkDevDependencies,
  oxlintJsPluginDevDependencies,
  oxlintJsPlugins,
  typescriptPeerOverridesFor,
} from "../dependencies";
import type { FixAgent } from "../linter-args";
import { addMissingBiomeJsxRuntime } from "../linters/biome";
import { addMissingOxlintEnv } from "../linters/oxlint";
import type { VitePlusSetup } from "../linters/vite-plus-config";
import {
  getRootInstallOptions,
  installFailedError,
  normalizePackageManager,
  resolveRequestedPackageManager,
} from "../package-manager";
import { readPackageJson } from "../schemas";
import { spawnSync } from "../spawn-sync";
import { migrateWithAgent } from "../upgrade-agent";
import { findPendingGuides } from "../upgrade-guides";
import type { UpgradeGuide } from "../upgrade-guides";
import {
  addEslintPeerOverrides,
  addTypescriptPeerOverrides,
  exists,
  findStandaloneLinterConfig,
} from "../utils";
import type { Linter } from "../utils";
import { DOCTOR_FAILED, reportDiagnostics, runDiagnostics } from "./doctor";

const PACKAGE_NAME = "ultracite";
const REPOSITORY_URL = "https://github.com/haydenbleasel/ultracite";
const RELEASES_URL = `${REPOSITORY_URL}/releases`;
const UPGRADE_COMPLETE = "Upgrade complete";

export interface UpgradeOptions {
  /** The coding agent to apply the upgrade guides with, if any. */
  agent?: FixAgent;
  pm?: string;
  /**
   * Sync the toolchain against this CLI's pins without touching the
   * `ultracite` package itself. Set by the hand-off below, when a freshly
   * installed CLI is re-invoked to finish the upgrade with its own pins.
   */
  skipSelf?: boolean;
  /**
   * The release to upgrade to: `latest` (the default), a dist-tag, or a
   * version or major such as `7` or `7.12.4`.
   */
  version?: string;
}

// A dist-tag or a (partial) version, which is all `ultracite@<spec>` takes
// here; anything else could reach the package manager as another argument.
const VERSION_SPEC_RE =
  /^(?:[a-z][a-z0-9-]*|\d+(?:\.\d+){0,2}(?:-[0-9a-z.-]+)?)$/iu;

const assertVersionSpec = (version: string): void => {
  if (!VERSION_SPEC_RE.test(version)) {
    throw new UltraciteSetupError(
      `\`${version}\` isn't a version. Pass a release such as \`--version 7\` or \`--version 7.12.4\`, or a dist-tag such as \`latest\`.`
    );
  }
};

// The first major whose `upgrade` takes --claude and --codex. The hand-off
// passes the flag on to the release it installs, and older ones reject it.
const FIRST_AGENT_UPGRADE_MAJOR = 8;
const VERSION_MAJOR_RE = /^v?(?<major>\d+)/u;

const assertAgentUpgradeSupported = (
  version: string,
  agent: FixAgent | undefined
): void => {
  const major = VERSION_MAJOR_RE.exec(version)?.groups?.major;

  if (agent && major && Number(major) < FIRST_AGENT_UPGRADE_MAJOR) {
    throw new UltraciteSetupError(
      `\`--${agent}\` needs Ultracite ${FIRST_AGENT_UPGRADE_MAJOR} or later, since earlier releases can't hand the upgrade to an agent. Drop \`--${agent}\` to install ${version}, or upgrade to ${FIRST_AGENT_UPGRADE_MAJOR} or later.`
    );
  }
};

// The release that added `upgrade`. The hand-off runs the installed
// release's own `upgrade`, which anything older doesn't have.
const FIRST_UPGRADE_VERSION = "7.11.0";

// Fail before installing a release the hand-off can't run, rather than
// leave it installed next to a toolchain nothing synced.
const assertUpgradeSupported = (version: string): void => {
  const range = validRange(version);

  if (range && gtr(FIRST_UPGRADE_VERSION, range)) {
    throw new UltraciteSetupError(
      `\`ultracite upgrade\` can't move to ${version}: releases before ${FIRST_UPGRADE_VERSION} have no \`upgrade\` command to sync the toolchain with. Install it with your package manager instead, along with the linter versions its release notes name.`
    );
  }
};

type InstallOptions = Parameters<typeof addDevDependency>[1];

type Spinner = ReturnType<typeof spinner>;

/** Installs the packages, stopping the spinner and explaining a failure. */
const installPackages = async (
  packages: string[],
  installOptions: InstallOptions,
  packageManager: PackageManager,
  s: Spinner
): Promise<void> => {
  try {
    await addDevDependency(packages, installOptions);
  } catch (error) {
    s.error("Install failed.");
    throw installFailedError(
      error instanceof Error ? error.message : String(error),
      packageManager,
      "ultracite upgrade"
    );
  }
};

const resolvePackageManager = async (
  requested?: string
): Promise<PackageManager> => {
  if (requested) {
    return await resolveRequestedPackageManager(requested);
  }

  const detected = await detectPackageManager(process.cwd());

  if (!detected) {
    throw new UltraciteSetupError(
      "No package manager detected. Pass one with `--pm` (e.g. `ultracite upgrade --pm npm`)."
    );
  }

  for (const warning of detected.warnings ?? []) {
    log.warn(warning);
  }

  log.info(`Using ${detected.name} (detected from the project)`);

  return normalizePackageManager(detected);
};

const collectProjectDependencyNames = async (
  manifest?: string
): Promise<Set<string>> => {
  const pkg = await readPackageJson(manifest);

  return new Set([
    ...Object.keys(pkg?.dependencies ?? {}),
    ...Object.keys(pkg?.devDependencies ?? {}),
  ]);
};

/** Pins the packages the project already has, leaving the rest out. */
const pinInstalled = (
  packages: Map<string, string>,
  candidates: Iterable<[string, string]>,
  projectDependencies: ReadonlySet<string>
): void => {
  for (const [name, version] of candidates) {
    if (projectDependencies.has(name)) {
      packages.set(name, version);
    }
  }
};

/** Pins the JS plugins the project uses, with what each one requires. */
const pinJsPlugins = (
  packages: Map<string, string>,
  projectDependencies: ReadonlySet<string>
): void => {
  for (const jsPlugin of oxlintJsPlugins.filter(isOxlintNpmJsPlugin)) {
    if (projectDependencies.has(jsPlugin)) {
      for (const [name, version] of Object.entries(
        oxlintJsPluginDevDependencies(jsPlugin)
      )) {
        packages.set(name, version);
      }
    }
  }
};

/**
 * The `name@version` specs to (re)install for a toolchain: everything the
 * preset requires — including packages newer presets added — plus the
 * optional extras (framework plugins, JS plugins, type-aware support) the
 * project already uses, all at the versions this release pins. Extras the
 * project never opted into are left alone.
 */
export const getToolchainPackages = (
  linter: Linter,
  projectDependencies: ReadonlySet<string>,
  configuredFrameworks: ReadonlySet<string> = new Set(),
  vitePlus = false
): string[] => {
  const packages = new Map<string, string>();

  switch (linter) {
    case "biome": {
      packages.set("@biomejs/biome", biomeVersion);
      break;
    }

    case "eslint": {
      for (const [name, version] of Object.entries(eslintCoreDevDependencies)) {
        packages.set(name, version);
      }

      for (const [framework, dependencies] of Object.entries(
        eslintFrameworkDevDependencies
      )) {
        const configured = configuredFrameworks.has(framework);

        for (const [name, version] of Object.entries(dependencies)) {
          // storybook is here only as the peer of eslint-plugin-storybook. A
          // project that has it is a project that uses Storybook, not one
          // that lints with the plugin, so it is reinstalled only alongside
          // the plugin.
          const inUse =
            name === "storybook"
              ? projectDependencies.has("eslint-plugin-storybook")
              : projectDependencies.has(name);

          if (configured || inUse) {
            packages.set(name, version);
          }
        }
      }

      break;
    }

    case "oxlint": {
      // Mirrors init: the ranges this release was verified against. Vite+
      // bundles Oxlint and oxfmt, so there only the ones the project declares
      // itself are kept in step.
      for (const [name, version] of Object.entries(
        OXLINT_TOOLCHAIN_DEV_DEPENDENCIES
      )) {
        if (
          projectDependencies.has(name) ||
          (!vitePlus && name !== "oxlint-tsgolint")
        ) {
          packages.set(name, version);
        }
      }

      pinJsPlugins(packages, projectDependencies);
      pinInstalled(
        packages,
        Object.values(oxfmtFrameworkDevDependencies).flatMap((dependencies) =>
          Object.entries(dependencies ?? {})
        ),
        projectDependencies
      );

      break;
    }

    case "bun": {
      // Bun itself isn't an npm dependency. oxlint, oxfmt and
      // oxlint-tsgolint are there only for the editor extensions, so
      // they're refreshed when the project has them, like the JS plugins
      // Bun runs.
      pinInstalled(
        packages,
        Object.entries(OXLINT_TOOLCHAIN_DEV_DEPENDENCIES),
        projectDependencies
      );
      pinJsPlugins(packages, projectDependencies);

      break;
    }

    default: {
      break;
    }
  }

  return [...packages].map(([name, version]) => `${name}@${version}`);
};

const resolveInstalledBin = (installed: InstalledPackage): string | null => {
  const relativeBin = installed.manifest.bin?.[PACKAGE_NAME];

  if (!relativeBin) {
    return null;
  }

  const binPath = path.join(installed.dir, relativeBin);

  return exists(binPath) ? binPath : null;
};

const compareUrl = (previous: string, current: string): string =>
  `${REPOSITORY_URL}/compare/${PACKAGE_NAME}@${previous}...${PACKAGE_NAME}@${current}`;

/**
 * Install the requested Ultracite release. Returns the installed package when
 * a different CLI than the running one landed, so the caller can hand off to
 * it.
 */
const updateSelf = async (
  installOptions: InstallOptions,
  packageManager: PackageManager,
  version: string
): Promise<InstalledPackage | null> => {
  const cwd = installOptions?.cwd;
  const previous = findInstalledPackage(PACKAGE_NAME, cwd)?.manifest.version;

  const s = spinner();
  s.start(
    version === "latest"
      ? "Updating Ultracite to the latest release..."
      : `Updating Ultracite to ${version}...`
  );
  await installPackages(
    [`${PACKAGE_NAME}@${version}`],
    installOptions,
    packageManager,
    s
  );

  const installed = findInstalledPackage(PACKAGE_NAME, cwd);
  const current = installed?.manifest.version;

  if (!current) {
    s.stop("Ultracite updated.");

    return null;
  }

  if (previous === current) {
    s.stop(`Ultracite is already on ${current}.`);
  } else {
    s.stop(`Ultracite ${previous ?? "(not installed)"} → ${current}`);
    log.info(
      previous
        ? `Release notes: ${compareUrl(previous, current)}`
        : `Release notes: ${RELEASES_URL}`
    );
  }

  return installed && current !== packageJson.version ? installed : null;
};

/**
 * Re-invoke the freshly installed CLI so the toolchain is synced against the
 * pins that ship with *that* release rather than the ones baked into this
 * (older) copy. Returns its exit code, or null when it couldn't be run.
 */
const handOffToInstalled = (
  installed: InstalledPackage,
  requestedPackageManager: string | undefined,
  agent: FixAgent | undefined,
  cwd?: string
): number | null => {
  const bin = resolveInstalledBin(installed);

  if (!bin) {
    return null;
  }

  const { version } = installed.manifest;

  // A dist-tag can resolve to a release too old to have `upgrade`.
  const installedVersion = valid(version);

  if (installedVersion && lt(installedVersion, FIRST_UPGRADE_VERSION)) {
    log.warn(
      `Ultracite ${version} has no \`upgrade\` command, so your linter was left at the version it had. Install the linter versions its release notes name.`
    );

    return 0;
  }

  log.info(`Handing off to Ultracite ${version} to sync the toolchain...`);

  // Forward --pm only when the user passed it. Otherwise the new CLI
  // detects the package manager itself, with the details (like the Yarn
  // major version) a bare name would lose.
  const result = spawnSync(
    process.execPath,
    [
      bin,
      "upgrade",
      "--skip-self",
      ...(requestedPackageManager ? ["--pm", requestedPackageManager] : []),
      ...(agent ? [`--${agent}`] : []),
    ],
    cwd ? { cwd, stdio: "inherit" } : { stdio: "inherit" }
  );

  if (result.error) {
    log.warn(`Could not run the installed Ultracite: ${result.error.message}`);

    return null;
  }

  // The hand-off printed its own diagnostics; just carry its exit code.
  return result.status ?? 1;
};

// npm rejects packages whose peer range hasn't caught up with ESLint 10 or
// TypeScript 7, and it checks the whole tree on every install, so the project
// overrides their peer before anything is installed.
const overridePeers = async (
  packageManager: PackageManager,
  specs: Iterable<string>
): Promise<void> => {
  if (packageManager.name === "npm") {
    await addEslintPeerOverrides(eslintPeerOverridesFor([...specs]));
    await addTypescriptPeerOverrides(typescriptPeerOverridesFor([...specs]));
  }
};

const syncToolchain = async (
  linter: Linter,
  installOptions: InstallOptions,
  packageManager: PackageManager,
  vitePlus?: VitePlusSetup
): Promise<void> => {
  // A JS plugin the Oxlint config loads counts as used even when package.json
  // doesn't list it (another package or a monorepo root brought it in), so
  // upgrade reinstalls every plugin doctor checks.
  const projectDependencies = await collectProjectDependencyNames(
    vitePlus ? path.join(vitePlus.dir, "package.json") : undefined
  );

  if (linter === "oxlint" || linter === "bun") {
    for (const plugin of vitePlus
      ? getConfiguredOxlintJsPlugins(vitePlus)
      : getConfiguredOxlintJsPlugins()) {
      projectDependencies.add(plugin);
    }
  }

  const packages = getToolchainPackages(
    linter,
    projectDependencies,
    linter === "eslint" ? getConfiguredEslintFrameworks() : new Set(),
    Boolean(vitePlus)
  );

  // A Bun or Vite+ project may have no toolchain packages at all.
  if (packages.length === 0) {
    return;
  }

  await overridePeers(packageManager, packages);

  const s = spinner();
  s.start(
    `Syncing the ${linter} toolchain with Ultracite ${packageJson.version}...`
  );
  await installPackages(packages, installOptions, packageManager, s);
  s.stop(`Installed ${packages.join(", ")}`);
};

/** Where to read a guide: the copy the installed package ships, or GitHub. */
const guideLocation = (guide: UpgradeGuide): string => {
  const installed = findInstalledPackage(PACKAGE_NAME);
  const local = installed ? path.join(installed.dir, guide.path) : null;

  return local && exists(local)
    ? path.relative(process.cwd(), local)
    : `${REPOSITORY_URL}/blob/main/${guide.path}`;
};

const listGuides = (guides: UpgradeGuide[]): string =>
  guides
    .map((guide) => `v${guide.version}: ${guideLocation(guide)}`)
    .join("\n");

/**
 * Brings the project's configuration up to this release's format with the
 * upgrade guides it still needs, through the coding agent when one was
 * passed. Resolves false when an agent was asked to and changes remain.
 */
const updateConfiguration = async (
  linter: Linter,
  agent: FixAgent | undefined
): Promise<boolean> => {
  const pending = findPendingGuides();

  if (pending.length === 0) {
    log.info(
      "Configuration files are already in this release's format. If the release notes mention preset changes, re-run `ultracite init` to regenerate them."
    );

    return true;
  }

  if (!agent) {
    log.warn(
      `This project's configuration predates Ultracite v${pending.at(-1)?.version}. Run \`ultracite upgrade --claude\` or \`--codex\` to have that agent update it, or follow the guides:\n${listGuides(pending)}`
    );

    return true;
  }

  const { failure, remaining } = await migrateWithAgent(agent, {
    guides: pending,
    linter,
    version: packageJson.version,
  });

  if (remaining.length > 0) {
    log.warn(
      `${failure ?? "Some changes are still missing."} Finish them by following:\n${listGuides(remaining)}`
    );

    return false;
  }

  return true;
};

const syncStandaloneConfig = async (linter: Linter): Promise<void> => {
  // Configs init wrote before it declared `env` lint without the globals two
  // security rules depend on, and nothing fails to say so. `bun lint` reads
  // the same config and doesn't inherit `env` either.
  const envConfig =
    linter === "oxlint" || linter === "bun"
      ? await addMissingOxlintEnv({ bun: linter === "bun" })
      : null;

  if (envConfig) {
    log.info(
      `Added \`env\` to ${envConfig}. ${linter === "bun" ? "`bun lint`" : "Oxlint"} doesn't inherit it through \`extends\`, so \`no-implied-eval\` and \`no-eval\` were missing string timers and \`window.eval\`.`
    );
  }

  // Likewise a Biome config init wrote before it read the tsconfig's `jsx`:
  // under the classic runtime, `fix` deletes the React import JSX needs.
  const jsxRuntimeConfig =
    linter === "biome" ? await addMissingBiomeJsxRuntime() : null;

  if (jsxRuntimeConfig) {
    log.info(
      `Set \`javascript.jsxRuntime\` to \`reactClassic\` in ${jsxRuntimeConfig}. The tsconfig compiles JSX with the classic runtime (\`"jsx": "react"\`), and without it \`ultracite fix\` removes the React import that JSX needs.`
    );
  }
};

// A workspace package linted by a config above it takes its linter from there
// too, so the upgrade runs in the folder that has the config. Installed from
// the package, the new versions would land beside the ones that config uses.
const moveToConfigFolder = (): void => {
  const dir = findStandaloneLinterConfig()?.dir;

  if (!dir || path.relative(process.cwd(), dir) === "") {
    return;
  }

  // A Vite+ project below that config is upgraded where it is.
  if (detectToolchain().vitePlus) {
    return;
  }

  process.chdir(dir);
  log.info(`Upgrading in ${dir}, which has the linter config.`);
};

/** Runs the upgrade and resolves with the process exit code to use. */
export const upgrade = async (
  options: UpgradeOptions = {}
): Promise<number> => {
  intro(`Ultracite v${packageJson.version} Upgrade`);

  const version = options.version ?? "latest";
  assertVersionSpec(version);
  assertUpgradeSupported(version);
  assertAgentUpgradeSupported(version, options.agent);

  moveToConfigFolder();

  const { linter, vitePlus } = detectToolchain();

  if (!linter) {
    throw new UltraciteSetupError(
      "No linter configuration found. Run `ultracite init` to set up a linter before upgrading."
    );
  }

  log.info(`Detected linter: ${vitePlus ? "Vite+ (Oxlint + Oxfmt)" : linter}`);

  // Fail before installing anything rather than after.
  if (options.agent) {
    assertAgentAvailable(agentAdapters[options.agent]);
  }

  const packageManager = await resolvePackageManager(options.pm);

  const installOptions: InstallOptions = {
    corepack: false,
    silent: true,
    ...getRootInstallOptions(packageManager),
  };

  if (vitePlus) {
    installOptions.cwd = vitePlus.dir;
  }

  if (linter === "eslint") {
    await overridePeers(packageManager, await collectProjectDependencyNames());
  }

  if (!options.skipSelf) {
    const newer = await updateSelf(installOptions, packageManager, version);

    const handOffStatus = newer
      ? handOffToInstalled(newer, options.pm, options.agent, installOptions.cwd)
      : null;

    if (handOffStatus !== null) {
      return handOffStatus;
    }

    if (newer) {
      log.warn(
        `Could not locate the installed Ultracite CLI; syncing with the pins from ${packageJson.version} instead. Re-run \`ultracite upgrade\` to finish.`
      );
    }
  }

  await syncToolchain(
    linter,
    installOptions,
    packageManager,
    vitePlus ?? undefined
  );

  if (!vitePlus) {
    await syncStandaloneConfig(linter);
  }

  const configurationUpdated = await updateConfiguration(linter, options.agent);

  const { failCount } = reportDiagnostics(
    vitePlus ? runDiagnostics(linter, vitePlus) : runDiagnostics(linter)
  );

  if (failCount > 0) {
    log.error("Some checks still fail. Run `ultracite doctor` for details.");
  }

  // Either way the process exits non-zero, with the reason already logged.
  if (failCount > 0 || !configurationUpdated) {
    outro(UPGRADE_COMPLETE);
    throw new Error(DOCTOR_FAILED);
  }

  outro(UPGRADE_COMPLETE);

  return 0;
};
