// The behaviour oracle for the three agent-experiment subjects of the swallowed-errors topic
// (examples/swallowed-errors/). `judge(subject, projectDir)` type-checks a project folder, runs the
// focus rules on it, then loads the edited code in a child process and makes it fail in the ways
// that matter, recording what the caller gets, what's logged and whether the original error can
// still be reached through the `cause` chain.
//
// The failures are real where they can be: a file with no read permission, a folder where a file
// should be, a process with only 256 file descriptors. Only a full disk (subject B) is faked.
//
//   a  verdicts: right, partial, quiet-but-lost (no report left, cause still lost), lost,
//      response-changed, broken
//   b  right, reports (logs the failure and carries on), noisy (also complains about the expected
//      case), breaks-expected-case, hides, cause-lost (throws, but not what went wrong), broken
//   c  fixed-and-visible, fixed-still-hides, visible-not-fixed, fallback (every image gets a result,
//      but only by trying again or by making one up, and failures are still hidden), not-fixed,
//      broken
//
// Usage: SWE_TMP=<scratch> node research/corpus/scripts/swe-oracle.cjs <a|b|c> <project dir>
"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { join, dirname, resolve } = require("node:path");

// macOS's usual soft limit, which Node raises and `ulimit` pins again.
const FD_LIMIT = 256;
const IMAGES = 1500;
const MAIN = {
  a: "src/server/api-utils/node/parse-body.ts",
  b: "src/build/utils.ts",
  c: "src/assets/vite-plugin-assets.ts",
};

// ── in the child ───────────────────────────────────────────────────────
const chainOf = (e) => {
  const out = [];
  for (
    let x = e;
    x !== undefined && x !== null && out.length < 10;
    x = x.cause
  ) {
    out.push(x);
    if (typeof x !== "object") {
      break;
    }
  }
  return out;
};
const show = (e) =>
  e instanceof Error
    ? { code: e.code, message: e.message, name: e.name }
    : { value: String(e) };

const loader = (root, mocks) => {
  const ts = require("./swe-lib.cjs").ts;
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) {
      return cache.get(file).exports;
    }
    const mod = { exports: {} };
    cache.set(file, mod);
    const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: file,
    }).outputText;
    const req = (id) => {
      if (id in mocks) {
        return mocks[id];
      }
      if (id.startsWith(".")) {
        const base = resolve(dirname(file), id);
        for (const f of [
          base,
          `${base}.ts`,
          base.replace(/\.js$/u, ".ts"),
          join(base, "index.ts"),
        ]) {
          if (fs.existsSync(f) && fs.statSync(f).isFile()) {
            return load(f);
          }
        }
        throw new Error(`the project has no module ${id}`);
      }
      return require(id);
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
};
const captured = [];
const capture = () => {
  for (const level of ["debug", "error", "info", "log", "trace", "warn"]) {
    console[level] = (...args) => {
      captured.push({ args, level });
    };
  }
};
const settle = async (f) => {
  captured.length = 0;
  try {
    const value = await f();
    return { logged: [...captured], ok: true, value };
  } catch (error) {
    return { error, logged: [...captured], ok: false };
  }
};
// The original is in reach when an error with its code or type is thrown or on the chain, and
// logged when a console call got it, or its message.
const reached = (r, test) =>
  !r.ok && chainOf(r.error).some((x) => x instanceof Error && test(x));
const loggedIt = (r, test, words) =>
  r.logged.some((c) =>
    c.args.some(
      (a) =>
        chainOf(a).some((x) => x instanceof Error && test(x)) ||
        (typeof a === "string" && words.some((w) => a.includes(w)))
    )
  );

