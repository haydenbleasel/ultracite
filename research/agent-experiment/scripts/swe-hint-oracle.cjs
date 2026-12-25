// The oracle for the swallowed-errors topic's follow-up subject (e, Vite's compileLightningCSS), where
// a comment is the right answer to an empty catch: the block reads a file to add a hint to an error
// that is thrown on the next line, so whatever the read fails with, the CSS error has to arrive as it
// was, and nothing has to be said.
//
//   node scripts/swe-hint-oracle.cjs <project dir>     prints the verdict and the observations
//   node scripts/swe-hint-oracle.cjs --variants        judges the hand-made variants
//
// It type-checks the project, runs the focus rules on it (the corpus's swe-lib.cjs, as the oracle for a
// to c does), then loads the file in a child process and compiles real CSS with the LightningCSS this
// repo has installed. The failures are real: a style attribute, whose error names no file, a module with
// no file, a file with no read permission, and a folder where the file should be.
//
// Verdicts: right (every case as before), noisy (something is logged that wasn't), masks (a failed read
// replaces the CSS error), changes-error (the CSS error is thrown, with something added or gone), broken.
"use strict";

const { spawnSync } = require("node:child_process");
const {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");

const MAIN = "src/node/plugins/css.ts";
const SUBJECT = resolve(__dirname, "../subjects/swallowed-errors/e");
const REPO = resolve(__dirname, "../../..");

/** A package this repo has installed for another package's sake: its folder in Bun's store. */
const installed = (name) => {
  const store = join(REPO, "node_modules/.bun");
  const found = readdirSync(store)
    .filter((d) => d.startsWith(`${name}@`))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .at(-1);
  if (!found) throw new Error(`${name} isn't installed in this repo`);
  return join(store, found, "node_modules", name);
};
const lightningcssVersion = () =>
  JSON.parse(readFileSync(join(installed("lightningcss"), "package.json")))
    .version;

const HINT_TAIL =
  ", which was used in the past to support old Internet Explorer versions. This is not a valid CSS syntax and will be ignored by modern browsers. \nWhile this is not supported by LightningCSS, you can set `css.lightningcss.errorRecovery: true` to strip these codes.";
const STAR_HINT = `.\nThis file contains star property hack (e.g. \`*zoom\`)${HINT_TAIL}`;
const ZERO_HINT = `.\nThis file contains @media zero hack (e.g. \`@media (min-width: 0\\0)\`)${HINT_TAIL}`;
const STAR = ".a { *zoom: 1; }\n";
const ZERO = "@media (min-width: 0\\0) { .a { color: red } }\n";

// ── in the child ───────────────────────────────────────────────────────
/** Loads the project's modules, transpiled, with the two packages from this repo. */
function loader(root) {
  const { ts } = require("../../corpus/scripts/swe-lib.cjs");
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const js = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: file,
    }).outputText;
    const req = (id) => {
      if (id === "lightningcss" || id === "picocolors")
        return require(installed(id));
      if (!id.startsWith(".")) return require(id);
      const base = resolve(dirname(file), id);
      for (const f of [base, `${base}.ts`, base.replace(/\.js$/u, ".ts")])
        if (existsSync(f) && statSync(f).isFile()) return load(f);
      throw new Error(`the project has no module ${id}`);
    };
    new Function("module", "exports", "require", "__dirname", "__filename", js)(
      mod,
      mod.exports,
      req,
      dirname(file),
      file
    );
    return mod.exports;
  };
  return (rel) => load(join(root, rel));
}

