/**
 * Biome preset smoke test.
 *
 * Loads every Biome preset on top of core with the installed Biome, in a git
 * repository as init's projects are (core turns on vcs.useIgnoreFile), and
 * checks a fixture for each. validate-biome.ts only parses the JSON, so a rule
 * or option the installed Biome doesn't know, like the renamed rule in #856,
 * fails here instead. Each fixture names diagnostics that must report and ones
 * that must not, which proves the preset's settings apply.
 */
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { z } from "zod";

interface FixtureFile {
  content: string;
  /** Diagnostic categories (`lint/<group>/<rule>`, `assist/...`, `format`) that must report on this file. */
  expect: string[];
  /** Diagnostic categories that must not report on this file. */
  forbid?: string[];
}

interface Preset {
  files: Record<string, FixtureFile>;
  /** Biome presets stacked on core, in order. */
  presets: string[];
}

const here = import.meta.dirname;
const configDir = path.join(here, "../config/biome");
const biomeBin = path.join(here, "../node_modules/.bin/biome");

const packageJson = JSON.stringify({
  name: "biome-smoke",
  private: true,
  type: "module",
  version: "0.0.0",
});

const focusedTest = `test.only("adds", () => {
  expect(1 + 1).toBe(2);
});
`;

const presets = {
  angular: {
    files: {
      // The preset only turns on html.parser.interpolation, which changes no
      // diagnostic here, so this proves the config loads and templates parse.
      "src/app.component.html": {
        content: "<p>{{ name }}</p>\n",
        expect: [],
        forbid: ["parse"],
      },
      "src/app.service.ts": {
        // Parameter decorators only parse with the preset's parser option.
        content: `import { Inject, Injectable } from "@angular/core";

@Injectable()
export class AppService {
  readonly name: string;

  constructor(@Inject("NAME") name: string) {
    this.name = name;
  }
}
`,
        expect: [],
        forbid: ["parse"],
      },
    },
    presets: ["angular"],
  },
  astro: {
    files: {
      "src/page.astro": {
        content: `---
---

<style is:global>
  p {
    color: red;
  }
</style>
`,
        expect: ["lint/suspicious/useScopedStyles"],
      },
    },
    presets: ["astro"],
  },
  core: {
    files: {
      // Biome's Markdown formatter is on, so an unaligned table is reported.
      "README.md": {
        content: "| a | b |\n|-|-|\n| 1 | 2 |\n",
        expect: ["format"],
      },
      "src/app.css": {
        content: `.card {
  color: red;
}

.card {
  color: blue;
}
`,
        expect: ["lint/suspicious/noDuplicateSelectors"],
      },
      "src/callbacks.test.ts": {
        content:
          "var run = (callback: () => void) => callback();\nrun(() => {});\n",
        expect: ["lint/suspicious/noVar"],
        forbid: ["lint/suspicious/noEmptyBlockStatements"],
      },
      "src/callbacks.ts": {
        content: "export const run = () => {};\n",
        expect: ["lint/suspicious/noEmptyBlockStatements"],
      },
      "src/keys.json": {
        content: '{ "": 1 }\n',
        expect: ["lint/suspicious/noEmptyObjectKeys"],
      },
      "src/legacy.ts": {
        content: "var legacy = 1;\n\nexport { legacy };\n",
        expect: ["lint/suspicious/noVar"],
      },
      // GraphQL assists only run with graphql.assist.enabled.
      "src/schema.graphql": {
        content: "type User {\n  posts(last: Int, first: Int): [String]\n}\n",
        expect: ["assist/source/useGraphqlSortedArguments"],
      },
      "src/tailwind.tsx": {
        content: `export const Box = () => <div className="p-2 flex" />;
`,
        expect: ["lint/nursery/useTailwindSortedClasses"],
      },
    },
    presets: [],
  },
  cypress: {
    files: {
      "cypress/e2e/login.cy.ts": {
        // Cypress and Mocha globals, used without an import.
        content: `describe("login", () => {
  beforeEach(() => {
    cy.visit("/");
  });

  it("shows the form", () => {
    cy.get("form").should("be.visible");
  });
});
`,
        expect: [],
        forbid: ["lint/correctness/noUndeclaredVariables"],
      },
    },
    presets: ["cypress"],
  },
  drizzle: {
    files: {
      "src/cache.ts": {
        content: `const cache = new Map<string, number>();

export const forget = (key: string): boolean => cache.delete(key);
`,
        expect: [],
        forbid: ["lint/suspicious/noDrizzleDeleteWithoutWhere"],
      },
      "src/db.ts": {
        content: `import { db } from "./client";
import { users } from "./schema";

export const wipe = async (): Promise<void> => {
  await db.delete(users);
};
`,
        expect: ["lint/suspicious/noDrizzleDeleteWithoutWhere"],
      },
    },
    presets: ["drizzle"],
  },
  jest: {
    files: {
      "src/math.test.ts": {
        content: focusedTest,
        expect: ["lint/suspicious/noFocusedTests"],
        forbid: ["lint/correctness/noUndeclaredVariables"],
      },
    },
    presets: ["jest"],
  },
  nestjs: {
    files: {
      "src/role.ts": {
        content: 'export enum Role {\n  Admin = "admin",\n}\n',
        expect: [],
        forbid: ["lint/style/noEnum"],
      },
      "src/cats.controller.ts": {
        // Parameter decorators only parse with the preset's parser option.
        content: `import { Body, Controller, Post } from "@nestjs/common";

@Controller("cats")
export class CatsController {
  @Post()
  create(@Body() name: string): string {
    return name;
  }
}
`,
        expect: [],
        forbid: ["parse"],
      },
      "src/cats.service.ts": {
        content:
          "export class CatsService {\n  list(): string[] {\n    return [];\n  }\n}\n",
        expect: [],
      },
      "src/dogs.controller.ts": {
        // An injected class is only named as a type, but has to stay a value
        // import for dependency injection to resolve it.
        content: `import { Controller } from "@nestjs/common";

import { CatsService } from "./cats.service";

@Controller("dogs")
export class DogsController {
  constructor(private readonly cats: CatsService) {}

  list(): string[] {
    return this.cats.list();
  }
}
`,
        expect: [],
        forbid: ["lint/style/useImportType"],
      },
      "src/create-cat.dto.ts": {
        content: 'export class CreateCatDto {\n  name = "";\n}\n',
        expect: [],
      },
      "src/kittens.controller.ts": {
        // `ValidationPipe` reads the DTO class from `design:paramtypes`.
        // Imported as a type it validates against `Object` and skips
        // validation silently.
        content: `import { Body, Controller, Post } from "@nestjs/common";

import { CreateCatDto } from "./create-cat.dto";

@Controller("kittens")
export class KittensController {
  @Post()
  create(@Body() cat: CreateCatDto): string {
    return cat.name;
  }
}
`,
        expect: [],
        forbid: ["lint/style/useImportType"],
      },
    },
    presets: ["nestjs"],
  },
  next: {
    files: {
      "src/page.tsx": {
        content: 'export const Page = () => <img alt="" src="/a.png" />;\n',
        expect: ["lint/performance/noImgElement"],
      },
    },
    presets: ["react", "next"],
  },
  playwright: {
    files: {
      "e2e/home.spec.ts": {
        content: `import { expect, test } from "@playwright/test";

test.beforeEach(async ({}, testInfo) => {
  await Promise.resolve(testInfo.title);
});

test("shows the title", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  await expect(page).toHaveTitle("Home");
});
`,
        expect: ["lint/suspicious/noPlaywrightWaitForTimeout"],
        forbid: ["lint/correctness/noEmptyPattern"],
      },
    },
    presets: ["playwright"],
  },
  qwik: {
    files: {
      "src/counter.tsx": {
        content: `import { component$, useVisibleTask$ } from "@builder.io/qwik";

export const Counter = component$(() => {
  useVisibleTask$(() => {});

  return <p>count</p>;
});
`,
        expect: ["lint/correctness/noQwikUseVisibleTask"],
      },
      // Inline `onClick$` handlers are the usual style in Qwik. Biome's
      // noJsxPropsBind reports this one when it's on.
      "src/toggle.tsx": {
        content: `import { component$, useSignal } from "@builder.io/qwik";

export const Toggle = component$(() => {
  const on = useSignal(false);

  return (
    <button
      onClick$={() => {
        on.value = !on.value;
      }}
      type="button"
    >
      toggle
    </button>
  );
});
`,
        expect: [],
        forbid: ["lint/performance/noJsxPropsBind"],
      },
    },
    presets: ["qwik"],
  },
  react: {
    files: {
      "src/list.tsx": {
        content: `export const List = ({ items }: { readonly items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li>{item}</li>
    ))}
  </ul>
);
`,
        expect: ["lint/correctness/useJsxKeyInIterable"],
      },
      // Inline handlers are idiomatic React; Oxlint's React preset turns
      // react-perf/jsx-no-new-function-as-prop off too.
      "src/toggle.tsx": {
        content: `export const Toggle = ({
  onToggle,
}: {
  readonly onToggle: (on: boolean) => void;
}) => (
  <button onClick={() => onToggle(true)} type="button">
    toggle
  </button>
);
`,
        expect: [],
        forbid: ["lint/performance/noJsxPropsBind"],
      },
    },
    presets: ["react"],
  },
  "react-native": {
    files: {
      "src/app.tsx": {
        content: `import { Text, View } from "react-native";

export const App = () => (
  <View>
    {__DEV__ ? <Text>dev</Text> : null}
    hello
  </View>
);
`,
        expect: ["lint/correctness/noReactNativeRawText"],
        forbid: ["lint/correctness/noUndeclaredVariables"],
      },
    },
    presets: ["react", "react-native"],
  },
  remix: {
    files: {
      "app/routes/$postId.tsx": {
        content: "export const Post = () => <p>post</p>;\n",
        expect: [],
        forbid: ["lint/style/useFilenamingConvention"],
      },
    },
    presets: ["react", "remix"],
  },
  solid: {
    files: {
      "src/counter.tsx": {
        content: `export const Counter = ({ count }: { readonly count: number }) => (
  <p>{count}</p>
);
`,
        expect: ["lint/correctness/noSolidDestructuredProps"],
      },
      // Solid components run once, so an inline handler isn't recreated.
      "src/toggle.tsx": {
        content: `import { createSignal } from "solid-js";

export const Toggle = () => {
  const [on, setOn] = createSignal(false);

  return (
    <button onClick={() => setOn(!on())} type="button">
      toggle
    </button>
  );
};
`,
        expect: [],
        forbid: ["lint/performance/noJsxPropsBind"],
      },
    },
    presets: ["solid"],
  },
  storybook: {
    files: {
      "src/button.stories.tsx": {
        content: 'export default { title: "Button" };\n',
        expect: [],
      },
    },
    presets: ["react", "storybook"],
  },
  svelte: {
    files: {
      "src/App.svelte": {
        content: '<div style="color: red">hi</div>\n',
        expect: ["lint/style/noInlineStyles"],
      },
    },
    presets: ["svelte"],
  },
  tanstack: {
    files: {
      "src/options.ts": {
        content: 'export const options = { queryKey: ["a"], enabled: true };\n',
        expect: [],
        forbid: ["assist/source/useSortedKeys"],
      },
    },
    presets: ["react", "tanstack"],
  },
  turborepo: {
    files: {
      "src/client.ts": {
        content: "export const apiUrl = process.env.API_URL;\n",
        expect: [],
        forbid: ["lint/suspicious/noUndeclaredEnvVars"],
      },
      "src/server.ts": {
        content: "export const apiSecret = process.env.API_SECRET;\n",
        expect: ["lint/suspicious/noUndeclaredEnvVars"],
      },
      // Declares API_URL for the build task, and not API_SECRET.
      "turbo.json": {
        content: `${JSON.stringify(
          { tasks: { build: { env: ["API_URL"] } } },
          null,
          2
        )}\n`,
        expect: [],
      },
    },
    presets: ["turborepo"],
  },
  "type-aware": {
    files: {
      "src/a.ts": {
        content: `import { b } from "./b.ts";

export const a = (): number => b() + 1;
`,
        expect: ["lint/suspicious/noImportCycles"],
      },
      "src/b.ts": {
        content: `import { a } from "./a.ts";

export const b = (): number => a() - 1;
`,
        expect: ["lint/suspicious/noImportCycles"],
      },
    },
    presets: ["type-aware"],
  },
  vessel: {
    files: {
      // Compiled output, which the shared ignore list skips.
      ".vessel/dev/page.js": {
        content: "var legacy = 1;\n",
        expect: [],
        forbid: ["lint/suspicious/noVar"],
      },
      "app/components/card.tsx": {
        content: `export async function load() {
  return { title: "Card" };
}
`,
        expect: ["lint/suspicious/useAwait"],
      },
      "app/posts/[postId]/page.tsx": {
        content: `import type { LoadContext, PageProps } from "vessel-react";

export async function load({ params }: LoadContext<"postId">) {
  return { postId: params.postId };
}

export default function PostPage({ data }: PageProps<typeof load>) {
  return <h1>{data.postId}</h1>;
}
`,
        expect: [],
        forbid: ["lint/suspicious/useAwait"],
      },
    },
    presets: ["react", "vessel"],
  },
  vitest: {
    files: {
      "src/math.test.ts": {
        content: focusedTest,
        expect: ["lint/suspicious/noFocusedTests"],
      },
    },
    presets: ["vitest"],
  },
  vue: {
    files: {
      "src/UserCard.vue": {
        content: `<template>
  <p>card</p>
</template>

<style>
p {
  color: red;
}
</style>
`,
        expect: ["lint/suspicious/useScopedStyles"],
      },
    },
    presets: ["vue"],
  },
} satisfies Record<string, Preset>;

