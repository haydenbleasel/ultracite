// Medians of `ultracite check` from the repo's benchmark harness
// (`BENCH_FIXTURE_COPIES=6|60 BENCH_SAMPLES=5 BENCH_WARMUP=1
// BENCH_COMMANDS=check bun ./benchmark/index.ts`) on an Apple M1 Pro with
// Ultracite 8.3.1 (packed on 2026-11-18 from main at 09156707, before it was
// published), every engine measured in the same session with the 1-minute
// load average under 3. Re-run them all when a version below or a core preset
// moves, so the engines stay comparable. A figure is replaced when it falls
// outside the range of the new runs and kept when it is inside. Ranges on
// 2026-11-18, 42 files: Oxlint 318.4 to 322.4, Biome 251.1 to 272.7 (median
// 254.0, so the 2026-11-11 figure stands), ESLint 3099.2 to 3232.0. 420
// files: Oxlint 335.0 to 339.3, Biome 318.8 to 328.3, ESLint 10,227.7 to
// 10,384.3.
import type { ProviderId } from "./providers";

export interface BenchmarkRun {
  files: number;
  ms: Record<ProviderId, number>;
}

export const benchmarkRuns: BenchmarkRun[] = [
  { files: 42, ms: { biome: 260.4, eslint: 3122.6, oxlint: 321.8 } },
  { files: 420, ms: { biome: 323.3, eslint: 10_361, oxlint: 336 } },
];

// Two more ESLint timings from the same session, invoked as the harness does
// (`node node_modules/ultracite/dist/index.js check ...`): the median of ten
// checks of the ESLint page's components/button.tsx on its own, and the
// median of five checks of the 420-file project with ultracite/eslint/
// type-aware added (interleaved with five without it). Ranges on 2026-11-18:
// 2044.6 to 2140.9 for the single file (the button as `fix` leaves it), and
// 15,065.1 to 15,187.6 with type-aware (10,208.6 to 10,381.0 without).
export const eslintSingleFileMs = 2058.8;
export const eslintTypeAwareMs = 15_113.2;

// Vite+ against the standalone Oxlint and Oxfmt setup, from a session of
// their own on 2026-12-05 on the same machine, with the 1-minute load average
// under 3: Ultracite 8.3.2 with Vite+ support added (packed from the pull
// request's branch at c7035a6d plus the fixes on top, ahead of its release),
// Vite+ 1.9.0, and the Oxlint 1.96.0 and Oxfmt 0.81.0 it pins installed on
// their own for the other project, so both ran the same tools. The harness
// has no Vite+ path (its gate compares a base build from before Vite+
// support), so a script that copies its method timed the two projects: the
// same fixture, `node node_modules/ultracite/dist/index.js check src` with
// node_modules/.bin on PATH, one warmup and five runs, interleaved. The
// Oxlint times here are higher than in benchmarkRuns, which is a different
// session and an older Oxlint, so compare Vite+ with the Oxlint beside it.
// Ranges, 42 files: Vite+ 613.1 to 620.1, Oxlint 338.0 to 349.2. 420 files:
// Vite+ 614.7 to 634.1, Oxlint 354.0 to 367.6. Type-aware, 420 files: Vite+
// 722.4 to 757.9, Oxlint with oxlint-tsgolint 7.0.2008 526.5 to 552.9. A
// second pass twenty minutes later had wider ranges and medians inside or
// just above them: 623.2 and 356.9 at 42 files, 639.2 and 359.0 at 420, 769.5
// and 572.0 type-aware.
export const vitePlus = {
  /** The first Vite+ whose bundled Oxlint is one Ultracite supports. */
  minVersion: "1.10.0",
  /** What both projects reported on the 420 files, rule for rule. */
  parity: { lintProblems: 480, unformattedFiles: 240 },
  runs: [
    { files: 42, ms: { oxlint: 344.8, vitePlus: 615.4 } },
    { files: 420, ms: { oxlint: 356.1, vitePlus: 618.5 } },
  ],
  // The tools on their own on the 420 files, without Ultracite around them:
  // `vp check --continue-on-error src`, which is what `ultracite check src`
  // runs, `oxlint src` and `oxfmt --check src`, and starting Node and the CLI
  // alone (`ultracite --version`). Medians of five after one warmup, from the
  // second pass: the first timed `vp check` without `--continue-on-error`,
  // which stops once the formatter finds a file to format. Ranges: 411.7 to
  // 446.7, 82.6 to 91.6, 76.1 to 83.1 and 191.5 to 213.8.
  toolOnlyMs: { cliStartup: 205, oxfmt: 80.7, oxlint: 85.3, vpCheck: 422.9 },
  // The 420-file project with `typeAware` on, as `init --type-aware` writes
  // it: Vite+ on the engine it bundles against Oxlint with oxlint-tsgolint.
  // Both reported the same problems, rule for rule.
  typeAware: { ms: { oxlint: 539.9, vitePlus: 733.8 }, problems: 2460 },
  versions: "Vite+ 1.9.0, which bundles Oxlint 1.96.0 and Oxfmt 0.81.0",
};

export const benchmarkMachine = "an Apple M1 Pro";

export const toolchainVersions: Record<ProviderId, string> = {
  biome: "Biome 2.6.8",
  eslint: "ESLint 10.15.0, Prettier 3.10.1 and Stylelint 18.0.0",
  oxlint: "Oxlint 1.94.0 and Oxfmt 0.79.0",
};

export const toolchainNames: Record<ProviderId, string> = {
  biome: "Biome",
  eslint: "ESLint + Prettier + Stylelint",
  oxlint: "Oxlint + Oxfmt",
};

export const MS_PER_SECOND = 1000;
const TEN_SECONDS_MS = 10 * MS_PER_SECOND;

/** Seconds as shown: two decimals under ten seconds, one above. */
export const shownSeconds = (ms: number): number =>
  Number((ms / MS_PER_SECOND).toFixed(ms < TEN_SECONDS_MS ? 2 : 1));

/** "352 ms" under a second, "3.32 s" or "11.2 s" above. */
export const formatMs = (ms: number): string =>
  ms < MS_PER_SECOND ? `${Math.round(ms)} ms` : `${shownSeconds(ms)} s`;

/** A run by its file count. */
export const runFor = (files: number): BenchmarkRun => {
  const run = benchmarkRuns.find((candidate) => candidate.files === files);

  if (!run) {
    throw new Error(`No benchmark run for ${files} files`);
  }

  return run;
};

/** A run of the Vite+ session by its file count. */
export const vitePlusRunFor = (
  files: number
): (typeof vitePlus.runs)[number] => {
  const run = vitePlus.runs.find((candidate) => candidate.files === files);

  if (!run) {
    throw new Error(`No Vite+ run for ${files} files`);
  }

  return run;
};
