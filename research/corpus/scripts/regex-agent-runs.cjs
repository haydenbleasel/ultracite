// Agents and regular expressions in our own data: every committed agent-experiment run
// (research/agent-experiment/results/<topic>/runs/ and superseded-runs/, and the prompt-revision
// study's runs under results/prompt-revision/<topic>/runs/, round-2/ and round-3/, kept as a
// separate group), measured on the subject as handed over (before) and the final file (after), and
// attempt by attempt where a run has attempts (attempt<k>/agent.*, the agent's own edit, against
// that attempt's input: the subject for attempt 1, attempt<k-1>/verified.* after that) or steps
// (import-cycles: step<k>/after/):
//
//   regexes     every regex literal and RegExp call in each version (regex-lib.cjs `inventory`,
//               which only parses), matched across versions by kind, pattern and flags as a
//               multiset; an unmatched regex in the new version is "rewritten" when it pairs with an
//               unmatched one in the old version (the same pattern without backslashes and group
//               syntax, or at least 60% similar text), and "added" otherwise; an unmatched one in the
//               old version is "removed"
//   features    flags (u, v, g, i, y), capturing, named and non-capturing groups and the names, for
//               each added or rewritten regex
//   rules       whether each added or rewritten regex would pass the topic's rules, by the ESLint
//               reports the census pass joins to it (Ultracite's options: require-unicode-regexp,
//               prefer-named-capture-group, no-useless-escape and the others in ESLINT_CORE_RULES)
//   raised      every diagnostic of a regex rule anywhere in the run's committed files: what the
//               agent was handed (attempt<k>/*.json diagnostics, prompt.txt), what was left
//               (verify.json, handoff.json), and what the topic's own measurement recorded
//               (measure.json, such as the rules Ultracite's full presets add after the edit)
//   retries     every prompt the loop sent (attempt<k>/prompt.txt, step<k>/prompt.txt and the run's
//               own prompt.txt): the issues it lists by rule, and whether any is a regex rule
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-agent-runs.cjs
// Writes results/regex/agent-runs.json.
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const lib = require("./regex-lib.cjs");

const RESULTS = join(lib.ULTRACITE, "research", "agent-experiment", "results");
const SOURCE = /\.(?:[cm]?[jt]sx?)$/;
const STUB = /(?:^|\/)stubs?(?:\/|\.[jt]sx?$)|-stubs\.[jt]sx?$/;
// Rule names (any linter's spelling) that are about regular expressions.
const REGEX_RULE =
  /(?:^|[/(])(?:require-unicode-regexp|prefer-named-capture-group|no-useless-escape|no-misleading-character-class|no-control-regex|no-invalid-regexp|no-empty-character-class|no-regex-spaces|no-useless-backreference|no-div-regex|prefer-regex-literals|prefer-regexp-exec|prefer-regexp-test|prefer-regexp-escape|prefer-string-replace-all|prefer-string-starts-ends-with|prefer-string-match-all|better-regex|prefer-unicode-code-point-escapes|[a-z-]*-regex|regex-complexity|js-hoist-regexp|no-unescaped-dynamic-string-in-regexp|existing-groups|unused-named-groups|duplicates-in-character-class|empty-string-repetition|no-empty-after-reluctant|no-empty-alternatives|no-empty-group|single-char-in-character-classes|single-character-alternation|anchor-precedence|bad-match-all-arg|bad-replace-all-arg|useUnicodeRegex|useNamedCaptureGroup|useTopLevelRegex|noUselessEscapeInRegex|useRegexLiterals|useRegexpTest|useRegexpExec|noAdjacentSpacesInRegex|noDivRegex|noEmptyCharacterClassInRegex|noControlCharactersInRegex|noMisleadingCharacterClass|noUselessRegexBackrefs)(?:\)|$)/;
const isRegexRule = (r) =>
  typeof r === "string" &&
  REGEX_RULE.test(r) &&
  r !== "github/filenames-match-regex" &&
  !/filenames-match-regex|comment-regex/.test(r);
// The topic rules a regex "passes" (Ultracite's ESLint options; the v variant is reported apart).
const TOPIC_RULES = Object.keys(lib.ESLINT_CORE_RULES);

