// The regex inventory: every regex literal and every `RegExp(...)` / `new RegExp(...)` call in every
// file of every repo (source and tests apart), with its pattern and flags, its features (regexpp),
// where it sits, whether it's reused, and how its result is consumed and which capture groups are
// read. The real ESLint rules run in the same pass (regex-lib.cjs), as written and, for files with a
// disable directive, with inline config honoured, so every report joins to a regex.
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-census.cjs [--repos a,b] [--jobs 6]
//        node research/corpus/scripts/regex-census.cjs --aggregate      (results only)
// Writes out/regex/census/<repo>.jsonl (one row per regex), out/regex/census/<repo>.inputs.jsonl
// (realistic inputs per regex), out/regex/census/<repo>.files.json, and results/regex/census.json.
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");

const lib = require("./regex-lib.cjs");
const diff = require("./regex-diff.cjs");

const CENSUS_DIR = join(lib.OUT_DIR, "census");
const DIRECTIVES = /\b(?:eslint|oxlint)-(?:disable|enable)|biome-ignore/;
const REGEX_RULE_IN_DIRECTIVE =
  /(?:eslint|oxlint)-disable[^\n]*(?:regex|regexp|escape|capture|character-class|backreference|div-regex|replace-all|starts-ends|unicode|stateful|backtrack)|biome-ignore[^\n]*(?:Regex|Regexp|Escape|CaptureGroup|Misleading|ControlCharacters)/i;

const compactMessage = (m, reported) => ({
  column: m.column,
  fix: m.fix,
  line: m.line,
  message: m.message,
  messageId: m.messageId,
  reported,
  rule: m.rule,
  suggestions: m.suggestions,
});

const censusRepo = (name) => {
  const files = lib.filesOf(name);
  const root = lib.getRepo(name).root;
  const rows = [];
  const calls = new Map();
  const fileStats = [];
  for (const { rel, test } of files) {
    const text = lib.readFileSync(join(root, rel), "utf8");
    const inv = lib.inventory(text, rel);
    if (inv.error) {
      fileStats.push({
        error: inv.error,
        lines: text.split("\n").length,
        rel,
        test,
      });
      continue;
    }
    let reportedKeys = null;
    const hasDirective = DIRECTIVES.test(text);
    if (hasDirective) {
      const inline = lib.inventory(text, rel, { inline: true });
      reportedKeys = new Set(
        (inline.eslint ?? []).map((m) => `${m.rule}:${m.line}:${m.column}`)
      );
    }
    const regexDirectives = (
      text.match(new RegExp(REGEX_RULE_IN_DIRECTIVE.source, "gi")) ?? []
    ).length;
    fileStats.push({
      directives: hasDirective,
      lines: inv.lines,
      regexDirectives,
      regexes: inv.regexes.length,
      rel,
      test,
    });
    for (const [k, v] of Object.entries(inv.calls)) {
      const list = calls.get(k) ?? new Set();
      for (const s of v) {
        if (list.size < 300) {
          list.add(s);
        }
      }
      calls.set(k, list);
    }
    const byRegex = new Map();
    const unjoined = [];
    for (const m of inv.eslint) {
      const reported = reportedKeys
        ? reportedKeys.has(`${m.rule}:${m.line}:${m.column}`)
        : true;
      if (m.regex === null) {
        unjoined.push(compactMessage(m, reported));
        continue;
      }
      const list = byRegex.get(m.regex) ?? [];
      list.push(compactMessage(m, reported));
      byRegex.set(m.regex, list);
    }
    inv.regexes.forEach((x, i) => {
      const known = x.pattern !== null && x.flags !== null;
      const features = known ? lib.featuresOf(x.pattern, x.flags) : null;
      const node = known ? lib.nodeCompile(x.pattern, x.flags) : null;
      rows.push({
        ...x,
        eslint: byRegex.get(i) ?? [],
        features,
        id: lib.regexId(name, rel, x.range),
        nodeError: node?.error ?? null,
        ordinal: i,
        rel,
        repo: name,
        test,
        uChange:
          known && !/[uv]/.test(x.flags)
            ? lib.uChangeFeatures(x.pattern, x.flags)
            : null,
        unjoinedInFile: i === 0 ? unjoined : undefined,
        validError: known ? lib.validate(x.pattern, x.flags) : null,
      });
    });
    if (inv.regexes.length === 0 && unjoined.length) {
      fileStats.at(-1).unjoined = unjoined;
    }
  }
  // realistic inputs: literal subjects at each use, and string arguments of calls to the function
  // the regex (or a use of it) sits in, from anywhere in the repo
  const inputs = rows.map((r) => {
    const names = new Set([...r.location.fnNames.slice(0, 2)]);
    for (const u of r.uses) {
      for (const n of (u.fnNames ?? []).slice(0, 2)) {
        names.add(n);
      }
    }
    const list = new Set();
    for (const u of r.uses) {
      if (typeof u.subject === "string") {
        list.add(u.subject);
      }
    }
    for (const n of names) {
      for (const s of calls.get(n) ?? []) {
        if (list.size >= 300) {
          break;
        }
        list.add(s);
      }
    }
    return { id: r.id, inputs: [...list], names: [...names] };
  });
  lib.writeJsonl(join(CENSUS_DIR, `${name}.jsonl`), rows);
  lib.writeJsonl(join(CENSUS_DIR, `${name}.inputs.jsonl`), inputs);
  lib.writeJson(join(CENSUS_DIR, `${name}.files.json`), fileStats);
  return { files: fileStats.length, regexes: rows.length };
};

