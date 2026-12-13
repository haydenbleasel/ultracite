// History of object-type declarations and method signatures in the eight corpus repos (the history
// clones; only `git log`, with GIT_NO_LAZY_FETCH=1 so a missing blob is never fetched).
//
//   churn     every mainline commit (--first-parent) that changes a measured TypeScript file (the
//             layouts in length-history.cjs SCOPES), over all the history the clone has and in the
//             three-year window before the pinned commit (Next.js and VS Code over the window only):
//             object aliases converted to interfaces (a removed `type X = {` and an added
//             `interface X` in the same file), interfaces converted to aliases, method signatures
//             converted to function-typed properties (a removed `name(…): T` line with no body and
//             an added `name: (…) => T` line of the same name in the same file) and back, and the
//             object aliases and interfaces each commit adds as new declarations, by year. Commits
//             with 10+ conversions of one kind are bulk conversions.
//   adoption  each commit that adds or removes a lint config line naming consistent-type-definitions,
//             method-signature-style or their Biome names, or a tsconfig line setting
//             strictFunctionTypes (`git log -S` over config files), with its message verbatim
//   keywords  commits whose message mentions bivariance, strictFunctionTypes, method signatures,
//             index signatures, declaration merging, or interfaces against type aliases, as a
//             worksheet for the hand reading in history-labels.json
//
// Line-based: a declaration split oddly across lines can be missed, and a converted declaration
// that also moved files is counted as one added and one removed. Read the worksheet, not just the
// counts.
//
// Usage: node research/corpus/scripts/tvi-history.cjs [--repos zod] [--keywords-only]
// (--keywords-only keeps the churn and adoption of the last full run and redoes the keywords)
// Writes results/type-vs-interface/history.json and out/type-vs-interface/history-worksheet.md.
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const lib = require("./tvi-lib.cjs");
const lh = require("./length-history.cjs");

const CORE8 = [
  "zod",
  "hono",
  "trpc",
  "vite",
  "astro",
  "excalidraw",
  "next.js",
  "vscode",
];
const WINDOW_ONLY = new Set(["next.js", "vscode"]);
const BULK = 10;
const env = { ...process.env, GIT_NO_LAZY_FETCH: "1" };
const gitDir = (name) => join(lib.HISTORY_DIR, `${name}.git`);
const git = (name, argv) =>
  spawnSync(
    "git",
    ["-C", gitDir(name), "-c", "core.quotePath=false", ...argv],
    {
      encoding: "utf8",
      env,
      maxBuffer: 1 << 30,
    }
  );

