import path from "node:path";
import process from "node:process";

import { parse } from "jsonc-parser";
import { z } from "zod";

import { UltraciteSetupError } from "../config-resolution";
import { isOxlintReporterArg } from "../linter-args";
import { exitOnCommandFailure, runSteps } from "../run-command";
import { spawnSync } from "../spawn-sync";
import type { SpawnSyncOptions, SpawnSyncResult } from "../spawn-sync";
import type { VitePlusSetup } from "./vite-plus-config";

const unmatched = "--no-error-on-unmatched-pattern";

const checkFlags = new Set([
  "--continue-on-error",
  "--deny-warnings",
  "--fix",
  "--fix-dangerously",
  "--no-fmt",
  "--no-lint",
  "--quiet",
  unmatched,
]);

const hasConfigFlag = (flags: string[]): boolean =>
  flags.some(
    (flag) =>
      flag === "-c" ||
      flag === "--config" ||
      flag.startsWith("--config=") ||
      flag.startsWith("-c=")
  );

export const vitePlusLintArgs = (
  setup: VitePlusSetup,
  flags: string[],
  files: string[]
): string[] => [
  "lint",
  ...(hasConfigFlag(flags) ? [] : ["--config", setup.configPath]),
  ...(flags.includes(unmatched) ? [] : [unmatched]),
  ...flags,
  ...files,
];

export const vitePlusFormatArgs = (
  setup: VitePlusSetup,
  files: string[],
  fix: boolean,
  flags: string[] = []
): string[] => [
  "fmt",
  ...(hasConfigFlag(flags) ? [] : ["--config", setup.configPath]),
  fix ? "--write" : "--check",
  unmatched,
  ...flags,
  ...files,
];

const checkSettings = z.tuple([z.boolean(), z.boolean(), z.boolean()]);

const loadCheckSettings = `
import { resolveConfigFromFile } from "vite-plus";
const config = await resolveConfigFromFile(process.argv.at(-1));
const options = config.lint?.options;
console.log(JSON.stringify([
  config.check?.fmt !== false,
  config.check?.lint !== false,
  options?.typeAware === true && options?.typeCheck === true,
]));
`;

const noLintStepFlags = (flags: string[]) => {
  const formatFlags: string[] = [];
  const lintFlags: string[] = [];

  for (const [index, flag] of flags.entries()) {
    if (
      flag === "--quiet" ||
      flag === "--deny-warnings" ||
      isOxlintReporterArg(flag, flags[index - 1])
    ) {
      lintFlags.push(flag);
    } else if (!checkFlags.has(flag)) {
      formatFlags.push(flag);
    }
  }

  return { formatFlags, lintFlags };
};

const lintFixFlags = new Set([
  "--fix",
  "--fix-dangerously",
  "--fix-suggestions",
  "--unsafe",
]);

export const vitePlusTypeCheckFlags = (flags: string[]): string[] => [
  "--type-check-only",
  ...flags.filter((flag) => !lintFixFlags.has(flag)),
];

export const readVitePlusCheckSettings = (setup: VitePlusSetup) => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "--eval",
      loadCheckSettings,
      "--",
      setup.configPath,
    ],
    { cwd: setup.dir, stdio: "pipe" }
  );

  if (result.status !== 0) {
    const detail =
      result.stderr || result.error?.message || "Config loading failed.";

    throw new UltraciteSetupError(
      `Could not read Vite+ check settings: ${detail}`
    );
  }

  const settings = checkSettings.safeParse(
    parse(result.stdout?.trimEnd().split("\n").at(-1) ?? "")
  );

  if (!settings.success) {
    throw new UltraciteSetupError("Vite+ returned invalid check settings.");
  }

  const [fmt, lint, typeCheck] = settings.data;

  return { fmt, lint, typeCheck };
};

export const vitePlusSteps = (
  { fmt, lint, typeCheck }: ReturnType<typeof readVitePlusCheckSettings>,
  flags: string[]
) => {
  const noLint = flags.includes("--no-lint");
  const format = fmt && !flags.includes("--no-fmt");

  const { formatFlags, lintFlags } = noLint
    ? noLintStepFlags(flags)
    : {
        formatFlags: [],
        lintFlags: flags.filter(
          (flag) => flag !== "--no-fmt" && flag !== "--continue-on-error"
        ),
      };

  if (!format && formatFlags.length > 0) {
    throw new UltraciteSetupError(
      `Cannot pass formatter arguments with formatting disabled: ${formatFlags.join(" ")}`
    );
  }

  if (!noLint && !lint && !typeCheck && lintFlags.length > 0) {
    throw new UltraciteSetupError(
      `Cannot pass lint arguments with linting and type checking disabled: ${lintFlags.join(" ")}`
    );
  }

  return {
    format,
    formatFlags,
    lint: lint && !noLint,
    lintFlags,
    typeCheck,
  };
};

interface VitePlusRunOptions extends SpawnSyncOptions {
  fix?: boolean;
  onResult?: (result: SpawnSyncResult) => void;
}

export const runVitePlusCheck = (
  setup: VitePlusSetup,
  files: string[],
  passthrough: string[],
  { fix = false, onResult, ...options }: VitePlusRunOptions
): void => {
  const applyFix =
    fix ||
    passthrough.includes("--fix") ||
    passthrough.includes("--fix-dangerously");

  const unsafe =
    passthrough.includes("--unsafe") ||
    passthrough.includes("--fix-dangerously");

  const mode = applyFix ? [unsafe ? "--fix-dangerously" : "--fix"] : [];

  const flags = passthrough.filter(
    (flag) =>
      flag !== "--fix" &&
      flag !== "--fix-dangerously" &&
      !(applyFix && flag === "--unsafe")
  );

  const run = (args: string[], cwd?: string): void => {
    const result = spawnSync("vp", args, cwd ? { ...options, cwd } : options);
    onResult?.(result);
    exitOnCommandFailure("Vite+", result);
  };

  if (flags.every((flag) => checkFlags.has(flag))) {
    const callerTargets = files.length > 0 ? files : ["."];

    const targets =
      process.cwd() === setup.dir
        ? files
        : callerTargets.map((file) => path.resolve(file));

    run(
      [
        "check",
        "--continue-on-error",
        unmatched,
        ...mode,
        ...flags.filter(
          (flag) => flag !== "--continue-on-error" && flag !== unmatched
        ),
        ...targets,
      ],
      setup.dir
    );

    return;
  }

  const steps = vitePlusSteps(readVitePlusCheckSettings(setup), flags);
  const commands: (() => void)[] = [];

  if (steps.lint) {
    commands.push(() =>
      run(vitePlusLintArgs(setup, [...mode, ...steps.lintFlags], files))
    );
  } else if (steps.typeCheck) {
    commands.push(() =>
      run(
        vitePlusLintArgs(setup, vitePlusTypeCheckFlags(steps.lintFlags), files)
      )
    );
  }

  if (steps.format) {
    commands.push(() =>
      run(vitePlusFormatArgs(setup, files, applyFix, steps.formatFlags))
    );
  }

  if (commands.length === 0) {
    throw new UltraciteSetupError("No Vite+ checks are enabled.");
  }

  runSteps(applyFix ? commands : commands.toReversed());
};
