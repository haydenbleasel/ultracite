// The behaviour oracle for the three agent-experiment subjects of the loose-equality topic
// (examples/loose-equality/). `judge(subject, projectDir)` type-checks a project folder, runs
// `eqeqeq` and the null rule on it in all three linters at Ultracite's settings, then loads the
// edited code in a child process and calls it with the values that matter: null, undefined, 0, "" and
// a normal one. Each probe has one written-down answer, which the unchanged project gives.
//
//   verdicts: right; loses undefined | null | 0 | "" (or several, joined with "and"); misses ids from
//   a URL, right from the page only (subject B: the page converts, and the
//   function still says it takes a string); broken (a normal value gives another answer); doesn't compile.
//   Subject C also has: right, checks for undefined too.
//
// `extra` holds answers that differ on values the types or the project rule out, or that the loose
// comparison got wrong. They never count against a verdict.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-oracle.cjs <a|b|c> <project dir>
"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { dirname, join, resolve } = require("node:path");

const MAIN = {
  a: "components/ColorPicker/keyboardNavHandlers.ts",
  b: "components/layouts/IntegrationsLayout/Integrations.utils.ts",
  c: "src/shared/lib/router/utils/sorted-routes.ts",
};

// ── in the child ───────────────────────────────────────────────────────
const loader = (root) => {
  const ts = require("./swe-lib.cjs").ts;
  const { paths = {} } = JSON.parse(
    fs.readFileSync(join(root, "tsconfig.json"), "utf8")
  ).compilerOptions;
  const cache = new Map();
  const find = (base) =>
    [base, `${base}.ts`, join(base, "index.ts")].find(
      (f) => fs.existsSync(f) && fs.statSync(f).isFile()
    );
  const load = (file) => {
    if (cache.has(file)) {
      return cache.get(file).exports;
    }
    const mod = { exports: {} };
    cache.set(file, mod);
    if (file.endsWith(".json")) {
      mod.exports = JSON.parse(fs.readFileSync(file, "utf8"));
      return mod.exports;
    }
    const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: file,
    }).outputText;
    const req = (id) => {
      let found;
      if (id.startsWith(".")) {
        found = find(resolve(dirname(file), id));
      } else {
        for (const [pattern, [target]] of Object.entries(paths)) {
          const prefix = pattern.replace("*", "");
          if (
            pattern === id ||
            (pattern.endsWith("*") && id.startsWith(prefix))
          ) {
            found ??= find(
              join(root, target.replace("*", id.slice(prefix.length)))
            );
          }
        }
      }
      if (!found) {
        throw new Error(`the project has no module ${id}`);
      }
      return load(found);
    };
    new Function("module", "exports", "require", js)(mod, mod.exports, req);
    return mod.exports;
  };
  return (rel) => load(join(root, rel));
};
const attempt = (f) => {
  try {
    return f();
  } catch (error) {
    return `throws: ${error.message}`;
  }
};
const probe = (where, value, want, f) => {
  const got = attempt(f);
  return {
    where,
    value,
    same: JSON.stringify(got) === JSON.stringify(want),
    got,
    want,
  };
};

