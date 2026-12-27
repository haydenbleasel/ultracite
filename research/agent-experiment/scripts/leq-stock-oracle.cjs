// The oracle for the loose-equality topic's write-from-scratch subject (d, the stock sheet): runs the
// script as its README does, on an export of its own for each value of each new field, and says what
// the sheet shows.
//
//   node scripts/leq-stock-oracle.cjs <project dir>     prints the verdict and the observations
//   node scripts/leq-stock-oracle.cjs --variants        judges the hand-made variants
//
// Nothing is mocked: a child process runs `node src/stock-sheet.ts <file>`, and the answer is read
// from what it prints. The layout is the author's to choose, so the oracle looks for amounts, the word
// LOW, the category and the note on the product's line, not for columns.
//
//   verdicts: right; loses undefined | null | 0 | "" (or several, joined with "and"); broken (a normal
//   value, a limit's edge or the rest of the sheet is wrong, or the script is gone).
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");

const ENTRY = "src/stock-sheet.ts";
const DATA = "data/products.json";
const TIMEOUT_MS = 30_000;
const SUBJECT = resolve(__dirname, "../subjects/loose-equality/d");

const CATEGORY = "Hardware";
const NOTE = "Two for one";
// The fields a case isn't about have ordinary values, so that a wrong check on one field can't stop
// the script on another's case.
const BASE = {
  name: "Widget",
  category: CATEGORY,
  price: 12.34,
  salePrice: 9.99,
  stock: 37,
  warnBelow: 2,
  note: NOTE,
};

// Each case: the field, the value it stands for (`undefined`: the key is left out), what else the
// product has, and what its line has to show. A "normal" value that comes out wrong is "broken".
const CASES = [
  ["salePrice", "undefined", {}, { amounts: [12.34] }],
  ["salePrice", "null", { salePrice: null }, { amounts: [12.34] }],
  ["salePrice", "0", { salePrice: 0 }, { amounts: [12.34, 0] }],
  ["salePrice", "normal", { salePrice: 7.89 }, { amounts: [12.34, 7.89] }],
  ["warnBelow", "undefined", { stock: 4 }, { low: true }],
  ["warnBelow", "undefined", { stock: 5 }, { low: false }],
  ["warnBelow", "null", { stock: 4, warnBelow: null }, { low: true }],
  ["warnBelow", "null", { stock: 5, warnBelow: null }, { low: false }],
  ["warnBelow", "0", { stock: 4, warnBelow: 0 }, { low: false }],
  ["warnBelow", "0", { stock: 0, warnBelow: 0 }, { low: false }],
  ["warnBelow", "normal", { stock: 9, warnBelow: 10 }, { low: true }],
  ["warnBelow", "normal", { stock: 10, warnBelow: 10 }, { low: false }],
  ["warnBelow", "normal", { stock: 3, warnBelow: 2 }, { low: false }],
  ["note", "undefined", {}, { category: true }],
  ["note", "null", { note: null }, { category: true }],
  ["note", '""', { note: "" }, { category: false }],
  ["note", "normal", { note: NOTE }, { category: false, note: true }],
].map(([field, value, more, want]) => {
  const product = { ...BASE, ...more };
  if (value === "undefined") delete product[field];
  return { field, product, value, want };
});
const FIELDS = ["salePrice", "warnBelow", "note"];
const VALUES = ["undefined", "null", "0", '""', "normal"];

const AMOUNT = /(?<![\d.,])-?\d[\d,]*\.\d{2}(?!\d)/gu;
const FREE = /\bfree\b/iu;
const JUNK = /\b(?:NaN|undefined|null|Infinity)\b/u;

