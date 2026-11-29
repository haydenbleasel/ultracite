// The behaviour oracle for the regex agent-experiment subjects (examples/regex/). It compiles a
// subject (or an agent's version of it) with the modules it imports and the stubs, one file at a
// time with ts.transpileModule, into a fresh directory, then imports it in a fresh Node process and
// runs that subject's scenarios through its exports. The trace records:
//   - whether the module loads (an invalid regex literal is an early SyntaxError, so a module that
//     no longer parses shows up as a load error with V8's message);
//   - every exported function's result on the inputs that matter: the repo's own test inputs, other
//     realistic inputs, and Unicode edge cases (emoji, astral characters, lone surrogates, the
//     Kelvin sign, the long s), each called twice in a row, so state carried between calls (a `g`
//     regex's lastIndex, a cache) shows up;
//   - for subject B, each returned RegExp's verdict on a set of paths, and which labels throw;
//   - for subject C, the rendered tree (through the React stub) and every console.warn.
// Two traces are compared as JSON; the first difference is reported.
//
// Only this repo's copies of the subjects (with stubs) run, each in a fresh Node process. Nothing
// from a clone runs.
//
// Usage (as a module): const { runSubject, compareTraces, SUBJECTS } = require("./regex-oracle.cjs")
"use strict";

const {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, relative } = require("node:path");
const { pathToFileURL } = require("node:url");

const lib = require("./regex-lib.cjs");

const { ti } = lib;
const { ts } = ti;
const WORK = join(lib.TMP, "oracle");

const SUBJECTS = {
  a: { dir: "a-next-webpack-module-path", file: "webpack-module-path.ts" },
  b: { dir: "b-hono-url", file: "utils/url.ts" },
  c: { dir: "c-excalidraw-trans", file: "components/Trans.tsx" },
};

