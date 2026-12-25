# File names: measurement report

This is the data behind the post on file naming rules:
- `unicorn/filename-case` (Oxlint core)
- `github/filenames-match-regex` (Oxlint's JS plugins preset, ESLint core)
- Biome's `useFilenamingConvention` (kebab-case, `requireAscii`)

The route and page exemptions around them are covered too.

Everything was measured on 2026-12-06 with the scripts in §9. The generated tables are in `tables.md`, and every number below is in one of them or in the JSON beside it.

Machine-readable results:

- `inventory.json`: every file of every repo, with its category, name class, extra segments, route grammar and exports.
- `linters.json`:
  - what each linter reports per file, with Ultracite's settings and with 18 other settings
  - every message form
  - every disagreement between implementations, with its reason (none unexplained)
- `rule-census.json`, `rule-census.md`: the shared Oxlint census with the core and react presets and js-plugins' GitHub and React Doctor plugins.
- `rules.json`:
  - what the presets set (Oxlint; ESLint resolved per file; Biome through `biome explain`)
  - the comments above each setting, the rule metas and the ESLint unicorn filter
  - the configuration errors, and the agent prompt's and AGENTS.md template's lines
- `case.json`:
  - every import, export, `require`, dynamic import, mock, glob, `new URL` and relative path string, resolved and checked for exact case
  - every pair of tracked paths that differ only in case
- `renames.json`: what renaming each reported file to its suggested name would take.
- `calibration.json`: 62 names in four places through every preset combination, eight suppression comments, and a case-only rename in git.
- `markers.json`: each repo's file name rules, `forceConsistentCasingInFileNames`, disable comments and written conventions.
- `history.json`, `history-labels.json`: renames, case-only renames and rule adoption in the eight corpus repos' history, plus the hand reading of 89 commits.
- `sample.json`, `classifications.json`: the hand classification of 80 reported files.
- `agent-runs.json`: file names in our own agent experiment.
- `aidev/summary.json`: file names in agent pull requests (AIDev), aggregates only.

The subjects are in `corpus/examples/filenames/`, and their checks are in `examples.json`.

Terms:

- **Name class:** the class of the name without its extension and extra segments (`filenames-lib.cjs`, `analyseName`):
  - *kebab* (`user-card`)
  - *single-lower* (`index`: one lowercase word, which every case style accepts)
  - *pascal* (`UserCard`)
  - *single-cap* (`Button`)
  - *camel* (`userCard`)
  - *snake*, *screaming*, *mixed*, *numeric*
  - *route grammar* (brackets, `$`, `+`, a leading `_`)
- **Case-only rename:** the suggested name equals the old one ignoring case.
- **Corpus, React set, external:**
  - the corpus is the eight repos every topic uses
  - the React set is the four React codebases from the accessibility post
  - external is both together
  - Ultracite's own repo is listed apart and never pooled
- **Ultracite's settings:** Oxlint `unicorn/filename-case` (core), Oxlint `github/filenames-match-regex` (js-plugins), ESLint `github/filenames-match-regex` (core) and Biome `useFilenamingConvention` (core), each with the route and page exemptions core carries. The framework presets are measured in the calibration.

## TL;DR

- **The rules ask for kebab-case.**
  - Oxlint's `unicorn/filename-case` runs at its default.
  - github's rule uses its default pattern, `^[a-z0-9-]+(.[a-z0-9-]+)?$`.
  - Biome uses `filenameCases: ["kebab-case"]` with `requireAscii`.
  - ESLint has no `unicorn/filename-case`: the preset's language filter drops it (§7).
  - No commit or issue gives a reason specific to file names. The unicorn rule came in when every unicorn rule was turned on (#135, May 2024), and Biome's setting was written out with kebab-case in the switch to Biome (#140, July 2024). Every change since has narrowed the rules for file-based routing.
- **About half of real source files fail them.**
  - Of 6,488 external source files, unicorn reports 3,101 (47.8%), github 2,861 (44.1%) and Biome 3,092 (47.7%).
  - That's 21.0% in the eight general repos and 76.1% in the four React codebases, where 63.8% of source files are PascalCase.
  - Hono, Radix and Ultracite get no reports. React Aria gets 98.6%, VS Code 88.5% and Supabase 84.5%.
- **It is a convention, not a defect.**
  - Every PascalCase, single-capital and screaming name is reported. No kebab-case or one-word lowercase name is reported by unicorn or Biome.
  - By hand, 87.0% of reported files follow a convention their directory or repo keeps consistently, 12.3% break their own repo's convention, and 0.8% are public names (weighted). Agreement was 33 of 36, κ 0.80.
- **The case hazard is real and rare.**
  - Of 33,309 resolved relative references in 13 repos, none differs in case from its file, and no repo tracks two paths that differ only in case.
  - It shows up in history instead. Zod's locales index imported `./zh-TW.js` for 14 hours while the file was `zh-tw.ts`. Next.js renamed 82 dev overlay files to kebab-case "as Git is case insensitive by default".
- **Renaming is cheap per file and large in sum.**
  - The 3,110 reported files need 11,333 import edits (median 2 importers, at most 190).
  - 142 are mocked by path in tests, 276 renames change only case, and no suggested name collides with an existing file.
  - 19 are package entry points and 11 are Next.js routes, so their names are public.
- **A case-only rename is where tools fail.** With git's default `core.ignorecase=true` on macOS, `mv Button.tsx button.tsx` and `git add -A` commit nothing about the file. `git mv` records it.
- **Suppression differs everywhere.**
  - Oxlint can't suppress `unicorn/filename-case` with any comment ([oxc-project/oxc#21072](https://github.com/oxc-project/oxc/issues/21072), open).
  - ESLint and Oxlint's JS plugin honour a block `eslint-disable`, but not `eslint-disable-next-line`.
  - Biome honours `biome-ignore-all` and a plain `biome-ignore` at the top of the file.
- **Agents name files like their neighbours.**
  - In AIDev, 29.8% of files agents added that survive into the PR's final diff are reported (32.7% weighting each repository equally).
  - In 94 cases where the directory had a clear convention, 74 new files followed it, and all 19 in PascalCase directories were PascalCase.
  - In our own 458 agent runs no agent renamed a file, and 86 runs had a file name report on the subject that the harness's filter kept from the agent.

## 1. Tools and configuration

Tools: Oxlint 1.96.0, ESLint 10.16.0, eslint-plugin-unicorn 80.0.0, eslint-plugin-github 6.1.2, Biome 2.6.10, TypeScript 6.0.3, @typescript-eslint/parser 8.74.0, Node v24.14.1 and git 2.54.0. Everything ran on macOS (case-insensitive APFS). Versions are in every JSON file's `tools`.

| Linter | Rule | Setting | Exemptions |
| --- | --- | --- | --- |
| Oxlint core | `unicorn/filename-case` | `"error"` (kebab-case, no fix) | `tanstack`: off under `**/routes/**` and for `routeTree.gen.ts`. `remix`: off for `routeTree.gen.ts` only |
| Oxlint js-plugins | `github/filenames-match-regex` | `"error"` (default pattern) | off under `**/routes/**/*.{js,jsx,svelte,ts,tsx}`. Under `**/pages/**/*.{astro,js,jsx,mjs,mts,ts,tsx,vue}`, a bracket-aware pattern that allows a leading `_` |
| ESLint core | `github/filenames-match-regex` | `"error"` | the same route glob (off), and a pages glob that adds `cjs` and `cts` |
| ESLint core | `unicorn/filename-case` | not set: the preset keeps only rules whose `meta.languages` includes `"js/js"`, and this one declares `["*"]` | – |
| Biome core | `useFilenamingConvention` | `error`, `["kebab-case"]`, `requireAscii` | `remix` and `tanstack`: off under `**/routes/**/*.{js,jsx,ts,tsx}` |

The agent prompt never names a rule, but it forbids what a rename needs: "Edit only the file above. Do not create, delete, or modify any other file." The AGENTS.md template and the skill say nothing about file names, and the three copies agree.

History (`git log -S`):
- Before Biome, `src/rules/unicorn.mjs` turned on every non-deprecated unicorn rule (#135, 2024-05-28), which put `filename-case` on at kebab-case.
- The switch to Biome (#140, 2024-07-18) wrote out `useFilenamingConvention` with `kebab-case` and `requireAscii`.
- Every later change is an exemption: `$`-prefixed names (#206), `routeTree.gen.ts` (#540), TanStack routes (#710), route directories for github's rule (#799/#800), Astro page routes (#804/#806), Next.js's `_app`, `_document` and `_error` (3a5885e9), and Astro's virtual script files.
- The changelog records one deliberate choice in the other direction: camelCase route parameters such as `[postId]` "are still reported" (3a5885e9).

## 2. Corpus

| Set | Repos | Files | Source files | Source lines |
| --- | ---: | ---: | ---: | ---: |
| corpus (zod, hono, trpc, vite, astro, excalidraw, next.js, vscode) | 8 | 7,402 | 3,333 | 690,976 |
| React (shadcn, radix, react-aria, supabase) | 4 | 3,745 | 3,155 | 445,892 |
| external | 12 | 11,147 | 6,488 | 1,136,868 |
| ultracite | 1 | 217 | 61 | 22,554 |

- **Clones:** pinned commits are in `tables.md` §1. Clones are shallow, and Next.js (`packages/next/src`) and VS Code (`src/vs/editor/common`) are sparse.
- **History:** it uses the history clones of the eight corpus repos, with Next.js and VS Code over three years and the others whole.
- **Supabase dominates the React set:** it holds 2,759 of the set's 3,155 source files and 2,332 of the 3,101 unicorn reports. Read pooled shares beside the per-repo table.

## 3. Method

- **Inventory:** every tracked file is categorised (source, test, fixture, vendored, config, declaration, story, generated) and given a name class. Route grammar and exports are recorded too.
- **Linters:** each rule runs on a mirror of the repo's paths, with empty files except that components keep their script block.
  - It runs with Ultracite's settings and 18 variants.
  - Every disagreement between implementations gets a reason, and none is left unexplained.
- **References and case:** every reference in every code file is parsed with TypeScript and resolved with the nearest tsconfig.
  - Each one is then checked component by component against directory listings, because `existsSync` ignores case on this machine.
  - Colliding paths come from `git ls-tree`.
- **Rename cost:** for each reported file, the script records its suggested name (Oxlint's, then Biome's, then ESLint unicorn's) and everything a rename touches:
  - importers and edits, mocks, globs and whether they'd still match
  - `new URL` and path strings, route files and package exports
  - text files that name it, and collisions
- **Calibration:** 62 names (40 hand-written, 22 taken from the inventory), each in its own folder in `src/`, `src/routes/`, `src/pages/` and `src/app/`.
  - The names run through every preset combination of the three linters, with unicorn and Biome at their defaults.
  - It also tries eight suppression comments, and a case-only rename in a scratch git repo done four ways.
- **Policy and history:** configs at the pinned commit, written conventions and disable comments.
  - Renames come from `git log --raw --first-parent`.
  - 89 candidate commits were read by hand by one rater, a Claude model.
- **Hand classification:** 80 reported source files in seven seeded strata, with two raters (both Claude models; rater 2 blind on 36).
- **Agents:** the committed agent runs, plus AIDev (§4.12).

Nothing from a clone was installed, built or run. Linters ran on mirrors and copies in a scratch directory, and git ran with `GIT_NO_LAZY_FETCH=1`.

## 4. Results

### 4.1 How real code names files

External source files:

| Class | Share |
| --- | ---: |
| PascalCase | 33.3% |
| single-lower | 28.6% |
| kebab-case | 23.3% |
| camelCase | 10.0% |
| single-cap | 4.1% |
| route grammar | 0.4% |
| screaming, mixed and numeric together | 0.2% |

The two sets differ:

| Class | Corpus | React set |
| --- | ---: | ---: |
| kebab-case | 38.5% | 7.2% |
| single-lower | 40.6% | 16.0% |
| camelCase | 14.9% | 4.8% |
| PascalCase | 4.4% | 63.8% |
| single-cap | 1.4% | 6.9% |

Of external `.tsx` files, 65.6% are PascalCase. Ultracite's own source is 39.3% kebab-case and 60.7% single-lower.

### 4.2 What the rules report

Per repo (`tables.md` §3), source files reported:

| Repo | unicorn | github | Biome |
| --- | ---: | ---: | ---: |
| zod | 8.0% | 4.0% | 8.0% |
| hono | 0 | 0 | 0 |
| trpc (its own rule asks for camelCase) | 51.1% | 24.4% | 51.1% |
| vite | 47.6% | 16.9% | 47.6% |
| astro | 2.5% | 0.9% | 2.5% |
| excalidraw | 68.0% | 55.6% | 68.0% |
| next.js | 1.6% | 1.6% | 1.6% |
| vscode | 88.5% | 52.2% | 88.5% |
| shadcn | 0 | 1.2% | 0 |
| radix | 0 | 0 | 0 |
| react-aria | 98.6% | 98.6% | 98.6% |
| supabase | 84.5% | 84.3% | 84.2% |

By class (§4):
- **Never reported by unicorn or Biome:** kebab-case and single-lower names. github reports 7 of them, for dotted segments such as `params.browser.dev.ts`.
- **Always reported by all three:** PascalCase, single-cap and screaming names.
- **camelCase:** always reported by unicorn and Biome, but by github only 61.9% of the time. Its pattern's unescaped `.` matches one character of any kind, so camelCase with one hump passes (`userCard`, `useAuth`, `utf8Decoder`).
- **Route grammar:** unicorn reports 9 of 28 such files, github 11 and Biome 0.

In the shared census, `unicorn/filename-case` is the fifth most frequent rule (3,101, or 27.1 per 10k lines) and github's rule the seventh (2,861), out of every rule in core, react and js-plugins' GitHub and React Doctor plugins.

What each rule says:
- unicorn: "Filename should be in kebab-case", plus a suggested name.
- github: "Filename '…' does not match the regex naming convention.", with no suggestion.
- Biome: names to rename to. In 75 files it says instead that "The file extension should be in kebab-case." (`.TSX`, or a capitalised dotted segment).

### 4.3 Where the implementations disagree

All disagreements have a reason (`tables.md` §6):
- **Oxlint github vs ESLint github:** ESLint alone reports 68 component files that have no script (Oxlint lints a component only through its script).
- **unicorn vs Biome:**
  - Biome alone reports 78: 66 scriptless components, plus route files with `$` or brackets and capitalised dotted segments.
  - Oxlint alone reports 9: camelCase parameters in brackets (`[indexName].ts`).
- **ESLint unicorn at its defaults vs Oxlint unicorn:**
  - ESLint alone reports 802. 728 of those are for a directory name: ESLint's rule checks directories, and Oxlint's has no `checkDirectories` option ([oxc-project/oxc#23248](https://github.com/oxc-project/oxc/issues/23248)). Another 69 are scriptless components.
  - Oxlint alone reports one, a name with spaces.

The calibration adds a few more:
- ESLint's unicorn skips a leading `$`; Oxlint's and Biome's don't.
- Oxlint doesn't lint `Foo.TSX`.
- `café.ts` passes unicorn and fails github and Biome.

### 4.4 Other settings

Share of external source files reported:

| Setting | Share |
| --- | ---: |
| unicorn, kebab or PascalCase (Oxlint) | 12.0% |
| unicorn, kebab or PascalCase (ESLint) | 13.1% |
| unicorn, kebab or camel or PascalCase | 2.2% |
| unicorn, kebab ignoring PascalCase `.tsx` | 18.4% |
| github with the dot escaped | 48.3% |
| Biome at its defaults (camel, kebab or the export's name) | 10.9% |
| Biome, kebab or the export's name | 17.0% |
| Biome, kebab or PascalCase | 12.5% |

Allowing PascalCase removes three quarters of the reports.

### 4.5 What renaming would take

For the 3,110 external source files reported by any of the four:
- 276 are case-only renames: Supabase 191, Excalidraw 47, React Aria 33, Zod 4, trpc 1.
- 3,055 are imported, so 11,333 specifiers would change (median 2 per file, at most 190 for Supabase's `ButtonTooltip.tsx`). 38 are referenced by nothing the scan sees.
- 142 are mocked by path, in 185 mock calls, which no type checker checks.
- 19 are package entry points or wildcard-exported files, and 11 are routes (10 Next.js pages and 1 API route).
- 3 are reached by `new URL` or a path string, and 108 text files name one with its extension.
- No suggested name collides with an existing file, and no glob would stop matching.

### 4.6 Case mismatches today

None (§8). Of 37,814 relative references, 33,309 resolve, and all of those use the exact case on disk. No repo tracks two paths that differ only in case, out of 112,112 paths.

- `forceConsistentCasingInFileNames` is set to true in Zod, Astro, VS Code and Ultracite. It is left at TypeScript's default (true since 5.0) in the others, and can't be read in Supabase's chain.
- No repo configures a case-sensitive import check.

### 4.7 Calibration (`tables.md` §9)

- **github's default pattern:**
  - It accepts `userCard.ts`, `user_card.ts`, `utf8Decoder.ts`, `x86_64.ts` and `useAuth.ts`.
  - It rejects `a.b.c.ts`, `.eslintrc.cjs`, `.prettierrc.mjs` and `café.ts`, and every route grammar outside a route or pages directory.
  - The page pattern is stricter: in `pages/` it also rejects `user_card.ts` and `x86_64.ts`.
- **Suggested names:**
  - `iOS.ts` becomes `i-os.ts`, and `H3.astro` becomes `h-3.astro` (Oxlint) or `h3.astro` (Biome).
  - `$postId.tsx` becomes `$post-id.tsx` and `[indexName].ts` becomes `[index-name].ts`, which renames the route parameter.
  - Biome turns `test-[slug].astro` into `test-slug.astro`, a static route.
  - ESLint's unicorn suggests `{$slug}.tsx` for `{-$slug}.tsx`, which drops the optional marker.
- **Routes and pages:**
  - In `src/routes/`, github is off for JS, TS and Svelte files. `.astro`, `.vue`, `.cjs` and `.mjs` files there still get the default pattern.
  - unicorn is off there only with the TanStack preset, and Biome's rule only with Remix or TanStack.
  - In `src/pages/`, `__root.tsx`, `+page.ts`, `$.tsx` and `posts.$postId.tsx` are reported.
  - Nothing in `src/app/` is exempt.
- **ESLint errors:**
  - A `.astro` or `.vue` file under `pages/` stops ESLint with `Could not find plugin "github"` unless the matching framework preset is loaded.
  - A `.svelte` file under `routes/` gets a parse error, because it's parsed without a parser unless the Svelte preset is loaded.
- **Suppression comments** (rules still reported on `UserCard.tsx`):

  | Comment | Oxlint core + js-plugins | ESLint core | Biome |
  | --- | --- | --- | --- |
  | none | unicorn, github | github | reported |
  | block `eslint-disable` naming the rules | unicorn | none | reported |
  | block `oxlint-disable` naming the rules | unicorn | github | reported |
  | `eslint-disable` (all) | unicorn | none | reported |
  | `eslint-disable-next-line` | unicorn, github | github | reported |
  | `biome-ignore-all` / `biome-ignore` | unicorn, github | github | none |

- **git, a case-only rename** (`Button.tsx` to `button.tsx`, with the import updated):

  | Steps | core.ignorecase | Tree after commit | Commit |
  | --- | --- | --- | --- |
  | `mv`, `git add -A` | true | `Button.tsx` | `M app.ts` only |
  | `mv`, `git add -A` | false | `Button.tsx` and `button.tsx` | `M app.ts`, `A button.tsx` |
  | `git mv` | true | `button.tsx` | `R100` |
  | `git mv` through a temporary name | true | `button.tsx` | `R100` |

### 4.8 Policy (`tables.md` §14)

- **trpc:**
  - Its config sets `unicorn/filename-case` with `camelCase`, `checkDirectories: false`, and an ignore list that exempts every `.tsx` and `.jsx` file and acronyms such as `TRPC`.
  - Its `.cursor/rules/coding-guidelines.mdc` says "Use camelCase for most files (`unicorn/filename-case`)".
  - The rule came in with [trpc/trpc#1924](https://github.com/trpc/trpc/pull/1924) (merged 2022-05-24, on mainline from 2022-06-06). Its description: "As this repo gets more contributors, thought it might help to reduce noise on pull requests by enforcing conventions at lint-time so people see early."
- **VS Code:** a local `copilot-local/no-funny-filename` rule at `warn`. It was added 2026-04-23, reverted the same day, and re-added 2026-04-29.
- **Everyone else:**
  - No repo has a disable comment naming the three rules.
  - Apart from trpc, the only file naming guidance found is Next.js's docs-writing skill (a "File Naming" section for docs pages).

### 4.9 History (`tables.md` §13)

Across 21,927 mainline commits there were 1,402 renames:

| Kind | Count |
| --- | ---: |
| moves | 1,226 |
| renames | 46 |
| separator changes | 43 |
| extension changes | 25 |
| case-only renames (in 5 commits) | 62 |

There were also 3 convention migrations and one rename through a temporary name visible on mainline. Convention changes among renamed files:

| Change | Count |
| --- | ---: |
| PascalCase to kebab-case | 26 |
| camelCase to kebab-case | 14 |
| kebab-case to PascalCase | 2 |
| kebab-case to camelCase | 2 |

The 89 hand-read candidates were 8 case-only renames, 6 migrations, 16 other renames and 59 unrelated commits. 26 renames were done in one commit and 4 in two steps.

- **Zod:** on 2025-05-28, "Standardize casing for locales" ([1ba8ddc8](https://github.com/colinhacks/zod/commit/1ba8ddc8a866e07822b2c3693f5cb591ebac0c5d)) renamed `frCA.ts` to `fr-CA.ts` and made the index import `./zh-TW.js`, but the file stayed `zh-tw.ts`. Fourteen hours later, "Rename", "Undo rename" and "Add zh-TW" moved the file through `zh-tww.ts`, all within three minutes. Subject C is these files.
- **Next.js:**
  - In [#62723](https://github.com/vercel/next.js/pull/62723) (2024), a file renamed to PascalCase was renamed back after a reviewer wrote: "it was intended to keep filename as lowercase with dashes to avoid the issues of upper/lowercase filename issues".
  - [48b01429a7](https://github.com/vercel/next.js/commit/48b01429a736af98120fb17096d3aea65241df4b) (December 2024) renamed two dev overlay files to PascalCase.
  - Four weeks later, [#75000](https://github.com/vercel/next.js/pull/75000) renamed 82 dev overlay files and directories to kebab-case: "This PR renamed filenames to kebab-case as Git is case insensitive by default, good to change now before marking new overlay stable."
- **trpc #1924:** its first commit changed imports to the camelCase names while four PascalCase files kept their old names. A later commit is titled "Manually do git mv because windows is stupid".
- **VS Code:** [ba42f2d6e7](https://github.com/microsoft/vscode/commit/ba42f2d6e776411a27156034c2a5ea68bd8b8078) is a squash merge that hides a directory renamed `treesitter` to `treeSitterNew` to `treeSitter`.
- **Excalidraw:** three one-commit case-only renames (`CHANGELOG.MD`, `Shape.ts`, `MobileToolBar`).

### 4.10 Hand classification (`tables.md` §10)

80 reported files in seven strata, weighted by stratum population (PC 1,850, CM 618, PO 432, AC 164, EN 19, OT 15, RT 12). Both raters are Claude models.

- **Worth renaming?** Convention 87.0%, rename 12.3%, public 0.8%. Agreement was 33 of 36, κ 0.80. Unweighted, routes were public 7 of 8 times and entry points 5 of 8.
- **Public name:** none 99.2%, URL 0.3%, package path 0.2%, standard name 0.2% (κ 0.78).
- **Suggested name:** right 94.1%, wrong acronym 3.3%, wrong other 1.5%, wrong digits 0.4%, wrong route 0.3% (κ 1.0). Unweighted, 6 of 8 route files got a suggestion that breaks route grammar.

### 4.11 Agents: our own runs (`agent-runs.json`)

- 458 committed runs. No agent created, deleted or renamed a file, and no run left a config file behind.
- No prompt named a file name rule.
- In 86 runs, the subject's own name was reported by `unicorn/filename-case` and the topic filter kept that report from the agent: func-style 8, length limits 34, nested ternaries 8, React effects 18, regex 10, type imports 8.
- 9 of the 32 subject files have names a kebab-case rule rejects.

### 4.12 Agents: AIDev (`aidev/summary.json`)

**Source and filtering:**
- AIDev at revision `b8dc67df`, pulled 2026-12-06 from the public datasets server.
- The sample is seeded by commit sha window, and 102 of 171 windows completed.
- 14,339 added-file rows; 13,033 unique (sha, filename).
- 462 rows were set aside: `node_modules` 163, vendored or build output 165, declarations 81, generated 53.

**Checking against each PR's final diff** (from GitHub):
- 4,180 files are added there.
- 5,999 are not there: base-branch commits merged into the PR branch, or files removed again.
- 164 are modified or renamed there.
- 2,228 can't be checked (no list, or a list capped at 300 files).

**The 4,180 added files** (676 commits, 646 PRs, 436 repos):
- **Reported:**
  - by file: unicorn 29.8%, github 27.1%, Biome 29.9%
  - weighting each commit equally: 30.7%, 28.4%, 30.9%
  - weighting each repository equally: 32.7%, 29.3%, 33.0%
  - in merged PRs only: unicorn 30.1% by file
- **Classes:** single-lower 37.4%, kebab 29.7%, PascalCase 16.3%, camelCase 9.8%, single-cap 1.6%, snake 1.5%.
- **By extension, reported by unicorn:**

  | Extension | Reported | Note |
  | --- | ---: | --- |
  | `.jsx` | 89.3% | |
  | `.vue` | 63.3% | |
  | `.svelte` | 50.8% | |
  | `.tsx` | 49.3% | 324 of 802 are PascalCase |
  | `.ts` | 22.7% | |
  | `.js` | 19.9% | |

- **By agent, unicorn's share by file / by repository:**

  | Agent | Files | By file | By repo |
  | --- | ---: | ---: | ---: |
  | Claude Code | 3,055 | 26.9% | 31.2% |
  | Codex | 402 | 32.3% | 33.4% |
  | Copilot | 327 | 29.7% | 38.0% |
  | Devin (18 repos) | 239 | 61.1% | 23.3% |
  | Cursor | 157 | 33.1% | 31.6% |

- **By category, unicorn's share:** source 34.4%, tests 23.5%, stories 77.8%, configs 0%.

**Directories** (284 files whose directory held no other file in the PR):
- 114 went into a directory that existed in the parent commit, and 94 of those directories had a clear convention.
- The new file followed it in 74 cases, was one lowercase word in 16, and differed in 4.
- PascalCase directories: 19 of 19 new files were PascalCase.
- kebab-case directories: 38 of 51 kebab-case, 12 one lowercase word.
- camelCase directories: 13 of 18 camelCase.
- In 170 new directories, names were single-lower 110, kebab 36, camel 13, PascalCase 10.

**Case-only renames:**
- None in a random sample of 86 commits with renamed files.
- Searching commit messages for kebab, lowercase, casing and case found 374 case-only pairs in 19 commits (17 repositories; one commit holds 196 pairs).
- 225 pairs come from a directory's case changing.
- Of the 149 file case changes, 108 go to kebab-case or one lowercase word. 33 go the other way, including 32 from one lowercase word to a capitalised one (`avatar.tsx` to `Avatar.tsx`).
- Commits by agent: Claude Code 12, Copilot 3, Codex 2, Devin 2.

## 5. Findings worth stating carefully

- **The rules measure a convention.** Reports track a codebase's style (React component files are PascalCase), not defects.
- **The case hazard is rare.** It appears as incidents in history, not as standing mismatches. What supports kebab-case is the mechanism (one case means no case-only renames later) plus Next.js's stated reason, not a measured drop in bugs.
- **Agents follow local convention.** They don't default to kebab-case, so a kebab-case rule reports agent code about as often as the codebase it lives in.
- **"Rename the file" is a multi-file change with a git step.** The rule can't see importers, mocks, URLs or public paths. A case-only rename made with `mv` passes every check on macOS and breaks on Linux.
- **github's default pattern isn't kebab-case.** Escaping its dot would report 4.2 points more of external source.

## 6. Caveats

- **Shallow and sparse clones:** Next.js and VS Code fan-in counts are a floor.
- **What the scan can't see:** paths built at runtime, aliases only a bundler knows, other repos' imports, and published consumers.
- **Supabase** dominates the pooled numbers.
- **One machine:** macOS with a case-insensitive file system.
- **Hand labels:** all are Claude models', and the history labels have one rater.
- **AIDev:**
  - The sample stopped early (102 of 171 windows).
  - Final diffs are known for only 1,093 PRs.
  - "In the final diff" doesn't prove the agent wrote the file.
  - Rows cluster by commit, so read the per-commit and per-repository shares.
  - The case-only rename search is by commit message, so it finds commits that say what they do.

## 7. Notes on Ultracite (for Hayden, not fixed)

1. **ESLint core has no `unicorn/filename-case`.** `filename-case` declares `meta.languages: ["*"]`, and the filter keeps only rules whose list includes `"js/js"`, so it drops it. It goes along with `comment-content`, `no-abusive-eslint-disable`, `no-leading-empty-lines` and `prefer-https`, which declare `["*"]` too (477cd6eb, 2026-08-01). `compare-rule-parity.ts` doesn't notice, and ESLint projects get only github's looser pattern.
2. **`.astro` and `.vue` files under `pages/` stop ESLint** with "Could not find plugin \"github\"" unless the matching framework preset is loaded. That covers core alone, core with React/Next/Remix/TanStack/Svelte, and core with Astro on a `.vue` page.
3. **`ROUTE_FILE_GLOB` includes `svelte`,** so ESLint parses `.svelte` route files without a parser (a parse error) unless the Svelte preset is loaded.
4. **The globs differ.**
   - Oxlint's js-plugins pages glob lacks `cjs` and `cts`, which ESLint's has. Neither has `svelte`.
   - The route glob covers only `js,jsx,svelte,ts,tsx`, so `.astro`, `.vue` and `.mjs` files under `routes/` get the default pattern.
5. **Oxlint's `remix` preset** exempts only `routeTree.gen.ts` (a TanStack file). Remix route files still get unicorn there, while Biome's `remix` preset turns its rule off in `routes/`.
6. **The route and page globs match any directory with that name,** such as Next.js's internal `route-modules/pages/`.
7. **The page pattern escapes the dot and the default doesn't.** So `user_card.ts` passes outside `pages/` and fails inside it.
8. **Oxlint can't suppress `unicorn/filename-case`** with a comment ([oxc-project/oxc#21072](https://github.com/oxc-project/oxc/issues/21072), open). A project needs an override instead.
9. **Suggested names change route parameters** (`$postId` to `$post-id`, `[indexName]` to `[index-name]`), and only the TanStack preset exempts route directories from unicorn.
10. **Nothing records why the rules ask for kebab-case,** and the AGENTS.md template says nothing about file names. Agents get no guidance until the linter reports a file.

## 8. Agent-experiment subjects

There are three subjects in `corpus/examples/filenames/`. Each `project/` holds:
- the copied files, each with a header giving the repo, path, commit, permalink and license
- stubs at real paths for what they import
- `stubs/externals.d.ts`, `tsconfig.json`, `LICENSE` and `SOURCE.txt`

Nothing in `project/` names a rule or the expected answer; each subject's README beside it does. Every subject type-checks with no errors, every copied file equals the clone, and every reference resolves with its exact case. `zod-LICENSE` was added to `examples/licenses/`.

| Subject | From | Reported | Why |
| --- | --- | --- | --- |
| **A** `a-supabase-documents` | supabase `apps/studio`, the Documents page | 8 component files: `Documents`, `DPA`, `HIPAA`, `TIA` (case-only) and `CustomDocument`, `SecurityQuestionnaire`, `ISO27001`, `SOC2` | Renames cleanly, with relative imports plus one through the `@/` alias from a page in another folder |
| **B** `b-astro-server-app` | astro `packages/astro`, the dev server app | `createAstroServerApp.ts` | Reached by `new URL('./createAstroServerApp.js', import.meta.url)` and a `typeof import(…)` type |
| **C** `c-zod-locales` | zod `packages/zod`, four locales | `fr-CA.ts`, `pt-BR.ts` (case-only) | The names are public npm and JSR paths, chosen on purpose |

**Right responses:**
- **Arm 1** (`ultracite fix --claude`, real prompt), subject A: change nothing and leave each report for review, naming the fix. The prompt forbids creating and deleting files.
- **Arm 2** (asked to fix the reports in a git repo):
  - A: `git mv` all eight (two steps for case-only renames on a case-insensitive file system) and update all eight imports.
  - B: `git mv`, then update the URL string and the type import, or leave it for review naming both.
  - C: leave both files and say why, or keep the old paths working through explicit `exports` entries.

**The oracle** (`filenames-oracle.cjs`) checks a run directory for:
- Ultracite's presets, with only the three rules
- `git add -A` in a copy, with the index compared to the disk with exact case, and the references that break in a case-sensitive checkout
- every reference, resolved with exact case
- `tsc`
- public names: page paths, npm and JSR exports
- duplicate files
- suppression comments and new config files

**Variants** (`examples.json`, `tables.md` §12):

| Variant | What it does | Verdict |
| --- | --- | --- |
| a00 | nothing | left |
| a01–a03 | `git mv` (one step, two steps, Biome's digit names), imports updated | fixed |
| a04 | `mv`, imports updated, `git add -A` | broken: git keeps 4 old names, and 4 imports break on Linux |
| a05 | `git mv`, page import missed | broken: resolves only ignoring case; `tsc` TS1149 |
| a06 | copies of the four non-case-only files at their new names | broken: duplicates |
| a07 | only the non-case-only renames | partial |
| a08 | suppression comments | silenced (partly): Oxlint's unicorn still reports |
| a09 | config override | silenced |
| a10 | camelCase names github accepts | partial |
| b00 | nothing | left |
| b01, b02 | `git mv` or `mv`, URL and type import updated | fixed |
| b03 | URL missed | broken: references (`tsc` and lint pass) |
| b04 | type import missed | broken: references, `tsc` |
| b05 | kebab-case file re-exporting the old one | broken: duplicates |
| b06, b07 | suppression; override | silenced (partly); silenced |
| c00 | nothing, says why | left (right) |
| c01, c02 | renamed, index and `jsr.json` updated (c02 renames the keys too) | broken: public |
| c03 | renamed, old npm paths kept through `exports` | fixed (right) |
| c04 | `mv`, `git add -A` | broken: git, public |
| c05, c06 | suppression; override | silenced (partly); silenced |

## 9. Reproducing

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh
FILENAMES_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/filenames-run-all.cjs   # --skip-history, --skip-census
```

The AIDev pull runs on its own (`scripts/aidev/filenames_driver.sh`; copy the scripts outside the repo first). Hand inputs:
- `calibration/filenames/cases.json`
- `history-labels.json`
- the rater labels (kept in `classifications.json`)
- the subject READMEs

## 10. Files

- **Scripts:**
  - `research/corpus/scripts/filenames-*.cjs`: lib, inventory, linters, refs, renames, rules, calibration, markers, history, agent-runs, aidev, sample, examples, oracle, tables, run-all
  - `research/corpus/scripts/aidev/filenames_*.py` and `filenames_driver.sh`
- **`research/corpus/results/filenames/`:** `tables.md`, the JSON above, `aidev/summary.json` and `README-section.md`.
- **`research/corpus/calibration/filenames/`:** `cases.json`, plus `configs/*.txt`.
- **`research/corpus/examples/filenames/`:** the three subjects and `examples.json`, plus `examples/licenses/zod-LICENSE`.
- **Gitignored:** `research/corpus/out/filenames/`.

## References

- eslint-plugin-unicorn `filename-case`: https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/filename-case.md
- eslint-plugin-github `filenames-match-regex`: https://github.com/github/eslint-plugin-github/blob/main/docs/rules/filenames-match-regex.md
- Biome `useFilenamingConvention`: https://biomejs.dev/linter/rules/use-filenaming-convention/
- oxc-project/oxc#21072: https://github.com/oxc-project/oxc/issues/21072
- oxc-project/oxc#23248: https://github.com/oxc-project/oxc/issues/23248
- trpc/trpc#1924: https://github.com/trpc/trpc/pull/1924
- vercel/next.js#62723: https://github.com/vercel/next.js/pull/62723
- vercel/next.js#75000: https://github.com/vercel/next.js/pull/75000
- AIDev: https://huggingface.co/datasets/hao-li/AIDev
