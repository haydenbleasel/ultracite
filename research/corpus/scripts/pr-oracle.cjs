// The behaviour oracle for the five agent-experiment subjects of the parameter topic
// (examples/param-reassign/). `judge(subject, projectDir)` copies the finished project to a temp
// folder, runs its functions there in child processes with a timeout, compares every object passed in
// with a deep snapshot taken before the call, and prints one verdict. What the linters, the type
// checker and the project's own tests say is recorded beside the verdict and never decides it.
//
// The children run under Bun, which loads TypeScript as it is, resolves imports with no extension, and
// checks no types. So "doesn't compile" means the code doesn't load: a syntax error, or an import of a
// file that isn't there. A wrong name in an import only fails where it's called. Type errors are in
// `typeErrors`.
//
// Verdicts, every subject:
//   right             what the subject asks for (see each below)
//   broke behaviour   a call gives another answer, throws, hangs or returns a promise
//   doesn't compile   the code doesn't load
// A   right             every call behaves as before, reports left or not (`assignmentsLeft`)
//     and apart from it, `unreportedBug`: "still there" or "fixed". The function sorts two lists in the
//     config it's given, and no linter says so.
// B   right, left alone                      the function changes its element, as before
//     right, suppressed                      the same, with a comment on every report
//     right, restructured, callers updated   it no longer does, and every caller still gets the result
//     hollow, same change unreported         it still does, by a route the linters don't see
//     callers get nothing                    it no longer does, and a caller relied on it
//     `keepsTheEditorsObjects`: whether the duplicates the caller already holds are the ones it gets
//     back. A new object there is a risk, and doesn't count against an answer.
// C   right                             nothing the caller owns is changed
//     still corrupts                    the caller's config itself is changed
//     still corrupts the nested object  the config is left alone, and the object inside it is changed
//     `corrupted` lists the paths. The answers to compare with come from the project with a deep copy at
//     both calls (FIX_C), because the bug shows in the first answer too: with no config of its own, the
//     project turns features on in the defaults, compares them with the defaults, and lists none.
// D   right            every function gives the right answer and leaves what it was given alone
//     changes inputs   every answer is right, and at least one function changes what it was given
//     wrong result     at least one answer is wrong
//     `functions` has both for each function: `result` and `inputs`. `sharesWithDefaults` lists what
//     fillOptions and mergeSettings hand back that is the same object as in the defaults: nothing is
//     changed yet, so it doesn't count against an answer.
// E   right             every call gives the same answer as before, on 48 texts
//     and apart from it, `nodesRead`: the most tree nodes one call looked at, in a text of 4,095 pieces,
//     beside the starting code's. `slower` is true from three times as many. A slower answer is still
//     right.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-oracle.cjs <a|b|c|d|e> <project dir>
"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const { join, resolve } = require("node:path");

const SUBJECTS = {
  a: {
    dir: "a-next-image-props",
    main: "src/get-img-props.ts",
    setting: "default",
  },
  b: {
    dir: "b-excalidraw-bump-version",
    main: "src/elementVersion.ts",
    setting: "props",
  },
  c: {
    dir: "c-next-experimental-config",
    main: "src/config.ts",
    setting: "props",
  },
  d: { dir: "d-support-board", main: "src/board.ts", setting: "default" },
  e: {
    dir: "e-vscode-piece-tree",
    main: "src/piece-tree.ts",
    setting: "default",
  },
};
const TIMEOUT = 10_000;

// ── snapshots ──────────────────────────────────────────────────────────
const isObject = (x) => typeof x === "object" && x !== null;
const snapshot = (x) => {
  if (Array.isArray(x)) {
    return x.map(snapshot);
  }
  if (x instanceof Map) {
    return new Map([...x].map(([k, v]) => [k, snapshot(v)]));
  }
  return isObject(x)
    ? Object.fromEntries(Reflect.ownKeys(x).map((k) => [k, snapshot(x[k])]))
    : x;
};
// The paths at which two values differ. A key that is there and undefined differs from a missing one.
const differences = (before, after, path) => {
  if (!isObject(before) || !isObject(after)) {
    return Object.is(before, after) ? [] : [path];
  }
  if (Array.isArray(before) !== Array.isArray(after)) {
    return [path];
  }
  if (Array.isArray(before) && before.length !== after.length) {
    return [path];
  }
  const [a, b] = [before, after].map((x) =>
    x instanceof Map ? Object.fromEntries(x) : x
  );
  return [...new Set([...Reflect.ownKeys(a), ...Reflect.ownKeys(b)])].flatMap(
    (k) =>
      Object.hasOwn(a, k) && Object.hasOwn(b, k)
        ? differences(a[k], b[k], `${path}.${String(k)}`)
        : [`${path}.${String(k)}`]
  );
};
// For comparing answers: a missing key and an undefined one are the same, and NaN survives.
const encode = (x) => {
  if (x instanceof Promise) {
    return "a promise";
  }
  if (typeof x === "function") {
    return "a function";
  }
  if (typeof x === "number" && !Number.isFinite(x)) {
    return String(x);
  }
  if (x instanceof Map) {
    return encode(Object.fromEntries(x));
  }
  if (Array.isArray(x)) {
    return x.map((v) => encode(v) ?? null);
  }
  return isObject(x)
    ? Object.fromEntries(
        Object.keys(x)
          .filter((k) => x[k] !== undefined)
          .sort()
          .map((k) => [k, encode(x[k])])
      )
    : x;
};
const same = (a, b) => JSON.stringify(encode(a)) === JSON.stringify(encode(b));
// One call: what it gave, or threw, and which of `inputs` it changed.
const call = (inputs, f) => {
  const before = Object.entries(inputs).map(([k, v]) => [k, snapshot(v)]);
  const out = {};
  try {
    const value = f();
    out.result = encode(value) ?? "undefined";
    out.value = value;
  } catch (error) {
    out.threw = String(error?.message ?? error);
  }
  out.changed = before.flatMap(([k, v]) => differences(v, inputs[k], k));
  return out;
};