const ALIAS_LINE =
  /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?type\s+([A-Za-z_$][\w$]*)\b[^=]*=\s*\{/u;
const INTERFACE_LINE =
  /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?interface\s+([A-Za-z_$][\w$]*)\b/u;
// a method signature on one line: name(…): T with no body
const METHOD_LINE =
  /^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*(?:<[^>]*>)?\s*\(.*\)\s*:\s*[^{=]+[;,]?\s*$/u;
const PROPERTY_FN_LINE =
  /^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:\s*(?:<[^>]*>\s*)?\(.*\)\s*=>/u;
const TS_FILE = /\.(?:[cm]?ts|tsx)$/u;
const KEYWORDS =
  /bivarian|strictFunctionTypes|method[- ]signature[- ]style|method shorthand|shorthand method|property signature|consistent-type-definitions|useConsistentTypeDefinitions|useConsistentMethodSignatures|interface-over-type-literal|index signature|declaration merging|interface merging|merge[sd]? (?:the |an |with )?interfaces?|augment(?:ation|ing)? (?:the |an )?interface|type alias(?:es)? (?:to|into|instead|over|vs)|interfaces? (?:to|into|instead of|over|vs\.?) (?:type|alias)|(?:type|alias)e?s? (?:\w+ ){0,2}(?:to|into) interfaces?\b|interface over type|type over interface|prefer (?:interface|type)s? (?:over|to|instead)|(?:change|convert|switch|turn)\w* [\w$]+ (?:from \w+ )?(?:to|into) (?:an? )?(?:interface|type alias)\b/iu;

const namesOf = (lines, re) => {
  const out = new Map();
  for (const l of lines) {
    const m = re.exec(l);
    if (m) {
      out.set(m[1], (out.get(m[1]) ?? 0) + 1);
    }
  }
  return out;
};
const paired = (removed, added) => {
  let n = 0;
  for (const [k, v] of removed) {
    n += Math.min(v, added.get(k) ?? 0);
  }
  return n;
};
const total = (m) => [...m.values()].reduce((a, b) => a + b, 0);

const churn = (name) =>
  new Promise((resolveChurn, reject) => {
    const sha = lib.shaOf(name);
    const pinnedTime = Number(
      git(name, ["log", "-1", "--format=%ct", sha]).stdout.trim()
    );
    const since = pinnedTime - lh.WINDOW_DAYS * 86_400;
    const child = spawn(
      "git",
      [
        "-C",
        gitDir(name),
        "-c",
        "core.quotePath=false",
        "log",
        sha,
        "--first-parent",
        "--diff-merges=first-parent",
        "-p",
        "-U0",
        "--no-renames",
        "--no-color",
        "--no-ext-diff",
        "--format=@@@COMMIT %H %ct %s",
        ...(WINDOW_ONLY.has(name) ? [`--since=${since}`] : []),
        "--",
        ...lh.SCOPES[name],
      ],
      { env }
    );
    const commits = [];
    let commit = null;
    let file = null;
    let stderr = "";
    let buf = "";
    child.stderr.on("data", (d) => {
      stderr += d;
    });
    const finishFile = () => {
      if (
        !commit ||
        !file ||
        !TS_FILE.test(file.path) ||
        /\.d\.[cm]?ts$/u.test(file.path)
      ) {
        file = null;
        return;
      }
      const ra = namesOf(file.removed, ALIAS_LINE);
      const ai = namesOf(file.added, INTERFACE_LINE);
      const ri = namesOf(file.removed, INTERFACE_LINE);
      const aa = namesOf(file.added, ALIAS_LINE);
      const rm = namesOf(file.removed, METHOD_LINE);
      const ap = namesOf(file.added, PROPERTY_FN_LINE);
      const rp = namesOf(file.removed, PROPERTY_FN_LINE);
      const am = namesOf(file.added, METHOD_LINE);
      const c = commit.counts;
      const a2i = paired(ra, ai);
      const i2a = paired(ri, aa);
      c.aliasToInterface += a2i;
      c.interfaceToAlias += i2a;
      c.methodToProperty += paired(rm, ap);
      c.propertyToMethod += paired(rp, am);
      c.newInterfaces += Math.max(0, total(ai) - a2i - total(ri));
      c.newObjectAliases += Math.max(0, total(aa) - i2a - total(ra));
      if (a2i + i2a + paired(rm, ap) + paired(rp, am) > 0) {
        commit.files.push(file.path);
      }
      file = null;
    };
    const finishCommit = () => {
      finishFile();
      if (commit) {
        commits.push(commit);
      }
      commit = null;
    };
    const onLine = (line) => {
      if (line.startsWith("@@@COMMIT ")) {
        finishCommit();
        const [, hash, time, ...rest] = line.split(" ");
        commit = {
          counts: {
            aliasToInterface: 0,
            interfaceToAlias: 0,
            methodToProperty: 0,
            newInterfaces: 0,
            newObjectAliases: 0,
            propertyToMethod: 0,
          },
          files: [],
          hash,
          inWindow: Number(time) >= since,
          subject: rest.join(" "),
          time: Number(time),
        };
        return;
      }
      if (line.startsWith("diff --git ")) {
        finishFile();
        const m = / b\/(.*)$/u.exec(line);
        file = { added: [], path: m ? m[1] : "", removed: [] };
        return;
      }
      if (!file || line.startsWith("+++") || line.startsWith("---")) {
        return;
      }
      if (line.startsWith("+")) {
        file.added.push(line.slice(1));
      } else if (line.startsWith("-")) {
        file.removed.push(line.slice(1));
      }
    };
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      buf += d;
      let nl = buf.indexOf("\n");
      while (nl !== -1) {
        onLine(buf.slice(0, nl));
        buf = buf.slice(nl + 1);
        nl = buf.indexOf("\n");
      }
    });
    child.on("close", (code) => {
      if (buf) {
        onLine(buf);
      }
      finishCommit();
      if (code !== 0) {
        reject(
          new Error(`git log failed for ${name}: ${stderr.slice(0, 500)}`)
        );
        return;
      }
      resolveChurn({ commits, since });
    });
  });