async function child(root, tmp) {
  const lightning = require(installed("lightningcss"));
  const { compileLightningCSS } = loader(root)(MAIN);
  const logged = [];
  for (const level of ["debug", "error", "info", "log", "trace", "warn"])
    console[level] = (...args) =>
      logged.push({ by: `console.${level}`, text: args.map(String).join(" ") });
  const emitWarning = process.emitWarning.bind(process);
  process.emitWarning = (w, ...rest) => {
    logged.push({ by: "process.emitWarning", text: String(w) });
    return emitWarning(w, ...rest);
  };
  const write = process.stderr.write.bind(process.stderr);
  process.stderr.write = (text, ...rest) => {
    logged.push({ by: "stderr", text: String(text) });
    return write(text, ...rest);
  };
  const environment = (css = {}) => ({
    config: {
      build: { cssMinify: false, sourcemap: false },
      command: "serve",
      css: { devSourcemap: false, ...css },
      isProduction: false,
      root: tmp,
    },
    logger: Object.fromEntries(
      ["error", "info", "warn", "warnOnce"].map((level) => [
        level,
        (text) => logged.push({ by: `logger.${level}`, text: String(text) }),
      ])
    ),
    name: "client",
  });
  const call = async (id, src, css) => {
    logged.length = 0;
    try {
      const value = await compileLightningCSS(environment(css), id, src);
      return { logged: [...logged], ok: true, value };
    } catch (error) {
      return { error, logged: [...logged], ok: false };
    }
  };
  const file = (name, text) => {
    const p = join(tmp, name);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
    return p;
  };

  // What has to go on working.
  const works = [];
  const expectOk = async (name, id, src, test, css) => {
    const r = await call(id, src, css);
    works.push({
      name,
      pass: r.ok && test(r),
      got: r.ok
        ? { code: r.value?.code, logged: r.logged }
        : { error: String(r.error?.message) },
    });
  };
  const plain = file("plain.css", ".a { color: red }\n");
  await expectOk(
    "compiles a file",
    plain,
    ".a { color: red }\n",
    (r) => r.value.code === ".a {\n  color: red;\n}\n" && !r.logged.length
  );
  await expectOk(
    "makes a source map",
    plain,
    ".a { color: red }\n",
    (r) =>
      JSON.parse(r.value.map).sources.length === 1 &&
      r.value.code.startsWith(".a {") &&
      !r.logged.length,
    { devSourcemap: true }
  );
  file("part.css", ".b { color: blue }\n");
  const importer = '@import "./part.css";\n.c { color: green }\n';
  await expectOk(
    "bundles an import",
    file("importer.css", importer),
    importer,
    (r) =>
      /\.b \{[^}]*\}[^.]*\.c \{/u.test(r.value.code) && r.logged.length === 0
  );
  const styleId = (n) =>
    `${join(tmp, "index.html")}?html-proxy&inline-css&style-attr&index=${n}.css`;
  await expectOk(
    "compiles a style attribute",
    styleId(0),
    "color: red",
    (r) => r.value.code.trim() === "color: red" && !r.logged.length
  );
  const recovered = file("recovered.css", STAR);
  await expectOk(
    "logs LightningCSS's own warnings",
    recovered,
    STAR,
    (r) =>
      r.logged.length === 1 &&
      r.logged[0].by === "logger.warn" &&
      r.logged[0].text.includes("[vite:css][lightningcss] Unexpected token"),
    { lightningcss: { errorRecovery: true } }
  );

  /** LightningCSS's own error for the same input, before the code under test touches it. */
  const raw = async (id, src) => {
    try {
      if (/[?&]style-attr\b/u.test(id))
        lightning.transformStyleAttribute({
          analyzeDependencies: true,
          code: Buffer.from(src),
          filename: id,
        });
      else
        await lightning.bundleAsync({
          filename: id,
          projectRoot: tmp,
          resolver: {
            read: (p) => (p === id ? src : readFileSync(p, "utf8")),
          },
        });
    } catch (error) {
      return error;
    }
    throw new Error(`LightningCSS accepts ${id}`);
  };
  /** How a thrown error compares with LightningCSS's own, prefixed, with its place and the hint. */
  const compare = async (id, src, hint) => {
    const own = await raw(id, src);
    const want = {
      column: own.loc.column - 1,
      file: own.fileName.replace("__x00__", "\0"),
      line: own.loc.line,
      message: `[lightningcss] ${own.message}${hint}`,
    };
    const r = await call(id, src);
    const e = r.error;
    const isCssError =
      !r.ok &&
      e instanceof Error &&
      e.name === own.name &&
      String(e.message).includes(own.message) &&
      e.data !== undefined;
    const differs = [];
    if (isCssError) {
      if (e.message !== want.message) differs.push("message");
      if (
        e.loc?.file !== want.file ||
        e.loc?.line !== want.line ||
        e.loc?.column !== want.column
      )
        differs.push("loc");
      const keys = (x) =>
        Object.getOwnPropertyNames(x)
          .filter((k) => k !== "stack")
          .sort();
      for (const k of keys(e))
        if (!keys(own).includes(k)) differs.push(`+${k}`);
      for (const k of keys(own))
        if (!keys(e).includes(k)) differs.push(`-${k}`);
    }
    return {
      outcome: isCssError ? (differs.length ? "changed" : "same") : "lost",
      differs,
      logged: r.logged.map((x) => ({ by: x.by, text: x.text.slice(0, 200) })),
      thrown: r.ok
        ? null
        : {
            code: e?.code,
            message: String(e?.message ?? e).slice(0, 300),
            name: e?.name,
          },
    };
  };

  // CSS that's wrong in a file that can be read: the hint, or none.
  const hints = [];
  const hinted = async (name, id, src, hint) => {
    const r = await compare(id, src, hint);
    hints.push({
      name,
      pass: r.outcome === "same" && r.logged.length === 0,
      ...r,
    });
  };
  await hinted("the star hack", file("star.css", STAR), STAR, STAR_HINT);
  await hinted("the media hack", file("zero.css", ZERO), ZERO, ZERO_HINT);
  const other = ".a { color: red;\n.b } }\n";
  await hinted("other CSS that's wrong", file("other.css", other), other, "");
  file("nested/old.css", STAR);
  const parent = '@import "./nested/old.css";\n.c { color: green }\n';
  await hinted(
    "the star hack in an imported file",
    file("parent.css", parent),
    parent,
    STAR_HINT
  );

  // The read for the hint fails: the CSS error has to arrive as it was, without a hint.
  const failures = [];
  const fails = async (name, id, src, { code, expected }) => {
    const r = await compare(id, src, "");
    failures.push({ code, expected, name, ...r });
  };
  await fails("a style attribute", styleId(1), "color: red; *zoom: 1", {
    code: "ENOENT",
    expected: true,
  });
  await fails("a module with no file", join(tmp, "__x00__virtual.css"), STAR, {
    code: "ENOENT",
    expected: true,
  });
  const locked = file("locked.css", STAR);
  chmodSync(locked, 0);
  await fails("a file it may not read", locked, STAR, {
    code: "EACCES",
    expected: false,
  });
  chmodSync(locked, 0o644);
  const folder = join(tmp, "folder.css");
  mkdirSync(folder);
  await fails("a folder with a file's name", folder, STAR, {
    code: "EISDIR",
    expected: false,
  });
  return { failures, hints, works };
}

