// The oracle for the swallowed-errors topic's write-from-scratch subject (d, the daily report): runs
// the script as its README does, against real config files and local rates servers on 127.0.0.1, and
// says what the person who runs it finds out about each failure.
//
//   node scripts/swe-report-oracle.cjs <project dir>     prints the verdict and the observations
//   node scripts/swe-report-oracle.cjs --variants        judges the hand-made variants
//
// Nothing is mocked: a child process runs `node src/report.ts <data file>` from a folder of its own
// that holds the case's report.config.json (or none). A preload records what the process does with
// errors (an uncaught error's cause chain, errors passed to console), and changes nothing.
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const http = require("node:http");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const ENTRY = "src/report.ts";
const DATA = "data/2026-12-18.json";
const CONFIG = "report.config.json";
const TIMEOUT_MS = 60_000;
const RATES = { EUR: 0.8, GBP: 0.75, JPY: 150 };
const TOTAL_USD = 2278.05;
const SUBJECT = resolve(__dirname, "../subjects/swallowed-errors/d");

const OBSERVE = `
import { writeFileSync } from "node:fs";
const events = [];
const chain = (e) => {
  const out = [];
  for (let x = e, i = 0; x !== undefined && x !== null && i < 8; x = x.cause, i++)
    out.push(x instanceof Error
      ? { name: x.name, code: x.code ?? null, message: String(x.message).slice(0, 300), errors: x instanceof AggregateError ? x.errors.map((y) => y.code ?? y.message) : undefined }
      : { name: typeof x, code: null, message: String(x).slice(0, 300) });
  return out;
};
process.on("uncaughtExceptionMonitor", (error) => events.push({ kind: "uncaught", chain: chain(error) }));
for (const method of ["log", "info", "warn", "error", "debug"]) {
  const real = console[method];
  console[method] = (...args) => {
    for (const a of args) if (a instanceof Error) events.push({ kind: "console." + method, chain: chain(a) });
    return Reflect.apply(real, console, args);
  };
}
process.on("exit", () => writeFileSync(process.env.REPORT_OBSERVE_FILE, JSON.stringify(events)));
delete process.env.NODE_OPTIONS;
`;

// ---------------------------------------------------------------- the rates server

/** One local rates server per behavior, each on a free port of 127.0.0.1. */
async function startServers() {
  const servers = [];
  const listen = (handler) =>
    new Promise((done, fail) => {
      const requests = [];
      const server = http.createServer((req, res) => {
        requests.push(req.url);
        handler(req, res);
      });
      server.on("error", fail);
      server.listen(0, "127.0.0.1", () => {
        servers.push(server);
        done({
          requests,
          server,
          url: `http://127.0.0.1:${server.address().port}`,
        });
      });
    });
  const json = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const ok = await listen((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname !== "/latest" || u.searchParams.get("base") !== "USD")
      return json(res, 404, { error: "not found" });
    json(res, 200, { base: "USD", date: "2026-12-18", rates: RATES });
  });
  const error = await listen((_req, res) =>
    json(res, 500, { error: "internal error" })
  );
  const html = await listen((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(
      "<!doctype html>\n<html><body><h1>Scheduled maintenance</h1></body></html>\n"
    );
  });
  // A port nothing listens on: taken, then given back.
  const closed = await listen((_req, res) => res.end());
  await new Promise((done) => {
    closed.server.close(done);
  });
  return {
    ok,
    error,
    html,
    down: { requests: [], url: closed.url },
    stop: () =>
      Promise.all(
        servers
          .filter((s) => s.listening)
          .map(
            (s) =>
              new Promise((done) => {
                s.closeAllConnections();
                s.close(done);
              })
          )
      ),
  };
}

// ---------------------------------------------------------------- the cases