const reportSchema = z.looseObject({
  diagnostics: z.array(
    z.looseObject({
      category: z.string().optional(),
      location: z.looseObject({ path: z.string().optional() }).optional(),
    })
  ),
});

// The environment without git's own variables. The repo's pre-commit hook
// runs this script, and in a linked worktree git hands hooks an absolute
// GIT_DIR. Inherited, it points `git init` at this repository instead of the
// temp project, which marks the repository bare and leaves the project
// without a .git for Biome's vcs integration.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))
);

const presetPath = (name: string): string =>
  path.join(configDir, name, "biome.jsonc");

const writeFixture = async (root: string, preset: Preset): Promise<void> => {
  await writeFile(path.join(root, "package.json"), packageJson);
  await writeFile(
    path.join(root, "biome.jsonc"),
    JSON.stringify({
      extends: ["core", ...preset.presets].map(presetPath),
    })
  );

  await Promise.all(
    Object.entries(preset.files).map(async ([relative, file]) => {
      const target = path.join(root, relative);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, file.content);
    })
  );
};

const checkPreset = async (
  tempRoot: string,
  name: string,
  preset: Preset
): Promise<string[]> => {
  const root = path.join(tempRoot, name);
  await mkdir(root, { recursive: true });
  Bun.spawnSync(["git", "init", "-q"], { cwd: root, env: cleanEnv });
  await writeFixture(root, preset);

  // `biome check` runs the linter, the formatter and the assist actions, so
  // format and assist diagnostics are visible too. It exits non-zero whenever
  // something reports, so only the report itself is read.
  const result = Bun.spawnSync(
    [biomeBin, "check", "--reporter=json", "--max-diagnostics=500", "."],
    { cwd: root }
  );

  const stdout = result.stdout.toString();
  const stderr = result.stderr.toString();
  let report: z.infer<typeof reportSchema>;

  try {
    report = reportSchema.parse(JSON.parse(stdout));
  } catch {
    // A configuration error stops Biome before it writes a report.
    return [`${name}: Biome didn't load the config:\n${stderr || stdout}`];
  }

  const byFile = new Map<string, Set<string>>();

  for (const diagnostic of report.diagnostics) {
    const file = diagnostic.location?.path?.replaceAll("\\", "/");

    if (file && diagnostic.category) {
      const categories = byFile.get(file) ?? new Set<string>();
      categories.add(diagnostic.category);
      byFile.set(file, categories);
    }
  }

  const failures: string[] = [];

  for (const [file, fixture] of Object.entries(preset.files)) {
    const categories = byFile.get(file) ?? new Set<string>();

    for (const expected of fixture.expect) {
      if (!categories.has(expected)) {
        failures.push(
          `${name}: ${file} should report ${expected}; it reported ${[...categories].join(", ") || "nothing"}`
        );
      }
    }

    for (const forbidden of fixture.forbid ?? []) {
      if (categories.has(forbidden)) {
        failures.push(`${name}: ${file} should not report ${forbidden}`);
      }
    }
  }

  return failures;
};