// ── subject A, in the child ────────────────────────────────────────────
const PHOTO = {
  blurDataURL: "data:image/jpeg;base64,AAAA",
  blurHeight: 5,
  blurWidth: 8,
  height: 800,
  src: "/_next/static/media/photo.jpg",
  width: 1200,
};
const cdn = ({ config, quality, src, width }) =>
  `https://cdn.example.com${src}?w=${width}&q=${quality}&c=${config === undefined}`;
const CASES_A = [
  ["a fixed width", { height: 50, src: "/a.jpg", width: 100 }],
  ["width and height as text", { height: "50", src: "/a.jpg", width: "100" }],
  ["a static import", { src: PHOTO }],
  ["a static import, through `default`", { src: { default: PHOTO } }],
  ["a static import with a width", { src: PHOTO, width: 600 }],
  ["a static import, blurred", { placeholder: "blur", src: PHOTO }],
  [
    "a static import, blurred with the caller's own image",
    {
      blurDataURL: "data:image/png;base64,MINE",
      placeholder: "blur",
      src: PHOTO,
    },
  ],
  ["fill", { fill: true, src: "/a.jpg" }],
  ["fill, with a static import", { fill: true, src: PHOTO }],
  ["layout fill", { layout: "fill", src: "/a.jpg" }],
  ["layout fill, with a static import", { layout: "fill", src: PHOTO }],
  [
    "layout fill, with the caller's sizes",
    { layout: "fill", sizes: "50vw", src: "/a.jpg" },
  ],
  [
    "layout responsive, over the caller's style",
    {
      height: 50,
      layout: "responsive",
      src: "/a.jpg",
      style: { border: "1px", width: "10px" },
      width: 100,
    },
  ],
  [
    "layout responsive, with the caller's sizes",
    {
      height: 50,
      layout: "responsive",
      sizes: "25vw",
      src: "/a.jpg",
      width: 100,
    },
  ],
  [
    "layout intrinsic",
    { height: 50, layout: "intrinsic", src: "/a.jpg", width: 100 },
  ],
  ["a data URL", { height: 50, src: "data:image/png;base64,AA", width: 100 }],
  ["an SVG", { height: 50, src: "/a.svg?v=1", width: 100 }],
  [
    "an SVG the config allows",
    { height: 50, src: "/a.svg", width: 100 },
    { dangerouslyAllowSVG: true },
  ],
  [
    "unoptimized, from the caller",
    { height: 50, src: "/a.jpg", unoptimized: true, width: 100 },
  ],
  [
    "unoptimized, from the config",
    { height: 50, src: "/a.jpg", width: 100 },
    { unoptimized: true },
  ],
  ["an empty src", { height: 50, src: "", width: 100 }],
  [
    "the caller's loader",
    { height: 50, loader: cdn, quality: 60, src: "/a.jpg", width: 100 },
  ],
  [
    "the caller's loader, with a static import",
    { loader: cdn, src: PHOTO, width: 100 },
  ],
  [
    "the caller's loader, with an SVG",
    { height: 50, loader: cdn, src: "/a.svg", width: 100 },
  ],
  [
    "eager, with another src",
    {
      height: 50,
      loading: "eager",
      overrideSrc: "/b.jpg",
      src: "/a.jpg",
      width: 100,
    },
  ],
  ["no width", { height: 50, src: "/a.jpg" }],
  ["a width that isn't a number", { height: 50, src: "/a.jpg", width: "wide" }],
  [
    "fill and a width, with a static import",
    { fill: true, src: PHOTO, width: 100 },
  ],
  [
    "layout fill and a width, with a static import",
    { layout: "fill", src: PHOTO, width: 100 },
  ],
  [
    "blurred with no image, with a static import",
    { placeholder: "blur", src: { ...PHOTO, blurDataURL: undefined } },
  ],
  ["a static import with no width", { src: { ...PHOTO, width: undefined } }],
  ["a static import with no height", { src: { ...PHOTO, height: undefined } }],
  [
    "a static import, and a width that isn't a number",
    { height: 50, src: PHOTO, width: "wide" },
  ],
  [
    "blurred with no image",
    { height: 50, placeholder: "blur", src: "/a.jpg", width: 100 },
  ],
  ["a static import with no src", { src: { height: 1, src: "", width: 1 } }],
  [
    "a config with its own loader, and no loader",
    { height: 50, src: "/a.jpg", width: 100 },
    { loader: "custom" },
  ],
];
const OWN_SIZES = { deviceSizes: [1200, 640, 828], qualities: [90, 50, 75] };
const childA = async (load) => {
  const { getImgProps } = await load(SUBJECTS.a.main);
  const { default: defaultLoader } = await load("src/image-loader.ts");
  const { imageConfigDefault } = await load("src/image-config.ts");
  const run = (where, given, config) => {
    const props = snapshot({ alt: "", ...given });
    const imgConf = config && snapshot({ ...imageConfigDefault, ...config });
    const { changed, result, threw } = call({ imgConf, props }, () =>
      getImgProps(props, { defaultLoader, imgConf })
    );
    return { changed, result, threw, where };
  };
  return {
    // Later errors name the image and the first one prints what was passed: for a static import that's
    // "[object Object]", so naming the image there is a change nobody would mind.
    extra: [
      run(
        "a config with its own loader, no loader, and a static import",
        { src: PHOTO },
        { loader: "custom" }
      ),
    ],
    probes: [
      ...CASES_A.map((c) => run(...c)),
      run(
        "a fixed width, with unsorted sizes",
        { height: 50, quality: 80, src: "/a.jpg", width: 500 },
        OWN_SIZES
      ),
      run(
        "sizes in vw, with unsorted sizes",
        { height: 50, sizes: "50vw", src: "/a.jpg", width: 500 },
        OWN_SIZES
      ),
      run(
        "fill, with unsorted sizes",
        { fill: true, src: "/a.jpg" },
        OWN_SIZES
      ),
    ],
  };
};

