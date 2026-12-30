import process from "node:process";

import { log } from "@clack/prompts";
import { Command, Option } from "commander";

import packageJson from "../package.json" with { type: "json" };
import { check } from "./commands/check";
import { DOCTOR_FAILED, doctor } from "./commands/doctor";
import { fix } from "./commands/fix";
import { upgrade } from "./commands/upgrade";
import { UltraciteSetupError } from "./config-resolution";
import { options } from "./data/options";
import { oxlintJsPlugins } from "./dependencies";
import { readHook } from "./hook-input";
import { initialize } from "./initialize";
import {
  extractAgentFlags,
  extractHookFlag,
  splitLinterArgs,
} from "./linter-args";
import type { FixAgent } from "./linter-args";
import { supportedPackageManagers } from "./package-manager";
import { LinterExitError } from "./run-command";

type CommandWithRawArgs = Command & { rawArgs?: string[] };

// `check`/`fix` declare no parsed options of their own beyond these; unknown
// flags pass through to the underlying linter via the raw argv.
type CheckCommandOptions = Record<string, never>;

interface FixCommandOptions {
  claude?: boolean;
  codex?: boolean;
  hook?: boolean;
}

interface UpgradeCommandOptions {
  claude?: boolean;
  codex?: boolean;
  pm?: string;
  skipSelf?: boolean;
  version?: string;
}

const isCI = (): boolean => process.env.CI === "true" || process.env.CI === "1";

const program = new Command();

// SAFETY: commander doesn't type `rawArgs`, but it stores the argv it parsed
// on the invoked subcommand's parent `Command`; when present it is a string[].
const getRawArgs = (command: Command): string[] | undefined =>
  (command.parent as CommandWithRawArgs | null | undefined)?.rawArgs;

program
  .name("ultracite")
  .version(packageJson.version, "-v, --version")
  .description(packageJson.description)
  // Program options only before a subcommand, so `upgrade --version 7` is
  // the upgrade's own option rather than the CLI printing its version.
  .enablePositionalOptions();

program
  .command("init")
  .description("Initialize Ultracite in the current directory")
  .option(
    "--pm <pm>",
    `Package manager to use (${supportedPackageManagers.join(", ")})`
  )
  .option(
    "--linter <linter>",
    `Linter to use (${options.initLinters.join(", ")}; vite-plus adds the Oxlint and Oxfmt presets to an existing Vite+ config)`
  )
  .option(
    "--editors <editors...>",
    "Editors to configure (use universal for .vscode/settings.json)"
  )
  .option(
    "--agents <agents...>",
    "Agents to enable (use universal for AGENTS.md)"
  )
  .option(
    "--hooks <hooks...>",
    `Agent hooks to enable (${options.hooks.join(", ")})`
  )
  .option(
    "--frameworks <frameworks...>",
    `Frameworks being used (${options.frameworks.join(", ")})`
  )
  .option(
    "--workspace-framework <path=framework...>",
    "Frameworks for one workspace only, as <path>=<framework> (e.g. apps/web=react)"
  )
  .option(
    "--integrations <integrations...>",
    `Integrations to enable (${options.integrations.join(", ")})`
  )
  .option("--install-skill", "Install the reusable Ultracite skill after setup")
  .option(
    "--js-plugins <plugins...>",
    `Oxlint JS plugins to enable (${oxlintJsPlugins.join(", ")})`
  )
  .option(
    "--type-aware",
    "Enable type-aware linting and the strictNullChecks it needs (ESLint and Biome: add the type-aware preset; Oxlint: install oxlint-tsgolint and turn it on; Bun: turn it on)"
  )
  .option("--skip-install", "Skip installing dependencies")
  .option(
    "-y, --yes",
    "Use the defaults for every question no flag answers, without prompting"
  )
  .option("--quiet", "Only print warnings and errors")
  .action(async (opts) => {
    await initialize({
      agents: opts.agents,
      editors: opts.editors,
      frameworks: opts.frameworks,
      hooks: opts.hooks,
      installSkill: opts.installSkill,
      integrations: opts.integrations,
      "js-plugins": opts.jsPlugins,
      linter: opts.linter,
      pm: opts.pm,
      quiet: opts.quiet,
      skipInstall: opts.skipInstall,
      "type-aware": opts.typeAware,
      "workspace-framework": opts.workspaceFramework,
      // Nobody can answer a prompt in CI or without a terminal, so init
      // takes the defaults there instead of waiting for input.
      yes: opts.yes ?? (isCI() || !process.stdin.isTTY),
    });
  });