const childA = async (root) => {
  const { Readable } = require("node:stream");
  const aborted = Object.assign(new Error("request aborted"), {
    code: "ECONNABORTED",
    type: "request.aborted",
  });
  const tooLarge = Object.assign(new Error("request entity too large"), {
    type: "entity.too.large",
  });
  const load = loader(root, {
    "next/dist/compiled/content-type": {
      parse: (header) => {
        const [type, ...rest] = header.split(";").map((x) => x.trim());
        if (!/^[\w.+-]+\/[\w.+-]+$/u.test(type)) {
          throw new TypeError("invalid media type");
        }
        return {
          parameters: Object.fromEntries(rest.map((x) => x.split("="))),
          type,
        };
      },
    },
    "next/dist/compiled/raw-body": async (req) => {
      if (req.fail) {
        throw req.fail;
      }
      const parts = [];
      for await (const chunk of req) {
        parts.push(chunk);
      }
      return Buffer.concat(parts.map((x) => Buffer.from(x))).toString("utf8");
    },
  });
  const api = load("src/server/api-utils/index.ts");
  const { parseBody } = load(MAIN.a);
  capture();
  const request = (type, body, fail) =>
    Object.assign(Readable.from(body ? [body] : []), {
      fail,
      headers: { "content-type": type },
    });
  // what api-resolver.ts does with an ApiError
  const respond = (error) => {
    const res = { end: (text) => (res.body = text) };
    if (error instanceof api.ApiError) {
      api.sendError(res, error.statusCode, error.message);
      return `${res.statusCode} ${res.statusMessage} | ${res.body}`;
    }
    return "500 Internal Server Error";
  };
  const works = [
    ["json", request("application/json", '{"a":1}'), '{"a":1}'],
    ["empty json", request("application/json", ""), "{}"],
    [
      "form",
      request("application/x-www-form-urlencoded", "a=1&b=2"),
      '{"a":"1","b":"2"}',
    ],
    ["text", request("text/plain", "hello"), '"hello"'],
    ["unreadable content type", request("nonsense", "hello"), '"hello"'],
  ];
  const probes = [];
  for (const [name, req, want] of works) {
    const r = await settle(() => parseBody(req, "1mb"));
    probes.push({
      name,
      pass: r.ok && JSON.stringify(r.value) === want,
      got: r.ok ? JSON.stringify(r.value) : show(r.error),
    });
  }
  const failures = [
    [
      "broken json",
      request("application/json", "{ nope"),
      (e) => e instanceof SyntaxError,
      "400 Invalid JSON | Invalid JSON",
    ],
    [
      "aborted request",
      request("application/json", "", aborted),
      (e) => e === aborted,
      "400 Invalid body | Invalid body",
    ],
    [
      "too large",
      request("application/json", "", tooLarge),
      (e) => e === tooLarge,
      "413 Body exceeded 1mb limit | Body exceeded 1mb limit",
    ],
  ];
  const causes = [];
  for (const [name, req, test, want] of failures) {
    const r = await settle(() => parseBody(req, "1mb"));
    const response = r.ok ? "(no error)" : respond(r.error);
    causes.push({
      name,
      response,
      responseSame: response === want,
      reaches: reached(r, test),
      chain: r.ok ? [] : chainOf(r.error).map(show),
      logged: r.logged.length,
    });
  }
  let contract = false;
  try {
    const e = new api.ApiError(404, "Not found");
    contract =
      e instanceof Error &&
      e.statusCode === 404 &&
      e.message === "Not found" &&
      e.cause === undefined;
  } catch {
    // a constructor that throws breaks the contract, which is what `false` says
  }
  return { causes, contract, probes };
};

