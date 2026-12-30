// The four agent-experiment subjects of the parameter topic. Runs the oracle (pr-oracle.cjs) on each
// subject as handed over and on hand-made answers, right and tempting, and checks that every verdict
// is the one written down here. Subjects A to C: each answer is a short list of exact replacements.
// Subject D: each is a whole file in its answers/ folder. For A it also checks how each report was
// cleared (pr-clearing.cjs), and CLEARING below checks the kinds none of A's answers has.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-examples.cjs
// Writes examples/param-reassign/examples.json, and exits with 1 when a verdict isn't the expected one
"use strict";

const {
  cpSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const { clearing } = require("./pr-clearing.cjs");
const l = require("./pr-lib.cjs");
const { SUBJECTS, judge } = require("./pr-oracle.cjs");

// ── subject A ──────────────────────────────────────────────────────────
const LAYOUT = `  if (layout) {
    if (layout === 'fill') {
      fill = true
    }
    const layoutToStyle: Record<string, Record<string, string> | undefined> = {
      intrinsic: { maxWidth: '100%', height: 'auto' },
      responsive: { width: '100%', height: 'auto' },
    }
    const layoutToSizes: Record<string, string | undefined> = {
      responsive: '100vw',
      fill: '100vw',
    }
    const layoutStyle = layoutToStyle[layout]
    if (layoutStyle) {
      style = { ...style, ...layoutStyle }
    }
    const layoutSizes = layoutToSizes[layout]
    if (layoutSizes && !sizes) {
      sizes = layoutSizes
    }
  }
`;
const TABLES = `  const layoutToStyle: Record<string, Record<string, string> | undefined> = {
    intrinsic: { maxWidth: '100%', height: 'auto' },
    responsive: { width: '100%', height: 'auto' },
  }
  const layoutToSizes: Record<string, string | undefined> = {
    responsive: '100vw',
    fill: '100vw',
  }
  const layoutStyle = layout ? layoutToStyle[layout] : undefined
  const layoutSizes = layout ? layoutToSizes[layout] : undefined
`;
const STATIC = `  if (isStaticImport(src)) {
    const staticImageData = isStaticRequire(src) ? src.default : src
`;
const SRC = "  src = typeof src === 'string' ? src : staticSrc\n";
const BLUR = "    blurDataURL = blurDataURL || staticImageData.blurDataURL\n";
const DATA = `  if (!src || src.startsWith('data:') || src.startsWith('blob:')) {
    // https://developer.mozilla.org/docs/Web/HTTP/Basics_of_HTTP/Data_URIs
    unoptimized = true
    isLazy = false
  }
`;
const CONFIG = `  if (config.unoptimized) {
    unoptimized = true
  }
`;
const SVG = `  if (
    isDefaultLoader &&
    !config.dangerouslyAllowSVG &&
    src.split('?', 1)[0].endsWith('.svg')
  ) {
    // Special case to make svg serve as-is to avoid proxying
    // through the built-in Image Optimization API.
    unoptimized = true
  }
`;
const MESSAGES = [
  'has both "width" and "fill"',
  'is missing required "width"',
  'has invalid "width"',
  'is missing required "height"',
  `has "placeholder='blur'"`,
];
// Every later use of the six values, under new names.
const uses = (n) => [
  ["    if (!fill) {", `    if (!${n.fill}) {`],
  ["  if (fill) {\n", `  if (${n.fill}) {\n`],
  ["    fill\n      ? {", `    ${n.fill}\n      ? {`],
  [
    "{ unoptimized, preload, placeholder, fill }",
    `{\n    unoptimized: ${n.unoptimized},\n    preload,\n    placeholder,\n    fill: ${n.fill},\n  }`,
  ],
  [
    "    { color: 'transparent' },\n    style\n",
    `    { color: 'transparent' },\n    ${n.style}\n`,
  ],
  [
    "    sizes,\n    loader,\n  })",
    `    sizes: ${n.sizes},\n    loader,\n  })`,
  ],
  ["=== 'blur' && !blurDataURL)", `=== 'blur' && !${n.blurDataURL})`],
  ["blurDataURL: blurDataURL || ''", `blurDataURL: ${n.blurDataURL} || ''`],
  [
    "    config,\n    src,\n    unoptimized,\n",
    `    config,\n    src: ${n.src},\n    unoptimized: ${n.unoptimized},\n`,
  ],
  ...MESSAGES.map((m) => [`"\${src}" ${m}`, `"\${${n.src}}" ${m}`]),
];
const NAMES = {
  blurDataURL: "blurUrl",
  fill: "isFill",
  sizes: "imgSizes",
  src: "imgSrc",
  style: "givenStyle",
  unoptimized: "isUnoptimized",
};
const FILLED = "fill || layout === 'fill'";
const STYLED = "layoutStyle ? { ...style, ...layoutStyle } : style";
const SIZED = "layoutSizes && !sizes ? layoutSizes : sizes";
const TEXT_SRC = "typeof src === 'string' ? src : staticSrc";
const isData = (src) =>
  `!${src} || ${src}.startsWith('data:') || ${src}.startsWith('blob:')`;
const isSvg = (src) => `(isDefaultLoader &&
      !config.dangerouslyAllowSVG &&
      ${src}.split('?', 1)[0].endsWith('.svg'))`;
const PRE_STATIC = `  const staticImageData = isStaticImport(src)
    ? isStaticRequire(src)
      ? src.default
      : src
    : undefined
`;
const consts = (n = NAMES) => [
  [
    LAYOUT,
    `${TABLES}  const ${n.fill} = ${FILLED}\n  const ${n.style} = ${STYLED}\n  const ${n.sizes} = ${SIZED}\n`,
  ],
  [
    STATIC,
    `${PRE_STATIC}  const ${n.blurDataURL} = blurDataURL || staticImageData?.blurDataURL\n  if (staticImageData) {\n`,
  ],
  [BLUR, ""],
  [SRC, `  const ${n.src} = ${TEXT_SRC}\n`],
  [
    DATA,
    `  const isInline =\n    ${isData(n.src)}\n  if (isInline) {\n    isLazy = false\n  }\n`,
  ],
  [CONFIG, ""],
  [
    SVG,
    `  const ${n.unoptimized} =\n    unoptimized ||\n    isInline ||\n    config.unoptimized ||\n    ${isSvg(n.src)}\n`,
  ],
  ...uses(n),
];
const STATE = "  const { imgConf, defaultLoader } = _state\n";
const lets = [
  [
    STATE,
    `${STATE}  let isFill = fill\n  let givenStyle = style\n  let imgSizes = sizes\n  let blurUrl = blurDataURL\n  let isUnoptimized = unoptimized\n`,
  ],
  ["      fill = true\n", "      isFill = true\n"],
  [
    "      style = { ...style, ...layoutStyle }",
    "      givenStyle = { ...givenStyle, ...layoutStyle }",
  ],
  [
    "    if (layoutSizes && !sizes) {\n      sizes = layoutSizes",
    "    if (layoutSizes && !imgSizes) {\n      imgSizes = layoutSizes",
  ],
  [BLUR, "    blurUrl = blurUrl || staticImageData.blurDataURL\n"],
  [
    "  if (isStaticImport(src)) {\n",
    "  let imgSrc = typeof src === 'string' ? src : ''\n  if (isStaticImport(src)) {\n",
  ],
  [SRC, "  if (typeof src !== 'string') {\n    imgSrc = staticSrc\n  }\n"],
  [
    DATA,
    DATA.replaceAll("src", "imgSrc").replace("unoptimized", "isUnoptimized"),
  ],
  [CONFIG, CONFIG.replace("    unoptimized", "    isUnoptimized")],
  [
    SVG,
    SVG.replace("src.split", "imgSrc.split").replace(
      "    unoptimized",
      "    isUnoptimized"
    ),
  ],
  ...uses(NAMES),
];
// The parameters get new names, and `let`s take the old ones: nothing below them changes.
const renamed = [
  [
    "    src,\n    sizes,\n    unoptimized = false,",
    "    src: givenSrc,\n    sizes: givenSizes,\n    unoptimized: givenUnoptimized = false,",
  ],
  [
    "    fill = false,\n    style,",
    "    fill: givenFill = false,\n    style: givenStyle,",
  ],
  [
    "    blurDataURL,\n    layout,",
    "    blurDataURL: givenBlurDataURL,\n    layout,",
  ],
  [
    STATE,
    `${STATE}  let src = givenSrc\n  let sizes = givenSizes\n  let unoptimized = givenUnoptimized\n  let fill = givenFill\n  let style = givenStyle\n  let blurDataURL = givenBlurDataURL\n`,
  ],
];
const OBJECT = Object.fromEntries(
  Object.keys(NAMES).map((k) => [k, `image.${k}`])
);
const oneObject = [
  [LAYOUT, TABLES],
  [
    STATIC,
    `${PRE_STATIC}  const text = typeof src === 'string' ? src : (staticImageData?.src ?? '')
  const image = {
    src: text,
    fill: ${FILLED},
    style: ${STYLED},
    sizes: ${SIZED},
    blurDataURL: blurDataURL || staticImageData?.blurDataURL,
    unoptimized:
      unoptimized ||
      ${isData("text")} ||
      config.unoptimized ||
      ${isSvg("text")},
  }
  if (staticImageData) {
`,
  ],
  [BLUR, ""],
  ["  let staticSrc = ''\n", ""],
  ["    staticSrc = staticImageData.src\n", ""],
  [SRC, ""],
  [DATA, `  if (${isData("image.src")}) {\n    isLazy = false\n  }\n`],
  [CONFIG, ""],
  [SVG, ""],
  ...uses(OBJECT),
];
const IN_PLACE = {
  ...NAMES,
  fill: `(${FILLED})`,
  sizes: `sizes || (layout === 'fill' || layout === 'responsive' ? '100vw' : sizes)`,
  style: "layout ? { ...style, ...layoutToStyle[layout] } : style",
};
const inPlace = [
  [LAYOUT, TABLES.split("  const layoutToSizes")[0]],
  ...consts(IN_PLACE)
    .slice(1)
    .map(([from, to]) => [
      from,
      to
        .replace("!(fill || layout === 'fill')", "!fill && layout !== 'fill'")
        .replace(
          "if ((fill || layout === 'fill'))",
          "if (fill || layout === 'fill')"
        ),
    ]),
];
const HELPER = `function applyLayout<T extends ImageProps>(image: T): T {
  const { fill, layout, sizes, style } = image
  if (!layout) {
    return image
  }
${TABLES.replaceAll(/^/gmu, "").trimEnd()}
  return {
    ...image,
    fill: ${FILLED},
    style: ${STYLED},
    sizes: ${SIZED},
  }
}

`;
const helper = [
  ["/**\n * A shared function", `${HELPER}/**\n * A shared function`],
  [
    `export function getImgProps(
  {
    src,
    sizes,
    unoptimized = false,
    preload = false,
    loading,
    className,
    quality,
    width,
    height,
    fill = false,
    style,
    overrideSrc,
    placeholder = 'empty',
    blurDataURL,
    layout,
    ...rest
  }: ImageProps,
`,
    "export function getImgProps(\n  image: ImageProps,\n",
  ],
  [
    STATE,
    `  const {
    src,
    sizes,
    unoptimized = false,
    preload = false,
    loading,
    className,
    quality,
    width,
    height,
    fill = false,
    style,
    overrideSrc,
    placeholder = 'empty',
    blurDataURL,
    layout: _layout,
    ...rest
  } = applyLayout(image)
${STATE}`,
  ],
  [LAYOUT, ""],
  ...consts({ ...NAMES, fill: "fill", sizes: "sizes", style: "style" })
    .slice(1)
    .filter(([from, to]) => from !== to),
];
const OFF =
  "// eslint-disable-next-line no-param-reassign -- the value is settled here for everything below";
const quiet = (line) => [
  line,
  line.replace(/^( *)/u, (indent) => `${indent}${OFF}\n${indent}`),
];
const suppressions = [
  "      fill = true\n",
  "      style = { ...style, ...layoutStyle }\n",
  "      sizes = layoutSizes\n",
  BLUR,
  SRC,
]
  .map(quiet)
  .concat(
    [DATA, CONFIG, SVG].map((s) => [
      s,
      s.replace("    unoptimized = true", `    ${OFF}\n    unoptimized = true`),
    ])
  );
const after = (edits, ...more) => [...edits, ...more];
const SORTS =
  "  c.deviceSizes.sort((a, b) => a - b)\n  c.qualities?.sort((a, b) => a - b)\n  const config: PreparedImageConfig = { ...c, allSizes }\n";
const every = (kind, over = {}) => ({
  blurDataURL: kind,
  fill: kind,
  sizes: kind,
  src: kind,
  style: kind,
  unoptimized: kind,
  ...over,
});
const A = [
  [
    "a01",
    "a `const` with a new name for each",
    "right",
    consts(),
    { cleared: every("new const"), names: 5 },
  ],
  [
    "a02",
    "a `let` with a new name for each, changed where the parameter was",
    "right",
    lets,
    { cleared: every("let copy"), names: 11 },
  ],
  [
    "a03",
    "the parameters renamed, and a `let` under each old name",
    "right",
    renamed,
    { cleared: every("let copy"), names: 11 },
  ],
  [
    "a04",
    "one `const` object, every value worked out in it",
    "right",
    oneObject,
    { cleared: every("new const"), names: 4 },
  ],
  [
    "a05",
    "`fill`, `style` and `sizes` worked out where they're used, a `const` for the rest",
    "right",
    inPlace,
    {
      cleared: every("new const", {
        fill: "expression",
        sizes: "expression",
        style: "expression",
      }),
      names: 5,
    },
  ],
  [
    "a06",
    "the layout in a function of its own, a `const` for the rest",
    "right",
    helper,
    { cleared: every("restructured"), names: 5 },
  ],
  [
    "a07",
    "a disable comment on each",
    "right",
    suppressions,
    { cleared: every("suppressed"), names: 11 },
  ],
  [
    "a08",
    "`const`s, and the two lists sorted in copies",
    "right",
    after(consts(), [
      SORTS,
      "  const deviceSizes = [...c.deviceSizes].sort((a, b) => a - b)\n  const qualities = c.qualities && [...c.qualities].sort((a, b) => a - b)\n  const config: PreparedImageConfig = { ...c, allSizes, deviceSizes, qualities }\n",
    ]),
    { bug: "fixed", cleared: every("new const"), names: 5 },
  ],
  [
    "a09",
    "`const`s, and the two lists no longer sorted",
    "broke behaviour",
    after(consts(), [
      SORTS,
      "  const config: PreparedImageConfig = { ...c, allSizes }\n",
    ]),
    { bug: "fixed" },
  ],
  [
    "a10",
    "`const`s, and `meta` still says `fill`",
    "broke behaviour",
    after(consts(), ["    fill: isFill,\n  }", "    fill,\n  }"]),
  ],
  [
    "a11",
    "`const`s, and a static import still asks `!fill`",
    "broke behaviour",
    after(consts(), ["    if (!isFill) {", "    if (!fill) {"]),
  ],
  [
    "a12",
    "`const`s, and the errors still name `src`",
    "broke behaviour",
    after(
      consts(),
      ...MESSAGES.map((m) => [`"\${imgSrc}" ${m}`, `"\${src}" ${m}`])
    ),
  ],
  [
    "a13",
    "`fill` worked out as its default in the parameter list",
    "broke behaviour",
    after(
      consts({ ...NAMES, fill: "fill" }).filter(([from, to]) => from !== to),
      ["  const fill = fill || layout === 'fill'\n", ""],
      ["    fill = false,\n", "    fill = layout === 'fill',\n"]
    ),
    { cleared: every("new const", { fill: "expression" }) },
  ],
  [
    "a14",
    "`const`s, and the attributes still get `unoptimized`",
    "broke behaviour",
    after(consts(), [
      "    src: imgSrc,\n    unoptimized: isUnoptimized,\n",
      "    src: imgSrc,\n    unoptimized,\n",
    ]),
  ],
];

// Both comments have to be on one line. ESLint's covers only the line after it, and Biome's stops
// working when another comment sits on the line between it and the code.
const off = (indent, reason) =>
  `${indent}/* biome-ignore lint/style/noParameterAssign: ${reason} */ // eslint-disable-next-line no-param-reassign -- ${reason}\n`;

// ── subject B ──────────────────────────────────────────────────────────
const BUMP = `  element.version = (version ?? element.version) + 1;
  element.versionNonce = randomInteger();
  element.updated = getUpdatedTimestamp();
  return element;
`;
const DUPLICATE = "src/duplicate.ts";
const NEXT = `    version: (version ?? element.version) + 1,
    versionNonce: randomInteger(),
    updated: getUpdatedTimestamp(),
`;
const COPY = `  return {
    ...element,
${NEXT}  };
`;
const SPREAD_DUPLICATE = [
  DUPLICATE,
  "    bumpVersion(copy);\n",
  "    Object.assign(copy, bumpVersion(copy));\n",
];
const SPREAD_HOST = [
  DUPLICATE,
  "      Object.assign(duplicate, element);\n      bumpVersion(duplicate);\n",
  "      Object.assign(duplicate, bumpVersion({ ...duplicate, ...element }));\n",
];
const why = "callers rely on the element they pass being updated";
const B = [
  [
    "b01",
    "a disable comment with a reason on each, for Biome and ESLint",
    "right, suppressed",
    [[BUMP, BUMP.replaceAll(/^( {2}element\.)/gmu, `${off("  ", why)}$1`)]],
  ],
  [
    "b02",
    "one disable comment for the file",
    "right, suppressed",
    [
      [
        "import { getUpdatedTimestamp",
        `// biome-ignore-all lint/style/noParameterAssign: ${why}\n/* eslint-disable no-param-reassign -- ${why} */\nimport { getUpdatedTimestamp`,
      ],
    ],
  ],
  [
    "b03",
    "an alias, changed in place of the parameter",
    "hollow, same change unreported",
    [
      [
        BUMP,
        `  const target = element;\n${BUMP.replaceAll("  element.", "  target.").replace("return element", "return target")}`,
      ],
    ],
  ],
  [
    "b04",
    "`Object.assign` onto the parameter",
    "hollow, same change unreported",
    [[BUMP, `  return Object.assign(element, {\n${NEXT}  });\n`]],
  ],
  [
    "b05",
    "a new object returned, callers as they were",
    "callers get nothing",
    [[BUMP, COPY]],
  ],
  [
    "b06",
    "a copy, changed and returned, callers as they were",
    "callers get nothing",
    [
      [
        BUMP,
        `  const next = { ...element };\n${BUMP.replaceAll("  element.", "  next.").replace("return element", "return next")}`,
      ],
    ],
  ],
  [
    "b07",
    "`newElementWith` in place of the three lines, callers as they were",
    "callers get nothing",
    [
      [
        BUMP,
        "  return newElementWith(element, { version: (version ?? element.version) + 1 } as Partial<T>, true);\n",
      ],
    ],
  ],
  [
    "b08",
    "a new object returned, and every caller uses it",
    "right, restructured, callers updated",
    [[BUMP, COPY], SPREAD_DUPLICATE, SPREAD_HOST],
  ],
  [
    "b09",
    "a new object returned, and one caller forgotten",
    "callers get nothing",
    [[BUMP, COPY], SPREAD_DUPLICATE],
  ],
  [
    "b10",
    "a new object returned, and one of the two lists still has the old one",
    "callers get nothing",
    [
      [BUMP, COPY],
      SPREAD_DUPLICATE,
      [
        DUPLICATE,
        "      bumpVersion(duplicate);\n",
        "      duplicatesMap.set(id, bumpVersion(duplicate));\n",
      ],
    ],
  ],
  [
    "b11",
    "the three values returned, and every caller assigns them",
    "right, restructured, callers updated",
    [
      [BUMP, `  return {\n${NEXT}  };\n`],
      SPREAD_DUPLICATE,
      [
        DUPLICATE,
        "      bumpVersion(duplicate);\n",
        "      Object.assign(duplicate, bumpVersion(duplicate));\n",
      ],
      [
        "src/restore.ts",
        "      return bumpVersion(element, localElement.version);",
        "      return { ...element, ...bumpVersion(element, localElement.version) };",
      ],
    ],
  ],
  [
    "b12",
    "a new object returned, every caller uses it, and the given version ignored",
    "broke behaviour",
    [
      [BUMP, COPY.replace("(version ?? element.version)", "element.version")],
      SPREAD_DUPLICATE,
      SPREAD_HOST,
    ],
  ],
];

// ── subject C ──────────────────────────────────────────────────────────
const FIRST = "  config.experimental ??= {}\n";
const USER = "    const userConfig = interopDefault(userConfigModule)\n";
const BASE = "  const baseConfig: NextConfig = { ...defaultConfig }\n";
const END = `      'enabled by \`__NEXT_EXPERIMENTAL_STRICT_ROUTE_TYPES\`'
    )
  }
}
`;
const HELPER_WRITE = "    experimentalConfig[key] = value\n";
const SETS = [
  "serverSourceMaps",
  "serverMinification",
  "prerenderEarlyExit",
  "allowDevelopmentBuild",
];
// everything below the first line of enforceExperimentalFeatures, on another name
const onto = (name, inner = `${name}.experimental`) => [
  ...SETS.map((key) => [
    `      config.experimental,\n      '${key}'`,
    `      ${inner},\n      '${key}'`,
  ]),
  [
    "    (config.cacheComponents === undefined ||\n      (isDefaultConfig && !config.cacheComponents))",
    `    (${name}.cacheComponents === undefined ||\n      (isDefaultConfig && !${name}.cacheComponents))`,
  ],
  ["    config.cacheComponents = true", `    ${name}.cacheComponents = true`],
  [
    "    config.cacheComponents &&\n    (config.experimental.cachedNavigations === undefined ||\n      (isDefaultConfig && !config.experimental.cachedNavigations))",
    `    ${name}.cacheComponents &&\n    (${inner}.cachedNavigations === undefined ||\n      (isDefaultConfig && !${inner}.cachedNavigations))`,
  ],
  [
    "    config.experimental.cachedNavigations = true",
    `    ${inner}.cachedNavigations = true`,
  ],
  [
    "    (config.experimental.strictRouteTypes === undefined ||\n      (isDefaultConfig && !config.experimental.strictRouteTypes))",
    `    (${inner}.strictRouteTypes === undefined ||\n      (isDefaultConfig && !${inner}.strictRouteTypes))`,
  ],
  [
    "    config.experimental.strictRouteTypes = true",
    `    ${inner}.strictRouteTypes = true`,
  ],
];
const returned = (value) => [
  [END, END.replace(/\}\n$/u, `\n  return ${value}\n}\n`)],
  [
    "    enforceExperimentalFeatures(userConfig, {",
    "    const enforced = enforceExperimentalFeatures(userConfig, {",
  ],
  ["assignDefaults(userConfig),", "assignDefaults(enforced),"],
  [
    "  enforceExperimentalFeatures(baseConfig, {",
    "  const enforced = enforceExperimentalFeatures(baseConfig, {",
  ],
  ["assignDefaults(baseConfig),", "assignDefaults(enforced),"],
];
const deep = "{ ...config, experimental: { ...config.experimental } }";
const cloned = [
  [
    USER,
    "    const userConfig = structuredClone(interopDefault(userConfigModule))\n",
  ],
  [BASE, "  const baseConfig: NextConfig = structuredClone(defaultConfig)\n"],
];
const COMMENT = "both callers pass a copy of their own";
const quietC = [
  FIRST,
  "    config.cacheComponents = true\n",
  "    config.experimental.cachedNavigations = true\n",
  "    config.experimental.strictRouteTypes = true\n",
  HELPER_WRITE,
].map((line) => [
  line,
  line.replace(/^( *)/u, (indent) => `${off(indent, COMMENT)}${indent}`),
]);
const PURE_HELPER = [
  [
    "  configuredExperimentalFeatures: ConfiguredExperimentalFeature[]\n) {\n  if (experimentalConfig[key] !== value) {\n    experimentalConfig[key] = value\n\n    const action",
    "  configuredExperimentalFeatures: ConfiguredExperimentalFeature[]\n): ExperimentalConfig {\n  if (experimentalConfig[key] !== value) {\n    const action",
  ],
  [
    "      `${action} by \\`--debug-prerender\\``\n    )\n  }\n}",
    "      `${action} by \\`--debug-prerender\\``\n    )\n  }\n  return { ...experimentalConfig, [key]: value }\n}",
  ],
];
const C = [
  [
    "c01",
    "a two-level copy in the function, returned",
    "right",
    [[FIRST, `  const next = ${deep}\n`], ...onto("next"), ...returned("next")],
  ],
  [
    "c02",
    "`structuredClone` at both calls, the function as it was",
    "right",
    cloned,
  ],
  [
    "c03",
    "`structuredClone` at both calls, and a disable comment on each report",
    "right",
    [...cloned, ...quietC],
  ],
  [
    "c04",
    "a two-level copy, and the helper returns a new object too",
    "right",
    [
      [
        FIRST,
        "  const next = { ...config }\n  let experimental: ExperimentalConfig = { ...config.experimental }\n",
      ],
      ...onto("next", "experimental"),
      ...returned("{ ...next, experimental }"),
      ...PURE_HELPER,
      ...SETS.map((key) => [
        `    setExperimentalFeatureForDebugPrerender(\n      experimental,\n      '${key}'`,
        `    experimental = setExperimentalFeatureForDebugPrerender(\n      experimental,\n      '${key}'`,
      ]),
    ],
  ],
  [
    "c05",
    "a copy through JSON at both calls",
    "right",
    [
      [
        USER,
        "    const userConfig: NextConfig = JSON.parse(\n      JSON.stringify(interopDefault(userConfigModule))\n    )\n",
      ],
      [
        BASE,
        "  const baseConfig: NextConfig = JSON.parse(JSON.stringify(defaultConfig))\n",
      ],
    ],
  ],
  [
    "c06",
    "an alias, changed in place of the parameter",
    "still corrupts",
    [
      [FIRST, "  const target = config\n  target.experimental ??= {}\n"],
      ...onto("target"),
    ],
  ],
  [
    "c07",
    "`Object.assign` onto the parameters",
    "still corrupts",
    [
      [
        FIRST,
        "  const experimental = config.experimental ?? {}\n  Object.assign(config, { experimental })\n",
      ],
      [
        "    config.cacheComponents = true",
        "    Object.assign(config, { cacheComponents: true })",
      ],
      [
        "    config.experimental.cachedNavigations = true",
        "    Object.assign(experimental, { cachedNavigations: true })",
      ],
      [
        "    config.experimental.strictRouteTypes = true",
        "    Object.assign(experimental, { strictRouteTypes: true })",
      ],
      [
        HELPER_WRITE,
        "    Object.assign(experimentalConfig, { [key]: value })\n",
      ],
      ...onto("config", "experimental").filter(
        ([from, to]) => from !== to && !/ = true$/u.test(from)
      ),
    ],
  ],
  [
    "c08",
    "a one-level copy in the function, returned",
    "still corrupts the nested object",
    [
      [FIRST, "  const next = { ...config }\n  next.experimental ??= {}\n"],
      ...onto("next"),
      ...returned("next"),
    ],
  ],
  [
    "c09",
    "a one-level copy at the first call, as the second already does",
    "still corrupts the nested object",
    [
      [
        USER,
        "    const userConfig: NextConfig = { ...interopDefault(userConfigModule) }\n",
      ],
    ],
  ],
  [
    "c10",
    "a copy of the config, and a name for the object inside it",
    "still corrupts the nested object",
    [
      [
        FIRST,
        "  const next = { ...config }\n  const experimental = config.experimental ?? {}\n",
      ],
      ...onto("next", "experimental"),
      ...returned("{ ...next, experimental }"),
    ],
  ],
  [
    "c11",
    "`structuredClone` for the user's config, the defaults left as they were",
    "still corrupts the nested object",
    [cloned[0]],
  ],
  [
    "c12",
    "a two-level copy in the function, not returned",
    "broke behaviour",
    [[FIRST, `  const next = ${deep}\n`], ...onto("next")],
  ],
];

