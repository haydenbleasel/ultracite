import plugin from "./plugin.mjs";
import remixRules from "./rules/remix.mjs";

const remix = [
  {
    files: ["**/*.jsx", "**/*.tsx"],
    plugins: {
      remix: plugin,
    },
    rules: {
      ...remixRules,
    },
  },
  {
    files: ["**/*.jsx"],
    rules: {
      // It asks for `useLoaderData<typeof loader>()`, which isn't JavaScript.
      "remix/use-loader-data-types": "off",
    },
  },
];

export default remix;
