/**
 * Vite+ smoke test.
 *
 * Installs a pinned Vite+ into a temporary project, runs
 * `init --linter vite-plus` from source, and then drives the real `vp`. The merged vite.config.ts has
 * to load, a core rule has to report through `vp check` and through
 * `ultracite check`, `fix` and `doctor`, and installed packages have to stay
 * ignored in a project with no .gitignore (issue #737).
 *
 * The unit tests mock `vp`. A run that Ultracite has to split into `vp lint`
 * and `vp fmt` leans on flags Vite+ accepts but doesn't list in its help
 * (`--config` on both, `--type-check-only` on `vp lint`) and on the
 * `resolveConfigFromFile` export of `vite-plus`, so a Vite+ release that
 * drops one of them fails here.
 *
 * Vite+ is not a devDependency of this repo: it puts `tsrs-lint` in
 * node_modules/.bin, which Oxlint prefers to oxlint-tsgolint, so installing
 * it would change the engine the repo's own type-aware rules run on. The
 * install needs the network, which is why this has its own script and CI
 * step and doesn't run with validate:configs in the pre-commit hook.
 */
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";

// The Vite+ release this runs against. Vite+ pins exact versions of Oxlint
// and oxfmt, and init refuses a Vite+ whose versions are below Ultracite's
// peer ranges, so raise this with the toolchain (see AGENTS.md).
const VITE_PLUS_VERSION = "1.10.0";

// `--verbose` prints what every command printed, not only the failing ones.
const verbose = process.argv.includes("--verbose");

const here = import.meta.dirname;
const cliDir = path.join(here, "..");
const cliEntry = path.join(cliDir, "src/index.ts");

// A project with ignore lists of its own, which Ultracite's have to be added
// to, and `typeCheck` on so that skipping the lint rules leaves a type check.
const viteConfig = `import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: { ignorePatterns: ["CHANGELOG.md"] },
  lint: { ignorePatterns: ["dist/**"], options: { typeCheck: true } },
});
`;

const unformatted = "export const   value = 1\n";
const installedPackage = 'debugger;\neval("1");\nvar   untouched = 1\n';
const changelog = "| a | b |\n|-|-|\n| 1 | 2 |\n";

const files = {
  "CHANGELOG.md": changelog,
  "dist/out.js": "debugger;\n",
  "package.json": `${JSON.stringify(
    {
      devDependencies: { "vite-plus": VITE_PLUS_VERSION },
      name: "vite-plus-smoke",
      private: true,
      type: "module",
      version: "0.0.0",
    },
    null,
    2
  )}\n`,
  "src/bad.ts": "debugger;\n\nexport const bad = 1;\n",
  "src/format.ts": unformatted,
  "src/types.ts": 'export const count: number = "one";\n',
  "tsconfig.json": `${JSON.stringify(
    {
      compilerOptions: {
        module: "preserve",
        noEmit: true,
        strict: true,
        target: "esnext",
      },
      include: ["src"],
    },
    null,
    2
  )}\n`,
  "vendor/node_modules/dep/index.js": installedPackage,
  "vite.config.ts": viteConfig,
};

interface Run {
  // Null when a signal ended the run.
  exitCode: number | null;
  output: string;
}

const run = (command: string[], cwd: string): Run => {
  const result = Bun.spawnSync(command, {
    cwd,
    env: {
      ...process.env,
      // The CLI spawns `vp` by name, as it does from a package script.
      PATH: [
        path.join(cwd, "node_modules", ".bin"),
        process.env.PATH ?? "",
      ].join(path.delimiter),
    },
    stderr: "pipe",
    stdout: "pipe",
  });

  return {
    exitCode: result.exitCode,
    output: `${result.stdout.toString()}${result.stderr.toString()}`,
  };
};

const ultracite = (root: string, ...args: string[]): Run =>
  run([process.execPath, cliEntry, ...args], root);

interface Expectation {
  /** Substrings the output must contain. */
  expect?: string[];
  /** Whether the command has to fail, or to pass. */
  fails: boolean;
  /** Substrings the output must not contain. */
  forbid?: string[];
}

const assess = (
  name: string,
  result: Run,
  { expect = [], fails, forbid = [] }: Expectation
): string[] => {
  const problems = [
    ...((result.exitCode !== 0) === fails
      ? []
      : [`exited ${result.exitCode}, expected ${fails ? "a failure" : "0"}`]),
    ...expect
      .filter((text) => !result.output.includes(text))
      .map((text) => `expected "${text}" in the output`),
    ...forbid
      .filter((text) => result.output.includes(text))
      .map((text) => `expected no "${text}" in the output`),
  ];

  console.log(`${problems.length === 0 ? "✓" : "✗"} ${name}`);

  if (verbose) {
    console.log(`${result.output.trim()}\n`);
  }

  return problems.length === 0
    ? []
    : [`✗ ${name}: ${problems.join("; ")}\n${result.output.trim()}\n`];
};