// With `u`, `/k/i` also matches the Kelvin sign, and `/\d+/` matches what it
// did before.
const regexSource = `export const kelvin = /k/i;
export const digits = /\\d+/;
`;

const regexFixed = `export const kelvin = /k/i;
export const digits = /\\d+/u;
`;

/**
 * What `biome check --write` does to a regex on core. Adding `u` changes what
 * some regexes match, and until Biome 2.6.11 `useUnicodeRegex`'s safe fix
 * added it to all of them (biomejs/biome#13544), so core marked the fix
 * unsafe. Now Biome offers the fix only where the match stays the same: a
 * write must add the flag there and leave the other regex as written, with
 * `--unsafe` too.
 */
const checkRegexFix = async (tempRoot: string): Promise<string[]> => {
  const failures: string[] = [];

  const runs = [
    { expected: regexFixed, flags: ["--write"], name: "regex-safe" },
    {
      expected: regexFixed,
      flags: ["--write", "--unsafe"],
      name: "regex-unsafe",
    },
  ];

  for (const run of runs) {
    const root = path.join(tempRoot, run.name);
    // oxlint-disable-next-line no-await-in-loop -- one Biome process at a time, as in main
    await mkdir(root, { recursive: true });
    Bun.spawnSync(["git", "init", "-q"], { cwd: root, env: cleanEnv });
    // oxlint-disable-next-line no-await-in-loop -- one Biome process at a time, as in main
    await writeFixture(root, {
      files: { "src/regex.ts": { content: regexSource, expect: [] } },
      presets: [],
    });
    Bun.spawnSync([biomeBin, "check", ...run.flags, "."], { cwd: root });

    // oxlint-disable-next-line no-await-in-loop -- one Biome process at a time, as in main
    const written = await readFile(path.join(root, "src/regex.ts"), "utf-8");

    if (written !== run.expected) {
      failures.push(
        `core: \`biome check ${run.flags.join(" ")}\` should leave ${JSON.stringify(run.expected)}; it wrote ${JSON.stringify(written)}`
      );
    }
  }

  return failures;
};