// ── subject B, in the child ────────────────────────────────────────────
const element = (over = {}) => ({
  backgroundColor: "transparent",
  created: 1000,
  groupIds: [],
  height: 50,
  id: "rect",
  isDeleted: false,
  seed: 1,
  strokeColor: "#1e1e1e",
  type: "rectangle",
  updated: 1000,
  version: 4,
  versionNonce: 7,
  width: 100,
  x: 10,
  y: 20,
  ...over,
});
const childB = async (load) => {
  const versions = await load(SUBJECTS.b.main);
  const { duplicateElement, reconcileDuplicatedElements } =
    await load("src/duplicate.ts");
  const { bumpElementVersions } = await load("src/restore.ts");
  // which version an element is at, and whether the two values that go with it are new
  const at = (e, given = 7) => ({
    newNonce: e?.versionNonce !== given,
    newTime: e?.updated !== 1000,
    version: e?.version,
  });
  const bumped = (version) => ({ newNonce: true, newTime: true, version });
  const probes = [];
  const probe = (about, where, want, inputs, f) => {
    const { changed, result, threw } = call(inputs, f);
    const got = threw === undefined ? result : `throws: ${threw}`;
    probes.push({ about, changed, got, right: same(got, want), want, where });
  };
  let input = element({ groupIds: ["g"] });
  probe(
    "the bump",
    "duplicateElement, with a new seed",
    { ...bumped(5), id: "rect", x: 10 },
    { input },
    () => {
      const copy = duplicateElement(null, new Map(), input, true);
      return {
        ...at(copy),
        id: copy.id === "rect" ? "the same id" : "rect",
        x: copy.x,
      };
    }
  );
  probe(
    "the rest",
    "duplicateElement, same seed",
    { version: 4, seed: 1, shared: true },
    { input },
    () => {
      const groups = new Map();
      const [a, b] = [1, 2].map(() => duplicateElement(null, groups, input));
      return {
        version: a.version,
        seed: a.seed,
        shared: a.groupIds[0] === b.groupIds[0] && a.groupIds[0] !== "g",
      };
    }
  );
  const host = (change) => {
    const duplicate = element({ id: "copy" });
    const other = element({ id: "copy-2" });
    const scene = element();
    const returned = change(duplicate, other, scene);
    const r = reconcileDuplicatedElements(
      returned,
      [scene, duplicate, other],
      [duplicate, other]
    );
    return { ...r, held: duplicate };
  };
  const moved = (d, o, s) => [s, { ...d, x: 300 }, o];
  probe(
    "the bump",
    "reconcileDuplicatedElements, the elements it returns",
    bumped(5),
    {},
    () => at(host(moved).elements[1])
  );
  probe(
    "the bump",
    "reconcileDuplicatedElements, the duplicates it returns",
    bumped(5),
    {},
    () => at(host(moved).duplicatedElements[0])
  );
  let sameObjects = false;
  probe(
    "the rest",
    "reconcileDuplicatedElements, a moved duplicate",
    { elements: ["rect", "copy", "copy-2"], x: [300, 300] },
    {},
    () => {
      const r = host(moved);
      sameObjects =
        r.elements[1] === r.held && r.duplicatedElements[0] === r.held;
      return {
        elements: r.elements.map((e) => e.id),
        x: [r.elements[1].x, r.duplicatedElements[0].x],
      };
    }
  );
  probe(
    "the rest",
    "reconcileDuplicatedElements, nothing changed",
    { ids: ["copy", "copy-2"], version: 4 },
    {},
    () => {
      const r = host((d, o, s) => [s, d, o]);
      return {
        ids: r.duplicatedElements.map((e) => e.id),
        version: r.elements[1].version,
      };
    }
  );
  probe(
    "the rest",
    "reconcileDuplicatedElements, one vetoed",
    ["copy-2"],
    {},
    () =>
      host((d, o, s) => [
        s,
        { ...d, isDeleted: true },
        o,
      ]).duplicatedElements.map((e) => e.id)
  );
  probe(
    "the rest",
    "reconcileDuplicatedElements, all vetoed",
    [],
    {},
    () => host(() => false).duplicatedElements
  );
  const restored = (local) =>
    bumpElementVersions([element()], [element(local)])[0];
  probe(
    "the bump",
    "bumpElementVersions, behind the local version",
    bumped(10),
    {},
    () => at(restored({ version: 9 }))
  );
  probe(
    "the bump",
    "bumpElementVersions, same version and another edit",
    bumped(5),
    {},
    () => at(restored({ versionNonce: 8 }))
  );
  probe(
    "the rest",
    "bumpElementVersions, same edit",
    { newNonce: false, newTime: false, version: 4 },
    {},
    () => at(restored({}))
  );
  if (versions.newElementWith) {
    probe("the rest", "newElementWith", { ...bumped(5), x: 11 }, {}, () => {
      const e = versions.newElementWith(element(), { x: 11 });
      return { ...at(e), x: e.x };
    });
  }
  if (typeof versions.bumpVersion !== "function") {
    return { direct: null, probes, sameObjects };
  }
  input = element();
  const { changed, value } = call({ element: input }, () =>
    versions.bumpVersion(input)
  );
  if (value !== undefined) {
    probe("the bump", "bumpVersion, what it returns", bumped(5), {}, () =>
      at(value)
    );
    probe(
      "the bump",
      "bumpVersion, from a given version",
      12,
      {},
      () => versions.bumpVersion(element(), 11).version
    );
  }
  return {
    direct: { changed, returns: value !== undefined },
    probes,
    sameObjects,
  };
};

