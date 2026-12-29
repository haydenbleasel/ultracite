// Item 5: what the linters' own fixes do to a test, on copies of every test file in the twelve
// codebases. Copies live in the scratch folder, hold no node_modules, and every fixer is given the
// files by name.
//
// "Presets at 8881828c" are Ultracite's Vitest and Jest presets as they were before the switch to
// `prefer-strict-boolean-matchers`: `prefer-to-be-truthy` and `-falsy` on in Vitest, neither in Jest.
// The strict rule is then run alone on the same files, which is the other direction.
//
// Every `expect(...)` chain is followed into the fixed file by its place among the chains, or by the
// longest run of chains that stayed the same where a fix merged or split some.
//
// Usage: node research/corpus/scripts/ta-fixes.cjs [--repos zod] [--jobs 3] [--summarize]
// Writes out/test-assertions/fixes.<repo>.jsonl and results/test-assertions/fixes.json.
// Needs ta-inventory.cjs and ta-types.cjs first.
"use strict";

const { spawn } = require("node:child_process");
const {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const { ts } = l;
const PROJECT_PRESET = { "next.js": "jest", "react-aria": "jest" };
const presetOf = (name) => PROJECT_PRESET[name] ?? "vitest";
const STRICT = "vitest/prefer-strict-boolean-matchers";
const MAX_PASSES = 10;
const native = (r) => r === "vitest" || r === "jest";

const PASSES = {
  "ESLint --fix": { linter: "eslint", what: "preset" },
  "Oxlint --fix": { linter: "oxlint", mode: "--fix", what: "preset" },
  "Oxlint --fix-dangerously": {
    linter: "oxlint",
    mode: "--fix-dangerously",
    what: "preset",
  },
  "Biome --write": { linter: "biome", unsafe: false, what: "preset" },
  "Biome --write --unsafe": { linter: "biome", unsafe: true, what: "preset" },
  "strict booleans alone, ESLint --fix": { linter: "eslint", what: "strict" },
  "strict booleans alone, Oxlint --fix": {
    linter: "oxlint",
    mode: "--fix",
    what: "strict",
  },
  "strict booleans alone, Oxlint --fix-dangerously": {
    linter: "oxlint",
    mode: "--fix-dangerously",
    what: "strict",
  },
};

// ── reading a file ─────────────────────────────────────────────────────
const squash = (s) => s.replaceAll(/\s+/gu, " ").trim();
const chainsOf = (sf) => {
  const out = [];
  const visit = (n) => {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === "expect"
    ) {
      const steps = [];
      let x = n;
      while (x.parent) {
        const p = x.parent;
        if (ts.isPropertyAccessExpression(p) && p.expression === x) {
          steps.push(p.name.text);
          x = p;
        } else if (ts.isCallExpression(p) && p.expression === x) {
          steps.push(
            `(${p.arguments.map((a) => squash(a.getText(sf))).join(", ")})`
          );
          x = p;
        } else if (
          ts.isParenthesizedExpression(p) ||
          ts.isNonNullExpression(p)
        ) {
          x = p;
        } else {
          break;
        }
      }
      const last = steps.at(-1) ?? "";
      const called = last.startsWith("(");
      const names = steps.filter((s) => !s.startsWith("("));
      out.push({
        args: called ? last.slice(1, -1) : null,
        awaited: ts.isAwaitExpression(x.parent),
        line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        matcher: names.at(-1) ?? null,
        mods: names.slice(0, -1),
        received: n.arguments[0]
          ? squash(n.arguments.map((a) => a.getText(sf)).join(", "))
          : "",
        start: n.getStart(sf),
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};
const textOf = (c) =>
  `${c.awaited ? "await " : ""}expect(${c.received})${c.mods.map((m) => `.${m}`).join("")}${c.matcher ? `.${c.matcher}` : ""}${c.args === null ? "" : `(${c.args})`}`;
// Which chain each one became. Same number: the same place. Otherwise a longest common
// subsequence on what they are handed, and anything left over is gone or new.
const follow = (a, b) => {
  if (a.length === b.length) {
    return { gone: 0, added: 0, pairs: a.map((c, i) => [c, b[i]]) };
  }
  const k = (c) => c.received;
  const n = a.length;
  const m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      t[i][j] =
        k(a[i]) === k(b[j])
          ? t[i + 1][j + 1] + 1
          : Math.max(t[i + 1][j], t[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (k(a[i]) === k(b[j])) {
      pairs.push([a[i], b[j]]);
      i += 1;
      j += 1;
    } else if (t[i + 1][j] >= t[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return { added: m - pairs.length, gone: n - pairs.length, pairs };
};

// ── what a change does to the check ────────────────────────────────────
const EQUAL = new Set(["toBe", "toEqual", "toStrictEqual"]);
const shape = (c) => {
  const a = c.args ?? "";
  const lit = /^(?:true|false|null|undefined|NaN)$/u.test(a) ? a : "";
  const word = c.matcher === null ? "no matcher" : c.matcher;
  const args =
    c.args === null ? "" : lit ? `(${lit})` : a === "" ? "()" : "(…)";
  const mods = c.mods.map((m) => `${m}.`).join("");
  return `${mods}${word}${args}`;
};
const effectOf = (from, to) => {
  if (textOf(from) === textOf(to)) {
    return null;
  }
  const f = from.matcher;
  const t = to.matcher;
  const bool = (c) =>
    EQUAL.has(c.matcher) && ["true", "false"].includes(c.args);
  if (bool(from) && ["toBeTruthy", "toBeFalsy"].includes(t)) {
    return "looser";
  }
  if (["toBeTruthy", "toBeFalsy"].includes(f) && bool(to)) {
    return "stricter";
  }
  if (["toEqual", "toBe"].includes(f) && t === "toStrictEqual") {
    return f === "toEqual" ? "stricter" : "same";
  }
  // "was called" or "was called once" becomes "was called with no arguments"
  if (!/With$/u.test(f) && /With$/u.test(t) && !to.args) {
    return "asserts something new";
  }
  if (from.args === null && to.args !== null) {
    return "asserts something new";
  }
  if (!from.awaited && to.awaited && from.received === to.received) {
    return "awaited now";
  }
  if (
    f === t &&
    from.args === to.args &&
    from.received === to.received &&
    from.mods.join() === to.mods.join()
  ) {
    return "awaited now";
  }
  return "same check, another matcher";
};
const RUN_CALL = new Set(["test", "it", "describe", "suite"]);
const testCalls = (sf) => {
  const out = [];
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      let c = n.expression;
      const mods = [];
      while (
        ts.isPropertyAccessExpression(c) ||
        ts.isCallExpression(c) ||
        ts.isTaggedTemplateExpression(c)
      ) {
        if (ts.isPropertyAccessExpression(c)) {
          mods.unshift(c.name.text);
          c = c.expression;
        } else if (ts.isCallExpression(c)) {
          c = c.expression;
        } else {
          c = c.tag;
        }
      }
      if (
        ts.isIdentifier(c) &&
        /^(?:[xf]?(?:test|it|describe)|suite)$/u.test(c.text) &&
        n.arguments.length > 0 &&
        !(ts.isCallExpression(n.parent) && n.parent.expression === n)
      ) {
        out.push({
          name: c.text,
          mods: mods.filter((m) =>
            [
              "skip",
              "only",
              "todo",
              "skipIf",
              "runIf",
              "fails",
              "failing",
            ].includes(m)
          ),
          title: squash(n.arguments[0].getText(sf)).slice(0, 80),
        });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};
const skipped = (c) => /^x/u.test(c.name) || c.mods.includes("skip");
const todo = (c) => c.mods.includes("todo");
const focused = (c) => /^f/u.test(c.name) || c.mods.includes("only");
// Names a file uses as a test function without importing or declaring them, and whether it imports
// any test function by name (so it doesn't lean on globals).
const unbound = (sf) => {
  const bound = new Set();
  let explicit = false;
  const bind = (n) => {
    if (
      ts.isImportSpecifier(n) ||
      ts.isImportClause(n) ||
      ts.isNamespaceImport(n)
    ) {
      if (n.name) {
        bound.add(n.name.text);
        explicit ||= RUN_CALL.has(n.name.text);
      }
    }
    if (
      (ts.isVariableDeclaration(n) ||
        ts.isParameter(n) ||
        ts.isFunctionDeclaration(n) ||
        ts.isBindingElement(n)) &&
      n.name &&
      ts.isIdentifier(n.name)
    ) {
      bound.add(n.name.text);
    }
    ts.forEachChild(n, bind);
  };
  bind(sf);
  const used = new Set(testCalls(sf).map((c) => c.name));
  return { explicit, names: [...used].filter((u) => !bound.has(u)) };
};
const broken = (sf) => sf.parseDiagnostics?.length ?? 0;

// ── running a pass ─────────────────────────────────────────────────────
const settle = (cwd, rels, pass) => {
  const read = () => rels.map((r) => readFileSync(join(cwd, r), "utf8"));
  let before = read();
  for (let i = 1; i <= MAX_PASSES; i += 1) {
    pass();
    const after = read();
    if (after.every((t, k) => t === before[k])) {
      return i;
    }
    before = after;
  }
  return MAX_PASSES;
};

const one = async (name) => {
  const root = l.rootOf(name);
  const preset = presetOf(name);
  const runners = new Map(
    l
      .readJson(join(l.OUT_DIR, `files.${name}.json`))
      .files.map((f) => [f.file, f.runner])
  );
  const rels = l.testFiles(name).files;
  const dir = join(l.TMP, "fixes", name);
  rmSync(dir, { force: true, recursive: true });
  const pristine = l.writeMirror(name, rels, join(dir, "pristine"));
  const s = await l.testSettings();
  const typeRows = new Map(
    l
      .readJsonl(join(l.OUT_DIR, `types.${name}.jsonl`))
      .map((r) => [`${r.file}|${r.start}`, r])
  );
  const before = new Map();
  for (const rel of rels) {
    const sf = l.parse(rel, readFileSync(join(pristine, rel), "utf8"));
    before.set(rel, {
      broken: broken(sf),
      chains: chainsOf(sf),
      tests: testCalls(sf),
      unbound: unbound(sf),
    });
  }
  const rows = [];
  const meta = {};
  for (const [label, p] of Object.entries(PASSES)) {
    const cwd = join(dir, "copy");
    rmSync(cwd, { force: true, recursive: true });
    cpSync(pristine, cwd, { recursive: true });
    const cfg = join(dir, "cfg", label.replaceAll(/\W+/gu, "-"));
    mkdirSync(cfg, { recursive: true });
    let passes = 1;
    let crashed = 0;
    let reports = null;
    if (p.linter === "eslint") {
      const e = await l.eslintFor(p.what === "strict" ? "vitest" : preset);
      const rules = p.what === "strict" ? { [STRICT]: "error" } : null;
      const full = l.eslintTestConfig(e, rules);
      const untyped = [{ ...full[0], settings: {} }];
      reports = 0;
      for (const rel of rels) {
        const file = join(cwd, rel);
        const text = readFileSync(file, "utf8");
        let r;
        try {
          r = e.linter.verifyAndFix(text, full, { filename: rel });
        } catch {
          // prefer-comparison-matcher ends the run without type information
          crashed += 1;
          r = e.linter.verifyAndFix(text, untyped, { filename: rel });
        }
        if (p.what === "strict") {
          reports += e.linter
            .verify(text, full, { filename: rel })
            .filter((m) => m.ruleId === STRICT).length;
        }
        if (r.fixed) {
          writeFileSync(file, r.output);
        }
      }
    } else if (p.linter === "oxlint") {
      const rules =
        p.what === "strict"
          ? { [STRICT]: "error" }
          : Object.fromEntries(
              Object.entries(s[preset].oxlint.rules).filter(([k]) =>
                k.startsWith(`${preset}/`)
              )
            );
      const plugins = [p.what === "strict" ? "vitest" : preset];
      const configFile = l.writeOxlintRuleConfig(cfg, rules, { plugins });
      if (p.what === "strict") {
        reports = l
          .runOxlint({ configFile, cwd, files: rels })
          .diagnostics.filter((d) => d.rule === STRICT).length;
      }
      passes = settle(cwd, rels, () =>
        l.oxlintFix({ configFile, cwd, files: rels, mode: p.mode })
      );
    } else {
      const byGroup = {};
      for (const [r, { group, setting }] of Object.entries(s[preset].biome)) {
        (byGroup[group] ??= {})[r] = setting;
      }
      l.writeBiomeConfig(cfg, byGroup);
      l.biomeFix({ configDir: cfg, cwd, files: rels, unsafe: p.unsafe });
    }
    meta[label] = { crashed, passes, reports };
    for (const rel of rels) {
      const text = readFileSync(join(cwd, rel), "utf8");
      const was = before.get(rel);
      const orig = readFileSync(join(pristine, rel), "utf8");
      const row = { file: rel, label, repo: name, runner: runners.get(rel) };
      if (text === orig) {
        continue;
      }
      const sf = l.parse(rel, text);
      const { added, gone, pairs } = follow(was.chains, chainsOf(sf));
      const changes = [];
      for (const [a, b] of pairs) {
        const effect = effectOf(a, b);
        if (effect) {
          const t = typeRows.get(`${rel}|${a.start}`);
          changes.push({
            after: textOf(b).slice(0, 200),
            before: textOf(a).slice(0, 200),
            effect,
            from: shape(a),
            line: a.line,
            to: shape(b),
            ...(["looser", "stricter"].includes(effect) && t
              ? { cls: t.cls, how: t.from, parts: t.parts }
              : {}),
          });
        }
      }
      const tests = testCalls(sf);
      const u = unbound(sf);
      const count = (list, f) => list.filter(f).length;
      Object.assign(row, {
        added,
        changes,
        gone,
        newlyBroken: broken(sf) > 0 && was.broken === 0,
        // `it` used where the file imports `test` by name and never `it`
        newlyUnbound: was.unbound.explicit
          ? u.names.filter((x) => !was.unbound.names.includes(x))
          : [],
        renamed: Math.max(
          0,
          count(tests, (c) => c.name === "it") -
            count(was.tests, (c) => c.name === "it")
        ),
        renamedBack: Math.max(
          0,
          count(tests, (c) => c.name === "test") -
            count(was.tests, (c) => c.name === "test")
        ),
        unfocused: count(was.tests, focused) - count(tests, focused),
        // `it.skip("…", () => {})` turned into `it.todo("…")` still doesn't run
        madeTodo: Math.max(0, count(tests, todo) - count(was.tests, todo)),
        unskipped:
          count(was.tests, (c) => skipped(c) || todo(c)) -
          count(tests, (c) => skipped(c) || todo(c)),
      });
      rows.push(row);
    }
  }
  l.writeJsonl(join(l.OUT_DIR, `fixes.${name}.jsonl`), rows);
  l.writeJson(join(l.OUT_DIR, `fixes-meta.${name}.json`), {
    files: rels.length,
    meta,
    preset,
  });
  rmSync(join(dir, "copy"), { force: true, recursive: true });
  console.log(name, rows.length, JSON.stringify(meta));
};

module.exports = {
  PASSES,
  chainsOf,
  effectOf,
  follow,
  shape,
  testCalls,
  textOf,
  unbound,
};

const summarize = () => {
  const rows = l.EXTERNAL.flatMap((r) =>
    l.readJsonl(join(l.OUT_DIR, `fixes.${r}.jsonl`))
  );
  // the declared types as ta-types.cjs has them now, so it can be rerun without the fixes
  const typed = new Map();
  for (const r of l.EXTERNAL) {
    for (const t of l.readJsonl(join(l.OUT_DIR, `types.${r}.jsonl`))) {
      const k = `${r}|${t.file}|${t.line}`;
      typed.set(k, [...(typed.get(k) ?? []), t]);
    }
  }
  const flat = (x) => x.replaceAll(/[\s,]+/gu, "");
  for (const r of rows) {
    for (const c of r.changes) {
      const t = (typed.get(`${r.repo}|${r.file}|${c.line}`) ?? []).find((x) =>
        flat(c.before).startsWith(`expect(${flat(x.received).slice(0, 60)}`)
      );
      if (t && ["looser", "stricter"].includes(c.effect)) {
        Object.assign(c, { cls: t.cls, how: t.from, parts: t.parts });
      }
    }
  }
  const metas = Object.fromEntries(
    l.EXTERNAL.map((r) => [
      r,
      l.readJson(join(l.OUT_DIR, `fixes-meta.${r}.json`)),
    ])
  );
  const describe = (list, label) => {
    const changes = list.flatMap((r) =>
      r.changes.map((c) => ({ ...c, file: r.file, repo: r.repo }))
    );
    const by = (e) => changes.filter((c) => c.effect === e);
    const transitions = Object.entries(
      l.countBy(changes, (c) => `${c.from} → ${c.to}`)
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40);
    const typed = (e) => ({
      total: by(e).length,
      received: l.countBy(by(e), (c) =>
        /\.(?:resolves|rejects)\./u.test(c.before)
          ? "awaited with resolves or rejects"
          : c.cls
            ? `${c.cls} (${c.how === "type" ? "declared" : c.how === "syntax" ? "from the expression" : "can't tell"})`
            : "outside the typed files"
      ),
      class: l.countBy(by(e), (c) =>
        /\.(?:resolves|rejects)\./u.test(c.before)
          ? "awaited with resolves or rejects"
          : (c.cls ?? "outside the typed files")
      ),
    });
    return {
      filesChanged: list.length,
      assertionsChanged: changes.length,
      looser: typed("looser"),
      stricter: typed("stricter"),
      "stricter, from toEqual": changes.filter(
        (c) => c.effect === "stricter" && /toEqual/u.test(c.from)
      ).length,
      "asserts something new": by("asserts something new").length,
      "awaited now": by("awaited now").length,
      "same check, another matcher": by("same check, another matcher").length,
      "assertions merged or dropped": l.sum(list, (r) => r.gone),
      "assertions added": l.sum(list, (r) => r.added),
      "tests un-skipped": l.sum(list, (r) => Math.max(0, r.unskipped)),
      "empty tests made todo": l.sum(list, (r) => r.madeTodo),
      "tests un-focused": l.sum(list, (r) => Math.max(0, r.unfocused)),
      "files with `it` left unimported": list.filter(
        (r) => r.newlyUnbound.length > 0
      ).length,
      "files that no longer parse": list.filter((r) => r.newlyBroken).length,
      transitions: Object.fromEntries(transitions),
      label,
    };
  };
  const out = {
    generated: l.GENERATED,
    presets: "Ultracite's presets at 8881828c",
    presetOf: Object.fromEntries(l.EXTERNAL.map((r) => [r, presetOf(r)])),
    files: {},
    passes: {},
  };
  for (const r of l.EXTERNAL) {
    const f = l.readJson(join(l.OUT_DIR, `files.${r}.json`)).files;
    out.files[r] = {
      all: f.length,
      "vitest and jest": f.filter((x) => native(x.runner)).length,
    };
  }
  for (const label of Object.keys(PASSES)) {
    const mine = rows.filter((r) => r.label === label);
    out.passes[label] = {
      "vitest and jest": describe(
        mine.filter((r) => native(r.runner)),
        label
      ),
      "other runners": describe(
        mine.filter((r) => !native(r.runner)),
        label
      ),
      // the Jest presets don't have the strict rule, so what it does there is what it would do
      "repos on the Vitest preset":
        PASSES[label].what === "strict"
          ? describe(
              mine.filter(
                (r) => native(r.runner) && presetOf(r.repo) === "vitest"
              ),
              label
            ).stricter
          : undefined,
      reports:
        PASSES[label].what === "strict"
          ? l.sum(Object.values(metas), (m) => m.meta[label].reports)
          : undefined,
      "files ESLint stopped on": l.sum(
        Object.values(metas),
        (m) => m.meta[label].crashed
      ),
      perRepo: Object.fromEntries(
        l.EXTERNAL.map((r) => {
          const d = describe(
            mine.filter((x) => x.repo === r && native(x.runner)),
            label
          );
          return [
            r,
            {
              filesChanged: d.filesChanged,
              looser: d.looser.total,
              stricter: d.stricter.total,
              "asserts something new": d["asserts something new"],
              "awaited now": d["awaited now"],
              "tests un-skipped": d["tests un-skipped"],
              "files with `it` left unimported":
                d["files with `it` left unimported"],
              "strict booleans": d.stricter.total - d["stricter, from toEqual"],
              ...(PASSES[label].what === "strict"
                ? { received: d.stricter.class }
                : {}),
            },
          ];
        })
      ),
    };
  }
  l.writeJson(join(l.RESULTS_DIR, "fixes.json"), out);
  for (const [label, p] of Object.entries(out.passes)) {
    const { transitions, ...rest } = p["vitest and jest"];
    console.log(
      `\n== ${label} ${p.reports ?? ""}`,
      JSON.stringify(rest),
      "\n",
      JSON.stringify(transitions).slice(0, 1200)
    );
  }
};

const main = async () => {
  const w = l.arg("worker", null);
  if (w) {
    await one(w);
    return;
  }
  if (!l.flag("summarize")) {
    const queue = [...l.selectedRepos(l.EXTERNAL)];
    const next = async () => {
      const name = queue.shift();
      if (!name) {
        return;
      }
      await new Promise((res, rej) => {
        spawn(process.execPath, [__filename, "--worker", name], {
          stdio: ["ignore", "inherit", "inherit"],
        }).on("exit", (c) =>
          c === 0 ? res() : rej(new Error(`${name} exited ${c}`))
        );
      });
      await next();
    };
    await Promise.all(Array.from({ length: Number(l.arg("jobs", 3)) }, next));
  }
  if (l.selectedRepos(l.EXTERNAL).length === l.EXTERNAL.length) {
    summarize();
  }
};
if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