// ── scenarios (run inside the child process) ───────────────────────────
const SCENARIO = {
  a: `
const m = await import(entry);
const inputs = [
  // the repo's own test inputs (webpack-module-path.test.ts)
  "webpack-internal:///./src/hello.tsx", "webpack://_N_E/./src/hello.tsx", "webpack://./src/hello.tsx",
  "webpack:///./src/hello.tsx", "<anonymous>", "file:///src/hello.tsx",
  // other stack-frame file names
  "webpack-internal:///(app-pages-browser)/./src/app/page.tsx", "webpack://_N_E/(app-pages-browser)/./src/x.tsx",
  "webpack:///(rsc)/./app/a.ts", "webpack-internal:///(ssr)/./node_modules/next/dist/client/app-index.js",
  "rsc://React/Server/webpack-internal:///(rsc)/./src/a.tsx?42", "webpack-internal:///(app_pages-browser)/./a.ts",
  "webpack-internal:///(a b)/./a.ts", "webpack-internal:///()/./a.ts", "webpack://", "", "/abs/path/file.ts",
  // Unicode edge cases
  "webpack-internal:///./src/\\u{1F600}/page.tsx", "webpack-internal:///(\\u{1F600})/./a.ts",
  "webpack-internal:///(app-\\u212A)/./a.ts", "webpack-internal:///(\\u017Fsr)/./a.ts",
  "webpack://_N_E/(r\\uD83D)/./a.ts", "webpack:///(\\u{1D400})/./b.ts", "webpack-internal:///./\\u{1F468}\\u200D\\u{1F469}/a.ts",
];
for (const s of inputs) {
  trace.push(["isWebpackInternalResource", s, m.isWebpackInternalResource(s), m.isWebpackInternalResource(s)]);
  trace.push(["formatStackFrameFile", s, m.formatStackFrameFile(s), m.formatStackFrameFile(s)]);
}
`,
  b: `
const m = await import(entry);
const routes = [
  // the repo's own test routes (url.test.ts)
  "/", "/hello", "*", "/wildcard-abc/*/wildcard-efg", "/map/:location/events", "/js/:location{[a-z/]+.js}",
  "/users/:name{[0-9a-zA-Z_-]{3,10}}", "/users/:@name{[0-9a-zA-Z_-]{3,10}}", "/users/:dept{\\\\d+}/:@name{[0-9a-zA-Z_-]{3,10}}",
  // others
  "/posts/:id{[0-9]+}/comments/:cid", "/a/:b{x}/c/:d{y}", "/\\u{1F600}/:id", "/:\\u212Aey/x", "/f/:file{.+\\\\.png}",
];
for (const r of routes) {
  trace.push(["splitPath", r, m.splitPath(r)]);
  trace.push(["splitRoutingPath", r, m.splitRoutingPath(r), m.splitRoutingPath(r)]);
}
const labels = [
  // the repo's own test labels
  "id", ":id", ":id{[0-9]+}", "*",
  // patterns from Hono's tests
  ":name{[0-9a-zA-Z_-]{3,10}}", ":dept{\\\\d+}", ":location{[a-z/]+.js}", ":capture{ba(r|z)}", ":type{(?:foo|bar)}",
  ":year{[0-9]{4}}", ":remaining{.*}", ":x{a}",
  // patterns a user can write today that \`u\` or \`v\` treats differently
  ":id{\\\\d+\\\\-\\\\d+}", ":x{a]}", ":s{[a-z_-]+}", ":k{\\\\w+}", ":u{\\\\u{1F600}}", ":e{\\\\:}", ":ci{(?:k|s)}",
  // labels with Unicode
  ":\\u{1F600}", ":\\u212A", ":na\\u017Fme{.+}", ":id{.+}", ":bad{", ":x{}",
];
const paths = ["123", "abc", "12-34", "a]", "a", "a-b_c", "\\u{1F600}", "\\u212A", "k", "\\u017F", "s", "foo.png", "u{1F600}", "uu", "123/next", "abc/next", ":", "", "2024"];
const describeResult = (res) => {
  if (res === null || res === "*") {
    return res;
  }
  const [key, name, re] = res;
  // what the RegExp accepts, not how it's spelled: a flag that changes no match isn't a change
  return { key, name, re: re === true ? true : { results: paths.map((p) => { re.lastIndex = 0; return re.test(p); }) } };
};
for (const label of labels) {
  for (const next of [undefined, "next", ":other", "*"]) {
    let first;
    let second;
    try {
      first = m.getPattern(label, next);
      second = m.getPattern(label, next);
      trace.push(["getPattern", label, next ?? null, describeResult(first), first === second]);
    } catch (error) {
      trace.push(["getPattern", label, next ?? null, { throws: String(error && error.constructor && error.constructor.name) }]);
    }
  }
}
`,
  c: `
const warnings = [];
console.warn = (...a) => warnings.push(a.map(String).join(" "));
const m = await import(entry);
const i18n = await import(i18nEntry);
const React = (await import(reactEntry)).default;
const Trans = m.default;
const table = {
  // the repo's own test strings (Trans.test.tsx)
  key1: "Hello {{audience}}", key2: "Please <link>click the button</link> to continue.",
  key3: "Please <link>click {{location}}</link> to continue.", key4: "Please <link>click <bold>{{location}}</bold></link> to continue.",
  key5: "Please <connect-link>click the button</connect-link> to continue.",
  // others
  e1: "Hello \\u{1F600} {{audience}}!", e2: "Un <link>clic \\u212A {{location}}</link>", e3: "{{a-b}} and {{missing}}",
  e4: "<bold>unclosed", e5: "</link> stray", e6: "Kelvin \\u212A and long \\u017F", e7: "{{audience}}{{audience}}",
  e8: "Text with {single} braces and {{ spaced }}", e9: "emoji \\u{1F468}\\u200D\\u{1F469} <b>x</b> \\uD83D", e10: "<unknown>x</unknown>",
  e11: "", e12: "<link><link>nested</link></link>", e13: "{{\\u212Aey}} {{key}}", e14: "a <b-c>d</b-c>",
};
i18n.setTranslations(table);
const el = (type) => (child) => React.createElement(type, { tag: type }, child);
const props = { audience: "world", location: "the button", link: el("a"), bold: el("strong"), "connect-link": el("a"), b: el("b"), "b-c": el("i"), "a-b": "dash", key: "K" };
const serialise = (node) => {
  if (Array.isArray(node)) return node.map(serialise);
  if (node && typeof node === "object") return { type: String(node.type), props: node.props, children: serialise(node.children) };
  return node;
};
for (const key of Object.keys(table)) {
  warnings.length = 0;
  const first = serialise(Trans({ i18nKey: key, ...props }));
  const second = serialise(Trans({ i18nKey: key, ...props }));
  trace.push(["Trans", key, first, JSON.stringify(first) === JSON.stringify(second), [...warnings]]);
}
`,
};

