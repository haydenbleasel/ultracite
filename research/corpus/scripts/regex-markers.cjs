// Policy: what each measured project configures for the regex rules, and the disable comments that
// name them.
//
//   configs     every lint config in each repo at its pinned commit: ESLint (flat and legacy, and
//               `eslintConfig` in package.json, and eslint-config-* packages inside the repo),
//               Biome, Oxlint and Vite+ (`lint:` in vite.config.*), read with `git ls-tree` and
//               `git show` on the history clone (or the shallow clone for the React set and
//               Ultracite, with GIT_NO_LAZY_FETCH=1 so a missing blob is never fetched), skipping
//               test, fixture, example, template, bench, eval and docs paths. Each config says
//               whether it applies to the measured directories (its directory is one of their
//               ancestors). Every line naming one of RULES or eslint-plugin-regexp, with its options
//               up to the line that closes them, a permalink, and the commit that added it
//               (`git log -S`, read-only, over the three years before the pinned commit for Next.js
//               and VS Code and the whole history elsewhere) with its message verbatim; every
//               `extends`/shared-config line and Oxlint `categories` line, since shared configs and
//               categories turn some of these rules on implicitly; every package.json that depends
//               on eslint-plugin-regexp
//   shared      what the shared configs installed in this repo set for these rules (read from
//               packages/cli's node_modules, nothing from a clone): @eslint/js recommended and all,
//               eslint-plugin-unicorn recommended, unopinionated and all, eslint-plugin-sonarjs
//               recommended, typescript-eslint's configs; Oxlint's categories (`oxlint --rules`);
//               Biome's recommended set (`biome explain`)
//   directives  every disable comment in the measured files (source and tests) naming one of these
//               rules: its kind, the rules, its reason, the lines it covers and the code there, the
//               regexes on those lines (the census rows, out/regex/census/<repo>.jsonl), the
//               census's ESLint reports of the named rule on those lines (inline config ignored),
//               and whether each is still reported with inline config honoured
//
// Usage: node research/corpus/scripts/regex-markers.cjs [--repos a,b]
// Writes results/regex/markers.json.
"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const lib = require("./regex-lib.cjs");

const { ti } = lib;
const RULES = [
  "require-unicode-regexp",
  "prefer-named-capture-group",
  "no-useless-escape",
  "no-misleading-character-class",
  "no-control-regex",
  "no-invalid-regexp",
  "no-empty-character-class",
  "no-regex-spaces",
  "no-useless-backreference",
  "no-div-regex",
  "prefer-regex-literals",
  "prefer-regexp-exec",
  "prefer-regexp-test",
  "prefer-regexp-escape",
  "prefer-string-replace-all",
  "prefer-string-starts-ends-with",
  "prefer-string-match-all",
  "prefer-unicode-code-point-escapes",
  "better-regex",
  "no-unsafe-regex",
  "slow-regex",
  "super-linear-regex",
  "regex-complexity",
  "concise-regex",
  "unicode-aware-regex",
  "stateful-regex",
  "anchor-precedence",
  "duplicates-in-character-class",
  "empty-string-repetition",
  "existing-groups",
  "unused-named-groups",
  "no-empty-after-reluctant",
  "no-empty-alternatives",
  "no-empty-group",
  "single-char-in-character-classes",
  "single-character-alternation",
  "js-hoist-regexp",
  "no-unescaped-dynamic-string-in-regexp",
  "bad-match-all-arg",
  "bad-replace-all-arg",
  "useUnicodeRegex",
  "useNamedCaptureGroup",
  "useTopLevelRegex",
  "noUselessEscapeInRegex",
  "useRegexLiterals",
  "useRegexpTest",
  "useRegexpExec",
  "noAdjacentSpacesInRegex",
  "noDivRegex",
  "noEmptyCharacterClassInRegex",
  "noControlCharactersInRegex",
  "noMisleadingCharacterClass",
  "noUselessRegexBackrefs",
];
const PREFIX =
  "(?:@typescript-eslint/|typescript/|unicorn/|sonarjs/|eslint/|react-doctor/|oxc/|lint/[a-z]+/)?";
