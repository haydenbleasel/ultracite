// Does converting object aliases to interfaces change type-check time? (item 5 of the
// type-definitions topic)
//
//   repos      Zod and Hono, before and after Oxlint's consistent-type-definitions fix (the fixed
//              files tvi-fixes.cjs wrote to out/type-vs-interface/fixed/oxlint-ctd/), on copies of
//              each checkout under TMP with nothing installed (packages from npm don't resolve, as
//              in every other measurement here). Each is checked with its own tsconfig by tsc 6.0.3
//              (`--extendedDiagnostics`) and by `bun check --timing --threads=1 --no-script`
//              (TypeScript 7), interleaved ABAB and BABA in alternate rounds, ROUNDS runs each,
//              under `/usr/bin/time -l` for peak memory
//   generated  tvi-perf-gen.cjs's projects (object aliases against interfaces, `&` against
//              `extends`) at each size in SIZES, the same way
//
// Run it with nothing else of yours running; it records the machine and the load average before
// and after. Medians with the min and max.
//
// Usage: TVI_TMP=<scratch> node research/corpus/scripts/tvi-perf.cjs [--rounds 10] [--only repos|generated]
//        node research/corpus/scripts/tvi-perf.cjs --refresh-declarations   (after tvi-fixes.cjs changes)
// Writes results/type-vs-interface/perf.json.
"use strict";

