import { readSettings } from "./settings.mjs";

export const loadConfig = (path) => {
  try {
    return readSettings(path);
  } catch (error) {
    throw new Error(`Could not load the config: ${error.message}`);
  }
};