const filesUnder = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]
      )
    : [];
// one version of the subject: `<base>.<ext>` (one file) or `<base>/` (several)
const version = (dir, base) => {
  const out = {};
  for (const ext of ["ts", "tsx", "js", "mjs", "cjs", "jsx"]) {
    const f = join(dir, `${base}.${ext}`);
    if (existsSync(f) && statSync(f).isFile()) {
      out[`subject.${ext}`] = readFileSync(f, "utf8");
    }
  }
  const d = join(dir, base);
  if (existsSync(d) && statSync(d).isDirectory()) {
    for (const f of filesUnder(d).filter((x) => SOURCE.test(x))) {
      out[relative(d, f)] = readFileSync(f, "utf8");
    }
  }
  return out;
};

// ── the regexes of one version ─────────────────────────────────────────
const cache = new Map();
const regexesOf = (text, rel) => {
  const key = `${rel}\u0000${text}`;
  if (cache.has(key)) {
    return cache.get(key);
  }
  const inv = lib.inventory(text, rel);
  let out;
  if (inv.error) {
    out = { error: inv.error };
  } else {
    out = {
      regexes: inv.regexes.map((r, i) => {
        const f =
          r.pattern !== null && r.flags !== null
            ? lib.featuresOf(r.pattern, r.flags)
            : null;
        const reports = inv.eslint.filter((m) => m.regex === i);
        return {
          capturing: f?.capturing ?? null,
          flags: r.flags,
          kind: r.kind,
          line: r.line,
          named: f?.named ?? null,
          names: f?.groupNames ?? [],
          nonCapturing: f?.nonCapturing ?? null,
          pattern: r.pattern,
          patternStatus: r.patternStatus,
          raw: r.raw,
          rules: [...new Set(reports.map((m) => m.rule))].sort(),
          scope: r.location.scope,
          uses: r.uses.map((u) => u.kind),
        };
      }),
    };
  }
  cache.set(key, out);
  return out;
};
const keyOf = (r) => `${r.kind}|${r.pattern ?? r.raw}|${r.flags}`;
const bare = (p) =>
  (p ?? "")
    .replace(/\\/g, "")
    .replace(/\(\?(?:<[A-Za-z_$][\w$]*>|:)/g, "(")
    .toLowerCase();
const editRatio = (a, b) => {
  if (a === b) {
    return 1;
  }
  if (a.length > 400 || b.length > 400) {
    return a.slice(0, 200) === b.slice(0, 200) ? 0.9 : 0;
  }
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return 1 - dp[b.length] / Math.max(a.length, b.length, 1);
};
// from → to, one file
const compare = (rel, fromText, toText) => {
  const a = fromText === null ? { regexes: [] } : regexesOf(fromText, rel);
  const b = toText === null ? { regexes: [] } : regexesOf(toText, rel);
  if (a.error || b.error) {
    return { error: lib.scrub(a.error ?? b.error), file: rel };
  }
  const left = [...a.regexes];
  const unmatchedB = [];
  for (const y of b.regexes) {
    const k = left.findIndex((x) => keyOf(x) === keyOf(y));
    if (k === -1) {
      unmatchedB.push(y);
    } else {
      left.splice(k, 1);
    }
  }
  const rewritten = [];
  const added = [];
  for (const y of unmatchedB) {
    let best = -1;
    let bestScore = 0;
    left.forEach((x, i) => {
      const score =
        x.pattern !== null &&
        y.pattern !== null &&
        bare(x.pattern) === bare(y.pattern)
          ? 1
          : editRatio(x.raw, y.raw);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best !== -1 && bestScore >= 0.6) {
      rewritten.push({ after: y, before: left[best] });
      left.splice(best, 1);
    } else {
      added.push(y);
    }
  }
  return {
    added,
    after: b.regexes.length,
    before: a.regexes.length,
    file: rel,
    removed: left,
    rewritten,
  };
};

// ── committed diagnostics of regex rules ───────────────────────────────
const regexDiagnostics = (runDir) => {
  const out = [];
  const visit = (x, path, file) => {
    if (Array.isArray(x)) {
      x.forEach((v, i) => {
        // a list of rule names ({ ultraciteNewRules: ["require-unicode-regexp"] })
        if (typeof v === "string" && isRegexRule(v)) {
          out.push({
            file,
            path: `${path}/*`.replace(/\/\d+(?=\/|$)/g, "/*"),
            rule: v,
            ruleName: true,
          });
        }
        visit(v, `${path}/${i}`, file);
      });
      return;
    }
    if (!x || typeof x !== "object") {
      return;
    }
    const rule = x.rule ?? x.ruleId ?? x.code ?? null;
    if (isRegexRule(rule)) {
      out.push({
        file,
        line: x.line ?? null,
        message: typeof x.message === "string" ? x.message.slice(0, 200) : null,
        path: path.replace(/\/\d+(?=\/|$)/g, "/*"),
        rule,
      });
    }
    for (const [k, v] of Object.entries(x)) {
      // an object keyed by rule name ({ "require-unicode-regexp": 3 })
      if (isRegexRule(k) && typeof v === "number" && v > 0) {
        out.push({
          count: v,
          file,
          path: `${path}/${k}`.replace(/\/\d+(?=\/|$)/g, "/*"),
          rule: k,
        });
      }
      visit(v, `${path}/${k}`, file);
    }
  };
  for (const f of filesUnder(runDir).filter(
    (p) => p.endsWith(".json") && !/transcript/.test(p)
  )) {
    let j;
    try {
      j = JSON.parse(readFileSync(f, "utf8"));
    } catch {
      continue;
    }
    visit(j, "", relative(runDir, f));
  }
  return out;
};
const promptIssues = (p) =>
  existsSync(p)
    ? [
        ...readFileSync(p, "utf8").matchAll(
          /^\d+\. line \d+, col \d+ — ([^:]+):/gm
        ),
      ].map((m) => m[1].trim())
    : [];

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
        if (/^round-\d+$/.test(t)) {
          for (const t2 of readdirSync(join(pr, t)).sort()) {
            add(`prompt-revision-${t}`, t2, "runs", join(pr, t, t2, "runs"));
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
    (/claude/.test(id) ? "claude" : /codex/.test(id) ? "codex" : "unknown");
  const before = version(runDir, "before");
  const after = version(runDir, "after");
  const files = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((f) => !STUB.test(f))
    .sort();
  const net = files.map((f) => compare(f, before[f] ?? null, after[f] ?? null));
  const steps = [];
  const attemptDirs = readdirSync(runDir)
    .filter((d) => /^(?:attempt|step)\d+$/.test(d))
    .sort(
      (x, y) => Number(x.replace(/\D/g, "")) - Number(y.replace(/\D/g, ""))
    );
  let input = before;
  for (const d of attemptDirs) {
    const dir = join(runDir, d);
    const agentEdit = d.startsWith("step")
      ? version(dir, "after")
      : version(dir, "agent");
    const verified = d.startsWith("step")
      ? agentEdit
      : version(dir, "verified");
    const stepFiles = Object.keys(agentEdit)
      .filter((f) => !STUB.test(f))
      .sort();
    steps.push({
      edits: stepFiles.map((f) => compare(f, input[f] ?? null, agentEdit[f])),
      issues: promptIssues(join(dir, "prompt.txt")),
      name: d,
    });
    input = Object.keys(verified).length > 0 ? verified : agentEdit;
  }
  return {
    agent,
    diagnostics: regexDiagnostics(runDir),
    group,
    id,
    kind,
    net,
    prompt: promptIssues(join(runDir, "prompt.txt")),
    steps,
    topic,
  };
};

// ── summaries ──────────────────────────────────────────────────────────
const flagCounts = (rs) => {
  const out = { g: 0, i: 0, none: 0, u: 0, unknown: 0, v: 0, y: 0 };
  for (const r of rs) {
    if (r.flags === null) {
      out.unknown++;
      continue;
    }
    if (r.flags === "") {
      out.none++;
    }
    for (const c of "guviy") {
      if (r.flags.includes(c)) {
        out[c]++;
      }
    }
  }
  return out;
};
const passes = (rs) =>
  Object.fromEntries(
    [
      "require-unicode-regexp",
      "prefer-named-capture-group",
      "variant/require-unicode-regexp-v",
    ].map((rule) => [
      rule,
      {
        fail: rs.filter((r) => r.rules.includes(rule)).length,
        pass: rs.filter((r) => !r.rules.includes(rule)).length,
      },
    ])
  );
const summary = (runs) => {
  const netEdits = (r) => r.net.filter((x) => !x.error);
  const stepEdits = (r) =>
    r.steps.flatMap((s) => s.edits.filter((x) => !x.error));
  const newRegexes = (edits) =>
    edits.flatMap((x) => [...x.added, ...x.rewritten.map((w) => w.after)]);
  const netNew = runs.flatMap((r) => newRegexes(netEdits(r)));
  const stepNew = runs.flatMap((r) => newRegexes(stepEdits(r)));
  const otherRules = {};
  for (const x of netNew) {
    for (const rule of x.rules) {
      if (
        TOPIC_RULES.includes(rule) &&
        !["require-unicode-regexp", "prefer-named-capture-group"].includes(rule)
      ) {
        otherRules[rule] = (otherRules[rule] ?? 0) + 1;
      }
    }
  }
  const prompts = runs.flatMap((r) => [
    ...(r.prompt.length ? [{ issues: r.prompt, run: r.id }] : []),
    ...r.steps.map((s) => ({ issues: s.issues, run: r.id })),
  ]);
  const retries = runs.flatMap((r) =>
    r.steps.slice(1).map((s) => ({ issues: s.issues, run: r.id }))
  );
  const diags = runs.flatMap((r) =>
    r.diagnostics.map((d) => ({ ...d, run: r.id, topic: r.topic }))
  );
  const bySource = {};
  for (const d of diags) {
    const k = `${d.path.split("/").slice(0, 3).join("/")} (${d.file.replace(/\.[0-9a-f]{8}\.json$/, ".<hash>.json")}): ${d.rule}`;
    bySource[k] = (bySource[k] ?? 0) + (d.count ?? 1);
  }
  // regex reports the run's handoff dropped because the topic's lint keeps only its own rules
  const leftOut = runs.map((r) =>
    r.diagnostics.filter(
      (d) => d.file === "handoff.json" && d.path.startsWith("/leftOutByFilter")
    )
  );
  const leftOutByRule = {};
  for (const ds of leftOut) {
    for (const d of ds) {
      leftOutByRule[d.rule] = (leftOutByRule[d.rule] ?? 0) + (d.count ?? 1);
    }
  }
  return {
    added: runs.reduce(
      (s, r) => s + netEdits(r).reduce((t, x) => t + x.added.length, 0),
      0
    ),
    handoffLeftOutByFilter: {
      byRule: leftOutByRule,
      runs: leftOut.filter((ds) => ds.length > 0).length,
    },
    newScopes: netNew.reduce(
      (o, x) => ({ ...o, [x.scope]: (o[x.scope] ?? 0) + 1 }),
      {}
    ),
    addedOrRewrittenInAnAttempt: stepNew.length,
    diagnosticsOfRegexRules: {
      bySource,
      runs: [...new Set(diags.map((d) => d.run))].length,
      total: diags.length,
    },
    groups: {
      capturing: netNew.reduce((s, x) => s + (x.capturing ?? 0), 0),
      named: netNew.reduce((s, x) => s + (x.named ?? 0), 0),
      names: [...new Set(netNew.flatMap((x) => x.names))].sort(),
      nonCapturing: netNew.reduce((s, x) => s + (x.nonCapturing ?? 0), 0),
      withCapturing: netNew.filter((x) => x.capturing).length,
      withUnnamed: netNew.filter((x) => (x.capturing ?? 0) > (x.named ?? 0))
        .length,
    },
    newFlags: flagCounts(netNew),
    newRegexes: netNew.length,
    newRegexesKinds: netNew.reduce(
      (o, x) => ({ ...o, [x.kind]: (o[x.kind] ?? 0) + 1 }),
      {}
    ),
    otherTopicRulesOnNew: otherRules,
    passes: passes(netNew),
    prompts: {
      regexIssues: prompts.reduce(
        (s, p) => s + p.issues.filter(isRegexRule).length,
        0
      ),
      total: prompts.length,
      withRegexRule: prompts.filter((p) => p.issues.some(isRegexRule)).length,
    },
    regexesAfter: runs.reduce(
      (s, r) => s + netEdits(r).reduce((t, x) => t + x.after, 0),
      0
    ),
    regexesBefore: runs.reduce(
      (s, r) => s + netEdits(r).reduce((t, x) => t + x.before, 0),
      0
    ),
    removed: runs.reduce(
      (s, r) => s + netEdits(r).reduce((t, x) => t + x.removed.length, 0),
      0
    ),
    retries: {
      total: retries.length,
      withRegexRule: retries.filter((x) => x.issues.some(isRegexRule)).length,
    },
    rewritten: runs.reduce(
      (s, r) => s + netEdits(r).reduce((t, x) => t + x.rewritten.length, 0),
      0
    ),
    runs: runs.length,
    runsAddingOrRewriting: runs.filter(
      (r) => newRegexes(netEdits(r)).length > 0
    ).length,
    runsAddingOrRewritingInAnAttempt: runs.filter(
      (r) => newRegexes(stepEdits(r)).length > 0
    ).length,
    runsRemoving: runs.filter((r) =>
      netEdits(r).some((x) => x.removed.length > 0)
    ).length,
    runsWithErrors: runs.filter((r) => r.net.some((x) => x.error)).length,
    runsWithRegexes: runs.filter((r) =>
      netEdits(r).some((x) => x.before > 0 || x.after > 0)
    ).length,
  };
};
const brief = (r) => ({
  capturing: r.capturing,
  flags: r.flags,
  kind: r.kind,
  line: r.line,
  named: r.named,
  names: r.names,
  raw: r.raw.slice(0, 200),
  rules: r.rules,
  uses: r.uses,
});

const main = () => {
  const runs = runDirs().map(measureRun);
  const groupOf = (pred) => runs.filter(pred);
  const committed = groupOf(
    (r) => r.group === "experiment" && r.kind === "runs"
  );
  const examples = runs.flatMap((r) =>
    [
      ...r.net.flatMap((x) => [
        ...(x.added ?? []).map((a) => ({
          after: brief(a),
          change: "added",
          file: x.file,
          where: "net",
        })),
        ...(x.rewritten ?? []).map((w) => ({
          after: brief(w.after),
          before: brief(w.before),
          change: "rewritten",
          file: x.file,
          where: "net",
        })),
        ...(x.removed ?? []).map((b) => ({
          before: brief(b),
          change: "removed",
          file: x.file,
          where: "net",
        })),
      ]),
      ...r.steps.flatMap((s) =>
        s.edits.flatMap((x) => [
          ...(x.added ?? []).map((a) => ({
            after: brief(a),
            change: "added",
            file: x.file,
            where: s.name,
          })),
          ...(x.rewritten ?? []).map((w) => ({
            after: brief(w.after),
            before: brief(w.before),
            change: "rewritten",
            file: x.file,
            where: s.name,
          })),
        ])
      ),
    ].map((e) => ({
      ...e,
      agent: r.agent,
      group: r.group,
      id: r.id,
      kind: r.kind,
      topic: r.topic,
    }))
  );
  const byTopic = Object.fromEntries(
    [...new Set(committed.map((r) => r.topic))].map((t) => [
      t,
      Object.fromEntries(
        ["claude", "codex"].map((a) => [
          a,
          summary(committed.filter((r) => r.topic === t && r.agent === a)),
        ])
      ),
    ])
  );
  const result = {
    committed: {
      all: summary(committed),
      byAgent: Object.fromEntries(
        ["claude", "codex"].map((a) => [
          a,
          summary(committed.filter((r) => r.agent === a)),
        ])
      ),
      byTopic,
    },
    // per run: regex-rule diagnostics in its committed files, counted by where they sit
    diagnostics: runs
      .filter((r) => r.diagnostics.length > 0)
      .map((r) => ({
        agent: r.agent,
        bySource: r.diagnostics.reduce((o, d) => {
          const k = `${d.file.replace(/\.[0-9a-f]{8}\.json$/, ".<hash>.json")} ${d.path.split("/").slice(0, 3).join("/")}: ${d.rule}`;
          return { ...o, [k]: (o[k] ?? 0) + (d.count ?? 1) };
        }, {}),
        group: r.group,
        id: r.id,
        kind: r.kind,
        topic: r.topic,
      })),
    examples,
    generated: new Date().toISOString(),
    note: "See the header of regex-agent-runs.cjs. committed: the agent experiment's runs/ (every topic); superseded: superseded-runs/; promptRevision: the prompt-revision study's runs (all rounds). Counts are net (the subject as handed over against the final file) unless named InAnAttempt. newRegexes = added + rewritten. passes: by the ESLint reports the census pass joins to each new regex (Ultracite's options; the v variant is requireFlag \"v\", not Ultracite's).",
    promptRevision: summary(
      groupOf((r) => r.group.startsWith("prompt-revision"))
    ),
    runs: runs
      .filter(
        (r) =>
          r.net.some(
            (x) =>
              x.error ||
              x.added?.length ||
              x.rewritten?.length ||
              x.removed?.length
          ) ||
          r.diagnostics.length ||
          r.steps.some((s) =>
            s.edits.some((x) => x.added?.length || x.rewritten?.length)
          )
      )
      .map((r) => ({
        agent: r.agent,
        diagnostics: r.diagnostics.length,
        group: r.group,
        id: r.id,
        kind: r.kind,
        net: r.net.map((x) =>
          x.error
            ? { error: x.error, file: x.file }
            : {
                added: x.added.length,
                after: x.after,
                before: x.before,
                file: x.file,
                removed: x.removed.length,
                rewritten: x.rewritten.length,
              }
        ),
        topic: r.topic,
      })),
    superseded: summary(
      groupOf((r) => r.group === "experiment" && r.kind === "superseded-runs")
    ),
    tools: lib.toolVersions(),
  };
  lib.writeJson(
    join(lib.RESULTS_DIR, "agent-runs.json"),
    lib.scrubDeep(result)
  );
  const line = (label, x) =>
    `${label}: runs ${x.runs} (with a regex ${x.runsWithRegexes}), adding or rewriting ${x.runsAddingOrRewriting} (in an attempt ${x.runsAddingOrRewritingInAnAttempt}), removing ${x.runsRemoving}; regexes ${x.regexesBefore}→${x.regexesAfter}, +${x.added} ~${x.rewritten} −${x.removed}; new flags ${JSON.stringify(x.newFlags)}; groups ${JSON.stringify(x.groups)}; passes ${JSON.stringify(x.passes)}; other ${JSON.stringify(x.otherTopicRulesOnNew)}; prompts ${x.prompts.total} (${x.prompts.withRegexRule} with a regex rule), retries ${x.retries.total} (${x.retries.withRegexRule}); regex-rule diagnostics ${x.diagnosticsOfRegexRules.total} in ${x.diagnosticsOfRegexRules.runs} runs`;
  console.log(line("committed", result.committed.all));
  for (const [a, x] of Object.entries(result.committed.byAgent)) {
    console.log(line(`  ${a}`, x));
  }
  console.log(line("superseded", result.superseded));
  console.log(line("prompt revision", result.promptRevision));
  for (const [t, x] of Object.entries(byTopic)) {
    if (
      x.claude.newRegexes +
        x.codex.newRegexes +
        x.claude.removed +
        x.codex.removed >
      0
    ) {
      console.log(
        `  ${t}: claude +${x.claude.added} ~${x.claude.rewritten} −${x.claude.removed} (${x.claude.runsAddingOrRewriting}/${x.claude.runs} runs); codex +${x.codex.added} ~${x.codex.rewritten} −${x.codex.removed} (${x.codex.runsAddingOrRewriting}/${x.codex.runs} runs)`
      );
    }
  }
  for (const e of examples.filter(
    (x) => x.where === "net" && x.change !== "removed"
  )) {
    console.log(
      `  ${e.group}/${e.topic}/${e.kind}/${e.id} ${e.change} ${e.file}: ${e.before ? `${e.before.raw.slice(0, 70)} → ` : ""}${e.after.raw.slice(0, 90)} [${e.after.rules.join(",")}]`
    );
  }
  for (const [k, v] of Object.entries(
    result.committed.all.diagnosticsOfRegexRules.bySource
  )) {
    console.log(`  diag ${k}: ${v}`);
  }
};

main();