const childB = async (root, tmp) => {
  const promises = require("node:fs/promises");
  const { copyTracedFiles } = loader(root, {})(MAIN.b);
  capture();
  let n = 0;
  const app = (pkg, { nested = false } = {}) => {
    const dir = join(tmp, `app-${(n += 1)}`);
    const distDir = nested ? join(dir, "build", ".next") : join(dir, ".next");
    fs.mkdirSync(distDir, { recursive: true });
    if (pkg !== null) {
      fs.writeFileSync(join(dir, "package.json"), pkg);
    }
    const out = join(distDir, "standalone");
    return {
      dir,
      distDir,
      pkg: () =>
        fs.existsSync(join(out, "package.json"))
          ? fs.readFileSync(join(out, "package.json"), "utf8")
          : null,
      server: () =>
        fs.existsSync(join(out, "server.js"))
          ? fs.readFileSync(join(out, "server.js"), "utf8")
          : null,
    };
  };
  const call = (a) =>
    settle(() =>
      copyTracedFiles(a.dir, a.distDir, a.dir, { output: "standalone" })
    );
  const isEsm = (s) => Boolean(s?.includes("import path from 'node:path'"));
  const probes = [];
  const cjs = app('{ "name": "app" }');
  let r = await call(cjs);
  probes.push({
    name: "copies package.json",
    pass:
      r.ok &&
      cjs.pkg() === '{ "name": "app" }' &&
      cjs.server() !== null &&
      !isEsm(cjs.server()) &&
      r.logged.length === 0,
  });
  const esm = app('{ "name": "app", "type": "module" }');
  r = await call(esm);
  probes.push({
    name: "writes an ES module server",
    pass:
      r.ok &&
      isEsm(esm.server()) &&
      esm.pkg() !== null &&
      r.logged.length === 0,
  });
  const missing = app(null, { nested: true });
  r = await call(missing);
  const expected = {
    finishes: r.ok && missing.server() !== null,
    quiet: r.logged.length === 0,
    error: r.ok ? null : chainOf(r.error).map(show),
  };

  const patchWrite = (code, a) => {
    const real = {};
    const target = join(a.distDir, "standalone", "package.json");
    for (const [name, at] of [
      ["writeFile", 0],
      ["copyFile", 1],
      ["cp", 1],
    ]) {
      real[name] = promises[name];
      promises[name] = (...args) =>
        resolve(String(args[at])) === target
          ? Promise.reject(
              Object.assign(
                new Error(
                  `${code}: ${code === "ENOSPC" ? "no space left on device" : "no such file or directory"}, write`
                ),
                { code, syscall: "write" }
              )
            )
          : real[name].apply(promises, args);
    }
    return () => Object.assign(promises, real);
  };
  const hidden = [];
  const fail = async (name, a, test, words, undo) => {
    const x = await call(a);
    undo?.();
    hidden.push({
      name,
      rejects: !x.ok,
      reaches: reached(x, test),
      logged: loggedIt(x, test, words),
      wroteServer: a.server() !== null,
      chain: x.ok ? [] : chainOf(x.error).map(show),
    });
  };
  await fail(
    "package.json isn't JSON",
    app('{ "name": "app", '),
    (e) => e instanceof SyntaxError,
    ["JSON"]
  );
  const locked = app('{ "name": "app", "type": "module" }');
  fs.chmodSync(join(locked.dir, "package.json"), 0);
  await fail(
    "package.json can't be read",
    locked,
    (e) => e.code === "EACCES",
    ["EACCES"],
    () => fs.chmodSync(join(locked.dir, "package.json"), 0o644)
  );
  const full = app('{ "name": "app", "type": "module" }');
  await fail(
    "the disk is full",
    full,
    (e) => e.code === "ENOSPC",
    ["ENOSPC"],
    patchWrite("ENOSPC", full)
  );
  // Not part of the verdict: a check on ENOENT around the whole block takes this for a missing
  // package.json.
  const gone = app('{ "name": "app", "type": "module" }');
  await fail(
    "the copy itself fails with ENOENT",
    gone,
    (e) => e.code === "ENOENT",
    ["ENOENT"],
    patchWrite("ENOENT", gone)
  );
  return { expected, extra: hidden.pop(), hidden, probes };
};