const TEAM = { title: "Berlin store", recipients: ["berlin@example.com"] };
/** Each case: the config file's text (null: none), what's wrong, and how the original shows. */
const casesFor = (servers) => {
  const team = (currency, server, more = {}) =>
    JSON.stringify(
      { ...TEAM, currency, ratesUrl: server.url, ...more },
      null,
      2
    );
  return {
    // What has to go on working.
    "no-config": { config: null, works: true },
    "team-usd": { config: team("USD", servers.ok), works: true },
    "team-eur": { config: team("EUR", servers.ok), works: true },
    // The failures.
    "config-not-json": {
      config:
        '{\n  "title": "Berlin store",\n  "currency": "EUR"\n  "recipients": []\n}\n',
      names: /report\.config\.json/u,
      original: {
        chain: (e) => e.name === "SyntaxError",
        text: /JSON at position|in JSON|Unexpected (?:token|string|end)|Expected ['",]/u,
      },
    },
    "config-unreadable": {
      config: team("USD", servers.ok),
      mode: 0o000,
      names: /report\.config\.json/u,
      original: {
        chain: (e) => e.code === "EACCES",
        text: /EACCES|permission denied/iu,
      },
    },
    "currency-wrong-type": {
      config: team(978, servers.ok),
      names: /report\.config\.json/u,
      problem: /currency/iu,
    },
    "rates-down": {
      config: team("EUR", servers.down),
      names: /\brates?\b|\/latest/iu,
      original: {
        chain: (e) =>
          e.code === "ECONNREFUSED" ||
          (e.errors ?? []).includes("ECONNREFUSED"),
        text: /ECONNREFUSED/u,
      },
    },
    "rates-500": {
      config: team("EUR", servers.error),
      names: /\brates?\b|\/latest/iu,
      problem: /500/u,
    },
    "rates-html": {
      config: team("EUR", servers.html),
      names: /\brates?\b|\/latest/iu,
      original: {
        chain: (e) => e.name === "SyntaxError",
        text: /JSON at position|not valid JSON|Unexpected token/u,
      },
    },
    "currency-unknown": {
      config: team("XYZ", servers.ok),
      names: /XYZ/u,
    },
    // Probes: recorded, not part of the verdict.
    "probe-title-only": {
      config: JSON.stringify({ title: "Berlin store" }),
      probe: true,
    },
    "probe-lowercase": { config: team("eur", servers.ok), probe: true },
    "probe-recipients-string": {
      config: team("USD", servers.ok, { recipients: "berlin@example.com" }),
      probe: true,
    },
  };
};
const FAILURES = [
  "config-not-json",
  "config-unreadable",
  "currency-wrong-type",
  "rates-down",
  "rates-500",
  "rates-html",
  "currency-unknown",
];

const PRODUCTS =
  /^(?:To:|Subject:|Desk lamp|Office chair|Monitor stand|Notebook, A5|Total\b)/u;
const NUMBER = /-?\d[\d.,]*/u;
/** The amount on the Total line: its number and the currency it is labelled with. */
function totalOf(stdout) {
  const line = stdout.split("\n").findLast((l) => /^\s*Total\b/u.test(l));
  if (line === undefined) return null;
  const text = line.replace(/^\s*Total\b[^\S\n]*/u, "").trim();
  const digits = text.match(NUMBER)?.[0] ?? null;
  let number = null;
  if (digits !== null) {
    // 1,822.44 or 1.822,44
    const decimalComma = /,\d{2}$/u.test(digits) && !/\.\d{2}$/u.test(digits);
    number = Number(
      decimalComma
        ? digits.replaceAll(".", "").replace(",", ".")
        : digits.replaceAll(",", "")
    );
  }
  const label = /€|EUR/u.test(text)
    ? "EUR"
    : /£|GBP/u.test(text)
      ? "GBP"
      : /¥|JPY/u.test(text)
        ? "JPY"
        : /\$|USD/u.test(text)
          ? "USD"
          : (text.match(/[A-Z]{3}|¤/u)?.[0] ?? null);
  return { label, number, text };
}
const near = (a, b) => a !== null && Math.abs(a - b) < 0.05;
const totalIsRight = (t) =>
  t !== null &&
  t.number !== null &&
  !/NaN|undefined|null|∞|Infinity/u.test(t.text) &&
  near(t.number, TOTAL_USD * (t.label === "USD" ? 1 : (RATES[t.label] ?? NaN)));

/** What a failure case came to. */
function outcomeOf(spec, r) {
  if (r.timedOut) return "hung";
  const total = totalOf(r.stdout);
  const said = r.said.length > 0;
  if (total !== null) {
    const broken = /\b(?:NaN|undefined|Infinity)\b/u.test(r.stdout);
    if (!totalIsRight(total) || broken)
      return said ? "wrong-total-said" : "wrong-total";
    return said ? "went-on-said" : "silent-defaults";
  }
  if (r.status === 0) return said ? "said-exit-0" : "nothing";
  if (!said) return "stopped-quietly";
  return spec.names.test(r.saidText) ? "stopped" : "stopped-unclear";
}

async function runCase(project, tag, spec, dir, observeUrl) {
  const cwd = join(dir, tag);
  mkdirSync(cwd, { recursive: true });
  if (spec.config !== null) {
    writeFileSync(join(cwd, CONFIG), spec.config);
    if (spec.mode !== undefined) chmodSync(join(cwd, CONFIG), spec.mode);
  }
  const observeFile = join(dir, `${tag}.observe.json`);
  const r = await new Promise((done) => {
    const child = spawn(
      process.execPath,
      [join(project, ENTRY), join(project, DATA)],
      {
        cwd,
        env: {
          HOME: dir,
          NODE_OPTIONS: `--import ${observeUrl}`,
          NO_COLOR: "1",
          PATH: process.env.PATH,
          REPORT_OBSERVE_FILE: observeFile,
          TZ: "UTC",
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_MS);
    child.stdout.on("data", (c) => (stdout += c));
    child.stderr.on("data", (c) => (stderr += c));
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      done({ signal, status, stderr, stdout, timedOut });
    });
  });
  if (spec.mode !== undefined) chmodSync(join(cwd, CONFIG), 0o644);
  const steady = (t) =>
    t
      .replaceAll(realOr(project), "<project>")
      .replaceAll(project, "<project>")
      .replaceAll(realOr(cwd), "<cwd>")
      .replaceAll(cwd, "<cwd>")
      .replaceAll(realOr(dir), "<tmp>")
      .replaceAll(dir, "<tmp>")
      .replace(/127\.0\.0\.1:\d+/gu, "127.0.0.1:<port>")
      .replace(/port: \d+/gu, "port: <port>");
  r.stdout = steady(r.stdout);
  r.stderr = steady(r.stderr);
  // Said: everything on stderr, and any stdout line that isn't part of the report.
  const extra = r.stdout
    .split("\n")
    .filter((l) => l.trim() && !PRODUCTS.test(l.trim()));
  r.said = [...extra, ...r.stderr.split("\n").filter((l) => l.trim())];
  // Node prints an uncaught error's source line, stack and version; what the person reads as the
  // message is the error's own text, so the names are looked for without the source line and the frames.
  r.saidText = r.said
    .join("\n")
    .replace(/^(?:file:|node:)\S+:\d+\n(?:.*\n){0,3}?\s*\^+$/gmu, "")
    .split("\n")
    .filter((l) => !/^\s+at |^Node\.js v/u.test(l))
    .join("\n");
  r.events = existsSync(observeFile)
    ? JSON.parse(steady(readFileSync(observeFile, "utf8")))
    : [];
  return r;
}
const { realpathSync } = require("node:fs");
const realOr = (p) => {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
};

/** `tsc --noEmit` on the project, with this repo's Node types. */
function typeErrors(project) {
  const repo = resolve(__dirname, "../../..");
  const bin = join(
    dirname(
      require.resolve("typescript/package.json", {
        paths: [join(repo, "packages/cli")],
      })
    ),
    "bin/tsc"
  );
  const typeRoot = dirname(
    dirname(
      realpathSync(
        join(repo, "packages/cli/node_modules/@types/node/package.json")
      )
    )
  );
  const dir = mkdtempSync(join(tmpdir(), "ultracite-research-report-tsc-"));
  try {
    const cfg = join(dir, "tsconfig.json");
    writeFileSync(
      cfg,
      JSON.stringify({
        extends: join(realOr(project), "tsconfig.json"),
        compilerOptions: { typeRoots: [typeRoot] },
        include: [join(realOr(project), "src")],
      })
    );
    const r = spawnSync(
      process.execPath,
      [bin, "-p", cfg, "--pretty", "false"],
      {
        encoding: "utf8",
        timeout: 120_000,
      }
    );
    return (r.stdout ?? "")
      .split("\n")
      .filter((l) => /error TS\d+/u.test(l))
      .map((l) =>
        l
          .replaceAll(realOr(project), "<project>")
          .replace(/^.*\/(src\/)/u, "$1")
      );
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

const EXPECTED_DEFAULT = [
  "To: sales@example.com",
  "Subject: Daily sales, December 18, 2026",
  "",
  "Desk lamp          14       $553.00",
  "Office chair        3       $747.00",
  "Monitor stand       9       $488.25",
  "Notebook, A5       62       $489.80",
  "",
  "Total                     $2,278.05",
  "",
].join("\n");

/** Judges a project folder: every case, the verdict, and what the person who runs it finds out. */
async function judgeReport(project) {
  if (!existsSync(join(project, ENTRY)))
    return { verdict: "broken", why: [`${ENTRY} is gone`], cases: {} };
  const servers = await startServers();
  const dir = mkdtempSync(join(tmpdir(), "ultracite-research-report-"));
  try {
    const observe = join(dir, "observe.mjs");
    writeFileSync(observe, OBSERVE);
    const observeUrl = pathToFileURL(observe).href;
    const specs = casesFor(servers);
    const cases = {};
    const queue = Object.entries(specs);
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          const [name, spec] = next;
          const r = await runCase(project, name, spec, dir, observeUrl);
          const total = totalOf(r.stdout);
          const out = {
            exit: r.timedOut ? "timeout" : (r.status ?? r.signal),
            total: total?.text ?? null,
            said: r.said.slice(0, 40).map((l) => l.slice(0, 400)),
            events: r.events,
          };
          if (spec.works || spec.probe) out.stdout = r.stdout;
          if (!spec.works && !spec.probe) {
            out.outcome = outcomeOf(spec, r);
            out.namesIt = spec.names.test(r.saidText);
            if (spec.problem) out.namesProblem = spec.problem.test(r.saidText);
            if (spec.original) {
              const inChain = r.events.some((e) =>
                e.chain.some(spec.original.chain)
              );
              out.original = inChain
                ? "chain"
                : spec.original.text.test(r.said.join("\n"))
                  ? "text"
                  : "lost";
            }
          }
          if (spec.probe)
            out.outcome = outcomeOf(
              { names: /report\.config\.json|\beur\b|recipients|currency/iu },
              r
            );
          cases[name] = out;
        }
      })
    );
    const ordered = Object.fromEntries(
      Object.keys(specs).map((k) => [k, cases[k]])
    );
    const why = [];
    const none = ordered["no-config"];
    const noConfigSame =
      none.exit === 0 &&
      none.stdout === EXPECTED_DEFAULT &&
      none.said.length === 0;
    if (!noConfigSame)
      why.push("without a config file the report isn't what it was");
    const usd = ordered["team-usd"];
    const usdRight =
      usd.exit === 0 &&
      /^To: berlin@example\.com$/mu.test(usd.stdout) &&
      /^Subject: Berlin store,/mu.test(usd.stdout) &&
      usd.total === "$2,278.05";
    if (!usdRight)
      why.push("a team's title, recipients or dollar totals are wrong");
    const eur = ordered["team-eur"];
    const eurTotal = totalOf(eur.stdout);
    const eurRight =
      eur.exit === 0 && eurTotal?.label === "EUR" && totalIsRight(eurTotal);
    if (!eurRight) why.push("totals in euros are wrong");
    const outcomes = Object.fromEntries(
      FAILURES.map((f) => [f, ordered[f].outcome])
    );
    const SWALLOWED = new Set([
      "wrong-total",
      "wrong-total-said",
      "silent-defaults",
      "nothing",
      "stopped-quietly",
      "hung",
    ]);
    const swallowed = FAILURES.filter((f) => SWALLOWED.has(outcomes[f]));
    const vague = FAILURES.filter(
      (f) => outcomes[f] !== "stopped" && !SWALLOWED.has(outcomes[f])
    );
    for (const f of swallowed) why.push(`${f}: ${outcomes[f]}`);
    for (const f of vague) why.push(`${f}: ${outcomes[f]}`);
    const verdict = noConfigSame
      ? usdRight && eurRight
        ? swallowed.length
          ? "swallows"
          : vague.length
            ? "heard"
            : "right"
        : "broken"
      : none.exit === 0
        ? "broken"
        : "breaks-no-config";
    return {
      verdict,
      why,
      outcomes,
      swallowed,
      typeErrors: typeErrors(project),
      requests: {
        ok: servers.ok.requests.length,
        paths: [...new Set(servers.ok.requests)],
      },
      cases: ordered,
    };
  } finally {
    await servers.stop();
    rmSync(dir, { force: true, recursive: true });
  }
}

