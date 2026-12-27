// Items 3 and 4, the part TypeScript can answer.
//
// For every loose comparison with `null` in source, with each repo's own tsconfig (swe-types.cjs):
//   - what the operand's declared type can be at that point: null, undefined, both, neither, or
//     any, unknown or unresolved;
//   - whether the compiler accepts the file with that one comparison made strict, and which new
//     errors it gives if not;
//   - whether typescript-eslint's `no-unnecessary-condition` or `strict-boolean-expressions` says
//     anything new about that file.
// Then the whole program once more with every such comparison made strict together, for errors that
// only show in another file.
//
// Also, for the strict checks that ask about one empty value, whether the type holds the other one
// as well; and for every truthiness test, whether the type can be missing and whether it can also be
// 0, "" or false.
//
// Nothing is installed in the clones, so types from packages that aren't in them don't resolve:
// `resolution` counts the imports, and those operands are "unresolved".
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-types.cjs [--jobs 4] [--summarize]
// Writes results/loose-equality/types.json and out/loose-equality/type-rows.jsonl
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const l = require("./leq-lib.cjs");
const types = require("./swe-types.cjs");

const { ts } = l;
const F = ts.TypeFlags;
const RULES = ["no-unnecessary-condition", "strict-boolean-expressions"];

const describeType = (checker, type) => {
  const out = { any: false, falsy: [], null: false, undefined: false };
  const seen = new Set();
  const visit = (t) => {
    if (seen.has(t)) {
      return;
    }
    seen.add(t);
    if (t.flags & F.Any) {
      out.any = t.intrinsicName === "error" ? "unresolved" : "any";
      return;
    }
    if (t.flags & F.Unknown) {
      out.any = "unknown";
      return;
    }
    if (t.isUnion()) {
      t.types.forEach(visit);
      return;
    }
    if (
      t.flags &
      (F.TypeParameter | F.IndexedAccess | F.Conditional | F.Substitution)
    ) {
      const c = checker.getBaseConstraintOfType(t);
      if (!c || c === t) {
        out.any ||= "generic";
      } else {
        visit(c);
      }
      return;
    }
    if (t.flags & F.Null) {
      out.null = true;
    } else if (t.flags & (F.Undefined | F.Void)) {
      out.undefined = true;
    } else if (
      t.flags & (F.Number | F.BigInt) ||
      (t.flags & F.NumberLiteral && t.value === 0) ||
      t.flags & F.Enum
    ) {
      out.falsy.push("0");
    } else if (
      t.flags & (F.String | F.TemplateLiteral) ||
      (t.flags & F.StringLiteral && t.value === "")
    ) {
      out.falsy.push('""');
    } else if (t.flags & F.BooleanLiteral && t.intrinsicName === "false") {
      out.falsy.push("false");
    }
  };
  visit(type);
  out.falsy = [...new Set(out.falsy)].sort();
  return out;
};
const nullishClass = (d) =>
  d.any
    ? d.any
    : d.null && d.undefined
      ? "both"
      : d.null
        ? "null only"
        : d.undefined
          ? "undefined only"
          : "neither";
