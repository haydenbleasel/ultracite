// The third step of leq-history.cjs: joins the labels to the reading list, works out how long each
// confirmed bug's line had been there, runs the rules on the reduced bugs in
// calibration/loose-equality/history/, and writes results/loose-equality/history.json.
"use strict";

const {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

process.env.OXLINT_TSGOLINT_PATH ??= join(l.CLI, "node_modules/.bin/tsgolint");
const { ts } = l;
const LABELS = l.readJson(join(l.RESULTS_DIR, "history-labels.json"));
const SCAN = l.readJson(join(l.RESULTS_DIR, "history-scan.json"));
const LIST = l.readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"));
const REDUCED = join(l.CALIBRATION_DIR, "history");
const gitDir = (name) => join(l.HISTORY_DIR, `${name}.git`);
const SLUG = {
  "next.js": "vercel/next.js",
  vscode: "microsoft/vscode",
  zod: "colinhacks/zod",
  hono: "honojs/hono",
  trpc: "trpc/trpc",
  vite: "vitejs/vite",
  astro: "withastro/astro",
  excalidraw: "excalidraw/excalidraw",
};
const DAY = 86_400_000;

// ── how long the line had been there ────────────────────────────────────
// Two answers: the commit `git blame -w -M` gives for the line in the version before the fix, and
// the first mainline commit in which the needle appears in that file (`git log -S`). A move to
// another file starts both over, so the older of the two is a lower bound.
const ageOf = (c, label) => {
  if (!label.needle || ["next.js", "vscode"].includes(c.repo)) {
    return null;
  }
  const dir = gitDir(c.repo);
  const parent = `${c.sha}^1`;
  const text = l.git(dir, ["show", `${parent}:${label.file}`]);
  const line = text.split("\n").findIndex((x) => x.includes(label.needle)) + 1;
  if (line === 0) {
    throw new Error(`${label.id}: needle not found in ${label.file}`);
  }
  const blame = l.git(dir, [
    "blame",
    "-w",
    "-M",
    "-l",
    "--porcelain",
    "-L",
    `${line},${line}`,
    parent,
    "--",
    label.file,
  ]);
  const sha = blame.slice(0, 40);
  const blamed = new Date(
    l.git(dir, ["show", "-s", "--format=%cI", sha]).trim()
  );
  const first = l
    .git(dir, [
      "log",
      "--first-parent",
      "--diff-merges=first-parent",
      "--reverse",
      "--format=%H %cI",
      "-s",
      `-S${label.needle}`,
      parent,
      "--",
      label.file,
    ])
    .trim()
    .split("\n")
    .filter(Boolean)[0];
  const [pickSha, pickDate] = first ? first.split(" ") : [null, null];
  const start =
    pickDate && new Date(pickDate) < blamed
      ? { date: pickDate, sha: pickSha }
      : { date: blamed.toISOString(), sha };
  return {
    days: Math.round((new Date(c.date) - new Date(start.date)) / DAY),
    introducedIn: start.sha.slice(0, 10),
    introducedOn: start.date.slice(0, 10),
    line,
  };
};

// ── which rule would have reported it ───────────────────────────────────
const RULES = {
  eqeqeq: "eqeqeq",
  "no-eq-null": "no-eq-null",
  "no-unnecessary-condition": "@typescript-eslint/no-unnecessary-condition",
  "prefer-nullish-coalescing": "@typescript-eslint/prefer-nullish-coalescing",
  "strict-boolean-expressions": "@typescript-eslint/strict-boolean-expressions",
};
const runRules = () => {
  const dir = join(l.TMP, "history-reduced");
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  const files = readdirSync(REDUCED).filter((f) => f.endsWith(".ts"));
  for (const f of files) {
    copyFileSync(join(REDUCED, f), join(dir, f));
  }
  const compilerOptions = {
    lib: ["ES2023", "DOM"],
    module: "preserve",
    moduleResolution: "bundler",
    noEmit: true,
    strict: true,
    target: "es2023",
    types: [],
  };
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({ compilerOptions, include: ["*.ts"] })
  );
  const program = ts.createProgram(
    files.map((f) => join(dir, f)),
    ts.convertCompilerOptionsFromJson(compilerOptions, dir).options
  );
  const errors = ts
    .getPreEmitDiagnostics(program)
    .map(
      (d) =>
        `${d.file?.fileName.split("/").pop()}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`
    );
  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  const linter = new (l.fromCli("eslint").Linter)({
    configType: "flat",
    cwd: dir,
  });
  const out = {};
  for (const f of files) {
    const text = readFileSync(join(dir, f), "utf8");
    out[f.replace(".ts", "")] = {
      eslint: linter
        .verify(
          text,
          [
            {
              files: ["**/*.ts"],
              languageOptions: {
                parser: l.fromCli("@typescript-eslint/parser"),
                parserOptions: { programs: [program] },
              },
              plugins: {
                "@typescript-eslint": l.fromCli(
                  "@typescript-eslint/eslint-plugin"
                ),
              },
              rules: Object.fromEntries(
                Object.values(RULES).map((r) => [r, "error"])
              ),
            },
          ],
          { filename: join(dir, f) }
        )
        .map((m) => m.ruleId?.replace("@typescript-eslint/", "") ?? m.message),
      oxlint: [],
    };
  }
  const configFile = join(dir, "oxlint.json");
  writeFileSync(
    configFile,
    JSON.stringify({
      categories: { correctness: "off" },
      options: { typeAware: true },
      plugins: ["typescript"],
      rules: Object.fromEntries(
        Object.keys(RULES).map((r) => [
          r.startsWith("eq") || r === "no-eq-null" ? r : `typescript/${r}`,
          "error",
        ])
      ),
    })
  );
  for (const d of l.runOxlint({
    configFile,
    cwd: dir,
    extra: ["--type-aware"],
    files,
  }).diagnostics) {
    out[d.file.replace(".ts", "")]?.oxlint.push(
      d.rule.replace("typescript/", "")
    );
  }
  rmSync(dir, { force: true, recursive: true });
  for (const v of Object.values(out)) {
    v.eslint = [...new Set(v.eslint)].sort();
    v.oxlint = [...new Set(v.oxlint)].sort();
  }
  return out;
};