// ── aggregate ──────────────────────────────────────────────────────────
const hasFlag = (r, f) => typeof r.flags === "string" && r.flags.includes(f);
const groupReadsOf = (r) => {
  const out = {
    indices: new Set(),
    names: new Set(),
    split: false,
    unknown: false,
    viaReplacement: false,
  };
  for (const u of r.uses) {
    if (u.kind === "split") {
      out.split = true;
    }
    if (u.reads) {
      for (const i of u.reads.indices) {
        out.indices.add(i);
      }
      for (const n of u.reads.names) {
        out.names.add(n);
      }
      if (
        u.reads.unknown.length ||
        (u.reads.groupsObject && u.reads.names.length === 0)
      ) {
        out.unknown = true;
      }
    }
    if (u.replacement) {
      if (u.replacement.kind === "string") {
        for (const t of u.replacement.tokens) {
          if (t.kind === "index") {
            out.indices.add(Number(t.raw));
            out.viaReplacement = true;
          } else if (t.kind === "name") {
            out.names.add(t.name);
            out.viaReplacement = true;
          }
        }
      } else if (u.replacement.kind === "callback") {
        const n = r.features?.capturing ?? 0;
        for (const p of u.replacement.params) {
          if (p.rest) {
            out.unknown = true;
          } else if (p.used && p.index >= 1 && p.index <= n) {
            out.indices.add(p.index);
            out.viaReplacement = true;
          }
        }
        if (u.replacement.usesArguments) {
          out.unknown = true;
        }
      } else if (u.replacement.kind === "dynamic") {
        out.unknown = true;
      }
    }
    if (
      ["argument", "returned", "exported", "ReturnStatement"].includes(u.kind)
    ) {
      out.unknown = true;
    }
    if (u.kind === "exec" && !u.reads) {
      out.unknown = true;
    }
  }
  if (r.binding.exported) {
    out.unknown = true;
  }
  if (
    r.binding.kind !== "inline" &&
    r.binding.uses === 0 &&
    !["const", "let", "var"].includes(r.binding.kind)
  ) {
    out.unknown = true;
  }
  if (
    ["object property", "array element", "member assigned"].includes(
      r.binding.kind
    )
  ) {
    out.unknown = true;
  }
  return out;
};
const statefulReuse = (r) => {
  if (!(hasFlag(r, "g") || hasFlag(r, "y"))) {
    return null;
  }
  const stateful = r.uses.filter((u) => u.kind === "test" || u.kind === "exec");
  if (stateful.length === 0) {
    return null;
  }
  const kept =
    r.binding.kind !== "inline" &&
    (r.location.scope !== "function" || stateful.some((u) => u.inLoop));
  const crossCall = stateful.some((u) => u.crossCall);
  return {
    crossCall,
    kept,
    lastIndexWrite: r.uses.some((u) => u.kind === "lastIndex write"),
    methods: [...new Set(stateful.map((u) => u.kind))].sort(),
  };
};

