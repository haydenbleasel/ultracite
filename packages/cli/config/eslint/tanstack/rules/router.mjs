import pluginRouter from "@tanstack/eslint-plugin-router";

import { splitTypeChecked } from "../../core/type-checked.mjs";

const { rules } = pluginRouter;

const availableKeys = Object.keys(rules).filter(
  (key) => !rules[key]?.meta?.deprecated
);

const baseRules = Object.fromEntries(
  availableKeys.map((key) => [`@tanstack/router/${key}`, "error"])
);

// The type-checked rules (marked `requiresTypeChecking`) run in the
// type-aware add-on. Without a TypeScript program they report nothing.
const { syntactic, typeChecked } = splitTypeChecked(
  "@tanstack/router",
  pluginRouter,
  baseRules
);

export const typeCheckedRules = typeChecked;

export default syntactic;
