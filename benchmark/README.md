# Ultracite performance benchmarks

Guards against performance regressions in `ultracite check` / `ultracite fix` across the providers — **oxlint**, **biome**, **eslint** and **bun**. It exists because [#741](https://github.com/haydenbleasel/ultracite/issues/741) shipped a ~40x oxlint slowdown (JS plugins folded into the core preset) that no automated check caught.

## How it works

For each provider the harness builds a self-contained project in the OS temp directory (`ultracite-benchmark`, cleared at the start of each run), installs the provider's real tools, runs `ultracite init` to generate the actual config, and copies in a fixed fixture tree (`fixtures/`). It then times the real `ultracite check` / `ultracite fix` command several times and reports the median.

Only the lint invocations are timed — all setup (installs, `init`, fixture copies) happens up front and is excluded.

### The Bun provider

`bun lint` and `bun fmt` ship with Bun itself, so the Bun project installs nothing but `ultracite`, and its runs use whichever `bun` is first on `PATH`. The harness prints that Bun's version, and skips the provider, with the reason in the output and the Step Summary, when:

- the Bun on `PATH` has no linter Ultracite can run (`bun lint --help --all` doesn't list `--no-script`), as in Bun 1.4.5 and earlier (1.4.4 and 1.4.5 have `bun fmt`, but their `bun lint` runs a package.json script). CI installs Bun 1.5.0, the first release that has it;
- the build under test has no `--linter bun`, or in compare mode the base build doesn't, since there's nothing to compare against.

To benchmark it locally on a Bun that's older than that, put a newer build first on `PATH` and run the harness with the Bun you have:

```bash
PATH="/path/to/newer-bun-dir:$PATH" BENCH_PROVIDERS=bun \
  /path/to/your/bun ./benchmark/index.ts --head packages/cli/ultracite-*.tgz
```

On macOS and Windows, `bun lint` still reads the listing of each directory above the project once ([oven-sh/bun#45482](https://github.com/oven-sh/bun/pull/45482)), so a `$TMPDIR` with tens of thousands of entries, as macOS's often has, adds a little to every Bun run. Point `TMPDIR` at a near-empty directory when you compare Bun with the other providers.

### The regression gate (CI)

Wall-clock timings on CI runners are noisy, so the gate does **not** compare against committed numbers. Instead, on every PR it builds both the PR (`head`) and the PR's base (`main`) and benchmarks them **interleaved on the same runner**, which cancels out machine speed.

A provider/command is flagged as a regression only when it clears **both** bars:

- **effect size** — head/base median ratio `> BENCH_REGRESSION_RATIO` (default `1.25`, i.e. 25% slower), and
- **significance** — a one-sided [Mann–Whitney U](./stats.ts) test with `p < BENCH_ALPHA` (default `0.05`).

Requiring both means normal run-to-run noise passes while a real slowdown (like the #741 blow-up) fails the job. The results are also written to the GitHub Step Summary.

The workflow gives each provider its own runner, and ESLint's two commands one each, because an ESLint run takes about ten times as long as an Oxlint or Biome one. Each runner builds and compares head and base itself. A new provider or command needs an entry in the matrix in `.github/workflows/benchmark.yml`; `__tests__/workflow.test.ts` fails until it has one.

## Running locally

```bash
# Build + pack the current working tree, then benchmark it (absolute numbers).
bun run build --filter ultracite
cd packages/cli && npm pack && cd -
bun ./benchmark/index.ts --head packages/cli/ultracite-*.tgz

# Compare two packed builds (the CI gate). Pack a base build the same way.
bun ./benchmark/index.ts --base base.tgz --head head.tgz
```

## Tuning (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `BENCH_WARMUP` | `1` | Warmup runs discarded per build |
| `BENCH_SAMPLES` | `5` | Measured runs per build |
| `BENCH_FIXTURE_COPIES` | `6` | Times the fixture tree is duplicated (amplifies the signal) |
| `BENCH_REGRESSION_RATIO` | `1.25` | Head/base median ratio that counts as a regression |
| `BENCH_ALPHA` | `0.05` | Significance level for the U test |
| `BENCH_PROVIDERS` | `oxlint,biome,eslint,bun` | Subset of providers to run |
| `BENCH_COMMANDS` | `check,fix` | Subset of commands to run |

Example — a quick oxlint-only smoke test:

```bash
BENCH_PROVIDERS=oxlint BENCH_COMMANDS=check BENCH_SAMPLES=3 \
  bun ./benchmark/index.ts --head packages/cli/ultracite-*.tgz
```

## Notes

- The ESLint project also installs the packages its Stylelint config loads and `storybook`, a required peer of `eslint-plugin-storybook`, because a base build from before `ultracite init --linter eslint` recorded them would fail without them. See [`setup.ts`](./setup.ts). This is benchmark-only setup so the ESLint toolchain actually runs; it does not change what ultracite ships.