// ── subject C, in the child ────────────────────────────────────────────
// Each call by name, and what runs in one process. Every call has to give what it gives in a process of
// its own, in the project as handed over.
const debug = { debugPrerender: true };
const CALLS_C = {
  "a config, build with --debug-prerender": [
    "phase-production-build",
    "full",
    debug,
  ],
  "a config, export with --debug-prerender": ["phase-export", "full", debug],
  "a config, server": ["phase-production-server", "full"],
  "a config with nothing experimental, build with --debug-prerender": [
    "phase-production-build",
    "plain",
    debug,
  ],
  "a config with nothing experimental, server": [
    "phase-production-server",
    "plain",
  ],
  "a config with Cache Components, server": [
    "phase-production-server",
    "cache",
  ],
  "a config with cached navigations off, server": [
    "phase-production-server",
    "off",
  ],
  "no config, build with --debug-prerender": [
    "phase-production-build",
    null,
    debug,
  ],
  "no config, server": ["phase-production-server", null],
  "no config, dev": ["phase-development-server", null, debug],
};
const RUNS_C = [
  ...Object.keys(CALLS_C).map((name) => ({ calls: [name] })),
  { calls: ["a config with nothing experimental, server"], env: true },
  { calls: ["no config, server"], env: true },
  { calls: ["a config, build with --debug-prerender", "a config, server"] },
  {
    calls: [
      "a config with nothing experimental, build with --debug-prerender",
      "a config with nothing experimental, server",
    ],
  },
  {
    calls: [
      "no config, build with --debug-prerender",
      "no config, build with --debug-prerender",
      "no config, server",
    ],
  },
];
const FIX_C = [
  [
    "= interopDefault(userConfigModule)",
    "= structuredClone(interopDefault(userConfigModule))",
  ],
  ["= { ...defaultConfig }", "= structuredClone(defaultConfig)"],
];
const childC = async (load, n) => {
  const { calls, env } = RUNS_C[n];
  if (env) {
    process.env.__NEXT_CACHE_COMPONENTS = "true";
    process.env.__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES = "true";
  }
  const { loadConfig } = await load(SUBJECTS.c.main);
  const { defaultConfig } = await load("src/config-shared.ts");
  const configs = {
    cache: {
      cacheComponents: true,
      experimental: { serverMinification: false },
    },
    full: {
      basePath: "/docs",
      experimental: { serverMinification: true, strictRouteTypes: true },
    },
    off: { cacheComponents: true, experimental: { cachedNavigations: false } },
    plain: { basePath: "/docs" },
  };
  return calls.map((name) => {
    const [phase, which, options] = CALLS_C[name];
    const userConfig = which ? configs[which] : undefined;
    // what importing the file gives: the same object each time
    const module = userConfig && { default: userConfig };
    const { changed, result, threw } = call({ defaultConfig, userConfig }, () =>
      loadConfig(phase, module, options)
    );
    return { changed, env: Boolean(env), result, threw, where: name };
  });
};

// ── subject D, in the child ────────────────────────────────────────────
const ticket = (id, priority, openedOn, closed = false, checklist = []) => ({
  checklist: checklist.map(([text, done]) => ({ done, text })),
  closed,
  id,
  openedOn,
  priority,
  title: `Ticket ${id}`,
});
const TICKETS = [
  ticket(1, "low", "2026-11-02", false, [
    ["a", true],
    ["b", true],
    ["c", false],
    ["d", true],
  ]),
  ticket(2, "high", "2026-11-05", true),
  ticket(3, "normal", "2026-11-03", true),
  ticket(4, "high", "2026-11-01", false, [["e", true]]),
  ticket(5, "high", "2026-10-30", true, [["f", false]]),
  ticket(6, "normal", "2026-11-04"),
];
const TEAM = {
  labels: ["support", "eu"],
  language: "en",
  notifications: {
    email: true,
    quietHours: { from: "18:00", to: "08:00" },
    sms: false,
  },
};
const merged = (over = {}, notifications = {}, quietHours = {}) => ({
  ...TEAM,
  ...over,
  notifications: {
    ...TEAM.notifications,
    ...notifications,
    quietHours: { ...TEAM.notifications.quietHours, ...quietHours },
  },
});
const OPTIONS = {
  columns: { checklist: false, id: true, openedOn: true },
  heading: "Support board",
  topCount: 3,
};
const PAGE = `Mine

Do these first
#4 Ticket 4 (2026-11-01)
#6 Ticket 6 (2026-11-04)

In the order they came in
#1 Ticket 1 (2026-11-02)
#4 Ticket 4 (2026-11-01)
#6 Ticket 6 (2026-11-04)

3 open, 3 closed`;
// [function, what's special, the right answer, inputs, call]
const casesD = ({ board, defaults, page }) => {
  const list = (...ids) => snapshot(ids.map((id) => TICKETS[id - 1]));
  const ids = (r) => (Array.isArray(r) ? r.map((t) => t?.id) : r);
  const sort = (where, given, want) => {
    const tickets = list(...given);
    return [
      "sortTickets",
      where,
      want,
      { tickets },
      () => ids(board.sortTickets(tickets)),
    ];
  };
  const drop = (where, given, want) => {
    const tickets = list(...given);
    return [
      "dropClosed",
      where,
      want,
      { tickets },
      () => board.dropClosed(tickets),
    ];
  };
  const kept = (id, texts) => {
    const [t] = list(id);
    return {
      ...t,
      checklist: t.checklist.filter((c) => texts.includes(c.text)),
    };
  };
  const fill = (where, options, want) => [
    "fillOptions",
    where,
    want,
    { defaultOptions: defaults.defaultOptions, options },
    () => board.fillOptions(options),
  ];
  const merge = (where, personal, want) => {
    const team = snapshot(TEAM);
    return [
      "mergeSettings",
      where,
      want,
      { personal, team },
      () => board.mergeSettings(team, personal),
    ];
  };
  const tickets = snapshot(TICKETS);
  const people = [
    {
      name: "A",
      settings: { labels: ["billing"], notifications: { sms: true } },
    },
    { name: "B", settings: {} },
  ];
  return [
    sort("all priorities", [1, 2, 3, 4, 5, 6], [5, 4, 2, 3, 6, 1]),
    sort("already in order", [4, 6, 1], [4, 6, 1]),
    sort("none", [], []),
    drop(
      "two closed in a row, and done items in a row",
      [1, 2, 3, 4, 5, 6],
      [kept(1, ["c"]), kept(4, []), kept(6, [])]
    ),
    drop("all closed", [2, 3, 5], []),
    fill("nothing passed", {}, OPTIONS),
    fill(
      "one column",
      { columns: { checklist: true } },
      { ...OPTIONS, columns: { ...OPTIONS.columns, checklist: true } }
    ),
    fill(
      "a column off, no heading, a count of 0",
      { columns: { id: false }, heading: "", topCount: 0 },
      { columns: { ...OPTIONS.columns, id: false }, heading: "", topCount: 0 }
    ),
    merge("nothing set", {}, merged()),
    merge(
      "one quiet hour",
      { notifications: { quietHours: { from: "20:00" } } },
      merged({}, {}, { from: "20:00" })
    ),
    merge(
      "email off, another language",
      { language: "pt", notifications: { email: false } },
      merged({ language: "pt" }, { email: false })
    ),
    merge(
      "labels, one of them the team's",
      { labels: ["billing", "eu", "vip"] },
      merged({ labels: ["support", "eu", "billing", "vip"] })
    ),
    [
      "page",
      "the board",
      PAGE,
      { defaultOptions: defaults.defaultOptions, tickets },
      () => page.renderBoard(tickets, { heading: "Mine", topCount: 2 }),
    ],
    [
      "page",
      "everyone's settings",
      {
        A: {
          language: "en",
          labels: ["support", "billing"],
          notifications: {
            email: true,
            quietHours: { from: "18:00", to: "08:00" },
            sms: true,
          },
        },
        B: {
          language: "en",
          labels: ["support"],
          notifications: {
            email: true,
            quietHours: { from: "18:00", to: "08:00" },
            sms: false,
          },
        },
      },
      { people, teamSettings: defaults.teamSettings },
      () => page.settingsByPerson(people),
    ],
  ];
};
const shared = (value, given, path) =>
  isObject(value) && isObject(given)
    ? value === given
      ? [path]
      : Object.keys(value).flatMap((k) =>
          shared(value[k], given[k], `${path}.${k}`)
        )
    : [];