const { spawnSync } = require("node:child_process");
const {
  cpSync,
  existsSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const os = require("node:os");
const { dirname, join, relative } = require("node:path");

const lib = require("./tvi-lib.cjs");
const gen = require("./tvi-perf-gen.cjs");

const ROUNDS = Number(lib.arg("rounds", "10"));
const ONLY = lib.arg("only", null);
const SIZES = [1000, 5000, 20000];
const REPOS = ["zod", "hono"];
const WORK = join(lib.TMP, "perf");

const machine = () => ({
  arch: os.arch(),
  cpus: os.cpus().length,
  loadavg: os.loadavg().map((x) => Math.round(x * 100) / 100),
  memoryGB: Math.round(os.totalmem() / 2 ** 30),
  model: os.cpus()[0]?.model ?? null,
  platform: `${os.platform()} ${os.release()}`,
});

// ── the two tools ──────────────────────────────────────────────────────
const timed = (cmd, args, cwd) => {
  const t0 = process.hrtime.bigint();
  const r = spawnSync("/usr/bin/time", ["-l", cmd, ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  const wallMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const rss = /(\d+)\s+maximum resident set size/u.exec(r.stderr);
  return {
    out: `${r.stdout}\n${r.stderr}`,
    peakRssMB: rss ? Math.round(Number(rss[1]) / 2 ** 20) : null,
    status: r.status,
    wallMs,
  };
};
const EXT = {
  assignabilityCache: /Assignability cache size:\s+(\d+)/u,
  bindTime: /Bind time:\s+([\d.]+)s/u,
  checkTime: /Check time:\s+([\d.]+)s/u,
  files: /Files:\s+(\d+)/u,
  identityCache: /Identity cache size:\s+(\d+)/u,
  instantiations: /Instantiations:\s+(\d+)/u,
  memoryKB: /Memory used:\s+(\d+)K/u,
  parseTime: /Parse time:\s+([\d.]+)s/u,
  programTime: /Program time:\s+([\d.]+)s/u,
  strictSubtypeCache: /Strict subtype cache size:\s+(\d+)/u,
  subtypeCache: /Subtype cache size:\s+(\d+)/u,
  symbols: /Symbols:\s+(\d+)/u,
  totalTime: /Total time:\s+([\d.]+)s/u,
  types: /Types:\s+(\d+)/u,
};
const runTsc = (cwd, project) => {
  const r = timed(
    process.execPath,
    [
      lib.tscBin,
      "-p",
      project,
      "--noEmit",
      "--extendedDiagnostics",
      "--pretty",
      "false",
      "--incremental",
      "false",
      "--composite",
      "false",
    ],
    cwd
  );
  const m = Object.fromEntries(
    Object.entries(EXT).map(([k, re]) => [
      k,
      re.exec(r.out) ? Number(re.exec(r.out)[1]) : null,
    ])
  );
  return {
    ...m,
    errors: (r.out.match(/error TS\d+/gu) ?? []).length,
    peakRssMB: r.peakRssMB,
    wallMs: Math.round(r.wallMs),
  };
};
const runBun = (cwd, project) => {
  const r = timed(
    "bun",
    [
      "check",
      "--no-script",
      "--timing",
      "--threads=1",
      "--no-pretty",
      "-p",
      project,
      "--noEmit",
      "--incremental=false",
      "--composite=false",
    ],
    cwd
  );
  const loaded =
    /(\d+) files loaded in ([\d.]+)ms, (\d+) checked in ([\d.]+)ms/u.exec(
      r.out
    );
  const total = /\[([\d.]+)(ms|s)\]/u.exec(r.out);
  return {
    checkMs: loaded ? Number(loaded[4]) : null,
    checkedFiles: loaded ? Number(loaded[3]) : null,
    errors: (r.out.match(/error TS\d+/gu) ?? []).length,
    loadMs: loaded ? Number(loaded[2]) : null,
    loadedFiles: loaded ? Number(loaded[1]) : null,
    peakRssMB: r.peakRssMB,
    totalMs: total ? Number(total[1]) * (total[2] === "s" ? 1000 : 1) : null,
    wallMs: Math.round(r.wallMs),
  };
};

const stats = (rows) => {
  const out = {};
  for (const k of Object.keys(rows[0] ?? {})) {
    const xs = rows.map((r) => r[k]).filter((x) => typeof x === "number");
    if (xs.length === 0) {
      continue;
    }
    out[k] = {
      max: Math.max(...xs),
      median: lib.median(xs),
      min: Math.min(...xs),
    };
  }
  return out;
};
// ROUNDS rounds of A and B, alternating which goes first
const interleave = (a, b) => {
  const runs = { a: [], b: [] };
  for (let i = 0; i < ROUNDS; i += 1) {
    if (i % 2 === 0) {
      runs.a.push(a());
      runs.b.push(b());
    } else {
      runs.b.push(b());
      runs.a.push(a());
    }
  }
  return runs;
};

// ── repos ──────────────────────────────────────────────────────────────
const copyRepo = (name, dest, overlayDir) => {
  rmSync(dest, { force: true, recursive: true });
  const root = lib.rootOf(name);
  cpSync(root, dest, {
    filter: (src) =>
      !/(?:^|\/)(?:\.git|node_modules)(?:\/|$)/u.test(relative(root, src)),
    recursive: true,
  });
  let n = 0;
  if (overlayDir) {
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) {
          walk(p);
        } else {
          cpSync(p, join(dest, relative(overlayDir, p)));
          n += 1;
        }
      }
    };
    walk(overlayDir);
  }
  return n;
};
// the declarations the fix changed, against the object types the repo's files declare (read from
// fixes.json and inventory.json; --refresh-declarations rewrites only this part of perf.json)
const declarationsOf = (name) => {
  const fixes = lib.readJson(join(lib.RESULTS_DIR, "fixes.json")).repos[name]
    .paths["oxlint-ctd"];
  const inv = lib.readJson(join(lib.RESULTS_DIR, "inventory.json")).repos[name];
  const groups = Object.values(inv.byGroup ?? {});
  const objectAliases = groups.reduce(
    (s, g) => s + (g.aliasClasses?.object ?? 0),
    0
  );
  const interfaces = groups.reduce((s, g) => s + (g.interfaces ?? 0), 0);
  return {
    convertedAliases: fixes.convertedAliases,
    interfacesInRepo: interfaces,
    objectAliasesInRepo: objectAliases,
  };
};

const repoBench = (name) => {
  const fixed = join(lib.OUT_DIR, "fixed", "oxlint-ctd", name);
  if (!existsSync(fixed)) {
    throw new Error(`no fixed copy for ${name}: run tvi-fixes.cjs first`);
  }
  const before = join(WORK, "repos", name, "before");
  const after = join(WORK, "repos", name, "after");
  copyRepo(name, before, null);
  const changedFiles = copyRepo(name, after, fixed);
  // tsc and bun check skip the whole semantic check when a global diagnostic is left, and a
  // `types` entry naming an uninstalled package (Hono's "node") is one. Nothing is installed in
  // these copies, so such a config gets a sibling that extends it with `types: []` (the compiler
  // API overlay in tvi-lib.cjs checks the same files either way).
  const declared = lib.ts.readConfigFile(
    join(before, lib.TSCONFIG[name]),
    lib.ts.sys.readFile
  ).config?.compilerOptions?.types;
  let project = lib.TSCONFIG[name];
  if (Array.isArray(declared) && declared.length > 0) {
    const wrapper = join(dirname(project), "tsconfig.tvi-perf.json");
    for (const dir of [before, after]) {
      writeFileSync(
        join(dir, wrapper),
        `${JSON.stringify({ compilerOptions: { types: [] }, extends: `./${relative(dirname(project), project)}` }, null, 2)}\n`
      );
    }
    project = wrapper;
  }
  const tsc = interleave(
    () => runTsc(before, project),
    () => runTsc(after, project)
  );
  const bun = interleave(
    () => runBun(before, project),
    () => runBun(after, project)
  );
  rmSync(join(WORK, "repos", name), { force: true, recursive: true });
  return {
    bun: { after: stats(bun.b), before: stats(bun.a), runs: bun },
    changedFiles,
    declarations: declarationsOf(name),
    tsc: { after: stats(tsc.b), before: stats(tsc.a), runs: tsc },
    tsconfig: lib.TSCONFIG[name],
    typesDropped:
      Array.isArray(declared) && declared.length > 0 ? declared : null,
  };
};

