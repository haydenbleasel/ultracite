// Policy: what each measured project configures and documents about file names, and the disable
// comments that name a file-naming rule.
//
// Files are read at each repo's pinned commit: from the history clone (`git ls-tree` and
// `git cat-file --batch` on `<sha>:<path>`) for the eight corpus repos, falling back to the shallow
// clone's own objects and checkout (the same commit) when the history clone lacks a blob; from the
// shallow, sparse clone for the four React codebases; and from HEAD for Ultracite. Every git
// command runs with GIT_NO_LAZY_FETCH=1, so a missing blob is counted as unreadable and never
// fetched. Nothing from a clone runs.
//
//   configs     every ESLint (flat and legacy, `eslintConfig` in package.json), Biome, Oxlint,
//               Stylelint and Vite+ (`lint:` in vite.config.*) config in the repo root, in the
//               measured directories, in their parents, and in the repo's own eslint-config
//               packages: each line naming a file-name rule or plugin (`filename`
//               inside a string, `filenames/`, `check-file`, `useFilenamingConvention`,
//               `naming-convention`, `unicorn`), the preset it extends (eslint-plugin-unicorn's
//               `recommended` and `all` turn on `unicorn/filename-case`, eslint-plugin-github's
//               `recommended` turns on its filename rule, Oxlint's `style` category turns on
//               `unicorn/filename-case`), `import/no-unresolved` with `caseSensitive`, and
//               `case-sensitive-paths-webpack-plugin` (also looked for in webpack, Next.js, Rspack,
//               Rsbuild, CRACO and Vue CLI configs), each with its options and a permalink. For
//               Ultracite, the presets its config extends are expanded and only the three rules kept
//               (summary.presetsWithoutTheRules lists the rest)
//   packages    every package.json (and pnpm-workspace.yaml catalog) line naming
//               eslint-plugin-unicorn, eslint-plugin-filenames, eslint-plugin-check-file,
//               @biomejs/biome, oxlint, eslint-plugin-github or case-sensitive-paths-webpack-plugin
//   tsconfig    every tsconfig*.json line setting forceConsistentCasingInFileNames, and for each
//               measured directory its nearest tsconfig.json with the `extends` chain and where (if
//               anywhere) the flag is set; TypeScript defaults it to true since 5.0
//   docs        every line about file naming in CONTRIBUTING*, README* (root, measured
//               directories and their parents), docs/**/*.md(x), .github/**/*.md, AGENTS.md,
//               CLAUDE.md and agent instruction folders (.agents, .claude, .cursor), verbatim, prose
//               only (fenced code skipped). The summary's documentedConvention keeps contributor
//               docs' lines with a file word, a case word and a rule word ("use", "should", "file
//               names"), and naming headings (with their prose)
//               that mention files and state a case style; other naming headings go to
//               namingSectionsNotAboutFiles
//   directives  every eslint-disable*, oxlint-disable* and biome-ignore comment naming
//               filename-case, filenames, check-file or useFilenamingConvention in the topic's
//               inventory (filenames-lib.cjs inventoryFiles), with the file's category
//
// Whether a repo's file names follow its stated convention is left to the inventory scripts.
//
// Usage: node research/corpus/scripts/filenames-markers.cjs [--repos a,b]
// Writes results/filenames/markers.json.
"use strict";

const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");

const env = { ...process.env, GIT_NO_LAZY_FETCH: "1" };
const gitIn = (dir, argv, opts = {}) =>
  spawnSync("git", ["-C", dir, "-c", "core.quotePath=false", ...argv], {
    encoding: "utf8",
    env,
    maxBuffer: 1 << 30,
    ...opts,
  });

// ── what's looked for ──────────────────────────────────────────────────
const LINT_CONFIG =
  /(?:^|\/)(?:\.eslintrc(?:\.(?:js|cjs|mjs|json|ya?ml))?|eslint\.config\.(?:js|cjs|mjs|ts|mts|cts)|biome\.jsonc?|\.oxlintrc\.jsonc?|oxlint\.config\.(?:ts|mts|js|mjs|json)|\.stylelintrc(?:\.(?:js|cjs|mjs|json|ya?ml))?|stylelint\.config\.(?:js|cjs|mjs|ts)|vite\.config\.(?:ts|mts|js|mjs))$/;
// files of an eslint-config package inside the repo (a shared config the measured code may extend;
// eslint-plugin packages hold rule sources, not settings, and are left out)
const SHARED_CONFIG_FILE =
  /(?:^|\/)[^/]*eslint-config[^/]*\/(?:[^/]+\/)*[^/]+\.(?:js|cjs|mjs|ts|json)$/;
const WEBPACK_LIKE =
  /(?:^|\/)(?:webpack|next|rspack|rsbuild|craco|vue)\.config\.(?:js|cjs|mjs|ts)$/;
const SKIP_RE =
  /(?:^|\/)(?:node_modules|test|tests|__tests__|__testfixtures__|fixtures?|examples?|e2e|playground|bench(?:mark)?s?|templates?|test-fixtures|runtime-tests|perf-measures|evals?)(?:\/|$)/;
