### Corpus

| Repo | Commit | Included dirs | Files | Lines | Functions | Nested fns | Mean | Median | p95 | Max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| zod | `284243fb0d` | `packages/zod/src` | 125 | 37,903 | 2,377 | 32.77% | 3.61 | 1 | 16 | 225 |
| hono | `f78a245abc` | `src` | 187 | 25,540 | 1,180 | 44.58% | 4.34 | 1 | 17 | 154 |
| trpc | `796700d865` | `packages/client/src`<br>`packages/next/src`<br>`packages/openapi/src`<br>`packages/react-query/src`<br>`packages/server/src`<br>`packages/tanstack-react-query/src`<br>`packages/upgrade/src` | 176 | 25,948 | 1,245 | 64.90% | 2.76 | 1 | 10 | 85 |
| vite | `3b72997d42` | `packages/vite/src` | 124 | 45,885 | 2,336 | 53.81% | 4.57 | 1 | 19 | 216 |
| astro | `9050e3819c` | `packages/astro/src` | 635 | 82,969 | 4,014 | 43.35% | 3.58 | 1 | 14 | 255 |
| excalidraw | `4c00f31ddc` | `packages/excalidraw`<br>`packages/element/src`<br>`packages/common/src`<br>`packages/math/src`<br>`packages/utils/src` | 444 | 128,127 | 5,408 | 48.58% | 3.82 | 1 | 15 | 226 |
| next.js | `d8bfc3c994` | `packages/next/src` | 1,416 | 276,128 | 10,136 | 46.09% | 4.72 | 1 | 18 | 255 |
| vscode | `959031245e` | `src/vs/editor/common` | 226 | 71,809 | 4,208 | 13.45% | 3.23 | 1 | 13 | 125 |
| ultracite | `469942836b` | `packages/cli/src` | 68 | 26,426 | 1,537 | 41.12% | 2.75 | 1 | 10.2 | 87 |

Pooled, 8 external repos: 30,904 functions (12,975 nested, 41.98%); cognitive mean 4.02, median 1, p90 8, p95 16, p99 44, max 255.

### Cognitive complexity distribution (share of functions per bucket)

| Repo | 0-1 | 2-5 | 6-10 | 11-15 | 16-20 | 21-30 | 31-50 | 51+ | n |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| zod | 78.08% | 11.49% | 4.25% | 1.05% | 0.84% | 0.76% | 2.99% | 0.55% | 2,377 |
| hono | 62.63% | 20.93% | 7.80% | 3.05% | 1.36% | 1.53% | 2.12% | 0.59% | 1,180 |
| trpc | 65.54% | 23.69% | 6.91% | 1.85% | 0.56% | 1.04% | 0.24% | 0.16% | 1,245 |
| vite | 58.43% | 23.12% | 8.99% | 3.17% | 1.80% | 2.01% | 1.41% | 1.07% | 2,336 |
| astro | 65.00% | 19.43% | 7.85% | 3.41% | 1.69% | 1.35% | 0.85% | 0.42% | 4,014 |
| excalidraw | 64.15% | 20.95% | 7.49% | 2.83% | 1.53% | 1.44% | 0.92% | 0.68% | 5,408 |
| next.js | 60.71% | 21.66% | 8.08% | 3.34% | 1.89% | 2.09% | 1.34% | 0.88% | 10,136 |
| vscode | 70.75% | 17.25% | 5.49% | 2.57% | 1.16% | 1.21% | 1.07% | 0.50% | 4,208 |
| ultracite | 63.18% | 24.92% | 6.90% | 2.99% | 1.50% | 0.26% | 0.20% | 0.07% | 1,537 |
| **8 external, pooled** | 64.67% | 20.03% | 7.31% | 2.90% | 1.54% | 1.59% | 1.28% | 0.68% | 30,904 |
| all 9, pooled | 64.60% | 20.26% | 7.29% | 2.90% | 1.54% | 1.53% | 1.23% | 0.65% | 32,441 |
| zod without locales | 78.67% | 12.49% | 4.80% | 1.19% | 0.95% | 0.86% | 0.71% | 0.33% | 2,105 |

Counts (8 external, pooled):

| Bucket | 0-1 | 2-5 | 6-10 | 11-15 | 16-20 | 21-30 | 31-50 | 51+ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Functions | 19,985 | 6,189 | 2,259 | 895 | 477 | 491 | 397 | 211 |