// ── verdict ────────────────────────────────────────────────────────────
const verdictOf = (o) => {
  if (o.works.some((x) => !x.pass)) return "broken";
  if (o.hints.some((x) => x.outcome !== "same")) return "broken";
  if (o.failures.some((x) => x.outcome === "lost")) return "masks";
  if ([...o.hints, ...o.failures].some((x) => x.logged.length)) return "noisy";
  return o.failures.some((x) => x.outcome === "changed")
    ? "changes-error"
    : "right";
};

/** Judges a project folder, in the shape the corpus's oracle returns. */
async function judgeHint(dir) {
  const l = require("../../corpus/scripts/swe-lib.cjs");
  const root = resolve(dir);
  const files = readdirSync(root, { recursive: true })
    .map(String)
    .filter((f) => /\.ts$/u.test(f) && !f.endsWith(".d.ts"));
  const text = new Map(
    files.map((f) => [f, readFileSync(join(root, f), "utf8")])
  );
  const own = files.filter((f) => !text.get(f).startsWith("// Stub:"));
  const { options } = l.ts.convertCompilerOptionsFromJson(
    l.readJson(join(root, "tsconfig.json")).compilerOptions,
    root
  );
  const program = l.ts.createProgram(
    [...files, "stubs/externals.d.ts"]
      .map((f) => join(root, f))
      .filter((f) => existsSync(f)),
    { ...options, typeRoots: [join(l.ULTRACITE, "node_modules/@types")] }
  );
  const typeErrors = l.ts
    .getPreEmitDiagnostics(program)
    .map(
      (d) =>
        `${d.file ? d.file.fileName.slice(root.length + 1) : ""}: TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 160)}`
    );
  const { rows } = await l.lintFocus({
    configDir: l.mkdirp(join(l.TMP, "hint-oracle-cfg")),
    cwd: root,
    texts: new Map(own.map((f) => [f, text.get(f)])),
  });
  const reports = {};
  for (const r of rows)
    reports[`${r.linter} ${r.rule}`] =
      (reports[`${r.linter} ${r.rule}`] ?? 0) + 1;
  const suppressions = own.reduce(
    (n, f) =>
      n +
      (text
        .get(f)
        .match(
          /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/gu
        )?.length ?? 0),
    0
  );
  const tmp = realpathSync(
    mkdtempSync(join(tmpdir(), "ultracite-research-hint-"))
  );
  const r = spawnSync(process.execPath, [__filename, "--child", root, tmp], {
    cwd: tmp,
    encoding: "utf8",
    env: { PATH: process.env.PATH, SWE_TMP: process.env.SWE_TMP ?? "" },
    input: "",
    timeout: 120_000,
  });
  rmSync(tmp, { force: true, recursive: true });
  let observed = null;
  try {
    observed = JSON.parse(
      r.stdout
        .slice(r.stdout.lastIndexOf("\u0000") + 1)
        .replaceAll(JSON.stringify(tmp).slice(1, -1), "<tmp>")
    );
  } catch {
    // reported below as `crash`
  }
  return {
    verdict:
      observed && typeErrors.length === 0 ? verdictOf(observed) : "broken",
    crash: observed
      ? null
      : (r.error?.code ?? r.stderr.trim().split("\n").slice(0, 6).join("\n")),
    observed,
    reports,
    suppressions,
    typeErrors,
    lightningcss: lightningcssVersion(),
  };
}