const assessFile = async (
  name: string,
  filePath: string,
  expected: string
): Promise<string[]> => {
  const content = await readFile(filePath, "utf-8");
  const matches = content === expected;

  console.log(`${matches ? "✓" : "✗"} ${name}`);

  return matches
    ? []
    : [`✗ ${name}: ${path.basename(filePath)} is now\n${content}`];
};

const writeProject = async (root: string): Promise<void> => {
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(root, name);

    // oxlint-disable-next-line no-await-in-loop -- a handful of small files
    await mkdir(path.dirname(filePath), { recursive: true });
    // oxlint-disable-next-line no-await-in-loop -- a handful of small files
    await writeFile(filePath, content);
  }
};

// What a lint run has to say, and what an ignore list has to keep out of it.
const lintReport = {
  expect: ["no-debugger", "bad.ts"],
  forbid: ["node_modules/dep", "dist/out.js"],
};

const smoke = async (root: string): Promise<string[]> => {
  await writeProject(root);

  const install = run(["bun", "install"], root);

  if (install.exitCode !== 0) {
    return [`✗ Installing vite-plus@${VITE_PLUS_VERSION}:\n${install.output}`];
  }

  // The presets resolve through the project's node_modules, as they do from
  // an installed ultracite.
  await symlink(
    cliDir,
    path.join(root, "node_modules", "ultracite"),
    "junction"
  );

  const init = ultracite(
    root,
    "init",
    "--linter",
    "vite-plus",
    "--type-aware",
    "--pm",
    "bun",
    "--skip-install",
    "--quiet",
    "--yes"
  );

  const merged = await readFile(path.join(root, "vite.config.ts"), "utf-8");

  const failures = assess(
    "init --linter vite-plus merges the presets",
    { exitCode: init.exitCode, output: `${init.output}\n${merged}` },
    {
      expect: [
        "extends: [core]",
        '[...core.ignorePatterns, "dist/**"]',
        '[...ultraciteFmt.ignorePatterns, "CHANGELOG.md"]',
        "typeAware: true",
      ],
      fails: false,
    }
  );

  if (failures.length > 0) {
    return failures;
  }

  failures.push(
    // Without the flag, `vp check` stops at the first formatting issue.
    ...assess(
      "vp check reports a core rule",
      run(["vp", "check", "--continue-on-error"], root),
      { ...lintReport, fails: true }
    ),
    ...assess("ultracite check runs vp check", ultracite(root, "check"), {
      ...lintReport,
      fails: true,
    }),
    // A reporter is not a `vp check` flag, so these two are split runs.
    ...assess(
      "a split run lints through vp lint --config",
      ultracite(root, "check", "--no-fmt", "-f", "json"),
      { ...lintReport, fails: true }
    ),
    ...assess(
      "a split run formats through vp fmt --config and type checks alone",
      ultracite(root, "check", "--no-lint", "-f", "json"),
      {
        expect: ["format.ts", "types.ts"],
        fails: true,
        forbid: ["no-debugger", "CHANGELOG.md", "node_modules/dep"],
      }
    ),
    ...assess("ultracite doctor passes", ultracite(root, "doctor"), {
      expect: ["vp is installed"],
      fails: false,
    })
  );

  // The type error stays, so fix fails either way; the files are the test.
  ultracite(root, "fix");

  failures.push(
    ...(await assessFile(
      "ultracite fix formats through vp check --fix",
      path.join(root, "src/format.ts"),
      "export const value = 1;\n"
    )),
    ...(await assessFile(
      "ultracite fix leaves node_modules alone",
      path.join(root, "vendor/node_modules/dep/index.js"),
      installedPackage
    )),
    ...(await assessFile(
      "ultracite fix leaves a file the project ignores alone",
      path.join(root, "CHANGELOG.md"),
      changelog
    ))
  );

  return failures;
};

const main = async (): Promise<void> => {
  // macOS hands out a temporary directory through a symbolic link, and the
  // CLI compares the directory it runs in with the one that holds the config.
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "vite-plus-smoke-"))
  );

  console.log(`Running Ultracite against vite-plus@${VITE_PLUS_VERSION}\n`);

  let failures: string[];

  try {
    failures = await smoke(root);
  } finally {
    await rm(root, { force: true, recursive: true });
  }

  if (failures.length > 0) {
    console.error(`\n${failures.join("\n")}`);
    process.exit(1);
  }

  console.log("\nUltracite sets up, checks and fixes a Vite+ project");
};

await main();
