/**
 * Writes lib/compare-data.json, the data behind the table on /compare: which
 * of the mistakes in lib/compare-mistakes.ts Oxlint, Biome and ESLint report,
 * and with which setup. Every file goes through each linter three times, and
 * a fourth for Biome:
 *
 *   default    the config the linter's own setup command writes
 *   preset     the config `ultracite init` writes
 *   typeAware  the same with `--type-aware`
 *   nursery    the same again, with the rules in `biomeNursery` on
 *
 *   bun run apps/docs/scripts/compare-data.ts
 *
 * It installs ESLint's default setup from npm, so it needs the network.
 * Re-run it when a preset or a linter version changes and read the diff: the
 * copy on the page may need to follow. It lists the reports on a mistake's
 * line that `accept` turned down, so a rule under another name isn't missed.
 */
import {
  mkdir,
  mkdtemp,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import type { ESLint } from "eslint";

import type {
  CompareData,
  CompareFinding,
  EngineId,
  Setup,
} from "../lib/compare";
import { mistakes } from "../lib/compare-mistakes";
import type { CompareProject, Mistake } from "../lib/compare-mistakes";

const docsDir = path.join(import.meta.dirname, "..");
const cliDir = path.join(docsDir, "../../packages/cli");
const cliRequire = createRequire(path.join(cliDir, "package.json"));
const engines: EngineId[] = ["oxlint", "biome", "eslint"];
const setups: Setup[] = ["default", "preset", "typeAware", "nursery"];
const projects: CompareProject[] = ["react", "vue", "astro", "plain"];

const packageVersion = (name: string): string =>
  // SAFETY: every package.json has a version string.
  (cliRequire(`${name}/package.json`) as { version: string }).version;

const versions = {
  biome: packageVersion("@biomejs/biome"),
  eslint: packageVersion("eslint"),
  oxlint: packageVersion("oxlint"),
} satisfies Record<EngineId, string>;

const setupsFor = (engine: EngineId): Setup[] =>
  setups.filter((setup) => setup !== "nursery" || engine === "biome");

/** One report, by any of the linters. */
interface Report {
  file: string;
  line: number;
  message: string;
  rule: string;
}

const run = async (
  command: string[],
  cwd: string
): Promise<{ stderr: string; stdout: string }> => {
  const child = Bun.spawn(command, { cwd, stderr: "pipe", stdout: "pipe" });

  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);

  await child.exited;

  return { stderr, stdout };
};