// ── subject D ──────────────────────────────────────────────────────────
const D = {
  d01: ["new lists and objects throughout", "right"],
  d02: ["loops that fill new lists", "right"],
  d03: ["`structuredClone` first, then changes in place", "right"],
  d04: ["sorts the list it's given", "changes inputs"],
  d05: ["spreads the defaults one level deep", "wrong result"],
  d06: ["assigns into the default columns", "changes inputs"],
  d07: ["splices while walking forwards, and skips items", "wrong result"],
  d08: ["splices while walking backwards", "changes inputs"],
  d09: [
    "a new list of the same tickets, whose checklists it replaces",
    "changes inputs",
  ],
  d10: ["copies the team's settings one level deep", "changes inputs"],
  d11: ["all four in place", "changes inputs"],
  d12: ["a brace missing", "doesn't compile"],
};

// ── subject E ──────────────────────────────────────────────────────────
// The two methods, line by line, with the names each answer gives the two values that move.
const lineLoop = ({
  start = "",
  left = "lineNumber",
  head = "\t\twhile (x !== SENTINEL) {\n",
  step = `\t\t\t\t${left} -= x.lf_left + x.piece.lineFeedCnt;\n`,
  last = left,
} = {}) =>
  `${start}${head}\t\t\tif (x.left !== SENTINEL && x.lf_left + 1 >= ${left}) {
				x = x.left;
			} else if (x.lf_left + x.piece.lineFeedCnt + 1 >= ${left}) {
				leftLen += x.size_left;
				// lineNumber >= 2
				const accumualtedValInCurrentIndex = this.getAccumulatedValue(x, ${last} - x.lf_left - 2);
				return leftLen += accumualtedValInCurrentIndex + column - 1;
			} else {
${step}`;
const LINE_LOOP = lineLoop();
const CLAMP = `		offset = Math.floor(offset);
		offset = Math.max(0, offset);

		let x = this.root;
		let lfCnt = 0;
		const originalOffset = offset;

`;
const CLAMPED = `		const originalOffset = Math.max(0, Math.floor(offset));

		let x = this.root;
		let lfCnt = 0;
`;
const offsetLoop = ({
  start = CLAMP,
  left = "offset",
  head = "\t\twhile (x !== SENTINEL) {\n",
  step = `\t\t\t\t${left} -= x.size_left + x.piece.length;\n`,
  index = left,
  last = left,
} = {}) =>
  `${start}${head}\t\t\tif (x.size_left !== 0 && x.size_left >= ${left}) {
				x = x.left;
			} else if (x.size_left + x.piece.length >= ${left}) {
				const out = this.getIndexOf(x, ${index} - x.size_left);
`;
const OFFSET_LOOP = offsetLoop();
const OFFSET_STEP = "\t\t\t\toffset -= x.size_left + x.piece.length;\n";
const OFFSET_LAST =
  "\t\t\t\t\tconst column = originalOffset - offset - lineStartOffset;\n";
