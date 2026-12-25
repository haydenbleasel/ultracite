import { readFileSync } from "node:fs";

const parsePort = (value) => {
  const port = value.server.port;
  if (!Number.isInteger(port)) {
    throw new TypeError(`Expected a port number, got ${typeof port}`);
  }
  return port;
};

export const readSettings = (path) => {
  const value = JSON.parse(readFileSync(path, "utf8"));
  return { port: parsePort(value) };
};