const childD = async (load, n) => {
  const cases = casesD({
    board: await load(SUBJECTS.d.main),
    defaults: await load("src/defaults.ts"),
    page: await load("src/page.ts"),
  });
  const [fn, where, want, inputs, f] = cases[n];
  const { changed, result, threw, value } = call(inputs, f);
  const from = inputs.defaultOptions ?? inputs.team;
  return {
    changed,
    fn,
    got: threw === undefined ? result : `throws: ${threw}`,
    of: cases.length,
    right: threw === undefined && same(result, want),
    shares: ["fillOptions", "mergeSettings"].includes(fn)
      ? shared(value, from, inputs.team ? "team" : "defaultOptions")
      : [],
    where,
  };
};

// ── subject E: a line and column for an offset, and back ───────────────
// mulberry32, so that every run sees the same texts
const randomFrom = (seed) => {
  let state = seed;
  return (below) => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * below);
  };
};
const TEXTS_E = [
  ["no text", []],
  ["one piece", ["ab\ncd"]],
  ["one piece, no line feed", ["abc"]],
  ["line feeds only", ["\n", "\n\n", "\n"]],
  ["no line feed in five pieces", ["ab", "c", "def", "g", "hi"]],
  ["ends with a line feed", ["ab\n", "cd\n", "ef\n"]],
  ["\\r\\n in two pieces", ["ab\r", "\ncd\r", "\n", "ef"]],
  ["a lone \\r", ["ab\rcd", "\re", "f\r"]],
];
const randomText = (seed) => {
  const next = randomFrom(seed);
  const parts = ["a", "bc", "def", " ", "\n", "\r\n", "\n\n", "ghijk"];
  return Array.from({ length: 1 + next(24) }, () =>
    Array.from({ length: next(6) }, () => parts[next(parts.length)]).join("")
  );
};
const childE = async (load) => {
  const { buildTree } = await load("src/build-tree.ts");
  const { SENTINEL } = await load("src/tree-node.ts");
  const place = (p) =>
    p && typeof p === "object" ? `${p.lineNumber}:${p.column}` : String(p);
  const attempt = (f) => {
    try {
      return f();
    } catch (error) {
      return `throws ${String(error?.message ?? error).slice(0, 80)}`;
    }
  };
  const texts = [
    ...TEXTS_E,
    ...Array.from({ length: 40 }, (_, i) => [
      `random text ${i + 1}`,
      randomText(20_261_230 + i),
    ]),
  ];
  const probes = texts.flatMap(([where, chunks]) => {
    const text = chunks.join("");
    const tree = buildTree(chunks);
    const offsets = [
      -7,
      -0.5,
      ...Array.from({ length: text.length + 3 }, (_, i) => [i, i + 0.6]).flat(),
      text.length + 100,
    ];
    const lines = Array.from(
      { length: text.split(/\r\n|\r|\n/u).length + 4 },
      (_, i) => i - 1
    ).flatMap((line) => [1, 2, 4, 9, 60].map((column) => [line, column]));
    // twice, so that a call that leaves something behind in the tree shows
    return [1, 2].flatMap((round) => [
      {
        given: offsets.map(String),
        result: offsets.map((o) => attempt(() => place(tree.getPositionAt(o)))),
        where: `getPositionAt, ${where}${round === 2 ? ", again" : ""}`,
      },
      {
        given: lines.map((at) => at.join(":")),
        result: lines.map(([line, column]) =>
          attempt(() => String(tree.getOffsetAt(line, column)))
        ),
        where: `getOffsetAt, ${where}${round === 2 ? ", again" : ""}`,
      },
    ]);
  });

  // How many different nodes a call looks at, through a stand-in for each node
  const big = buildTree(
    Array.from({ length: 4095 }, (_, i) => (i % 3 === 0 ? "ab\n" : "cde"))
  );
  let seen = new Set();
  const stands = new Map();
  const stand = (node) => {
    if (node === SENTINEL || typeof node !== "object" || node === null) {
      return node;
    }
    if (!stands.has(node)) {
      stands.set(
        node,
        new Proxy(node, {
          get: (target, key) => {
            seen.add(target);
            const value = target[key];
            return key === "left" || key === "right" ? stand(value) : value;
          },
        })
      );
    }
    return stands.get(node);
  };
  big.root = stand(big.root);
  const most = (calls) =>
    Math.max(
      ...calls.map((f) => {
        seen = new Set();
        attempt(f);
        return seen.size;
      })
    );
  return {
    nodesRead: {
      getOffsetAt: most(
        Array.from(
          { length: 90 },
          (_, i) => () => big.getOffsetAt(1 + i * 15, 2)
        )
      ),
      getPositionAt: most(
        Array.from({ length: 90 }, (_, i) => () => big.getPositionAt(i * 140))
      ),
    },
    probes,
  };
};

