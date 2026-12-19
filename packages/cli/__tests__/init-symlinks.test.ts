import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import path from "node:path";

import { RULES_END, RULES_START } from "../src/data/rules";

// Run init in a separate process so the suite's filesystem mocks don't hide
// how the OS resolves a link in the middle of a path.
const init = (cwd: string, ...args: string[]) => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      path.join(import.meta.dir, "../src/index.ts"),
      "init",
      "--yes",
      "--quiet",
      "--skip-install",
      "--pm",
      "bun",
      "--linter",
      "oxlint",
      ...args,
    ],
    { cwd, env: { ...process.env, ULTRACITE_TEST: "" } }
  );

  return {
    exitCode: result.exitCode,
    output: result.stdout.toString() + result.stderr.toString(),
  };
};

const fs = globalThis.__realFileSystem;

describe("init with linked project files", () => {
  let root = "";
  let project = "";

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(tmpdir(), "ultracite-links-"));
    project = path.join(root, "project");
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "package.json"), '{"type":"commonjs"}');
  });

  afterEach(() => {
    fs.rmSync(root, { force: true, recursive: true });
  });

  test.each(["oxlint", "oxfmt"])(
    "leaves a linked %s rc file and the other migration inputs alone",
    (tool) => {
      const external = path.join(root, "outside.json");
      const input = path.join(project, `.${tool}rc.json`);
      const config = path.join(project, `${tool}.config.ts`);
      const original = "export default {};\n";
      fs.writeFileSync(external, '{"marker":"private-value"}');
      fs.symlinkSync(external, input, "file");
      fs.writeFileSync(config, original);

      const { exitCode, output } = init(project);

      expect(exitCode, output).toBe(0);
      expect(fs.existsSync(path.join(project, `${tool}.config.mts`))).toBe(
        false
      );
      expect(fs.readFileSync(config, "utf-8")).toBe(original);
      expect(fs.lstatSync(input).isSymbolicLink()).toBe(true);
      expect(output).toContain(`.${tool}rc.json`);
      expect(output).not.toContain("private-value");
    }
  );

  test.each(["oxlint", "oxfmt"])(
    "does not rename a linked %s config or consume its regular rc file",
    (tool) => {
      const external = path.join(root, "outside.ts");
      const config = path.join(project, `${tool}.config.ts`);
      const input = path.join(project, `.${tool}rc.jsonc`);
      fs.writeFileSync(external, "export default {};\n");
      fs.symlinkSync(external, config, "file");
      fs.writeFileSync(input, "{}");

      const { exitCode, output } = init(project);

      expect(exitCode, output).toBe(0);
      expect(fs.existsSync(path.join(project, `${tool}.config.mts`))).toBe(
        false
      );
      expect(fs.lstatSync(config).isSymbolicLink()).toBe(true);
      expect(fs.readFileSync(input, "utf-8")).toBe("{}");
      expect(output).toContain(`${tool}.config.ts`);
    }
  );

  test.each(["universal", "claude"])(
    "keeps legacy rules and retired hooks behind external directories with --agents %s",
    (agent) => {
      const rules = `${RULES_START}\n# Ultracite\n${RULES_END}\n`;

      const hook = JSON.stringify({
        hooks: {
          post_write_code: [
            { command: "npx ultracite fix --hook", show_output: true },
          ],
        },
      });

      const external = path.join(root, "shared");
      fs.mkdirSync(external);
      fs.writeFileSync(path.join(external, "CLAUDE.md"), rules);
      fs.writeFileSync(path.join(external, "hooks.json"), hook);

      for (const name of [".claude", ".windsurf"]) {
        fs.symlinkSync(external, path.join(project, name), "junction");
      }

      const { exitCode, output } = init(
        project,
        "--agents",
        agent,
        "--hooks",
        "devin"
      );

      expect(exitCode, output).toBe(0);
      expect(output).toContain(".claude/CLAUDE.md");
      expect(output).toContain(".windsurf/hooks.json");
      expect(fs.readFileSync(path.join(external, "CLAUDE.md"), "utf-8")).toBe(
        rules
      );
      expect(fs.readFileSync(path.join(external, "hooks.json"), "utf-8")).toBe(
        hook
      );
      expect(fs.existsSync(path.join(project, "AGENTS.md"))).toBe(true);
      expect(fs.existsSync(path.join(project, ".devin/hooks.v1.json"))).toBe(
        true
      );
    }
  );

  test("does not use linked external rules to auto-select an agent", () => {
    const external = path.join(root, "shared.md");
    const link = path.join(project, "GEMINI.md");
    fs.writeFileSync(external, `${RULES_START}\n# Ultracite\n${RULES_END}\n`);
    fs.symlinkSync(external, link, "file");

    const { exitCode, output } = init(project, "--agents", "universal");

    expect(exitCode, output).toBe(0);
    expect(output).toContain("GEMINI.md");
    expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
    expect(fs.existsSync(path.join(project, ".gemini/settings.json"))).toBe(
      false
    );
  });
});
