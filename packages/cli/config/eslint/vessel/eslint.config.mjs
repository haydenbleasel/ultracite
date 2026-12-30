// There is no Vessel ESLint plugin, so this only relaxes core for Vessel's
// pages and route handlers. Mirrors the oxlint vessel preset.
const vessel = [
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
      // The type-aware preset runs this in place of the base rule.
      "@typescript-eslint/require-await": "off",
      // Vessel's docs export an async `load` that may have nothing to await.
      "require-await": "off",
    },
  },
];

export default vessel;
