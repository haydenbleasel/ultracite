// Item 10, a check on its runner: the calibration cases run under `bun test`, whatever their import
// says, because Vitest and Jest aren't installed here. Vitest's own `expect` is (as a dependency of
// another package), so this puts the matchers the findings rest on through it and through Bun's, on
// the same values, and lists where the two part.
//
// It calls the matchers, not Vitest's runner: whether a runner waits for a promise nobody awaited, or
// fails the run on an unhandled rejection, isn't shown here.
//
// Usage: TA_TMP=<scratch dir> node research/corpus/scripts/ta-runner-check.cjs
// Writes results/test-assertions/runner-check.json. A second.
"use strict";

const { spawnSync } = require("node:child_process");
const {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const WORK = join(l.TMP, "runner-check");
mkdirSync(WORK, { recursive: true });
const STORE = join(l.ULTRACITE, "node_modules/.bun");
const pkg = (name) => {
  const [dir] = readdirSync(STORE)
    .filter((d) => d.startsWith(`${name.replace("/", "+")}@`))
    .sort()
    .reverse();
  const at = join(STORE, dir, "node_modules");
  return {
    at,
    version: JSON.parse(readFileSync(join(at, name, "package.json"), "utf8"))
      .version,
  };
};
const vitest = pkg("@vitest/expect");
const spy = pkg("@vitest/spy");

// [what it shows, the expression, given `expect` and `fn`]
const CASES = [
  ["toBe on a wrong value", "expect(4).toBe(3)"],
  ["toBeDefined on a wrong value", "expect(4).toBeDefined()"],
  ["toBeDefined on null", "expect(null).toBeDefined()"],
  ["toBeDefined on undefined", "expect(undefined).toBeDefined()"],
  ["not.toBeNull on undefined", "expect(undefined).not.toBeNull()"],
  ["toBeTruthy on a wrong value", "expect(4).toBeTruthy()"],
  [
    "toBeTruthy on a promise of false",
    "expect(Promise.resolve(false)).toBeTruthy()",
  ],
  [
    "toBe(true) on a promise of true",
    "expect(Promise.resolve(true)).toBe(true)",
  ],
  ["toBe(true) on an object", "expect({}).toBe(true)"],
  [
    "toEqual(expect.anything()) on a wrong value",
    "expect(4).toEqual(expect.anything())",
  ],
  [
    "toThrow() on the wrong error",
    "expect(() => { throw new TypeError('other'); }).toThrow()",
  ],
  ["not.toThrow() on a wrong value", "expect(() => 4).not.toThrow()"],
  [
    "not.toThrow() on an async function that rejects",
    "expect(async () => { throw new Error('x'); }).not.toThrow()",
  ],
  [
    "toHaveBeenCalled() after a call with the wrong argument",
    "const f = fn(); f(4); expect(f).toHaveBeenCalled()",
  ],
  [
    "toHaveBeenCalledWith() after a call with an argument",
    "const f = fn(); f(4); expect(f).toHaveBeenCalledWith()",
  ],
  [
    "toHaveBeenCalledExactlyOnceWith() after a call with an argument",
    "const f = fn(); f(4); expect(f).toHaveBeenCalledExactlyOnceWith()",
  ],
  [
    "toHaveBeenCalledWith(expect.anything()) after a call with the wrong argument",
    "const f = fn(); f(4); expect(f).toHaveBeenCalledWith(expect.anything())",
  ],
  [
    "toEqual on an extra undefined key",
    "expect({ a: 1, b: undefined }).toEqual({ a: 1 })",
  ],
  [
    "toStrictEqual on an extra undefined key",
    "expect({ a: 1, b: undefined }).toStrictEqual({ a: 1 })",
  ],
];

const body = `
process.on("unhandledRejection", () => {});
const out = [];
for (const [name, run] of cases) {
  try { run(); out.push([name, "passes"]); } catch { out.push([name, "fails"]); }
}
console.log("RESULT" + JSON.stringify(out));
`;
const cases = `const cases = [${CASES.map(([n, c]) => `[${JSON.stringify(n)}, () => { ${c}; }]`).join(",\n")}];`;

writeFileSync(
  join(WORK, "vitest.mjs"),
  `import * as chai from ${JSON.stringify(join(vitest.at, "chai/index.js"))};
import { GLOBAL_EXPECT, JestAsymmetricMatchers, JestChaiExpect, JestExtend, setState } from ${JSON.stringify(join(vitest.at, "@vitest/expect/dist/index.js"))};
import { fn } from ${JSON.stringify(join(spy.at, "@vitest/spy/dist/index.js"))};
chai.use(JestExtend); chai.use(JestChaiExpect); chai.use(JestAsymmetricMatchers);
const expect = Object.assign((v, m) => chai.expect(v, m), chai.expect);
globalThis[GLOBAL_EXPECT] = expect;
setState({ assertionCalls: 0 }, expect);
${cases}${body}`
);
writeFileSync(
  join(WORK, "bun.test.ts"),
  `import { expect, mock as fn, test } from "bun:test";\ntest("all", () => {\n${cases}${body}});\n`
);

const run = (bin, args) => {
  const r = spawnSync(bin, args, {
    cwd: WORK,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 30_000,
  });
  const line = `${r.stdout}\n${r.stderr}`
    .split("\n")
    .find((x) => x.startsWith("RESULT"));
  if (!line) {
    throw new Error(`${bin}: no result\n${r.stdout}\n${r.stderr}`);
  }
  return Object.fromEntries(JSON.parse(line.slice(6)));
};
const a = run(process.execPath, [join(WORK, "vitest.mjs")]);
const b = run("bun", ["test", "./bun.test.ts"]);
const rows = CASES.map(([name, expression]) => ({
  name,
  expression,
  bun: b[name],
  vitest: a[name],
}));
l.writeJson(join(l.RESULTS_DIR, "runner-check.json"), {
  generated: "2026-12-29",
  versions: {
    "@vitest/expect": vitest.version,
    "@vitest/spy": spy.version,
    bun: spawnSync("bun", ["--version"], { encoding: "utf8" }).stdout.trim(),
  },
  matchers: rows,
  different: rows.filter((r) => r.bun !== r.vitest).map((r) => r.name),
});
for (const r of rows) {
  console.log(
    `${r.vitest.padEnd(7)}${r.bun.padEnd(7)}${r.vitest === r.bun ? " " : "≠"} ${r.name}`
  );
}
