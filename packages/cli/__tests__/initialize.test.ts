import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import nodePath from "node:path";
import process from "node:process";

import type { PackageManager } from "nypm";
import { minVersion } from "semver";

import cliPackageJson from "../package.json" with { type: "json" };
import { UltraciteSetupError } from "../src/config-resolution";
import {
  OXLINT_TOOLCHAIN_DEV_DEPENDENCIES,
  oxfmtFrameworkDevDependencies,
  toolchainPeerRanges,
} from "../src/dependencies";
import {
  initialize,
  initializeLefthook,
  initializeLintStaged,
  initializePreCommit,
  initializePrecommitHook,
  installDependencies,
  migrateLinterConfig,
  normalizeInitializeFlags,
  upsertAgents,
  upsertBiomeConfig,
  upsertEditorConfig,
  upsertEslintConfig,
  upsertHooks,
  upsertOxfmtConfig,
  upsertOxlintConfig,
  upsertPrettierConfig,
  upsertStylelintConfig,
  upsertTsConfig,
  upsertWorkspaceConfigs,
  validateInitializeFlags,
  findStaleLinterSetup,
} from "../src/initialize";
import { tsconfig } from "../src/tsconfig";
import * as utils from "../src/utils";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const npmPm: PackageManager = { command: "npm", name: "npm" };

// Other suites mock utils.detectLinter and the mock outlives them, so pin it
// here: init only falls back to the detected linter when no --linter is given,
// and these tests expect a project with no linter config.
const realUtils = { ...utils };
const mockDetectLinter = mock((): utils.Linter | null => null);

mock.module("../src/utils", () => ({
  ...realUtils,
  detectLinter: mockDetectLinter,
}));

afterAll(() => {
  mock.module("../src/utils", () => realUtils);
});

// Data package mocks are in preload.ts (must run before imports)

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  mkdir: mock(() => Promise.resolve()),
  readFile: mock(() => Promise.resolve('{"name": "test"}')),
  rm: mock(() => Promise.resolve()),
  writeFile: mock(() => Promise.resolve()),
}));

mock.module("../src/spawn-sync", () => ({
  spawnSync: mock(() => ({ status: 0, stdout: "[]" })),
}));

mock.module("nypm", () => ({
  addDevDependency: mock(() => Promise.resolve()),
  detectPackageManager: mock(() =>
    Promise.resolve({ name: "npm", warnings: [] })
  ),
  dlxCommand: mock((_pm: string, pkg: string, options?: { args?: string[] }) =>
    pkg === "skills"
      ? `npx skills ${options?.args?.join(" ") ?? ""}`.trim()
      : "npx ultracite fix"
  ),
  removeDependency: mock(() => Promise.resolve()),
}));

mock.module("fast-glob", () => ({
  default: mock(() => Promise.resolve([])),
}));

// noop function to satisfy linter
const noop = () => {
  // intentionally empty mock
};

// Run installDependencies for the Bun provider and return the names of the
// packages it installed.
const installBun = async (
  typeAware: boolean,
  jsPlugins: Parameters<typeof installDependencies>[6],
  withEditors: boolean
): Promise<string[]> => {
  const installedPackages: string[] = [];

  mock.module("nypm", () => ({
    addDevDependency: mock((pkg: string | string[]) => {
      installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

      return Promise.resolve();
    }),
    detectPackageManager: mock(() =>
      Promise.resolve({ name: "npm", warnings: [] })
    ),
    dlxCommand: mock(() => "npx ultracite fix"),
    removeDependency: mock(() => Promise.resolve()),
  }));
  mock.module("@clack/prompts", () => ({
    spinner: mock(() => ({
      message: mock(noop),
      start: mock(noop),
      stop: mock(noop),
    })),
  }));

  await installDependencies(
    npmPm,
    "bun",
    true,
    true,
    typeAware,
    [],
    jsPlugins,
    false,
    withEditors
  );

  return installedPackages.map((pkg) => pkg.slice(0, pkg.lastIndexOf("@")));
};

mock.module("@clack/prompts", () => ({
  cancel: mock(noop),
  confirm: mock(() => Promise.resolve(false)),
  intro: mock(noop),
  isCancel: mock(() => false),
  log: {
    error: mock(noop),
    info: mock(noop),
    success: mock(noop),
    warn: mock(noop),
  },
  multiselect: mock(() => Promise.resolve([])),
  outro: mock(noop),
  select: mock(() => Promise.resolve("biome")),
  spinner: mock(() => ({
    message: mock(noop),
    start: mock(noop),
    stop: mock(noop),
  })),
}));

const CANCEL = Symbol.for("cancel");

// Runs init with every prompt answered (Oxlint for the linter, nothing for
// the rest) except the one whose message contains `cancelledPrompt`, which
// the user cancels. Returns the spies that show whether setup went ahead.
const runCancelledInit = async (
  cancelledPrompt: string,
  flags: Parameters<typeof initialize>[0]
) => {
  const mockCancel = mock(noop);
  const mockSuccess = mock(noop);
  const mockWriteFile = mock(() => Promise.resolve());

  const answer = <Value>(prompt: { message: string }, value: Value) =>
    prompt.message.includes(cancelledPrompt) ? CANCEL : Promise.resolve(value);

  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.reject(new Error("ENOENT"))),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock(() => Promise.resolve('{"name": "test"}')),
    rm: mock(() => Promise.resolve()),
    writeFile: mockWriteFile,
  }));
  mock.module("@clack/prompts", () => ({
    cancel: mockCancel,
    confirm: mock(() => Promise.resolve(false)),
    intro: mock(noop),
    isCancel: mock((value) => value === CANCEL),
    log: {
      error: mock(noop),
      info: mock(noop),
      success: mockSuccess,
      warn: mock(noop),
    },
    multiselect: mock((prompt: { message: string }) => answer(prompt, [])),
    outro: mock(noop),
    select: mock((prompt: { message: string }) => answer(prompt, "oxlint")),
    spinner: mock(() => ({
      message: mock(noop),
      start: mock(noop),
      stop: mock(noop),
    })),
  }));
  mock.module("nypm", () => ({
    addDevDependency: mock(() => Promise.resolve()),
    detectPackageManager: mock(() =>
      Promise.resolve({ name: "npm", warnings: [] })
    ),
    dlxCommand: mock(() => "npx ultracite fix"),
    removeDependency: mock(() => Promise.resolve()),
  }));

  await initialize(flags);

  return { mockCancel, mockSuccess, mockWriteFile };
};

const expectStoppedBeforeSetup = ({
  mockCancel,
  mockSuccess,
  mockWriteFile,
}: Awaited<ReturnType<typeof runCancelledInit>>) => {
  expect(mockCancel).toHaveBeenCalledWith("Operation cancelled.");
  expect(mockWriteFile).not.toHaveBeenCalled();
  expect(mockSuccess).not.toHaveBeenCalled();
};

// A project whose `links` are symbolic links (path to target).
const mockLinkedProject = (
  initial: Record<string, string>,
  links: Record<string, string>
) => {
  const files = { ...initial };
  const resolve = (path: string): string => links[path] ?? path;

  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      resolve(path) in files
        ? Promise.resolve()
        : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((path: string) =>
      resolve(path) in files
        ? Promise.resolve(files[resolve(path)])
        : Promise.reject(new Error("ENOENT"))
    ),
    rm: mock(() => Promise.resolve()),
    writeFile: mock((path: string, content: string) => {
      files[path] = content;

      return Promise.resolve();
    }),
  }));
  mockFileSystem(files, links);
};

