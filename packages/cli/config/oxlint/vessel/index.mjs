import { defineConfig } from "oxlint";

// Oxlint has no Vessel plugin, so this only relaxes core for Vessel's pages.
export default defineConfig({
  overrides: [
    {
      files: ["**/app/**/page.{ts,tsx}"],
      rules: {
        // Vessel documents `load`, `action` and `generateStaticParams` as
        // exported function declarations. func-style can't match names, so
        // this lets through every named export of a page. Local functions
        // still report.
        "func-style": [
          "error",
          "expression",
          { overrides: { namedExports: "ignore" } },
        ],
      },
    },
  ],
});