const main = () => {
  const reports = runRules();
  const byId = new Map(LIST.map((c) => [c.id, c]));
  const bugs = LABELS.labels.map((label) => {
    const c = byId.get(label.id);
    return {
      id: label.id,
      verdict: label.verdict,
      kinds: label.kinds,
      list: c.list,
      repo: c.repo,
      subject: c.subject,
      fixed: c.date.slice(0, 10),
      link: `https://github.com/${SLUG[c.repo]}/commit/${c.sha}`,
      value: label.value,
      saw: label.saw,
      ...(label.note ? { note: label.note } : {}),
      age: ageOf(c, label),
      reportedBy: reports[label.id],
    };
  });
  const kinds = {};
  for (const kind of ["i", "ii", "iii", "iv"]) {
    const read = LIST.filter((c) => c.kind === kind);
    const lists = {};
    for (const list of ["diffs", "messages", "messages, blobless"]) {
      const mine = bugs.filter(
        (b) => b.list === list && b.kinds.includes(kind)
      );
      lists[list] = {
        read: read.filter((c) => c.list === list).length,
        confirmed: mine.filter((b) => b.verdict === "confirmed").length,
        probable: mine.filter((b) => b.verdict === "probable").length,
      };
    }
    const confirmed = bugs.filter(
      (b) => b.kinds.includes(kind) && b.verdict === "confirmed"
    );
    const ages = confirmed
      .map((b) => b.age?.days)
      .filter((d) => d !== undefined && d !== null);
    kinds[kind] = {
      pool: SCAN.pools[kind],
      read: read.length,
      confirmed: confirmed.length,
      probable: bugs.filter(
        (b) => b.kinds.includes(kind) && b.verdict === "probable"
      ).length,
      lists,
      daysAlive:
        ages.length > 0
          ? {
              median: l.quantile(ages, 0.5),
              min: Math.min(...ages),
              max: Math.max(...ages),
              measured: ages.length,
            }
          : null,
      confirmedReportedBy: Object.fromEntries(
        Object.keys(RULES).map((r) => [
          r,
          {
            typescriptEslint: confirmed.filter((b) =>
              b.reportedBy.eslint.includes(r)
            ).length,
            oxlint: confirmed.filter((b) => b.reportedBy.oxlint.includes(r))
              .length,
          },
        ])
      ),
      confirmedNoRule: confirmed.filter(
        (b) =>
          b.reportedBy.eslint.length === 0 && b.reportedBy.oxlint.length === 0
      ).length,
    };
  }
  const second = l.readJson(
    join(l.RESULTS_DIR, "history-second-rater.json")
  ).labels;
  const verdictOf = (id) => {
    const same = LIST.find((c) => c.id === id);
    const mine = LABELS.labels.find(
      (x) =>
        byId.get(x.id).sha === same.sha &&
        (x.id === id || x.kinds.includes(same.kind))
    );
    return mine?.verdict ?? "no";
  };
  l.writeJson(join(l.RESULTS_DIR, "history.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    clones: SCAN.clones,
    protocol: "history-protocol.json",
    note: "Read against confirmed, per kind. `reportedBy` comes from running the rules at Ultracite's settings on the reduced bugs in calibration/loose-equality/history/, which keep the declared types.",
    commits: {
      inTheDiffSearch: l.sum(Object.values(SCAN.perRepo), (r) => r.codeCommits),
      inTheMessageSearch: l.sum(Object.values(SCAN.perRepo), (r) => r.commits),
    },
    diffHitsWithoutTheFixFilter: SCAN.diffHitsWithoutTheFixFilter,
    secondReading: l.kappa(
      Object.entries(second).map(([id, x]) => [verdictOf(id), x.verdict])
    ),
    kinds,
    bugs,
    beyondTheQuota: LABELS.beyondTheQuota,
    rulesTurnedOn: "markers.json, under `since`",
  });
  console.log(JSON.stringify(kinds, null, 1));
  for (const b of bugs) {
    console.log(
      b.id,
      b.verdict,
      b.repo,
      b.fixed,
      b.age?.days ?? "-",
      b.age?.introducedOn ?? "",
      "|",
      b.reportedBy.eslint.join(","),
      "|",
      b.reportedBy.oxlint.join(",")
    );
  }
};
main();