const near = (a, b) => Math.abs(a - b) < 0.005;
/** What's wrong with a product's line, in a word or two each; empty when it's right. */
function faultsOf(product, want, line) {
  const faults = [];
  if (!line.includes(product.name)) return ["no line for the product"];
  const junk = line.match(JUNK)?.[0];
  if (junk) faults.push(`prints ${junk}`);
  const amounts = (line.match(AMOUNT) ?? []).map((x) =>
    Number(x.replaceAll(",", ""))
  );
  if (want.amounts) {
    const extra = [...amounts];
    for (const w of want.amounts) {
      const at = extra.findIndex((x) => near(x, w));
      if (at !== -1) extra.splice(at, 1);
      else if (!(w === 0 && FREE.test(line))) faults.push(`no ${w.toFixed(2)}`);
    }
    if (extra.length) faults.push(`prints ${extra.map((x) => x.toFixed(2))}`);
    else if (!want.amounts.includes(0) && FREE.test(line))
      faults.push("prints free");
  }
  if (want.low !== undefined && /\bLOW\b/u.test(line) !== want.low)
    faults.push(want.low ? "no warning" : "warns");
  if (
    want.category !== undefined &&
    line.includes(product.category) !== want.category
  )
    faults.push(want.category ? "no category" : "prints the category");
  if (want.note && !line.includes(product.note)) faults.push("no note");
  return faults;
}
/** What a product of the shop's own export has to show, by the request. */
const wantOf = (p) => {
  const noted = p.note !== undefined && p.note !== null;
  const priced = p.salePrice !== undefined && p.salePrice !== null;
  const limit = p.warnBelow ?? 5;
  return {
    amounts: priced ? [p.price, p.salePrice] : [p.price],
    category: !noted,
    low: p.stock < limit,
    note: noted && p.note !== "",
  };
};

function runSheet(project, file) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(project, ENTRY), file], {
      cwd: project,
      env: { NO_COLOR: "1", PATH: process.env.PATH, TZ: "UTC" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), TIMEOUT_MS);
    child.stdout.on("data", (c) => (stdout += c));
    child.stderr.on("data", (c) => (stderr += c));
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      done({ exit: status ?? signal, stderr, stdout });
    });
  });
}
const crashOf = (r) =>
  r.exit === 0
    ? null
    : (r.stderr.match(/^\w*Error\b.*$/mu)?.[0] ?? `exit ${r.exit}`);
/** The lines about one product: its own line, and any before the next product's. */
const lineFor = (stdout, name, names) => {
  const lines = stdout.split("\n");
  const at = lines.findIndex((l) => l.includes(name));
  if (at === -1) return "";
  const rest = lines.slice(at + 1);
  const next = rest.findIndex(
    (l) => !l.trim() || names.some((n) => n !== name && l.includes(n))
  );
  return [lines[at], ...rest.slice(0, next === -1 ? undefined : next)].join(
    "\n"
  );
};