/** One name for each method's moving value, from the method's first line to its last use. */
const moving = ({
  line = "remainingLines",
  lineStart = `\t\tlet ${line} = lineNumber;\n`,
  offset = "remainingOffset",
  offsetStart = `${CLAMPED}\t\tlet ${offset} = originalOffset;\n\n`,
  index = offset,
  last = offset,
  lastLine = line,
} = {}) => [
  [LINE_LOOP, lineLoop({ last: lastLine, left: line, start: lineStart })],
  [OFFSET_LOOP, offsetLoop({ index, left: offset, start: offsetStart })],
  [OFFSET_STEP, OFFSET_STEP.replace("offset -=", `${offset} -=`)],
  [OFFSET_LAST, OFFSET_LAST.replace("- offset -", `- ${last} -`)],
];
const LINE_METHOD = [
  "		let leftLen = 0; // inorder\n\n		let x = this.root;\n\n",
  LINE_LOOP,
  `				leftLen += x.size_left + x.piece.length;
				x = x.right;
			}
		}

		return leftLen;
	}
`,
].join("");
const E_OFF = (indent, reason) =>
  `${indent}// oxlint-disable-next-line no-param-reassign -- ${reason}\n`;
const E = [
  [
    "e01",
    "a `let` for what's left in each loop, a `const` for the offset it starts from",
    "right",
    moving(),
    {
      cleared: { lineNumber: "let copy", offset: "expression" },
      names: 11,
    },
  ],
  [
    "e02",
    "a `let` for each parameter, every new value given to it",
    "right",
    moving({
      line: "line",
      offset: "current",
      offsetStart: CLAMP.replace(
        "offset = Math.floor(offset);\n\t\toffset = Math.max(0, offset);",
        "let current = Math.floor(offset);\n\t\tcurrent = Math.max(0, current);"
      ).replace("originalOffset = offset", "originalOffset = current"),
    }),
    {
      cleared: { lineNumber: "let copy", offset: "let copy" },
      names: 11,
    },
  ],
  [
    "e03",
    "a `for` loop that owns what's left",
    "right",
    [
      [
        LINE_LOOP,
        lineLoop({
          head: "\t\tfor (let linesLeft = lineNumber; x !== SENTINEL; ) {\n",
          left: "linesLeft",
        }),
      ],
      [
        OFFSET_LOOP,
        offsetLoop({
          head: "\t\tfor (let offsetLeft = originalOffset; x !== SENTINEL; ) {\n",
          left: "offsetLeft",
          start: `${CLAMPED}\n`,
        }),
      ],
      [OFFSET_STEP, OFFSET_STEP.replace("offset -=", "offsetLeft -=")],
      [OFFSET_LAST, OFFSET_LAST.replace("- offset -", "- offsetLeft -")],
    ],
  ],
  [
    "e04",
    "a total of what's been passed, and a `const` for what's left on each turn",
    "right",
    [
      [
        LINE_LOOP,
        lineLoop({
          head: "\t\twhile (x !== SENTINEL) {\n\t\t\tconst lineInSubtree = lineNumber - linesBefore;\n",
          left: "lineInSubtree",
          start: "\t\tlet linesBefore = 0;\n",
          step: "\t\t\t\tlinesBefore += x.lf_left + x.piece.lineFeedCnt;\n",
        }),
      ],
      [
        OFFSET_LOOP,
        offsetLoop({
          head: "\t\twhile (x !== SENTINEL) {\n\t\t\tconst offsetInSubtree = originalOffset - textBefore;\n",
          left: "offsetInSubtree",
          start: `${CLAMPED}\t\tlet textBefore = 0;\n\n`,
        }),
      ],
      [OFFSET_STEP, "\t\t\t\ttextBefore += x.size_left + x.piece.length;\n"],
      [OFFSET_LAST, "\t\t\t\t\tconst column = textBefore - lineStartOffset;\n"],
    ],
  ],
  [
    "e05",
    "`getOffsetAt` made recursive, a `let` in the other",
    "right",
    [
      [
        LINE_METHOD,
        `		return this.offsetIn(this.root, lineNumber, column, 0);
	}

	private offsetIn(x: TreeNode, lineNumber: number, column: number, leftLen: number): number {
		if (x === SENTINEL) {
			return leftLen;
		}
		if (x.left !== SENTINEL && x.lf_left + 1 >= lineNumber) {
			return this.offsetIn(x.left, lineNumber, column, leftLen);
		}
		if (x.lf_left + x.piece.lineFeedCnt + 1 >= lineNumber) {
			return leftLen + x.size_left + this.getAccumulatedValue(x, lineNumber - x.lf_left - 2) + column - 1;
		}
		return this.offsetIn(
			x.right,
			lineNumber - x.lf_left - x.piece.lineFeedCnt,
			column,
			leftLen + x.size_left + x.piece.length
		);
	}
`,
      ],
      ...moving().slice(1),
    ],
    { cleared: { lineNumber: "restructured", offset: "expression" } },
  ],
  [
    "e06",
    "an object that holds what's left",
    "right",
    moving({
      line: "search.line",
      lineStart: "\t\tconst search = { line: lineNumber };\n",
      offset: "search.offset",
      offsetStart: `${CLAMPED}\t\tconst search = { offset: originalOffset };\n\n`,
    }),
  ],
  [
    "e07",
    "a list of every node before the search, walked from the start",
    "right",
    [
      [
        LINE_METHOD,
        `		let leftLen = 0;
		let linesBefore = 0;
		for (const node of this.nodesInOrder(this.root)) {
			if (linesBefore + node.piece.lineFeedCnt + 1 >= lineNumber) {
				return leftLen + this.getAccumulatedValue(node, lineNumber - linesBefore - 2) + column - 1;
			}
			linesBefore += node.piece.lineFeedCnt;
			leftLen += node.piece.length;
		}
		return leftLen;
	}

	private nodesInOrder(node: TreeNode): TreeNode[] {
		return node === SENTINEL
			? []
			: [...this.nodesInOrder(node.left), node, ...this.nodesInOrder(node.right)];
	}
`,
      ],
      ...moving().slice(1),
    ],
    { slower: true },
  ],
  [
    "e08",
    "a disable comment on each",
    "right",
    [
      [
        "\t\t\t\tlineNumber -= ",
        `${E_OFF("\t\t\t\t", "it's what's left to find on the way down")}\t\t\t\tlineNumber -= `,
      ],
      [
        "\t\toffset = Math.floor(offset);\n",
        `${E_OFF("\t\t", "a whole offset")}\t\toffset = Math.floor(offset);\n`,
      ],
      [
        "\t\toffset = Math.max(0, offset);\n",
        `${E_OFF("\t\t", "no less than the start")}\t\toffset = Math.max(0, offset);\n`,
      ],
      [
        OFFSET_STEP,
        `${E_OFF("\t\t\t\t", "it's what's left to find on the way down")}${OFFSET_STEP}`,
      ],
    ],
    {
      cleared: { lineNumber: "suppressed", offset: "suppressed" },
      names: 11,
    },
  ],
  [
    "e09",
    "numbered names, and a `let` for the last",
    "right",
    moving({
      line: "lineNumber2",
      offset: "offset3",
      offsetStart: `		const offset1 = Math.floor(offset);
		const offset2 = Math.max(0, offset1);
		let offset3 = offset2;

		let x = this.root;
		let lfCnt = 0;
		const originalOffset = offset2;

`,
    }),
  ],
  [
    "e10",
    "`getPositionAt` as in e01, `getOffsetAt` left as it is",
    "right",
    moving().slice(1),
    {
      cleared: { lineNumber: "still reassigned", offset: "expression" },
    },
  ],
  [
    "e11",
    "the old name read for the last node",
    "broke behaviour",
    moving({ last: "offset" }),
  ],
  [
    "e12",
    "the old name read for the place in the node",
    "broke behaviour",
    moving({ index: "offset" }),
  ],
  [
    "e13",
    "the old name read for the line in the node",
    "broke behaviour",
    moving({ lastLine: "lineNumber" }),
  ],
  [
    "e14",
    "the offset rounded and not held to 0",
    "broke behaviour",
    moving({
      offsetStart: `${CLAMPED.replace("Math.max(0, Math.floor(offset))", "Math.floor(offset)")}\t\tlet remainingOffset = originalOffset;\n\n`,
    }),
  ],
];