const CONFIG_PATHS = [
  ":(glob)**/eslint.config.*",
  ":(glob)**/.eslintrc*",
  ":(glob)**/biome.json*",
  ":(glob)**/.oxlintrc*",
  ":(glob)**/vite.config.*",
  ":(glob)**/tsconfig*.json",
  ":(glob)**/tslint.json",
  ":(glob)**/package.json",
];
const ADOPTION_TERMS = [
  "consistent-type-definitions",
  "method-signature-style",
  "useConsistentTypeDefinitions",
  "useConsistentMethodSignatures",
  "interface-over-type-literal",
  "strictFunctionTypes",
];
const adoption = (name) => {
  const sha = lib.shaOf(name);
  const out = [];
  for (const term of ADOPTION_TERMS) {
    const r = git(name, [
      "log",
      sha,
      `-S${term}`,
      "--format=@@@%H%x00%ct%x00%s%x00%b",
      "--name-only",
      "--",
      ...CONFIG_PATHS,
    ]);
    if (r.status !== 0) {
      out.push({ error: lib.scrub(r.stderr.slice(0, 300)), term });
      continue;
    }
    for (const chunk of r.stdout.split("@@@").filter(Boolean)) {
      const [hash, time, subject, rest] = chunk.split("\u0000");
      const lines = (rest ?? "").split("\n");
      const files = lines
        .filter((l) => /\S/u.test(l) && CONFIG_PATHS.some(() => true))
        .slice(-20);
      const diff = git(name, [
        "show",
        hash,
        "--format=",
        "-U0",
        "--no-color",
        "--",
        ...CONFIG_PATHS,
      ]).stdout;
      const changed = diff
        .split("\n")
        .filter((l) => /^[+-][^+-]/u.test(l) && l.includes(term))
        .map((l) => l.slice(0, 300));
      out.push({
        body: lines.join("\n").trim().slice(0, 1500),
        date: new Date(Number(time) * 1000).toISOString().slice(0, 10),
        files,
        hash,
        lines: changed,
        subject,
        term,
        url: `https://github.com/${lib.fn.githubOf(name)}/commit/${hash}`,
      });
    }
  }
  return out;
};

const keywords = (name) => {
  const sha = lib.shaOf(name);
  const r = git(name, [
    "log",
    sha,
    "--first-parent",
    "--format=%H%x00%ct%x00%s%x00%b%x1e",
  ]);
  return r.stdout
    .split("\u001e")
    .map((c) => c.replace(/^\n/u, ""))
    .filter(Boolean)
    .map((c) => {
      const [hash, time, subject, body] = c.split("\u0000");
      return { body: (body ?? "").trim(), hash, subject, time: Number(time) };
    })
    .filter((c) => KEYWORDS.test(c.subject) || KEYWORDS.test(c.body))
    .map((c) => ({
      body: c.body.slice(0, 2000),
      date: new Date(c.time * 1000).toISOString().slice(0, 10),
      hash: c.hash,
      matched: (KEYWORDS.exec(`${c.subject}\n${c.body}`) ?? [""])[0],
      subject: c.subject,
      url: `https://github.com/${lib.fn.githubOf(name)}/commit/${c.hash}`,
    }));
};

