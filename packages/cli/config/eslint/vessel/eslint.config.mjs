// There is no Vessel ESLint plugin, so this only relaxes core for Vessel's
// pages. Mirrors the oxlint vessel preset.
const vessel = [
  {
    files: ["**/app/**/page.{ts,tsx}"],
    rules: {
      // Vessel documents `load`, `action` and `generateStaticParams` as
      // exported function declarations. func-style can't match names, so this
      // lets through every named export of a page. Local functions still
      // report.
      "func-style": [
        "error",
        "expression",
        { overrides: { namedExports: "ignore" } },
      ],
    },
  },
];

export default vessel;