describe("initialize", () => {
  // Note: We don't call mock.restore() here because it causes issues
  // with module re-loading when the tests transition between each other

  test("shows editor config prompt when editors not specified", async () => {
    const mockMultiselect = mock(() => Promise.resolve([]));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mockMultiselect,
      outro: mock(noop),
      select: mock(() => Promise.resolve("biome")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    // --linter alone leaves the rest of init interactive.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockMultiselect).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Which editors do you want to configure (recommended)?",
      })
    );
  });

  test("shows agent file prompt when agents not specified", async () => {
    const mockMultiselect = mock(() => Promise.resolve([]));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mockMultiselect,
      outro: mock(noop),
      select: mock(() => Promise.resolve("biome")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    // --linter alone leaves the rest of init interactive.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockMultiselect).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Which agents do you use (optional)?",
        options: expect.arrayContaining([
          expect.objectContaining({
            label:
              "Universal (creates AGENTS.md for Codex, Devin, Lovable, and more)",
            value: "universal",
          }),
          expect.objectContaining({
            label:
              "Claude Code (creates AGENTS.md, imported from your CLAUDE.md)",
            value: "claude",
          }),
        ]),
      })
    );
  });

  test("shows hooks prompt when hooks not specified", async () => {
    const mockMultiselect = mock(() => Promise.resolve([]));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mockMultiselect,
      outro: mock(noop),
      select: mock(() => Promise.resolve("biome")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    // --linter alone leaves the rest of init interactive.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockMultiselect).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Which agent hooks do you want to enable (optional)?",
      })
    );
  });

  test("cancels when user cancels editor config prompt", async () => {
    expectStoppedBeforeSetup(
      await runCancelledInit("editors", { linter: "biome", skipInstall: true })
    );
  });

  test("cancels when user cancels agents prompt", async () => {
    expectStoppedBeforeSetup(
      await runCancelledInit("agents do you use", {
        linter: "biome",
        skipInstall: true,
      })
    );
  });

  test.each<Parameters<typeof initialize>[0]>([
    { pm: "npm" },
    { agents: [] },
    { editors: [] },
    { hooks: [] },
    { integrations: [] },
    { frameworks: [] },
    { "workspace-framework": [] },
  ])("skips every prompt when %p is passed", async (flags) => {
    const mockMultiselect = mock(() => Promise.resolve([]));
    const mockSelect = mock(() => Promise.resolve("biome"));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mockMultiselect,
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({ ...flags, skipInstall: true });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockMultiselect).not.toHaveBeenCalled();
  });

  test("uses eslint linter when selected", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mock(() => Promise.resolve("eslint")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "eslint",
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("uses oxlint linter when selected", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mock(() => Promise.resolve("oxlint")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "oxlint",
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("asks which optional Oxlint JS plugins to enable in interactive setup", async () => {
    const mockMultiselect = mock((promptOptions: { message?: string }) => {
      if (promptOptions.message?.includes("JS plugins")) {
        return Promise.resolve([
          "@interfere/landmines",
          "@shadcn/lint",
          "anti-slop",
          "eslint-plugin-github",
          "eslint-plugin-jsdoc",
          "eslint-plugin-sonarjs",
          "eslint-plugin-tsdoc",
          "oxlint-plugin-react-doctor",
        ]);
      }

      return Promise.resolve([]);
    });

    const writtenContents: string[] = [];

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mock((_path: string, content: string) => {
        writtenContents.push(content);

        return Promise.resolve();
      }),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mockMultiselect,
      outro: mock(noop),
      select: mock(() => Promise.resolve("oxlint")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    restoreFileSystemMock();
    await initialize({ skipInstall: true });

    expect(mockMultiselect).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Which JS plugins would you like to add (optional)?",
        options: [
          {
            hint: "strict rules against agent shortcuts in tests",
            label: "@interfere/landmines",
            value: "@interfere/landmines",
          },
          {
            hint: "design-system rules for Tailwind v4 components",
            label: "@shadcn/lint",
            value: "@shadcn/lint",
          },
          {
            hint: "vendored opinionated preset, nothing to install",
            label: "anti-slop",
            value: "anti-slop",
          },
          {
            hint: "report delete() and update() without where()",
            label: "eslint-plugin-drizzle",
            value: "eslint-plugin-drizzle",
          },
          { label: "eslint-plugin-github", value: "eslint-plugin-github" },
          {
            hint: "require docs for public TypeScript APIs",
            label: "eslint-plugin-jsdoc",
            value: "eslint-plugin-jsdoc",
          },
          {
            hint: "Playwright's rules, on your Playwright tests",
            label: "eslint-plugin-playwright",
            value: "eslint-plugin-playwright",
          },
          { label: "eslint-plugin-sonarjs", value: "eslint-plugin-sonarjs" },
          {
            hint: "validate TSDoc syntax in TypeScript comments",
            label: "eslint-plugin-tsdoc",
            value: "eslint-plugin-tsdoc",
          },
          {
            label: "oxlint-plugin-react-doctor",
            value: "oxlint-plugin-react-doctor",
          },
        ],
      })
    );
    expect(
      writtenContents.some((content) =>
        content.includes('"ultracite/oxlint/js-plugins"')
      )
    ).toBe(true);
    expect(
      writtenContents.some((content) =>
        content.includes('"ultracite/oxlint/anti-slop"')
      )
    ).toBe(true);
    expect(
      writtenContents.some((content) =>
        content.includes('"ultracite/oxlint/shadcn"')
      )
    ).toBe(true);
    expect(
      writtenContents.some((content) =>
        content.includes('"ultracite/oxlint/landmines"')
      )
    ).toBe(true);
  });

  test("installs Oxlint JS plugin dependencies when js-plugins flag is set", async () => {
    const installedPackages: string[] = [];

    const mockAddDep = mock((pkg: string | string[]) => {
      installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

      return Promise.resolve();
    });

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      "js-plugins": [
        "@interfere/landmines",
        "@shadcn/lint",
        "anti-slop",
        "eslint-plugin-github",
        "eslint-plugin-jsdoc",
        "eslint-plugin-sonarjs",
        "eslint-plugin-tsdoc",
        "oxlint-plugin-react-doctor",
      ],
      linter: "oxlint",
      pm: "npm",
      skipInstall: false,
    });

    expect(installedPackages).toContain("@interfere/landmines@^0.5.0");
    expect(installedPackages).toContain("@shadcn/lint@^0.2.5");
    expect(installedPackages).toContain("eslint-plugin-github@6.1.2");
    expect(installedPackages).toContain("eslint-plugin-jsdoc@^65.10.0");
    expect(installedPackages).toContain("eslint-plugin-sonarjs@^4.2.3");
    expect(installedPackages).toContain("eslint-plugin-tsdoc@^0.5.4");
    expect(installedPackages).toContain("oxlint-plugin-react-doctor@^0.9.23");
    // anti-slop is vendored inside ultracite — nothing to install for it.
    expect(installedPackages.every((pkg) => !pkg.includes("anti-slop"))).toBe(
      true
    );
  });

  test("installs oxlint-tsgolint when type-aware flag is set with oxlint", async () => {
    const installedPackages: string[] = [];

    const mockAddDep = mock((pkg: string | string[]) => {
      installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

      return Promise.resolve();
    });

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mock(() => Promise.resolve("oxlint")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "oxlint",
      pm: "npm",
      skipInstall: false,
      "type-aware": true,
    });

    expect(installedPackages).toContain(
      `oxlint-tsgolint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES["oxlint-tsgolint"]}`
    );
  });

  test("sets up the Bun provider on the Oxlint and oxfmt configs", async () => {
    const installedPackages: string[] = [];
    const written = new Map<string, string>();
    const warn = mock((_message: string) => {});

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      rm: mock(() => Promise.resolve()),
      writeFile: mock((filePath: string, content: string) => {
        written.set(String(filePath), content);

        return Promise.resolve();
      }),
    }));
    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: { error: mock(noop), info: mock(noop), success: mock(noop), warn },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mock(() => Promise.resolve("bun")),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));
    mock.module("nypm", () => ({
      addDevDependency: mock((pkg: string | string[]) => {
        installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

        return Promise.resolve();
      }),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: ["vue"],
      hooks: [],
      integrations: [],
      linter: "bun",
      pm: "npm",
      skipInstall: false,
      "type-aware": true,
    });

    expect(installedPackages).toEqual([expect.stringMatching(/^ultracite@/u)]);
    expect(written.get("./oxlint.config.mts")).toContain(
      'import { defineConfig } from "ultracite/bun";'
    );
    expect(written.get("./oxlint.config.mts")).toContain(
      'import vue from "ultracite/oxlint/vue";'
    );
    expect(written.get("./oxlint.config.mts")).toContain(
      "options: { typeAware: true },"
    );
    expect(written.get("./oxfmt.config.mts")).toContain(
      'import { defineConfig } from "ultracite/bun";'
    );
    expect(warn.mock.calls.flat()).toContainEqual(
      expect.stringContaining("Bun has no Vue rules")
    );
  });

  test.each([
    [["husky"], "npx ultracite fix --staged"],
    [["husky", "lint-staged"], "npx lint-staged"],
  ] as const)(
    "a Bun project with %j gets a hook that runs %s",
    async (integrations, command) => {
      const written = new Map<string, string>();

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        rm: mock(() => Promise.resolve()),
        writeFile: mock((filePath: string, content: string) => {
          written.set(String(filePath), content);

          return Promise.resolve();
        }),
      }));
      mock.module("@clack/prompts", () => ({
        cancel: mock(noop),
        confirm: mock(() => Promise.resolve(false)),
        intro: mock(noop),
        isCancel: mock(() => false),
        log: {
          error: mock(noop),
          info: mock(noop),
          success: mock(noop),
          warn: mock(noop),
        },
        multiselect: mock(() => Promise.resolve([])),
        outro: mock(noop),
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initialize({
        agents: [],
        editors: [],
        frameworks: [],
        hooks: [],
        integrations: [...integrations],
        linter: "bun",
        pm: "npm",
        skipInstall: true,
      });

      const hook = written.get("./.husky/pre-commit") ?? "";
      expect(hook).toContain(`\n${command}\n`);
      expect(hook).not.toContain("git diff");
    }
  );

  // Init can't rewrite a root config that takes a preset through a namespace
  // import, and says so. The root is then still an Oxlint config, and a
  // nested config moved to Bun would extend it from the other provider.
  test.each([
    [
      "one it can't rewrite",
      'import * as core from "ultracite/oxlint/core";',
      "core.default",
      false,
    ],
    ["one it can", 'import core from "ultracite/oxlint/core";', "core", true],
  ] as const)(
    "a switch to Bun with a root config that is %s",
    async (_name, presetImport, preset, moves) => {
      const written = mockInitProject({
        "./apps/web/oxlint.config.ts": oxlintWorkspace("react"),
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
${presetImport}

export default defineConfig({ extends: [${preset}] });
`,
      });

      try {
        await initialize({
          agents: [],
          editors: [],
          frameworks: [],
          hooks: [],
          integrations: [],
          linter: "bun",
          pm: "npm",
          skipInstall: true,
        });
      } finally {
        restoreFileSystemMock();
        mock.module("fast-glob", () => ({
          default: mock(() => Promise.resolve([])),
        }));
      }

      expect(written.has("./oxlint.config.ts")).toBe(moves);
      expect(written.get("./apps/web/oxlint.config.ts")).toBe(
        moves ? bunWorkspace("react") : undefined
      );
    }
  );

  // `fix` refuses `--staged` on every linter but Bun and Biome, so the hook
  // that leaves the staged files to Bun is only right when Bun is what `fix`
  // will run. A root config init couldn't move is still Oxlint's. This file
  // stubs detectLinter, so each case says what the project would be detected
  // as once init has run.
  test.each([
    [
      "one it can't rewrite",
      'import * as core from "ultracite/oxlint/core";',
      "core.default",
      "oxlint",
      "xargs -0 npx ultracite fix",
    ],
    [
      "one it can",
      'import core from "ultracite/oxlint/core";',
      "core",
      "bun",
      "\nnpx ultracite fix --staged\n",
    ],
  ] as const)(
    "the Husky hook of a switch to Bun with a root config that is %s",
    async (_name, presetImport, preset, detected, command) => {
      const written = mockInitProject({
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
${presetImport}

export default defineConfig({ extends: [${preset}] });
`,
      });

      mockDetectLinter.mockImplementation(() => detected);

      try {
        await initialize({
          agents: [],
          editors: [],
          frameworks: [],
          hooks: [],
          integrations: ["husky"],
          linter: "bun",
          pm: "npm",
          skipInstall: true,
        });
      } finally {
        mockDetectLinter.mockImplementation(() => null);
        restoreFileSystemMock();
        mock.module("fast-glob", () => ({
          default: mock(() => Promise.resolve([])),
        }));
      }

      expect(written.get("./.husky/pre-commit")).toContain(command);
    }
  );

  // Oxlint and Bun share the root config, so a project stays on the one that
  // config is written for when init can't rewrite it. The formatter config
  // and the packages have to be that provider's too: left on the one asked
  // for, an Astro project kept on Oxlint has no Astro formatting, and one
  // kept on Bun gets an option `bun fmt` has no use for.
  test.each([
    [
      "Bun",
      "bun",
      "oxlint",
      'import * as core from "ultracite/oxlint/core";',
      "core.default",
      "Oxlint",
    ],
    [
      "Oxlint",
      "oxlint",
      "ultracite/bun",
      'import * as core from "ultracite/oxlint/core";',
      "core.default",
      "Bun",
    ],
    [
      "Bun",
      "bun",
      "oxlint",
      'import core from "ultracite/oxlint/core";',
      "core",
      null,
    ],
    [
      "Oxlint",
      "oxlint",
      "ultracite/bun",
      'import core from "ultracite/oxlint/core";',
      "core",
      null,
    ],
  ] as const)(
    "a switch to %s (--linter %s) from a root config on %s that reads %s",
    async (_name, linter, from, presetImport, preset, stays) => {
      const warnings: string[] = [];

      const root = `import { defineConfig } from "${from}";
${presetImport}

export default defineConfig({ extends: [${preset}] });
`;

      const written = mockInitProject(
        {
          "./oxlint.config.ts": root,
          // The root config as findNearestFile looks it up.
          [nodePath.join(process.cwd(), "oxlint.config.ts")]: root,
          "package.json":
            '{ "name": "test", "devDependencies": { "astro": "^6.0.0" } }',
        },
        [],
        warnings
      );

      try {
        await initialize({
          agents: [],
          editors: [],
          frameworks: ["astro"],
          hooks: [],
          integrations: [],
          linter,
          pm: "npm",
          skipInstall: true,
        });
      } finally {
        restoreFileSystemMock();
        mock.module("fast-glob", () => ({
          default: mock(() => Promise.resolve([])),
        }));
      }

      const provider = stays ?? (linter === "bun" ? "Bun" : "Oxlint");
      // The mock package isn't an ES module one, so a new config is an .mts.
      const formatter = written.get("./oxfmt.config.mts") ?? "";
      const manifest = written.get("package.json") ?? "";

      expect(written.has("./oxlint.config.ts")).toBe(stays === null);
      expect(formatter).toContain(
        `import { defineConfig } from "${provider === "Bun" ? "ultracite/bun" : "oxfmt"}";`
      );
      // Oxfmt's option for Astro 6's whitespace. `bun fmt` skips .astro files.
      expect(formatter.includes("astro:")).toBe(provider === "Oxlint");
      expect(manifest.includes('"@astrojs/compiler-rs"')).toBe(
        provider === "Oxlint"
      );
      expect(
        warnings.filter((warning) => warning.startsWith("Staying on"))
      ).toEqual(
        stays === null
          ? []
          : [
              `Staying on ${stays}: init can't rewrite the root Oxlint config for ${stays === "Bun" ? "Oxlint" : "Bun"}, for the reason it gives below. The rest is set up for ${stays} too, so the project runs one of the two.`,
            ]
      );
    }
  );

  // An interactive run can keep the old linter's config, and `check` and
  // `fix` then go on running that linter. The hook has to work with it.
  test("the Husky hook of a move to Bun that keeps the ESLint config passes the staged files itself", async () => {
    const written = mockInitProject(
      { "./eslint.config.mjs": "export default [];\n" },
      ["husky"]
    );

    mockDetectLinter.mockImplementation(() => "eslint");

    try {
      await initialize({ linter: "bun", skipInstall: true });
    } finally {
      mockDetectLinter.mockImplementation(() => null);
      restoreFileSystemMock();
      mock.module("fast-glob", () => ({
        default: mock(() => Promise.resolve([])),
      }));
    }

    const hook = written.get("./.husky/pre-commit") ?? "";

    // The ESLint config was kept, and the Bun configs were still written.
    expect(written.has("./oxlint.config.mts")).toBe(true);
    expect(hook).toContain("xargs -0 npx ultracite fix");
    expect(hook).not.toContain("--staged");
  });

  const HUSKY_HOOK_PATH = "./.husky/pre-commit";

  // A project that was on Bun keeps `ultracite fix --staged` in its hook,
  // and Husky needn't be chosen again when init changes the linter. Oxlint
  // and ESLint reject the flag, so every commit would fail.
  test.each([
    ["oxlint", [], "xargs -0 npx ultracite fix"],
    ["eslint", [], "xargs -0 npx ultracite fix"],
    ["biome", [], "xargs -0 npx ultracite fix"],
    ["oxlint", ["lint-staged"], "\nnpx lint-staged\n"],
  ] as const)(
    "moving off Bun to %s with %j rewrites the staged hook",
    async (linter, integrations, command) => {
      const hook =
        'echo "before"\n# ultracite\n#!/bin/sh\nnpx ultracite fix --staged\n# ultracite end\nnpm test\n';

      const written = new Map<string, string>();
      const info = mock((_message: string) => {});

      mock.module("node:fs/promises", () => ({
        access: mock((filePath: string) =>
          filePath === HUSKY_HOOK_PATH
            ? Promise.resolve()
            : Promise.reject(new Error("ENOENT"))
        ),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          Promise.resolve(
            filePath === HUSKY_HOOK_PATH ? hook : '{"name": "test"}'
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mock((filePath: string, content: string) => {
          written.set(String(filePath), content);

          return Promise.resolve();
        }),
      }));
      mock.module("@clack/prompts", () => ({
        cancel: mock(noop),
        confirm: mock(() => Promise.resolve(false)),
        intro: mock(noop),
        isCancel: mock(() => false),
        log: {
          error: mock(noop),
          info,
          success: mock(noop),
          warn: mock(noop),
        },
        multiselect: mock(() => Promise.resolve([])),
        outro: mock(noop),
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));
      mockFileSystem({ [HUSKY_HOOK_PATH]: hook });

      try {
        await initialize({
          agents: [],
          editors: [],
          frameworks: [],
          hooks: [],
          integrations: [...integrations],
          linter,
          pm: "npm",
          skipInstall: true,
        });
      } finally {
        restoreFileSystemMock();
      }

      const rewritten = written.get("./.husky/pre-commit") ?? "";
      expect(rewritten).toContain(command);
      expect(rewritten).not.toContain("--staged");
      // The project's own commands on either side stay.
      expect(rewritten.startsWith('echo "before"\n# ultracite\n')).toBe(true);
      expect(rewritten.endsWith("# ultracite end\nnpm test\n")).toBe(true);
      expect(info.mock.calls.flat()).toContainEqual(
        expect.stringContaining(
          "Updated the Ultracite section of .husky/pre-commit"
        )
      );
    }
  );

  test.each([
    // Still on Bun: the hook is the right one.
    [
      "bun",
      "# ultracite\n#!/bin/sh\nnpx ultracite fix --staged\n# ultracite end\n",
    ],
    // Not init's section, so not init's to change.
    ["oxlint", "npx ultracite fix --staged\n"],
    ["oxlint", "# ultracite\n#!/bin/sh\nnpx lint-staged\n# ultracite end\n"],
  ] as const)(
    "init for %s without Husky leaves the hook %j alone",
    async (linter, hook) => {
      const written = new Map<string, string>();

      mock.module("node:fs/promises", () => ({
        access: mock((filePath: string) =>
          filePath === HUSKY_HOOK_PATH
            ? Promise.resolve()
            : Promise.reject(new Error("ENOENT"))
        ),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          Promise.resolve(
            filePath === HUSKY_HOOK_PATH ? hook : '{"name": "test"}'
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mock((filePath: string, content: string) => {
          written.set(String(filePath), content);

          return Promise.resolve();
        }),
      }));
      mock.module("@clack/prompts", () => ({
        cancel: mock(noop),
        confirm: mock(() => Promise.resolve(false)),
        intro: mock(noop),
        isCancel: mock(() => false),
        log: {
          error: mock(noop),
          info: mock(noop),
          success: mock(noop),
          warn: mock(noop),
        },
        multiselect: mock(() => Promise.resolve([])),
        outro: mock(noop),
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));
      mockFileSystem({ [HUSKY_HOOK_PATH]: hook });

      try {
        await initialize({
          agents: [],
          editors: [],
          frameworks: [],
          hooks: [],
          integrations: [],
          linter,
          pm: "npm",
          skipInstall: true,
        });
      } finally {
        restoreFileSystemMock();
      }

      expect(written.has("./.husky/pre-commit")).toBe(false);
    }
  );

  test("completes successfully with minimal options", async () => {
    const mockLog = {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: mock(noop),
    };

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: mockLog,
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockLog.success).toHaveBeenCalled();
  });

  test("detects package manager when not provided", async () => {
    const mockDetect = mock(() =>
      Promise.resolve({ name: "pnpm", warnings: [] })
    );

    const mockLog = {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: mock(noop),
    };

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mockDetect,
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: mockLog,
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      integrations: [],
      skipInstall: true,
    });

    expect(mockDetect).toHaveBeenCalled();
    expect(mockLog.info).toHaveBeenCalled();
  });

  test("rejects unsupported explicit package managers before installing", async () => {
    const mockAddDep = mock(() => Promise.resolve());

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await expect(
      initialize({
        agents: [],
        editors: [],
        frameworks: [],
        hooks: [],
        integrations: [],
        linter: "biome",
        pm: "node",
        quiet: true,
      })
    ).rejects.toThrow('Unknown --pm value "node"');
    expect(mockAddDep).not.toHaveBeenCalled();
  });

  test("rejects unsupported detected package managers before installing", async () => {
    const mockAddDep = mock(() => Promise.resolve());

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ command: "node", name: "node", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await expect(
      initialize({
        agents: [],
        editors: [],
        frameworks: [],
        hooks: [],
        integrations: [],
        linter: "biome",
        quiet: true,
      })
    ).rejects.toThrow('Unsupported package manager "node"');
    expect(mockAddDep).not.toHaveBeenCalled();
  });

  test("rejects invalid --workspace-framework values before installing", async () => {
    const mockAddDep = mock(() => Promise.resolve());

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    const result = initialize({
      linter: "oxlint",
      pm: "npm",
      quiet: true,
      "workspace-framework": ["../outside=react"],
    });

    await expect(result).rejects.toBeInstanceOf(UltraciteSetupError);
    await expect(result).rejects.toThrow(
      'Invalid --workspace-framework value "../outside=react"'
    );
    expect(mockAddDep).not.toHaveBeenCalled();
  });

  test("accepts nub as an explicit package manager", async () => {
    const mockAddDep = mock(
      (
        _packages: string[],
        _options: { packageManager: { command: string } }
      ) => Promise.resolve()
    );

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() => Promise.resolve()),
      dlxCommand: mock(() => "nub dlx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "biome",
      pm: "nub",
      quiet: true,
    });

    expect(mockAddDep).toHaveBeenCalled();
    expect(mockAddDep.mock.calls[0]?.[1].packageManager.command).toBe("nub");
  });

  test("accepts nub when detected from a lockfile", async () => {
    const mockAddDep = mock(
      (
        _packages: string[],
        _options: { packageManager: { command: string } }
      ) => Promise.resolve()
    );

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ command: "nub", name: "nub", warnings: [] })
      ),
      dlxCommand: mock(() => "nub dlx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "biome",
      quiet: true,
    });

    expect(mockAddDep).toHaveBeenCalled();
    expect(mockAddDep.mock.calls[0]?.[1].packageManager.command).toBe("nub");
  });

  test("accepts aube as an explicit package manager", async () => {
    const mockAddDep = mock(
      (
        _packages: string[],
        _options: { packageManager: { command: string } }
      ) => Promise.resolve()
    );

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() => Promise.resolve()),
      dlxCommand: mock(() => "aube dlx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "biome",
      pm: "aube",
      quiet: true,
    });

    expect(mockAddDep).toHaveBeenCalled();
    expect(mockAddDep.mock.calls[0]?.[1].packageManager.command).toBe("aube");
  });

  test("accepts upm as an explicit package manager", async () => {
    const mockAddDep = mock(
      (
        _packages: string[],
        _options: { packageManager: { command: string } }
      ) => Promise.resolve()
    );

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() => Promise.resolve()),
      dlxCommand: mock(() => "upm dlx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "biome",
      pm: "upm",
      quiet: true,
    });

    expect(mockAddDep).toHaveBeenCalled();
    expect(mockAddDep.mock.calls[0]?.[1].packageManager.command).toBe("upm");
  });

  test("installs dependencies when skipInstall is false", async () => {
    const mockAddDep = mock(() => Promise.resolve());

    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: false,
    });

    expect(mockAddDep).toHaveBeenCalled();
  });

  test("creates editor configs when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: ["vscode", "zed"],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("creates agent configs when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: ["claude", "cline"],
      editors: [],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("supports --editors universal as a .vscode/settings.json alias", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: ["universal", "vscode"],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    const editorWrites = mockWriteFile.mock.calls.filter(
      (call) => call[0] === ".vscode/settings.json"
    );

    expect(editorWrites).toHaveLength(1);
  });

  test("supports --agents universal as an AGENTS.md alias", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: ["universal", "codex"],
      editors: [],
      frameworks: [],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    const agentWrites = mockWriteFile.mock.calls.filter(
      (call) => call[0] === "AGENTS.md"
    );

    expect(agentWrites).toHaveLength(1);
  });

  test("prompts to install the Ultracite skill after initialization", async () => {
    const mockSelect = mock(() => Promise.resolve("skip"));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    // --linter alone leaves init interactive, so it would ask about the skill.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Do you want to install the Ultracite skill?",
        options: [
          expect.objectContaining({
            label: "Yes, install it",
            value: "install",
          }),
          expect.objectContaining({
            label: "No, I'll do it later",
            value: "skip",
          }),
        ],
      })
    );
  });

  test("skips the skill prompt when the Ultracite skill is installed globally", async () => {
    const mockInfo = mock(noop);
    const mockSelect = mock(() => Promise.resolve("skip"));

    const mockSpawn = mock((_command: string, args: string[]) => {
      if (args[1] === "list" && !args.includes("-g")) {
        return { status: 0, stdout: "[]" };
      }

      if (args[1] === "list" && args.includes("-g")) {
        return {
          status: 0,
          stdout: JSON.stringify([
            {
              agents: ["Claude Code"],
              name: "ultracite",
              path: "/Users/test/.claude/skills/ultracite",
              scope: "global",
            },
          ]),
        };
      }

      return { status: 0, stdout: "[]" };
    });

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(
        (_pm: string, pkg: string, options?: { args?: string[] }) =>
          pkg === "skills"
            ? `npx skills ${options?.args?.join(" ") ?? ""}`.trim()
            : "npx ultracite fix"
      ),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mockInfo,
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    // --linter alone leaves init interactive, so it would ask about the skill.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockSpawn).toHaveBeenCalledWith(
      "npx",
      ["skills", "list", "--json"],
      expect.objectContaining({
        stdio: "pipe",
      })
    );
    expect(mockSpawn).toHaveBeenCalledWith(
      "npx",
      ["skills", "list", "-g", "--json"],
      expect.objectContaining({
        stdio: "pipe",
      })
    );
    expect(mockSpawn).not.toHaveBeenCalledWith(
      "npx",
      ["skills", "add", "haydenbleasel/ultracite"],
      expect.anything()
    );
    expect(mockInfo).not.toHaveBeenCalledWith(
      expect.stringContaining("You can install the Ultracite skill later")
    );
  });

  test("skips the skill prompt when the Ultracite skill is installed locally", async () => {
    const mockInfo = mock(noop);
    const mockSelect = mock(() => Promise.resolve("skip"));

    const mockSpawn = mock((_command: string, args: string[]) => {
      if (args[1] === "list" && !args.includes("-g")) {
        return {
          status: 0,
          stdout: JSON.stringify([
            {
              agents: ["Claude Code"],
              name: "ultracite",
              path: "/repo/.claude/skills/ultracite",
              scope: "project",
            },
          ]),
        };
      }

      return { status: 0, stdout: "[]" };
    });

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(
        (_pm: string, pkg: string, options?: { args?: string[] }) =>
          pkg === "skills"
            ? `npx skills ${options?.args?.join(" ") ?? ""}`.trim()
            : "npx ultracite fix"
      ),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mockInfo,
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    // --linter alone leaves init interactive, so it would ask about the skill.
    await initialize({ linter: "biome", skipInstall: true });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockSpawn).toHaveBeenCalledWith(
      "npx",
      ["skills", "list", "--json"],
      expect.objectContaining({
        stdio: "pipe",
      })
    );
    expect(mockSpawn).not.toHaveBeenCalledWith(
      "npx",
      ["skills", "list", "-g", "--json"],
      expect.anything()
    );
    expect(mockInfo).not.toHaveBeenCalledWith(
      expect.stringContaining("You can install the Ultracite skill later")
    );
  });

  test("installs the Ultracite skill when requested", async () => {
    const mockSpawn = mock(() => ({ status: 0 }));
    const mockSelect = mock(() => Promise.resolve("skip"));

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock((_pm: string, pkg: string) =>
        pkg === "skills"
          ? "npx skills add haydenbleasel/ultracite"
          : "npx ultracite fix"
      ),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      installSkill: true,
      integrations: [],
      linter: "biome",
      pm: "npm",
      skipInstall: true,
    });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockSpawn).toHaveBeenCalledWith(
      "npx",
      ["skills", "add", "haydenbleasel/ultracite"],
      expect.objectContaining({
        stdio: "pipe",
      })
    );
  });

  test("skips the skill prompt when every question is answered by a flag", async () => {
    const mockSelect = mock(() => Promise.resolve("install"));
    const mockSpawn = mock(() => ({ status: 0 }));

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mockSelect,
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      linter: "biome",
      pm: "npm",
      quiet: true,
      skipInstall: true,
    });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("sets up integrations when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      integrations: ["husky", "lint-staged"],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("updates husky when hook already exists", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      // Access resolves for pre-commit hook (exists check)
      access: mock((path: string) => {
        if (path === "./.husky/pre-commit") {
          return Promise.resolve();
        }

        return Promise.reject(new Error("ENOENT"));
      }),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock((path: string) => {
        if (path === "./.husky/pre-commit") {
          return Promise.resolve('#!/bin/sh\necho "existing"');
        }

        return Promise.resolve('{"name": "test"}');
      }),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: ["husky"],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("sets up hooks when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: ["cursor", "windsurf", "codebuddy", "claude"],
      integrations: [],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("sets up lefthook integration when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: ["lefthook"],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("sets up pre-commit integration when specified", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: ["pre-commit"],
      pm: "npm",
      skipInstall: true,
    });

    expect(mockWriteFile).toHaveBeenCalled();
  });

  test("shows warnings when package manager detected with warnings", async () => {
    const mockLog = {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: mock(noop),
    };

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({
          name: "npm",
          warnings: ["Some warning about lockfile"],
        })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: mockLog,
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await initialize({
      agents: [],
      editors: [],
      frameworks: [],
      hooks: [],
      integrations: [],
      skipInstall: true,
    });

    expect(mockLog.warn).toHaveBeenCalled();
  });

  test("throws error when no package manager detected", async () => {
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() => Promise.resolve(null)),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    await expect(async () => {
      await initialize({
        agents: [],
        editors: [],
        frameworks: [],
        hooks: [],
        integrations: [],
        skipInstall: true,
      });
    }).toThrow("No package manager detected");
  });

  test("exits with error on failure", async () => {
    const mockLog = {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: mock(noop),
    };

    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: mockLog,
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.reject(new Error("Install failed"))),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));

    await expect(async () => {
      await initialize({
        agents: [],
        editors: [],
        frameworks: [],
        integrations: [],
        pm: "npm",
        skipInstall: false,
      });
    }).toThrow("Install failed");

    expect(mockLog.error).toHaveBeenCalled();
  });
});