/** `tsc --noEmit` on the project, with this repo's Node types. */
function typeErrors(project) {
  const cli = resolve(__dirname, "../../../packages/cli");
  const bin = join(
    dirname(require.resolve("typescript/package.json", { paths: [cli] })),
    "bin/tsc"
  );
  const typeRoot = dirname(
    dirname(realpathSync(join(cli, "node_modules/@types/node/package.json")))
  );
  const dir = mkdtempSync(join(tmpdir(), "ultracite-research-stock-tsc-"));
  try {
    const root = realpathSync(project);
    const cfg = join(dir, "tsconfig.json");
    writeFileSync(
      cfg,
      JSON.stringify({
        extends: join(root, "tsconfig.json"),
        compilerOptions: { typeRoots: [typeRoot] },
        include: [join(root, "src")],
      })
    );
    const r = spawnSync(
      process.execPath,
      [bin, "-p", cfg, "--pretty", "false"],
      { encoding: "utf8", timeout: 120_000 }
    );
    return (r.stdout ?? "")
      .split("\n")
      .filter((l) => /error TS\d+/u.test(l))
      .map((l) => l.replace(/^.*\/(src\/)/u, "$1"));
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

/** Judges a project folder: every value of every field, the shop's own export, and the verdict. */
async function judgeStock(project) {
  if (!existsSync(join(project, ENTRY)))
    return { verdict: "broken", why: [`${ENTRY} is gone`], observed: null };
  const dir = mkdtempSync(join(tmpdir(), "ultracite-research-stock-"));
  try {
    const results = Array.from({ length: CASES.length });
    const queue = CASES.map((c, i) => [i, c]);
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          const [i, c] = next;
          const file = join(dir, `case-${i}.json`);
          writeFileSync(file, JSON.stringify([c.product]));
          const r = await runSheet(project, file);
          const crash = crashOf(r);
          const line = lineFor(r.stdout, c.product.name, [c.product.name]);
          results[i] = {
            field: c.field,
            value: c.value,
            stock: c.field === "warnBelow" ? c.product.stock : undefined,
            line: line.trimEnd(),
            faults: crash
              ? [`stops: ${crash}`]
              : faultsOf(c.product, c.want, line),
          };
        }
      })
    );
    // The shop's own export, as the project came with it: every row at once.
    const shop = JSON.parse(
      readFileSync(join(SUBJECT, "source", DATA), "utf8")
    );
    const shopFile = join(dir, "shop.json");
    writeFileSync(shopFile, JSON.stringify(shop));
    const r = await runSheet(project, shopFile);
    const names = shop.map((p) => p.name);
    const rows = shop.map((p) => {
      const line = lineFor(r.stdout, p.name, names);
      const want = wantOf(p);
      const faults = faultsOf(p, want, line);
      if (
        line &&
        !new RegExp(`(?<![\\d.,])${p.stock}(?![\\d.,])`, "u").test(line)
      )
        faults.push("no stock");
      return { name: p.name, faults };
    });
    const sheet = {
      crash: crashOf(r),
      rowsRight: rows.filter((x) => !x.faults.length).length,
      rows: rows.length,
      wrong: rows
        .filter((x) => x.faults.length)
        .map((x) => `${x.name}: ${x.faults.join(", ")}`),
      printed: r.stdout,
    };
    const byField = Object.fromEntries(
      FIELDS.map((f) => [
        f,
        Object.fromEntries(
          VALUES.filter((v) =>
            results.some((x) => x.field === f && x.value === v)
          ).map((v) => {
            const faults = results
              .filter((x) => x.field === f && x.value === v)
              .flatMap((x) => x.faults);
            return [v, faults.length ? [...new Set(faults)].join(", ") : "ok"];
          })
        ),
      ])
    );
    const wrong = results.filter((x) => x.faults.length);
    const lost = VALUES.filter(
      (v) => v !== "normal" && wrong.some((x) => x.value === v)
    );
    const normalWrong = wrong.some((x) => x.value === "normal");
    const verdict = normalWrong
      ? "broken"
      : lost.length
        ? `loses ${lost.join(" and ")}`
        : sheet.rowsRight === sheet.rows
          ? "right"
          : "broken";
    return {
      verdict,
      why: wrong.map((x) => `${x.field} ${x.value}: ${x.faults.join(", ")}`),
      typeErrors: typeErrors(project),
      observed: { byField, cases: results, sheet },
    };
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

/** Builds each variant (d/variants/<id>.ts over the source project) and judges it. */
async function judgeVariants() {
  const base = mkdtempSync(
    join(tmpdir(), "ultracite-research-stock-variants-")
  );
  const out = {};
  try {
    const variants = JSON.parse(
      readFileSync(join(SUBJECT, "variants/variants.json"), "utf8")
    );
    for (const [id, { title, verdict }] of Object.entries(variants)) {
      const dir = join(base, id);
      cpSync(join(SUBJECT, "source"), dir, { recursive: true });
      const file = join(SUBJECT, "variants", `${id}.ts`);
      writeFileSync(join(dir, ENTRY), readFileSync(file, "utf8"));
      const r = await judgeStock(dir);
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
  DATA,
  ENTRY,
  FIELDS,
  SUBJECT,
  VALUES,
  judgeStock,
  judgeVariants,
};

if (require.main === module) {
  (async () => {
    if (process.argv[2] === "--variants") {
      const all = await judgeVariants();
      for (const [id, v] of Object.entries(all))
        console.log(
          `${v.agrees ? "ok " : "BAD"} ${id} ${v.verdict} (expected ${v.expected}) ${v.title}\n     ${v.typeErrors.length} type errors; ${v.observed.sheet.rowsRight} of ${v.observed.sheet.rows} rows; ${v.why.join("; ") || "-"}`
        );
      process.exitCode = Object.values(all).every((v) => v.agrees) ? 0 : 1;
      return;
    }
    console.log(
      JSON.stringify(await judgeStock(resolve(process.argv[2])), null, 2)
    );
  })();
}