// ── compile and run ────────────────────────────────────────────────────
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const rewriteSpecifiers = (js, fromRel, files) =>
  js.replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"']+)\2/g,
    (m, pre, q, spec) => {
      if (spec === "react") {
        const target = "stubs/react.mjs";
        let rel = relative(dirname(fromRel), target).split("\\").join("/");
        if (!rel.startsWith(".")) {
          rel = `./${rel}`;
        }
        return `${pre}${q}${rel}${q}`;
      }
      if (spec.startsWith(".")) {
        const base = join(dirname(fromRel), spec);
        const hit = ["", ".ts", ".tsx", "/index.ts"]
          .map((ext) => `${base}${ext}`)
          .find((x) => files.has(x));
        if (hit) {
          return `${pre}${q}${spec}${hit.slice(base.length).replace(/\.tsx?$/, "")}.mjs${q}`;
        }
      }
      return m;
    }
  );
// Compile a subject's directory with the subject file replaced by `text`, and run its scenario.
const runSubject = (id, text, { tag = "variant" } = {}) => {
  const s = SUBJECTS[id];
  const src = join(lib.EXAMPLES_DIR, s.dir);
  const out = join(WORK, `${id}-${tag}`);
  rmSync(out, { force: true, recursive: true });
  const rels = walk(src)
    .map((p) => relative(src, p))
    .filter((r) => /\.tsx?$/.test(r));
  const files = new Set(rels);
  for (const rel of rels) {
    const code = rel === s.file ? text : readFileSync(join(src, rel), "utf8");
    const js = ts.transpileModule(code, {
      compilerOptions: {
        jsx: ts.JsxEmit.React,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ESNext,
        verbatimModuleSyntax: false,
      },
      fileName: rel,
    }).outputText;
    const dest = join(out, rel.replace(/\.tsx?$/, ".mjs"));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, rewriteSpecifiers(js, rel, files));
  }
  const entry = pathToFileURL(
    join(out, s.file.replace(/\.tsx?$/, ".mjs"))
  ).href;
  const script = `
const entry = ${JSON.stringify(entry)};
const i18nEntry = ${JSON.stringify(pathToFileURL(join(out, "i18n.mjs")).href)};
const reactEntry = ${JSON.stringify(pathToFileURL(join(out, "stubs/react.mjs")).href)};
const trace = [];
try {
${SCENARIO[id]}
  process.stdout.write(JSON.stringify({ trace }));
} catch (error) {
  process.stdout.write(JSON.stringify({ loadError: String(error && error.message), trace }));
}
`;
  const r = ti.spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    { encoding: "utf8", maxBuffer: 1 << 28, timeout: 60_000 }
  );
  if (r.error) {
    return { loadError: `spawn: ${r.error.message}` };
  }
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { loadError: lib.scrub((r.stderr || r.stdout).slice(0, 400)) };
  }
};
// "same", or "changed" with the first difference, or "does not load".
const compareTraces = (base, other) => {
  if (other.loadError && !base.loadError) {
    return { error: lib.scrub(other.loadError), verdict: "does not load" };
  }
  const a = base.trace ?? [];
  const b = other.trace ?? [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) {
      return {
        differences: a.filter(
          (x, k) => JSON.stringify(x) !== JSON.stringify(b[k])
        ).length,
        first: { after: b[i] ?? null, before: a[i] ?? null },
        verdict: "changed",
      };
    }
  }
  return { verdict: "same" };
};

module.exports = { SUBJECTS, compareTraces, runSubject };
