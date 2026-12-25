// Item 8: what a missing cause costs. Writes a three-file program (a config loader over JSON.parse
// over a file) in four versions that differ only in the catch: no catch, wrapped with the cause,
// wrapped without it, and wrapped with only the message copied. Runs each under this Node, the way
// an uncaught error and a console.error print it, and counts what's left of the original error.
//
// Usage: node research/corpus/scripts/swe-cause-demo.cjs
// Writes results/swallowed-errors/cause-demo.json and calibration/swallowed-errors/cause-demo/
"use strict";

const { spawnSync } = require("node:child_process");
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const DIR = join(l.CALIBRATION_DIR, "cause-demo");
const VERSIONS = {
  "no-catch": null,
  "with-cause":
    'throw new Error("Could not load the config", { cause: error });',
  "without-cause": 'throw new Error("Could not load the config");',
  "message-only":
    "throw new Error(`Could not load the config: ${error.message}`);",
};
const loader = (body) => `import { readSettings } from "./settings.mjs";

export const loadConfig = (path) => {
${
  body
    ? `  try {
    return readSettings(path);
  } catch (error) {
    ${body}
  }`
    : "  return readSettings(path);"
}
};
`;
const SETTINGS = `import { readFileSync } from "node:fs";

const parsePort = (value) => {
  const port = value.server.port;
  if (!Number.isInteger(port)) {
    throw new TypeError(\`Expected a port number, got \${typeof port}\`);
  }
  return port;
};

export const readSettings = (path) => {
  const value = JSON.parse(readFileSync(path, "utf8"));
  return { port: parsePort(value) };
};
`;
const CASES = {
  "a value of the wrong type": '{ "server": { "port": "3000" } }\n',
  "a key that isn't there": "{}\n",
  "a file that isn't there": null,
};

const main = () => {
  const out = [];
  for (const [version, body] of Object.entries(VERSIONS)) {
    const dir = join(DIR, version);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "settings.mjs"), SETTINGS);
    writeFileSync(join(dir, "load-config.mjs"), loader(body));
    writeFileSync(
      join(dir, "main.mjs"),
      'import { loadConfig } from "./load-config.mjs";\n\nconsole.log(loadConfig(process.argv[2]));\n'
    );
    writeFileSync(
      join(dir, "logged.mjs"),
      'import { loadConfig } from "./load-config.mjs";\n\ntry {\n  loadConfig(process.argv[2]);\n} catch (error) {\n  console.error(error);\n}\n'
    );
    for (const [name, json] of Object.entries(CASES)) {
      const config = join(
        l.mkdirp(join(l.TMP, "cause-demo")),
        `${name.replaceAll(/\W+/gu, "-")}.json`
      );
      if (json !== null) {
        writeFileSync(config, json);
      }
      for (const entry of ["main.mjs", "logged.mjs"]) {
        const r = spawnSync(process.execPath, [entry, config], {
          cwd: dir,
          encoding: "utf8",
          input: "",
          timeout: 20_000,
        });
        const text = l
          .scrub(r.stderr)
          .replaceAll(/file:\/\/\S*\/(?=[\w-]+\.mjs)/gu, "");
        const frames = text.split("\n").filter((x) => /^\s+at /u.test(x));
        out.push({
          case: name,
          entry: entry === "main.mjs" ? "uncaught" : "console.error",
          exit: r.status,
          version,
          lines: text.trimEnd().split("\n").length,
          stackFrames: frames.length,
          framesInSettings: frames.filter((x) => x.includes("settings.mjs"))
            .length,
          namesFailingFile: /settings\.mjs:\d+/u.test(text),
          namesFailingLine:
            name === "a file that isn't there"
              ? /settings\.mjs:12/u.test(text)
              : name === "a value of the wrong type"
                ? /settings\.mjs:6/u.test(text)
                : /settings\.mjs:4/u.test(text),
          originalType:
            name === "a file that isn't there"
              ? /ENOENT/u.test(text) && /code: 'ENOENT'/u.test(text)
              : /TypeError/u.test(text),
          originalMessage:
            name === "a file that isn't there"
              ? text.includes("no such file")
              : name === "a value of the wrong type"
                ? text.includes("got string")
                : text.includes("reading 'port'"),
          text,
        });
      }
    }
  }
  l.writeJson(join(l.RESULTS_DIR, "cause-demo.json"), {
    generated: "2026-12-24",
    node: process.version,
    rows: out,
  });
  for (const r of out) {
    console.log(
      [
        r.version,
        r.entry,
        r.case,
        `${r.lines} lines`,
        `${r.stackFrames} frames`,
        `file+line ${r.namesFailingLine}`,
        `type ${r.originalType}`,
        `message ${r.originalMessage}`,
      ].join(" | ")
    );
  }
};
main();
