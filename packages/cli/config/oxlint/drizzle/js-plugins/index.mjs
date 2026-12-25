import { defineConfig } from "oxlint";

// eslint-plugin-drizzle's rules, run through Oxlint's JS plugin support.
// Oxlint has no Drizzle plugin of its own, and through the bridge the plugin
// reports what it reports under ESLint. This preset is opt-in: extend it
// alongside core and the drizzle preset when you accept the extra dependencies
// and the JS-plugin pass. Install the plugin, then extend the preset:
//
//   npm install -D eslint-plugin-drizzle @typescript-eslint/utils
//
//   import { defineConfig } from "oxlint";
//   import core from "ultracite/oxlint/core";
//   import drizzle from "ultracite/oxlint/drizzle";
//   import drizzleJsPlugins from "ultracite/oxlint/drizzle/js-plugins";
//
//   export default defineConfig({
//     env: core.env,
//     extends: [core, drizzle, drizzleJsPlugins],
//     ignorePatterns: core.ignorePatterns,
//     jsPlugins: drizzleJsPlugins.jsPlugins,
//   });
//
// The plugin requires @typescript-eslint/utils without declaring it
// (drizzle-team/drizzle-orm#1910), and Oxlint stops with "Failed to load JS
// plugin" when it's missing.
//
// `jsPlugins: drizzleJsPlugins.jsPlugins` re-declares the plugin package on
// the root config for dependency analyzers such as Knip, which only read it
// there (#784).
//
// Without drizzleObjectName the rules report every .delete() and .update()
// call, Map#delete included. db and tx are the names Drizzle uses for a
// database and a transaction, as in the ESLint and Biome presets.
export default defineConfig({
  jsPlugins: [{ name: "drizzle", specifier: "eslint-plugin-drizzle" }],
  rules: {
    "drizzle/enforce-delete-with-where": [
      "error",
      { drizzleObjectName: ["db", "tx"] },
    ],
    "drizzle/enforce-update-with-where": [
      "error",
      { drizzleObjectName: ["db", "tx"] },
    ],
  },
});
