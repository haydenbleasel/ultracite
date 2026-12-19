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
//
// Bun's numbers (`bun` below, and bunSession, typeAware and toolOnlyMs) are
// from a later session of their own, described at bunSession.
import type { ProviderId } from "./providers";

export interface BenchmarkRun {
  files: number;
  ms: Record<ProviderId, number>;
}

export const benchmarkRuns: BenchmarkRun[] = [
  {
    files: 42,
    ms: { biome: 260.4, bun: 293.8, eslint: 3122.6, oxlint: 321.8 },
  },
  {
    files: 420,
    ms: { biome: 323.3, bun: 295.4, eslint: 10_361, oxlint: 336 },
  },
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

// Bun against Oxlint with Oxfmt, and Biome, from a session of their own on
// 2026-12-18 on the same machine, through the harness as above: Ultracite
// with the Bun provider (8.3.2 packed from the pull request's branch at
// cfc4703c, ahead of its release), Bun 1.5.0 (1.5.0+9749a871a), the first
// release with `bun lint`, Oxlint 1.98.0 with Oxfmt 0.82.0, and Biome 2.6.11.
// TMPDIR pointed at a near-empty directory, since `bun lint` slows down under
// a parent directory with tens of thousands of entries, which macOS's own
// TMPDIR had. Bun's medians are `bun` in benchmarkRuns. The other two
// engines' are here, for the Bun page's chart and the note under the
// /providers table: Oxlint's are higher than in benchmarkRuns, which is an
// earlier session and an older Oxlint, so compare Bun with the figures beside
// it. Ranges, 42 files: Bun 287.2 to 298.2, Oxlint 328.6 to 341.3, Biome
// 262.7 to 278.2. 420 files: Bun 294.0 to 298.8, Oxlint 341.1 to 366.0, Biome
// 319.8 to 325.3. These are the session's second pass, the three engines
// back to back with the 1-minute load average under 2.5. The first pass, over
// all four engines in the half hour before, had medians inside those ranges
// or a millisecond under (42 files: Oxlint 341.0, Biome 264.8; 420 files: Bun
// 293.2, Oxlint 346.4, Biome 321.9), except Bun at 42 files, which read 315.5
// after the wait for a quiet machine gave up at a load of 3.2. ESLint 10.17.0
// with Prettier 3.10.3 and Stylelint 18.2.0 read 2,997.7 and 9,309.4 in that
// pass. The Oxlint, Biome and ESLint figures in benchmarkRuns were left as
// they were.
export const bunSession = {
  runs: [
    { files: 42, ms: { biome: 265.2, oxlint: 335.1 } },
    { files: 420, ms: { biome: 323.6, oxlint: 341.2 } },
  ],
  versions: {
    biome: "Biome 2.6.11",
    oxlint: "Oxlint 1.98.0 and Oxfmt 0.82.0",
  },
};

// The same 420-file project with `options: { typeAware: true }`, as
// `init --type-aware` writes it, in the Bun session: Oxlint with
// oxlint-tsgolint 7.1.2000 against Bun, interleaved, median of five. Both
// reported the same problems, rule for rule and line for line (2,760 in the
// 2026-10-14 session, on that day's presets). Ranges: Bun 332.9 to 371.9,
// Oxlint 475.7 to 504.2. The first pass read 346.2 and 484.8.
export const typeAware = {
  ms: { bun: 338.6, oxlint: 478.1 },
  problems: 2460,
};

// Oxlint and Oxfmt against `bun lint` and `bun fmt` through the same configs
// on the 420-file project: the lint problems matched line for line, and the
// format checks flagged the same files. Recounted on 2026-12-05 with Bun
// 1.4.6-canary.1+67ca0d85b, Oxlint 1.96.0 and Oxfmt 0.80.0, on a packed
// build of the Bun provider's branch (the Bun session had 540 and 240), and
// again on 2026-12-13 with Bun 1.5.0-canary.1+a67f047b7, Oxlint 1.97.0 (what
// the benchmark project installs) and Oxfmt 0.81.0, on main's presets for
// Oxlint 1.96.0: the same 480 and 242. And once more on 2026-12-14 with that
// Bun, Oxlint 1.98.0 and Oxfmt 0.82.0, on main's presets at 95ce7885, whose
// two new jsdoc rules report nothing in the project: 480 and 242 again. And
// on 2026-12-18 with Bun 1.5.0, the first release with `bun lint`, and the
// same Oxlint and Oxfmt: 480 and 242.
export const bunParity = { lintProblems: 480, unformattedFiles: 242 };

// The linters and formatters on their own on the 420-file project, without
// Node or the CLI around them (median of ten runs after two warmups), and
// starting Node and the CLI alone (`ultracite --version`), Bun session.
// Ranges: `bun fmt --check` 46.2 to 50.6, `bun lint` 40.2 to 43.5, startup
// 178.6 to 193.3, Oxfmt 69.9 to 73.8, Oxlint 76.6 to 80.6. The first pass
// read 48.0, 41.5, 73.7 and 80.6, and 218.5 for startup with two of its ten
// samples over 300 ms; twelve more passes of ten read 182.7 to 188.8.
export const toolOnlyMs = {
  bunFmt: 48.4,
  bunLint: 41.6,
  cliStartup: 183.3,
  oxfmt: 72,
  oxlint: 78.4,
};

export const benchmarkMachine = "an Apple M1 Pro";

export const toolchainVersions: Record<ProviderId, string> = {
  biome: "Biome 2.6.8",
  bun: "Bun 1.5.0",
  eslint: "ESLint 10.15.0, Prettier 3.10.1 and Stylelint 18.0.0",
  oxlint: "Oxlint 1.94.0 and Oxfmt 0.79.0",
};

export const toolchainNames: Record<ProviderId, string> = {
  biome: "Biome",
  bun: "Bun",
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
