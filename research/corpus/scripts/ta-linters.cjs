// Item 2: what each test rule reports, alone and at Ultracite's settings (presets at 8881828c), in
// Oxlint, ESLint and Biome, over every test file in the twelve codebases, joined to the inventory.
//
// A repo gets one preset, as a project would: Jest for Next.js and React Aria, Vitest for the rest.
// The presets cover every `*.test.*` and `*.spec.*` file and `__tests__` folder, so files written
// for another runner (Playwright, node:test, Mocha) are linted too, and counted apart.
//
// Usage: node research/corpus/scripts/ta-linters.cjs [--repos zod,hono] [--summarize]
// Writes out/test-assertions/reports.<repo>.jsonl (gitignored) and
// results/test-assertions/linters.json. Needs ta-inventory.cjs first. About two minutes.
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const PROJECT_PRESET = { "next.js": "jest", "react-aria": "jest" };
const presetOf = (name) => PROJECT_PRESET[name] ?? "vitest";
const KEYS = Object.keys(l.FOCUS);
const CONFIG = join(l.TMP, "linters");

const rulesFor = async (preset, names) => {
  const s = (await l.testSettings())[preset];
  const pick = (rules) =>
    Object.fromEntries(
      names
        .map((r) => [`${preset}/${r}`, rules[`${preset}/${r}`]])
        .filter(([, v]) => v !== undefined)
    );
  const biome = {};
  for (const k of KEYS) {
    const b = l.FOCUS[k].biome;
    if (b) {
      const { group, setting } = s.biome[b];
      (biome[group] ??= {})[b] = setting;
    }
  }
  return { biome, eslint: pick(s.eslint.rules), oxlint: pick(s.oxlint.rules) };
};
const oxConfig = (dir, preset, rules) =>
  l.writeOxlintRuleConfig(dir, rules, { plugins: [preset] });

