import { afterEach, describe, expect, mock, test } from "bun:test";

import {
  getUltraciteSkillInstallCommand,
  installUltraciteSkill,
} from "../src/skill";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// A dlxCommand that spells out its arguments, so the test sees exactly what
// would be spawned whatever other suites mocked nypm with.
mock.module("nypm", () => ({
  dlxCommand: (
    _packageManager: string,
    name: string,
    options: { args?: string[] } = {}
  ) => ["npx", name, ...(options.args ?? [])].join(" "),
}));

const mockSpawn = (status: number) => {
  const spawn = mock(() => ({ status, stdout: "" }));
  mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

  return spawn;
};

afterEach(() => {
  mock.module("../src/spawn-sync", () => ({
    spawnSync: globalThis.__realSpawnSync,
  }));
});

describe("installUltraciteSkill", () => {
  test("runs skills add non-interactively so it installs from init", () => {
    // With piped stdio and no --yes, `skills add` cancels its own prompts
    // and exits without installing anything.
    const spawn = mockSpawn(0);
    mockFileSystem({});

    const installed = installUltraciteSkill({
      packageManager: "npm",
      quiet: true,
    });

    restoreFileSystemMock();

    expect(installed).toBe(true);
    // Naming the agents stops `--yes` from installing to "all agents" when
    // it detects none, which wrote a stray top-level agent/ directory.
    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
      ],
      { stdio: "pipe" }
    );
  });

  test("also installs for agents whose project directory exists", () => {
    const spawn = mockSpawn(0);
    mockFileSystem({ ".claude": "", ".windsurf": "" });

    installUltraciteSkill({
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
        "claude-code",
        "windsurf",
      ],
      { stdio: "pipe" }
    );
  });

  test("installs for chosen agents that only read their own directory", () => {
    // AdaL, IBM Bob and Qoder never read .agents/skills, and a project that
    // just chose them doesn't have their directory yet.
    const spawn = mockSpawn(0);
    mockFileSystem({ ".qoder": "" });

    installUltraciteSkill({
      agents: ["codex", "adal", "bob", "qoder"],
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
        "qoder",
        "adal",
        "bob",
      ],
      { stdio: "pipe" }
    );
  });

  test("installs for Claude Code when it's chosen in a project without .claude", () => {
    // Claude Code reads skills only from .claude/skills, and choosing it
    // writes AGENTS.md, not a .claude directory the install could find (#902).
    const spawn = mockSpawn(0);
    mockFileSystem({});

    installUltraciteSkill({
      agents: ["universal", "claude"],
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
        "claude-code",
      ],
      { stdio: "pipe" }
    );
  });

  test("installs for Junie when it's chosen", () => {
    // Only Junie CLI reads .agents/skills, and only in a trusted project.
    const spawn = mockSpawn(0);
    mockFileSystem({});

    installUltraciteSkill({
      agents: ["junie"],
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
        "junie",
      ],
      { stdio: "pipe" }
    );
  });

  test("names an agent once when it's chosen and its directory exists", () => {
    const spawn = mockSpawn(0);
    mockFileSystem({ ".claude": "" });

    installUltraciteSkill({
      agents: ["claude"],
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
        "claude-code",
      ],
      { stdio: "pipe" }
    );
  });

  test("adds nothing for chosen agents that read .agents/skills", () => {
    const spawn = mockSpawn(0);
    mockFileSystem({});

    installUltraciteSkill({
      agents: ["universal", "codex", "gemini", "kiro-cli"],
      packageManager: "npm",
      quiet: true,
    });
    restoreFileSystemMock();

    expect(spawn).toHaveBeenCalledWith(
      "npx",
      [
        "skills",
        "add",
        "haydenbleasel/ultracite",
        "--yes",
        "--agent",
        "universal",
      ],
      { stdio: "pipe" }
    );
  });

  test("reports a failed install", () => {
    mockSpawn(1);

    const installed = installUltraciteSkill({
      packageManager: "npm",
      quiet: true,
    });

    expect(installed).toBe(false);
  });
});

describe("getUltraciteSkillInstallCommand", () => {
  test("suggests the interactive command for installing later", () => {
    expect(getUltraciteSkillInstallCommand("npm")).toBe(
      "npx skills add haydenbleasel/ultracite"
    );
  });
});