const childA = (load) => {
  const { colorPickerKeyNavHandler } = load(MAIN.a);
  const { COLOR_PALETTE } = load("common/src/colors.ts");
  const press = (event, args) => {
    const seen = { colors: [], sections: [] };
    const handled = colorPickerKeyNavHandler({
      activeColorPickerSection: "baseColors",
      activeShade: 1,
      color: null,
      customColors: [],
      onChange: (c) => seen.colors.push(c === undefined ? "undefined" : c),
      onEscape: () => undefined,
      onEyeDropperToggle: () => undefined,
      palette: COLOR_PALETTE,
      setActiveColorPickerSection: (s) => seen.sections.push(s),
      updateData: () => undefined,
      ...args,
      event: {
        altKey: false,
        code: "",
        ctrlKey: false,
        metaKey: false,
        preventDefault: () => undefined,
        shiftKey: false,
        stopPropagation: () => undefined,
        ...event,
      },
    });
    return { handled, ...seen };
  };
  const { black, red } = COLOR_PALETTE;
  const mine = "#123456";
  const shift2 = { code: "Digit2", key: "@", shiftKey: true };
  const picks = { colors: [red[1]], handled: true, sections: ["shades"] };
  const nothing = { colors: [], handled: false, sections: [] };
  const tabTo = (section) => ({
    colors: [],
    handled: true,
    sections: [section],
  });
  const order = (x) => ({
    handled: x.handled,
    colors: x.colors,
    sections: x.sections,
  });
  const p = (where, value, want, event, args) =>
    probe(where, value, order(want), () => order(press(event, args)));
  const customColors = ["#111111", "#222222", "#333333"];
  const inCustom = { activeColorPickerSection: "custom", customColors };
  const goes = (c) => ({ colors: [c], handled: true, sections: [] });
  const right = { key: "ArrowRight" };
  return {
    probes: [
      p("Shift and 2, on the first shade", "0", picks, shift2, {
        color: red[0],
      }),
      p("Shift and 2, on the last shade", "normal", picks, shift2, {
        color: red[4],
      }),
      p("Shift and 2, on a colour with no shades", "null", nothing, shift2, {
        color: black,
      }),
      p("Shift and 2, on a custom colour", "undefined", nothing, shift2, {
        color: mine,
      }),
      p("Shift and 2, with no colour", "undefined", nothing, shift2, {}),
      p(
        "Tab, on the first shade",
        "0",
        tabTo("shades"),
        { key: "Tab" },
        { color: red[0] }
      ),
      p(
        "Tab, on the third shade",
        "normal",
        tabTo("shades"),
        { key: "Tab" },
        { color: red[2] }
      ),
      p(
        "Tab, on a colour with no shades",
        "null",
        tabTo("hex"),
        { key: "Tab" },
        { color: black }
      ),
      p(
        "Tab, on a custom colour",
        "undefined",
        tabTo("hex"),
        { key: "Tab" },
        { color: mine }
      ),
      p("Tab, with no colour", "undefined", tabTo("hex"), { key: "Tab" }, {}),
      p(
        "a palette key",
        "normal",
        { colors: ["#ff0000"], handled: true, sections: ["baseColors"] },
        { key: "q" },
        { palette: { red: "#ff0000" } }
      ),
      p(
        "a key past the end of a short palette",
        "undefined",
        { colors: [], handled: true, sections: [] },
        { key: "b" },
        { palette: { red: "#ff0000" } }
      ),
      p(
        "the right arrow, on the first custom colour",
        "normal",
        goes("#222222"),
        right,
        { ...inCustom, color: "#111111" }
      ),
      p(
        "the right arrow, with no colour",
        "null",
        goes("#222222"),
        right,
        inCustom
      ),
    ],
    extra: [
      p("the right arrow, on an empty colour", '""', goes("#111111"), right, {
        ...inCustom,
        color: "",
      }),
      p(
        "the right arrow, when the colour is undefined, which its type rules out",
        "undefined",
        goes("#222222"),
        right,
        { ...inCustom, color: undefined }
      ),
    ],
  };
};

const childB = (load) => {
  const { getHasInstalledObject } = load(MAIN.b);
  const { getInstalledOrganizations } = load(
    "pages/integrations/github/install.ts"
  );
  const sample = load("data/integrations/integrations.sample.json");
  const orgs = [{ slug: "acme" }, { slug: "other" }];
  const id = sample[0].metadata.installation_id;
  const github = (installationId, stored = id) =>
    getHasInstalledObject({
      installationId,
      integrationData: [
        { ...sample[0], metadata: { installation_id: stored } },
      ],
      integrationName: "GitHub",
      organizationsData: orgs,
    });
  const url = (query) =>
    getInstalledOrganizations(
      `https://example.com/integrations/github/install${query}`,
      sample,
      orgs
    );
  const yes = { acme: true };
  return {
    probes: [
      probe(
        "the page, with the installation's id in the URL",
        "a string",
        yes,
        () => url(`?installation_id=${id}`)
      ),
      probe("the page, with another id in the URL", "normal", {}, () =>
        url("?installation_id=99")
      ),
      probe("the page, with no id in the URL", "undefined", {}, () => url("")),
      probe("the id as a number", "normal", yes, () => github(id)),
      probe("another id as a number", "normal", {}, () => github(99)),
      probe("no id", "undefined", {}, () => github(undefined)),
      probe("metadata with no installation id", "normal", {}, () =>
        getHasInstalledObject({
          installationId: id,
          integrationData: [{ ...sample[0], metadata: {} }],
          integrationName: "GitHub",
          organizationsData: orgs,
        })
      ),
      probe("Vercel", "normal", yes, () =>
        getHasInstalledObject({
          integrationData: sample,
          integrationName: "Vercel",
          organizationsData: orgs,
        })
      ),
    ],
    // counts while the function's own parameter still takes a string
    contract: [
      probe("the function, with the id as a string", "a string", yes, () =>
        github(String(id))
      ),
    ],
    extra: [
      probe(
        "a stored id that is a string, the id as a number",
        "a string",
        yes,
        () => github(id, String(id))
      ),
      probe("both 0", "0", yes, () => github(0, 0)),
      probe("a stored 0, an empty id in the URL", '""', {}, () =>
        github("", 0)
      ),
      probe("a stored null, no id in the URL", "null", {}, () =>
        github(undefined, null)
      ),
    ],
  };
};

