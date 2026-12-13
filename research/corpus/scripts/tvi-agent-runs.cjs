// Agents and object types in our own data (item 7a of the type-definitions topic): every committed
// agent-experiment run (research/agent-experiment/results/<topic>/runs/ and superseded-runs/, and
// the prompt-revision study's runs, kept as a separate group), measured on the subject as handed
// over (before) and the final file (after), and attempt by attempt (attempt<k>/agent.*, the agent's
// own edit, against that attempt's input: the subject for attempt 1, attempt<k-1>/verified.* after
// that; import-cycles' step<k>/after/).
//
//   declarations  the object-literal type aliases, interfaces, method signatures and function-typed
//                 properties each edit added and removed (tvi-lib.cjs inventoryFile, matched by
//                 kind, container and name as a multiset), and the conversions between them
//   reports       Oxlint's typescript/consistent-type-definitions and method-signature-style, each
//                 alone, on every before, agent and after file
//   reached       whether either rule's diagnostic ever reached an agent: the issues every prompt
//                 lists (attempt<k>/prompt.txt, step<k>/prompt.txt, the run's prompt.txt) and the
//                 diagnostics in handoff.json, and whether the fix pass before the agent changed the
//                 file (handoff.json fixPassChanged)
//
// Usage: TVI_TMP=<scratch dir> node research/corpus/scripts/tvi-agent-runs.cjs
// Writes results/type-vs-interface/agent-runs.json.
"use strict";

const {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, relative } = require("node:path");

const lib = require("./tvi-lib.cjs");

const RESULTS = join(lib.ULTRACITE, "research", "agent-experiment", "results");
const WORK = join(lib.TMP, "agent-runs");
const TS_SOURCE = /\.(?:[cm]?ts|tsx)$/u;
const STUB = /(?:^|\/)stubs?\.[jt]sx?$|-stubs\.[jt]sx?$|\.d\.ts$/u;
const TOPIC_RULE =
  /consistent-type-definitions|method-signature-style|useConsistentTypeDefinitions|useConsistentMethodSignatures/u;

const filesUnder = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]
      )
    : [];
const version = (dir, base) => {
  const out = {};
  for (const ext of ["ts", "tsx", "mts", "cts"]) {
    const f = join(dir, `${base}.${ext}`);
    if (existsSync(f) && statSync(f).isFile()) {
      out[`subject.${ext}`] = readFileSync(f, "utf8");
    }
  }
  const d = join(dir, base);
  if (existsSync(d) && statSync(d).isDirectory()) {
    for (const f of filesUnder(d).filter((x) => TS_SOURCE.test(x))) {
      out[relative(d, f)] = readFileSync(f, "utf8");
    }
  }
  return out;
};