const RULE_RE = new RegExp(
  `(?:^|[^\\w/-])(${PREFIX}(?:${RULES.map((r) => r.replaceAll("-", "\\-")).join("|")})|regexp/[\\w-]+)(?![\\w-])`,
  "g"
);
const PLUGIN_RE =
  /eslint-plugin-regexp|plugin:regexp\/|["']regexp\/[\w-]+|\bregexpPlugin\b|from ["']eslint-plugin-regexp["']/;
const CONFIG_RE =
  /(?:^|\/)(?:\.eslintrc(?:\.(?:js|cjs|mjs|json|ya?ml))?|[^/]*eslintrc[^/]*\.json|eslint\.config\.(?:js|cjs|mjs|ts|mts|cts)|biome\.jsonc?|\.oxlintrc\.jsonc?|oxlint\.config\.(?:ts|mts|js|mjs|json)|vite\.config\.(?:ts|mts|js|mjs)|package\.json)$|(?:^|\/)eslint-config-[^/]+\/[^/]+\.(?:js|cjs|mjs)$|(?:^|\/)eslint-plugin-[^/]+\/[^/]*(?:config|index)[^/]*\.(?:js|cjs|mjs|ts)$/;
const SKIP_RE =
  /(?:^|\/)(?:node_modules|test|tests|__tests__|__testfixtures__|fixtures?|examples?|e2e|playground|bench(?:mark)?s?|\.vscode-test|templates?|evals?|docs?|perf-measures|runtime-tests)(?:\/|$)/;