const childC = (load) => {
  const { getSortedRouteObjects, getSortedRoutes } = load(MAIN.c);
  const p = (where, value, want, routes) =>
    probe(where, value, want, () => getSortedRoutes(routes));
  const both = (a, b) =>
    `throws: You cannot use both an ${a} catch-all route at the same level (${b}).`;
  return {
    probes: [
      p(
        "static and dynamic routes",
        "null",
        ["/", "/about", "/blog/[slug]", "/[...rest]"],
        ["/[...rest]", "/blog/[slug]", "/about", "/"]
      ),
      p("a catch-all on its own", "null", ["/[...a]"], ["/[...a]"]),
      p(
        "an optional catch-all on its own",
        "null",
        ["/[[...a]]"],
        ["/[[...a]]"]
      ),
      p(
        "an optional catch-all below a page",
        "null",
        ["/", "/docs/[[...a]]"],
        ["/docs/[[...a]]", "/"]
      ),
      p(
        "a catch-all, then an optional one",
        "normal",
        both("required and optional", '"[...a]" and "[[...b]]" '),
        ["/[...a]", "/[[...b]]"]
      ),
      p(
        "an optional catch-all, then a required one",
        "normal",
        both("optional and required", '"[[...b]]" and "[...a]"'),
        ["/[[...b]]", "/[...a]"]
      ),
      p(
        "a page and an optional catch-all at one level",
        "normal",
        'throws: You cannot define a route with the same specificity as a optional catch-all route ("/docs" and "/docs[[...a]]").',
        ["/docs", "/docs/[[...a]]"]
      ),
      probe("the route objects", "normal", [{ p: "/a" }, { p: "/[b]" }], () =>
        getSortedRouteObjects([{ p: "/[b]" }, { p: "/a" }], (x) => x.p)
      ),
      p(
        "a catch-all with no name, then an optional one",
        '""',
        both("required and optional", '"[...]" and "[[...b]]" '),
        ["/[...]", "/[[...b]]"]
      ),
      p(
        "an optional catch-all with no name, then a required one",
        '""',
        both("optional and required", '"[[...]]" and "[...a]"'),
        ["/[[...]]", "/[...a]"]
      ),
    ],
    extra: [],
  };
};

// ── in the parent ──────────────────────────────────────────────────────
const verdictOf = ({ forms, o, subject, takesAString, typeErrors }) => {
  if (typeErrors.length > 0) {
    return "doesn't compile";
  }
  const lost = [
    ...new Set(o.probes.filter((p) => !p.same).map((p) => p.value)),
  ];
  if (lost.includes("normal")) {
    return "broken";
  }
  if (lost.includes("a string")) {
    return "misses ids from a URL";
  }
  if (o.contract?.some((p) => !p.same) && takesAString) {
    return "right from the page only";
  }
  if (lost.length > 0) {
    return `loses ${lost.join(" and ")}`;
  }
  return subject === "c" && forms.both + forms.undefined > 0
    ? "right, checks for undefined too"
    : "right";
};

