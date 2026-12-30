// Item 2: what the rule reports in Oxlint, ESLint and Biome, alone: at the default, with property
// checks on, and with property checks on and Airbnb's exempt names. Each report is joined to the
// inventory by the position of the name, so every place the linters disagree, and every change none
// of them sees, comes out by form. Files are linted twice: as they are, and with disable comments
// neutralised at the same length (`raw`), which is what the counts use.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-linters.cjs [--repos zod] [--jobs 5]
// Needs pr-inventory.cjs first. Writes results/param-reassign/linters.json and
// out/param-reassign/reports.jsonl
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const CONTROL = "pr-control.ts";
const CONTROL_TEXT =
  "export function one(p: number) {\n  p = 1;\n  return p;\n}\nexport function two(p: { x: number }) {\n  p.x = 1;\n}\nexport function three(ctx: { x: number }) {\n  ctx.x = 1;\n}\n";
const WANT = {
  default: [2],
  props: [2, 6, 9],
  "props, Airbnb's names": [2, 6],
};
const RULE = {
  biome: "noParameterAssign",
  eslint: "no-param-reassign",
  oxlint: "no-param-reassign",
};
const slug = (v) => v.replaceAll(/\W+/gu, "-");
const partOf = (name) => join(l.OUT_DIR, "report-parts", `${name}.json`);

const worker = (name) => {
  const files = l.filesOf(name);
  const rels = files.map((f) => f.rel);
  const groupOf = new Map(files.map((f) => [f.rel, f.group]));
  const rows = [];
  const control = {};
  const otherBiome = {};
  for (const mode of ["raw", "reported"]) {
    const dir = l.writeMirror(name, rels, join(l.TMP, "lint", name, mode), {
      raw: mode === "raw",
    });
    writeFileSync(join(dir, CONTROL), CONTROL_TEXT);
    const all = [...rels, CONTROL];
    const add = (linter, variant, d) => {
      if (d.file === CONTROL) {
        (control[`${linter}|${variant}|${mode}`] ??= []).push(d.line);
        return;
      }
      rows.push({
        linter,
        variant,
        mode,
        repo: name,
        group: groupOf.get(d.file),
        file: d.file,
        line: d.line,
        at: d.at,
        message: d.message,
        help: d.help ?? null,
        fix: d.fix ?? false,
      });
    };
    for (const [variant, v] of Object.entries(l.VARIANTS)) {
      const cfg = join(
        l.TMP,
        "lint",
        "cfg",
        `${name}-${mode}-${slug(variant)}`
      );
      const ox = l.runOxlint({
        configFile: l.writeOxlintRuleConfig(join(cfg, "ox"), {
          "no-param-reassign": v.rule,
        }),
        cwd: dir,
        files: all,
      });
      if (ox.linted !== all.length) {
        throw new Error(`${name}: oxlint linted ${ox.linted} of ${all.length}`);
      }
      for (const d of ox.diagnostics) {
        if (d.rule === RULE.oxlint) {
          add("oxlint", variant, d);
        }
      }
      for (const rel of all) {
        const text = readFileSync(join(dir, rel), "utf8");
        const sf = l.parse(rel, text);
        for (const m of l.eslintVerify(rel, text, {
          "no-param-reassign": v.rule,
        })) {
          if (m.ruleId === RULE.eslint) {
            add("eslint", variant, {
              at: l.eslintOffset(sf, m),
              file: rel,
              fix: Boolean(m.fix || m.suggestions?.length),
              line: m.line,
              message: m.message,
            });
          }
        }
      }
      if (v.biome) {
        const configDir = l.writeBiomeConfig(join(cfg, "biome"), {
          style: {
            noParameterAssign: { level: "error", options: v.biome },
          },
        });
        for (const d of l.runBiome({ configDir, cwd: dir, files: all })) {
          if (d.file && d.rule === RULE.biome) {
            add("biome", variant, d);
          } else if (mode === "raw") {
            otherBiome[d.message] = (otherBiome[d.message] ?? 0) + 1;
          }
        }
      }
    }
    rmSync(dir, { force: true, recursive: true });
  }
  l.writeJson(partOf(name), { control, otherBiome, rows });
  console.log(name, rows.length);
};

