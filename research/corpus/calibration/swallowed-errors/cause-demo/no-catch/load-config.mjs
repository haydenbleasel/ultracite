import { readSettings } from "./settings.mjs";

export const loadConfig = (path) => {
  return readSettings(path);
};
