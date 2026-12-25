import core from "../../../config/oxlint/core/index.mjs";
import drizzleJsPlugins from "../../../config/oxlint/drizzle/js-plugins/index.mjs";

export default {
  extends: [core, drizzleJsPlugins],
};