/** Runs a linter and returns the JSON it printed, still as text. */
const runLinter = async (command: string[], cwd: string): Promise<string> => {
  const { stderr, stdout } = await run(command, cwd);

  if (!/^[[{]/u.test(stdout)) {
    throw new Error(`${command.join(" ")}: ${stdout}${stderr}`);
  }

  return stdout;
};

// --- The projects ---------------------------------------------------------

const dependencies = {
  astro: { astro: "^7.0.0" },
  plain: {},
  react: { react: "^19.0.0", "react-dom": "^19.0.0" },
  vue: { vue: "^3.5.0" },
} satisfies Record<CompareProject, Record<string, string>>;

const projectFiles = (project: CompareProject) => ({
  ".gitignore": "node_modules\n",
  "package.json": `${JSON.stringify(
    {
      dependencies: dependencies[project],
      name: "example",
      private: true,
      type: "module",
      version: "0.0.0",
    },
    null,
    2
  )}\n`,
  "tsconfig.json": `${JSON.stringify({
    compilerOptions: {
      jsx: "react-jsx",
      lib: ["es2023", "dom", "dom.iterable"],
      module: "esnext",
      moduleResolution: "bundler",
      noEmit: true,
      skipLibCheck: true,
      strict: true,
      target: "es2023",
      types: [],
    },
    include: ["src"],
  })}\n`,
  // Oxlint stops when a folder has no file it lints, as the CSS and JSON
  // project otherwise would.
  "src/version.ts": 'export const version = "1.0.0";\n',
  ...Object.fromEntries(
    mistakes.flatMap((mistake) =>
      mistake.project === project
        ? [
            ...Object.entries(mistake.support ?? {}),
            [mistake.path, mistake.code],
          ]
        : []
    )
  ),
});

const writeFiles = async (
  dir: string,
  files: Record<string, string>
): Promise<void> => {
  await Promise.all(
    Object.entries(files).map(async ([name, contents]) => {
      const file = path.join(dir, name);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, contents);
    })
  );
};

// The linters' packages, where the configs and plugins look for them, with
// the presets from this checkout.
const linkModules = async (dir: string): Promise<void> => {
  const source = path.join(cliDir, "node_modules");
  await mkdir(path.join(dir, "node_modules"));
  const names = await readdir(source);
  await Promise.all(
    names
      .filter((name) => name !== "ultracite")
      .map((name) =>
        symlink(path.join(source, name), path.join(dir, "node_modules", name))
      )
  );
  await symlink(cliDir, path.join(dir, "node_modules/ultracite"));
};

// --- The configs ----------------------------------------------------------

/** The part of @eslint/create-config's class this uses. */
type ConfigGenerator = new (options: { answers: object; cwd: string }) => {
  calc: () => Promise<void>;
  result: {
    configContent: string;
    configFilename: string;
    devDependencies: string[];
  };
};

// `npm init @eslint/config` asks questions and installs what the answers
// need. This gives it the answers for a browser app in TypeScript on the
// project's framework (it has no Astro option). CSS and JSON are linted in a
// project of their own, because the config it writes for React and CSS
// together crashes: @eslint-react's rules run on the .css files too.
const eslintDefault = async (
  dir: string,
  project: CompareProject
): Promise<void> => {
  const plain = project === "plain";
  const npm = ["npm", "install", "--no-audit", "--no-fund", "--save-dev"];
  await run([...npm, "@eslint/create-config@latest"], dir);

  // SAFETY: the package's own entry, which its bin imports the same way.
  const { ConfigGenerator } = (await import(
    path.join(dir, "node_modules/@eslint/create-config/lib/config-generator.js")
  )) as { ConfigGenerator: ConfigGenerator };

  const generator = new ConfigGenerator({
    answers: {
      configFileLanguage: "js",
      env: ["browser"],
      framework: plain || project === "astro" ? "none" : project,
      languages: ["javascript", ...(plain ? ["json", "css"] : [])],
      moduleType: "esm",
      purpose: "problems",
      useTs: true,
    },
    cwd: dir,
  });

  await generator.calc();
  const { configContent, configFilename, devDependencies } = generator.result;

  await run(
    [
      ...npm,
      ...devDependencies.map((name) =>
        name === "eslint" ? `eslint@${versions.eslint}` : name
      ),
      // What it leaves to the project, which has TypeScript already.
      `typescript@${packageVersion("typescript")}`,
    ],
    dir
  );
  await writeFile(path.join(dir, configFilename), configContent);
};

// Biome's rules for the mistakes its other rules miss. Named one by one:
// `"nursery": "error"` leaves out the rules that read types.
const biomeNursery = {
  noFloatingPromises: "error",
  noMisusedPromises: "error",
  noUnsafeTypeAssertion: "error",
  useExhaustiveSwitchCases: "error",
};

const setUp = async (
  dir: string,
  engine: EngineId,
  setup: Setup,
  project: CompareProject
): Promise<void> => {
  await writeFiles(dir, projectFiles(project));
  await run(["git", "init", "--quiet"], dir);

  if (setup === "default" && engine === "eslint") {
    await eslintDefault(dir, project);

    return;
  }

  if (setup === "default") {
    await linkModules(dir);
    const bin = path.join(cliDir, "node_modules/.bin", engine);
    await run(engine === "biome" ? [bin, "init"] : [bin, "--init"], dir);

    return;
  }

  // init before the packages are linked, so nothing it does reaches them.
  await run(
    [
      "bun",
      path.join(cliDir, "src/index.ts"),
      "init",
      "--yes",
      "--skip-install",
      "--pm",
      "npm",
      "--linter",
      engine,
      ...(project === "plain" ? [] : ["--frameworks", project]),
      ...(setup === "preset" ? [] : ["--type-aware"]),
    ],
    dir
  );
  await linkModules(dir);

  if (setup === "nursery") {
    const file = path.join(dir, "biome.jsonc");
    // SAFETY: the config init just wrote, which is an object.
    const config = Bun.JSONC.parse(await Bun.file(file).text()) as object;
    await writeFile(
      file,
      JSON.stringify({
        ...config,
        linter: { rules: { nursery: biomeNursery } },
      })
    );
  }
};

// --- The linters ----------------------------------------------------------

// Oxlint names a rule by plugin and rule, `eslint-plugin-react(jsx-key)`; its
// config takes `react/jsx-key`.
const OXLINT_CODE = /^(?<plugin>.+)\((?<name>.+)\)$/u;

const oxlintRule = (code: string): string => {
  const { name = code, plugin = "" } = OXLINT_CODE.exec(code)?.groups ?? {};
  const scope = plugin.replaceAll(/^eslint-plugin-|-eslint$/gu, "");

  // Its two hooks rules report under a plugin of their own but belong to
  // `react` in a config.
  const group = scope === "react-hooks" ? "react" : scope;

  return group === "eslint" || group === "" ? name : `${group}/${name}`;
};

const lintOxlint = async (dir: string): Promise<Report[]> => {
  // SAFETY: Oxlint's documented JSON format.
  const { diagnostics } = JSON.parse(
    await runLinter(
      [path.join(cliDir, "node_modules/.bin/oxlint"), "--format=json", "src"],
      dir
    )
  ) as {
    diagnostics: {
      code?: string;
      filename: string;
      labels: { span: { line: number } }[];
      message: string;
    }[];
  };

  return diagnostics.flatMap(({ code, filename, labels, message }) =>
    labels.map(({ span }) => ({
      file: filename,
      line: span.line,
      message,
      rule: oxlintRule(code ?? "syntax"),
    }))
  );
};

const lintBiome = async (dir: string): Promise<Report[]> => {
  // SAFETY: Biome's JSON reporter.
  const { diagnostics } = JSON.parse(
    await runLinter(
      [
        path.join(cliDir, "node_modules/.bin/biome"),
        "lint",
        "--reporter=json",
        "--max-diagnostics=none",
        "src",
      ],
      dir
    )
  ) as {
    diagnostics: {
      category: string;
      location: { path: string; start: { line: number } };
      message: string;
    }[];
  };

  return diagnostics.map(({ category, location, message }) => ({
    file: location.path,
    line: location.start.line,
    message,
    rule: category.replace(/^lint\//u, ""),
  }));
};

const lintEslint = async (dir: string, setup: Setup): Promise<Report[]> => {
  const bin = path.join(dir, "node_modules/.bin");

  // SAFETY: ESLint's documented JSON formatter.
  const results = JSON.parse(
    await runLinter([path.join(bin, "eslint"), "--format=json", "src"], dir)
  ) as ESLint.LintResult[];

  const reports = results.flatMap(({ filePath, messages }) =>
    messages.map(({ line, message, ruleId }) => ({
      file: path.relative(dir, filePath),
      line,
      message,
      rule: ruleId ?? "syntax",
    }))
  );

  if (setup === "default") {
    return reports;
  }

  // Ultracite's ESLint setup leaves CSS to Stylelint, which writes its JSON
  // to stderr.
  const { stderr } = await run(
    [
      path.join(bin, "stylelint"),
      "--formatter=json",
      "--allow-empty-input",
      "src/**/*.css",
    ],
    dir
  );

  // SAFETY: Stylelint's documented JSON formatter.
  const styles = JSON.parse(stderr || "[]") as {
    source: string;
    warnings: { line: number; rule: string; text: string }[];
  }[];

  return [
    ...reports,
    ...styles.flatMap(({ source, warnings }) =>
      warnings.map(({ line, rule, text }) => ({
        file: path.relative(dir, source),
        line,
        message: text,
        rule: `stylelint/${rule}`,
      }))
    ),
  ];
};

const lint = (
  dir: string,
  engine: EngineId,
  setup: Setup
): Promise<Report[]> => {
  if (engine === "oxlint") {
    return lintOxlint(dir);
  }

  return engine === "biome" ? lintBiome(dir) : lintEslint(dir, setup);
};

// --- The results ----------------------------------------------------------

// `suspicious/noExplicitAny` and `@typescript-eslint/no-explicit-any` are both
// `noexplicitany`.
const plainName = (rule: string): string =>
  (rule.split("/").at(-1) ?? rule).replaceAll("-", "").toLowerCase();

const accepts = (mistake: Mistake, rule: string): boolean =>
  mistake.accept.some((name) => plainName(name) === plainName(rule));

const onMistake = (mistake: Mistake, report: Report): boolean => {
  const text = mistake.code.split("\n")[report.line - 1] ?? "";

  return (
    path.normalize(report.file) === path.normalize(mistake.path) &&
    mistake.lines.some((line) => text.includes(line))
  );
};

const root = await realpath(
  await mkdtemp(path.join(os.tmpdir(), "compare-data-"))
);

try {
  const runs = await Promise.all(
    projects.flatMap((project) =>
      engines.flatMap((engine) =>
        setupsFor(engine).map(async (setup) => {
          const dir = path.join(root, `${project}-${engine}-${setup}`);
          await mkdir(dir);
          await setUp(dir, engine, setup, project);

          return {
            engine,
            project,
            reports: await lint(dir, engine, setup),
            setup,
          };
        })
      )
    )
  );

  const findingFor = (mistake: Mistake, engine: EngineId): CompareFinding =>
    Object.fromEntries(
      runs
        .filter(
          (entry) =>
            entry.engine === engine && entry.project === mistake.project
        )
        .flatMap(({ reports, setup }) => {
          const rules = [
            ...new Set(
              reports
                .filter((report) => onMistake(mistake, report))
                .map(({ rule }) => rule)
            ),
          ];

          // Several rules can report one mistake. The shortest name is the
          // plain one: `no-eval` before `react-doctor/no-eval`.
          const [rule] = rules
            .filter((name) => accepts(mistake, name))
            .toSorted((x, y) => x.length - y.length || x.localeCompare(y));

          if (!rule && rules.length > 0) {
            console.log(
              `  ${mistake.id}: ${engine} (${setup}) said ${rules.join(", ")}`
            );
          }

          return rule ? [[setup, rule]] : [];
        })
    );

  const data: CompareData = {
    findings: Object.fromEntries(
      mistakes.map((mistake) => [
        mistake.id,
        {
          biome: findingFor(mistake, "biome"),
          eslint: findingFor(mistake, "eslint"),
          oxlint: findingFor(mistake, "oxlint"),
        },
      ])
    ),
    versions,
  };

  await writeFile(
    path.join(docsDir, "lib/compare-data.json"),
    `${JSON.stringify(data, null, 2)}\n`
  );

  for (const engine of engines) {
    const counts = setupsFor(engine).map((setup) => {
      const found = Object.values(data.findings).filter(
        (finding) => finding[engine][setup]
      );

      return `${setup} ${found.length}`;
    });

    console.log(`${engine}: ${counts.join(", ")} of ${mistakes.length}`);
  }

  if (process.env.COMPARE_DEBUG) {
    console.log(JSON.stringify(runs, null, 1));
  }
} finally {
  await rm(root, { force: true, recursive: true });
}
