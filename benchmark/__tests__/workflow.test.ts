import { describe, expect, test } from "bun:test";
import path from "node:path";

import { COMMANDS, PROVIDERS } from "../config";

interface Workflow {
  jobs: {
    benchmark: {
      strategy: {
        matrix: { include: { command?: string; provider: string }[] };
      };
    };
  };
}

const WORKFLOW_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  ".github",
  "workflows",
  "benchmark.yml"
);

describe("benchmark workflow", () => {
  // CI splits the benchmark across runners by hand, so nothing else notices a
  // provider that config.ts has and the workflow doesn't.
  test("the matrix runs every provider and command exactly once", async () => {
    // Bun.file reads the real file: the preload only mocks node:fs.
    const source = await Bun.file(WORKFLOW_PATH).text();
    // SAFETY: benchmark.yml is this repo's own workflow, and reading the
    // matrix below throws if the job isn't shaped like this.
    const workflow = Bun.YAML.parse(source) as Workflow;

    // An entry with no command leaves BENCH_COMMANDS empty, and the harness
    // then runs every command.
    const covered = workflow.jobs.benchmark.strategy.matrix.include.flatMap(
      ({ command, provider }) =>
        (command ? [command] : COMMANDS).map((name) => `${provider} ${name}`)
    );

    const expected = PROVIDERS.flatMap((provider) =>
      COMMANDS.map((command) => `${provider} ${command}`)
    );

    expect(covered.toSorted()).toEqual(expected.toSorted());
  });
});
