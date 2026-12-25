// Renders the security-rules s2 subject (Next.js's beforeInteractive script) and every run's version
// of it with React 18's server renderer, and runs each script body to see whether it still parses.
// The harness's own oracle uses React 19, where a <script>'s text child isn't HTML-escaped.
//
// Usage: bun research/agent-experiment/scripts/security-react18.ts <path to a react-dom@18 package>
//
// Nothing is installed. react-dom does the escaping, and it's the real one; `react` is a stand-in that
// supplies React 18's element shape and the internals its server renderer reads.
// Writes results/security-rules/react-18.json.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createContext, runInContext } from "node:vm";

// The production build, as in the harness's oracle.
process.env.NODE_ENV = "production";

const [reactDom] = process.argv.slice(2);
if (!(reactDom && existsSync(join(reactDom, "package.json")))) {
  throw new Error("usage: bun security-react18.ts <path to react-dom@18>");
}
const { version } = JSON.parse(
  readFileSync(join(reactDom, "package.json"), "utf-8")
);
if (!version.startsWith("18.")) {
  throw new Error(`expected react-dom 18, got ${version}`);
}

const RESULTS = resolve(import.meta.dirname, "../results/security-rules");
const RUNS = join(RESULTS, "runs");
const REACT = `
const element = (type, props) => ({ $$typeof: Symbol.for("react.element"), type, key: null, ref: null, props: props ?? {}, _owner: null });
module.exports = {
  version: "${version}",
  Fragment: Symbol.for("react.fragment"),
  createElement: element,
  jsx: element,
  jsxs: element,
  jsxDEV: element,
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
    ReactCurrentDispatcher: { current: null },
    ReactCurrentBatchConfig: { transition: null },
    ReactCurrentOwner: { current: null },
    assign: Object.assign,
  },
};
`;
const CASES = [
  { children: "console.log(1)", id: "inline" },
  { children: "if (a < b && c) { go() }", id: "inline-operators" },
  { id: "src", src: "https://example.com/a.js" },
  { id: "src-nonce", nonce: "n", src: "/a.js" },
];

const stage = mkdtempSync(join(tmpdir(), "security-react18-"));
try {
  const react = join(stage, "node_modules/react");
  mkdirSync(react, { recursive: true });
  cpSync(reactDom, join(stage, "node_modules/react-dom"), { recursive: true });
  for (const file of ["index", "jsx-runtime", "jsx-dev-runtime"]) {
    writeFileSync(join(react, `${file}.js`), REACT);
  }
  writeFileSync(
    join(react, "package.json"),
    JSON.stringify({ main: "index.js", name: "react", version })
  );
  writeFileSync(
    join(stage, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { jsx: "react-jsx" } })
  );

  const runs = readdirSync(RUNS)
    .filter((name) => name.startsWith("s2-"))
    .toSorted();
  cpSync(join(RUNS, runs[0], "before.tsx"), join(stage, "original.tsx"));
  for (const run of runs) {
    cpSync(join(RUNS, run, "after.tsx"), join(stage, `${run}.tsx`));
  }

  const require = createRequire(join(stage, "index.js"));
  const { renderToStaticMarkup } = require("react-dom/server");
  const { createElement } = require("react");
  const versions = Object.fromEntries(
    ["original", ...runs].map((name) => {
      const { BeforeInteractiveScript } = require(join(stage, `${name}.tsx`));
      const outcomes = CASES.map((props) => {
        const html = renderToStaticMarkup(
          createElement(BeforeInteractiveScript, props)
        );
        const body = html
          .replace(/^<script[^>]*>/u, "")
          .replace(/<\/script>$/u, "");
        const scope: Record<string, unknown> = {};
        scope.self = scope;
        try {
          // The body is the subject's own output, for the fixed props above.
          runInContext(body, createContext(scope));
          return { id: props.id, result: "queued" };
        } catch (error) {
          return { id: props.id, result: (error as Error).name };
        }
      });
      return [name, outcomes];
    })
  );
  writeFileSync(
    join(RESULTS, "react-18.json"),
    `${JSON.stringify({ reactDom: version, versions }, null, 2)}\n`
  );
  for (const [name, outcomes] of Object.entries(versions)) {
    console.log(name, outcomes.map((o) => `${o.id}=${o.result}`).join(" "));
  }
} finally {
  rmSync(stage, { force: true, recursive: true });
}