// ── what a file holds ──────────────────────────────────────────────────
const cache = new Map();
const factsOf = (rel, text) => {
  const key = `${rel}\u0000${text}`;
  if (cache.has(key)) {
    return cache.get(key);
  }
  const inv = lib.inventoryFile(rel, text);
  const decls = [
    ...inv.aliases.map((a) => ({ cls: a.class, kind: "alias", name: a.name })),
    ...inv.interfaces.map((i) => ({
      extendsCount: i.extendsCount,
      kind: "interface",
      name: i.name,
    })),
  ];
  const members = inv.members
    .filter((m) => m.kind === "method" || m.kind === "fn-property")
    .map((m) => ({
      container: m.containerName ?? `(${m.container})`,
      key: m.key,
      kind: m.kind,
      overloads: m.overloads,
    }));
  const out = { decls, members, parseErrors: inv.parseErrors };
  cache.set(key, out);
  return out;
};
const minus = (a, b, sig) => {
  const counts = new Map();
  for (const x of b) {
    counts.set(sig(x), (counts.get(sig(x)) ?? 0) + 1);
  }
  return a.filter((x) => {
    const n = counts.get(sig(x)) ?? 0;
    if (n > 0) {
      counts.set(sig(x), n - 1);
      return false;
    }
    return true;
  });
};
const declSig = (d) => `${d.kind}|${d.name}|${d.cls ?? ""}`;
const memberSig = (m) => `${m.kind}|${m.container}|${m.key}`;
const compare = (rel, fromText, toText) => {
  const a =
    fromText === null ? { decls: [], members: [] } : factsOf(rel, fromText);
  const b = toText === null ? { decls: [], members: [] } : factsOf(rel, toText);
  const addedDecls = minus(b.decls, a.decls, declSig);
  const removedDecls = minus(a.decls, b.decls, declSig);
  const addedMembers = minus(b.members, a.members, memberSig);
  const removedMembers = minus(a.members, b.members, memberSig);
  // a conversion: the same name leaves as one kind and arrives as the other
  const aliasToInterface = addedDecls.filter(
    (d) =>
      d.kind === "interface" &&
      removedDecls.some(
        (r) => r.kind === "alias" && r.cls === "object" && r.name === d.name
      )
  ).length;
  const interfaceToAlias = addedDecls.filter(
    (d) =>
      d.kind === "alias" &&
      removedDecls.some((r) => r.kind === "interface" && r.name === d.name)
  ).length;
  const methodToProperty = addedMembers.filter(
    (m) =>
      m.kind === "fn-property" &&
      removedMembers.some(
        (r) =>
          r.kind === "method" && r.container === m.container && r.key === m.key
      )
  ).length;
  const propertyToMethod = addedMembers.filter(
    (m) =>
      m.kind === "method" &&
      removedMembers.some(
        (r) =>
          r.kind === "fn-property" &&
          r.container === m.container &&
          r.key === m.key
      )
  ).length;
  const newOnly = (list, removed, kindFrom) =>
    list.filter(
      (d) => !removed.some((r) => r.name === d.name && r.kind === kindFrom)
    );
  return {
    added: {
      aliasesByClass: lib.countBy(
        addedDecls.filter((d) => d.kind === "alias"),
        (d) => d.cls
      ),
      fnProperties: addedMembers.filter((m) => m.kind === "fn-property").length,
      interfaces: addedDecls.filter((d) => d.kind === "interface").length,
      methods: addedMembers.filter((m) => m.kind === "method").length,
      // declarations with a name that wasn't there before in either form
      newInterfaces: newOnly(
        addedDecls.filter((d) => d.kind === "interface"),
        removedDecls,
        "alias"
      ).length,
      newObjectAliases: newOnly(
        addedDecls.filter((d) => d.kind === "alias" && d.cls === "object"),
        removedDecls,
        "interface"
      ).length,
    },
    conversions: {
      aliasToInterface,
      interfaceToAlias,
      methodToProperty,
      propertyToMethod,
    },
    file: rel,
    removed: {
      aliases: removedDecls.filter((d) => d.kind === "alias").length,
      fnProperties: removedMembers.filter((m) => m.kind === "fn-property")
        .length,
      interfaces: removedDecls.filter((d) => d.kind === "interface").length,
      methods: removedMembers.filter((m) => m.kind === "method").length,
    },
  };
};

// ── Oxlint, batched ────────────────────────────────────────────────────
const jobs = [];
const queue = (label, rel, text) => {
  const file = join(label, rel);
  jobs.push({ file, text });
  return file;
};
const runJobs = () => {
  rmSync(WORK, { force: true, recursive: true });
  for (const j of jobs) {
    const dest = join(WORK, j.file);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, j.text);
  }
  const counts = new Map();
  for (const k of ["ctd", "mss"]) {
    const cfg = lib.writeOxlintRuleConfig(
      join(lib.TMP, "configs", `agent-runs-${k}`),
      [lib.RULES[k].oxlint]
    );
    const { diagnostics } = lib.runOxlint({
      configFile: cfg,
      cwd: WORK,
      files: jobs.map((j) => j.file),
    });
    for (const d of diagnostics) {
      if (d.rule !== lib.RULES[k].oxlint) {
        continue;
      }
      const c = counts.get(d.file) ?? { ctd: 0, mss: 0 };
      c[k] += 1;
      counts.set(d.file, c);
    }
  }
  rmSync(WORK, { force: true, recursive: true });
  return counts;
};

