import { defineConfig } from "oxlint";

// Oxlint has no Vessel plugin, so this only relaxes core for Vessel's pages
// and route handlers. It turns rules off rather than changing their options,
// because Oxlint applies a preset's overrides after a config's own `rules`: an
// "error" here would turn a rule back on for a project that has it off.
export default defineConfig({
  overrides: [
    {
      files: ["**/app/**/page.{ts,tsx}", "**/app/**/route.ts"],
      rules: {
        // Vessel documents a page's `load`, `action` and
        // `generateStaticParams`, and a route's `GET` and `POST`, as exported
        // function declarations.
        "func-style": "off",
      },
    },
    {
      files: ["**/app/**/page.{ts,tsx}"],
      rules: {
        // Vessel's docs export an async `load` that may have nothing to await.
        "require-await": "off",
      },
    },
  ],
});