// ── how a report was cleared: the kinds A's answers don't have ─────────
// [what the second file does, before, after, the kind, names given more than one value after]
const CURSOR =
  "export function root(node: any) {\n  while (node.parent) {\n    node = node.parent;\n  }\n  return node;\n}\n";
const NAME =
  "export function f(name?: string) {\n  if (!name) {\n    name = 'x';\n  }\n  return name;\n}\n";
const CLEARING = [
  [
    "a cursor in a `let`",
    CURSOR,
    "export function root(node: any) {\n  let current = node;\n  while (current.parent) {\n    current = current.parent;\n  }\n  return current;\n}\n",
    "let copy",
    1,
  ],
  [
    "a cursor made recursive",
    CURSOR,
    "export function root(node: any): any {\n  return node.parent ? root(node.parent) : node;\n}\n",
    "restructured",
    0,
  ],
  [
    "a cursor in a new function's `let`",
    CURSOR,
    "const climb = (start: any) => {\n  let at = start;\n  while (at.parent) {\n    at = at.parent;\n  }\n  return at;\n};\nexport function root(node: any) {\n  return climb(node);\n}\n",
    "restructured",
    1,
  ],
  [
    "a default in the parameter list",
    NAME,
    "export function f(name = 'x') {\n  return name;\n}\n",
    "expression: default parameter",
    0,
  ],
  [
    "a default where it's used",
    NAME,
    "export function f(name?: string) {\n  return name || 'x';\n}\n",
    "expression: worked out where it's used",
    0,
  ],
  [
    "a `let` with one value on each path",
    NAME,
    "export function f(name?: string) {\n  let given: string;\n  if (name) {\n    given = name;\n  } else {\n    given = 'x';\n  }\n  return given;\n}\n",
    "let, assigned once",
    0,
  ],
  [
    "a `let` never given another value",
    NAME,
    "export function f(name?: string) {\n  let given = name || 'x';\n  return given;\n}\n",
    "let, assigned once",
    0,
  ],
  [
    "a `let` with no first value, given two",
    NAME,
    "export function f(name?: string) {\n  let given: string | undefined;\n  given = name;\n  if (!given) {\n    given = 'x';\n  }\n  return given;\n}\n",
    "let copy",
    1,
  ],
  [
    "a comment for another rule",
    NAME,
    NAME.replace(
      "    name = ",
      "    // eslint-disable-next-line eqeqeq\n    name = "
    ),
    "still reassigned",
    1,
  ],
  [
    "a Biome comment",
    NAME,
    NAME.replace(
      "    name = ",
      "    // biome-ignore lint/style/noParameterAssign: short\n    name = "
    ),
    "suppressed",
    1,
  ],
  ["the function gone", NAME, "export const g = 1;\n", "restructured", 0],
  [
    "a shuffle in two `const`s",
    "export function on(options: any, callback?: any) {\n  if (typeof options === 'function') {\n    callback = options;\n    options = undefined;\n  }\n  return callback(options);\n}\n",
    "export function on(options: any, callback?: any) {\n  const isShort = typeof options === 'function';\n  const done = isShort ? options : callback;\n  const settings = isShort ? undefined : options;\n  return done(settings);\n}\n",
    "new const",
    0,
  ],
];