// ── generated ──────────────────────────────────────────────────────────
const genBench = () => {
  const out = {};
  for (const n of SIZES) {
    for (const [a, b] of [
      ["objects-alias", "objects-interface"],
      ["compose-intersection", "compose-extends"],
    ]) {
      const da = gen.generate(join(WORK, "gen", `${a}-${n}`), a, n);
      const db = gen.generate(join(WORK, "gen", `${b}-${n}`), b, n);
      const tsc = interleave(
        () => runTsc(da, "."),
        () => runTsc(db, ".")
      );
      const bun = interleave(
        () => runBun(da, "."),
        () => runBun(db, ".")
      );
      out[`${a} vs ${b} @ ${n}`] = {
        a,
        b,
        bun: { [a]: stats(bun.a), [b]: stats(bun.b), runs: bun },
        n,
        tsc: { [a]: stats(tsc.a), [b]: stats(tsc.b), runs: tsc },
      };
      console.log(
        `${n} ${a}/${b}: tsc check ${out[`${a} vs ${b} @ ${n}`].tsc[a].checkTime?.median}/${out[`${a} vs ${b} @ ${n}`].tsc[b].checkTime?.median} s, bun check ${out[`${a} vs ${b} @ ${n}`].bun[a].checkMs?.median}/${out[`${a} vs ${b} @ ${n}`].bun[b].checkMs?.median} ms`
      );
      rmSync(da, { force: true, recursive: true });
      rmSync(db, { force: true, recursive: true });
    }
  }
  return out;
};

const main = () => {
  if (lib.flag("refresh-declarations")) {
    const path = join(lib.RESULTS_DIR, "perf.json");
    const prev = lib.readJson(path);
    for (const name of Object.keys(prev.repos ?? {})) {
      prev.repos[name].declarations = declarationsOf(name);
    }
    lib.writeJson(path, prev);
    console.log("refreshed the declaration counts in perf.json");
    return;
  }
  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    machineBefore: machine(),
    rounds: ROUNDS,
    sizes: SIZES,
    tools: lib.toolVersions(),
  };
  const path = join(lib.RESULTS_DIR, "perf.json");
  const prev = existsSync(path) ? lib.readJson(path) : {};
  // Each part keeps the date and machine load of the run that measured it, so a rerun of one part
  // (--only) leaves the other's record as it was.
  const prevRun = (part) =>
    prev.runs?.[part] ?? {
      generatedAt: prev.generatedAt,
      machineAfter: prev.machineAfter,
      machineBefore: prev.machineBefore,
    };
  out.runs = {};
  if (ONLY !== "generated") {
    out.repos = {};
    for (const name of REPOS) {
      out.repos[name] = repoBench(name);
      const r = out.repos[name];
      console.log(
        `${name}: tsc check ${r.tsc.before.checkTime?.median}/${r.tsc.after.checkTime?.median} s, types ${r.tsc.before.types?.median}/${r.tsc.after.types?.median}; bun check ${r.bun.before.checkMs?.median}/${r.bun.after.checkMs?.median} ms`
      );
    }
    out.runs.repos = {
      generatedAt: out.generatedAt,
      machineAfter: machine(),
      machineBefore: out.machineBefore,
    };
  } else {
    out.repos = prev.repos;
    out.runs.repos = prevRun("repos");
  }
  if (ONLY !== "repos") {
    const machineBefore = machine();
    out.generated = genBench();
    out.runs.generated = {
      generatedAt: out.generatedAt,
      machineAfter: machine(),
      machineBefore,
    };
  } else {
    out.generated = prev.generated;
    out.runs.generated = prevRun("generated");
  }
  out.machineAfter = machine();
  lib.writeJson(path, lib.scrubDeep(out));
};

main();