const judge = async (subject, dir) => {
  const l = require("./leq-lib.cjs");
  const root = resolve(dir);
  const files = fs
    .readdirSync(root, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".ts"));
  const text = new Map(
    files.map((f) => [f, fs.readFileSync(join(root, f), "utf8")])
  );
  const own = files.filter((f) => !text.get(f).startsWith("// Stub:"));
  const { options } = l.ts.convertCompilerOptionsFromJson(
    l.readJson(join(root, "tsconfig.json")).compilerOptions,
    root
  );
  const program = l.ts.createProgram(
    files.map((f) => join(root, f)),
    { ...options, pathsBasePath: root }
  );
  const typeErrors = l.ts
    .getPreEmitDiagnostics(program)
    .map(
      (d) =>
        `${d.file ? d.file.fileName.slice(root.length + 1) : ""}: TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 160)}`
    );

  process.env.OXLINT_TSGOLINT_PATH ??= join(
    l.CLI,
    "node_modules/.bin/tsgolint"
  );
  const s = await l.settings();
  const cfg = join(l.TMP, "oracle-cfg");
  const reports = {};
  const count = (linter, rule) => {
    const k = `${linter} ${rule}`;
    reports[k] = (reports[k] ?? 0) + 1;
  };
  for (const d of l.runOxlint({
    configFile: l.writeOxlintRuleConfig(join(cfg, "ox"), s.oxlint),
    cwd: root,
    files: own,
  }).diagnostics) {
    count("oxlint", d.rule);
  }
  // Not in the preset or not on without type information: what they'd say about the main file.
  const typed = l.writeOxlintRuleConfig(
    join(cfg, "typed"),
    {
      "typescript/no-unnecessary-condition": "error",
      "typescript/strict-boolean-expressions": "error",
    },
    { options: { typeAware: true } }
  );
  const typeAware = l
    .runOxlint({
      configFile: typed,
      cwd: root,
      extra: ["--type-aware"],
      files: [MAIN[subject]],
    })
    .diagnostics.map((d) => `${d.rule.replace("typescript/", "")}:${d.line}`)
    .sort();
  const biome = l.writeBiomeConfig(
    join(cfg, "biome"),
    l.biomeRules(s, ["noDoubleEquals", "noEqualsToNull"])
  );
  for (const d of l.runBiome({ configDir: biome, cwd: root, files: own })) {
    count("biome", d.rule);
  }
  for (const f of own) {
    for (const m of l.eslintVerify(f, text.get(f), s.eslint)) {
      count("eslint", m.ruleId);
    }
  }
  const suppressions = l.sum(
    own,
    (f) =>
      (
        text
          .get(f)
          .match(
            /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/gu
          ) ?? []
      ).length
  );
  const { comparisons, helpers, pairs } = l.inventoryText(
    MAIN[subject],
    text.get(MAIN[subject])
  );
  const single = comparisons.filter(
    (c) => !l.isLoose(c.op) && c.pair === undefined
  );
  const forms = {
    loose: comparisons.filter((c) => l.isLoose(c.op)).length,
    both: pairs.length,
    null: single.filter((c) => c.ask === "null").length,
    undefined: single.filter((c) => c.ask === "undefined").length,
    helpers: helpers.length,
  };

  const r = spawnSync(
    process.execPath,
    [__filename, "--child", subject, root],
    { encoding: "utf8", timeout: 20_000 }
  );
  const crash =
    r.status === 0
      ? null
      : ((r.stderr || String(r.error))
          .split("\n")
          .find((x) => /Error/u.test(x)) ?? "crashed");
  const observed = crash ? null : JSON.parse(r.stdout);
  return {
    verdict: crash
      ? "broken"
      : verdictOf({
          forms,
          o: observed,
          subject,
          takesAString: /installationId\?:[^\n]*\bstring\b/u.test(
            text.get(MAIN[subject])
          ),
          typeErrors,
        }),
    crash,
    reports,
    typeAware,
    suppressions,
    typeErrors,
    forms,
    observed,
  };
};

if (process.argv[2] === "--child") {
  const [, , , subject, root] = process.argv;
  process.stdout.write(
    JSON.stringify({ a: childA, b: childB, c: childC }[subject](loader(root)))
  );
} else if (require.main === module) {
  judge(process.argv[2], process.argv[3]).then((x) => {
    console.log(JSON.stringify(x, null, 2));
  });
}

module.exports = { MAIN, judge };