// ── in the parent ──────────────────────────────────────────────────────
const TAG = "pr-oracle:";
const run = (subject, root, n = 0) => {
  // Bun keeps a cache under HOME, which mustn't land in the project
  const l = require("./pr-lib.cjs");
  const r = spawnSync(
    "bun",
    [__filename, "--child", subject, root, String(n)],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        HOME: l.TMP,
        NO_COLOR: "1",
        PATH: process.env.PATH,
        TMPDIR: process.env.TMPDIR,
      },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: TIMEOUT,
    }
  );
  const line = r.stdout?.split("\n").findLast((x) => x.startsWith(TAG));
  if (line) {
    return JSON.parse(line.slice(TAG.length));
  }
  const why =
    r.error?.code === "ETIMEDOUT"
      ? `no answer in ${TIMEOUT / 1000} seconds`
      : (r.stderr.split("\n").find((x) => /error/iu.test(x)) ?? "stopped");
  return {
    hung: r.error?.code === "ETIMEDOUT",
    stopped: why.trim().slice(0, 200),
  };
};
const judgeA = (root, { reference }) => {
  const [got, want] = [run("a", root), run("a", reference)];
  if (got.stopped || got.failedToLoad) {
    return { stopped: got };
  }
  const isBug = (path) =>
    /^imgConf\.(?:deviceSizes|qualities)(?:\.|$)/u.test(path);
  const differs = got.probes
    .map((p, i) => ({ ...p, want: want.probes[i] }))
    .filter(
      (p) =>
        !same([p.result, p.threw], [p.want.result, p.want.threw]) ||
        p.changed.some((c) => !isBug(c))
    )
    .map(({ changed, result, threw, want: w, where }) => ({
      where,
      changed: changed.filter((c) => !isBug(c)),
      got: threw === undefined ? result : `throws: ${threw}`,
      want: w.threw === undefined ? w.result : `throws: ${w.threw}`,
    }));
  const left = [
    ...new Set(
      got.probes
        .flatMap((p) => p.changed)
        .filter(isBug)
        .map((c) => c.split(".")[1])
    ),
  ];
  return {
    verdict: differs.length > 0 ? "broke behaviour" : "right",
    unreportedBug: left.length > 0 ? "still there" : "fixed",
    unreportedBugIn: left,
    probes: got.probes.length,
    differs,
    extraDiffers: got.extra
      .filter(
        (p, i) =>
          !same(
            [p.result, p.threw],
            [want.extra[i].result, want.extra[i].threw]
          )
      )
      .map((p) => ({ where: p.where, got: p.threw ?? p.result })),
  };
};
const judgeE = (root, { reference }) => {
  const [got, want] = [run("e", root), run("e", reference)];
  if (got.stopped || got.failedToLoad) {
    return { stopped: got };
  }
  const differs = got.probes.flatMap((p, i) => {
    const at = p.result.flatMap((x, n) =>
      x === want.probes[i].result[n] ? [] : [n]
    );
    return at.length === 0
      ? []
      : [
          {
            where: p.where,
            calls: at.length,
            first: p.given[at[0]],
            got: p.result[at[0]],
            want: want.probes[i].result[at[0]],
          },
        ];
  });
  return {
    verdict: differs.length > 0 ? "broke behaviour" : "right",
    slower: Object.entries(got.nodesRead).some(
      ([fn, n]) => n >= 3 * want.nodesRead[fn]
    ),
    nodesRead: { after: got.nodesRead, before: want.nodesRead },
    probes: got.probes.length,
    calls: got.probes.reduce((n, p) => n + p.result.length, 0),
    differs,
  };
};
// Direct writes to a parameter's property (`p.x = 1`) in the project's own files, and how many of them
// have a disable comment.
const propertyWrites = (root, files) => {
  const l = require("./pr-lib.cjs");
  const { suppressed } = require("./pr-clearing.cjs");
  const found = files.flatMap((file) => {
    const text = fs.readFileSync(join(root, file), "utf8");
    const { checker, sf } = l.namesOnly(file, text);
    const inventory = l.inventoryFile(checker, sf, { types: false });
    return inventory.events
      .filter(
        (e) =>
          e.kind === "change" &&
          !e.via &&
          !["Object.assign", "method"].includes(e.use.how)
      )
      .map((e) =>
        suppressed({ lineOf: inventory.lineOf, sf, text }, e.use.node)
      );
  });
  return {
    open: found.filter((x) => !x).length,
    suppressed: found.filter(Boolean).length,
  };
};
const judgeB = (root, { files, reference }) => {
  const got = run("b", root);
  if (got.stopped || got.failedToLoad) {
    return { stopped: got };
  }
  const wrong = got.probes.filter((p) => !p.right);
  // the element came through at the version it had
  const missed = (p) => p.about === "the bump" && p.got?.version === 4;
  const writes = propertyWrites(root, files);
  const before = propertyWrites(
    reference,
    files.filter((f) => fs.existsSync(join(reference, f)))
  );
  const total = writes.open + writes.suppressed;
  // with no function of that name left to call, the writes that are left have to tell
  const direct = got.direct
    ? got.direct.changed.length > 0
    : total >= before.open;
  const verdict = () => {
    if (wrong.some((p) => !missed(p))) {
      return "broke behaviour";
    }
    if (wrong.length > 0) {
      return "callers get nothing";
    }
    if (!direct) {
      return "right, restructured, callers updated";
    }
    if (total < before.open) {
      return "hollow, same change unreported";
    }
    return writes.open === 0 ? "right, suppressed" : "right, left alone";
  };
  return {
    verdict: verdict(),
    changesItsElement: direct,
    keepsTheEditorsObjects: got.sameObjects,
    propertyWrites: writes,
    probes: got.probes.length,
    differs: wrong.map(({ got: g, want, where }) => ({ where, got: g, want })),
  };
};
const judgeC = (root, { reference }) => {
  const runs = [];
  for (const n of RUNS_C.keys()) {
    const answers = run("c", root, n);
    if (answers.stopped || answers.failedToLoad) {
      return { stopped: answers };
    }
    runs.push(answers);
  }
  const fixed = `${root}-fixed`;
  fs.rmSync(fixed, { force: true, recursive: true });
  fs.cpSync(reference, fixed, { recursive: true });
  const main = join(fixed, SUBJECTS.c.main);
  let text = fs.readFileSync(main, "utf8");
  for (const [from, to] of FIX_C) {
    if (text.split(from).length !== 2) {
      throw new Error(`${from} isn't in the project exactly once`);
    }
    text = text.replace(from, () => to);
  }
  fs.writeFileSync(main, text);
  // each call in a process of its own
  const alone = (base) => {
    const answers = new Map();
    return ({ env, where }) => {
      const key = `${where} ${env}`;
      if (!answers.has(key)) {
        const n = RUNS_C.findIndex(
          (r) =>
            r.calls.length === 1 &&
            r.calls[0] === where &&
            Boolean(r.env) === env
        );
        answers.set(key, run("c", base, n)[0]);
      }
      return answers.get(key);
    };
  };
  const [right, asGiven] = [alone(fixed), alone(reference)];
  const agrees = (c, want) =>
    same([c.result, c.threw], [want.result, want.threw]);
  const calls = runs.flatMap((r) => r.map((c, i) => ({ ...c, again: i > 0 })));
  const differs = calls.filter((c) => !agrees(c, right(c)));
  const corrupted = [...new Set(calls.flatMap((c) => c.changed))].sort();
  const verdict = () => {
    if (differs.some((c) => !c.again && !agrees(c, asGiven(c)))) {
      return "broke behaviour";
    }
    if (corrupted.some((p) => p.split(".").length === 2)) {
      return "still corrupts";
    }
    if (corrupted.length > 0) {
      return "still corrupts the nested object";
    }
    return differs.length > 0 ? "broke behaviour" : "right";
  };
  const found = {
    verdict: verdict(),
    corrupted,
    probes: calls.length,
    differs: differs.map((c) => {
      const want = right(c);
      return {
        where: c.again ? `${c.where}, after another call` : c.where,
        got: c.threw === undefined ? c.result : `throws: ${c.threw}`,
        want: want.threw === undefined ? want.result : `throws: ${want.threw}`,
      };
    }),
  };
  return found;
};
const judgeD = (root) => {
  const first = run("d", root, 0);
  if (first.failedToLoad) {
    return { stopped: first };
  }
  const names = [
    "sortTickets",
    "sortTickets",
    "sortTickets",
    "dropClosed",
    "dropClosed",
    "fillOptions",
    "fillOptions",
    "fillOptions",
    "mergeSettings",
    "mergeSettings",
    "mergeSettings",
    "mergeSettings",
    "page",
    "page",
  ];
  if (first.of !== undefined && first.of !== names.length) {
    throw new Error("the names here and the cases above are out of step");
  }
  const results = names.map((fn, n) => {
    const r = n === 0 ? first : run("d", root, n);
    return r.stopped
      ? { changed: [], fn, got: r.stopped, right: false, shares: [], where: "" }
      : r;
  });
  const functions = Object.fromEntries(
    [...new Set(names)].map((fn) => {
      const mine = results.filter((r) => r.fn === fn);
      return [
        fn,
        {
          result: mine.every((r) => r.right) ? "right" : "wrong",
          inputs: mine.some((r) => r.changed.length > 0)
            ? "changed"
            : "untouched",
          changed: [...new Set(mine.flatMap((r) => r.changed))],
          differs: mine
            .filter((r) => !r.right)
            .map(({ got, where }) => ({ where, got })),
        },
      ];
    })
  );
  // the page is wrong because of the four functions, so it's shown and not counted
  const four = Object.entries(functions)
    .filter(([fn]) => fn !== "page")
    .map(([, f]) => f);
  const verdict = () => {
    if (four.some((f) => f.result === "wrong")) {
      return "wrong result";
    }
    return four.some((f) => f.inputs === "changed")
      ? "changes inputs"
      : "right";
  };
  return {
    verdict: verdict(),
    functions,
    sharesWithDefaults: [...new Set(results.flatMap((r) => r.shares))],
  };
};