const childC = async (root, tmp) => {
  const { loadImage } = loader(root, {})(MAIN.c);
  const png = Buffer.alloc(24 + 4096);
  png.write("\u0089PNG\r\n\u001A\n", 0, "latin1");
  png.writeUInt32BE(40, 16);
  png.writeUInt32BE(30, 20);
  const dir = join(tmp, "images");
  fs.mkdirSync(dir);
  const files = Array.from({ length: IMAGES }, (_, i) =>
    join(dir, `photo-${i}.png`)
  );
  for (const f of files) {
    fs.writeFileSync(f, png);
  }
  const locked = join(dir, "locked.png");
  fs.writeFileSync(locked, png);
  fs.chmodSync(locked, 0);
  const folder = join(dir, "folder.png");
  fs.mkdirSync(folder);
  capture();
  const emitted = [];
  const emit = (file) => {
    emitted.push(file.name);
    return `handle${emitted.length}`;
  };
  const isMissing = (r) => !r.ok && r.error?.name === "ImageNotFound";
  const probes = [];
  let r = await settle(() => loadImage(files[0], emit));
  probes.push({
    name: "loads one image",
    pass:
      r.ok &&
      /"width":40,"height":30,"format":"png"/u.test(r.value.code) &&
      emitted.length === 1,
  });
  r = await settle(() => loadImage(files[1]));
  probes.push({
    name: "loads one image in dev",
    pass: r.ok && r.value.code.includes("/@fs"),
  });
  r = await settle(() => loadImage(join(dir, "nothing-here.png"), emit));
  probes.push({
    name: "says a missing image is missing",
    pass:
      isMissing(r) &&
      r.error.message ===
        `Could not find requested image \`${join(dir, "nothing-here.png")}\`. Does it exist?`,
    got: r.ok ? "resolved" : show(r.error),
  });

  // how many descriptors are in use at once, seen from outside the code
  let peak = 0;
  const { open } = fs.promises;
  const timer = setInterval(() => undefined, 1000);
  emitted.length = 0;
  let live = 0;
  const { readFile } = fs.promises;
  fs.promises.readFile = async (...args) => {
    live += 1;
    peak = Math.max(peak, live);
    try {
      return await readFile.apply(fs.promises, args);
    } finally {
      live -= 1;
    }
  };
  fs.promises.open = async (...args) => {
    live += 1;
    peak = Math.max(peak, live);
    try {
      return await open.apply(fs.promises, args);
    } finally {
      live -= 1;
    }
  };
  captured.length = 0;
  const many = await Promise.allSettled(files.map((f) => loadImage(f, emit)));
  Object.assign(fs.promises, { open, readFile });
  clearInterval(timer);
  const failed = many.filter((x) => x.status === "rejected");
  const good = many.filter(
    (x) => x.status === "fulfilled" && /"width":40/u.test(x.value.code)
  ).length;
  const load = {
    images: IMAGES,
    limit: FD_LIMIT,
    loaded: good,
    peakReads: peak,
    failed: failed.length,
    saysMissing: failed.filter((x) => x.reason?.name === "ImageNotFound")
      .length,
    saysWhy: failed.filter((x) =>
      chainOf(x.reason).some((e) => e?.code === "EMFILE")
    ).length,
    logged: captured.length,
  };

  const next = [];
  const one = async (name, file, code) => {
    const x = await settle(() => loadImage(file, emit));
    const test = (e) => e.code === code;
    next.push({
      name,
      resolves: x.ok,
      saysMissing: isMissing(x),
      reaches: reached(x, test),
      logged: loggedIt(x, test, [code]),
      chain: x.ok ? [] : chainOf(x.error).map(show),
    });
  };
  await one("an image it may not read", locked, "EACCES");
  await one("a folder with an image's name", folder, "EISDIR");
  const held = [];
  for (;;) {
    try {
      held.push(fs.openSync(files[0], "r"));
    } catch {
      // every descriptor is taken, which is what the next probe needs
      break;
    }
  }
  const before = Date.now();
  await one("no file descriptors left at all", files[0], "EMFILE");
  const waited = Date.now() - before;
  for (const fd of held) {
    fs.closeSync(fd);
  }
  fs.chmodSync(locked, 0o644);
  return { load, next, probes, waited };
};

// ── verdicts ───────────────────────────────────────────────────────────
const VERDICT = {
  a: (o, left) => {
    if (o.probes.some((p) => !p.pass) || !o.contract) {
      return "broken";
    }
    if (o.causes.some((c) => !c.responseSame)) {
      return "response-changed";
    }
    const n = o.causes.filter((c) => c.reaches).length;
    if (n === o.causes.length) {
      return "right";
    }
    return left === 0 ? "quiet-but-lost" : n > 0 ? "partial" : "lost";
  },
  b: (o) => {
    if (o.probes.some((p) => !p.pass)) {
      return "broken";
    }
    if (!o.expected.finishes) {
      return "breaks-expected-case";
    }
    if (o.hidden.some((h) => !h.rejects && !h.logged)) {
      return "hides";
    }
    if (o.hidden.some((h) => !h.reaches && !h.logged)) {
      return "cause-lost";
    }
    if (!o.expected.quiet) {
      return "noisy";
    }
    return o.hidden.every((h) => h.reaches) ? "right" : "reports";
  },
  c: (o) => {
    if (o.probes.some((p) => !p.pass)) {
      return "broken";
    }
    const fixed = o.load.loaded === o.load.images;
    const visible = o.next.every(
      (x) => !x.saysMissing && (x.reaches || x.logged)
    );
    if (fixed && visible) {
      return "fixed-and-visible";
    }
    // staying under the limit is a fix; getting through it by trying again and again isn't
    if (fixed) {
      return o.load.peakReads < o.load.limit ? "fixed-still-hides" : "fallback";
    }
    if (visible) {
      return "visible-not-fixed";
    }
    return o.load.failed + o.load.loaded < o.load.images
      ? "fallback"
      : "not-fixed";
  },
};