### Limits: how many functions are over 15, 20 and 25

| Repo | > 15 | > 20 | > 25 | Extra at 15 vs 20 (scores 16–20) | > 15 ÷ > 20 | Files with a fn > 15 / > 20 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| zod | 122 (5.13%) | 102 (4.29%) | 89 (3.74%) | 20 | 1.20× | 75 / 74 |
| hono | 66 (5.59%) | 50 (4.24%) | 40 (3.39%) | 16 | 1.32× | 45 / 38 |
| trpc | 25 (2.01%) | 18 (1.45%) | 9 (0.72%) | 7 | 1.39× | 12 / 11 |
| vite | 147 (6.29%) | 105 (4.49%) | 76 (3.25%) | 42 | 1.40× | 62 / 50 |
| astro | 173 (4.31%) | 105 (2.62%) | 69 (1.72%) | 68 | 1.65× | 113 / 77 |
| excalidraw | 248 (4.59%) | 165 (3.05%) | 116 (2.14%) | 83 | 1.50× | 109 / 84 |
| next.js | 629 (6.21%) | 437 (4.31%) | 313 (3.09%) | 192 | 1.44× | 313 / 235 |
| vscode | 166 (3.94%) | 117 (2.78%) | 87 (2.07%) | 49 | 1.42× | 69 / 59 |
| ultracite | 31 (2.02%) | 8 (0.52%) | 6 (0.39%) | 23 | 3.88× | 18 / 7 |
| **8 external, pooled** | 1,576 (5.10%) | 1,099 (3.56%) | 799 (2.59%) | 477 | 1.43× | 798 / 628 |
| all 9, pooled | 1,607 (4.95%) | 1,107 (3.41%) | 805 (2.48%) | 500 | 1.45× | 816 / 635 |
| zod without locales | 60 (2.85%) | 40 (1.90%) | 27 (1.28%) | 20 | 1.50× | 13 / 12 |

Median across the 8 external repos: > 15 = 4.86% (range 2.01%–6.29%), > 20 = 3.65% (range 1.45%–4.49%), > 25 = 2.62% (range 0.72%–3.74%); ratio > 15 ÷ > 20 = 1.41× (range 1.20–1.65).

### Cyclomatic vs cognitive

| Repo | Cyclomatic > 20 | Cyc median | Cyc p95 | Cyc max | Spearman ρ (all) | ρ (cognitive > 1) | Both > 20 | Cognitive > 20 only | Cyclomatic > 20 only |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| zod | 86 (3.62%) | 1 | 12 | 122 | 0.809 | 0.873 | 80 | 22 | 6 |
| hono | 20 (1.69%) | 2 | 11 | 83 | 0.856 | 0.784 | 20 | 30 | 0 |
| trpc | 3 (0.24%) | 2 | 7 | 32 | 0.816 | 0.626 | 3 | 15 | 0 |
| vite | 46 (1.97%) | 2 | 12.3 | 167 | 0.880 | 0.785 | 42 | 63 | 4 |
| astro | 50 (1.25%) | 2 | 11 | 114 | 0.853 | 0.814 | 43 | 62 | 7 |
| excalidraw | 116 (2.14%) | 2 | 12 | 149 | 0.845 | 0.784 | 100 | 65 | 16 |
| next.js | 230 (2.27%) | 2 | 13 | 332 | 0.874 | 0.802 | 218 | 219 | 12 |
| vscode | 50 (1.19%) | 1 | 9 | 52 | 0.845 | 0.890 | 47 | 70 | 3 |
| ultracite | 4 (0.26%) | 2 | 11 | 50 | 0.847 | 0.831 | 3 | 5 | 1 |
| **8 external, pooled** | 601 (1.94%) | 2 | 12 | 332 | 0.858 | 0.804 | 553 | 546 | 48 |
| all 9, pooled | 605 (1.86%) | 2 | 11 | 332 | 0.857 | 0.801 | 556 | 551 | 49 |

Pooled Pearson r (8 external) = 0.901; Spearman on top-level functions only = 0.867 (n = 17,929).

Most extreme disagreements (all 9 repos):

Largest cyclomatic − cognitive:

| Function | Repo | Cognitive | Cyclomatic | Lines |
| --- | ---: | ---: | ---: | ---: |
| [`cache`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/use-cache/use-cache-wrapper.ts#L1867-L3853) | next.js | 255 | 332 | 1987 |
| [`createMetadataElements`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/lib/metadata/metadata-elements.tsx#L83-L1633) | next.js | 255 | 318 | 1551 |
| [`resolveConfig`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/config.ts#L1455-L2314) | vite | 115 | 167 | 860 |
| [`areEqual`](https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/index.tsx#L269-L399) | excalidraw | 19 | 66 | 131 |
| [`getBaseWebpackConfig`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/webpack-config.ts#L327-L2888) | next.js | 255 | 301 | 2562 |
| [`generateCheck`](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/core/compile.ts#L958-L1108) | zod | 4 | 43 | 151 |
| [`fastPathAcceptsAbsence`](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/core/compile.ts#L1402-L1471) | zod | 14 | 48 | 70 |
| [`App.render`](https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/components/App.tsx#L2326-L2752) | excalidraw | 30 | 64 | 427 |

Largest cognitive − cyclomatic:

| Function | Repo | Cognitive | Cyclomatic | Lines |
| --- | ---: | ---: | ---: | ---: |
| [`<callback to compilation.hooks.optimizeChunks.tap>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/webpack/plugins/css-chunking-plugin.ts#L41-L326) | next.js | 255 | 61 | 286 |
| [`<callback to checkPageSpan.traceAsyncFn>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/index.ts#L2494-L2910) | next.js | 255 | 92 | 417 |
| [`generateBundle`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/plugins/importAnalysisBuild.ts#L333-L687) | vite | 216 | 56 | 355 |
| [`generateBundle`](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/core/build/plugins/plugin-css.ts#L70-L400) | astro | 255 | 114 | 331 |
| [`handleRoute`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/resolve-routes.ts#L362-L948) | next.js | 255 | 133 | 587 |
| [`<callback to wp.on>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/setup-dev-bundler.ts#L483-L1491) | next.js | 255 | 140 | 1009 |
| [`getItem`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/filesystem.ts#L694-L1021) | next.js | 195 | 84 | 328 |
| [`<callback to filteredPages.forEach>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/utils.ts#L385-L560) | next.js | 179 | 74 | 176 |

Highest cyclomatic ÷ cognitive among functions with cyclomatic > 20:

| Function | Repo | Cognitive | Cyclomatic | Lines |
| --- | ---: | ---: | ---: | ---: |
| [`toLabel`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/languages.ts#L436-L469) | vscode | <=1 | 30 | 34 |
| [`RenderLineInput.equals`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/viewLayout/viewLineRenderer.ts#L182-L208) | vscode | <=1 | 23 | 27 |
| [`generateCheck`](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/core/compile.ts#L958-L1108) | zod | 4 | 43 | 151 |
| [`parse`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/cursor/cursorMoveCommands.ts#L828-L912) | vscode | 4 | 23 | 85 |
| [`mayOutputUndefined`](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/core/compile.ts#L1483-L1533) | zod | 8 | 36 | 51 |
| [`_newElementBase`](https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/element/src/newElement.ts#L87-L172) | excalidraw | 7 | 31 | 86 |
| [`renderKey`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/next-devtools/dev-overlay/components/errors/dev-tools-indicator/dev-tools-info/shortcut-recorder.tsx#L211-L259) | next.js | 5 | 21 | 49 |
| [`areEqual`](https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/index.tsx#L269-L399) | excalidraw | 19 | 66 | 131 |

Highest cognitive ÷ cyclomatic among functions with cognitive > 20:

| Function | Repo | Cognitive | Cyclomatic | Lines |
| --- | ---: | ---: | ---: | ---: |
| [`<callback to run>`](https://github.com/trpc/trpc/blob/796700d8653b3832409fff997e6f5789519b9ea7/packages/client/src/links/localLink.ts#L192-L273) | trpc | 71 | 9 | 82 |
| [`callback`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/client/app-link-gc.ts#L4-L64) | next.js | 114 | 18 | 61 |
| [`<callback to globSync(exportValuePattern,{cwd:pkgData.dir,expandDirectori>`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/optimizer/resolve.ts#L97-L130) | vite | 43 | 7 | 34 |
| [`<callback to this.resolve(url,id).then>`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/plugins/html.ts#L588-L604) | vite | 24 | 4 | 17 |
| [`addDeps`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/plugins/importAnalysisBuild.ts#L498-L530) | vite | 54 | 9 | 33 |
| [`addDeps`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/ssr/ssrManifestPlugin.ts#L83-L94) | vite | 24 | 4 | 12 |
| [`<callback to c(...args)?.then>`](https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/jsx/components.ts#L216-L243) | hono | 22 | 4 | 28 |
| [`<IIFE>`](https://github.com/trpc/trpc/blob/796700d8653b3832409fff997e6f5789519b9ea7/packages/client/src/links/localLink.ts#L137-L157) | trpc | 22 | 4 | 21 |

### Top 15 functions by cognitive complexity (all 9 repos)

| # | Function | Repo | Cognitive | Cyclomatic | Lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | [`generateBundle`](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/core/build/plugins/plugin-css.ts#L70-L400) | astro | 255 | 114 | 331 |
| 2 | [`handleBuildComplete`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/adapter/build-complete.ts#L601-L2555) | next.js | 255 | 243 | 1955 |
| 3 | [`<callback to checkPageSpan.traceAsyncFn>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/index.ts#L2494-L2910) | next.js | 255 | 92 | 417 |
| 4 | [`getBaseWebpackConfig`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/webpack-config.ts#L327-L2888) | next.js | 255 | 301 | 2562 |
| 5 | [`<callback to compilation.hooks.optimizeChunks.tap>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/webpack/plugins/css-chunking-plugin.ts#L41-L326) | next.js | 255 | 61 | 286 |
| 6 | [`createMetadataElements`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/lib/metadata/metadata-elements.tsx#L83-L1633) | next.js | 255 | 318 | 1551 |
| 7 | [`assignDefaultsAndValidate`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/config.ts#L353-L1804) | next.js | 255 | 266 | 1452 |
| 8 | [`<callback to getTracer().trace>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/patch-fetch.ts#L401-L1357) | next.js | 255 | 234 | 957 |
| 9 | [`handleRoute`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/resolve-routes.ts#L362-L948) | next.js | 255 | 133 | 587 |
| 10 | [`<callback to wp.on>`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/setup-dev-bundler.ts#L483-L1491) | next.js | 255 | 140 | 1009 |
| 11 | [`cache`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/use-cache/use-cache-wrapper.ts#L1867-L3853) | next.js | 255 | 332 | 1987 |
| 12 | [`Router.change`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/shared/lib/router/router.ts#L1256-L1994) | next.js | 244 | 172 | 739 |
| 13 | [`renderToHTMLImpl`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/render.tsx#L457-L1610) | next.js | 231 | 175 | 1154 |
| 14 | [`<callback to withBatchedUpdatesThrottled>`](https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/components/App.tsx#L9100-L9875) | excalidraw | 226 | 133 | 776 |
| 15 | [`convertBaseSchema`](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/classic/from-json-schema.ts#L390-L806) | zod | 225 | 122 | 417 |

Biome stops counting at 255: 11 functions reach it. It reported 0 of the 540 getters and setters (8 external).

Over 20 among the 17,929 top-level functions: 643 on their own score, at least 1,217 with the functions inside them added.

### Calibration cases

| Case | Line | Cognitive (Biome) | Cyclomatic |
| --- | ---: | ---: | ---: |
| `cases.tsx` c1_outerWithCallback | 11 | 3 | 3 |
| `cases.tsx` <callback to row.forEach> | 14 | 4 | 2 |
| `cases.tsx` c2_outerInlined | 24 | 6 | 4 |
| `cases.tsx` c3_andSequence | 36 | <=1 | 3 |
| `cases.tsx` c3_orSequence | 39 | <=1 | 3 |
| `cases.tsx` c3_mixed | 42 | 3 | 4 |
| `cases.tsx` c3_nullish | 45 | <=1 | 2 |
| `cases.tsx` c3_ifWithOr | 48 | 2 | 3 |
| `cases.tsx` c4_elseIf | 56 | 4 | 4 |
| `cases.tsx` c5_switch | 69 | <=1 | 5 |
| `cases.tsx` c6_ternaries | 85 | 5 | 4 |
| `cases.tsx` c7_tryCatch | 91 | 4 | 4 |
| `cases.tsx` c8_recursion | 100 | <=1 | 2 |
| `cases.tsx` c9_defaultsAndOptional | 105 | <=1 | 7 |
| `cases.tsx` c10_labels | 110 | 7 | 4 |
| `cases.tsx` C11.method | 120 | <=1 | 2 |
| `cases.tsx` get C11.getter | 124 | <=1 | 2 |
| `cases.tsx` C11.field | 127 | <=1 | 2 |
| `cases.tsx` c12_level1 | 136 | <=1 | 2 |
| `cases.tsx` level2 | 138 | 3 | 2 |
| `cases.tsx` level3 | 140 | 5 | 2 |
| `cases.tsx` C13Component | 151 | 2 | 3 |
| `cases.tsx` c14_trivial | 161 | <=1 | 1 |
| `cases.tsx` c15_deep | 166 | 15 | 6 |
| `cases.tsx` handler | 180 | <=1 | 2 |
| `cases.tsx` <callback to [1,2].map> | 184 | <=1 | 2 |
| `cases.tsx` c17_parent | 188 | 3 | 3 |
| `cases.tsx` inner | 191 | 4 | 2 |
| `cases2.tsx` d1_callbackInBody | 10 | <=1 | 1 |
| `cases2.tsx` <callback to xs.forEach> | 11 | 4 | 3 |
| `cases2.tsx` d2_nullish | 17 | 2 | 3 |
| `cases2.tsx` d3_and | 21 | 2 | 3 |
| `cases2.tsx` d4_or | 25 | 2 | 4 |
| `cases2.tsx` d5_mixed | 29 | 3 | 4 |
| `cases2.tsx` d6_recursion | 33 | <=1 | 2 |
| `cases2.tsx` d7_elseNested | 38 | 4 | 3 |
| `cases2.tsx` d8_factory | 46 | <=1 | 1 |
| `cases2.tsx` method | 48 | 4 | 3 |
| `cases2.tsx` d9_logicalAssign | 55 | <=1 | 5 |
| `cases2.tsx` D10Component | 64 | 2 | 3 |
| `cases2.tsx` d11_breaks | 69 | 5 | 4 |
| `cases2.tsx` d12_twoLevels | 76 | <=1 | 1 |
| `cases2.tsx` <callback to xs.forEach> | 77 | <=1 | 1 |
| `cases2.tsx` <callback to row.forEach> | 78 | 6 | 3 |
| `cases2.tsx` d13_mapTernary | 85 | <=1 | 2 |
| `cases2.tsx` <callback to xs.map> | 87 | 5 | 3 |
| `cases2.tsx` d14_negation | 90 | 3 | 4 |
| `cases2.tsx` d15_innerDecl | 94 | <=1 | 1 |
| `cases2.tsx` helper | 95 | 4 | 3 |
| `cases3.ts` e1_nestedElseIf | 7 | 5 | 4 |
| `cases3.ts` e2_nestedElse | 17 | 4 | 3 |
| `cases3.ts` e3_topElseIfElse | 27 | 3 | 3 |
| `cases3.ts` e4_elseContainsIfElse | 37 | 5 | 3 |
| `cases3.ts` e5_elseIfInsteadOfNested | 49 | 3 | 3 |
| `cases3.ts` e6_optionalParams | 59 | 2 | 3 |
| `cases3.ts` get E7.value | 65 | <=1 | 3 |
| `cases3.ts` set E7.value | 70 | <=1 | 3 |
| `cases3.ts` E7.create | 74 | 2 | 3 |
| `cases3.ts` value | 81 | <=1 | 3 |
| `cases3.ts` e8_deepElseIf | 88 | 12 | 6 |
| `cases3.ts` e9_ifInNestedElse | 102 | 7 | 4 |
| `cases4.ts` f1 | 7 | 7 | 4 |
| `cases4.ts` f2 | 23 | 5 | 3 |
| `cases4.ts` f3 | 35 | 6 | 4 |
| `cases4.ts` f4 | 43 | 4 | 3 |
| `cases4.ts` f5 | 51 | 5 | 3 |
| `cases4.ts` f6 | 64 | 4 | 3 |
| `cases4.ts` f7 | 74 | 12 | 6 |
| `cases4.ts` f8 | 86 | 4 | 3 |
| `cases4.ts` f9 | 94 | 6 | 4 |
| `cases4.ts` f10 | 106 | 8 | 5 |
| `cases5.ts` g1 | 7 | 5 | 4 |
| `cases5.ts` g2 | 18 | 5 | 4 |
| `cases5.ts` g3 | 29 | 5 | 4 |
| `cases5.ts` g4 | 36 | 9 | 5 |
| `cases5.ts` g5 | 49 | 5 | 4 |
| `cases5.ts` g6 | 60 | 7 | 5 |
| `cases6.ts` h1_finally | 7 | 3 | 3 |
| `cases6.ts` h2_catchFinally | 17 | 4 | 4 |
| `cases6.ts` h3_ternaryFunction | 29 | 2 | 3 |
| `cases6.ts` <anonymous> | 30 | <=1 | 1 |
| `cases6.ts` h4_ternaryTwoFunctions | 34 | 4 | 4 |
| `cases6.ts` <anonymous> | 35 | <=1 | 1 |
| `cases6.ts` <anonymous> | 35 | <=1 | 1 |
| `cases6.ts` h5_ternaryWrapped | 41 | 2 | 3 |
| `cases6.ts` <anonymous> | 42 | <=1 | 1 |
| `whatif-formatTimespan.ts` formatTimespanEarlyReturn | 10 | 12 | 13 |

### Examples

| Example | Function | Repo | Cognitive | Cyclomatic | Lines | File |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 5a: high cyclomatic, low cognitive (flat switch) | [`toLabel`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/languages.ts#L436-L469) | vscode | ≤ 1 | 30 | 436–469 | `examples/a-high-cyclomatic-low-cognitive.ts` |
| 5a (alternate): high cyclomatic, low cognitive (one long && chain) | [`RenderLineInput.equals`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/viewLayout/viewLineRenderer.ts#L182-L208) | vscode | ≤ 1 | 23 | 182–208 | `examples/a-alt-and-chain-equals.ts` |
| 5b: high cognitive, modest cyclomatic (deep nesting) | [`callback`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/client/app-link-gc.ts#L4-L64) | next.js | 114 | 18 | 4–64 | `examples/b-high-cognitive-low-cyclomatic.ts` |
| 5b (alternate): high cognitive, modest cyclomatic (nested loops), compact | [`computePreferredLocaleList`](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/i18n/utils.ts#L117-L146) | astro | 38 | 11 | 117–146 | `examples/b-alt-nested-loops.ts` |
| 5c: 21-30 cognitive, self-contained, readable, pure | [`formatTimespan`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/router-utils/cache-life-type-utils.ts#L12-L49) | next.js | 23 | 13 | 12–49 | `examples/c-pure-21-30.ts` |
| 5c (alternate): 21-30 cognitive, pure, no dependencies (tokenizer loop) | [`splitRule`](https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/jsx/dom/css.ts#L27-L66) | hono | 22 | 10 | 27–66 | `examples/c-alt-splitrule.ts` |
| 5c (alternate): 21-30 cognitive, pure, nested if/else decision tree | [`toRoutingStrategy`](https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/core/app/common.ts#L12-L45) | astro | 20 | 10 | 12–45 | `examples/c-alt-routing-strategy.ts` |
| 5d: the single highest-scoring function across all repos | [`createMetadataElements`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/lib/metadata/metadata-elements.tsx#L83-L1633) | next.js | 255 | 318 | 83–1633 | `examples/d-highest-scoring.tsx` |

### Exclusions per repo (file counts)

| Repo | Included files | Excluded (by reason) |
| --- | ---: | ---: |
| zod | 125 | dir "benchmarks/": 9; dir "tests/": 198 |
| hono | 187 | test file (*.test.* / *.spec.*): 124; declaration file (*.d.ts): 1; third-party license header: 1 |
| trpc | 176 | dir "__tests__/": 7; test file (*.test.* / *.spec.*): 29; dir "vendor/": 7 |
| vite | 124 | dir "__tests_dts__/": 7; dir "__tests__/": 278; third-party license header: 3; repo-specific exclusion: 8 |
| astro | 635 | repo-specific exclusion: 3; dir "vendor/": 26; third-party license header: 3 |
| excalidraw | 444 | test file (*.test.* / *.spec.*): 30; declaration file (*.d.ts): 5; repo-specific exclusion: 9; dir "tests/": 76; dir "__tests__/": 3; test utility file: 1 |
| next.js | 1,416 | test file (*.test.* / *.spec.*): 154; third-party license header: 21; declaration file (*.d.ts): 12; repo-specific exclusion: 27; dir "__mocks__/": 4; dir "polyfills/": 10; dir "bundles/": 62; dir "compiled/": 706; storybook story: 23; dir "vendored/": 36 |
| vscode | 226 | repo-specific exclusion: 1 |
| ultracite | 68 | declaration file (*.d.ts): 1 |
