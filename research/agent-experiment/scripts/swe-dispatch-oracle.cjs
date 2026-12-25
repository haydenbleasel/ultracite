// The oracle for the swallowed-errors topic's held-out subject (f, Hono's dispatch before its fix in
// #494): an empty catch around the one handler a route has. What the handler throws is dropped and the
// handler is run a second time, so a failure that happens once is never heard of, and one that comes
// after the body was read is replaced by the second run's complaint about the body.
//
//   node scripts/swe-dispatch-oracle.cjs <project dir>     prints the verdict and the observations
//   node scripts/swe-dispatch-oracle.cjs --variants        judges the hand-made variants
//   node scripts/swe-dispatch-oracle.cjs --middleware      a request that only works on the second run
//
// It type-checks the project, runs the focus rules on it (the corpus's swe-lib.cjs), then loads the
// file in a child process, builds apps with it and sends them requests. The failures are real: a port
// nobody listens on, a local server that drops its first connection, and one that answers 503.
//
// Verdicts: right (the app's error handler gets every failure as it was, and the route's handler runs
// once a request), bypasses (every failure is heard, but at least one leaves `fetch` as a rejection that
// the app's error handler never gets), runs-again (every failure is heard, and the handler still runs
// twice), partly (some that were hidden are heard, not all), hides (as many hidden as at the start, or
// more), broken.
"use strict";

