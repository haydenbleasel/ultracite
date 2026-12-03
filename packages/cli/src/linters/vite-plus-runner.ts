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
  fix: boolean
): string[] => [
  "fmt",
  "--config",
  setup.configPath,
  fix ? "--write" : "--check",
  unmatched,
  ...files,
];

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

  const run = (args: string[]): void => {
    const result = spawnSync("vp", args, options);
    onResult?.(result);
    exitOnCommandFailure("Vite+", result);
  };

  if (
    flags.every((flag) => checkFlags.has(flag)) ||
    flags.includes("--no-lint")
  ) {
    run([
      "check",
      "--continue-on-error",
      unmatched,
      ...mode,
      ...flags.filter(
        (flag) =>
          checkFlags.has(flag) &&
          flag !== "--continue-on-error" &&
          flag !== unmatched
      ),
      ...files,
    ]);

    return;
  }

  const lintFlags = flags.filter(
    (flag) => flag !== "--no-fmt" && flag !== "--continue-on-error"
  );

  const lint = () =>
    run(vitePlusLintArgs(setup, [...mode, ...lintFlags], files));

  if (flags.includes("--no-fmt")) {
    lint();

    return;
  }

  const format = () => run(vitePlusFormatArgs(setup, files, applyFix));
  runSteps(applyFix ? [lint, format] : [format, lint]);
};