const oxlintWorkspace = (
  preset: string
) => `import { defineConfig } from "oxlint";
import ${preset} from "ultracite/oxlint/${preset}";

import root from "../../oxlint.config.ts";

export default defineConfig({ extends: [root, ${preset}] });
`;

const bunWorkspace = (preset: string) =>
  oxlintWorkspace(preset).replace('"oxlint"', '"ultracite/bun"');

const NESTED_OXLINT_CONFIG_RE = /^\.\/(?<path>.+\/oxlint\.config\.m?ts)$/u;

// What a scan of the project for nested Oxlint config modules finds.
const nestedConfigsIn = (files: Record<string, string>) => () =>
  Promise.resolve(
    Object.keys(files).flatMap((file) => {
      const nested = NESTED_OXLINT_CONFIG_RE.exec(file)?.groups?.path;

      return nested ? [nested] : [];
    })
  );

// A monorepo holding `files`, scanned for nested configs by `scan`.
const mockMonorepo = (
  files: Record<string, string>,
  scan: () => Promise<string[]> = nestedConfigsIn(files)
) => {
  const written = new Map<string, string>();
  const info = mock((_message: string) => {});
  const warn = mock((_message: string) => {});

  mock.module("node:fs/promises", () => ({
    access: mock((filePath: string) =>
      filePath in files
        ? Promise.resolve()
        : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((filePath: string) =>
      filePath in files
        ? Promise.resolve(files[filePath])
        : Promise.reject(new Error("ENOENT"))
    ),
    writeFile: mock((filePath: string, content: string) => {
      written.set(String(filePath), content);

      return Promise.resolve();
    }),
  }));
  mock.module("@clack/prompts", () => ({
    log: { error: mock(noop), info, success: mock(noop), warn },
    spinner: mock(() => ({
      message: mock(noop),
      start: mock(noop),
      stop: mock(noop),
    })),
  }));
  mock.module("fast-glob", () => ({ default: mock(scan) }));
  mockFileSystem(files);

  return { info, warn, written };
};

// A project holding `files` for a whole init run, in which an interactive
// run picks `integrations` and turns every other question down. Returns what
// it writes.
const mockInitProject = (
  files: Record<string, string>,
  integrations: string[] = [],
  warnings: string[] = []
) => {
  const written = new Map<string, string>();

  mock.module("node:fs/promises", () => ({
    access: mock((filePath: string) =>
      filePath in files
        ? Promise.resolve()
        : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((filePath: string) =>
      Promise.resolve(files[filePath] ?? '{"name": "test", "type": "module"}')
    ),
    rm: mock(() => Promise.resolve()),
    writeFile: mock((filePath: string, content: string) => {
      written.set(String(filePath), content);

      return Promise.resolve();
    }),
  }));
  mock.module("@clack/prompts", () => ({
    cancel: mock(noop),
    confirm: mock(() => Promise.resolve(false)),
    intro: mock(noop),
    isCancel: mock(() => false),
    log: {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: mock((message: string) => {
        warnings.push(message);
      }),
    },
    multiselect: mock((prompt: { message: string }) =>
      Promise.resolve(
        prompt.message.startsWith("Would you like any") ? integrations : []
      )
    ),
    outro: mock(noop),
    spinner: mock(() => ({
      message: mock(noop),
      start: mock(noop),
      stop: mock(noop),
    })),
  }));
  mock.module("fast-glob", () => ({
    default: mock(nestedConfigsIn(files)),
  }));
  mockFileSystem(files);

  return written;
};

describe("helper functions", () => {
  // Note: We don't call mock.restore() here because it causes issues
  // with module re-loading when the tests transition between each other

  describe("installDependencies", () => {
    test("keeps a project's own check script and adds the missing fix script", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const warn = mock((_message: string) => {});

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              name: "app",
              scripts: { check: "tsc --noEmit && vitest run" },
            })
          )
        ),
        writeFile: mockWriteFile,
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", false, false);

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.at(-1)?.[1] ?? ""
      );

      expect(packageJson.scripts).toEqual({
        check: "tsc --noEmit && vitest run",
        fix: "ultracite fix",
      });
      expect(warn.mock.calls[0]?.[0]).toContain(
        'package.json already has a "check" script'
      );
    });

    test("leaves Ultracite scripts with extra flags alone without warning", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const warn = mock((_message: string) => {});

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              name: "app",
              scripts: {
                check: "ultracite check --type-aware",
                fix: "ultracite fix --type-aware",
              },
            })
          )
        ),
        writeFile: mockWriteFile,
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", false, false);

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.at(-1)?.[1] ?? ""
      );

      expect(packageJson.scripts).toEqual({
        check: "ultracite check --type-aware",
        fix: "ultracite fix --type-aware",
      });
      expect(warn).not.toHaveBeenCalled();
    });

    test("installs dependencies when install is true", async () => {
      const mockAddDep = mock(() => Promise.resolve());
      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "biome", true);
      expect(mockAddDep).toHaveBeenCalled();
    });

    test("reports a failed install as a setup error", async () => {
      mock.module("nypm", () => ({
        addDevDependency: mock(() =>
          Promise.reject(new Error("npm error code ERESOLVE"))
        ),
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          error: mock(noop),
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      const install = installDependencies(npmPm, "biome", true);
      await expect(install).rejects.toBeInstanceOf(UltraciteSetupError);
      await expect(install).rejects.toThrow("ultracite init");
    });

    test("updates package.json when install is false", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "biome", false);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("installs eslint dependencies when linter is eslint", async () => {
      const installedPackages: string[] = [];

      const mockAddDep = mock((pkg: string | string[]) => {
        installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

        return Promise.resolve();
      });

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "eslint", true);
      expect(mockAddDep).toHaveBeenCalled();
      expect(installedPackages).toContain("eslint@^10.9.0");
      expect(installedPackages).toContain("@eslint/js@^10.0.1");
      expect(installedPackages).toContain("eslint-plugin-github@6.1.2");
      expect(installedPackages).not.toContain("eslint@latest");
    });

    test("installs oxlint dependencies when linter is oxlint", async () => {
      const mockAddDep = mock(() => Promise.resolve());

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", true);
      expect(mockAddDep).toHaveBeenCalled();
    });

    test("updates package.json with eslint deps when install is false", async () => {
      const writtenContents: string[] = [];

      const mockWriteFile = mock((_path: string, content: string) => {
        writtenContents.push(content);

        return Promise.resolve();
      });

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "eslint", false);
      expect(mockWriteFile).toHaveBeenCalled();
      expect(
        writtenContents.some((content) =>
          content.includes('"eslint": "^10.9.0"')
        )
      ).toBe(true);
      expect(
        writtenContents.some((content) =>
          content.includes('"eslint-plugin-github": "6.1.2"')
        )
      ).toBe(true);
    });

    test("overrides the eslint peer of plugins behind ESLint 10, on npm only", async () => {
      const written: string[] = [];
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mock((_path: string, content: string) => {
          written.push(content);

          return Promise.resolve();
        }),
      }));
      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "eslint", false, true, false, ["react"]);

      const withOverrides = written.find((content) =>
        content.includes('"overrides"')
      );

      expect(JSON.parse(withOverrides ?? "{}").overrides).toEqual({
        "eslint-plugin-jsx-a11y": { eslint: "$eslint" },
        "eslint-plugin-react": { eslint: "$eslint" },
      });

      written.length = 0;
      const pnpmPm: PackageManager = { command: "pnpm", name: "pnpm" };
      await installDependencies(pnpmPm, "eslint", false, true, false, [
        "react",
      ]);

      expect(written.some((content) => content.includes('"overrides"'))).toBe(
        false
      );
    });

    test("installs what eslint-plugin-drizzle requires, with a typescript peer override on npm", async () => {
      const written: string[] = [];
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            '{"name": "test", "devDependencies": {"typescript": "^7.1.0"}}'
          )
        ),
        writeFile: mock((_path: string, content: string) => {
          written.push(content);

          return Promise.resolve();
        }),
      }));

      const install = async (packageManager: PackageManager) => {
        written.length = 0;
        await installDependencies(
          packageManager,
          "oxlint",
          false,
          true,
          false,
          ["drizzle"],
          ["eslint-plugin-drizzle"]
        );
      };

      await install(npmPm);

      const dependencies = written.find((content) =>
        content.includes('"eslint-plugin-drizzle"')
      );

      const overrides = written.find((content) =>
        content.includes('"overrides"')
      );

      expect(JSON.parse(dependencies ?? "{}").devDependencies).toMatchObject({
        "@typescript-eslint/utils":
          cliPackageJson.devDependencies["@typescript-eslint/utils"],
        "eslint-plugin-drizzle":
          cliPackageJson.devDependencies["eslint-plugin-drizzle"],
      });
      expect(JSON.parse(overrides ?? "{}").overrides).toEqual({
        "@typescript-eslint/utils": { typescript: "$typescript" },
      });

      await install({ command: "pnpm", name: "pnpm" });

      expect(written.join("\n")).toContain('"@typescript-eslint/utils"');
      expect(written.join("\n")).not.toContain('"overrides"');
    });

    test("updates package.json with oxlint deps when install is false", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", false);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("installs oxlint-tsgolint when type-aware is true", async () => {
      const installedPackages: string[] = [];

      const mockAddDep = mock((pkg: string | string[]) => {
        installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

        return Promise.resolve();
      });

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", true, true, true);
      expect(installedPackages).toContain(
        `oxlint-tsgolint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES["oxlint-tsgolint"]}`
      );
    });

    test("does not install oxlint-tsgolint when type-aware is false", async () => {
      const installedPackages: string[] = [];

      const mockAddDep = mock((pkg: string) => {
        installedPackages.push(pkg);

        return Promise.resolve();
      });

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", true, true, false);
      expect(installedPackages).not.toContain(
        `oxlint-tsgolint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES["oxlint-tsgolint"]}`
      );
    });

    test("installs the Astro compiler only for Astro projects on Oxlint", async () => {
      const installedPackages: string[] = [];

      const mockAddDep = mock((pkg: string | string[]) => {
        installedPackages.push(...(Array.isArray(pkg) ? pkg : [pkg]));

        return Promise.resolve();
      });

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      const compiler = `@astrojs/compiler-rs@${oxfmtFrameworkDevDependencies.astro?.["@astrojs/compiler-rs"]}`;

      await installDependencies(npmPm, "oxlint", true, true, false, ["astro"]);
      expect(installedPackages).toContain(compiler);

      installedPackages.length = 0;
      await installDependencies(npmPm, "oxlint", true, true, false, ["react"]);
      expect(installedPackages).not.toContain(compiler);

      // `bun fmt` doesn't format .astro files, so a Bun project never sets
      // Oxfmt's option for them, even with editors set up.
      installedPackages.length = 0;
      await installDependencies(
        npmPm,
        "bun",
        true,
        true,
        false,
        ["astro"],
        [],
        false,
        true
      );
      expect(installedPackages).toContain(
        `oxfmt@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxfmt}`
      );
      expect(installedPackages).not.toContain(compiler);
    });

    // Bun lints and formats with its own tools, so it needs oxlint and oxfmt
    // (and oxlint-tsgolint, for type-aware rules) only for the editor
    // extensions, but the JS plugins it loads from node_modules.
    test("installs only what the Bun provider uses", async () => {
      expect(await installBun(true, [], false)).toEqual(["ultracite"]);
      expect(await installBun(false, [], true)).toEqual([
        "ultracite",
        "oxlint",
        "oxfmt",
      ]);
      expect(await installBun(true, [], true)).toEqual([
        "ultracite",
        "oxlint",
        "oxfmt",
        "oxlint-tsgolint",
      ]);
      expect(
        await installBun(false, ["anti-slop", "eslint-plugin-sonarjs"], false)
      ).toEqual(["ultracite", "eslint-plugin-sonarjs"]);
    });

    test("updates package.json with oxlint-tsgolint when type-aware and install is false", async () => {
      const writtenContents: string[] = [];

      const mockWriteFile = mock((_path: string, content: string) => {
        writtenContents.push(content);

        return Promise.resolve();
      });

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "oxlint", false, true, true);
      expect(mockWriteFile).toHaveBeenCalled();
      expect(writtenContents.some((c) => c.includes("oxlint-tsgolint"))).toBe(
        true
      );
    });

    test("does not pass workspace flag to npm in a monorepo", async () => {
      // Regression: npm's `--workspaces` installs in every workspace package,
      // so passing it for a root dev-dep install fails with
      // "No workspaces found!" when patterns match nothing. See issues #214,
      // #241 and a 2026-05 report against 7.6.4.
      const calls: { workspace: boolean | string }[] = [];

      const mockAddDep = mock(
        (_pkg: string | string[], opts: { workspace: boolean | string }) => {
          calls.push({ workspace: opts.workspace });

          return Promise.resolve();
        }
      );

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => '{"workspaces": ["packages/*"]}'),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(npmPm, "biome", true);

      expect(mockAddDep).toHaveBeenCalled();
      expect(calls.every((c) => c.workspace === false)).toBe(true);
    });

    test("passes workspace flag to pnpm in a monorepo", async () => {
      const pnpmPm: PackageManager = { command: "pnpm", name: "pnpm" };
      const calls: { workspace: boolean | string }[] = [];

      const mockAddDep = mock(
        (_pkg: string | string[], opts: { workspace: boolean | string }) => {
          calls.push({ workspace: opts.workspace });

          return Promise.resolve();
        }
      );

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => '{"workspaces": ["packages/*"]}'),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "pnpm", warnings: [] })
        ),
        dlxCommand: mock(() => "pnpm dlx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(pnpmPm, "biome", true);

      expect(mockAddDep).toHaveBeenCalled();
      expect(calls.some((c) => c.workspace === true)).toBe(true);
    });

    test("installs at the workspace root with nub in a monorepo", async () => {
      // nub refuses root installs without `--workspace-root`, which nypm
      // passes for nub (as for pnpm and aube) when `workspace` is set.
      const nubPm: PackageManager = { command: "nub", name: "nub" };

      const calls: { packageManager: PackageManager; workspace: boolean }[] =
        [];

      const mockAddDep = mock(
        (
          _pkg: string | string[],
          opts: { packageManager: PackageManager; workspace: boolean }
        ) => {
          calls.push({
            packageManager: opts.packageManager,
            workspace: opts.workspace,
          });

          return Promise.resolve();
        }
      );

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => '{"workspaces": ["packages/*"]}'),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "nub", warnings: [] })
        ),
        dlxCommand: mock(() => "nub dlx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await installDependencies(nubPm, "biome", true);

      expect(calls.length).toBeGreaterThan(0);
      expect(calls[0]?.workspace).toBe(true);
      expect(calls[0]?.packageManager).toEqual({
        command: "nub",
        name: "nub",
      });
    });
  });

  test("findStaleLinterSetup lists what a JS plugin brought in", async () => {
    mockFileSystem({});
    mock.module("node:fs/promises", () => ({
      readFile: mock(() =>
        Promise.resolve(
          '{ "devDependencies": { "@typescript-eslint/utils": "^8.75.0", "eslint-plugin-drizzle": "^0.2.3", "typescript": "^7.1.0" } }'
        )
      ),
    }));

    try {
      expect(await findStaleLinterSetup("biome")).toEqual([
        "@typescript-eslint/utils (devDependencies)",
        "eslint-plugin-drizzle (devDependencies)",
      ]);
    } finally {
      restoreFileSystemMock();
    }
  });

  describe("migrateLinterConfig", () => {
    test("removes stale Biome and ESLint config when migrating to oxlint", async () => {
      const removedFiles: string[] = [];

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (
            [
              "./biome.jsonc",
              "./eslint.config.mjs",
              "./prettier.config.mjs",
              "./stylelint.config.mjs",
            ].includes(path)
          ) {
            return;
          }

          throw new Error("ENOENT");
        }),
        lstatSync: mock(() => ({ isSymbolicLink: () => false })),
        mkdirSync: mock(() => {}),
        realpathSync: mock((path: string) => path),
      }));

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              devDependencies: {
                "@biomejs/biome": "latest",
                eslint: "latest",
                oxfmt: "latest",
                oxlint: "latest",
                prettier: "latest",
                stylelint: "latest",
                ultracite: "latest",
              },
              prettier: {},
              stylelint: {},
            })
          )
        ),
        rm: mock((path: string) => {
          removedFiles.push(path);

          return Promise.resolve();
        }),
        writeFile: mockWriteFile,
      }));

      await migrateLinterConfig("oxlint", true);

      expect(removedFiles).toContain("./biome.jsonc");
      expect(removedFiles).toContain("./eslint.config.mjs");
      expect(removedFiles).toContain("./prettier.config.mjs");
      expect(removedFiles).toContain("./stylelint.config.mjs");
      expect(removedFiles).not.toContain("./oxlint.config.ts");
      expect(removedFiles).not.toContain("./oxfmt.config.ts");

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.at(-1)?.[1] ?? ""
      );

      expect(packageJson.devDependencies).toEqual({
        oxfmt: "latest",
        oxlint: "latest",
        ultracite: "latest",
      });
      expect(packageJson.prettier).toBeUndefined();
      expect(packageJson.stylelint).toBeUndefined();
    });

    test("keeps eslint-plugin-tsdoc when moving to ESLint", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mockFileSystem({});
      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              devDependencies: {
                eslint: "latest",
                "eslint-plugin-tsdoc": "latest",
                oxlint: "latest",
                "oxlint-plugin-react-doctor": "latest",
              },
            })
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mockWriteFile,
      }));

      try {
        await migrateLinterConfig("eslint", true);
      } finally {
        restoreFileSystemMock();
      }

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.at(-1)?.[1] ?? ""
      );

      // An ESLint config can load eslint-plugin-tsdoc too, so only the
      // Oxlint-only packages are pruned.
      expect(packageJson.devDependencies).toEqual({
        eslint: "latest",
        "eslint-plugin-tsdoc": "latest",
      });
    });

    test("prunes other linters from devDependencies only, keeping key order", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mockFileSystem({});
      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            `{
	"name": "plugin",
	"version": "1.0.0",
	"dependencies": { "prettier": "^3.0.0", "globals": "^15.0.0" },
	"peerDependencies": { "eslint": ">=9" },
	"devDependencies": { "eslint": "^10.0.0", "typescript": "^5.0.0" },
	"main": "index.js"
}
`
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mockWriteFile,
      }));

      try {
        await migrateLinterConfig("oxlint", true);
      } finally {
        restoreFileSystemMock();
      }

      const written = mockWriteFile.mock.calls.at(-1)?.[1] ?? "";
      const packageJson = JSON.parse(written);
      expect(Object.keys(packageJson)).toEqual([
        "name",
        "version",
        "dependencies",
        "peerDependencies",
        "devDependencies",
        "main",
      ]);
      expect(packageJson.dependencies).toEqual({
        globals: "^15.0.0",
        prettier: "^3.0.0",
      });
      expect(packageJson.peerDependencies).toEqual({ eslint: ">=9" });
      expect(packageJson.devDependencies).toEqual({ typescript: "^5.0.0" });
      expect(written).toStartWith('{\n\t"name": "plugin",');
    });

    test.each([
      {
        devDependencies: { "eslint-plugin-drizzle": "^0.2.3" },
        kept: false,
        linter: "biome" as const,
        name: "prunes what eslint-plugin-drizzle required when moving to Biome",
      },
      {
        devDependencies: {},
        kept: true,
        linter: "biome" as const,
        name: "keeps @typescript-eslint/utils in a project without the plugin",
      },
      {
        devDependencies: { "eslint-plugin-drizzle": "^0.2.3" },
        kept: true,
        linter: "eslint" as const,
        name: "keeps @typescript-eslint/utils when moving to ESLint",
      },
    ])("$name", async ({ devDependencies, kept, linter }) => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const utilsOverride = {
        "@typescript-eslint/utils": { typescript: "$typescript" },
      };

      mockFileSystem({});
      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              devDependencies: {
                "@typescript-eslint/utils": "^8.75.0",
                oxlint: "^1.98.0",
                typescript: "^7.1.0",
                ...devDependencies,
              },
              name: "app",
              overrides: utilsOverride,
            })
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mockWriteFile,
      }));

      try {
        await migrateLinterConfig(linter, true);
      } finally {
        restoreFileSystemMock();
      }

      const pruned = JSON.parse(mockWriteFile.mock.calls.at(-1)?.[1] ?? "{}");

      expect("oxlint" in pruned.devDependencies).toBe(false);
      expect("@typescript-eslint/utils" in pruned.devDependencies).toBe(kept);
      expect(pruned.overrides).toEqual(kept ? utilsOverride : undefined);
    });

    test("leaves package.json Prettier and Stylelint configs to their writers on ESLint", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mockFileSystem({});
      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            '{"name": "app", "prettier": "ultracite/prettier", "stylelint": {"extends": "ultracite/stylelint"}}'
          )
        ),
        rm: mock(() => Promise.resolve()),
        writeFile: mockWriteFile,
      }));

      try {
        await migrateLinterConfig("eslint", true);
      } finally {
        restoreFileSystemMock();
      }

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test("removes stale Oxlint config when migrating to biome", async () => {
      const removedFiles: string[] = [];

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (["./oxlint.config.ts", "./oxfmt.config.ts"].includes(path)) {
            return;
          }

          throw new Error("ENOENT");
        }),
        lstatSync: mock(() => ({ isSymbolicLink: () => false })),
        mkdirSync: mock(() => {}),
        realpathSync: mock((path: string) => path),
      }));

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            JSON.stringify({
              devDependencies: {
                "@biomejs/biome": "latest",
                oxfmt: "latest",
                oxlint: "latest",
                ultracite: "latest",
              },
            })
          )
        ),
        rm: mock((path: string) => {
          removedFiles.push(path);

          return Promise.resolve();
        }),
        writeFile: mockWriteFile,
      }));

      await migrateLinterConfig("biome", true);

      expect(removedFiles).toContain("./oxlint.config.ts");
      expect(removedFiles).toContain("./oxfmt.config.ts");
      expect(removedFiles).not.toContain("./biome.jsonc");

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.at(-1)?.[1] ?? ""
      );

      expect(packageJson.devDependencies).toEqual({
        "@biomejs/biome": "latest",
        ultracite: "latest",
      });
    });
  });

  describe("upsertTsConfig", () => {
    test("updates existing tsconfig", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./tsconfig.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"compilerOptions": {}}')),
        writeFile: mockWriteFile,
      }));

      mock.module("fast-glob", () => ({
        default: mock(() => Promise.resolve(["./tsconfig.json"])),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertTsConfig(await tsconfig.plan());
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("skips when no tsconfig found", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("fast-glob", () => ({
        default: mock(() => Promise.resolve([])),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertTsConfig(await tsconfig.plan());
    });
  });

  describe("upsertEditorConfig", () => {
    test("throws error for invalid editor id", async () => {
      await expect(async () => {
        await upsertEditorConfig("invalid-editor");
      }).toThrow('Editor "invalid-editor" not found');
    });

    test("installs the Prettier extension too for the ESLint toolchain", async () => {
      const mockSpawn = mock((_command: string, _args: string[]) => ({
        status: 0,
      }));

      mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mock(() => Promise.resolve()),
      }));
      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));
      restoreFileSystemMock();

      await upsertEditorConfig("vscode", "eslint");

      expect(mockSpawn.mock.calls.map(([, args]) => args.at(-1))).toEqual([
        "dbaeumer.vscode-eslint",
        "esbenp.prettier-vscode",
      ]);
    });

    test("creates vscode settings when not exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEditorConfig("vscode");
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test.each([
      ["oxlint", "Install the Oxc extension: https://zed.dev/extensions/oxc"],
      [
        "biome",
        "Install the Biome extension: https://biomejs.dev/reference/zed/",
      ],
    ] as const)(
      "points to the Zed extension %s needs",
      async (linter, hint) => {
        const stop = mock((_message: string) => {});
        mock.module("node:fs/promises", () => ({
          access: mock(() => Promise.reject(new Error("ENOENT"))),
          mkdir: mock(() => Promise.resolve()),
          readFile: mock(() => Promise.resolve("{}")),
          writeFile: mock(() => Promise.resolve()),
        }));
        mock.module("@clack/prompts", () => ({
          spinner: mock(() => ({
            message: mock(noop),
            start: mock(noop),
            stop,
          })),
        }));

        await upsertEditorConfig("zed", linter);

        expect(stop.mock.calls.at(-1)?.[0]).toBe(
          `.zed/settings.json created. ${hint}`
        );
      }
    );

    test("updates existing vscode settings", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === ".vscode/settings.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"editor.tabSize": 2}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEditorConfig("vscode");
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles vscode extension install error gracefully", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      // Mock extension install failing to spawn
      mock.module("../src/spawn-sync", () => ({
        spawnSync: mock(() => ({
          error: new Error("Extension install failed"),
          status: null,
        })),
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      // Should not throw, just continue
      await upsertEditorConfig("vscode");
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates zed settings when not exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEditorConfig("zed");
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing zed settings", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === ".zed/settings.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"theme": "dark"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEditorConfig("zed");
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertBiomeConfig", () => {
    test("creates biome config with frameworks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertBiomeConfig(["react"]);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing biome config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./biome.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve('{"extends": ["ultracite/biome/core"]}')
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertBiomeConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertEslintConfig", () => {
    test("creates eslint config with frameworks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEslintConfig(["react"]);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing eslint config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./eslint.config.mjs") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("export default [];")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertEslintConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertOxlintConfig", () => {
    test("creates oxlint config with frameworks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      expect(await upsertOxlintConfig(["react"])).toBe(true);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing oxlint config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./oxlint.config.ts") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() =>
          Promise.resolve(
            'import { defineConfig } from "oxlint";\n\nexport default defineConfig({ extends: [] });\n'
          )
        ),
        writeFile: mockWriteFile,
      }));
      mockFileSystem({ "./oxlint.config.ts": "" });

      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn: mock(noop) },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      try {
        expect(await upsertOxlintConfig()).toBe(true);
      } finally {
        restoreFileSystemMock();
      }

      expect(mockWriteFile).toHaveBeenCalled();
    });

    // What init goes on to do with the nested configs depends on this.
    test("resolves false for a config it leaves as it was", async () => {
      const { warn, written } = mockMonorepo({
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import * as core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core.default] });
`,
      });

      try {
        expect(await upsertOxlintConfig([], false, [], false, true)).toBe(
          false
        );
      } finally {
        restoreFileSystemMock();
      }

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });

  describe("upsertPrettierConfig", () => {
    test("creates prettier config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertPrettierConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing prettier config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./prettier.config.mjs") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("export default {};")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertPrettierConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertStylelintConfig", () => {
    test("creates stylelint config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertStylelintConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing stylelint config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./stylelint.config.mjs") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("export default {};")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertStylelintConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertOxfmtConfig", () => {
    test("creates oxfmt config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertOxfmtConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing oxfmt config when file exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertOxfmtConfig();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertWorkspaceConfigs", () => {
    afterEach(() => {
      restoreFileSystemMock();
      mock.module("fast-glob", () => ({
        default: mock(() => Promise.resolve([])),
      }));
    });

    // Init's root config has just moved, and `--workspace-framework` wasn't
    // passed again: no workspace is named, and every nested config still has
    // to follow, whether its folder is a workspace package or not. One left
    // behind takes the presets the other provider's way.
    test.each([
      ["bun", oxlintWorkspace, bunWorkspace],
      ["oxlint", bunWorkspace, oxlintWorkspace],
    ] as const)(
      "a switch to %s reaches every nested config",
      async (linter, before, after) => {
        const { info, warn, written } = mockMonorepo({
          "./apps/api/oxlint.config.mts": before("vitest"),
          "./apps/web/oxlint.config.ts": before("react"),
          "./oxlint.config.ts": before("core"),
          "./packages/ui/.oxlintrc.json": "{}",
          "./scripts/oxlint.config.ts": before("core"),
        });

        await upsertWorkspaceConfigs(linter, []);

        // The root config is init's to write, before this.
        expect(Object.fromEntries(written)).toEqual({
          "./apps/api/oxlint.config.mts": after("vitest"),
          "./apps/web/oxlint.config.ts": after("react"),
          "./scripts/oxlint.config.ts": after("core"),
        });
        expect(info.mock.calls).toEqual([
          [
            "Updated the imports of apps/api/oxlint.config.mts, apps/web/oxlint.config.ts, scripts/oxlint.config.ts to match the root config.",
          ],
        ]);
        expect(warn).not.toHaveBeenCalled();
      }
    );

    test("a workspace named on the command line is handled once, with its own message", async () => {
      const { info, warn, written } = mockMonorepo({
        "./apps/api/oxlint.config.ts": oxlintWorkspace("vitest"),
        "./apps/web/oxlint.config.ts": oxlintWorkspace("react"),
      });

      await upsertWorkspaceConfigs("bun", [
        { dir: "apps/web", frameworks: ["react"] },
      ]);

      expect(Object.fromEntries(written)).toEqual({
        "./apps/api/oxlint.config.ts": bunWorkspace("vitest"),
        "./apps/web/oxlint.config.ts": bunWorkspace("react"),
      });
      expect(warn.mock.calls).toEqual([
        [
          "apps/web/oxlint.config.ts already exists, so only its imports were updated to match the root config. Add ultracite/oxlint/react to it yourself.",
        ],
      ]);
      expect(info.mock.calls).toEqual([
        [
          "Updated the imports of apps/api/oxlint.config.ts to match the root config.",
        ],
      ]);
    });

    // Init warned that it left the root config as it was, so the root is
    // still on its old provider and the nested configs stay with it. Moved,
    // they would extend a root config written for the other provider.
    test("leaves every nested config alone when the root config was left unchanged", async () => {
      const { info, warn, written } = mockMonorepo({
        "./apps/api/oxlint.config.ts": oxlintWorkspace("vitest"),
        "./apps/web/oxlint.config.ts": oxlintWorkspace("react"),
      });

      await upsertWorkspaceConfigs(
        "bun",
        [{ dir: "apps/web", frameworks: ["react"] }],
        false,
        false
      );

      expect(written.size).toBe(0);
      expect(info).not.toHaveBeenCalled();
      expect(warn.mock.calls).toEqual([
        [
          "apps/web/oxlint.config.ts already exists, so it was left unchanged. Add ultracite/oxlint/react to it yourself.",
        ],
      ]);
    });

    // A workspace config written for the provider init was asked for would
    // extend a root config that is still on the other one, and `check` run
    // from the workspace's folder would pick a different linter from the
    // one the root runs.
    test.each([
      ["bun", "oxlint", oxlintWorkspace],
      ["oxlint", "ultracite/bun", bunWorkspace],
    ] as const)(
      "asked for %s under a root config left on %s, a new workspace config is written for the root's provider",
      async (linter, rootModule, root) => {
        const rootConfig = root("core");

        const { written } = mockMonorepo({
          "./oxlint.config.ts": rootConfig,
          [nodePath.join(process.cwd(), "oxlint.config.ts")]: rootConfig,
          "package.json": '{ "type": "module" }',
        });

        await upsertWorkspaceConfigs(
          linter,
          [{ dir: "apps/docs", frameworks: ["react"] }],
          true,
          false
        );

        expect([...written.keys()]).toEqual(["./apps/docs/oxlint.config.ts"]);
        expect(written.get("./apps/docs/oxlint.config.ts")).toStartWith(
          `import { defineConfig } from "${rootModule}";\n`
        );
      }
    );

    test("a new workspace config is written for the provider asked for when the root follows", async () => {
      const rootConfig = oxlintWorkspace("core");

      const { written } = mockMonorepo({
        "./oxlint.config.ts": rootConfig,
        [nodePath.join(process.cwd(), "oxlint.config.ts")]: rootConfig,
        "package.json": '{ "type": "module" }',
      });

      await upsertWorkspaceConfigs(
        "bun",
        [{ dir: "apps/docs", frameworks: ["react"] }],
        true
      );

      expect([...written.keys()]).toEqual(["./apps/docs/oxlint.config.ts"]);
      expect(written.get("./apps/docs/oxlint.config.ts")).toStartWith(
        'import { defineConfig } from "ultracite/bun";\n'
      );
    });

    // A root oxlint.config.ts in a "commonjs" package moves to .mts, and the
    // nested configs import the root by its file name.
    test("nested configs follow a root config that was renamed", async () => {
      const { info, written } = mockMonorepo({
        "./apps/web/oxlint.config.mts": bunWorkspace("react"),
        "./oxlint.config.mts": bunWorkspace("core"),
      });

      await upsertWorkspaceConfigs("bun", []);

      expect(Object.fromEntries(written)).toEqual({
        "./apps/web/oxlint.config.mts": bunWorkspace("react").replace(
          "../../oxlint.config.ts",
          "../../oxlint.config.mts"
        ),
      });
      expect(info.mock.calls).toEqual([
        [
          "Updated the imports of apps/web/oxlint.config.mts to match the root config.",
        ],
      ]);
    });

    test("configs already on the provider are left alone, without a message", async () => {
      const { info, written } = mockMonorepo({
        "./apps/web/oxlint.config.ts": bunWorkspace("react"),
      });

      await upsertWorkspaceConfigs("bun", []);

      expect(written.size).toBe(0);
      expect(info).not.toHaveBeenCalled();
    });

    test("says nothing with --quiet", async () => {
      const { info, written } = mockMonorepo({
        "./apps/web/oxlint.config.ts": oxlintWorkspace("react"),
      });

      await upsertWorkspaceConfigs("bun", [], true);

      expect(written.get("./apps/web/oxlint.config.ts")).toBe(
        bunWorkspace("react")
      );
      expect(info).not.toHaveBeenCalled();
    });

    // Their workspace configs are their own files, and an Oxlint config
    // left in a workspace is the project's to keep or remove.
    test.each(["biome", "eslint"] as const)(
      "leaves nested Oxlint configs alone on %s",
      async (linter) => {
        const { written } = mockMonorepo({
          "./apps/web/oxlint.config.ts": bunWorkspace("react"),
        });

        await upsertWorkspaceConfigs(linter, []);

        expect(written.size).toBe(0);
      }
    );

    test("a project that can't be scanned changes nothing", async () => {
      const { written } = mockMonorepo(
        { "./apps/web/oxlint.config.ts": oxlintWorkspace("react") },
        () => Promise.reject(new Error("EACCES: permission denied"))
      );

      await upsertWorkspaceConfigs("bun", []);

      expect(written.size).toBe(0);
    });
  });

  describe("upsertHooks", () => {
    test("creates hooks for cursor", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertHooks("cursor", "npm");
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing hooks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === ".cursor/hooks.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertHooks("cursor", "npm");
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("initializePreCommit", () => {
    test("creates pre-commit config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializePreCommit("npm", true);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing pre-commit config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.pre-commit-config.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("repos: []")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializePreCommit("npm", false);
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("initializePrecommitHook", () => {
    test("keeps an existing prepare script when skipping the install", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          String(filePath).includes("package.json")
            ? Promise.resolve(
                '{"name": "app", "scripts": {"prepare": "svelte-kit sync"}}'
              )
            : Promise.reject(new Error("ENOENT"))
        ),
        writeFile: mockWriteFile,
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn: mock(noop) },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));
      restoreFileSystemMock();

      await initializePrecommitHook(npmPm, false, true);

      const packageJson = JSON.parse(
        mockWriteFile.mock.calls.find(
          ([filePath]) => filePath === "package.json"
        )?.[1] ?? "{}"
      );

      expect(packageJson.scripts.prepare).toBe("svelte-kit sync && husky");
      expect(packageJson.devDependencies).toEqual({ husky: "latest" });
    });

    test("installs and creates husky hook", async () => {
      const mockAddDep = mock(() => Promise.resolve());

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializePrecommitHook(npmPm, true);
      expect(mockAddDep).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing husky hook", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === ".husky/pre-commit") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((path: string) => {
          if (path === "package.json") {
            return Promise.resolve('{"name": "test", "devDependencies": {}}');
          }

          return Promise.resolve("#!/bin/sh\necho test");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializePrecommitHook(npmPm, false);
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("initializeLefthook", () => {
    test("names the lefthook config file the project actually uses", async () => {
      const messages: string[] = [];

      const record = (message: string) => {
        messages.push(message);
      };

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          Promise.resolve(
            String(filePath).includes("package.json")
              ? '{"name": "app"}'
              : "pre-commit:\n  jobs:\n    - run: echo hi\n"
          )
        ),
        writeFile: mock(() => Promise.resolve()),
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn: mock(noop) },
        spinner: mock(() => ({
          message: mock(record),
          start: mock(noop),
          stop: mock(record),
        })),
      }));
      mockFileSystem({ "./.lefthook.yaml": "" });

      try {
        await initializeLefthook(npmPm, false);
      } finally {
        restoreFileSystemMock();
      }

      expect(messages).toContain(".lefthook.yaml found, updating...");
      expect(messages).toContain(".lefthook.yaml updated.");
      expect(messages.join("\n")).not.toContain("lefthook.yml");
    });

    // Each file is one init can't edit, so it warns and writes nothing.
    test.each([
      [
        "Biome configuration left unchanged.",
        "./biome.jsonc",
        "{ nope",
        () => upsertBiomeConfig(),
      ],
      [
        ".pre-commit-config.yaml left unchanged.",
        "./.pre-commit-config.yaml",
        "- a list",
        () => initializePreCommit("npm"),
      ],
      [
        "lint-staged left unchanged.",
        "./.lintstagedrc.json",
        "[]",
        () => initializeLintStaged(npmPm, false),
      ],
      [
        "Claude Code hooks left unchanged.",
        ".claude/settings.json",
        "{ nope",
        () => upsertHooks("claude", "npm"),
      ],
    ])("says %j after a warning", async (message, file, contents, run) => {
      const messages: string[] = [];
      const warn = mock((_message: string) => {});

      const writeFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          Promise.resolve(
            String(filePath).includes("package.json")
              ? '{"name": "app"}'
              : contents
          )
        ),
        writeFile,
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock((text: string) => {
            messages.push(text);
          }),
        })),
      }));
      mockFileSystem({ [file]: contents });

      try {
        await run();
      } finally {
        restoreFileSystemMock();
      }

      expect(messages).toEqual([message]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(
        writeFile.mock.calls.filter(([path]) => !path.includes("package.json"))
      ).toEqual([]);
    });

    test("says the lefthook config was left unchanged when nothing was written", async () => {
      const messages: string[] = [];

      const record = (message: string) => {
        messages.push(message);
      };

      // A job another hook shares: init warns and writes nothing.
      const config =
        "pre-commit: &hook\n  jobs:\n    - run: npx ultracite fix\npre-push: *hook\n";

      const writeFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((filePath: string) =>
          Promise.resolve(
            String(filePath).includes("package.json")
              ? '{"name": "app"}'
              : config
          )
        ),
        writeFile,
      }));
      mock.module("@clack/prompts", () => ({
        log: { info: mock(noop), warn: mock(record) },
        spinner: mock(() => ({
          message: mock(record),
          start: mock(noop),
          stop: mock(record),
        })),
      }));
      mockFileSystem({ "./lefthook.yml": config });

      try {
        await initializeLefthook(npmPm, false);
      } finally {
        restoreFileSystemMock();
      }

      const writtenPaths = writeFile.mock.calls.map(([path]) => String(path));
      expect(writtenPaths.some((path) => path.includes("lefthook"))).toBe(
        false
      );
      expect(messages).toContain("lefthook.yml left unchanged.");
      expect(messages).not.toContain("lefthook.yml updated.");
      expect(messages.join("\n")).toContain(
        "Could not update the Ultracite job in ./lefthook.yml"
      );
    });

    test("creates lefthook config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const mockAddDep = mock(() => Promise.resolve());

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializeLefthook(npmPm, true);
      expect(mockAddDep).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing lefthook config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./lefthook.yml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((path: string) => {
          if (path === "package.json") {
            return Promise.resolve('{"name": "test"}');
          }

          return Promise.resolve(
            "pre-commit:\n  commands:\n    test:\n      run: echo test"
          );
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializeLefthook(npmPm, false);
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("initializeLintStaged", () => {
    test("creates lint-staged config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const mockAddDep = mock(() => Promise.resolve());

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializeLintStaged(npmPm, true);
      expect(mockAddDep).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("updates existing lint-staged config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock((path: string) => {
          if (path === "package.json") {
            return Promise.resolve('{"name": "test"}');
          }

          return Promise.resolve('{"*.js": ["eslint"]}');
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await initializeLintStaged(npmPm, false);
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe("upsertAgents", () => {
    test("writes AGENTS.md for the selected agents", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      await upsertAgents(["claude", "codex"], "npm", "biome");

      expect(mockWriteFile.mock.calls.map((call) => call[0])).toEqual([
        "AGENTS.md",
      ]);
    });

    test("warns about a file it skipped, even in quiet runs", async () => {
      const mockWarn = mock(noop);
      mockLinkedProject(
        { "docs/ai.md": "Use pnpm.\n" },
        { "CLAUDE.md": "docs/ai.md" }
      );

      mock.module("@clack/prompts", () => ({
        log: { warn: mockWarn },
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      try {
        await upsertAgents(["claude"], "npm", "biome", true);
      } finally {
        restoreFileSystemMock();
      }

      expect(mockWarn).toHaveBeenCalledWith(
        expect.stringContaining("CLAUDE.md is a symbolic link")
      );
    });
  });

  describe("interactive prompts", () => {
    test("cancels when user cancels linter prompt in fully interactive mode", async () => {
      expectStoppedBeforeSetup(
        await runCancelledInit("linter", { skipInstall: true })
      );
    });

    test("cancels when user cancels frameworks prompt in fully interactive mode", async () => {
      expectStoppedBeforeSetup(
        await runCancelledInit("frameworks", { skipInstall: true })
      );
    });

    test("cancels when user cancels JS plugins prompt in fully interactive mode", async () => {
      expectStoppedBeforeSetup(
        await runCancelledInit("JS plugins", { skipInstall: true })
      );
    });

    test("cancels when user cancels hooks prompt in fully interactive mode", async () => {
      expectStoppedBeforeSetup(
        await runCancelledInit("agent hooks", { skipInstall: true })
      );
    });

    test("cancels when user cancels integrations prompt in fully interactive mode", async () => {
      expectStoppedBeforeSetup(
        await runCancelledInit("Would you like any of the following", {
          skipInstall: true,
        })
      );
    });

    test("takes the defaults with --yes without prompting", async () => {
      const mockMultiselect = mock(() => Promise.resolve([]));

      mock.module("@clack/prompts", () => ({
        cancel: mock(noop),
        confirm: mock(() => Promise.resolve(false)),
        intro: mock(noop),
        isCancel: mock(() => false),
        log: {
          error: mock(noop),
          info: mock(noop),
          success: mock(noop),
          warn: mock(noop),
        },
        multiselect: mockMultiselect,
        outro: mock(noop),
        select: mock(() => Promise.resolve("biome")),
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await initialize({
        skipInstall: true,
        yes: true,
      });

      // No prompt for linter/frameworks/editors/agents/hooks/integrations
      expect(mockMultiselect).not.toHaveBeenCalled();
    });

    test("defaults to oxlint with --yes when no linter is given", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mockWriteFile,
      }));

      mock.module("@clack/prompts", () => ({
        cancel: mock(noop),
        confirm: mock(() => Promise.resolve(false)),
        intro: mock(noop),
        isCancel: mock(() => false),
        log: {
          error: mock(noop),
          info: mock(noop),
          success: mock(noop),
          warn: mock(noop),
        },
        multiselect: mock(() => Promise.resolve([])),
        outro: mock(noop),
        select: mock(() => Promise.resolve("biome")),
        spinner: mock(() => ({
          message: mock(noop),
          start: mock(noop),
          stop: mock(noop),
        })),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() =>
          Promise.resolve({ name: "npm", warnings: [] })
        ),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      restoreFileSystemMock();
      await initialize({
        pm: "npm",
        skipInstall: true,
        yes: true,
      });

      const writtenPaths = mockWriteFile.mock.calls.map(([path]) =>
        String(path)
      );

      // No "type": "module" in package.json, so the config is .mts.
      expect(writtenPaths.some((p) => p.endsWith("oxlint.config.mts"))).toBe(
        true
      );
      expect(writtenPaths.some((p) => p.endsWith("biome.jsonc"))).toBe(false);
    });
  });
});

const quietPrompts = () => ({
  cancel: mock(noop),
  confirm: mock(() => Promise.resolve(false)),
  intro: mock(noop),
  isCancel: mock(() => false),
  log: {
    error: mock(noop),
    info: mock(noop),
    success: mock(noop),
    warn: mock(noop),
  },
  multiselect: mock(() => Promise.resolve([])),
  outro: mock(noop),
  select: mock(() => Promise.resolve("biome")),
  spinner: mock(() => ({
    message: mock(noop),
    start: mock(noop),
    stop: mock(noop),
  })),
});

describe("init flag validation", () => {
  test("rejects an unknown --linter before touching the project", async () => {
    const mockAddDep = mock(() => Promise.resolve());
    const mockRm = mock(() => Promise.resolve());
    const mockWriteFile = mock(() => Promise.resolve());

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      rm: mockRm,
      writeFile: mockWriteFile,
    }));
    mock.module("@clack/prompts", quietPrompts);
    mock.module("nypm", () => ({
      addDevDependency: mockAddDep,
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
    }));

    const flags: Parameters<typeof initialize>[0] = { pm: "npm", quiet: true };
    // Commander passes flag values through unchecked, so plant a value
    // outside the Linter union the way a mistyped flag arrives.
    Reflect.set(flags ?? {}, "linter", "Biome");
    const result = initialize(flags);

    await expect(result).rejects.toBeInstanceOf(UltraciteSetupError);
    await expect(result).rejects.toThrow(
      'Unknown --linter value "Biome". Valid values: biome, bun, eslint, oxlint, vite-plus.'
    );
    expect(mockAddDep).not.toHaveBeenCalled();
    expect(mockRm).not.toHaveBeenCalled();
    expect(mockWriteFile).not.toHaveBeenCalled();
  });

  test("rejects unknown values for every list flag", () => {
    const cases: [Parameters<typeof validateInitializeFlags>[0], string][] = [
      [
        { frameworks: ["react", "nextjs"] },
        'Unknown --frameworks value "nextjs"',
      ],
      [{ editors: ["vsc"] }, 'Unknown --editors value "vsc"'],
      [
        { agents: ["claude-code", "x"] },
        'Unknown --agents values "claude-code", "x"',
      ],
      [{ hooks: ["vim"] }, 'Unknown --hooks value "vim"'],
      [
        { integrations: ["simple-git-hooks"] },
        'Unknown --integrations value "simple-git-hooks"',
      ],
      [
        { "js-plugins": ["eslint-plugin-foo"] },
        'Unknown --js-plugins value "eslint-plugin-foo"',
      ],
      [{ pm: "pip" }, 'Unknown --pm value "pip"'],
    ];

    for (const [flags, message] of cases) {
      expect(() => validateInitializeFlags(flags)).toThrow(message);
    }
  });

  test("accepts known values, including universal editors and agents", () => {
    expect(() =>
      validateInitializeFlags({
        agents: ["universal", "claude"],
        editors: ["universal", "zed"],
        frameworks: ["react", "next"],
        hooks: ["cursor"],
        integrations: ["husky", "lint-staged"],
        "js-plugins": ["anti-slop"],
        linter: "oxlint",
        pm: "bun",
      })
    ).not.toThrow();
  });

  test("rejects --js-plugins with a linter other than Oxlint or Bun", () => {
    for (const linter of ["biome", "eslint"]) {
      expect(() =>
        validateInitializeFlags({ "js-plugins": ["anti-slop"], linter })
      ).toThrow(
        `--js-plugins only works with Oxlint, Bun or Vite+, but the linter is "${linter}". Pass --linter oxlint, --linter bun or --linter vite-plus to use JS plugins.`
      );
    }
  });

  test("accepts --js-plugins with Bun, which runs the Oxlint config", () => {
    expect(() =>
      validateInitializeFlags({ "js-plugins": ["anti-slop"], linter: "bun" })
    ).not.toThrow();
  });

  test("rejects --js-plugins on a project that keeps another linter", async () => {
    const mockSelect = mock(() => Promise.resolve("biome"));
    const mockWriteFile = mock(() => Promise.resolve());

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      rm: mock(() => Promise.resolve()),
      writeFile: mockWriteFile,
    }));
    mock.module("@clack/prompts", () => ({
      ...quietPrompts(),
      select: mockSelect,
    }));
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
    }));
    mockDetectLinter.mockImplementation(() => "biome");

    try {
      const result = initialize({
        "js-plugins": ["anti-slop"],
        skipInstall: true,
      });

      await expect(result).rejects.toBeInstanceOf(UltraciteSetupError);
      await expect(result).rejects.toThrow(
        '--js-plugins only works with Oxlint, Bun or Vite+, but the linter is "biome".'
      );
    } finally {
      mockDetectLinter.mockImplementation(() => null);
    }

    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockWriteFile).not.toHaveBeenCalled();
  });

  test("uses Oxlint for --js-plugins without asking for a linter", async () => {
    const mockSelect = mock(() => Promise.resolve("biome"));

    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      rm: mock(() => Promise.resolve()),
      writeFile: mockWriteFile,
    }));
    mock.module("@clack/prompts", () => ({
      ...quietPrompts(),
      select: mockSelect,
    }));
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
    }));

    restoreFileSystemMock();
    await initialize({ "js-plugins": ["anti-slop"], skipInstall: true });

    expect(mockSelect).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: "Which linter do you want to use?" })
    );
    expect(
      mockWriteFile.mock.calls.some(
        ([filePath, content]) =>
          String(filePath).endsWith("oxlint.config.mts") &&
          content.includes('"ultracite/oxlint/anti-slop"')
      )
    ).toBe(true);
  });

  test("keeps the detected linter when prompts are skipped", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    const mockRm = mock((_path: string) => Promise.resolve());

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      rm: mockRm,
      writeFile: mockWriteFile,
    }));
    mock.module("@clack/prompts", quietPrompts);
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
    }));
    mockDetectLinter.mockImplementation(() => "biome");

    try {
      await initialize({ agents: [], pm: "npm", skipInstall: true });
    } finally {
      mockDetectLinter.mockImplementation(() => null);
    }

    const writtenPaths = mockWriteFile.mock.calls.map(([filePath]) =>
      String(filePath)
    );

    const removedPaths = mockRm.mock.calls.map(([filePath]) =>
      String(filePath)
    );

    expect(writtenPaths.some((p) => p.endsWith("biome.jsonc"))).toBe(true);
    expect(writtenPaths.some((p) => p.endsWith("oxlint.config.ts"))).toBe(
      false
    );
    expect(removedPaths.some((p) => p.includes("biome"))).toBe(false);
  });

  test("preselects the detected linter in the prompt", async () => {
    const prompts = quietPrompts();
    const mockSelect = mock(() => Promise.resolve("eslint"));

    mock.module("@clack/prompts", () => ({ ...prompts, select: mockSelect }));
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
    }));
    mockDetectLinter.mockImplementation(() => "eslint");

    try {
      await initialize({ skipInstall: true });
    } finally {
      mockDetectLinter.mockImplementation(() => null);
    }

    expect(mockSelect).toHaveBeenCalledWith(
      expect.objectContaining({ initialValue: "eslint" })
    );
  });
});

// Runs a prompt-free oxlint init on a package.json with the given contents.
// Returns the package.json documents init wrote and every path it wrote.
const runOxlintInit = async (packageJson: string) => {
  const mockWriteFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.reject(new Error("ENOENT"))),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock(() => Promise.resolve(packageJson)),
    rm: mock(() => Promise.resolve()),
    writeFile: mockWriteFile,
  }));
  mock.module("@clack/prompts", quietPrompts);
  mock.module("nypm", () => ({
    addDevDependency: mock(() => Promise.resolve()),
    detectPackageManager: mock(() =>
      Promise.resolve({ name: "npm", warnings: [] })
    ),
    dlxCommand: mock(() => "npx ultracite fix"),
  }));
  mockFileSystem({ "package.json": packageJson });

  try {
    await initialize({
      agents: [],
      editors: [],
      hooks: [],
      integrations: [],
      linter: "oxlint",
      pm: "npm",
      skipInstall: true,
    });
  } finally {
    restoreFileSystemMock();
  }

  const writes = mockWriteFile.mock.calls.map(([filePath, content]) => ({
    content,
    filePath: String(filePath),
  }));

  return {
    packageJsons: writes
      .filter(({ filePath }) => filePath === "package.json")
      .map(({ content }) => JSON.parse(content)),
    paths: writes.map(({ filePath }) => filePath),
  };
};

describe("package.json module type", () => {
  test("keeps a package without a type as it is and writes .mts configs", async () => {
    const { packageJsons, paths } = await runOxlintInit('{"name": "app"}');

    expect(packageJsons.length).toBeGreaterThan(0);

    for (const packageJson of packageJsons) {
      expect(packageJson.type).toBeUndefined();
    }

    expect(paths).toContain("./oxlint.config.mts");
    expect(paths).toContain("./oxfmt.config.mts");
  });

  test("writes .mts configs in a CommonJS package", async () => {
    const { packageJsons, paths } = await runOxlintInit(
      '{"name": "app", "type": "commonjs"}'
    );

    for (const packageJson of packageJsons) {
      expect(packageJson.type).toBe("commonjs");
    }

    expect(paths).toContain("./oxlint.config.mts");
    expect(paths).toContain("./oxfmt.config.mts");
  });

  test("writes .ts configs in an ES module package", async () => {
    const { paths } = await runOxlintInit('{"name": "app", "type": "module"}');

    expect(paths).toContain("./oxlint.config.ts");
    expect(paths).toContain("./oxfmt.config.ts");
  });
});

// Prompts that answer every question with nothing, recording the calls.
const recordingPrompts = (confirmAnswer = false, linterAnswer = "oxlint") => {
  const calls = {
    confirm: mock((_prompt: { message: string }) =>
      Promise.resolve(confirmAnswer)
    ),
    multiselect: mock((_prompt: { message: string }) =>
      Promise.resolve<string[]>([])
    ),
    select: mock(
      (_prompt: {
        options?: { disabled?: boolean; hint?: string; value: string }[];
      }) => Promise.resolve(linterAnswer)
    ),
    warn: mock((_message: string) => {}),
  };

  mock.module("@clack/prompts", () => ({
    cancel: mock(noop),
    confirm: calls.confirm,
    intro: mock(noop),
    isCancel: mock(() => false),
    log: {
      error: mock(noop),
      info: mock(noop),
      success: mock(noop),
      warn: calls.warn,
    },
    multiselect: calls.multiselect,
    outro: mock(noop),
    select: calls.select,
    spinner: mock(() => ({
      message: mock(noop),
      start: mock(noop),
      stop: mock(noop),
    })),
  }));

  return calls;
};

// A project with these files, as both node:fs and node:fs/promises see it.
// Returns the paths written and removed.
const mockProject = (files: Record<string, string>) => {
  const written = new Map<string, string>();
  const removed: string[] = [];

  mockFileSystem(
    Object.fromEntries(
      Object.entries(files).flatMap(([filePath, content]) => [
        [filePath, content],
        [`./${filePath}`, content],
      ])
    )
  );
  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.reject(new Error("ENOENT"))),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((filePath: string) => {
      const content = files[String(filePath).replace(/^\.\//u, "")];

      return content === undefined
        ? Promise.reject(new Error("ENOENT"))
        : Promise.resolve(content);
    }),
    rm: mock((filePath: string) => {
      removed.push(String(filePath));

      return Promise.resolve();
    }),
    writeFile: mock((filePath: string, content: string) => {
      written.set(String(filePath), content);

      return Promise.resolve();
    }),
  }));
  mock.module("fast-glob", () => ({
    default: mock(() =>
      Promise.resolve(
        Object.keys(files).filter((filePath) => filePath.startsWith("tsconfig"))
      )
    ),
  }));

  return { removed, written };
};

// A project whose writes later reads and existence checks see, for steps
// that build on a file an earlier step wrote. Returns its files, which
// writes add to.
const mockLiveProject = (files: Record<string, string>) => {
  mockFileSystem(files);
  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.reject(new Error("ENOENT"))),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((filePath: string) => {
      const content = files[String(filePath)];

      return content === undefined
        ? Promise.reject(new Error("ENOENT"))
        : Promise.resolve(content);
    }),
    rm: mock(() => Promise.resolve()),
    writeFile: mock((filePath: string, content: string) => {
      files[String(filePath)] = content;

      return Promise.resolve();
    }),
  }));

  return files;
};

const restoreProject = () => {
  restoreFileSystemMock();
  mock.module("fast-glob", () => ({
    default: mock(() => Promise.resolve([])),
  }));
};

test("puts package.json back when the install fails", async () => {
  recordingPrompts();

  const packageJson = '{"name": "app"}\n';

  const files = mockLiveProject({
    "./package.json": packageJson,
    "package.json": packageJson,
  });

  // What package.json holds while the packages are being installed.
  let during = "";

  mock.module("nypm", () => ({
    addDevDependency: mock(() => {
      during = files["package.json"] ?? "";

      return Promise.reject(new Error("Install failed"));
    }),
    detectPackageManager: mock(() =>
      Promise.resolve({ name: "npm", warnings: [] })
    ),
    dlxCommand: mock(() => "npx ultracite fix"),
    removeDependency: mock(() => Promise.resolve()),
  }));

  try {
    await expect(
      initialize({
        agents: [],
        editors: [],
        frameworks: ["react"],
        hooks: [],
        integrations: [],
        linter: "eslint",
        pm: "npm",
        quiet: true,
      })
    ).rejects.toThrow("Install failed");
  } finally {
    mock.module("nypm", () => ({
      addDevDependency: mock(() => Promise.resolve()),
      detectPackageManager: mock(() =>
        Promise.resolve({ name: "npm", warnings: [] })
      ),
      dlxCommand: mock(() => "npx ultracite fix"),
      removeDependency: mock(() => Promise.resolve()),
    }));
    restoreProject();
  }

  expect(during).toContain('"overrides"');
  expect(files["package.json"]).toBe(packageJson);
});

describe("init questions", () => {
  test("--quiet alone still asks the questions", async () => {
    const prompts = recordingPrompts();
    mockProject({ "package.json": '{"name": "app"}' });

    try {
      await initialize({ quiet: true, skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(prompts.select).toHaveBeenCalled();
  });

  test("writes the agent hook and AGENTS.md for a Biome config that's kept", async () => {
    const prompts = recordingPrompts();

    prompts.multiselect.mockImplementation(({ message }) => {
      if (message.startsWith("Which agents")) {
        return Promise.resolve(["universal"]);
      }

      return Promise.resolve(
        message.startsWith("Which agent hooks") ? ["claude"] : []
      );
    });

    const files = mockLiveProject({
      "./biome.json": "{}",
      "./package.json": '{"name": "app"}',
      "package.json": '{"name": "app"}',
    });

    mockDetectLinter.mockReturnValue("biome");

    try {
      await initialize({
        installSkill: false,
        linter: "oxlint",
        skipInstall: true,
      });
    } finally {
      mockDetectLinter.mockReturnValue(null);
      restoreProject();
    }

    const written = Object.entries(files);

    const settings = written.find(([file]) =>
      file.endsWith(".claude/settings.json")
    );

    const rules = written.find(([file]) => file.endsWith("AGENTS.md"));

    // Without the skip, `fix` removes an import the agent has just added.
    expect(settings?.[1]).toContain(
      "ultracite fix --skip=correctness/noUnusedImports --hook"
    );
    expect(rules?.[1]).toContain("Biome");
    expect(rules?.[1]).not.toContain("Oxlint");
  });

  test("--quiet still prints warnings", async () => {
    const prompts = recordingPrompts();
    mockProject({
      "package.json": '{"name": "app", "scripts": {"check": "tsc --noEmit"}}',
    });

    try {
      await initialize({
        linter: "oxlint",
        quiet: true,
        skipInstall: true,
        yes: true,
      });
    } finally {
      restoreProject();
    }

    expect(
      prompts.warn.mock.calls.some(([message]) =>
        message.includes('already has a "check" script')
      )
    ).toBe(true);
  });

  test("asks before removing another linter's setup, and keeps it on no", async () => {
    const prompts = recordingPrompts(false);

    const { removed } = mockProject({
      "biome.jsonc": "{}",
      "package.json": '{"name": "app"}',
    });

    try {
      await initialize({ linter: "oxlint", skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(
      prompts.confirm.mock.calls.some(([prompt]) =>
        prompt.message.includes("Remove it")
      )
    ).toBe(true);
    expect(removed).not.toContain("./biome.jsonc");
  });

  test("removes another linter's setup without asking with --yes", async () => {
    const prompts = recordingPrompts();

    const { removed } = mockProject({
      "biome.jsonc": "{}",
      "package.json": '{"name": "app"}',
    });

    try {
      await initialize({ linter: "oxlint", skipInstall: true, yes: true });
    } finally {
      restoreProject();
    }

    expect(prompts.confirm).not.toHaveBeenCalled();
    expect(removed).toContain("./biome.jsonc");
  });

  test("keeps a legacy .eslintrc on an ESLint setup, which ESLint 10 ignores", async () => {
    recordingPrompts();

    const { removed } = mockProject({
      ".eslintrc.json": "{}",
      "package.json": '{"name": "app"}',
    });

    try {
      await migrateLinterConfig("eslint", true);
    } finally {
      restoreProject();
    }

    expect(removed).not.toContain("./.eslintrc.json");
  });

  test("still removes a legacy .eslintrc when moving off ESLint", async () => {
    recordingPrompts();

    const { removed } = mockProject({
      ".eslintrc.json": "{}",
      "package.json": '{"name": "app"}',
    });

    try {
      await migrateLinterConfig("oxlint", true);
    } finally {
      restoreProject();
    }

    expect(removed).toContain("./.eslintrc.json");
  });

  // Bun reads the Oxlint and oxfmt configs, and bunfig.toml holds Bun's
  // install and test settings, so none of them is another linter's setup.
  test("keeps the Oxlint setup and bunfig.toml when switching to Bun", async () => {
    recordingPrompts();

    const { removed, written } = mockProject({
      "biome.jsonc": "{}",
      "bunfig.toml": "[install]\nexact = true\n",
      "oxfmt.config.ts": "export default {};",
      "oxlint.config.ts": "export default {};",
      "package.json": JSON.stringify({
        devDependencies: {
          "@biomejs/biome": "2.0.0",
          oxfmt: "0.71.0",
          oxlint: "1.86.0",
          "oxlint-tsgolint": "7.0.0",
        },
      }),
    });

    try {
      await migrateLinterConfig("bun", true);
    } finally {
      restoreProject();
    }

    expect(removed).toEqual(["./biome.jsonc"]);
    expect(
      Object.keys(
        JSON.parse(written.get("package.json") ?? "{}").devDependencies
      )
    ).toEqual(["oxfmt", "oxlint", "oxlint-tsgolint"]);
  });

  test("leaves tsconfig files alone without type-aware linting", async () => {
    recordingPrompts();

    const { written } = mockProject({
      "package.json": '{"name": "app"}',
      "tsconfig.json": '{"compilerOptions": {}}',
    });

    try {
      await initialize({ linter: "oxlint", skipInstall: true, yes: true });
    } finally {
      restoreProject();
    }

    expect(written.has("tsconfig.json")).toBe(false);
  });

  test("turns on strictNullChecks with --type-aware", async () => {
    recordingPrompts();

    const { written } = mockProject({
      "package.json": '{"name": "app"}',
      "tsconfig.json": '{"compilerOptions": {}}',
    });

    try {
      await initialize({
        linter: "oxlint",
        skipInstall: true,
        "type-aware": true,
        yes: true,
      });
    } finally {
      restoreProject();
    }

    expect(written.get("tsconfig.json")).toContain('"strictNullChecks": true');
    expect(written.get("./oxlint.config.mts")).toContain(
      "options: { typeAware: true }"
    );
  });

  test("asks before changing tsconfig files, and leaves them on no", async () => {
    const prompts = recordingPrompts(false);

    const { written } = mockProject({
      "package.json": '{"name": "app"}',
      "tsconfig.json": '{"compilerOptions": {}}',
    });

    try {
      await initialize({
        linter: "oxlint",
        skipInstall: true,
        "type-aware": true,
      });
    } finally {
      restoreProject();
    }

    expect(
      prompts.confirm.mock.calls.some(([prompt]) =>
        prompt.message.includes("strictNullChecks")
      )
    ).toBe(true);
    expect(written.has("tsconfig.json")).toBe(false);
  });

  test("asks about type-aware linting in a TypeScript project", async () => {
    const prompts = recordingPrompts(false);
    mockProject({
      "package.json": '{"name": "app"}',
      "tsconfig.json": '{"compilerOptions": {}}',
    });

    try {
      await initialize({ linter: "oxlint", skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(
      prompts.confirm.mock.calls.some(([prompt]) =>
        prompt.message.includes("type-aware")
      )
    ).toBe(true);
  });

  // Init can't take the type-aware rules out again, so a "No" would do
  // nothing.
  test.each([
    [
      "eslint",
      {
        "eslint.config.mjs":
          'import core from "ultracite/eslint/core";\nimport typeAware from "ultracite/eslint/type-aware";\n\nexport default [...core, ...typeAware];\n',
        "package.json": '{"name": "app"}',
      },
      "eslint.config.mjs",
      "ultracite/eslint/type-aware",
    ],
    [
      "oxlint",
      {
        "package.json":
          '{"name": "app", "devDependencies": {"oxlint-tsgolint": "^7.0.0"}}',
      },
      "oxlint.config.mts",
      "typeAware: true",
    ],
  ] as const)(
    "keeps type-aware linting on %s without asking",
    async (linter, files, configFile, expected) => {
      const prompts = recordingPrompts();

      const { written } = mockProject({
        ...files,
        "tsconfig.json": '{"compilerOptions": {}}',
      });

      try {
        await initialize({ linter, skipInstall: true });
      } finally {
        restoreProject();
      }

      expect(
        prompts.confirm.mock.calls.some(([prompt]) =>
          prompt.message.includes("Turn on type-aware")
        )
      ).toBe(false);
      expect(written.get(`./${configFile}`)).toContain(expected);
    }
  );

  test("asks about the Ultracite skill before writing anything", async () => {
    const writtenWhenAsked: number[] = [];
    const { written } = mockProject({ "package.json": '{"name": "app"}' });
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "[]" })),
    }));
    mock.module("@clack/prompts", () => ({
      cancel: mock(noop),
      confirm: mock(() => Promise.resolve(false)),
      intro: mock(noop),
      isCancel: mock(() => false),
      log: {
        error: mock(noop),
        info: mock(noop),
        success: mock(noop),
        warn: mock(noop),
      },
      multiselect: mock(() => Promise.resolve([])),
      outro: mock(noop),
      select: mock((prompt: { message: string }) => {
        if (prompt.message.includes("Ultracite skill")) {
          writtenWhenAsked.push(written.size);

          return Promise.resolve("skip");
        }

        return Promise.resolve("oxlint");
      }),
      spinner: mock(() => ({
        message: mock(noop),
        start: mock(noop),
        stop: mock(noop),
      })),
    }));

    try {
      await initialize({ linter: "oxlint", skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(writtenWhenAsked).toEqual([0]);
    expect(written.size).toBeGreaterThan(0);
  });

  // Written at once, each editor saw no file and the last write won, so
  // Trae lost the pre-1.111 TypeScript settings it reads.
  test.each([
    { editors: ["trae", "vscode"], launchers: ["trae", "code"] },
    { editors: ["universal", "trae"], launchers: ["code", "trae"] },
  ] as const)(
    "keeps every editor's settings when $editors share a settings file",
    async ({ editors, launchers }) => {
      recordingPrompts();

      const files = mockLiveProject({
        "./package.json": '{"name": "app"}',
        "package.json": '{"name": "app"}',
      });

      const spawn = mock((_command: string, _args: string[]) => ({
        status: 0,
        stdout: "[]",
      }));

      mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

      try {
        await initialize({
          agents: [],
          editors: [...editors],
          frameworks: [],
          hooks: [],
          integrations: [],
          linter: "oxlint",
          pm: "npm",
          quiet: true,
          skipInstall: true,
        });
      } finally {
        restoreProject();
      }

      const settings: unknown = JSON.parse(
        files[".vscode/settings.json"] ?? ""
      );

      expect(settings).toHaveProperty(
        ["typescript.tsdk"],
        "node_modules/typescript/lib"
      );
      expect(settings).toHaveProperty(
        ["js/ts.tsdk.path"],
        "node_modules/typescript/lib"
      );
      // Each editor still gets the extension, with its own launcher.
      expect(
        spawn.mock.calls
          .filter(([, args]) => args[0] === "--install-extension")
          .map(([command]) => command)
      ).toEqual([...launchers]);
    }
  );
});

const runInit = async (
  files: Record<string, string>,
  flags: Parameters<typeof initialize>[0]
) => {
  recordingPrompts();

  const { written } = mockProject(files);

  try {
    await initialize({ skipInstall: true, yes: true, ...flags });
  } finally {
    restoreProject();
  }

  return written;
};

const standaloneConfigs = (written: Map<string, string>) =>
  [...written.keys()].filter((file) =>
    /ox(?:lint|fmt)\.config|\.ox(?:lint|fmt)rc/u.test(file)
  );

// The choices of the linter question a bare `init` asks in a project: each
// one's value, and for one that can't be picked the hint that says why.
const offeredLinters = async (files: Record<string, string>) => {
  const prompts = recordingPrompts();

  mockProject(files);

  try {
    await initialize({ skipInstall: true });
  } finally {
    restoreProject();
  }

  const [[question]] = prompts.select.mock.calls;

  return question?.options?.map(({ disabled, hint, value }) =>
    disabled ? `${value}: ${hint}` : value
  );
};

// Oxfmt formats .astro files without its `astro` option, by the whitespace
// rules of Astro 7.
test.each([
  ["^6.0.0", true],
  ["^7.0.0", false],
])(
  "init on Astro %s sets Oxfmt's astro option and installs the compiler: %p",
  async (range, sets) => {
    const manifest = `{"name":"app","devDependencies":{"astro":"${range}"}}`;

    const written = await runInit(
      {
        "package.json": manifest,
        [nodePath.join(process.cwd(), "package.json")]: manifest,
      },
      { frameworks: ["astro"], linter: "oxlint" }
    );

    expect(
      written
        .get("./oxfmt.config.mts")
        ?.includes('astro: { compressHTML: "html" }')
    ).toBe(sets);
    expect(written.get("./oxfmt.config.mts")).not.toContain("astro: true");
    expect(
      written.get("package.json")?.includes('"@astrojs/compiler-rs"')
    ).toBe(sets);
  }
);

// `init --linter vite-plus` merges the presets into the project's
// vite.config.ts and leaves Oxlint and oxfmt to Vite+, which bundles them.
describe("init on a Vite+ project", () => {
  const cwd = process.cwd();
  const vitePlusDir = nodePath.join(cwd, "node_modules", "vite-plus");

  const emptyConfig = `import { defineConfig } from "vite-plus";

export default defineConfig({});
`;

  // Vite+ bundling the lowest Oxlint and oxfmt this release supports. The
  // config and manifest are read through both a relative and an absolute path.
  const vitePlusManifest =
    '{"name":"app","devDependencies":{"vite-plus":"1.9.0"}}';

  const vitePlusProject = (
    viteConfig: string,
    manifest = vitePlusManifest,
    oxfmtVersion = minVersion(toolchainPeerRanges.oxfmt)?.version
  ) => ({
    "package.json": manifest,
    "vite.config.ts": viteConfig,
    [nodePath.join(cwd, "package.json")]: manifest,
    [nodePath.join(cwd, "vite.config.ts")]: viteConfig,
    [nodePath.join(vitePlusDir, "package.json")]: '{"version":"1.9.0"}',
    [nodePath.join(vitePlusDir, "node_modules", "oxfmt", "package.json")]:
      JSON.stringify({ version: oxfmtVersion }),
    [nodePath.join(vitePlusDir, "node_modules", "oxlint", "package.json")]:
      JSON.stringify({
        version: minVersion(toolchainPeerRanges.oxlint)?.version,
      }),
  });

  test("merges the presets into vite.config.ts and writes no Oxlint or oxfmt config", async () => {
    const written = await runInit(vitePlusProject(emptyConfig), {
      linter: "vite-plus",
    });

    const config = written.get("vite.config.ts") ?? "";

    expect(config).toContain('import core from "ultracite/oxlint/core";');
    expect(config).toContain('import ultraciteFmt from "ultracite/oxfmt";');
    expect(config).toContain("extends: [core]");
    expect(config).toContain("ignorePatterns: core.ignorePatterns");
    expect(config).toContain("...ultraciteFmt,");
    expect(standaloneConfigs(written)).toEqual([]);
  });

  // Before 0.83, oxfmt skips .astro files unless `astro` is set.
  test.each([
    ["0.82.0", true],
    ["0.83.0", false],
  ])(
    "on Astro 7 with oxfmt %s bundled, sets astro: %p",
    async (oxfmtVersion, sets) => {
      const written = await runInit(
        vitePlusProject(
          emptyConfig,
          '{"name":"app","devDependencies":{"astro":"^7.0.0","vite-plus":"1.10.0"}}',
          oxfmtVersion
        ),
        { frameworks: ["astro"], linter: "vite-plus" }
      );

      expect(written.get("vite.config.ts")?.includes("astro: true")).toBe(sets);
      expect(
        written.get("package.json")?.includes('"@astrojs/compiler-rs"')
      ).toBe(sets);
    }
  );

  test("leaves Oxlint, oxfmt, the type-aware engine and the scripts to Vite+", async () => {
    const written = await runInit(vitePlusProject(emptyConfig), {
      linter: "vite-plus",
      "type-aware": true,
    });

    const manifest = JSON.parse(written.get("package.json") ?? "{}");

    expect(Object.keys(manifest.devDependencies).toSorted()).toEqual([
      "ultracite",
      "vite-plus",
    ]);
    expect(manifest.scripts).toBeUndefined();
    expect(written.get("vite.config.ts")).toContain("typeAware: true");
  });

  // Vite+'s config wins over an oxlint.config.ts beside it, so writing one
  // for `--linter oxlint` would set up a linter that never runs.
  test.each([[undefined], ["oxlint"]] as const)(
    "stays on Vite+ on a rerun with --linter %s once the presets are in vite.config.ts",
    async (linter) => {
      const merged = await runInit(vitePlusProject(emptyConfig), {
        linter: "vite-plus",
      });

      const written = await runInit(
        vitePlusProject(merged.get("vite.config.ts") ?? ""),
        { linter }
      );

      expect(written.has("vite.config.ts")).toBe(false);
      expect(standaloneConfigs(written)).toEqual([]);
    }
  );

  test.each([[undefined], ["oxlint"]] as const)(
    "writes Oxlint and oxfmt configs with --linter %s when the project hasn't taken up Vite+",
    async (linter) => {
      const written = await runInit(vitePlusProject(emptyConfig), { linter });

      expect(written.has("vite.config.ts")).toBe(false);
      expect(standaloneConfigs(written).toSorted()).toEqual([
        "./oxfmt.config.mts",
        "./oxlint.config.mts",
      ]);
    }
  );

  test.each([
    [
      "a project that doesn't declare vite-plus",
      vitePlusProject(emptyConfig, '{"name":"app"}'),
      "Declare vite-plus in your project or workspace",
    ],
    [
      "a config it can't merge",
      vitePlusProject("export default defineConfig(() => ({ lint: {} }));"),
      "could not safely merge into vite.config.ts",
    ],
    [
      "a Biome config beside the Vite+ config",
      {
        ...vitePlusProject(emptyConfig),
        [nodePath.join(cwd, "biome.json")]: "{}",
      },
      "biome.json takes precedence over Vite+",
    ],
  ])(
    "refuses %s before changing the project",
    async (_name, files, message) => {
      recordingPrompts();

      const { written } = mockProject(files);

      try {
        const result = initialize({
          linter: "vite-plus",
          skipInstall: true,
          yes: true,
        });

        await expect(result).rejects.toBeInstanceOf(UltraciteSetupError);
        await expect(result).rejects.toThrow(message);
      } finally {
        restoreProject();
      }

      expect([...written.keys()]).toEqual([]);
    }
  );

  test("lists every toolchain in the linter question", async () => {
    expect(await offeredLinters(vitePlusProject(emptyConfig))).toEqual([
      "oxlint",
      "biome",
      "eslint",
      "vite-plus",
      "bun",
    ]);
  });

  test.each([
    [
      "doesn't declare vite-plus",
      vitePlusProject(emptyConfig, '{"name":"app"}'),
      "needs vite-plus in package.json",
    ],
    [
      "has no vite.config.ts",
      {
        "package.json": vitePlusManifest,
        [nodePath.join(cwd, "package.json")]: vitePlusManifest,
      },
      "needs a vite.config.ts in this directory",
    ],
  ])(
    "lists Vite+ as a choice that can't be picked in a project that %s",
    async (_name, files, hint) => {
      expect(await offeredLinters(files)).toEqual([
        "oxlint",
        "biome",
        "eslint",
        `vite-plus: ${hint}`,
        "bun",
      ]);
    }
  );

  test("writes the Bun configs when Bun is the answer to the linter question", async () => {
    recordingPrompts(false, "bun");

    const { written } = mockProject({
      "package.json": '{"name":"app","type":"module"}',
    });

    try {
      await initialize({ skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(standaloneConfigs(written)).toEqual([
      "./oxlint.config.ts",
      "./oxfmt.config.ts",
    ]);

    for (const file of standaloneConfigs(written)) {
      expect(written.get(file)).toContain(
        'import { defineConfig } from "ultracite/bun";'
      );
    }
  });

  test("merges the presets when Vite+ is the answer to the linter question", async () => {
    recordingPrompts(false, "vite-plus");

    const { written } = mockProject(vitePlusProject(emptyConfig));

    try {
      await initialize({ skipInstall: true });
    } finally {
      restoreProject();
    }

    expect(written.get("vite.config.ts")).toContain("extends: [core]");
    expect(standaloneConfigs(written)).toEqual([]);
  });

  test("takes vite-plus as a --linter value, with JS plugins", () => {
    expect(() =>
      validateInitializeFlags({
        "js-plugins": ["anti-slop"],
        linter: "vite-plus",
      })
    ).not.toThrow();
    expect(() => validateInitializeFlags({ linter: "viteplus" })).toThrow(
      'Unknown --linter value "viteplus". Valid values: biome, bun, eslint, oxlint, vite-plus.'
    );
  });
});

describe("normalizeInitializeFlags", () => {
  test("maps renamed agent, editor and hook IDs to the current ones", () => {
    const prompts = recordingPrompts();

    expect(
      normalizeInitializeFlags({
        agents: [
          "mux",
          "amazon-q-cli",
          "kimi-cli",
          "snowflake-cortex",
          "cursor-cli",
        ],
        editors: ["windsurf"],
        hooks: ["windsurf"],
      })
    ).toMatchObject({
      agents: ["xum", "kiro-cli", "kimi-code", "snowflake-coco", "grok"],
      editors: ["devin"],
      hooks: ["devin"],
    });
    expect(prompts.warn).toHaveBeenCalledTimes(7);
  });

  test("writes AGENTS.md for an agent it doesn't know, instead of stopping", () => {
    const prompts = recordingPrompts();

    expect(
      normalizeInitializeFlags({ agents: ["roo-code", "claude"] }).agents
    ).toEqual(["universal", "claude"]);
    expect(prompts.warn).toHaveBeenCalledTimes(1);
  });

  test("sets up VS Code for the retired Void editor, once", () => {
    const prompts = recordingPrompts();

    expect(
      normalizeInitializeFlags({ editors: ["vscode", "void", "zed"] }).editors
    ).toEqual(["vscode", "zed"]);
    expect(prompts.warn).toHaveBeenCalledTimes(1);
  });

  test("still rejects an unknown editor", () => {
    recordingPrompts();

    expect(() =>
      validateInitializeFlags(
        normalizeInitializeFlags({ editors: ["notepad"] })
      )
    ).toThrow(UltraciteSetupError);
  });
});