// A file-name rule: `filename` inside a string shaped like a rule name, with at most a plugin
// prefix ('unicorn/filename-case', 'github/filenames-match-regex',
// 'copilot-local/no-funny-filename'; not `__filename`, a path such as an ignore pattern, or a
// `filename:` option of a build plugin), `filenames/`, check-file and Biome's rule. Also recorded:
// naming-convention (typescript-eslint's, about identifiers, not files) and every line naming
// unicorn.
const FILENAME_RULE_RE =
  /["'`](?:@[\w-]+\/)?(?:[\w-]+\/)?[\w-]*(?<!_)filenam(?:e|es|ing)[\w-]*["'`]|(?<![\w-])filenames\/[\w-]+|check-file|useFilenamingConvention/i;
const NAMING_CONVENTION_RE = /naming-convention/;
const UNICORN_RE = /unicorn/i;
// Ultracite's own presets, imported by path or package name
const ULTRACITE_PRESET_RE =
  /packages\/cli\/config\/(oxlint|biome|eslint)\/([\w/-]+?)\/(?:index\.mjs|biome\.jsonc|eslint\.config\.mjs)|["']ultracite\/(oxlint|biome|eslint)\/([\w/-]+)["']/;
const BIOME_ALL_RE = /"all"\s*:\s*true/;
const UNRESOLVED_RE = /no-unresolved|caseSensitive/;
const CASE_PLUGIN_RE = /case-sensitive-paths|CaseSensitivePaths/;
const CATEGORIES_RE = /\bcategories\b\s*["']?\s*:/;
const UNICORN_PRESET_RE =
  /plugin:unicorn\/([\w-]+)|unicorn\w*\.configs(?:\.([\w-]+)|\[\s*["']([\w/-]+)["']\s*\])|["']unicorn\/(recommended|all|unopinionated)["']/i;
const GITHUB_PRESET_RE =
  /plugin:github\/([\w-]+)|github\.getFlatConfigs\(\)\.([\w-]+)|\bgithub\.configs(?:\.([\w-]+)|\[\s*["']([\w/-]+)["']\s*\])/;
const PACKAGES = [
  "eslint-plugin-unicorn",
  "eslint-plugin-filenames",
  "eslint-plugin-check-file",
  "@biomejs/biome",
  "oxlint",
  "eslint-plugin-github",
  "case-sensitive-paths-webpack-plugin",
];
const PACKAGE_RE = new RegExp(
  `^\\s*["']?(${PACKAGES.map((p) => p.replace(/[/.@-]/g, "\\$&")).join("|")})["']?\\s*:\\s*(.*?),?\\s*$`
);
const DOC_RE =
  /file ?names?\b|\bfilenames?\b|kebab[- ]case|naming conventions?|name your files|name (?:the |your |new )?(?:source )?files?\b/i;
const CASE_WORD_RE =
  /PascalCase|camelCase|snake_case|lower ?case|lower-case|upper ?case/i;
const CONVENTION_WORDS =
  /kebab|pascal|camel|snake|lower ?case|lower-case|upper ?case|\bcase\b|convention|naming|\bnamed?\b/i;
// A line that states how files are named: a file word and a case or convention word on the line.
const FILE_WORD_RE = /file ?names?|\bfilenames?\b|\bfiles?\b/i;
const CASE_CONVENTION_RE =
  /kebab|pascal|camel|snake|lower ?case|lower-case|upper ?case|naming conventions?/i;
const NAMING_HEADING_RE = /^\s*(?:#{1,6}\s|\*\*).*\bnaming\b/i;
// a case style named in prose (stricter than CASE_CONVENTION_RE, which also takes "naming convention")
const CASE_STYLE_RE =
  /kebab|pascal|camel|snake|lower ?case|lower-case|upper ?case|hyphens?\b|dashes\b|with dash\b/i;
// a doc line that states a rule ("Use camelCase for files") or names file names outright, which
// keeps prose that merely has a file word and a case word in one line (sort orders, event
// formats) out of the summary
const STATES_RULE_RE =
  /\b(?:use|named?|should|must|prefer)\b|\bfile ?names?\b|\bfilenames?\b/i;
// the three rules the post is about, as they appear in a preset's settings
const THREE_RULES_RE =
  /filename-case|filenames-match-regex|filenames\/match-regex|useFilenamingConvention/;
const CONTRIBUTOR_KINDS = new Set([
  "contributing",
  "agent instructions",
  "github",
]);
const docKind = (p) => {
  const base = p.slice(p.lastIndexOf("/") + 1);
  if (
    /^(?:AGENTS|CLAUDE)\.md$/i.test(base) ||
    /(?:^|\/)(?:\.agents|\.claude|\.cursor)\//.test(p)
  ) {
    return "agent instructions";
  }
  if (/contributing/i.test(p)) {
    return "contributing";
  }
  if (/(?:^|\/)\.github\//.test(p)) {
    return "github";
  }
  return /^readme/i.test(base) ? "readme" : "docs";
};
const DIRECTIVE =
  /(eslint-disable(?:-next-line|-line)?|oxlint-disable(?:-next-line|-line)?|biome-ignore(?:-all|-start)?)\b([^\n]*)/;
const DIRECTIVE_RULE_RE =
  /filename-case|filenames|check-file|useFilenamingConvention|filenames-match-regex|filename/;

// ── reading a repo at its pinned commit ────────────────────────────────
// Sources, in order: the history clone, the shallow clone's objects, the shallow clone's checkout.
const sourcesOf = (name) => {
  const repo = L.getRepo(name);
  const history = join(L.HISTORY_DIR, `${name}.git`);
  if (name === "ultracite") {
    return {
      listDir: repo.root,
      readDirs: [repo.root],
      rev: "HEAD",
      root: repo.root,
    };
  }
  const sha = L.PINNED[name];
  const shallowHead = gitIn(repo.root, ["rev-parse", "HEAD"]).stdout.trim();
  if (shallowHead !== sha) {
    throw new Error(
      `${name}: the shallow clone is at ${shallowHead}, not ${sha}`
    );
  }
  const hasHistory = existsSync(history);
  return {
    checkout: repo.root,
    listDir: hasHistory ? history : repo.root,
    readDirs: hasHistory ? [history, repo.root] : [repo.root],
    rev: sha,
    root: repo.root,
  };
};
// Reads many `<rev>:<path>` blobs with one `git cat-file --batch` per source; a path no source has
// is null.
const readMany = (src, paths) => {
  const out = new Map();
  let todo = [...new Set(paths)];
  for (const dir of src.readDirs) {
    if (todo.length === 0) {
      break;
    }
    const r = spawnSync("git", ["-C", dir, "cat-file", "--batch"], {
      env,
      input: `${todo.map((p) => `${src.rev}:${p}`).join("\n")}\n`,
      maxBuffer: 1 << 30,
    });
    const buf = r.stdout;
    let pos = 0;
    let k = 0;
    const still = [];
    while (pos < buf.length && k < todo.length) {
      const nl = buf.indexOf(10, pos);
      if (nl === -1) {
        break;
      }
      const header = buf.slice(pos, nl).toString("utf8");
      const path = todo[k++];
      if (/ (?:missing|ambiguous)$/.test(header)) {
        still.push(path);
        pos = nl + 1;
        continue;
      }
      const size = Number(header.split(" ")[2]);
      out.set(path, {
        source: dir === src.listDir ? "history clone" : "shallow clone",
        text: buf.slice(nl + 1, nl + 1 + size).toString("utf8"),
      });
      pos = nl + 1 + size + 1;
    }
    todo = [...still, ...todo.slice(k)];
  }
  // a sparse checkout's file on disk (same commit), when no object store has the blob
  if (src.checkout) {
    const still = [];
    for (const p of todo) {
      const abs = join(src.checkout, p);
      if (existsSync(abs)) {
        out.set(p, {
          source: "shallow checkout",
          text: readFileSync(abs, "utf8"),
        });
      } else {
        still.push(p);
      }
    }
    todo = still;
  }
  for (const p of todo) {
    out.set(p, null);
  }
  return out;
};
const listFiles = (src) =>
  gitIn(src.listDir, ["ls-tree", "-r", "--name-only", src.rev])
    .stdout.split("\n")
    .filter(Boolean);

const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
// The measured directories a path's directory sits above (or inside).
const appliesTo = (include, path) => {
  const dir = dirOf(path);
  return include.filter(
    (inc) =>
      dir === "" ||
      inc === dir ||
      inc.startsWith(`${dir}/`) ||
      dir.startsWith(`${inc}/`)
  );
};

// ── config lines ───────────────────────────────────────────────────────
const blockFrom = (lines, i, max = 40) => {
  let j = i;
  let depth = 0;
  const block = [];
  do {
    block.push(lines[j]);
    depth +=
      (lines[j].match(/[[{(]/g) ?? []).length -
      (lines[j].match(/[\]})]/g) ?? []).length;
    j++;
  } while (depth > 0 && j < lines.length && j - i < max);
  return block.map((x) => x.trim()).join(" ");
};
const presetOf = (text) => {
  const u = UNICORN_PRESET_RE.exec(text);
  if (u) {
    const config = u[1] ?? u[2] ?? u[3] ?? u[4];
    return {
      config: `eslint-plugin-unicorn ${config}`,
      enablesFilenameCase: /^(?:flat\/)?(?:recommended|all)$/.test(config),
    };
  }
  const g = GITHUB_PRESET_RE.exec(text);
  if (g) {
    const config = g[1] ?? g[2] ?? g[3] ?? g[4];
    return {
      config: `eslint-plugin-github ${config}`,
      enablesFilenameCase: config === "recommended",
    };
  }
  return null;
};
const configLines = (text, tool) => {
  const lines = text.split("\n");
  const out = [];
  lines.forEach((t, i) => {
    const isComment = /^\s*(?:\/\/|\*|#|\/\*)/.test(t);
    const terms = [];
    if (FILENAME_RULE_RE.test(t)) {
      terms.push("filename rule");
    }
    if (NAMING_CONVENTION_RE.test(t)) {
      terms.push("naming-convention");
    }
    if (UNICORN_RE.test(t)) {
      terms.push("unicorn");
    }
    const ultracite = ULTRACITE_PRESET_RE.exec(t);
    if (ultracite) {
      terms.push("ultracite preset");
    }
    if (tool === "biome" && BIOME_ALL_RE.test(t)) {
      terms.push("biome all");
    }
    if (UNRESOLVED_RE.test(t)) {
      terms.push("no-unresolved");
    }
    if (CASE_PLUGIN_RE.test(t)) {
      terms.push("case-sensitive-paths");
    }
    const categories =
      (tool === "oxlint" || tool === "vite-plus") && CATEGORIES_RE.test(t);
    if (categories) {
      terms.push("oxlint categories");
    }
    if (terms.length === 0) {
      return;
    }
    const block = isComment ? t.trim() : blockFrom(lines, i);
    const preset = presetOf(t);
    out.push({
      kind: isComment ? "comment" : "line",
      line: i + 1,
      ...(preset ? { preset } : {}),
      ...(ultracite
        ? {
            ultracitePreset: `${ultracite[1] ?? ultracite[3]}/${ultracite[2] ?? ultracite[4]}`,
          }
        : {}),
      ...(categories
        ? {
            styleCategoryOn:
              /(?:^|[\s{,])["']?style["']?\s*:\s*["'](?:error|warn|deny)/.test(
                block
              ),
          }
        : {}),
      terms,
      text: block.slice(0, 600),
    });
  });
  return out;
};
const toolOf = (p) => {
  if (/biome\.jsonc?$/.test(p)) {
    return "biome";
  }
  if (/oxlint/.test(p)) {
    return "oxlint";
  }
  if (/stylelint/.test(p)) {
    return "stylelint";
  }
  if (/vite\.config/.test(p)) {
    return "vite-plus";
  }
  if (WEBPACK_LIKE.test(p)) {
    return "bundler config";
  }
  if (SHARED_CONFIG_FILE.test(p)) {
    return "repo's own eslint-config package";
  }
  return "eslint";
};

// ── package.json ───────────────────────────────────────────────────────
const packageLines = (text) => {
  const out = [];
  let section = null;
  text.split("\n").forEach((l, i) => {
    const s =
      /^\s*"(dependencies|devDependencies|peerDependencies|optionalDependencies|catalog|catalogs)"\s*:/.exec(
        l
      );
    if (s) {
      section = s[1];
    }
    const m = PACKAGE_RE.exec(l);
    if (m) {
      out.push({
        line: i + 1,
        package: m[1],
        section,
        spec: m[2].replace(/^["']|["']$/g, ""),
        text: l.trim(),
      });
    }
  });
  return out;
};
const yamlCatalogLines = (text) =>
  text
    .split("\n")
    .map((l, i) => ({ l, line: i + 1 }))
    .filter(({ l }) => PACKAGE_RE.test(l))
    .map(({ l, line }) => {
      const m = PACKAGE_RE.exec(l);
      return {
        line,
        package: m[1],
        section: "pnpm-workspace.yaml",
        spec: m[2].replace(/^["']|["']$/g, ""),
        text: l.trim(),
      };
    });

// ── tsconfig ───────────────────────────────────────────────────────────
const parseJsonc = (text) => {
  try {
    return JSON.parse(L.stripJsonc(text));
  } catch {
    return null;
  }
};
const FLAG = "forceConsistentCasingInFileNames";
const resolveExtends = (from, spec, files, pkgDirs) => {
  const withJson = (p) => (/\.json$/.test(p) ? p : `${p}.json`);
  const norm = (p) => {
    const parts = [];
    for (const seg of p.split("/")) {
      if (seg === "..") {
        parts.pop();
      } else if (seg !== "." && seg !== "") {
        parts.push(seg);
      }
    }
    return parts.join("/");
  };
  if (spec.startsWith(".")) {
    const base = norm(`${dirOf(from)}/${spec}`);
    for (const cand of [withJson(base), `${base}/tsconfig.json`, base]) {
      if (files.has(cand)) {
        return { path: cand };
      }
    }
    return { path: withJson(base), unresolved: "not in the repo" };
  }
  // a package: the repo's own workspace package, or an external one
  const m = /^(@[^/]+\/[^/]+|[^/]+)(?:\/(.*))?$/.exec(spec);
  const dir = m ? pkgDirs.get(m[1]) : undefined;
  if (dir === undefined) {
    return { external: spec };
  }
  const sub = m[2] ?? "tsconfig.json";
  const base = dir ? `${dir}/${sub}` : sub;
  for (const cand of [withJson(base), `${base}/tsconfig.json`, base]) {
    if (files.has(cand)) {
      return { path: cand };
    }
  }
  return { path: withJson(base), unresolved: "not in the repo" };
};

const main = async () => {
  const repos = L.selectedRepos(L.ALL);
  const result = {
    generated: new Date().toISOString(),
    note: "See the header of filenames-markers.cjs. Paths are repo-relative; permalinks point at the pinned commit (Ultracite: HEAD). `source` says which clone a file was read from; `unreadable` counts files whose blob no clone has (never fetched).",
    presets: {
      "eslint-plugin-github recommended":
        "turns on its file-name rule (the installed eslint-plugin-github's recommended config sets filenames/match-regex to ^[a-z0-9-]+(.[a-z0-9-]+)?$)",
      "eslint-plugin-unicorn recommended and all":
        "turn on unicorn/filename-case (kebab-case by default)",
      "eslint-plugin-unicorn unopinionated": "leaves unicorn/filename-case off",
      "oxlint style category":
        "turns on unicorn/filename-case when the unicorn plugin is enabled (it is by default)",
      "biome recommended": "does not include useFilenamingConvention",
      typescript:
        "forceConsistentCasingInFileNames defaults to true since TypeScript 5.0",
    },
    repos: {},
    tools: L.toolVersions(),
  };
  // what the installed presets say, checked rather than assumed
  try {
    const gh = await L.importDefault(L.githubPluginEntry);
    const rec = gh.configs?.recommended;
    const rules = Array.isArray(rec)
      ? Object.assign({}, ...rec.map((x) => x.rules ?? {}))
      : (rec?.rules ?? {});
    result.presetsChecked = {
      "eslint-plugin-github recommended": Object.fromEntries(
        Object.entries(rules).filter(([k]) => /filename/.test(k))
      ),
    };
  } catch (error) {
    result.presetsChecked = { error: String(error).slice(0, 200) };
  }
  // what Ultracite's own presets set for the three rules (this repo's files, not a clone)
  const ultraciteSettings = {
    biome: L.biomeSettings(),
    oxlint: await L.oxlintSettings(),
  };
  for (const name of repos) {
    const started = Date.now();
    const repo = L.getRepo(name);
    const src = sourcesOf(name);
    const include = repo.include;
    const files = listFiles(src);
    const fileSet = new Set(files);
    const headSha =
      name === "ultracite"
        ? gitIn(src.root, ["rev-parse", "HEAD"]).stdout.trim()
        : src.rev;
    const permalink = (p, line) =>
      `https://github.com/${L.githubOf(name)}/blob/${headSha}/${p}#L${line}`;

    // which files to read
    const configPaths = files.filter((p) => {
      if (SKIP_RE.test(p)) {
        return false;
      }
      if (LINT_CONFIG.test(p) || WEBPACK_LIKE.test(p)) {
        return appliesTo(include, p).length > 0;
      }
      return SHARED_CONFIG_FILE.test(p) && !/\.d\.ts$/.test(p);
    });
    const pkgPaths = files.filter(
      (p) =>
        /(?:^|\/)package\.json$/.test(p) ||
        /(?:^|\/)pnpm-workspace\.yaml$/.test(p)
    );
    const tsPaths = files.filter((p) => /(?:^|\/)tsconfig[^/]*\.json$/.test(p));
    const docPaths = files.filter((p) => {
      if (
        !/\.(?:md|mdx|markdown|txt|mdc)$/i.test(p) &&
        !/(?:^|\/)(?:CONTRIBUTING|README)[^/]*$/i.test(p)
      ) {
        return false;
      }
      const base = p.slice(p.lastIndexOf("/") + 1);
      if (/^(?:AGENTS|CLAUDE)\.md$/i.test(base)) {
        return true;
      }
      if (/(?:^|\/)(?:\.agents|\.claude|\.cursor|\.github)\//.test(p)) {
        return true;
      }
      if (/^contributing/i.test(base) || /(?:^|\/)contributing\//i.test(p)) {
        return true;
      }
      if (SKIP_RE.test(p) && !/(?:^|\/)docs\//.test(p)) {
        return false;
      }
      if (/(?:^|\/)docs\//.test(p) && /\.mdx?$/i.test(p)) {
        return true;
      }
      if (/^readme/i.test(base)) {
        // the root's, the measured directories' parents' and those inside them
        return appliesTo(include, p).length > 0;
      }
      return false;
    });
    const texts = readMany(src, [
      ...configPaths,
      ...pkgPaths,
      ...tsPaths,
      ...docPaths,
    ]);
    const unreadable = (paths) => paths.filter((p) => texts.get(p) === null);

    // configs
    const configs = [];
    for (const p of configPaths) {
      const t = texts.get(p);
      if (!t) {
        continue;
      }
      const tool = toolOf(p);
      if (tool === "vite-plus" && !/^\s*lint\s*:/m.test(t.text)) {
        continue;
      }
      const lines = configLines(t.text, tool);
      configs.push({
        applies: appliesTo(include, p),
        file: p,
        lines: lines.map((l) => ({ ...l, permalink: permalink(p, l.line) })),
        source: t.source,
        tool,
      });
    }
    // eslintConfig in package.json counts as a config
    const packages = [];
    for (const p of pkgPaths) {
      const t = texts.get(p);
      if (!t) {
        continue;
      }
      const lines = /\.yaml$/.test(p)
        ? yamlCatalogLines(t.text)
        : packageLines(t.text);
      if (/package\.json$/.test(p)) {
        const pkg = parseJsonc(t.text);
        if (pkg?.eslintConfig && appliesTo(include, p).length > 0) {
          const at = t.text
            .split("\n")
            .findIndex((l) => /^\s{2}"eslintConfig"\s*:/.test(l));
          configs.push({
            applies: appliesTo(include, p),
            file: p,
            lines: configLines(
              JSON.stringify(pkg.eslintConfig, null, 2),
              "eslint"
            ).map((l) => ({
              ...l,
              line: at + 1,
              note: "inside eslintConfig; the line number is the key's",
              permalink: permalink(p, at + 1),
            })),
            source: t.source,
            tool: "eslint (package.json)",
          });
        }
      }
      if (lines.length > 0) {
        packages.push({
          file: p,
          lines: lines.map((l) => ({ ...l, permalink: permalink(p, l.line) })),
          outsideMeasured: SKIP_RE.test(p),
          source: t.source,
        });
      }
    }
    // tsconfig
    const pkgDirs = new Map();
    for (const p of pkgPaths.filter((x) => /package\.json$/.test(x))) {
      const pkg = texts.get(p) ? parseJsonc(texts.get(p).text) : null;
      if (pkg?.name) {
        pkgDirs.set(pkg.name, dirOf(p));
      }
    }
    const tsconfigs = [];
    for (const p of tsPaths) {
      const t = texts.get(p);
      if (!t) {
        continue;
      }
      t.text.split("\n").forEach((l, i) => {
        if (l.includes(FLAG)) {
          tsconfigs.push({
            file: p,
            line: i + 1,
            outsideMeasured: SKIP_RE.test(p),
            permalink: permalink(p, i + 1),
            text: l.trim(),
          });
        }
      });
    }
    const chains = [];
    for (const inc of include) {
      // the nearest tsconfig.json at or above the measured directory
      let dir = inc;
      let start = null;
      for (;;) {
        const cand = dir ? `${dir}/tsconfig.json` : "tsconfig.json";
        if (fileSet.has(cand)) {
          start = cand;
          break;
        }
        if (!dir) {
          break;
        }
        dir = dirOf(dir);
      }
      const chain = [];
      let cur = start ? { path: start } : null;
      let setAt = null;
      while (cur && chain.length < 10) {
        if (cur.external || cur.unresolved) {
          chain.push(cur);
          break;
        }
        const t =
          texts.get(cur.path) ?? readMany(src, [cur.path]).get(cur.path);
        if (!t) {
          chain.push({ path: cur.path, unreadable: true });
          break;
        }
        const json = parseJsonc(t.text);
        const value = json?.compilerOptions?.[FLAG];
        const lineNo =
          t.text.split("\n").findIndex((l) => l.includes(FLAG)) + 1;
        chain.push({
          path: cur.path,
          ...(value === undefined
            ? {}
            : { value, line: lineNo, permalink: permalink(cur.path, lineNo) }),
          ...(json ? {} : { parseError: true }),
        });
        if (value !== undefined && setAt === null) {
          setAt = { path: cur.path, value };
        }
        const ext = json?.extends;
        const next = Array.isArray(ext) ? ext.at(-1) : ext;
        // with several bases the last one wins; the others are recorded
        if (Array.isArray(ext) && ext.length > 1) {
          chain.at(-1).extendsAll = ext;
        }
        cur =
          typeof next === "string"
            ? resolveExtends(cur.path, next, fileSet, pkgDirs)
            : null;
      }
      chains.push({
        chain,
        effective: setAt
          ? setAt
          : chain.some((c) => c.external || c.unreadable || c.unresolved)
            ? "not set in the readable chain (an external or unreadable base may set it)"
            : "not set (TypeScript's default, true since 5.0)",
        include: inc,
        tsconfig: start,
      });
    }
    // the TypeScript version the root or measured packages ask for
    const typescript = [];
    for (const p of pkgPaths) {
      if (SKIP_RE.test(p) || appliesTo(include, p).length === 0) {
        continue;
      }
      const t = texts.get(p);
      if (!t) {
        continue;
      }
      t.text.split("\n").forEach((l, i) => {
        const m =
          /^\s*["']?typescript["']?\s*:\s*["']?([^"',]+)["']?,?\s*$/.exec(l);
        if (m) {
          typescript.push({ file: p, line: i + 1, spec: m[1] });
        }
      });
    }

    // docs
    const docs = [];
    for (const p of docPaths) {
      const t = texts.get(p);
      if (!t) {
        continue;
      }
      const lines = t.text.split("\n");
      // prose only: lines inside fenced code blocks (and twoslash `@filename:` markers) are code
      let fenced = false;
      lines.forEach((l, i) => {
        if (/^\s*(?:```|~~~)/.test(l)) {
          fenced = !fenced;
          return;
        }
        if (fenced || /@filename:/.test(l)) {
          return;
        }
        const near = `${lines[i - 1] ?? ""}\n${l}\n${lines[i + 1] ?? ""}`;
        const heading = NAMING_HEADING_RE.test(l);
        const hit =
          heading ||
          DOC_RE.test(l) ||
          (CASE_WORD_RE.test(l) && /\bfiles?\b|file ?names?/i.test(near));
        if (!hit) {
          return;
        }
        // a heading about naming: the prose under it, up to the next heading (12 lines at most)
        let section = null;
        if (heading) {
          section = [];
          let inFence = false;
          for (let k = i + 1; k < lines.length && section.length < 12; k++) {
            if (/^\s*#{1,6}\s/.test(lines[k])) {
              break;
            }
            if (/^\s*(?:```|~~~)/.test(lines[k])) {
              inFence = !inFence;
              continue;
            }
            if (!inFence && lines[k].trim()) {
              section.push({ line: k + 1, text: lines[k] });
            }
          }
        }
        docs.push({
          conventionWords: CONVENTION_WORDS.test(l),
          fileNaming: FILE_WORD_RE.test(l) && CASE_CONVENTION_RE.test(l),
          ...(section
            ? {
                // extensions in the section's backticked example names (`my-page.mdx`), which show
                // what kind of file a convention is about
                exampleExtensions: [
                  ...new Set(
                    [l, ...section.map((x) => x.text)]
                      .join("\n")
                      .match(/`[^`\s]*\.[a-z0-9]+`/gi)
                      ?.map((x) =>
                        x.slice(x.lastIndexOf(".") + 1, -1).toLowerCase()
                      ) ?? []
                  ),
                ],
                heading: true,
                mentionsFiles: [l, ...section.map((x) => x.text)].some((x) =>
                  FILE_WORD_RE.test(x)
                ),
                section,
                statesCase: [l, ...section.map((x) => x.text)].some((x) =>
                  CASE_STYLE_RE.test(x)
                ),
              }
            : {}),
          file: p,
          kind: docKind(p),
          line: i + 1,
          permalink: permalink(p, i + 1),
          text:
            l.length > 800 ? `${l.slice(0, 800)} [cut at 800 characters]` : l,
        });
      });
    }

    // directives in the topic's inventory
    const directives = [];
    let inventory = [];
    try {
      inventory = L.inventoryFiles(name);
    } catch (error) {
      directives.push({ error: L.scrub(String(error).slice(0, 300)) });
    }
    for (const { rel, category } of inventory) {
      const abs = join(repo.root, rel);
      if (!existsSync(abs)) {
        continue;
      }
      const text = readFileSync(abs, "utf8");
      if (!/(?:eslint|oxlint)-disable|biome-ignore/.test(text)) {
        continue;
      }
      text.split("\n").forEach((l, i) => {
        const m = DIRECTIVE.exec(l);
        if (!m) {
          return;
        }
        const ruleText = m[1].startsWith("biome")
          ? m[2].split(/:\s/)[0]
          : m[2].split(/\s--\s/)[0];
        if (!DIRECTIVE_RULE_RE.test(ruleText)) {
          return;
        }
        directives.push({
          category,
          comment: l.trim().slice(0, 400),
          file: rel,
          kind: m[1],
          line: i + 1,
          permalink: permalink(rel, i + 1),
          rules:
            ruleText.match(
              /[\w@/-]*(?:filename|filenames|check-file|useFilenamingConvention)[\w/-]*/gi
            ) ?? [],
        });
      });
    }

    // summary
    const namingLines = configs.flatMap((c) =>
      c.lines
        .filter(
          (l) =>
            l.kind === "line" &&
            (l.terms.includes("filename rule") ||
              l.preset ||
              l.styleCategoryOn ||
              l.ultracitePreset ||
              l.terms.includes("biome all"))
        )
        .map((l) => ({ ...l, file: c.file, tool: c.tool }))
    );
    const rules = [];
    const presetsWithoutTheRules = [];
    for (const l of namingLines) {
      if (l.terms.includes("filename rule") && !/^\s*import\b/.test(l.text)) {
        const rule =
          /(?:["'`]|\b)((?:@[\w-]+\/)?(?:[\w-]+\/)?(?:filename-case|filenames\/[\w-]+|filenames-match-regex|check-file\/[\w-]+|useFilenamingConvention|[\w-]*(?<!_)filenam(?:e|es|ing)[\w-]*))/.exec(
            l.text
          )?.[1] ?? null;
        rules.push({
          file: l.file,
          how: "configured by name",
          line: l.line,
          permalink: l.permalink,
          rule,
          setting: l.text.slice(0, 400),
          tool: l.tool,
        });
      }
      if (l.preset) {
        rules.push({
          file: l.file,
          how: `preset: ${l.preset.config}`,
          line: l.line,
          permalink: l.permalink,
          rule: l.preset.enablesFilenameCase
            ? "unicorn/filename-case (from the preset)"
            : null,
          setting: l.text.slice(0, 300),
          tool: l.tool,
        });
      }
      if (l.ultracitePreset) {
        const [tool, preset] = l.ultracitePreset.split(/\/(.*)/);
        const settings = ultraciteSettings[tool]?.[preset] ?? null;
        const names = settings
          ? [
              ...new Set([
                ...Object.keys(settings.rules ?? {}),
                ...(settings.overrides ?? []).flatMap((o) =>
                  Object.keys(o.rules ?? {})
                ),
                ...(settings.top === undefined
                  ? []
                  : ["useFilenamingConvention"]),
                ...(settings.overrides ?? [])
                  .filter((o) => o.setting !== undefined)
                  .map(() => "useFilenamingConvention (override)"),
              ]),
            ].filter((r) => THREE_RULES_RE.test(r))
          : [];
        if (names.length === 0) {
          presetsWithoutTheRules.push({
            file: l.file,
            line: l.line,
            preset: l.ultracitePreset,
          });
        } else {
          rules.push({
            file: l.file,
            how: `Ultracite preset: ${l.ultracitePreset}`,
            line: l.line,
            permalink: l.permalink,
            rule: names.join(", "),
            setting: l.text.slice(0, 300),
            presetSettings: settings,
            tool: l.tool,
          });
        }
      }
      if (l.terms.includes("biome all")) {
        rules.push({
          file: l.file,
          how: 'Biome "all": true (every rule, useFilenamingConvention included, in the Biome versions that had it)',
          line: l.line,
          permalink: l.permalink,
          rule: "useFilenamingConvention (from all)",
          setting: l.text.slice(0, 300),
          tool: l.tool,
        });
      }
      if (l.styleCategoryOn) {
        rules.push({
          file: l.file,
          how: "oxlint style category",
          line: l.line,
          permalink: l.permalink,
          rule: "unicorn/filename-case (from the style category)",
          setting: l.text.slice(0, 300),
          tool: l.tool,
        });
      }
    }
    // what the contributor docs (CONTRIBUTING, agent instructions, .github) say about file names:
    // lines with a file word and a case or convention word, and naming headings whose heading or
    // prose mentions files and states a case style (or whose heading says "naming convention").
    // Naming headings about anything else (components, branches, tests) are listed apart.
    const headingAboutFiles = (d) =>
      d.heading &&
      d.mentionsFiles &&
      (d.statesCase || CASE_CONVENTION_RE.test(d.text));
    const statesFileNaming = (d) => d.fileNaming && STATES_RULE_RE.test(d.text);
    const conventionDocs = docs.filter(
      (d) =>
        CONTRIBUTOR_KINDS.has(d.kind) &&
        (statesFileNaming(d) || headingAboutFiles(d))
    );
    const otherNamingSections = docs.filter(
      (d) =>
        CONTRIBUTOR_KINDS.has(d.kind) &&
        d.heading &&
        !conventionDocs.includes(d)
    );
    result.repos[name] = {
      configs,
      directives,
      docs,
      files: {
        configs: configPaths.length,
        docs: docPaths.length,
        packageJson: pkgPaths.length,
        tsconfigs: tsPaths.length,
      },
      inventoryFiles: inventory.length,
      packages,
      rev: headSha,
      set: L.setOf(name),
      sourceNote:
        name === "ultracite"
          ? "the worktree at HEAD"
          : existsSync(join(L.HISTORY_DIR, `${name}.git`))
            ? "history clone at the pinned commit, then the shallow clone (same commit)"
            : "shallow, sparse clone at the pinned commit",
      summary: {
        caseSensitivePlugin: [
          ...configs.flatMap((c) =>
            c.lines
              .filter((l) => l.terms.includes("case-sensitive-paths"))
              .map((l) => `${c.file}:${l.line}`)
          ),
          ...packages.flatMap((p) =>
            p.lines
              .filter(
                (l) => l.package === "case-sensitive-paths-webpack-plugin"
              )
              .map((l) => `${p.file}:${l.line}`)
          ),
        ],
        documentedConvention: conventionDocs.map((d) => ({
          file: d.file,
          kind: d.kind,
          line: d.line,
          permalink: d.permalink,
          text: d.text.trim(),
          ...(d.section
            ? {
                exampleExtensions: d.exampleExtensions,
                section: d.section.map((x) => `${x.line}: ${x.text.trim()}`),
                statesCase: d.statesCase,
              }
            : {}),
        })),
        documentedElsewhere: docs
          .filter((d) => !CONTRIBUTOR_KINDS.has(d.kind) && statesFileNaming(d))
          .map((d) => ({
            file: d.file,
            kind: d.kind,
            line: d.line,
            text: d.text.trim().slice(0, 300),
          })),
        directivesByRule: L.countBy(
          directives.flatMap((d) => d.rules ?? []),
          (r) => r
        ),
        forceConsistentCasing: chains.map((c) => ({
          effective: c.effective,
          include: c.include,
          tsconfig: c.tsconfig,
        })),
        namingRules: rules,
        namingSectionsNotAboutFiles: otherNamingSections.map((d) => ({
          file: d.file,
          kind: d.kind,
          line: d.line,
          text: d.text.trim(),
        })),
        noUnresolvedCaseSensitive: configs.flatMap((c) =>
          c.lines
            .filter((l) => l.terms.includes("no-unresolved"))
            .map((l) => ({
              file: c.file,
              line: l.line,
              text: l.text.slice(0, 200),
            }))
        ),
        presetsWithoutTheRules,
        pluginPackages: L.countBy(
          packages
            .filter((p) => !p.outsideMeasured)
            .flatMap((p) => p.lines.map((l) => l.package)),
          (x) => x
        ),
        typescript,
      },
      tsconfig: { chains, lines: tsconfigs },
      unreadable: {
        configs: unreadable(configPaths),
        // contributor docs (CONTRIBUTING, agent instructions, .github) no clone has, by name
        contributorDocs: unreadable(docPaths).filter((p) =>
          CONTRIBUTOR_KINDS.has(docKind(p))
        ),
        docs: unreadable(docPaths).length,
        docsExamples: unreadable(docPaths).slice(0, 10),
        packageJson: unreadable(pkgPaths).length,
        tsconfigs: unreadable(tsPaths).length,
      },
    };
    const s = result.repos[name].summary;
    console.log(
      `${name}: ${configs.length} configs read (${result.repos[name].unreadable.configs.length} unreadable), ${rules.length} naming-rule settings, ${docs.length} doc lines (${conventionDocs.length} convention lines in contributor docs), ${directives.length} directives, plugins ${JSON.stringify(s.pluginPackages)}, in ${Math.round((Date.now() - started) / 1000)} s`
    );
    for (const r of rules) {
      console.log(
        `   ${r.file}:${r.line} ${r.how} ${r.rule ?? ""} :: ${r.setting.slice(0, 140)}`
      );
    }
  }
  L.writeJson(join(L.RESULTS_DIR, "markers.json"), result);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