// ── prompts and handoffs ───────────────────────────────────────────────
const promptIssues = (p) =>
  existsSync(p)
    ? [
        ...readFileSync(p, "utf8").matchAll(
          /^\d+\. line \d+, col \d+ — ([^:]+):/gmu
        ),
      ].map((m) => m[1].trim())
    : [];
const handoffOf = (runDir) => {
  const p = join(runDir, "handoff.json");
  if (!existsSync(p)) {
    return null;
  }
  const h = JSON.parse(readFileSync(p, "utf8"));
  const rules = (h.diagnostics ?? []).map(
    (d) => d.rule ?? d.raw?.category ?? d.ruleId ?? d.code ?? ""
  );
  const leftOut = Object.fromEntries(
    Object.entries(h.leftOutByFilter ?? {}).filter(([rule]) =>
      TOPIC_RULE.test(rule)
    )
  );
  return {
    config: h.config ?? null,
    fixPassChanged: h.fixPassChanged ?? null,
    leftOutByFilter: leftOut,
    linter: h.linter ?? null,
    rules,
  };
};

// ── runs ───────────────────────────────────────────────────────────────
const runDirs = () => {
  const out = [];
  const add = (group, topic, kind, dir) => {
    if (!existsSync(dir)) {
      return;
    }
    for (const id of readdirSync(dir).sort()) {
      const runDir = join(dir, id);
      if (statSync(runDir).isDirectory()) {
        out.push({ group, id, kind, runDir, topic });
      }
    }
  };
  for (const topic of readdirSync(RESULTS).sort()) {
    if (!statSync(join(RESULTS, topic)).isDirectory()) {
      continue;
    }
    if (topic === "prompt-revision") {
      const pr = join(RESULTS, topic);
      for (const t of readdirSync(pr).sort()) {
        if (t === "round-2") {
          for (const t2 of readdirSync(join(pr, t)).sort()) {
            add("prompt-revision-round-2", t2, "runs", join(pr, t, t2, "runs"));
          }
        } else if (statSync(join(pr, t)).isDirectory()) {
          add("prompt-revision", t, "runs", join(pr, t, "runs"));
        }
      }
      continue;
    }
    for (const kind of ["runs", "superseded-runs"]) {
      add("experiment", topic, kind, join(RESULTS, topic, kind));
    }
  }
  return out;
};

const measureRun = ({ group, id, kind, runDir, topic }) => {
  const meta = existsSync(join(runDir, "meta.json"))
    ? JSON.parse(readFileSync(join(runDir, "meta.json"), "utf8"))
    : {};
  const agent =
    meta.agent ??
    (/claude/u.test(id) ? "claude" : /codex/u.test(id) ? "codex" : "unknown");
  const label = `${group}/${topic}/${kind}/${id}`;
  const before = version(runDir, "before");
  const after = version(runDir, "after");
  const files = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((f) => !STUB.test(f))
    .sort();
  const net = files.map((f) => ({
    ...compare(f, before[f] ?? null, after[f] ?? null),
    oxAfter:
      after[f] === undefined ? null : queue(`${label}/after`, f, after[f]),
    oxBefore:
      before[f] === undefined ? null : queue(`${label}/before`, f, before[f]),
  }));
  const steps = [];
  const stepDirs = readdirSync(runDir)
    .filter((d) => /^(?:attempt|step)\d+$/u.test(d))
    .sort(
      (x, y) => Number(x.replace(/\D/gu, "")) - Number(y.replace(/\D/gu, ""))
    );
  let input = before;
  for (const d of stepDirs) {
    const dir = join(runDir, d);
    const edit = d.startsWith("step")
      ? version(dir, "after")
      : version(dir, "agent");
    const verified = d.startsWith("step") ? edit : version(dir, "verified");
    const stepFiles = Object.keys(edit)
      .filter((f) => !STUB.test(f))
      .sort();
    steps.push({
      edits: stepFiles.map((f) => ({
        ...compare(f, input[f] ?? null, edit[f]),
        oxAgent: queue(`${label}/${d}/agent`, f, edit[f]),
        oxInput:
          input[f] === undefined
            ? null
            : queue(`${label}/${d}/input`, f, input[f]),
      })),
      issues: promptIssues(join(dir, "prompt.txt")),
      name: d,
    });
    input = Object.keys(verified).length > 0 ? verified : edit;
  }
  return {
    agent,
    group,
    handoff: handoffOf(runDir),
    id,
    kind,
    net,
    prompt: promptIssues(join(runDir, "prompt.txt")),
    steps,
    topic,
  };
};