const EXTENDS_RE =
  /\bextends\b|^\s*["'](?:plugin:|next\/|next["']|airbnb|standard|xo|prettier["']|eslint:|@[\w-]+\/eslint-config|eslint-config-)|\.configs\b|configs\[|"recommended"\s*:|\brecommended\s*:|require\(["'](?:@[\w-]+\/)?eslint-config|from ["'](?:@[\w-]+\/)?eslint-config|"preset"\s*:/;
const BLOCK_RE = /\bcategories\b\s*["']?\s*:/;
const DIRECTIVE =
  /(eslint-disable(?:-next-line|-line)?|eslint-enable|oxlint-disable(?:-next-line|-line)?|oxlint-enable|biome-ignore(?:-all|-start|-end)?)\b([^\n]*)/;
const WINDOW_YEARS = { "next.js": 3, vscode: 3 };

const gitIn = (dir, argv) =>
  ti.spawnSync("git", ["-C", dir, "-c", "core.quotePath=false", ...argv], {
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    maxBuffer: 1 << 28,
  });

const toolOf = (p, text) => {
  if (/biome\.jsonc?$/.test(p)) {
    return "biome";
  }
  if (/oxlint/.test(p)) {
    return "oxlint";
  }
  if (/vite\.config/.test(p)) {
    return "vite-plus";
  }
  if (/package\.json$/.test(p)) {
    return /^\s{2}"eslintConfig"/m.test(text)
      ? "eslint (package.json)"
      : "package.json";
  }
  return "eslint";
};

const blockFrom = (lines, i) => {
  let j = i;
  let depth = 0;
  const block = [];
  do {
    block.push(lines[j]);
    depth +=
      (lines[j].match(/[[{(]/g) ?? []).length -
      (lines[j].match(/[\]})]/g) ?? []).length;
    j++;
  } while (depth > 0 && j < lines.length && j - i < 15);
  return block.map((x) => x.trim()).join(" ");
};
// Every line naming a rule (with the options after it), every shared-config line, comment lines
// naming a rule, and lines naming eslint-plugin-regexp.
const configLines = (text) => {
  const lines = text.split("\n");
  const out = [];
  lines.forEach((t, i) => {
    RULE_RE.lastIndex = 0;
    const isComment = /^\s*(?:\/\/|\*|#|\/\*)/.test(t);
    if (RULE_RE.test(t) || PLUGIN_RE.test(t)) {
      if (isComment) {
        out.push({
          kind: "comment",
          line: i + 1,
          text: t.trim().slice(0, 300),
        });
        return;
      }
      const block = blockFrom(lines, i);
      RULE_RE.lastIndex = 0;
      out.push({
        kind: PLUGIN_RE.test(t) && !RULE_RE.test(t) ? "plugin" : "rule",
        line: i + 1,
        rules: [...block.matchAll(RULE_RE)].map((m) => m[1]),
        text: block.slice(0, 400),
      });
    } else if (BLOCK_RE.test(t) && !isComment) {
      out.push({
        kind: "shared",
        line: i + 1,
        text: blockFrom(lines, i).slice(0, 300),
      });
    } else if (EXTENDS_RE.test(t) && !isComment) {
      out.push({ kind: "shared", line: i + 1, text: t.trim().slice(0, 240) });
    }
  });
  return out;
};
// package.json: the eslintConfig key, and any dependency on eslint-plugin-regexp.
const packageLines = (text, pkg) => {
  const lines = text.split("\n");
  const out = [];
  if (pkg.eslintConfig !== undefined) {
    const at = lines.findIndex((l) => /^\s{2}"eslintConfig"\s*:/.test(l));
    const body = JSON.stringify(pkg.eslintConfig);
    RULE_RE.lastIndex = 0;
    const rules = [...` ${body}`.matchAll(RULE_RE)].map((m) => m[1]);
    out.push({
      kind: rules.length > 0 ? "rule" : "shared",
      line: at + 1,
      ...(rules.length > 0 ? { rules } : {}),
      text: `"eslintConfig": ${body}`.slice(0, 400),
    });
  }
  lines.forEach((l, i) => {
    if (/"eslint-plugin-regexp"\s*:/.test(l)) {
      out.push({ kind: "plugin", line: i + 1, text: l.trim() });
    }
  });
  return out;
};

const appliesTo = (repo, path) => {
  const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  return repo.include.filter(
    (inc) =>
      dir === "" ||
      inc === dir ||
      inc.startsWith(`${dir}/`) ||
      dir.startsWith(`${inc}/`)
  );
};

const configsOf = (name) => {
  const repo = lib.getRepo(name);
  const meta = lib.repoMeta(name);
  const history = join(lib.HISTORY_DIR, `${name}.git`);
  const hasHistory = existsSync(history);
  const dir = hasHistory ? history : repo.root;
  const sha = lib.shaOf(name);
  const since = (() => {
    if (!WINDOW_YEARS[name] || !hasHistory) {
      return null;
    }
    const d = new Date(
      gitIn(dir, ["log", "-1", "--format=%cI", sha]).stdout.trim()
    );
    d.setFullYear(d.getFullYear() - WINDOW_YEARS[name]);
    return d.toISOString().slice(0, 10);
  })();
  const all = gitIn(dir, ["ls-tree", "-r", "--name-only", sha]).stdout.split(
    "\n"
  );
  const paths = all
    .filter((p) => CONFIG_RE.test(p) && !SKIP_RE.test(p))
    // Ultracite: only the root configs it lints itself with (its presets are the subject)
    .filter((p) => name !== "ultracite" || !p.includes("/"));
  const out = [];
  const missing = [];
  const missingApplies = [];
  for (const p of paths.sort()) {
    const r = gitIn(dir, ["show", `${sha}:${p}`]);
    if (r.status !== 0) {
      missing.push(p);
      if (appliesTo(repo, p).length > 0 && !/package\.json$/.test(p)) {
        missingApplies.push(p);
      }
      continue;
    }
    const text = r.stdout;
    let lines;
    if (/package\.json$/.test(p)) {
      let pkg;
      try {
        pkg = JSON.parse(text);
      } catch {
        continue;
      }
      lines = packageLines(text, pkg);
      if (lines.length === 0) {
        continue;
      }
    } else if (/vite\.config/.test(p) && !/^\s*lint\s*:/m.test(text)) {
      continue;
    } else {
      lines = configLines(text);
    }
    const applies = appliesTo(repo, p);
    out.push({
      applies,
      appliesToMeasured: applies.length > 0,
      file: p,
      lines: lines.map((l) => {
        let added = null;
        if (hasHistory && (l.kind === "rule" || l.kind === "plugin")) {
          RULE_RE.lastIndex = 0;
          const needle =
            l.kind === "rule"
              ? (RULE_RE.exec(l.text)?.[1] ?? l.text)
              : l.text.includes("eslint-plugin-regexp")
                ? "eslint-plugin-regexp"
                : l.text.slice(0, 60);
          const first = gitIn(dir, [
            "log",
            sha,
            "--format=%H",
            "--reverse",
            ...(since ? [`--since=${since}`] : []),
            "-S",
            needle,
            "--",
            p,
          ])
            .stdout.split("\n")
            .find(Boolean);
          if (first) {
            const show = gitIn(dir, [
              "log",
              "-1",
              "--format=%cs%n%an%n%B",
              first,
            ]).stdout.split("\n");
            added = {
              date: show[0],
              message: show.slice(2).join("\n").trim().slice(0, 1500),
              sha: first,
              ...(since ? { window: `since ${since}` } : {}),
            };
          } else if (since) {
            added = {
              note: `added before ${since} (outside the window) or its blobs aren't in the clone`,
            };
          }
        }
        return {
          ...l,
          added,
          permalink: lib.dc.permalink(meta.github, sha, p, l.line),
        };
      }),
      tool: toolOf(p, text),
    });
  }
  return {
    configs: out,
    history: hasHistory,
    missing: missing.length,
    missingApplies,
    sha,
    since,
  };
};

// What shared configs set for these rules, from this repo's installed packages.
const sharedConfigs = () => {
  const pick = (rules) =>
    Object.fromEntries(
      Object.entries(rules ?? {}).filter(([k]) => {
        RULE_RE.lastIndex = 0;
        return RULE_RE.test(` ${k}`);
      })
    );
  const flat = (cfg) =>
    Array.isArray(cfg)
      ? Object.assign({}, ...cfg.map((c) => c.rules ?? {}))
      : (cfg?.rules ?? {});
  const js = require(require.resolve("@eslint/js", { paths: [lib.CLI] }));
  const out = {
    "@eslint/js all": pick(js.configs.all.rules),
    "@eslint/js recommended": pick(js.configs.recommended.rules),
    "eslint-plugin-sonarjs recommended": pick(
      lib.sonarjs.configs.recommended.rules
    ),
  };
  for (const c of ["recommended", "unopinionated", "all"]) {
    out[`eslint-plugin-unicorn ${c}`] = pick(flat(lib.unicorn.configs[c]));
  }
  for (const [k, v] of Object.entries(ti.tsPlugin.configs ?? {})) {
    const rules = pick(flat(v));
    if (Object.keys(rules).length) {
      out[`@typescript-eslint/eslint-plugin configs.${k}`] = rules;
    }
  }
  const oxRules = JSON.parse(
    ti.spawnSync(
      process.execPath,
      [ti.oxlintBin, "--rules", "--format", "json"],
      {
        encoding: "utf8",
        maxBuffer: 1 << 28,
      }
    ).stdout
  );
  out["oxlint categories"] = Object.fromEntries(
    oxRules
      .filter((r) => {
        RULE_RE.lastIndex = 0;
        return RULE_RE.test(` ${r.value}`);
      })
      .map((r) => [
        `${r.scope}/${r.value}`,
        {
          category: r.category,
          default: r.default,
          fix: r.fix,
          typeAware: r.type_aware,
        },
      ])
  );
  out["biome recommended"] = {};
  for (const n of RULES.filter((r) => /^(?:no|use)[A-Z]/.test(r))) {
    const text = ti.spawnSync(process.execPath, [ti.biomeBin, "explain", n], {
      encoding: "utf8",
    }).stdout;
    out["biome recommended"][n] = {
      category: /Diagnostic category: (\S+)/.exec(text)?.[1] ?? null,
      defaultSeverity: /Default severity: (\S+)/.exec(text)?.[1] ?? null,
      fix:
        /- Fix: (\S+)/.exec(text)?.[1] ??
        (/No fix available/.test(text) ? "none" : null),
      recommended: /This rule is recommended/.test(text),
    };
  }
  out.versions = {
    "@eslint/js": lib.dc.versionOf("@eslint/js", lib.CLI),
    "@typescript-eslint/eslint-plugin": lib.dc.versionOf(
      "@typescript-eslint/eslint-plugin",
      lib.CLI
    ),
    "eslint-plugin-sonarjs": lib.dc.versionOf("eslint-plugin-sonarjs", lib.CLI),
    "eslint-plugin-unicorn": ti.unicornVersion,
  };
  return out;
};

// Which census-pass ESLint rule names a directive's rule name maps to.
const BIOME_TO_ESLINT = Object.fromEntries(
  Object.values(lib.CONCEPTS)
    .filter((c) => c.biome && c.eslint)
    .map((c) => [c.biome.split("/")[1], c.eslint])
);
const censusRule = (r) => {
  const bare = r.replace(
    /^(?:eslint|@typescript-eslint|typescript|lint\/[a-z]+)\//,
    ""
  );
  if (BIOME_TO_ESLINT[bare]) {
    return [BIOME_TO_ESLINT[bare]];
  }
  return Object.keys(lib.ESLINT_CORE_RULES).includes(bare) ? [bare] : [];
};

const directivesOf = (name) => {
  const repo = lib.getRepo(name);
  const rows = lib.censusRows(name);
  const rowsByFile = new Map();
  for (const r of rows) {
    const list = rowsByFile.get(r.rel) ?? [];
    list.push(r);
    rowsByFile.set(r.rel, list);
  }
  const out = [];
  for (const { rel, test } of lib.filesOf(name)) {
    const text = readFileSync(join(repo.root, rel), "utf8");
    if (!/(?:eslint|oxlint)-(?:disable|enable)|biome-ignore/.test(text)) {
      continue;
    }
    const lines = text.split("\n");
    lines.forEach((l, i) => {
      const m = DIRECTIVE.exec(l);
      if (!m || /-enable$/.test(m[1]) || m[1] === "biome-ignore-end") {
        return;
      }
      const ruleText = m[1].startsWith("biome")
        ? m[2].split(/:\s/)[0]
        : m[2].split(/\s--\s/)[0];
      RULE_RE.lastIndex = 0;
      const named = [...` ${ruleText}`.matchAll(RULE_RE)].map((x) => x[1]);
      if (named.length === 0) {
        return;
      }
      let from;
      let to;
      if (/-line$/.test(m[1]) && !/next-line$/.test(m[1])) {
        from = i + 1;
        to = i + 1;
      } else if (/next-line$/.test(m[1]) || m[1] === "biome-ignore") {
        from = i + 2;
        to = i + 2;
      } else {
        const enable = lines.findIndex(
          (x, k) => k > i && /(?:eslint|oxlint)-enable|biome-ignore-end/.test(x)
        );
        from = i + 1;
        to = enable === -1 ? lines.length : enable + 1;
      }
      const inRange = (line) => line >= from && line <= to;
      const regexes = (rowsByFile.get(rel) ?? []).filter(
        (r) => r.line <= to && r.endLine >= from
      );
      const ruleNames = named.flatMap(censusRule);
      const reports = regexes.flatMap((r) =>
        r.eslint
          .filter((x) => ruleNames.includes(x.rule) && inRange(x.line))
          .map((x) => ({ regex: r.id, reported: x.reported, rule: x.rule }))
      );
      out.push({
        covers: { from, to },
        coversText: (lines[from - 1] ?? "").trim().slice(0, 200),
        file: rel,
        kind: m[1],
        line: i + 1,
        permalink: lib.permalink(name, rel, i + 1),
        rawReports: reports.length,
        reason:
          (m[1].startsWith("biome")
            ? m[2].split(/:\s/).slice(1).join(": ")
            : m[2].split(/\s--\s/)[1]
          )
            ?.replace(/\*\/\s*\}?\s*$/, "")
            .trim() || null,
        regexes: regexes.map((r) => ({
          flags: r.flags,
          id: r.id,
          kind: r.kind,
          raw: r.raw.slice(0, 200),
          rules: [
            ...new Set(
              r.eslint
                .filter((x) => !x.rule.startsWith("variant/"))
                .map((x) => x.rule)
            ),
          ].sort(),
        })),
        reportedReports: reports.filter((x) => x.reported).length,
        rules: named,
        stillReportedBy: m[1].startsWith("biome")
          ? "ESLint and Oxlint, which don't read biome-ignore"
          : "Biome, which doesn't read eslint-/oxlint-disable",
        test,
      });
    });
  }
  return out;
};

const main = () => {
  const repos = lib.selectedRepos(lib.ALL);
  const result = {
    generated: new Date().toISOString(),
    note: "See the header of regex-markers.cjs. configs: lint configs at the pinned commit, with lines naming these rules (kind rule) or eslint-plugin-regexp (kind plugin), shared-config and category lines (kind shared) and comments naming a rule (kind comment); `applies` lists the measured directories a config sits above. shared: what installed shared configs set. directives: disable comments in the measured files naming one of these rules, the regexes on the lines they cover, and the census's ESLint reports there (rawReports, inline config ignored; reportedReports, inline config honoured).",
    repos: {},
    rules: RULES,
    shared: sharedConfigs(),
    tools: lib.toolVersions(),
  };
  for (const name of repos) {
    const c = configsOf(name);
    const directives = directivesOf(name);
    result.repos[name] = {
      ...c,
      directives,
      directivesByRule: directives
        .flatMap((d) => d.rules)
        .reduce((o, r) => ({ ...o, [r]: (o[r] ?? 0) + 1 }), {}),
      eslintPluginRegexp: c.configs.some((x) =>
        x.lines.some((l) => l.kind === "plugin")
      ),
      set: lib.setOf(name),
    };
    const ruleLines = c.configs.flatMap((x) =>
      x.lines
        .filter((l) => l.kind === "rule" || l.kind === "plugin")
        .map((l) => ({ ...l, applies: x.appliesToMeasured, file: x.file }))
    );
    const shared = c.configs.flatMap((x) =>
      x.lines
        .filter((l) => l.kind === "shared")
        .map((l) => ({ ...l, applies: x.appliesToMeasured, file: x.file }))
    );
    console.log(
      `${name}: ${c.configs.length} configs, ${ruleLines.length} rule/plugin lines, ${shared.length} shared lines, ${directives.length} directives${c.missing ? `, ${c.missing} blobs missing (${c.missingApplies.length} above measured code)` : ""}`
    );
    for (const l of ruleLines) {
      console.log(
        `   ${l.applies ? "" : "(elsewhere) "}${l.file}:${l.line} ${l.text.slice(0, 150)} (${l.added?.date ?? "?"} ${l.added?.sha?.slice(0, 10) ?? ""})`
      );
    }
    for (const l of shared.filter((x) => x.applies).slice(0, 8)) {
      console.log(`   shared ${l.file}:${l.line} ${l.text.slice(0, 120)}`);
    }
    for (const d of directives) {
      console.log(
        `   directive ${d.file}:${d.line} ${d.kind} ${d.rules.join(",")} reason=${JSON.stringify(d.reason)} regexes=${d.regexes.length} raw=${d.rawReports} reported=${d.reportedReports} :: ${d.coversText.slice(0, 90)}`
      );
    }
  }
  lib.writeJson(join(lib.RESULTS_DIR, "markers.json"), lib.scrubDeep(result));
};

main();