const summariseChurn = (commits, since) => {
  const pick = (cs) => {
    const s = {
      aliasToInterface: 0,
      commits: cs.length,
      interfaceToAlias: 0,
      methodToProperty: 0,
      newInterfaces: 0,
      newObjectAliases: 0,
      propertyToMethod: 0,
    };
    for (const c of cs) {
      for (const k of Object.keys(c.counts)) {
        s[k] += c.counts[k];
      }
    }
    s.newInterfaceShare =
      s.newInterfaces + s.newObjectAliases
        ? s.newInterfaces / (s.newInterfaces + s.newObjectAliases)
        : null;
    return s;
  };
  const byYear = {};
  for (const c of commits) {
    const y = new Date(c.time * 1000).getUTCFullYear();
    (byYear[y] ??= []).push(c);
  }
  const bulk = commits
    .filter((c) =>
      Object.entries(c.counts).some(
        ([k, v]) => !k.startsWith("new") && v >= BULK
      )
    )
    .map((c) => ({
      counts: c.counts,
      date: new Date(c.time * 1000).toISOString().slice(0, 10),
      files: c.files.length,
      hash: c.hash,
      subject: c.subject,
    }));
  const singles = commits
    .filter((c) => {
      const n =
        c.counts.aliasToInterface +
        c.counts.interfaceToAlias +
        c.counts.methodToProperty +
        c.counts.propertyToMethod;
      return n > 0 && n < BULK;
    })
    .map((c) => ({
      counts: c.counts,
      date: new Date(c.time * 1000).toISOString().slice(0, 10),
      hash: c.hash,
      subject: c.subject,
    }));
  return {
    all: pick(commits),
    bulk,
    byYear: Object.fromEntries(
      Object.entries(byYear).map(([y, cs]) => [y, pick(cs)])
    ),
    first: commits.length
      ? new Date(commits[commits.length - 1].time * 1000)
          .toISOString()
          .slice(0, 10)
      : null,
    singles: singles.slice(0, 200),
    singlesCount: singles.length,
    window: pick(commits.filter((c) => c.time >= since)),
  };
};

const main = async () => {
  const repos = lib.selectedRepos(CORE8).filter((r) => CORE8.includes(r));
  const out = {
    bulkThreshold: BULK,
    generatedAt: new Date().toISOString().slice(0, 10),
    repos: {},
    windowDays: lh.WINDOW_DAYS,
  };
  const sheet = ["# Type-definition history worksheet", ""];
  const prevPath = join(lib.RESULTS_DIR, "history.json");
  const prev = lib.flag("keywords-only") ? lib.readJson(prevPath) : null;
  for (const name of repos) {
    const t0 = Date.now();
    let ch;
    let ad;
    let commits = [];
    if (prev) {
      ch = prev.repos[name].churn;
      ad = prev.repos[name].adoption;
    } else {
      const c = await churn(name);
      commits = c.commits;
      ch = summariseChurn(c.commits, c.since);
      ad = adoption(name);
    }
    const kw = keywords(name);
    out.repos[name] = {
      adoption: ad,
      churn: ch,
      keywordCommits: kw,
      scopes: lh.SCOPES[name],
      sha: lib.shaOf(name),
      windowOnly: WINDOW_ONLY.has(name),
    };
    sheet.push(`## ${name}`, "", "### Bulk conversions", "");
    for (const b of ch.bulk) {
      sheet.push(
        `- ${b.date} ${b.hash.slice(0, 10)} ${JSON.stringify(b.counts)} ${b.subject}`
      );
    }
    sheet.push("", "### Adoption", "");
    for (const a of ad) {
      sheet.push(
        `- ${a.date ?? ""} ${a.hash?.slice(0, 10) ?? ""} [${a.term}] ${a.subject ?? a.error}`,
        ...(a.lines ?? []).map((l) => `    ${l}`)
      );
    }
    sheet.push("", "### Keyword commits", "");
    for (const k of kw) {
      sheet.push(
        `- ${k.date} ${k.hash.slice(0, 10)} (${k.matched}) ${k.subject}`,
        ...(k.body ? [`    ${k.body.slice(0, 400).replaceAll("\n", " ")}`] : [])
      );
    }
    sheet.push("");
    console.log(
      `${name}: ${commits.length || ch.all.commits} commits (${Math.round((Date.now() - t0) / 1000)} s); all ${JSON.stringify(ch.all)}; bulk ${ch.bulk.length}; adoption ${ad.length}; keywords ${kw.length}`
    );
  }
  lib.writeJson(
    join(
      lib.RESULTS_DIR,
      repos.length === CORE8.length ? "history.json" : "history-partial.json"
    ),
    lib.scrubDeep(out)
  );
  writeFileSync(
    join(lib.OUT_DIR, "history-worksheet.md"),
    `${sheet.join("\n")}\n`
  );
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