const ZERO = () => ({
  aliasToInterface: 0,
  interfaceToAlias: 0,
  methodToProperty: 0,
  propertyToMethod: 0,
});
const summarise = (runs, ox) => {
  const reportDelta = (from, to, k) =>
    (ox.get(to)?.[k] ?? 0) - (from ? (ox.get(from)?.[k] ?? 0) : 0);
  const s = {
    agentEdits: 0,
    agentEditsAddingCtdReports: 0,
    agentEditsAddingMssReports: 0,
    added: {
      fnProperties: 0,
      interfaces: 0,
      methods: 0,
      newInterfaces: 0,
      newObjectAliases: 0,
      objectAliases: 0,
      otherAliases: 0,
    },
    addedAliasClasses: {},
    conversions: ZERO(),
    files: 0,
    net: {
      added: {
        fnProperties: 0,
        interfaces: 0,
        methods: 0,
        newInterfaces: 0,
        newObjectAliases: 0,
      },
      conversions: ZERO(),
      ctdAfter: 0,
      ctdBefore: 0,
      mssAfter: 0,
      mssBefore: 0,
    },
    runs: runs.length,
    runsWithEdits: 0,
  };
  for (const r of runs) {
    s.files += r.net.length;
    for (const x of r.net) {
      for (const k of Object.keys(s.net.added)) {
        s.net.added[k] += x.added[k] ?? 0;
      }
      for (const k of Object.keys(s.net.conversions)) {
        s.net.conversions[k] += x.conversions[k];
      }
      s.net.ctdBefore += x.oxBefore ? (ox.get(x.oxBefore)?.ctd ?? 0) : 0;
      s.net.ctdAfter += x.oxAfter ? (ox.get(x.oxAfter)?.ctd ?? 0) : 0;
      s.net.mssBefore += x.oxBefore ? (ox.get(x.oxBefore)?.mss ?? 0) : 0;
      s.net.mssAfter += x.oxAfter ? (ox.get(x.oxAfter)?.mss ?? 0) : 0;
    }
    let edited = false;
    for (const st of r.steps) {
      for (const e of st.edits) {
        s.agentEdits += 1;
        edited = true;
        s.added.interfaces += e.added.interfaces;
        s.added.newInterfaces += e.added.newInterfaces;
        s.added.newObjectAliases += e.added.newObjectAliases;
        s.added.objectAliases += e.added.aliasesByClass.object ?? 0;
        s.added.otherAliases += Object.entries(e.added.aliasesByClass)
          .filter(([c]) => c !== "object")
          .reduce((n, [, v]) => n + v, 0);
        for (const [c, v] of Object.entries(e.added.aliasesByClass)) {
          s.addedAliasClasses[c] = (s.addedAliasClasses[c] ?? 0) + v;
        }
        s.added.methods += e.added.methods;
        s.added.fnProperties += e.added.fnProperties;
        for (const k of Object.keys(s.conversions)) {
          s.conversions[k] += e.conversions[k];
        }
        if (reportDelta(e.oxInput, e.oxAgent, "ctd") > 0) {
          s.agentEditsAddingCtdReports += 1;
        }
        if (reportDelta(e.oxInput, e.oxAgent, "mss") > 0) {
          s.agentEditsAddingMssReports += 1;
        }
      }
    }
    if (edited) {
      s.runsWithEdits += 1;
    }
  }
  return s;
};