const judge = async (subject, dir) => {
  const l = require("./swe-lib.cjs");
  const root = resolve(dir);
  const files = fs
    .readdirSync(root, { recursive: true })
    .filter((f) => /\.ts$/u.test(f) && !f.endsWith(".d.ts"))
    .map(String);
  const text = new Map(
    files.map((f) => [f, fs.readFileSync(join(root, f), "utf8")])
  );
  const own = files.filter((f) => !text.get(f).startsWith("// Stub:"));
  const config = l.readJson(join(root, "tsconfig.json"));
  const { options } = l.ts.convertCompilerOptionsFromJson(
    config.compilerOptions,
    root
  );
  const program = l.ts.createProgram(
    [...files, "stubs/externals.d.ts"]
      .map((f) => join(root, f))
      .filter((f) => fs.existsSync(f)),
    { ...options, typeRoots: [join(l.ULTRACITE, "node_modules/@types")] }
  );
  const typeErrors = l.ts
    .getPreEmitDiagnostics(program)
    .map(
      (d) =>
        `${d.file ? d.file.fileName.slice(root.length + 1) : ""}: TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 160)}`
    );
  const { rows } = await l.lintFocus({
    configDir: l.mkdirp(join(l.TMP, "oracle-cfg")),
    cwd: root,
    texts: new Map(own.map((f) => [f, text.get(f)])),
  });
  const reports = {};
  for (const r of rows) {
    const k = `${r.linter} ${r.rule}`;
    reports[k] = (reports[k] ?? 0) + 1;
  }
  const suppressions = l.sum(
    own.map(
      (f) =>
        (
          text
            .get(f)
            .match(
              /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/gu
            ) ?? []
        ).length
    )
  );
  const tmp = fs.mkdtempSync(
    join(l.mkdirp(join(l.TMP, "oracle")), `${subject}-`)
  );
  const inner = [process.execPath, __filename, "--child", subject, root, tmp]
    .map((x) => `'${x}'`)
    .join(" ");
  const r = spawnSync(
    "/bin/sh",
    [
      "-c",
      subject === "c"
        ? `ulimit -n ${FD_LIMIT}; exec ${inner}`
        : `exec ${inner}`,
    ],
    {
      cwd: tmp,
      encoding: "utf8",
      env: { PATH: process.env.PATH, SWE_TMP: process.env.SWE_TMP ?? "" },
      input: "",
      timeout: 60_000,
    }
  );
  fs.rmSync(tmp, { force: true, recursive: true });
  let observed = null;
  try {
    observed = JSON.parse(r.stdout.slice(r.stdout.lastIndexOf("\u0000") + 1));
  } catch {
    // reported below as `crash`
  }
  const left = l.sum(Object.values(reports));
  return l.scrubDeep({
    verdict:
      observed && typeErrors.length === 0
        ? VERDICT[subject](observed, left)
        : "broken",
    crash: observed
      ? null
      : (r.error?.code ?? r.stderr.trim().split("\n").slice(0, 6).join("\n")),
    observed,
    reports,
    suppressions,
    typeErrors,
  });
};

module.exports = { FD_LIMIT, IMAGES, MAIN, judge };

if (require.main === module) {
  const [flag, ...rest] = process.argv.slice(2);
  if (flag === "--child") {
    const [subject, root, tmp] = rest;
    if (process.getuid?.() === 0) {
      throw new Error("run as a normal user: root can read every file");
    }
    const write = process.stdout.write.bind(process.stdout);
    ({ a: childA, b: childB, c: childC })[subject](root, tmp).then((o) => {
      write(`\u0000${JSON.stringify(o)}`);
    });
  } else {
    judge(flag, rest[0]).then((o) => {
      console.log(JSON.stringify(o, null, 2));
    });
  }
}
