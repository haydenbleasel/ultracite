// The type-check overlay for the swallowed-errors topic: type-check a pinned repo with some files'
// text swapped, and list the diagnostics that are new. Copied from tvi-lib.cjs, which this topic
// can't load (it reaches length-lib.cjs, which loads SonarJS). swe-lib.cjs's guard throws if
// anything below resolves that plugin.
"use strict";

const { dirname, join, relative, resolve, sep } = require("node:path");

const l = require("./swe-lib.cjs");
const { getRepo } = require("./collect-files.cjs");

const { rootOf, ts } = l;
const TS_EXT = /\.(?:ts|tsx|mts|cts)$/u;

const TSCONFIG = {
  astro: "packages/astro/tsconfig.build.json",
  excalidraw: "tsconfig.json",
  hono: "tsconfig.build.json",
  "next.js": "packages/next/tsconfig.json",
  radix: "packages/react/primitive/tsconfig.json",
  "react-aria": "tsconfig.json",
  shadcn: "apps/v4/tsconfig.json",
  supabase: "apps/studio/tsconfig.json",
  trpc: "tsconfig.json",
  ultracite: "packages/cli/tsconfig.json",
  vite: "packages/vite/src/node/tsconfig.json",
  vscode: "src/tsconfig.base.json",
  zod: "tsconfig.json",
};
// Radix's and Supabase's tsconfigs extend workspace packages that aren't in their sparse clones.
// Their compiler options, read at the pinned commits with `gh api` (read-only), are merged under the
// repo's own options, so `strict` and the rest are what the repo builds with.
const MISSING_BASES = {
  radix: {
    compilerOptions: {
      // internal/typescript-config/base.json, then react-library.json
      declaration: true,
      declarationMap: true,
      esModuleInterop: true,
      incremental: false,
      isolatedModules: true,
      jsx: "react-jsx",
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleDetection: "force",
      moduleResolution: "Bundler",
      noUncheckedIndexedAccess: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      strict: true,
      target: "ES2022",
    },
    from: [
      "https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/internal/typescript-config/base.json",
      "https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/internal/typescript-config/react-library.json",
    ],
  },
  supabase: {
    compilerOptions: {
      // packages/tsconfig/base.json, then nextjs.json
      declaration: false,
      declarationMap: false,
      esModuleInterop: true,
      forceConsistentCasingInFileNames: true,
      incremental: true,
      inlineSources: false,
      isolatedModules: true,
      jsx: "preserve",
      module: "preserve",
      noEmit: true,
      noErrorTruncation: true,
      noUnusedLocals: false,
      noUnusedParameters: false,
      preserveWatchOutput: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      strict: true,
      target: "ES2021",
    },
    from: [
      "https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/packages/tsconfig/base.json",
      "https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/packages/tsconfig/nextjs.json",
    ],
  },
};
// The repo's compiler options as its tsconfig resolves them, with emit turned off. `extends` chains
// that leave the clone (Radix's and Supabase's bases) can't be read; `missingBase` says so.
const tsconfigOptions = (name) => {
  const root = rootOf(name);
  const configPath = join(root, TSCONFIG[name]);
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    return { error: ts.flattenDiagnosticMessageText(error.messageText, " ") };
  }
  const parsed = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    dirname(configPath)
  );
  const missingBase = parsed.errors
    .filter((e) => e.code === 6053 || e.code === 5083)
    .map((e) => ts.flattenDiagnosticMessageText(e.messageText, " "));
  let { options } = parsed;
  let baseFrom = null;
  if (missingBase.length > 0 && MISSING_BASES[name]) {
    const base = ts.convertCompilerOptionsFromJson(
      MISSING_BASES[name].compilerOptions,
      dirname(configPath)
    ).options;
    options = { ...base, ...parsed.options };
    baseFrom = MISSING_BASES[name].from;
  }
  return {
    baseFrom,
    configPath,
    fileNames: parsed.fileNames,
    missingBase,
    options,
    raw: config,
  };
};
// One program per repo: roots are the measured source files plus every TypeScript file the
// tsconfig itself includes under the measured directories (declaration files that declare
// globals, tests), with the overlay's files swapped in. `extraOptions` overrides compiler options
// (the strict sensitivity run). Workspace packages resolve to their source through
// import-cycles-lib.cjs's resolver when TypeScript's own resolution fails.
let icCache = null;
const ic = () => {
  icCache ??= require("./import-cycles-lib.cjs");
  return icCache;
};
const buildProgram = (
  name,
  { overlay = null, extraOptions = {}, roots = null } = {}
) => {
  const root = rootOf(name);
  const cfg = tsconfigOptions(name);
  if (cfg.error) {
    return { error: cfg.error };
  }
  const options = {
    ...cfg.options,
    composite: false,
    declaration: false,
    declarationMap: false,
    emitDeclarationOnly: false,
    incremental: false,
    noEmit: true,
    tsBuildInfoFile: undefined,
    ...extraOptions,
  };
  const host = ts.createCompilerHost(options, true);
  if (overlay) {
    const readFile = host.readFile.bind(host);
    const getSourceFile = host.getSourceFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    host.readFile = (f) => overlay.get(resolve(f)) ?? readFile(f);
    host.fileExists = (f) => overlay.has(resolve(f)) || fileExists(f);
    host.getSourceFile = (f, lang, onError, create) => {
      const text = overlay.get(resolve(f));
      if (text !== undefined) {
        return ts.createSourceFile(f, text, lang, true);
      }
      return getSourceFile(f, lang, onError, create);
    };
  }
  const { resolveSpec } = ic().makeResolver(root, options, host);
  let resolved = 0;
  let unresolved = 0;
  host.resolveModuleNameLiterals = (literals, containingFile) =>
    literals.map((lit) => {
      const r = ts.resolveModuleName(lit.text, containingFile, options, host);
      if (r.resolvedModule) {
        resolved += 1;
        return r;
      }
      const f = resolveSpec(lit.text, containingFile);
      if (!f.file) {
        unresolved += 1;
        return { resolvedModule: undefined };
      }
      let extension;
      try {
        extension = ts.extensionFromPath(f.file);
      } catch {
        unresolved += 1;
        return { resolvedModule: undefined };
      }
      resolved += 1;
      return {
        resolvedModule: {
          extension,
          isExternalLibraryImport: false,
          resolvedFileName: f.file,
        },
      };
    });
  const measured = new Set(
    (
      roots ??
      l
        .filesOf(name)
        .filter((f) => f.group === "source")
        .map((f) => f.rel)
    ).map((r) => join(root, r))
  );
  const includes = getRepo(name).include.map((d) => join(root, d) + sep);
  for (const f of cfg.fileNames) {
    if (TS_EXT.test(f) && includes.some((d) => f.startsWith(d))) {
      measured.add(f);
    }
  }
  const program = ts.createProgram({
    host,
    options,
    rootNames: [...measured],
  });
  return {
    baseFrom: cfg.baseFrom,
    host,
    missingBase: cfg.missingBase,
    options,
    program,
    resolution: () => ({ resolved, unresolved }),
    root,
    rootCount: measured.size,
  };
};
const diagnosticsOf = (built) => {
  const { program, root } = built;
  return ts.getPreEmitDiagnostics(program).map((d) => ({
    code: d.code,
    file: d.file ? relative(root, d.file.fileName).split(sep).join("/") : null,
    line: d.file
      ? d.file.getLineAndCharacterOfPosition(d.start).line + 1
      : null,
    message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    start: d.start ?? null,
  }));
};
// Diagnostics new after a change, matched by code, file and message (not line), as multisets.
const newDiagnostics = (before, after) => {
  const key = (d) => `${d.file}|${d.code}|${d.message}`;
  const counts = new Map();
  for (const d of before) {
    counts.set(key(d), (counts.get(key(d)) ?? 0) + 1);
  }
  const out = [];
  for (const d of after) {
    const k = key(d);
    if ((counts.get(k) ?? 0) > 0) {
      counts.set(k, counts.get(k) - 1);
    } else {
      out.push(d);
    }
  }
  return out;
};

module.exports = {
  TSCONFIG,
  buildProgram,
  diagnosticsOf,
  newDiagnostics,
  tsconfigOptions,
};