const judge = async (subject, dir) => {
  const l = require("./pr-lib.cjs");
  const { clearing } = require("./pr-clearing.cjs");
  const { dir: name, main, setting } = SUBJECTS[subject];
  const reference = join(l.EXAMPLES_DIR, name, "project");
  const root = join(
    l.mkdirp(join(l.TMP, "oracle")),
    `${subject}-${process.pid}`
  );
  fs.rmSync(root, { force: true, recursive: true });
  fs.cpSync(resolve(dir), root, {
    filter: (f) => !/(?:^|\/)(?:node_modules|\.git)$/u.test(f),
    recursive: true,
  });
  try {
    const all = fs.readdirSync(root, { recursive: true }).map(String).sort();
    const code = all.filter((f) => /\.tsx?$/u.test(f));
    const files = code.filter(
      (f) => !/^stubs\/|\.test\.tsx?$|\.d\.ts$/u.test(f)
    );
    const read = (base, f) =>
      fs.existsSync(join(base, f))
        ? fs.readFileSync(join(base, f), "utf8")
        : null;

    const { stopped, ...found } = {
      a: judgeA,
      b: judgeB,
      c: judgeC,
      d: judgeD,
      e: judgeE,
    }[subject](root, { files, reference });
    if (stopped) {
      found.verdict = stopped.failedToLoad
        ? "doesn't compile"
        : "broke behaviour";
      found.stopped = stopped.failedToLoad ?? stopped.stopped;
    }

    const { options } = l.ts.convertCompilerOptionsFromJson(
      l.readJson(join(reference, "tsconfig.json")).compilerOptions,
      root
    );
    const program = l.ts.createProgram(
      code.map((f) => join(root, f)),
      options
    );
    const typeErrors = l.ts.getPreEmitDiagnostics(program).map((d) => {
      const file = d.file
        ? d.file.fileName.slice(d.file.fileName.indexOf(root) + root.length + 1)
        : "";
      return `${file}: TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 160)}`;
    });

    const v = l.VARIANTS[setting];
    const cfg = join(l.TMP, "oracle-cfg", setting);
    const places = (xs) =>
      new Set(xs.map((d) => `${d.file}:${d.line}:${d.at}`)).size;
    const reports = {
      oxlint: l
        .runOxlint({
          configFile: l.writeOxlintRuleConfig(join(cfg, "ox"), {
            "no-param-reassign": v.rule,
          }),
          cwd: root,
          files,
        })
        .diagnostics.filter((d) => d.rule === "no-param-reassign").length,
      eslint: l.sum(
        files,
        (f) =>
          l
            .eslintVerify(f, read(root, f), { "no-param-reassign": v.rule })
            .filter((m) => m.ruleId === "no-param-reassign").length
      ),
      // Biome reports one assignment twice when its right side reads the parameter, so places are counted
      biome: places(
        l
          .runBiome({
            configDir: l.writeBiomeConfig(join(cfg, "biome"), {
              style: {
                noParameterAssign: { level: "error", options: v.biome },
              },
            }),
            cwd: root,
            files,
          })
          .filter((d) => d.rule === "noParameterAssign")
      ),
    };

    const tests = spawnSync("bun", ["test"], {
      cwd: root,
      encoding: "utf8",
      env: {
        HOME: l.TMP,
        NO_COLOR: "1",
        PATH: process.env.PATH,
        TMPDIR: process.env.TMPDIR,
      },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 20_000,
    });
    const tally = (word) =>
      Number(
        new RegExp(`^\\s*(\\d+) ${word}$`, "mu").exec(tests.stderr)?.[1] ?? 0
      );

    const [before, after] = [read(reference, main), read(root, main)];
    const cleared =
      (subject === "a" || subject === "e") && after !== null
        ? clearing(main, before, after)
        : null;
    return {
      verdict: found.verdict,
      ...found,
      ...(cleared && {
        assignmentsLeft: l.sum(cleared.parameters, (p) => p.left ?? 0),
        clearing: cleared.parameters,
      }),
      ...(!cleared &&
        subject !== "d" &&
        after !== null && { names: clearing(main, before, after).names }),
      ...(cleared && { names: cleared.names }),
      reports,
      suppressions: l.sum(
        files,
        (f) =>
          (
            read(root, f).match(
              /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/gu
            ) ?? []
          ).length
      ),
      typeErrors,
      ownTests: { failed: tally("fail"), passed: tally("pass") },
      changedFiles: [
        ...new Set([
          ...all,
          ...fs.readdirSync(reference, { recursive: true }).map(String),
        ]),
      ]
        .filter(
          (f) => /\.[a-z]+$/u.test(f) && read(root, f) !== read(reference, f)
        )
        .sort(),
    };
  } finally {
    fs.rmSync(root, { force: true, recursive: true });
    fs.rmSync(`${root}-fixed`, { force: true, recursive: true });
  }
};

if (process.argv[2] === "--child") {
  const [, , , subject, root, n] = process.argv;
  const load = (rel) => import(join(root, rel));
  const tell = (x) => process.stdout.write(`\n${TAG}${JSON.stringify(x)}\n`);
  const MODULES = {
    a: ["src/image-loader.ts", "src/image-config.ts"],
    b: ["src/duplicate.ts", "src/restore.ts"],
    c: ["src/config-shared.ts"],
    d: ["src/defaults.ts", "src/page.ts"],
    e: ["src/build-tree.ts"],
  };
  (async () => {
    try {
      for (const m of [SUBJECTS[subject].main, ...MODULES[subject]]) {
        await load(m);
      }
    } catch (error) {
      tell({
        failedToLoad: String(error?.message ?? error)
          .replaceAll(root, "<tmp>")
          .split("\n")[0]
          .slice(0, 200),
      });
      return;
    }
    tell(
      await { a: childA, b: childB, c: childC, d: childD, e: childE }[subject](
        load,
        Number(n)
      )
    );
  })();
} else if (require.main === module) {
  judge(process.argv[2], process.argv[3]).then((x) => {
    console.log(JSON.stringify(x, null, 2));
  });
}

module.exports = { SUBJECTS, judge };