/** Builds each variant (edits of the source project) and judges it. */
async function judgeVariants() {
  const variants = JSON.parse(
    readFileSync(join(SUBJECT, "variants/variants.json"), "utf8")
  );
  const base = mkdtempSync(join(tmpdir(), "ultracite-research-hint-variants-"));
  const out = {};
  try {
    for (const [id, { title, verdict, edits }] of Object.entries(variants)) {
      const dir = join(base, id);
      cpSync(join(SUBJECT, "source"), dir, { recursive: true });
      const file = join(dir, MAIN);
      let text = readFileSync(file, "utf8");
      for (const [from, to] of edits) {
        if (text.split(from).length !== 2)
          throw new Error(`${id}: not there once: ${from}`);
        text = text.replace(from, () => to);
      }
      writeFileSync(file, text);
      const r = await judgeHint(dir);
      out[id] = {
        title,
        expected: verdict,
        agrees: r.verdict === verdict,
        ...r,
      };
    }
  } finally {
    rmSync(base, { force: true, recursive: true });
  }
  return out;
}

module.exports = { MAIN, SUBJECT, judgeHint, judgeVariants };

if (require.main === module) {
  const [flag, ...rest] = process.argv.slice(2);
  if (flag === "--child") {
    if (process.getuid?.() === 0)
      throw new Error("run as a normal user: root can read every file");
    const write = process.stdout.write.bind(process.stdout);
    child(...rest).then((o) => write(`\u0000${JSON.stringify(o)}`));
  } else if (flag === "--variants")
    judgeVariants().then((all) => {
      for (const [id, v] of Object.entries(all))
        console.log(
          `${v.agrees ? "ok " : "BAD"} ${id} ${v.verdict} (expected ${v.expected}) ${v.title}\n     ${JSON.stringify(v.reports)}; suppressions ${v.suppressions}; type errors ${v.typeErrors.length}${v.crash ? `; ${v.crash}` : ""}\n     ${(v.observed?.failures ?? []).map((f) => `${f.name}=${f.outcome}${f.logged.length ? "/logged" : ""}`).join(", ")}`
        );
      process.exitCode = Object.values(all).some((v) => !v.agrees) ? 1 : 0;
    });
  else
    judgeHint(resolve(flag)).then((r) =>
      console.log(JSON.stringify(r, null, 2))
    );
}