const aggregate = () => {
  const out = {
    generated: new Date().toISOString(),
    repos: {},
    terms:
      "A regex is one construction site: a literal, or a RegExp(...) / new RegExp(...) call. Pattern status for calls: static (a string literal), const (resolved through constants or concatenation), regex (another regex or its .source), partial (some parts static), dynamic, none (no argument).",
    tools: lib.toolVersions(),
  };
  const buckets = {};
  const bump = (key, part, field, n = 1) => {
    buckets[key] ??= {};
    buckets[key][part] ??= {};
    buckets[key][part][field] = (buckets[key][part][field] ?? 0) + n;
  };
  const examples = {
    statefulReuse: [],
    twoOrMoreIndexed: [],
    namedGroups: [],
    neverRead: [],
  };
  for (const name of lib.ALL) {
    const rows = lib.censusRows(name);
    const files = lib.readJson(join(CENSUS_DIR, `${name}.files.json`), []);
    const set = lib.setOf(name);
    for (const part of ["source", "tests"]) {
      const fs = files.filter((f) => (part === "tests") === f.test);
      const rs = rows.filter((r) => (part === "tests") === r.test);
      const keys = [
        name,
        set === "dogfood" ? null : set,
        set === "dogfood" ? null : "external",
      ].filter(Boolean);
      for (const key of keys) {
        bump(key, part, "files", fs.length);
        bump(
          key,
          part,
          "lines",
          lib.sum(fs, (f) => f.lines)
        );
        bump(key, part, "parseErrors", fs.filter((f) => f.error).length);
        bump(
          key,
          part,
          "filesWithRegex",
          fs.filter((f) => f.regexes > 0).length
        );
        bump(
          key,
          part,
          "regexDirectives",
          lib.sum(fs, (f) => f.regexDirectives ?? 0)
        );
        for (const r of rs) {
          const f = r.features ?? {};
          const flags = r.flags ?? "";
          bump(key, part, "regexes");
          bump(key, part, `kind:${r.kind}`);
          bump(key, part, `pattern:${r.patternStatus}`);
          bump(key, part, `flagsStatus:${r.flagsStatus}`);
          if (r.flags === null) {
            bump(key, part, "flags:dynamic");
          } else {
            for (const c of "dgimsuvy") {
              if (flags.includes(c)) {
                bump(key, part, `flag:${c}`);
              }
            }
            if (!/[uv]/.test(flags)) {
              bump(key, part, "noUV");
            }
            if (flags === "") {
              bump(key, part, "flags:none");
            }
          }
          if (r.pattern !== null && r.flags !== null) {
            bump(key, part, "resolved");
            if (r.validError || r.nodeError) {
              bump(key, part, "invalidAsWritten");
            }
          }
          if (f.capturing) {
            bump(key, part, "withCapturing");
            bump(key, part, "capturingGroups", f.capturing);
          }
          if (f.named) {
            bump(key, part, "withNamed");
            bump(key, part, "namedGroups", f.named);
          }
          if (f.capturing > f.named) {
            bump(key, part, "withUnnamed");
            bump(key, part, "unnamedGroups", f.capturing - f.named);
          }
          if (f.nonCapturing) {
            bump(key, part, "withNonCapturing");
          }
          if (f.backreferences) {
            bump(key, part, "withBackreference");
          }
          if (f.lookahead) {
            bump(key, part, "withLookahead");
          }
          if (f.lookbehind) {
            bump(key, part, "withLookbehind");
          }
          if (f.characterClasses) {
            bump(key, part, "withClass");
          }
          if (f.negatedClasses) {
            bump(key, part, "withNegatedClass");
          }
          if (f.propertyEscapes) {
            bump(key, part, "withPropertyEscape");
          }
          if (f.dot) {
            bump(key, part, "withDot");
          }
          if (
            f.astralLiteral ||
            f.surrogatePairEscape ||
            f.loneSurrogateEscape ||
            f.classWithSurrogates
          ) {
            bump(key, part, "withAstralOrSurrogate");
          }
          if (f.nonAscii) {
            bump(key, part, "withNonAscii");
          }
          if (f.identityEscapes?.length) {
            bump(key, part, "withIdentityEscape");
          }
          if (f.unboundedQuantifiers) {
            bump(key, part, "withUnboundedQuantifier");
          }
          if (r.uChange?.length) {
            bump(key, part, "uChangeStatic");
          }
          bump(key, part, `scope:${r.location.scope}`);
          if (r.location.inLoop) {
            bump(key, part, "inLoop");
          }
          if (r.location.iterationCallback) {
            bump(key, part, "inIterationCallback");
          }
          bump(key, part, `binding:${r.binding.kind}`);
          if (r.binding.uses > 1) {
            bump(key, part, "reusedBinding");
          }
          for (const u of r.uses) {
            bump(key, part, `use:${u.kind}`);
            if (u.replacement) {
              bump(key, part, `replacement:${u.replacement.kind}`);
            }
          }
          const reads = groupReadsOf(r);
          const unnamed = (f.capturing ?? 0) - (f.named ?? 0);
          if (f.capturing) {
            if (reads.unknown) {
              bump(key, part, "groupReads:unknown");
            } else if (reads.split) {
              bump(key, part, "groupReads:split");
            } else if (reads.indices.size === 0 && reads.names.size === 0) {
              bump(key, part, "groupReads:none");
              bump(key, part, "capturingNeverRead", f.capturing);
              if (examples.neverRead.length < 40 && !r.test && key === name) {
                examples.neverRead.push({
                  id: r.id,
                  raw: r.raw,
                  uses: r.uses.map((u) => u.kind),
                });
              }
            } else {
              bump(key, part, "groupReads:some");
              const unread = (f.groups ?? []).filter(
                (g) =>
                  !reads.indices.has(g.index) &&
                  !(g.name && reads.names.has(g.name))
              ).length;
              bump(key, part, "capturingUnreadInReadRegexes", unread);
            }
            if (unnamed >= 2 && reads.indices.size >= 2) {
              bump(key, part, "twoOrMoreIndexedReads");
              if (
                examples.twoOrMoreIndexed.length < 60 &&
                !r.test &&
                key === name
              ) {
                examples.twoOrMoreIndexed.push({
                  id: r.id,
                  raw: r.raw,
                  indices: [...reads.indices],
                });
              }
            }
            if (reads.names.size) {
              bump(key, part, "readsByName");
            }
            if (reads.viaReplacement) {
              bump(key, part, "readsViaReplacement");
            }
          }
          if (f.named && examples.namedGroups.length < 80 && key === name) {
            examples.namedGroups.push({
              id: r.id,
              raw: r.raw,
              reads: [...reads.names],
              test: r.test,
            });
          }
          const st = statefulReuse(r);
          if (st) {
            bump(key, part, "gyWithTestOrExec");
            if (st.kept) {
              bump(key, part, "gyKeptWithTestOrExec");
              if (st.crossCall) {
                bump(key, part, "gyKeptAcrossCalls");
              }
              if (st.lastIndexWrite) {
                bump(key, part, "gyKeptLastIndexReset");
              }
              if (examples.statefulReuse.length < 60 && key === name) {
                examples.statefulReuse.push({
                  id: r.id,
                  ...st,
                  raw: r.raw,
                  test: r.test,
                });
              }
            }
          }
          for (const m of r.eslint) {
            bump(key, part, `eslint:${m.rule}`);
            if (m.reported) {
              bump(key, part, `eslintReported:${m.rule}`);
            }
          }
        }
      }
    }
  }
  out.buckets = buckets;
  out.examples = examples;
  for (const name of lib.ALL) {
    out.repos[name] = {
      github: lib.repoMeta(name).github,
      set: lib.setOf(name),
      sha: lib.shaOf(name),
    };
  }
  lib.writeJson(join(lib.RESULTS_DIR, "census.json"), lib.scrubDeep(out));
  return out;
};