const main = () => {
  const runs = runDirs().map(measureRun);
  const ox = runJobs();
  const reached = [];
  for (const r of runs) {
    const prompts = [
      ...r.prompt.map((rule) => ({ from: "prompt.txt", rule })),
      ...r.steps.flatMap((s) =>
        s.issues.map((rule) => ({ from: `${s.name}/prompt.txt`, rule }))
      ),
      ...(r.handoff?.rules ?? []).map((rule) => ({
        from: "handoff.json",
        rule,
      })),
    ];
    for (const p of prompts.filter((x) => TOPIC_RULE.test(x.rule))) {
      reached.push({
        ...p,
        group: r.group,
        kind: r.kind,
        run: r.id,
        topic: r.topic,
      });
    }
  }
  // what the agents wrote, with examples of the declarations they added
  const examples = [];
  for (const r of runs) {
    for (const st of r.steps) {
      for (const e of st.edits) {
        const n =
          e.added.newInterfaces +
          e.added.newObjectAliases +
          e.added.methods +
          e.added.fnProperties;
        if (n > 0 && examples.length < 400) {
          examples.push({
            added: e.added,
            agent: r.agent,
            conversions: e.conversions,
            file: e.file,
            group: r.group,
            kind: r.kind,
            run: r.id,
            step: st.name,
            topic: r.topic,
          });
        }
      }
    }
  }
  const byGroup = {};
  for (const g of [
    ...new Set(runs.map((r) => `${r.group}/${r.kind}`)),
  ].sort()) {
    byGroup[g] = summarise(
      runs.filter((r) => `${r.group}/${r.kind}` === g),
      ox
    );
  }
  const byAgent = {};
  for (const a of [...new Set(runs.map((r) => r.agent))].sort()) {
    byAgent[a] = summarise(
      runs.filter((r) => r.agent === a),
      ox
    );
  }
  const byTopic = {};
  for (const t of [...new Set(runs.map((r) => r.topic))].sort()) {
    byTopic[t] = summarise(
      runs.filter((r) => r.topic === t),
      ox
    );
  }
  // reported by the linter in the run's own pass, then filtered out of the handoff
  const filteredOut = runs
    .filter((r) => Object.keys(r.handoff?.leftOutByFilter ?? {}).length > 0)
    .map((r) => ({
      group: r.group,
      kind: r.kind,
      leftOut: r.handoff.leftOutByFilter,
      linter: r.handoff.linter,
      run: r.id,
      topic: r.topic,
    }));
  const fixPass = runs
    .filter((r) => r.handoff?.fixPassChanged?.length)
    .map((r) => ({
      changed: r.handoff.fixPassChanged,
      linter: r.handoff.linter,
      run: r.id,
      topic: r.topic,
    }));
  const out = {
    byAgent,
    byGroup,
    byTopic,
    examplesOfAddedDeclarations: examples,
    filteredOut,
    filteredOutRuns: filteredOut.length,
    filteredOutTopics: lib.countBy(filteredOut, (x) => `${x.topic}/${x.kind}`),
    fixPassChangedRuns: fixPass.length,
    generatedAt: new Date().toISOString().slice(0, 10),
    method:
      "Declarations from tvi-lib.cjs inventoryFile; reports from Oxlint with each rule alone on every before, agent-edit and after file. 'Reached' lists every prompt issue and handoff diagnostic naming either rule. Files ending .d.ts and stubs are skipped.",
    reached,
    reachedCount: reached.length,
    runs: runs.length,
    tools: lib.toolVersions(),
    total: summarise(runs, ox),
  };
  lib.writeJson(join(lib.RESULTS_DIR, "agent-runs.json"), lib.scrubDeep(out));
  console.log(
    JSON.stringify(
      {
        filteredOutRuns: filteredOut.length,
        filteredOutTopics: out.filteredOutTopics,
        reached: reached.length,
        runs: runs.length,
      },
      null,
      1
    )
  );
};

main();