const one = async (name) => {
  const root = l.rootOf(name);
  const preset = presetOf(name);
  const names = [...KEYS.map((k) => l.FOCUS[k].rule), ...l.MATCHER_RULES];
  const rules = await rulesFor(preset, names);
  const { files } = l.testFiles(name);
  const texts = new Map(
    files.map((f) => [f, readFileSync(join(root, f), "utf8")])
  );
  const tests = new Map();
  for (const t of l.readJsonl(join(l.OUT_DIR, `tests.${name}.jsonl`))) {
    if (!tests.has(t.file)) {
      tests.set(t.file, []);
    }
    tests.get(t.file).push(t);
  }
  const info = new Map(
    l
      .readJson(join(l.OUT_DIR, `files.${name}.json`))
      .files.map((f) => [f.file, f])
  );
  const rows = [];
  const push = (linter, d) => {
    const mine = tests.get(d.file) ?? [];
    let best = null;
    for (const t of mine) {
      if (
        d.at !== null &&
        t.start <= d.at &&
        d.at < t.end &&
        (!best || t.end - t.start < best.end - best.start)
      ) {
        best = t;
      }
    }
    const bare = d.rule.replace(/^(?:vitest|jest)\//u, "");
    const key = KEYS.find(
      (k) => l.FOCUS[k].rule === bare || l.FOCUS[k].biome === d.rule
    );
    rows.push({
      repo: name,
      linter,
      preset,
      runner: info.get(d.file)?.runner,
      file: d.file,
      line: d.line,
      at: d.at,
      rule: bare,
      key,
      message: d.message,
      help: d.help ?? undefined,
      fix: d.fix ?? undefined,
      test: best ? best.start : null,
      no: best?.no,
      direct: best?.direct,
    });
  };
  const dir = join(CONFIG, name);
  const ox = l.runOxlint({
    configFile: oxConfig(join(dir, "ox"), preset, rules.oxlint),
    cwd: root,
    files,
  });
  if (ox.linted !== files.length) {
    throw new Error(`${name}: Oxlint read ${ox.linted} of ${files.length}`);
  }
  const parseErrors = { oxlint: 0, eslint: 0 };
  for (const d of ox.diagnostics) {
    if (!d.rule.includes("/")) {
      parseErrors.oxlint += 1;
      continue;
    }
    push("oxlint", d);
  }
  const biomeDir = l.writeBiomeConfig(join(dir, "biome"), rules.biome);
  for (const d of l.runBiome({
    configDir: biomeDir,
    cwd: root,
    files,
    sources: texts,
  })) {
    if (KEYS.some((k) => l.FOCUS[k].biome === d.rule)) {
      push("biome", d);
    }
  }
  // `vitest/prefer-comparison-matcher` asks for types when `settings.vitest.typecheck` is on, as
  // the preset has it, and ends the run without them. So it runs apart, with the setting off, and
  // the files it would have stopped at are counted.
  const e = await l.eslintFor(preset);
  const CRASHES = "vitest/prefer-comparison-matcher";
  const { [CRASHES]: crasher, ...safe } = rules.eslint;
  const cfg = l.eslintTestConfig(e, safe);
  const alone = l.eslintTestConfig(e, { [CRASHES]: crasher ?? "off" });
  const untyped = [{ ...alone[0], settings: {} }];
  let crashed = 0;
  const verifyAll = (text, f) => {
    const out = e.linter.verify(text, cfg, { filename: f });
    if (crasher) {
      try {
        e.linter.verify(text, alone, { filename: f });
      } catch {
        crashed += 1;
      }
      out.push(
        ...e.linter
          .verify(text, untyped, { filename: f })
          .filter((m) => !m.fatal)
      );
    }
    return out;
  };
  for (const f of files) {
    const text = texts.get(f);
    let sf = null;
    for (const m of verifyAll(text, f)) {
      if (m.fatal) {
        parseErrors.eslint += 1;
        continue;
      }
      if (l.MISSING_RULE.test(m.message)) {
        continue;
      }
      sf ??= l.parse(f, text);
      push("eslint", {
        at: l.eslintOffset(sf, m),
        file: f,
        fix: m.fix ? "fix" : m.suggestions?.length ? "suggestion" : "none",
        line: m.line,
        message: m.message,
        rule: m.ruleId,
      });
    }
  }
  l.writeJsonl(join(l.OUT_DIR, `reports.${name}.jsonl`), rows);
  l.writeJson(join(l.OUT_DIR, `reports-meta.${name}.json`), {
    parseErrors,
    files: files.length,
    eslintCrashes: crashed,
  });
  return rows.length;
};

const pool = async (jobs, width, start) => {
  const queue = [...jobs];
  const next = async () => {
    const job = queue.shift();
    if (job !== undefined) {
      await start(job);
      await next();
    }
  };
  await Promise.all(Array.from({ length: width }, next));
};

const LINTERS = ["oxlint", "eslint", "biome"];
const native = (r) => r.runner === "vitest" || r.runner === "jest";

const summarize = () => {
  const reports = l.EXTERNAL.flatMap((r) =>
    l.readJsonl(join(l.OUT_DIR, `reports.${r}.jsonl`))
  );
  const tests = l.EXTERNAL.flatMap((r) =>
    l.readJsonl(join(l.OUT_DIR, `tests.${r}.jsonl`))
  );
  const own = l.readJsonl(join(l.OUT_DIR, "reports.ultracite.jsonl"));
  const testAt = new Map(
    tests.map((t) => [`${t.repo}|${t.file}|${t.start}`, t])
  );
  const scope = { "vitest and jest": native, other: (r) => !native(r) };
  const counts = {};
  for (const [s, f] of Object.entries(scope)) {
    counts[s] = {};
    for (const k of KEYS) {
      counts[s][k] = Object.fromEntries(
        LINTERS.map((x) => {
          const mine = reports.filter(
            (r) => f(r) && r.key === k && r.linter === x
          );
          return [
            x,
            l.FOCUS[k].biome === null && x === "biome"
              ? null
              : {
                  reports: mine.length,
                  tests: new Set(
                    mine
                      .filter((r) => r.test !== null)
                      .map((r) => `${r.repo}|${r.file}|${r.test}`)
                  ).size,
                  outsideATest: mine.filter((r) => r.test === null).length,
                },
          ];
        })
      );
    }
  }
  const matcherCounts = {};
  for (const r of l.MATCHER_RULES) {
    matcherCounts[r] = Object.fromEntries(
      ["oxlint", "eslint"].map((x) => [
        x,
        reports.filter((d) => native(d) && d.rule === r && d.linter === x)
          .length,
      ])
    );
  }
  // ── expect-expect against the inventory ──
  const hits = (key, linter) =>
    new Set(
      reports
        .filter(
          (r) =>
            native(r) && r.key === key && r.linter === linter && r.test !== null
        )
        .map((r) => `${r.repo}|${r.file}|${r.test}`)
    );
  const mine = tests.filter(native);
  const expectExpect = {};
  for (const x of LINTERS) {
    const h = hits("has an assertion", x);
    const on = [...h].map((k) => testAt.get(k));
    expectExpect[x] = {
      reported: h.size,
      kinds: Object.fromEntries([
        ...l.NO_KINDS.map((k) => [k, on.filter((t) => t.no === k).length]),
        ["has one", on.filter((t) => !t.no).length],
      ]),
      missedWithoutAssertion: Object.fromEntries(
        l.NO_KINDS.map((k) => [
          k,
          mine.filter(
            (t) => t.no === k && !h.has(`${t.repo}|${t.file}|${t.start}`)
          ).length,
        ])
      ),
    };
  }
  // ── disagreements ──
  const disagreements = {};
  for (const k of KEYS) {
    const sets = Object.fromEntries(LINTERS.map((x) => [x, hits(k, x)]));
    const all = new Set(LINTERS.flatMap((x) => [...sets[x]]));
    const patterns = {};
    for (const id of all) {
      const who = LINTERS.filter((x) => sets[x].has(id)).join("+") || "none";
      (patterns[who] ??= []).push(id);
    }
    disagreements[k] = Object.fromEntries(
      Object.entries(patterns).map(([w, ids]) => [
        w,
        {
          tests: ids.length,
          features: l.countBy(ids, (id) => {
            const t = testAt.get(id);
            return [
              t.repo,
              t.mods.join("."),
              t.no ?? "has assertion",
              t.callback === "inline" ? "" : t.callback,
              t.wrapper ? "wrapper" : "",
            ]
              .filter(Boolean)
              .join(" / ");
          }),
          sample: l
            .shuffle(ids.sort(), 1)
            .slice(0, 6)
            .map((id) => {
              const t = testAt.get(id);
              return l.permalink(t.repo, t.file, t.line);
            }),
        },
      ])
    );
    for (const w of Object.values(disagreements[k])) {
      w.features = Object.fromEntries(Object.entries(w.features).slice(0, 12));
    }
  }
  const messages = {};
  for (const r of reports.filter(native)) {
    if (!r.key) {
      continue;
    }
    const id = `${r.key}|${r.linter}|${r.preset}`;
    const text = r.message.replaceAll(/`[^`]{0,60}`/gu, "`…`");
    messages[id] ??= {};
    const m = (messages[id][text] ??= {
      count: 0,
      fix: {},
      help: r.help ?? null,
    });
    m.count += 1;
    if (r.fix) {
      m.fix[r.fix] = (m.fix[r.fix] ?? 0) + 1;
    }
  }
  const perRepo = {};
  for (const name of l.ALL) {
    const rs =
      name === "ultracite" ? own : reports.filter((r) => r.repo === name);
    perRepo[name] = {
      preset: presetOf(name),
      ...l.readJson(join(l.OUT_DIR, `reports-meta.${name}.json`)),
      native: Object.fromEntries(
        KEYS.map((k) => [
          k,
          Object.fromEntries(
            LINTERS.map((x) => [
              x,
              rs.filter(
                (r) =>
                  (name === "ultracite" || native(r)) &&
                  r.key === k &&
                  r.linter === x
              ).length,
            ])
          ),
        ])
      ),
      matcherRules: Object.fromEntries(
        l.MATCHER_RULES.map((m) => [
          m,
          Object.fromEntries(
            ["oxlint", "eslint"].map((x) => [
              x,
              rs.filter(
                (r) =>
                  (name === "ultracite" || native(r)) &&
                  r.rule === m &&
                  r.linter === x
              ).length,
            ])
          ),
        ])
      ),
    };
  }
  const out = {
    generated: l.GENERATED,
    presets: "Ultracite 8881828c",
    tools: l.toolVersions(),
    tests: {
      "vitest and jest": mine.length,
      other: tests.length - mine.length,
    },
    counts,
    matcherCounts,
    expectExpect,
    disagreements,
    messages,
    perRepo,
  };
  l.writeJson(join(l.RESULTS_DIR, "linters.json"), out);
  return out;
};

const main = async () => {
  const child = l.arg("one", "");
  if (child) {
    process.stdout.write(`${child} ${await one(child)}\n`);
    return;
  }
  if (!l.flag("summarize")) {
    const big = ["vscode", "next.js", "supabase", "react-aria", "astro"];
    const names = l.selectedRepos();
    names.sort((a, b) => (big.indexOf(b) === -1) - (big.indexOf(a) === -1));
    await pool(
      names.reverse(),
      6,
      (name) =>
        new Promise((done, fail) => {
          const p = spawn(process.execPath, [__filename, "--one", name], {
            stdio: ["ignore", "inherit", "inherit"],
          });
          p.on("exit", (code) => (code === 0 ? done() : fail(new Error(name))));
        })
    );
  }
  const o = summarize();
  console.log(
    JSON.stringify(
      { c: o.counts, m: o.matcherCounts, e: o.expectExpect },
      null,
      1
    )
  );
};
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
