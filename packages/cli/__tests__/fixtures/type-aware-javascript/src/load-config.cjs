const { readFileSync } = require("node:fs");

const loadConfig = (path) => JSON.parse(readFileSync(path, "utf8"));

module.exports = (options) => {
  const config = loadConfig(options.path);
  return config.name;
};
