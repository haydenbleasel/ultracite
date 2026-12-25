// Example config files for the homepage and the provider pages, written to match byte for byte what
// `ultracite init` generates today (packages/cli/src/linters/*.ts). Keep them
// in step when a generator's output changes.

export type ProviderId = "eslint" | "biome" | "bun" | "oxlint";

// Everything `init --linter` sets up, each with a card on /providers. Beside
// the providers above, that is Vite+, which runs Oxlint and Oxfmt from the
// project's vite.config.ts.
export type ToolchainId = ProviderId | "vite-plus";

export interface ConfigFile {
  code: (presets: string[]) => string;
  lang: "json" | "javascript" | "typescript";
  name: string;
}

export interface Provider {
  configFiles: ConfigFile[];
  id: ProviderId;
  name: string;
}

export interface Toolchain {
  configFiles: ConfigFile[];
  id: ToolchainId;
  name: string;
}

// linters/oxlint.ts puts the extends array on one line while it fits oxfmt's
// 80-column print width, and one entry per line beyond that.
const PRINT_WIDTH = 80;

const oxlintExtends = (presets: string[]): string => {
  const singleLine = `  extends: [${presets.join(", ")}],`;

  if (singleLine.length <= PRINT_WIDTH) {
    return singleLine;
  }

  return `  extends: [\n${presets.map((preset) => `    ${preset},`).join("\n")}\n  ],`;
};

// linters/eslint.ts does the same with the exported array, for Prettier.
const eslintExport = (presets: string[]): string => {
  const singleLine = `export default [${presets.map((preset) => `...${preset}`).join(", ")}];`;

  if (singleLine.length <= PRINT_WIDTH) {
    return singleLine;
  }

  return `export default [\n${presets.map((preset) => `  ...${preset},`).join("\n")}\n];`;
};

// The Oxlint and oxfmt configs, which the Oxlint and Bun providers both
// write. They differ only in where defineConfig comes from: the tools' own
// packages, or ultracite/bun (packages/cli/config/bun).
const oxcConfigFiles = (
  lintModule: string,
  formatModule: string
): ConfigFile[] => [
  {
    code: (presets: string[]) => `import { defineConfig } from "${lintModule}";
${presets
  .toSorted()
  .map((preset) => `import ${preset} from "ultracite/oxlint/${preset}";`)
  .join("\n")}

export default defineConfig({
  env: core.env,
${oxlintExtends(presets)}
  ignorePatterns: core.ignorePatterns,
});`,
    lang: "typescript",
    name: "oxlint.config.ts",
  },
  {
    code: () => `import { defineConfig } from "${formatModule}";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
});`,
    lang: "typescript",
    name: "oxfmt.config.ts",
  },
];

export const providers: Provider[] = [
  {
    configFiles: [
      {
        code: (presets: string[]) =>
          JSON.stringify(
            {
              $schema:
                "./node_modules/@biomejs/biome/configuration_schema.json",
              extends: presets.map((preset) => `ultracite/biome/${preset}`),
            },
            null,
            2
          ),
        lang: "json",
        name: "biome.jsonc",
      },
    ],
    id: "biome",
    name: "Biome",
  },
  {
    // Bun reads the same two files; only defineConfig comes from Ultracite.
    configFiles: oxcConfigFiles("ultracite/bun", "ultracite/bun"),
    id: "bun",
    name: "Bun",
  },
  {
    configFiles: [
      {
        code: (presets: string[]) => `${presets
          .map(
            (preset) => `import ${preset} from "ultracite/eslint/${preset}";`
          )
          .join("\n")}

${eslintExport(presets)}`,
        lang: "javascript",
        name: "eslint.config.mjs",
      },
      {
        code: () => `import config from "ultracite/prettier";

export default {
  ...config,
  plugins: ["prettier-plugin-tailwindcss"],
};`,
        lang: "javascript",
        name: "prettier.config.mjs",
      },
      {
        code: () => `import config from "ultracite/stylelint";

export default { ...config };`,
        lang: "javascript",
        name: "stylelint.config.mjs",
      },
    ],
    id: "eslint",
    name: "ESLint + Prettier + Stylelint",
  },
  {
    configFiles: oxcConfigFiles("oxlint", "oxfmt"),
    id: "oxlint",
    name: "Oxlint + Oxfmt",
  },
];

// Vite+ has no config files of its own: init merges the presets into the
// vite.config.ts the project already has (linters/vite-plus.ts). This is
// what it makes of an empty `defineConfig({})`, with the presets on one line,
// which is how init writes a list this short.
const vitePlus: Toolchain = {
  configFiles: [
    {
      code: (presets: string[]) => `import ultraciteFmt from "ultracite/oxfmt";
${presets
  .toSorted()
  .map((preset) => `import ${preset} from "ultracite/oxlint/${preset}";`)
  .join("\n")}
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    env: core.env,
    extends: [${presets.join(", ")}],
    ignorePatterns: core.ignorePatterns,
  },
  fmt: {
    ...ultraciteFmt,
  },
});`,
      lang: "typescript",
      name: "vite.config.ts",
    },
  ],
  id: "vite-plus",
  name: "Vite+",
};

// The providers and Vite+: the tabs of the homepage's setup section.
export const toolchains: Toolchain[] = [...providers, vitePlus];

/** The card that leads from a provider's page to the comparison. */
export const compareToolchains = {
  description:
    "Oxlint, Bun, ESLint, Biome and Vite+ side by side: rules, speed, tradeoffs.",
  href: "/providers",
  label: "Providers",
  title: "Compare the toolchains",
};