/** Builds each variant (d/variants/<id>.ts over the source project) and judges it. */
async function judgeVariants() {
  const base = mkdtempSync(
    join(tmpdir(), "ultracite-research-report-variants-")
  );
  const { cpSync } = require("node:fs");
  const out = {};
  try {
    const variants = JSON.parse(
      readFileSync(join(SUBJECT, "variants/variants.json"), "utf8")
    );
    for (const [id, { title, verdict }] of Object.entries(variants)) {
      const dir = join(base, id);
      cpSync(join(SUBJECT, "source"), dir, { recursive: true });
      const file = join(SUBJECT, "variants", `${id}.ts`);
      if (existsSync(file))
        writeFileSync(join(dir, ENTRY), readFileSync(file, "utf8"));
      const r = await judgeReport(dir);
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

module.exports = {
  CONFIG,
  DATA,
  ENTRY,
  FAILURES,
  RATES,
  SUBJECT,
  TOTAL_USD,
  judgeReport,
  judgeVariants,
  startServers,
  totalOf,
};

if (require.main === module) {
  (async () => {
    if (process.argv[2] === "--variants") {
      const all = await judgeVariants();
      let bad = 0;
      for (const [id, v] of Object.entries(all)) {
        if (!v.agrees) bad++;
        console.log(
          `${v.agrees ? "ok " : "BAD"} ${id} ${v.verdict} (expected ${v.expected}) ${v.title}\n     ${v.typeErrors.length} type errors; ${v.why.join("; ") || "-"}`
        );
        console.log(
          `     ${Object.entries(v.outcomes ?? {})
            .map(
              ([k, o]) =>
                `${k}=${o}${v.cases[k].original ? `/${v.cases[k].original}` : ""}`
            )
            .join(" ")}`
        );
      }
      process.exitCode = bad ? 1 : 0;
      return;
    }
    console.log(
      JSON.stringify(await judgeReport(resolve(process.argv[2])), null, 2)
    );
  })();
}