program
  .command("check")
  .argument("[files...]", "Files to check")
  .description(
    "Run linter without fixing files. Unknown options are passed to the underlying linter."
  )
  .allowUnknownOption()
  .action(
    async (args: string[], _opts: CheckCommandOptions, command: Command) => {
      const { files, passthrough } = splitLinterArgs({
        commandName: "check",
        parsedArgs: args,
        rawArgs: getRawArgs(command),
      });

      await check(files, passthrough);
    }
  );

program
  .command("fix")
  .argument("[files...]", "Files to fix")
  .description(
    "Run linter and fix files. Unknown options are passed to the underlying linter."
  )
  .option(
    "--claude",
    "Fix remaining issues with the Claude Code CLI (disabled with SonarJS)"
  )
  .option(
    "--codex",
    "Fix remaining issues with the Codex CLI (disabled with SonarJS)"
  )
  .option(
    "--hook",
    "Fix only the file an agent hook payload on stdin names (used by agent hooks)"
  )
  .allowUnknownOption()
  .action(
    async (args: string[], _opts: FixCommandOptions, command: Command) => {
      const split = splitLinterArgs({
        commandName: "fix",
        parsedArgs: args,
        rawArgs: getRawArgs(command),
      });

      const agentFlags = extractAgentFlags(split.passthrough);
      const { hook, passthrough } = extractHookFlag(agentFlags.passthrough);
      const { agent } = agentFlags;

      if (hook) {
        const { report, targets } = await readHook({
          targets: split.files,
        });

        // The agent edited a file outside the project or the command's own
        // targets, or one that is gone, or the payload names no file.
        if (targets?.length === 0) {
          return;
        }

        await fix(targets ?? split.files, passthrough, {
          agent,
          hook: true,
          report,
        });

        return;
      }

      await fix(split.files, passthrough, { agent });
    }
  );

program
  .command("doctor")
  .description("Verify your Ultracite setup")
  .action(async () => {
    await doctor();
  });

program
  .command("upgrade")
  .description(
    "Update Ultracite and sync your linter toolchain to the versions it supports"
  )
  .option(
    "--version <version>",
    "Release to upgrade to, such as 7 or 7.12.4 (default: latest)"
  )
  .addOption(
    new Option(
      "--claude",
      "Apply the upgrade guides with the Claude Code CLI"
    ).conflicts("codex")
  )
  .option("--codex", "Apply the upgrade guides with the Codex CLI")
  .option("--pm <pm>", "Package manager to use")
  .addOption(
    // Internal: set when a newly installed CLI is re-invoked to finish the
    // upgrade with its own toolchain pins.
    new Option("--skip-self", "Skip updating the ultracite package").hideHelp()
  )
  .action(async (opts: UpgradeCommandOptions) => {
    let agent: FixAgent | undefined;

    if (opts.claude) {
      agent = "claude";
    } else if (opts.codex) {
      agent = "codex";
    }

    process.exitCode = await upgrade({
      agent,
      pm: opts.pm,
      skipSelf: opts.skipSelf,
      version: opts.version,
    });
  });

// `process.exit` drops what a pipe hasn't taken yet, which on Node.js is all
// but the first 64 KB of a long report. An empty write calls back once
// everything before it is out. Setting `process.exitCode` alone isn't enough:
// a spinner an error interrupted keeps the process alive.
const exitWith = (code: number): void => {
  process.stdout.write("", () => {
    process.stderr.write("", () => {
      process.exit(code);
    });
  });
};

if (!process.env.ULTRACITE_TEST) {
  try {
    await program.parseAsync();
  } catch (error: unknown) {
    if (error instanceof LinterExitError) {
      exitWith(error.exitCode);
    } else if (error instanceof UltraciteSetupError) {
      log.error(error.message);
      exitWith(1);
    } else if (error instanceof Error && error.message === DOCTOR_FAILED) {
      exitWith(1);
    } else {
      throw error;
    }
  }
}

export { program };