const main = async (): Promise<void> => {
  const entries = await readdir(configDir);
  const presetDirs = entries.filter((dir) => !dir.startsWith("."));

  const missing = presetDirs.filter((dir) => !(dir in presets));

  if (missing.length > 0) {
    console.error(
      `✗ No fixture for ${missing.map((dir) => `biome/${dir}`).join(", ")} in biome-smoke.ts`
    );
    process.exit(1);
  }

  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "biome-smoke-"));
  const failures: string[] = [];

  try {
    for (const [name, preset] of Object.entries(presets)) {
      // Sequential: each run spawns Biome, and the output stays in order.
      // oxlint-disable-next-line no-await-in-loop -- one Biome process at a time keeps the report readable
      const presetFailures = await checkPreset(tempRoot, name, preset);
      console.log(`${presetFailures.length === 0 ? "✓" : "✗"} biome/${name}`);
      failures.push(...presetFailures);
    }

    const regexFailures = await checkRegexFix(tempRoot);
    console.log(`${regexFailures.length === 0 ? "✓" : "✗"} biome/core fixes`);
    failures.push(...regexFailures);
  } finally {
    await rm(tempRoot, { force: true, recursive: true });
  }

  if (failures.length > 0) {
    console.error(`\n${failures.join("\n")}`);
    process.exit(1);
  }

  console.log("\nEvery Biome preset loads and lints its fixture");
};

await main();
