import path from "node:path";

import { $ } from "bun";

const scriptsDir = import.meta.dirname;
const cliDir = path.join(scriptsDir, "../packages/cli");
const cliScriptsDir = path.join(cliDir, "scripts");

const steps = [
  {
    script: path.join(scriptsDir, "validate-biome.ts"),
    title: "Validating Biome configs",
  },
  {
    script: path.join(cliScriptsDir, "biome-smoke.ts"),
    title: "Linting fixtures with every Biome preset",
  },
  {
    script: path.join(scriptsDir, "validate-eslint.ts"),
    title: "Validating ESLint configs",
  },
  {
    script: path.join(cliScriptsDir, "eslint-smoke.ts"),
    title: "Linting fixtures with every ESLint preset",
  },
  {
    script: path.join(scriptsDir, "validate-oxlint.ts"),
    title: "Validating Oxlint configs",
  },
  {
    script: path.join(cliScriptsDir, "stylelint-smoke.ts"),
    title: "Linting fixtures with the Stylelint preset",
  },
  {
    cwd: cliDir,
    script: path.join(cliScriptsDir, "compare-rule-parity.ts"),
    title: "Checking ESLint/oxlint rule parity",
  },
];

const main = async () => {
  // The steps don't share any state, so they run at the same time. Each one's
  // output is held back and printed in order, so the report reads the same.
  const results = await Promise.all(
    steps.map(async ({ cwd = process.cwd(), script, title }) => {
      const { exitCode, stdout } = await $`bun ${script} 2>&1`
        .cwd(cwd)
        .quiet()
        .nothrow();

      return { exitCode, output: stdout.toString(), title };
    })
  );

  for (const { output, title } of results) {
    console.log(`${title}...\n\n${output}`);
  }

  const failed = results.filter(({ exitCode }) => exitCode !== 0);

  if (failed.length > 0) {
    console.error(
      `✗ Failed: ${failed.map(({ title }) => title.toLowerCase()).join(", ")}`
    );
    process.exit(1);
  }

  console.log("✓ All configs valid");
};

main();
