/* eslint-disable n/no-unpublished-import, n/no-extraneous-import, import-x/no-extraneous-dependencies */

import turboPlugin from "eslint-plugin-turbo";

import turboRules from "./rules/turbo.mjs";

const turborepo = [
  {
    // JS and TS files only, so variables read in .vue, .svelte and .astro
    // files go unchecked. Matching those here would make ESLint parse them
    // with its default parser in a project without their framework preset.
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    plugins: {
      turbo: turboPlugin,
    },
    rules: turboRules,
  },
];

export default turborepo;