const main = async () => {
  if (lib.flag("aggregate")) {
    aggregate();
    return;
  }
  const child = lib.arg("child", null);
  if (child) {
    const r = censusRepo(child);
    process.stdout.write(JSON.stringify(r));
    return;
  }
  const repos = lib.selectedRepos();
  lib.checkPinned(repos);
  lib.foldAffectedSet();
  const jobs = Number(lib.arg("jobs", "6"));
  const queue = [...repos].sort(
    (a, b) =>
      ["supabase", "next.js", "excalidraw", "astro"].indexOf(b) -
      ["supabase", "next.js", "excalidraw", "astro"].indexOf(a)
  );
  const running = new Set();
  await new Promise((resolveAll) => {
    const launch = () => {
      if (queue.length === 0 && running.size === 0) {
        resolveAll();
        return;
      }
      while (running.size < jobs && queue.length) {
        const name = queue.shift();
        const started = Date.now();
        const p = spawn(
          process.execPath,
          ["--max-old-space-size=8192", __filename, "--child", name],
          {
            env: process.env,
            stdio: ["ignore", "pipe", "inherit"],
          }
        );
        let stdout = "";
        p.stdout.on("data", (d) => {
          stdout += d;
        });
        running.add(name);
        p.on("close", (code) => {
          running.delete(name);
          console.log(
            `${name}: ${code === 0 ? stdout : `failed (${code})`} in ${Math.round((Date.now() - started) / 1000)} s`
          );
          if (code !== 0) {
            process.exitCode = 1;
          }
          launch();
        });
      }
    };
    launch();
  });
  aggregate();
  // keep `diff` loaded so the census and the flag analysis share one generator version
  void diff.hash;
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