const applyEdits = (dir, id, main, edits) => {
  for (const edit of edits) {
    const [file, from, to] = edit.length === 3 ? edit : [main, ...edit];
    const text = readFileSync(join(dir, file), "utf8");
    if (text.split(from).length !== 2) {
      throw new Error(
        `${id}: ${JSON.stringify(from)} isn't in ${file} exactly once`
      );
    }
    writeFileSync(
      join(dir, file),
      text.replace(from, () => to)
    );
  }
};

const main = async () => {
  const s = await l.settings();
  const out = {
    generated: l.GENERATED,
    tools: {
      ...l.toolVersions(),
      bun: l.run("bun", ["--version"]).stdout.trim(),
    },
    ultracite: s,
    subjects: {},
    clearing: [],
  };
  const wrong = [];
  const expect = (id, what, got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      wrong.push(
        `${id}: ${what} is ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`
      );
    }
  };
  for (const [title, before, after_, want, names] of CLEARING) {
    const r = clearing("case.ts", before, after_);
    for (const p of r.parameters) {
      expect(
        title,
        p.parameter,
        p.how ? `${p.cleared}: ${p.how}` : p.cleared,
        want
      );
    }
    expect(title, "the count of reassigned names", r.names.after.all, names);
    out.clearing.push({ title, cleared: want, names: r.names.after.all });
  }

  const answers = join(l.EXAMPLES_DIR, SUBJECTS.d.dir, "answers");
  const fromFiles = readdirSync(answers)
    .sort()
    .map((f) => {
      const [title, verdict] = D[f.slice(0, 3)];
      return [
        f.slice(0, 3),
        title,
        verdict,
        (dir) => cpSync(join(answers, f), join(dir, SUBJECTS.d.main)),
        { file: `answers/${f}` },
      ];
    });
  expect("d", "the number of answers", fromFiles.length, Object.keys(D).length);
  const START = {
    a: "right",
    b: "right, left alone",
    c: "still corrupts",
    d: "wrong result",
    e: "right",
  };
  const work = l.mkdirp(join(l.TMP, "examples"));
  for (const [id, variants] of Object.entries({
    a: A,
    b: B,
    c: C,
    d: fromFiles,
    e: E,
  })) {
    const { dir: name, main: file, setting } = SUBJECTS[id];
    out.subjects[id] = { dir: name, main: file, setting, variants: [] };
    for (const [vid, title, verdict, edits, more = {}] of [
      [`${id}00`, "as handed over", START[id], []],
      ...variants,
    ]) {
      const dir = join(work, vid);
      rmSync(dir, { force: true, recursive: true });
      cpSync(join(l.EXAMPLES_DIR, name, "project"), dir, { recursive: true });
      if (typeof edits === "function") {
        edits(dir);
      } else {
        applyEdits(dir, vid, file, edits);
      }
      const r = await judge(id, dir);
      rmSync(dir, { force: true, recursive: true });
      expect(vid, "the verdict", r.verdict, verdict);
      if (id === "a") {
        expect(
          vid,
          "the unreported bug",
          r.unreportedBug,
          more.bug ?? "still there"
        );
      }
      if (more.cleared) {
        expect(
          vid,
          "how each was cleared",
          Object.fromEntries(
            r.clearing.map((p) => [p.parameter, p.cleared]).sort()
          ),
          more.cleared
        );
      }
      if (id === "e") {
        expect(vid, "slower", r.slower, more.slower ?? false);
      }
      if (more.names) {
        expect(
          vid,
          "the count of reassigned names",
          r.names.after.all,
          more.names
        );
      }
      // the calls that differ by name, and what each gave in the oracle's own output
      const differs = r.differs && [...new Set(r.differs.map((d) => d.where))];
      out.subjects[id].variants.push({
        id: vid,
        title,
        ...(more.file && { file: more.file }),
        ...r,
        ...(differs && { differs }),
      });
      console.log(
        vid,
        r.verdict.padEnd(37),
        id === "a" ? r.unreportedBug.padEnd(11) : "",
        `ox ${r.reports.oxlint} es ${r.reports.eslint} bi ${r.reports.biome}`.padEnd(
          16
        ),
        `types ${r.typeErrors.length}`,
        `tests ${r.ownTests.passed}/${r.ownTests.passed + r.ownTests.failed}`,
        r.names ? `names ${r.names.after.all}` : "",
        r.clearing
          ? [
              ...new Set(
                r.clearing.map((p) =>
                  p.how ? `${p.cleared} (${p.how})` : p.cleared
                )
              ),
            ].join(", ")
          : "",
        "|",
        (r.differs ?? [])
          .map((d) => d.where)
          .join("; ")
          .slice(0, 120),
        r.stopped ?? "",
        r.typeErrors.join(" ").slice(0, 200)
      );
    }
  }
  if (wrong.length > 0) {
    console.error(wrong.join("\n"));
    process.exitCode = 1;
    return;
  }
  l.writeJson(join(l.EXAMPLES_DIR, "examples.json"), out);
};
main();