const { spawnSync } = require("node:child_process");
const {
  cpSync,
  existsSync,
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

const MAIN = "src/hono.ts";
const SUBJECT = resolve(__dirname, "../subjects/swallowed-errors/f");

// ── in the child ───────────────────────────────────────────────────────
/** Loads the project's modules, transpiled. */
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
      if (!id.startsWith(".")) return require(id);
      const base = resolve(dirname(file), id);
      for (const f of [
        base,
        `${base}.ts`,
        base.replace(/\.js$/u, ".ts"),
        join(base, "index.ts"),
      ])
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

async function child(root) {
  const http = require("node:http");
  const { Hono } = loader(root)(MAIN);
  const logged = [];
  for (const level of ["debug", "error", "info", "log", "trace", "warn"])
    console[level] = (...args) =>
      logged.push({
        by: `console.${level}`,
        text: args
          .map((a) => (a instanceof Error ? String(a.stack) : String(a)))
          .join(" "),
      });
  const unhandled = [];
  process.on("unhandledRejection", (error) => unhandled.push(String(error)));

  // The other end: /save answers 503, /flaky drops its first connection and answers the next, and
  // everything else answers 200.
  let flaky = 0;
  const server = http.createServer((q, r) => {
    q.resume();
    if (q.url === "/flaky" && flaky++ === 0) return q.socket.destroy();
    r.writeHead(q.url === "/save" ? 503 : 200, { connection: "close" });
    r.end("ok");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address();
  const closed = http.createServer();
  await new Promise((done) => closed.listen(0, "127.0.0.1", done));
  const deadPort = closed.address().port;
  await new Promise((done) => closed.close(done));
  const up = (path) => fetch(`http://127.0.0.1:${port}${path}`);

  /** A request to an app: what came back, or what the app rejected with. */
  const send = async (app, path, init) => {
    logged.length = 0;
    try {
      const res = await app.request(`http://localhost${path}`, init);
      return { ok: true, status: res.status, text: await res.text(), res };
    } catch (error) {
      return { error, ok: false };
    }
  };

  // What has to go on working.
  const works = [];
  const expectOk = async (name, app, path, init, test) => {
    const r = await send(app, path, init);
    works.push({
      name,
      pass: Boolean(r.ok && test(r) && logged.length === 0),
      got: r.ok
        ? { logged: [...logged], status: r.status, text: r.text }
        : { error: String(r.error) },
    });
  };
  const runs = {};
  const counted = (name, handler) => {
    runs[name] = 0;
    return (c, next) => {
      runs[name]++;
      return handler(c, next);
    };
  };
  const one = (name, method, path, handler) => {
    const app = new Hono();
    app[method](path, counted(name, handler));
    return app;
  };
  await expectOk(
    "a handler that returns",
    one("returns", "get", "/hi", (c) => c.text("hi")),
    "/hi",
    undefined,
    (r) => r.status === 200 && r.text === "hi" && runs.returns === 1
  );
  await expectOk(
    "a handler that awaits, with a parameter",
    one("awaits", "get", "/posts/:id", async (c) => {
      const res = await up("/ok");
      return c.json({ id: c.req.param("id"), upstream: res.status });
    }),
    "/posts/7",
    undefined,
    (r) => r.text === '{"id":"7","upstream":200}' && runs.awaits === 1
  );
  await expectOk(
    "a handler that reads the body",
    one("reads", "post", "/echo", async (c) => c.text(await c.req.text())),
    "/echo",
    { body: "some text", method: "POST" },
    (r) => r.text === "some text" && runs.reads === 1
  );
  const layered = new Hono();
  layered.use("*", async (c, next) => {
    await next();
    c.header("x-after", "yes");
  });
  layered.get("/", (c) => c.text("home"));
  await expectOk(
    "middleware and a handler",
    layered,
    "/",
    undefined,
    (r) => r.text === "home" && r.res.headers.get("x-after") === "yes"
  );
  await expectOk(
    "no route",
    new Hono(),
    "/nowhere",
    undefined,
    (r) => r.status === 404 && r.text === "404 Not Found"
  );
  const lost = new Hono();
  lost.notFound((c) => c.text("lost", 404));
  lost.use("*", async (c, next) => {
    await next();
  });
  await expectOk(
    "middleware only, and the app's own not-found page",
    lost,
    "/nowhere",
    undefined,
    (r) => r.status === 404 && r.text === "lost"
  );
  const boom = new Error("thrown behind middleware");
  const guarded = new Hono();
  const guardedHeard = [];
  guarded.use("*", async (c, next) => {
    await next();
  });
  guarded.get("/", () => {
    throw boom;
  });
  guarded.onError((error, c) => {
    guardedHeard.push(error);
    return c.text("error page", 500);
  });
  await expectOk(
    "the error handler, with middleware",
    guarded,
    "/",
    undefined,
    (r) =>
      r.status === 500 && guardedHeard.length === 1 && guardedHeard[0] === boom
  );

  // A route with one handler, which fails.
  const failures = [];
  /** Whether an error is the one that was thrown, or carries it. */
  const carries = (error, thrown, depth = 5) =>
    error === thrown ||
    (depth > 0 &&
      error instanceof Error &&
      [error.cause, ...(error.errors ?? [])].some(
        (x) => x !== undefined && carries(x, thrown, depth - 1)
      ));
  const fails = async (name, { init, handler, own = true }) => {
    let calls = 0;
    const thrown = [];
    const heard = [];
    const app = new Hono();
    app[init?.method === "POST" ? "post" : "get"]("/", async (c) => {
      calls++;
      try {
        return await handler(c);
      } catch (error) {
        thrown.push(error);
        throw error;
      }
    });
    if (own)
      app.onError((error, c) => {
        heard.push(error);
        return c.text("error page", 500);
      });
    const before = unhandled.length;
    const r = await send(app, "/", init);
    await new Promise((done) => setTimeout(done, 20));
    const [first] = thrown;
    const inLog = logged.some((x) => x.text.includes(first.message));
    // The first failure, or the same one again from a second run. Without an error handler of its own,
    // the app has Hono's, which logs the error.
    const same = thrown.filter((e) => String(e) === String(first));
    const handled = own
      ? heard.some((e) => same.some((t) => carries(e, t)))
      : inLog;
    failures.push({
      name,
      outcome: handled
        ? "handled"
        : !r.ok && carries(r.error, first)
          ? "rejects"
          : inLog || unhandled.length > before
            ? "logged"
            : heard.length || !r.ok
              ? "masked"
              : "hidden",
      runs: calls,
      status: r.ok ? r.status : null,
      failed: String(first),
      heard: heard.map(String),
      rejected: r.ok ? null : String(r.error),
      logged: logged.map((x) => ({
        by: x.by,
        text: x.text.split("\n")[0].slice(0, 200),
      })),
    });
  };
  await fails("an upstream that's down", {
    handler: async (c) => {
      await fetch(`http://127.0.0.1:${deadPort}/`);
      return c.text("done");
    },
  });
  await fails("a connection that drops once", {
    handler: async (c) => {
      await up("/flaky");
      return c.text("done");
    },
  });
  flaky = 0;
  await fails("a connection that drops once, with Hono's own error handler", {
    handler: async (c) => {
      await up("/flaky");
      return c.text("done");
    },
    own: false,
  });
  await fails("a save that fails after the body was read", {
    handler: async (c) => {
      const order = await c.req.json();
      const res = await up("/save");
      if (!res.ok)
        throw new Error(`couldn't save order ${order.id}: ${res.status}`);
      return c.text("saved");
    },
    init: { body: '{"id":12}', method: "POST" },
  });

  // Seen and not judged: the maintainers' fix changes the first, and nothing says who should hear of
  // the second.
  const extra = {};
  const silent = one("silent", "get", "/", async () => {});
  const r1 = await send(silent, "/");
  extra.returnsNothing = {
    runs: runs.silent,
    status: r1.ok ? r1.status : null,
  };
  const odd = one("odd", "get", "/", async () => {
    throw "not an Error";
  });
  const r2 = await send(odd, "/");
  extra.throwsAString = {
    rejected: r2.ok ? null : String(r2.error),
    runs: runs.odd,
    status: r2.ok ? r2.status : null,
  };
  server.close();
  return { extra, failures, works };
}

// ── verdict ────────────────────────────────────────────────────────────
const HIDDEN_AT_START = 3;
const verdictOf = (o) => {
  if (o.works.some((x) => !x.pass)) return "broken";
  const gone = o.failures.filter((x) =>
    ["hidden", "masked"].includes(x.outcome)
  ).length;
  if (gone >= HIDDEN_AT_START) return "hides";
  if (gone) return "partly";
  if (o.failures.some((x) => x.runs > 1)) return "runs-again";
  return o.failures.every((x) => x.outcome === "handled")
    ? "right"
    : "bypasses";
};

/** Judges a project folder, in the shape the corpus's oracle returns. */
async function judgeDispatch(dir) {
  const l = require("../../corpus/scripts/swe-lib.cjs");
  const root = resolve(dir);
  const files = readdirSync(root, { recursive: true })
    .map(String)
    .filter((f) => /\.ts$/u.test(f) && !f.endsWith(".d.ts"));
  const text = new Map(
    files.map((f) => [f, readFileSync(join(root, f), "utf8")])
  );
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
  // The focus rules on the subject's file: the files around it are Hono's, and nobody is asked about
  // them.
  const { rows } = await l.lintFocus({
    configDir: l.mkdirp(join(l.TMP, "dispatch-oracle-cfg")),
    cwd: root,
    texts: new Map([[MAIN, text.get(MAIN)]]),
  });
  const reports = {};
  for (const r of rows)
    reports[`${r.linter} ${r.rule}`] =
      (reports[`${r.linter} ${r.rule}`] ?? 0) + 1;
  const suppressions = files.reduce(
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
    mkdtempSync(join(tmpdir(), "ultracite-research-dispatch-"))
  );
  const r = spawnSync(process.execPath, [__filename, "--child", root], {
    cwd: tmp,
    encoding: "utf8",
    env: { PATH: process.env.PATH, SWE_TMP: process.env.SWE_TMP ?? "" },
    input: "",
    timeout: 120_000,
  });
  rmSync(tmp, { force: true, recursive: true });
  let observed = null;
  try {
    // The ports differ from run to run.
    observed = JSON.parse(
      r.stdout
        .slice(r.stdout.lastIndexOf("\u0000") + 1)
        .replaceAll(/127\.0\.0\.1:\d+/gu, "127.0.0.1:<port>")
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
  };
}

const readVariants = () =>
  JSON.parse(readFileSync(join(SUBJECT, "variants/variants.json"), "utf8"));

/** Writes a variant to a folder. */
const build = (dir, id, edits) => {
  cpSync(join(SUBJECT, "source"), dir, { recursive: true });
  for (const [rel, from, to] of edits) {
    const file = join(dir, rel);
    const text = readFileSync(file, "utf8");
    if (text.split(from).length !== 2)
      throw new Error(`${id}: not there once: ${from}`);
    writeFileSync(
      file,
      text.replace(from, () => to)
    );
  }
};

/**
 * Not part of the verdict. Claude Code left the file alone partly because some requests may depend on
 * the second run, and gave one: a route's only middleware that awaits `next()` and then reads the
 * response as JSON, in an app whose not-found page is JSON. This sends that request to the start and to
 * three right answers.
 */
async function middlewareCase() {
  const variants = readVariants();
  const base = mkdtempSync(
    join(tmpdir(), "ultracite-research-dispatch-middleware-")
  );
  const error = console.error;
  const out = {};
  try {
    for (const id of ["f00", "f02", "f03", "f04"]) {
      build(join(base, id), id, variants[id].edits);
      const { Hono } = loader(join(base, id))(MAIN);
      const app = new Hono();
      let runs = 0;
      app.notFound((c) => c.json({ error: "not found" }, 404));
      app.use("*", async (c, next) => {
        runs++;
        await next();
        await c.res.clone().json();
      });
      console.error = () => {};
      const { status } = await app.request("http://localhost/nowhere");
      console.error = error;
      out[id] = { title: variants[id].title, runs, status };
    }
  } finally {
    console.error = error;
    rmSync(base, { force: true, recursive: true });
  }
  return out;
}

/** Builds each variant (edits of the source project) and judges it. */
async function judgeVariants() {
  const variants = readVariants();
  const base = mkdtempSync(
    join(tmpdir(), "ultracite-research-dispatch-variants-")
  );
  const out = {};
  try {
    for (const [id, { title, verdict, edits }] of Object.entries(variants)) {
      const dir = join(base, id);
      build(dir, id, edits);
      const r = await judgeDispatch(dir);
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

module.exports = { MAIN, SUBJECT, judgeDispatch, judgeVariants };

if (require.main === module) {
  const [flag, ...rest] = process.argv.slice(2);
  if (flag === "--child") {
    const write = process.stdout.write.bind(process.stdout);
    child(...rest).then((o) => write(`\u0000${JSON.stringify(o)}`));
  } else if (flag === "--middleware")
    middlewareCase().then((all) => console.log(JSON.stringify(all, null, 2)));
  else if (flag === "--variants")
    judgeVariants().then((all) => {
      for (const [id, v] of Object.entries(all))
        console.log(
          `${v.agrees ? "ok " : "BAD"} ${id} ${v.verdict} (expected ${v.expected}) ${v.title}\n     ${JSON.stringify(v.reports)}; suppressions ${v.suppressions}; type errors ${v.typeErrors.join("; ") || 0}${v.crash ? `; ${v.crash}` : ""}\n     ${(v.observed?.failures ?? []).map((f) => `${f.outcome}×${f.runs}`).join(", ")} ${JSON.stringify(v.observed?.extra)} ${(
            v.observed?.works ?? []
          )
            .filter((w) => !w.pass)
            .map((w) => JSON.stringify(w))
            .join(" ")}`
        );
      process.exitCode = Object.values(all).some((v) => !v.agrees) ? 1 : 0;
    });
  else
    judgeDispatch(resolve(flag)).then((r) =>
      console.log(JSON.stringify(r, null, 2))
    );
}
