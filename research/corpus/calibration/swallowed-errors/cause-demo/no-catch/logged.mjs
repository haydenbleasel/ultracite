import { loadConfig } from "./load-config.mjs";

try {
  loadConfig(process.argv[2]);
} catch (error) {
  console.error(error);
}