const summarize = async () => {
  const names = l.ALL.filter((n) => l.readJson(partOf(n)));
  const parts = names.map((n) => l.readJson(partOf(n)));
  const rows = parts.flatMap((p) => p.rows);
  const wrong = [];
  names.forEach((n, i) => {
    for (const [linter, variants] of [
      ["oxlint", Object.keys(l.VARIANTS)],
      ["eslint", Object.keys(l.VARIANTS)],
      ["biome", ["default", "props"]],
    ]) {
      for (const v of variants) {
        for (const mode of ["raw", "reported"]) {
          const got = [
            ...new Set(parts[i].control[`${linter}|${v}|${mode}`] ?? []),
          ].sort((a, b) => a - b);
          if (JSON.stringify(got) !== JSON.stringify(WANT[v])) {
            wrong.push(`${n} ${linter} ${v} ${mode}: ${got}`);
          }
        }
      }
    }
  });
  const ext = (r) => l.EXTERNAL.includes(r.repo);
  const events = l.readJsonl(join(l.OUT_DIR, "events.jsonl"));
  const key = (r) => `${r.repo}|${r.file}|${r.at}`;
  const at = new Map();
  for (const e of events) {
    at.set(key(e), [...(at.get(key(e)) ?? []), e]);
  }
  const counts = {};
  const sets = {};
  for (const linter of ["oxlint", "eslint", "biome"]) {
    counts[linter] = {};
    for (const v of Object.keys(l.VARIANTS)) {
      if (linter === "biome" && !l.VARIANTS[v].biome) {
        continue;
      }
      const mine = rows.filter((r) => r.linter === linter && r.variant === v);
      sets[`${linter} ${v}`] = new Set(
        mine.filter((r) => r.mode === "raw").map(key)
      );
      const cut = (f) => {
        const raw = mine.filter((r) => r.mode === "raw" && f(r));
        return {
          raw: raw.length,
          asCommitted: mine.filter((r) => r.mode === "reported" && f(r)).length,
          files: new Set(raw.map((r) => `${r.repo}|${r.file}`)).size,
          byRepo: l.countBy(raw, (r) => r.repo),
        };
      };
      counts[linter][v] = {
        ...Object.fromEntries(
          l.GROUPS.map((g) => [g, cut((r) => ext(r) && r.group === g)])
        ),
        ultracite: cut((r) => !ext(r) && r.group === "source"),
      };
    }
  }
  // the inventory against each linter, source files of the twelve repos
  const src = events.filter((e) => ext(e) && e.group === "source");
  const re = src.filter((e) => e.kind === "reassign");
  const changes = src.filter((e) => e.kind === "change");
  const sure = changes.filter((e) => !e.fresh && !e.maybe);
  const seen = (e, s) => sets[s].has(key(e));
  const coverage = {};
  for (const s of Object.keys(sets)) {
    const share = (xs) => ({
      reported: xs.filter((e) => seen(e, s)).length,
      of: xs.length,
      share: l.pct(xs.filter((e) => seen(e, s)).length, xs.length),
    });
    const by = (xs, keys, f) =>
      Object.fromEntries(
        keys.map((k) => [k, share(xs.filter((e) => f(e) === k))])
      );
    coverage[s] = {
      reassign: share(re),
      reassignPlainParameter: share(re.filter((e) => !e.destructured)),
      reassignDestructured: share(re.filter((e) => e.destructured)),
      change: share(sure),
      changeByForm: by(sure, l.CHANGE_FORMS, (e) => e.form),
      changeByRoute: by(sure, l.ROUTES, (e) => e.via ?? "directly"),
      changeOfAnObjectTheFunctionMade: share(changes.filter((e) => e.fresh)),
      changeMaybe: share(changes.filter((e) => !e.fresh && e.maybe)),
      everything: share([...re, ...sure]),
    };
  }
  // reports with nothing in the inventory at that name
  const orphans = rows
    .filter((r) => r.mode === "raw" && !at.has(key(r)))
    .map(({ linter, variant, repo, group, file, line, message }) => ({
      linter,
      variant,
      repo,
      group,
      file,
      line,
      message,
    }));
  const disagreements = [];
  const list = [...new Set([...at.keys(), ...rows.map(key)])];
  const byKey = new Map(rows.map((r) => [key(r), r]));
  for (const v of ["default", "props"]) {
    for (const k of list) {
      const has = ["oxlint", "eslint", "biome"].map((x) =>
        sets[`${x} ${v}`].has(k)
      );
      if (new Set(has).size > 1) {
        const e =
          (at.get(k) ?? []).find(
            (x) => v === "props" || x.kind === "reassign"
          ) ?? at.get(k)?.[0];
        const r = e ?? byKey.get(k);
        disagreements.push({
          variant: v,
          oxlint: has[0],
          eslint: has[1],
          biome: has[2],
          repo: r.repo,
          group: r.group,
          file: r.file,
          line: r.line,
          kind: e?.kind ?? null,
          form: e?.form ?? null,
          destructured: e?.destructured ?? null,
          maybe: e?.maybe ?? null,
          code: e?.code ?? null,
        });
      }
    }
  }
  const classOf = (d) =>
    [
      d.kind ?? "not in the inventory",
      d.form,
      d.destructured ? "destructured parameter" : null,
      d.maybe,
      /\bas\b|satisfies|!\./u.test(d.code ?? "") ? "has a cast or !" : null,
    ]
      .filter(Boolean)
      .join(", ");
  const whoOf = (d) =>
    ["oxlint", "eslint", "biome"].filter((x) => d[x]).join(" and ");
  const classes = {};
  for (const d of disagreements.filter(
    (x) => l.EXTERNAL.includes(x.repo) && x.group === "source"
  )) {
    const k = `${d.variant}: only ${whoOf(d)}: ${classOf(d)}`;
    classes[k] ??= { n: 0, example: `${d.repo} ${d.file}:${d.line}` };
    classes[k].n += 1;
  }
  const messages = {};
  for (const r of rows.filter((x) => x.mode === "raw" && ext(x))) {
    const m = `${r.message.replaceAll(/'[^']*'|“[^”]*”/gu, "'<name>'")}${r.help ? ` — help: ${r.help}` : ""}`;
    ((messages[r.linter] ??= {})[r.variant] ??= {})[m] =
      (messages[r.linter][r.variant][m] ?? 0) + 1;
  }
  l.writeJson(join(l.RESULTS_DIR, "linters.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    settings: await l.settings(),
    variants: l.VARIANTS,
    controlFile: { text: CONTROL_TEXT, wrong },
    counts,
    coverage,
    disagreementClasses: Object.fromEntries(
      Object.entries(classes).sort((a, b) => b[1].n - a[1].n)
    ),
    disagreements: disagreements.filter((d) => l.EXTERNAL.includes(d.repo)),
    reportsNotInTheInventory: orphans,
    fixesOffered: Object.fromEntries(
      ["oxlint", "eslint", "biome"].map((x) => [
        x,
        rows.filter((r) => r.linter === x && r.fix).length,
      ])
    ),
    messages,
  });
  l.writeJsonl(join(l.OUT_DIR, "reports.jsonl"), rows);
  console.log({ wrong, orphans: orphans.length });
  for (const [s, c] of Object.entries(coverage)) {
    console.log(
      s,
      JSON.stringify(c.reassign),
      JSON.stringify(c.reassignDestructured),
      JSON.stringify(c.change),
      JSON.stringify(c.everything)
    );
  }
  for (const [k, c] of Object.entries(classes).sort(
    (a, b) => b[1].n - a[1].n
  )) {
    console.log(String(c.n).padStart(5), k, "·", c.example);
  }
};

const main = async () => {
  const one = l.arg("worker", null);
  if (one) {
    worker(one);
    return;
  }
  if (!l.flag("summarize")) {
    const queue = [...l.selectedRepos()].sort(
      (a, b) => (b === "next.js") - (a === "next.js")
    );
    const next = () =>
      new Promise((done, fail) => {
        const name = queue.shift();
        if (!name) {
          done();
          return;
        }
        const p = spawn(process.execPath, [__filename, "--worker", name], {
          stdio: ["ignore", "inherit", "inherit"],
        });
        p.on("close", (code) =>
          code === 0 ? next().then(done, fail) : fail(new Error(name))
        );
      });
    await Promise.all(Array.from({ length: Number(l.arg("jobs", "5")) }, next));
  }
  await summarize();
};
main();