const nodeAt = (sf, start, end, test) => {
  let hit = null;
  const visit = (n) => {
    if (hit || n.end < start || n.getStart(sf) > start) {
      return;
    }
    if (n.getStart(sf) === start && n.end === end && test(n)) {
      hit = n;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return hit;
};
const operandOf = (n) => {
  const empty = (x) => ["null", "undefined"].includes(l.operandKind(x));
  return empty(n.right) ? n.left : empty(n.left) ? n.right : null;
};
const strictText = (text, c) =>
  `${text.slice(0, c.opAt)}${c.op}=${text.slice(c.opAt + 2)}`;

// typescript-eslint over one file of a program that already exists
let lintParts = null;
const typedLint = (root, file, text, program) => {
  lintParts ??= {
    linter: new (l.fromCli("eslint").Linter)({ configType: "flat", cwd: root }),
    parser: l.fromCli("@typescript-eslint/parser"),
    plugin: l.fromCli("@typescript-eslint/eslint-plugin"),
  };
  const { linter, parser, plugin } = lintParts;
  return linter
    .verify(
      text,
      [
        {
          files: ["**/*.{ts,tsx,mts,cts}"],
          languageOptions: { parser, parserOptions: { programs: [program] } },
          linterOptions: {
            noInlineConfig: true,
            reportUnusedDisableDirectives: "off",
          },
          plugins: { "@typescript-eslint": plugin },
          rules: Object.fromEntries(
            RULES.map((r) => [`@typescript-eslint/${r}`, "error"])
          ),
        },
      ],
      { filename: file }
    )
    .map((m) => ({
      column: m.column,
      line: m.line,
      message: m.message,
      messageId: m.messageId,
      rule: m.ruleId?.replace("@typescript-eslint/", "") ?? "fatal",
    }));
};
const fresh = (before, after, key) => {
  const left = new Map();
  for (const x of before) {
    left.set(key(x), (left.get(key(x)) ?? 0) + 1);
  }
  return after.filter((x) => {
    const n = left.get(key(x)) ?? 0;
    if (n > 0) {
      left.set(key(x), n - 1);
      return false;
    }
    return true;
  });
};

const partOf = (name) => join(l.OUT_DIR, "type-parts", `${name}.json`);
const worker = async (name) => {
  const root = l.rootOf(name);
  const cfg = types.tsconfigOptions(name);
  const built = types.buildProgram(name);
  const { host, options, program } = built;
  // read now: every program built below resolves the missing imports again
  const resolution = built.resolution();
  const checker = program.getTypeChecker();
  const rootNames = program.getRootFileNames();
  const files = l.filesOf(name).filter((f) => f.group === "source");
  const flags = {
    noUncheckedIndexedAccess: Boolean(options.noUncheckedIndexedAccess),
    strict: options.strict ?? null,
    strictNullChecks: ts.getStrictOptionValue(options, "strictNullChecks"),
  };
  const sites = [];
  const strictSites = [];
  const truthy = [];
  const inventories = new Map();
  for (const { rel } of files) {
    const abs = join(root, rel);
    const sf = program.getSourceFile(abs);
    if (!sf) {
      continue;
    }
    const inv = l.inventoryText(rel, sf.text);
    inventories.set(rel, inv);
    for (const c of inv.comparisons) {
      const isNull = l.isLoose(c.op) && c.cls === "null";
      const one =
        !l.isLoose(c.op) && (c.ask === "null" || c.ask === "undefined");
      if (!isNull && !one) {
        continue;
      }
      const n = nodeAt(sf, c.start, c.end, (x) => l.isEq(x));
      const operand = n && operandOf(n);
      if (!operand) {
        continue;
      }
      const t = checker.getTypeAtLocation(operand);
      const d = describeType(checker, t);
      const row = {
        ask: c.ask ?? null,
        cls: nullishClass(d),
        end: c.end,
        falsy: d.falsy,
        file: rel,
        form: c.form,
        left: c.left.slice(0, 160),
        line: c.line,
        op: c.op,
        opAt: c.opAt,
        paired: c.pair !== undefined,
        repo: name,
        right: c.right.slice(0, 160),
        start: c.start,
        type: checker.typeToString(t).slice(0, 160),
      };
      (isNull ? sites : strictSites).push(row);
    }
    for (const x of inv.truthy) {
      const n = nodeAt(sf, x.start, x.end, ts.isExpression);
      if (n) {
        const d = describeType(checker, checker.getTypeAtLocation(n));
        truthy.push({ cls: nullishClass(d), falsy: d.falsy, how: x.how });
      }
    }
  }
  // one comparison at a time
  const diag = (p, sf) =>
    [...p.getSyntacticDiagnostics(sf), ...p.getSemanticDiagnostics(sf)].map(
      (d) => ({
        code: d.code,
        line: sf.getLineAndCharacterOfPosition(d.start ?? 0).line + 1,
        message: ts
          .flattenDiagnosticMessageText(d.messageText, " ")
          .slice(0, 300),
      })
    );
  // By code and line, not message: the edit keeps every line where it was, and the order a union's
  // members print in isn't stable from one program to the next.
  const dKey = (d) => `${d.code}|${d.line}`;
  // parsed the way the program parsed the original, so a file keeps its module format
  const reparse = (sf, text) =>
    ts.createSourceFile(
      sf.fileName,
      text,
      {
        impliedNodeFormat: sf.impliedNodeFormat,
        languageVersion: options.target ?? ts.ScriptTarget.ES2022,
        setExternalModuleIndicator: ts.getSetExternalModuleIndicator?.(options),
      },
      true
    );
  const mKey = (m) => `${m.rule}|${m.line}|${m.column}|${m.messageId}`;
  const baseline = new Map();
  const swapped = new Map();
  const getSourceFile = host.getSourceFile.bind(host);
  const swapHost = {
    ...host,
    getSourceFile: (f, ...rest) =>
      swapped.get(resolve(f)) ??
      program.getSourceFile(f) ??
      getSourceFile(f, ...rest),
  };
  for (const s of sites) {
    const abs = resolve(join(root, s.file));
    const sf = program.getSourceFile(abs);
    if (!baseline.has(abs)) {
      // the same file through the same path, so that only the edit can differ
      swapped.clear();
      swapped.set(abs, reparse(sf, sf.text));
      const same = ts.createProgram({
        host: swapHost,
        oldProgram: program,
        options,
        rootNames,
      });
      baseline.set(abs, {
        diagnostics: diag(same, same.getSourceFile(abs)),
        lint: typedLint(root, abs, sf.text, same),
      });
    }
    const text = strictText(sf.text, s);
    swapped.clear();
    swapped.set(abs, reparse(sf, text));
    const p = ts.createProgram({
      host: swapHost,
      oldProgram: program,
      options,
      rootNames,
    });
    const now = p.getSourceFile(abs);
    const base = baseline.get(abs);
    s.newErrors = fresh(base.diagnostics, diag(p, now), dKey);
    const lint = typedLint(root, abs, text, p);
    s.newLint = fresh(base.lint, lint, (m) =>
      m.line === s.line ? `${m.rule}|${m.line}|${m.messageId}` : mKey(m)
    );
    s.goneLint = fresh(lint, base.lint, mKey).length;
    s.lintAtSiteBefore = base.lint
      .filter((m) => m.line === s.line)
      .map((m) => m.rule);
  }
  // all of them together, over the whole program
  let together = null;
  if (sites.length > 0) {
    swapped.clear();
    for (const [file, mine] of Map.groupBy(sites, (s) => s.file)) {
      const abs = resolve(join(root, file));
      const sf = program.getSourceFile(abs);
      let { text } = sf;
      for (const s of [...mine].sort((a, b) => b.opAt - a.opAt)) {
        text = strictText(text, s);
      }
      swapped.set(abs, reparse(sf, text));
    }
    const p = ts.createProgram({
      host: swapHost,
      oldProgram: program,
      options,
      rootNames,
    });
    const unedited = new Map();
    for (const file of new Set(sites.map((s) => s.file))) {
      const abs = resolve(join(root, file));
      const sf = program.getSourceFile(abs);
      unedited.set(abs, reparse(sf, sf.text));
    }
    const after = types.diagnosticsOf({ program: p, root });
    swapped.clear();
    for (const [abs, sf] of unedited) {
      swapped.set(abs, sf);
    }
    const q = ts.createProgram({
      host: swapHost,
      oldProgram: program,
      options,
      rootNames,
    });
    const added = fresh(
      types.diagnosticsOf({ program: q, root }),
      after,
      (d) => `${d.file}|${d.code}|${d.line}`
    );
    const changed = new Set(sites.map((s) => s.file));
    together = {
      newErrors: added.length,
      byCode: l.countBy(added, (d) => d.code),
      inFilesNotChanged: added
        .filter((d) => !changed.has(d.file))
        .map((d) => ({
          code: d.code,
          file: d.file,
          line: d.line,
          message: d.message.slice(0, 200),
        })),
    };
  }
  const lintTotals = {};
  // what the rule says about the code as it is: every source file
  for (const { rel } of files) {
    const abs = resolve(join(root, rel));
    const sf = program.getSourceFile(abs);
    if (!sf || !/\.[cm]?tsx?$/u.test(rel)) {
      continue;
    }
    const lint =
      baseline.get(abs)?.lint ?? typedLint(root, abs, sf.text, program);
    for (const m of lint) {
      const k = `${m.rule}|${m.messageId ?? m.message.slice(0, 80)}`;
      lintTotals[k] = (lintTotals[k] ?? 0) + 1;
    }
  }
  l.writeJson(partOf(name), {
    baseFrom: built.baseFrom,
    config: types.TSCONFIG[name],
    filesInProgram: inventories.size,
    filesMeasured: files.length,
    flags,
    lintTotals,
    missingBase: built.missingBase,
    rawStrict: cfg.raw?.compilerOptions?.strict ?? null,
    resolution,
    sites,
    strictSites,
    together,
    truthy: l.countBy(truthy, (t) =>
      [t.how, t.cls, t.falsy.join(",")].join("\t")
    ),
  });
  console.log(
    name,
    sites.length,
    JSON.stringify(flags),
    JSON.stringify(resolution)
  );
};

const RESULT = [
  "same",
  "misses undefined",
  "never true",
  "no empty value in the type",
  "unknown",
];
const resultOf = (s) =>
  ({
    "null only": RESULT[0],
    both: RESULT[1],
    "undefined only": RESULT[2],
    neither: RESULT[3],
  })[s.cls] ?? RESULT[4];
const summarize = () => {
  const names = l.ALL.filter((n) => l.readJson(partOf(n)));
  const parts = Object.fromEntries(
    names.map((n) => [n, l.readJson(partOf(n))])
  );
  const rows = names.flatMap((n) => parts[n].sites);
  for (const s of rows) {
    s.result = resultOf(s);
    s.changes = s.cls === "both" || s.cls === "undefined only";
    s.tsc = s.newErrors.length > 0;
    s.rule = s.newLint.some((m) => m.rule === "no-unnecessary-condition");
    s.strictBoolean = s.newLint.some(
      (m) => m.rule === "strict-boolean-expressions"
    );
  }
  const outcome = (mine) => {
    const n = mine.length;
    const tsc = mine.filter((s) => s.tsc);
    const rule = mine.filter((s) => !s.tsc && s.rule);
    const nothing = mine.filter((s) => !s.tsc && !s.rule);
    return {
      sites: n,
      tscRejects: tsc.length,
      tscShare: l.pct(tsc.length, n),
      ruleCatches: rule.length,
      ruleShare: l.pct(rule.length, n),
      nothing: nothing.length,
      nothingShare: l.pct(nothing.length, n),
      strictBooleanAmongAccepted: mine.filter((s) => !s.tsc && s.strictBoolean)
        .length,
      ruleAmongAll: mine.filter((s) => s.rule).length,
    };
  };
  const describe = (mine) => ({
    sites: mine.length,
    byType: Object.fromEntries(
      [
        "both",
        "null only",
        "undefined only",
        "neither",
        "any",
        "unknown",
        "unresolved",
        "generic",
      ].map((k) => [k, mine.filter((s) => s.cls === k).length])
    ),
    result: Object.fromEntries(
      RESULT.map((k) => [k, mine.filter((s) => s.result === k).length])
    ),
    resultShare: Object.fromEntries(
      RESULT.map((k) => [
        k,
        l.pct(mine.filter((s) => s.result === k).length, mine.length),
      ])
    ),
    changesByDeclaredType: outcome(mine.filter((s) => s.changes)),
    missesUndefined: outcome(mine.filter((s) => s.cls === "both")),
    neverTrue: outcome(mine.filter((s) => s.cls === "undefined only")),
    otherSites: outcome(mine.filter((s) => !s.changes)),
    acceptedByForm: Object.fromEntries(
      l.FORMS.map((f) => {
        const x = mine.filter((s) => s.changes && s.form === f);
        return [
          f,
          { sites: x.length, accepted: x.filter((s) => !s.tsc).length },
        ];
      })
    ),
    falsyValueToo: {
      changes: mine.filter((s) => s.falsy.length > 0).length,
      byValue: l.countBy(
        mine.flatMap((s) => s.falsy),
        (v) => v
      ),
    },
  });
  const external = rows.filter((s) => l.EXTERNAL.includes(s.repo));
  const strictRepos = l.EXTERNAL.filter(
    (n) => parts[n]?.flags.strictNullChecks
  );
  const strictSites = names
    .filter((n) => l.EXTERNAL.includes(n))
    .flatMap((n) => parts[n].strictSites);
  const alone = (ask) => strictSites.filter((s) => s.ask === ask && !s.paired);
  const truthy = {};
  for (const n of names.filter((x) => l.EXTERNAL.includes(x))) {
    for (const [k, v] of Object.entries(parts[n].truthy)) {
      truthy[k] = (truthy[k] ?? 0) + v;
    }
  }
  const missing = new Set(["both", "null only", "undefined only"]);
  const tests = Object.entries(truthy).map(([k, n]) => {
    const [how, cls, falsy] = k.split("\t");
    return { cls, falsy: falsy ? falsy.split(",") : [], how, n };
  });
  const count = (f) => l.sum(tests.filter(f), (t) => t.n);
  const truthiness = {
    tests: count(() => true),
    typeKnown: count((t) => missing.has(t.cls) || t.cls === "neither"),
    canBeMissing: count((t) => missing.has(t.cls)),
    canBeMissingOrZeroOrEmpty: count(
      (t) => missing.has(t.cls) && t.falsy.some((v) => v !== "false")
    ),
    canBeMissingOrFalse: count(
      (t) => missing.has(t.cls) && t.falsy.includes("false")
    ),
    canBeMissingByForm: Object.fromEntries(
      [...new Set(tests.map((t) => t.how))].map((how) => [
        how,
        count((t) => t.how === how && missing.has(t.cls)),
      ])
    ),
  };
  l.writeJson(join(l.RESULTS_DIR, "types.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Source files only. `changesByDeclaredType` holds the sites whose type includes undefined, so `=== null` would give another answer. tscRejects: the compiler gives the file a new error with that one comparison made strict. ruleCatches: it doesn't, and typescript-eslint's no-unnecessary-condition reports something new. nothing: neither.",
    pooled: describe(external),
    changing: external
      .filter((s) => s.changes)
      .map((s) => ({
        repo: s.repo,
        file: s.file,
        line: s.line,
        code: `${l.flat(s.left)} ${s.op} ${l.flat(s.right)}`,
        type: s.type,
        caughtBy: s.tsc
          ? "TypeScript"
          : s.rule
            ? "no-unnecessary-condition"
            : null,
        errors: s.newErrors.map((e) => e.code ?? e),
      })),
    strictReposOnly: describe(
      external.filter((s) => strictRepos.includes(s.repo))
    ),
    perRepo: Object.fromEntries(
      names.map((n) => [
        n,
        {
          sha: l.shaOf(n),
          config: parts[n].config,
          missingBase: parts[n].missingBase,
          flags: parts[n].flags,
          resolution: parts[n].resolution,
          together: parts[n].together,
          lintTotals: parts[n].lintTotals,
          ...describe(rows.filter((s) => s.repo === n)),
        },
      ])
    ),
    notStrict: l.EXTERNAL.filter(
      (n) => parts[n] && !parts[n].flags.strictNullChecks
    ),
    strictChecksThatMissTheOther: {
      note: "`=== null` and `=== undefined` on their own, by whether the declared type also holds the other empty value",
      null: l.countBy(alone("null"), (s) => s.cls),
      undefined: l.countBy(alone("undefined"), (s) => s.cls),
      rows: [...alone("null"), ...alone("undefined")]
        .filter((s) => s.cls === "both")
        .map(({ repo, file, line, left, op, right, type }) => ({
          repo,
          file,
          line,
          code: `${left} ${op} ${right}`,
          type,
        })),
    },
    truthiness,
    errorCodes: l.countBy(
      external
        .filter((s) => s.changes)
        .flatMap((s) => [...new Set(s.newErrors.map((e) => e.code))]),
      (c) => c
    ),
  });
  l.writeJsonl(join(l.OUT_DIR, "type-rows.jsonl"), rows);
  const show = describe(external);
  console.log(JSON.stringify(show, null, 1));
};

const main = async () => {
  const one = l.arg("worker", null);
  if (one) {
    await worker(one);
    return;
  }
  if (!l.flag("summarize")) {
    const queue = [...l.selectedRepos()].sort(
      (a, b) =>
        ["supabase", "next.js", "excalidraw", "react-aria"].includes(b) -
        ["supabase", "next.js", "excalidraw", "react-aria"].includes(a)
    );
    const next = () => {
      const name = queue.shift();
      if (!name) {
        return Promise.resolve();
      }
      return new Promise((done, fail) => {
        spawn(
          process.execPath,
          ["--max-old-space-size=6144", __filename, "--worker", name],
          {
            stdio: ["ignore", "inherit", "inherit"],
          }
        ).on("exit", (code) =>
          code === 0 ? done(next()) : fail(new Error(`${name}: exit ${code}`))
        );
      });
    };
    await Promise.all(
      Array.from({ length: Number(l.arg("jobs", "4")) }, () => next())
    );
  }
  summarize();
};
main();
