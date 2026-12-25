# Type definitions: measurement report

This is the data behind the post on how TypeScript object types are declared, and the rules that pick a form:

- `typescript/consistent-type-definitions` (Oxlint core and typescript-eslint in ESLint core, both at their default, `interface`) with Biome's `useConsistentTypeDefinitions` (`style: "interface"`)
- `typescript/method-signature-style` (Oxlint core and typescript-eslint, default `property`) with Biome's `useConsistentMethodSignatures`

Below, "ctd" is the first pair and "mss" the second. Everything was measured on 2026-12-13 with the scripts in §9. The generated tables are in `tables.md`, and every number below is in one of them or in the JSON beside it.

Machine-readable results:

- `inventory.json`: every type alias by class and every interface with its heritage, merging and ambient context, and every method signature and function-typed property with its shape, per repo and file group, with consistency by file and directory.
- `linters.json`: what each rule reports in Oxlint, ESLint and Biome, file by file, raw and with the repos' disable comments; every message; every disagreement with its reason; why a fix leaves a report alone.
- `rule-census.json`, `rule-census.md`: the shared Oxlint census with the core and react presets and js-plugins' GitHub and React Doctor plugins.
- `fixes.json`: what each fix path converts, the new type errors with a first, automatic cause (the first 100 per path and repo; the totals are complete), the emitted JavaScript, and each repo's strict flags.
- `sample.json`, `classifications.json`: the hand reading of every distinct new error from the method fix (64) and from Oxlint's alias fix (26), with a blind second rater on 40.
- `perf.json`: type-check time, types, instantiations, cache sizes and memory, before and after, for Zod, Hono and the generated projects, with the machine and load average of each part.
- `calibration.json`, `calibration.md`: 40 hand-written cases through each rule and each fix path, type-checked before and after.
- `markers.json`: each repo's settings for these rules and the neighbouring ones, strict flags, disable comments and written conventions.
- `history.json`, `history-labels.json`: conversions, new declarations by kind, rule adoption and keyword commits in the eight corpus repos' history, and the hand reading of 48 commits.
- `agent-runs.json`: declarations in our own agent experiment, and whether either rule reached an agent.
- `aidev/summary.json`: declarations in agent pull requests (AIDev), aggregates only.

The subjects are in `corpus/examples/type-vs-interface/`, and their checks are in `examples.json` there.

Terms:

- **Object alias:** `type X = { … }`, the declaration ctd reports. Other aliases (unions, function types, mapped types, intersections, references) are counted but never reported.
- **Method signature, function property:** `m(x: T): R` against `m: (x: T) => R`, in an interface or a type literal. mss reports the first.
- **Corpus, React set, external:** the corpus is the eight repos every topic uses, the React set the four React codebases from the accessibility post (Supabase among them), external both. Ultracite's own CLI is listed apart and never pooled.
- **Source:** the file group `filenames-lib.cjs` calls source. Tests, declaration files, generated files, configs and other files are kept apart; the shared census counts source only.
- **New error:** a type error a fixed copy has that the original doesn't, matched by code, file and message, not by line.

## TL;DR

- **Real code mostly uses interfaces, but rarely only interfaces.**
  - Of 6,169 object types in external source, 4,625 (75.0%) are interfaces: 71.1% in the corpus and 80.7% in the React set.
  - Repos range from Excalidraw (36.3%) and Next.js (48.3%) to VS Code (98.1%) and React Aria (100%). shadcn has five object aliases and no interfaces.
  - Of the source files with an object type, 26.0% hold both kinds (220 of 847), and so do 47.9% of the directories (274 of 572).
- **Methods are the minority form.** Of 4,366 function-typed members in external source, 1,572 (36.0%) are method signatures. VS Code writes 99.1% of its members as methods, and Supabase none.
- **The rules report about 1,550 times each in source, and no repo enables either.**
  - ctd reports 1,544 aliases in 11 of 12 repos, and mss 1,572 methods in 10 of 12. In the census with Ultracite's presets they are the 18th and 17th rules by hits (13.5 and 13.7 per 10,000 lines).
  - Oxlint and ESLint agree on every report. Biome doesn't report 13 empty aliases (`type X = {}`), and in the calibration it skips a parenthesized alias too.
  - tRPC, Vite, Astro and Next.js extend typescript-eslint's stylistic config, which turns ctd on, and turn it off by name. Hono turned it off in 2025 and later moved to Oxlint without it. Three of those switches came with the typescript-eslint v6 upgrade in 2023.
- **Oxlint's alias fix runs under plain `--fix`, and breaks the type check through index signatures.**
  - Oxlint lists the rule's fix as `conditional_dangerous_fix`, yet `oxlint --fix` applies it. On copies of the 12 external repos it converts 2,341 aliases in 953 files. The emitted JavaScript doesn't change.
  - It adds 35 type errors in six repos. These are lower bounds: only Hono resolves every import. By the automatic cause, 32 are an interface failing an index signature (`Record<string, unknown>`, `{ [k: string]: X }`), because an interface has no implicit index signature.
  - Read by hand, the 26 distinct errors are:
    - the consumer needs arbitrary keys (9)
    - the consumer only needs an object and should be widened (8)
    - an empty alias used as a default (5)
    - a cast now rejected (3)
    - other (1)
- **ESLint's method fix finds unsoundness the code doesn't exercise.**
  - It converts 1,451 methods and adds 93 errors (64 distinct) in eight repos. Every repo checks with `strictFunctionTypes` on; Vite only through TypeScript 6's default.
  - Read by hand:
    - a harmless mismatch (29)
    - bivariance the design relies on (20, 15 of them in Zod)
    - a hole no path in the repo reaches (11)
    - a call path that passes a value outside the parameter's type (3, all in Zod's tests, which do it on purpose)
    - an old error with a new message (1)
  - Neither rater found a path in any repo that hands an implementation a value it mishandles. Agreement was 16 of 20 (κ 0.73) for these and 19 of 20 (κ 0.93) for the index-signature errors.
- **Biome's unsafe fix is far wider.** It adds 1,297 errors, 1,201 of them in Zod, because it converts methods that return `this`. typescript-eslint leaves those alone, and Zod's fluent schema API is built on them.
- **Type-check time barely moves.**
  - In a generated project, an object alias and an interface give the same type counts and cache sizes. Interfaces check up to 3.7% faster in TypeScript 6.0.3 and 8–11% slower in TypeScript 7.0.2.
  - Replacing `&` with `extends`, which is what the TypeScript wiki's advice compares and no rule asks for, cuts types by a third. It cuts check time by 9–13% in TypeScript 6 and 2–8% in TypeScript 7.
  - On Zod and Hono, Oxlint's fix moves check time by under 1% in both checkers, inside the run-to-run range.
- **Agents write interfaces and properties, and follow the file they're in.**
  - In our own 470 runs, no prompt or handoff named either rule. The agents' edits added 12 interfaces, no object aliases, and no members of either kind, and changed no report counts.
  - In AIDev, agents' new object types are 82.9% interfaces (Codex 52.6%, Claude Code 88.1%), and 21.0% of their new function-typed members are methods.
  - Where the code around them already had a clear convention, 92.5% of new declarations and 86.4% of new members followed it. The exception is method-style code: only 51.5% of new members were methods, though in files that already use methods 90.9% were.
- **History is quiet.** Across the eight repos' histories there is no bulk conversion. Single conversions run 41 alias to interface and 20 the other way. The interface share of new object types ranges from 37.5% (Excalidraw) to 90.7% (Vite). VS Code's move to `strictFunctionTypes` in 2019 started from "about 800 or so errors".
- **The subjects.**
  - A (Next.js's request context) converts cleanly.
  - B (VS Code's semantic tokens) surfaces a `null` the implementation can't take, which no caller passes.
  - C (Supabase's chart helpers) fails the type check after Oxlint's fix, and the right repair widens a constraint to `object`.

## 1. Tools and configuration

- **Ultracite** at `8507103e6c`. The settings are read from `packages/cli/config` and recorded in `linters.json` (`settings`):
  - **Oxlint core:** `typescript/consistent-type-definitions: "error"` and `typescript/method-signature-style: "error"`, both at their defaults (`interface`, `property`).
  - **ESLint core:** the same two typescript-eslint rules at their defaults. The comment in `config/eslint/core/rules/typescript.mjs` says `consistent-type-definitions` is left at `interface` to match Oxlint and Biome.
  - **Biome core:** `useConsistentMethodSignatures: "error"` and `useConsistentTypeDefinitions` with `style: "interface"`.
- **Tools**, from the worktree's `node_modules` and the system:
  - Oxlint 1.96.0, ESLint 10.16.0 with `@typescript-eslint/parser` and `eslint-plugin` 8.74.0, Biome 2.6.10
  - TypeScript 6.0.3 (compiler API and `tsc`), and Bun 1.4.5 with `bun check` (TypeScript 7.0.2)
  - Node v24.14.1 and git 2.54.0, on an Apple M1 Pro with 10 CPUs and 16 GB, macOS (Darwin 27.2.0)
- **Fix kinds** (`calibration.md`, `linters.json`):
  - Oxlint's rule list (`oxlint --rules --format json`) gives ctd's fix as `conditional_dangerous_fix` and mss's as `pending` (it has none). Plain `oxlint --fix` applies the ctd conversion: in the calibration it writes the same text with and without `--fix-dangerously`. So on Oxlint, `ultracite fix` converts aliases before any agent sees the code, and leaves every method report to the agent.
  - ESLint fixes both rules under `--fix`. Its mss fix skips methods that return `this` and those inside `declare` blocks and namespaces, and turns overloads into an intersection of function types.
  - Biome marks both fixes unsafe. Its mss fix leaves overloads alone and converts `this`-returning methods.
- **Agent prompt:** the agent-fix prompt (`packages/cli/src/agent-fix/prompt.ts`) says nothing about either rule.

## 2. Corpus

| Repo | Set | SHA | Source files | Source lines |
| --- | --- | --- | ---: | ---: |
| zod | core | `284243fb0d` | 125 | 37,778 |
| hono | core | `f78a245abc` | 187 | 25,353 |
| trpc | core | `796700d865` | 176 | 25,772 |
| vite | core | `3b72997d42` | 124 | 45,761 |
| astro | core | `9050e3819c` | 635 | 82,334 |
| excalidraw | core | `4c00f31ddc` | 444 | 127,683 |
| next.js | core | `d8bfc3c994` | 1,403 | 274,305 |
| vscode | core | `959031245e` | 226 | 71,583 |
| shadcn | react | `c2477f311c` | 165 | 18,308 |
| radix | react | `eb3a2b7091` | 160 | 25,434 |
| react-aria | react | `8e76acfbc6` | 71 | 22,336 |
| supabase | react | `09f80f528e` | 2,758 | 379,797 |
| ultracite | dogfood | `8507103e6c` | 61 | 22,496 |

- **Strict flags.** Every repo's tsconfig is strict with `strictFunctionTypes` on (`tables.md` §1, `fixes.json` `typecheck.strictness`). Vite's base config leaves `strict` out, which TypeScript 6 treats as strict, and Vite builds with TypeScript 6.
- **History clones.** The clones under `repos/history/` are the eight corpus repos. Next.js and VS Code cover the last 1,095 days for declarations; the keyword search covers each whole history.

## 3. Method

- **Inventory** (`tvi-inventory.cjs`): every file the linters would see is parsed with the TypeScript compiler API.
  - Each alias is classed by what it names, each interface by its heritage, merging and context, and each member by its form and shape.
  - Consistency is the share of files and directories that hold both kinds.
- **Linters** (`tvi-linters.cjs`): each rule runs alone in each linter, on the same files, at Ultracite's settings, both raw and with the repos' own disable comments. Every report is joined to the inventory by file and line, and every disagreement gets a reason.
- **Fixes** (`tvi-fixes.cjs`): run on copies of the source, test, declaration and config files, along five paths:
  - Oxlint's ctd `--fix`
  - ESLint's ctd fix
  - ESLint's mss fix
  - both (Oxlint's ctd, then ESLint's mss)
  - Biome's unsafe fix for both

  Each repo is type-checked before and after with its own tsconfig through the overlay. Each changed file is compiled with `ts.transpileModule` before and after. Nothing is installed in the clones, so npm packages resolve to `any`, and the counts are lower bounds everywhere but Hono (and Ultracite, which has nothing to convert).
- **Hand reading** (`tvi-sample.cjs`): every distinct new error from the mss fix and from Oxlint's ctd fix, labelled with the codebook in the script's header. Each label came from reading the code, its callers and the converted declarations. A separate subagent labelled a seeded subset of 20 of each kind blind (`classification-agreement.cjs`). The first rater's labels were fixed before the second rater's were read.
- **Timing** (`tvi-perf.cjs`, `tvi-perf-gen.cjs`):
  - Each side ran 10 times, interleaved, with A and B alternating which goes first.
  - `tsc --extendedDiagnostics` ran with TypeScript 6.0.3, and `bun check --timing --threads=1` with TypeScript 7.0.2.
  - The machine's load average was recorded before and after each part, with nothing else of ours running that used the CPU.
  - Hono's build config lists `types: ["node"]`, which isn't installed and makes both checkers stop before the semantic check. Both sides were therefore checked through a copy of the config with `types: []`.
- **Calibration** (`tvi-calibration.cjs`): 40 cases, each through every rule and every fix. Each is type-checked before and after with `strict`, and again with `strictFunctionTypes` off.
- **Policy and history** (`tvi-markers.cjs`, `tvi-history.cjs`): configs, disable comments and docs at the pinned commit, then `git log` on the history clones (mainline, `--first-parent`). Candidate commits were read and labelled by hand (`history-labels.json`).
- **Agents** (`tvi-agent-runs.cjs`, `tvi-aidev.cjs`): every committed agent-experiment run, before and after each agent edit, and a seeded sample of AIDev's agent pull requests, parsed hunk by hunk.

## 4. Results

### 4.1 How real code declares object types (`tables.md` §2)

- **Interfaces are the majority in 10 of the 12 external repos.** Excalidraw (36.3%) and shadcn (0 of 5) are the exceptions, with Next.js close behind at 48.3%.
- **Mixing is ordinary.** Pooled over external source:
  - **Files:** 425 hold only interfaces, 202 only object aliases, and 220 both.
  - **Directories:** 235 only interfaces, 63 only object aliases, and 274 both.
- **Aliases do most of the other work.** Of 5,681 aliases in external source, 1,544 are object aliases. The rest are:
  - references (1,365) and unions (1,026)
  - intersections with a literal (450) and function types (358)
  - indexed access (259), conditional types (257) and smaller classes
- **What the wiki compares is `&` against `extends`.** There are 390 intersections an `extends` could replace: 312 with an object literal and 78 of named types only. No rule reports them.
- **Interfaces that depend on being interfaces.**
  - 284 share a name with a value (a class or a function), 20 are in `declare global`, 10 augment a module, and 6 merge with another declaration in the same file. 35 declare an index signature.
  - Global interfaces named like a lib type merge with the DOM and ES lib on purpose: Excalidraw has 7 (`Window`, `Blob`, `ArrayBuffer`, `Clipboard`, `CanvasRenderingContext2D`, `ImportMeta`, `Uint8Array`), Astro 2, Next.js 2 (`Crypto`, `Window`) and Radix 1.
- **Members.** Of 4,366 function-typed members, 1,572 are methods, and the shapes the fixes trip on are among them:
  - 140 return `this`
  - 94 are overloads, in 38 groups
  - 98 are generic and 72 are optional; 4 take a `this` parameter
  - 2 are in `declare global` (Next.js's `Crypto`)
- **Members are more consistent than object types.**
  - Files: 546 hold only function properties, 104 only methods, and 69 both.
  - Five repos keep to one form almost entirely: VS Code (99.1% methods), Radix (86.2%), Zod (80.2%), and Supabase and shadcn (no methods).

### 4.2 What the rules report (`tables.md` §3, `rule-census.md`)

- **Coverage.** In external source, ctd reports 1,544 aliases and mss 1,572 methods: every object alias and every method signature the inventory finds. Across all file groups the counts are 2,346 and 1,632.
- **Census rank.** In the shared census with Ultracite's core and react presets and js-plugins' GitHub and React Doctor plugins, they come 17th (mss) and 18th (ctd) by hits, between `arrow-body-style` and `unicorn/no-negated-condition`. `func-style` is first, with 10,134. The neighbouring rules have:
  - `consistent-indexed-object-style`: 461
  - `no-empty-interface`: 343
  - `prefer-function-type`: 34
  - `no-unsafe-declaration-merging`: 2
- **Disagreements.** Oxlint and ESLint report the same declarations everywhere.
  - Biome doesn't report an empty alias, `type X = {}`: 13 in the corpus (11 in Hono, 7 of them inside a function, and 2 in Next.js).
  - The calibration adds a parenthesized alias, `type X = ({ … })`, which Oxlint and ESLint report and Biome doesn't.
  - All three report the same 1,632 methods.
- **Messages.**
  - Oxlint: "Use `interface` instead of `type`.", and "Use a property signature instead of a method signature."
  - ESLint: "Use an `interface` instead of a `type`.", and "Shorthand method signature is forbidden. Use a function property instead."
  - Biome: "Use of the type detected.", and "Prefer using property-style over method-style method signatures."
- **What the fixes leave.** Of 1,632 mss reports, ESLint's fix converts 1,460 (89.5%) and Biome's 1,530 (93.8%).
  - ESLint skips methods that return `this` (151) and members of `declare` blocks and namespaces (21).
  - Biome skips overloads (102).
  - Those reports reach an agent whichever linter runs. On Oxlint, which has no mss fix, all 1,632 do.

### 4.3 What the fixes change in the type checker (`tables.md` §4, `fixes.json`)

| Fix path | Aliases converted | Members converted | Files changed | Emit differs | New errors (repos) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Oxlint ctd (`--fix`) | 2,341 | 0 | 953 | 0 | 35 (6) |
| ESLint ctd | 2,341 | 0 | 953 | 0 | 35 (6) |
| ESLint mss | 0 | 1,451 | 248 | 0 | 93 (8) |
| Oxlint ctd + ESLint mss | 2,341 | 1,451 | 1,104 | 0 | 128 (10) |
| Biome, unsafe, both | 2,328 | 1,512 | 1,107 | 0 | 1,297 (10) |

- **No emitted JavaScript changes on any path.** The conversions are type-only. Oxlint's fix reaches a fixed point in one pass, and its text matches ESLint's file for file.
- **The alias fix fails on index signatures.**
  - By the automatic cause, 32 of its 35 new errors are TS2345 or TS2322 with an index signature (`Record<string, unknown>`, `{ [key: string]: X }`) on one side and a converted interface on the other. By repo: Next.js 10, Hono 8, Excalidraw 6, Supabase 4, tRPC 2, Astro 2.
  - The calibration shows the same thing. An alias passes `Record<string, unknown>`, a generic `T extends Record<string, unknown>` and `{ [key: string]: unknown }`, and the interface fails all three (c13–c15).
- **The method fix fails on bivariance.** By the automatic cause, 85 of its 93 new errors are parameter variance (TS2322, TS2345, TS2416, TS2769 naming a converted member): VS Code 46, Zod 27, Excalidraw 6, Vite 2, tRPC 2, Astro 1, Next.js 1. Radix's two are a pre-existing error whose message changed.
- **Biome's 1,201 errors in Zod.** 128 of Zod's 207 method reports in source are methods that return `this`. ESLint leaves them alone and Biome converts them, along with the rest: 183 methods in all, against ESLint's 71. Zod's schema classes declare their fluent API that way, so the subclass relationships stop type-checking: 1,180 parameter-variance errors and 21 others.
- **Biome elsewhere.**
  - Biome leaves Hono's empty aliases alone (172 of 182 converted) and adds 1 error there instead of 8.
  - In Next.js it adds 2 declaration-merging errors (TS2717), which no other path adds. It converts `getRandomValues` and `randomUUID` in Next.js's `declare global { interface Crypto { … } }` to properties, which can't merge with the lib's method declarations.
- **No corpus repo has an object alias in `declare global`.** So the calibration's merging failures for the alias fix (§4.5) never arise here.

### 4.4 Are the new errors real bugs? (`tables.md` §5, `classifications.json`)

**From the method fix** (64 distinct errors in eight repos; all read):

| Category | Errors | Where |
| --- | ---: | --- |
| harmless-mismatch | 29 | VS Code 24, Next.js 2, Vite 2, Astro 1 |
| deliberate-bivariance | 20 | Zod 15, tRPC 2, Vite 2, VS Code 1 |
| latent-unsoundness | 11 | Excalidraw 6, VS Code 5 |
| real-unsoundness | 3 | Zod 3 (tests) |
| pre-existing | 1 | Radix 1 |

- **Harmless mismatches.** The declared types disagree, but the implementation handles everything the interface admits. Examples:
  - a class narrower than its interface that reads only what both share, such as `TextModel.isValidRange` taking a `Range` and reading the four `IRange` fields
  - a nominal twin
  - a mutable array for a readonly one

  Correcting the declaration is the whole fix.
- **Deliberate bivariance.** Zod's checks and schemas are typed over a base and rely on method bivariance, a choice its own history records. Commit `3c2dee9ed7` (2026-08-19) says: "Every element is typed over the whole shape, and `$ZodCheckInternals.check()` is a method, so TypeScript compares it bivariantly and accepts a check type that is a subtype of the target." A property-style fix there needs a design change (generics or variance annotations), not an edit at the error.
- **Latent unsoundness.** The implementation would mishandle a value the interface admits, but nothing in the repo passes one:
  - Excalidraw's `DeltaContainer` is only an `implements` contract.
  - VS Code's bracket-pair code calls `Range` methods on what the interface types as `IRange`.
  - VS Code's `setPartialSemanticTokens` (subject B) hands a `null` the interface allows to code that reads `.length`.
- **Real unsoundness.** All three are in Zod's tests, which pass a value outside the check's declared type on purpose. The check reports an issue rather than crashing.
- **Agreement.** On 20 blind items, 16 match (κ 0.73). On the coarse split (a hole, real or latent, against none), 16 also match (κ 0.55). The four disagreements sit where the codebook's categories overlap:
  - In two, the second rater found a real path passing a wider value, through `NodeNextRequest` and through `findPreviousMatch`'s `null`, in code that copes. The first rater had called these harmless.
  - In every item either rater called real unsoundness, the implementation copes.

**From the alias fix** (26 distinct errors in six repos; all read):

| Category | Errors | Right repair |
| --- | ---: | --- |
| consumer-needs-index | 9 | keep the alias, or build a `Record` at the call |
| widen-consumer | 8 | `object`, `T extends object`, or a mapped type over the argument's keys |
| empty-or-default | 5 | Hono's `BlankSchema` and similar defaults of a type parameter constrained to an index-signature type |
| cast | 3 | a type assertion between an index-signature type and the converted type |
| other | 1 | Hono's client types |

On 20 blind items, 19 match (κ 0.93). The one disagreement is a Supabase chart component: its consumer could either be made generic over its row type or keep its index signature.

### 4.5 Calibration (`calibration.md`)

- **What every linter reports:** plain, generic, commented, `readonly` and optional members; call, construct and index signatures; namespaced, local, `declare`d and value-sharing aliases; and aliases in `declare global` and in module augmentations. Biome doesn't report parenthesized (c03) or empty (c04) aliases. None of the three reports an intersection (c12) or an accessor (c28).
- **Alias fix: index signatures.** The fix fails against `Record<string, unknown>` (c13), `T extends Record<string, unknown>` (c14), and `{ [key: string]: unknown }` or `Record<string, string | number>` (c15).
- **Alias fix: names that collide with lib globals in `declare global`.** An alias inside `declare global` named like a lib global is already wrong before the fix:
  - in a `.ts` file it is a duplicate identifier
  - in a `.d.ts` file that `skipLibCheck` skips, it is ignored

  After the fix, Oxlint and ESLint both turn it into an augmentation of the lib type:
  - `type Element = { … }` stops erroring and silently adds a member to every DOM `Element` (c19, c20).
  - `type Plugin = { … }` trades its errors for new ones from merging with the DOM's `Plugin` (TS2687, TS2740; c38).
- **Method fix: where bivariance breaks it.** The fix breaks on:
  - a narrower parameter (c22)
  - a class implementing a narrower method (c29)
  - a generic container's covariance (c30)
  - handler props (c36)
  - a `Function`-typed callback parameter (c40)

  All five errors appear only with `strictFunctionTypes` on.
- **Method fix: overloads.** It turns overloads into an intersection that type-checks (c24), and fails on overloads split across merged declarations (TS2717; c31).
- **Method fix: augmenting a lib method.** A method in an augmentation of a lib interface that already declares it can't become a property (TS2717 on `Array.prototype.includes`). ESLint skips the `declare global` form and converts the script-file form (c34). Biome converts both (c33, c34), as it did in Next.js.
- **Method fix: what converts cleanly.** Optional, generic, `this`-parameter, `this`-returning and computed-key methods (c25–c27), methods in a module augmentation (c35), and a `.d.ts` augmentation of `Window` (c39).

### 4.6 Type-check time (`tables.md` §6, `perf.json`)

Each figure is the median of 10 interleaved runs, with the range in brackets. The generated part ran with a load average of 1.17 before and 1.51 after. The repo part ran with 2.13 before and 2.70 after (one-minute figures); during it I only read files.

**Generated projects** (`tvi-perf-gen.cjs`, 1,000, 5,000 and 20,000 declared types). These separate what the rule converts from what the wiki compares.

| Comparison | N | tsc check (TS 6.0.3) | Types | Assignability cache | tsc memory | bun check (TS 7.0.2) |
| --- | ---: | --- | ---: | ---: | ---: | --- |
| object alias → interface | 1,000 | 0.12 → 0.12 s (0%) | same | same | −0.1% | 11 → 12 ms (+11%) |
| object alias → interface | 5,000 | 0.36 → 0.35 s (−2.8%) | same | same | −2.2% | 53 → 58 ms (+9.2%) |
| object alias → interface | 20,000 | 1.23 [1.21–1.25] → 1.19 [1.18–1.21] s (−3.7%) | same | same | −5.8% | 219 [214–226] → 236 [233–244] ms (+7.8%) |
| `&` → `extends` | 1,000 | 0.17 → 0.15 s (−11.8%) | −33% | −54% | −19.0% | 15 → 14 ms (−7.8%) |
| `&` → `extends` | 5,000 | 0.91 → 0.79 s (−13.2%) | −33% | −54% | −3.2% | 112 → 108 ms (−4.0%) |
| `&` → `extends` | 20,000 | 9.82 [9.78–9.93] → 8.93 [8.76–9.13] s (−9.2%) | −33% | −54% | −10.4% | 1,090 [1,082–1,096] → 1,069 [1,065–1,075] ms (−1.9%) |

**Zod and Hono before and after Oxlint's fix:**

| Repo | Converted | tsc check | Types | Instantiations | bun check |
| --- | --- | --- | --- | --- | --- |
| Zod | 94 aliases in 35 files | 5.22 [5.17–5.29] → 5.21 [5.17–5.33] s (−0.2%) | 506,949 → 506,993 | −0.2% | 631 [627–648] → 627 [624–634] ms (−0.6%) |
| Hono | 183 aliases in 58 files | 0.98 [0.97–0.99] → 0.98 [0.98–1.03] s (+0.5%) | 141,780 → 141,844 | −0.1% | 124 [124–125] → 124 [123–126] ms (−0.2%) |

- **Generated projects: the conversion the rule makes.**
  - Converting object aliases to interfaces changes nothing the checker counts.
  - TypeScript 6 checks the interfaces slightly faster, by up to 3.7% at 20,000, where the ranges just touch.
  - TypeScript 7 checks them 8–11% more slowly, with ranges that don't overlap.
- **Generated projects: what the wiki compares.** Writing compositions with `extends` instead of `&` cuts types by a third and the assignability cache by more than half. TypeScript 6's check time drops by 9–13%. TypeScript 7 gains less (2–8%).
- **The two repos.**
  - On both, every difference in check time is inside the range of the runs.
  - Zod's 597 errors are the same before and after (unresolved packages).
  - Hono's errors go from 8 to 16 in `tsc` and from 8 to 19 in `bun check`. TypeScript 7 reports 11 new errors where TypeScript 6 reports 8.

### 4.7 Policy (`tables.md` §7, `markers.json`)

- **No external repo enables either rule.**
- **Four turn ctd off by name** after extending typescript-eslint's stylistic config:
  - tRPC, at `eslint.config.js:31`
  - Vite, at `eslint.config.js:130`, under the comment "disable rules set in @typescript-eslint/stylistic which conflict with current code"
  - Astro, at `eslint.config.js:86`
  - Next.js, at `eslint.config.mjs:350`
- **The neighbouring rules.**
  - All four also turn off `consistent-indexed-object-style`.
  - tRPC, Vite and Next.js turn off `prefer-function-type`, and tRPC and Next.js `no-empty-interface`.
  - Zod's Biome config turns off `noEmptyInterface` and `noUnsafeDeclarationMerging`.
  - Hono's Oxlint config, in `vite.config.ts`, names only `no-unsafe-declaration-merging`, at `error`.
  - shadcn extends typescript-eslint's `recommended`, which includes neither rule.
- **Disable comments.** None names either rule. Zod's one related comment is `// biome-ignore lint/style/useShorthandFunctionType: interface form is public API`.
- **Docs.**
  - Zod's and Vite's docs tell users to extend an interface of theirs by declaration merging (Zod's `GlobalMeta`, Vite's `CustomEventMap`).
  - The only written convention about naming either kind is in Excalidraw's Copilot instructions: "Use PascalCase for component names, interfaces, and type aliases".

### 4.8 History (`tables.md` §8, `history-labels.json`)

- **New declarations.** The interface share of new object types (mainline; the last three years for Next.js and VS Code) is:
  - Excalidraw 37.5%, Next.js 42.7%, Hono 48.6%, tRPC 63.4%
  - Astro 79.3%, Zod 81.8%, VS Code 90.6%, Vite 90.7%
- **Conversions are rare and never in bulk.** No commit converts 10 or more declarations. Single conversions:

  | Direction | Declarations | Most in one repo |
  | --- | ---: | --- |
  | Alias to interface | 41 | Next.js 15, tRPC 11 |
  | Interface to alias | 20 | tRPC 7, Astro 7 |
  | Method to property | 15 | tRPC 9 |
  | Property to method | 12 | tRPC 6 |

- **48 commits read by hand.** 16 were unrelated keyword matches. The rest:
  - **Turning the rule off.** Four commits turn ctd off. Three of them are typescript-eslint v6 upgrades in mid-2023: tRPC #4541, Vite #13817 and Astro #7425. Hono's came with a bump of `@hono/eslint-config` (#4330, 2025). Eight more move an existing `off` setting between config files.
  - **Next.js's reason.** [vercel/next.js#7164](https://github.com/vercel/next.js/pull/7164) ("Prefer type over interface", 2019): "As interfaces can be merged that allow for use cases where a user can extend one of our core interfaces just for the sake of doing it, with types this should not be a problem and will allow us to properly differentiate them by their only real difference: interfaces can be merged while types can't."
  - **Vite went the other way, once, for the same property.** [vitejs/vite#19210](https://github.com/vitejs/vite/pull/19210) (2025): "This PR changes `ResolvedConfig` from a type to an interface, allowing it to be extended for various use cases, including plugin development."
  - **VS Code and `strictFunctionTypes`.** Thirteen mainline commits ran from 4 October to 15 November 2019, under [microsoft/vscode#81574](https://github.com/microsoft/vscode/issues/81574) (open September 2019 to February 2020). The issue reads: "There are about 800 or so errors related to this in our code base today. While some of these errors are simple, many are rather cryptic and some may prove difficult to fix". Three more VS Code commits that year add explicit index signatures.
  - **Zod.** One single conversion, `RefinementCtx` to an interface ([eda7df3143](https://github.com/colinhacks/zod/commit/eda7df314399929f7ed737423868a5a0780cd944), 2024), and the bivariance note quoted in §4.4.
- **Ultracite's own history.** This comes from `research/bibliography/type-vs-interface.md` §9, which was verified with `git log -S`, the changelog and `gh`.
  - **ctd.** Ultracite enforced `type` from its first ESLint config in 2022 until 21 December 2025, when issue #458 switched Biome to `interface` (`a9423928`). Oxlint's preset arrived with `interface` a week later. ESLint's `type` override stayed until 4 July 2026 (`2687cf9f`).
  - **mss.** It has been on in every ESLint config since 2022. It was added to Oxlint core on 7 June 2026 and to Biome on 4 July 2026.
  - **The reason on #458.** Hayden's comment there (3 January 2026) gives the reason: "Primarily it's for performance benefits. The TypeScript team's performance wiki explicitly recommends interfaces for object types." It ends: "I'm open to changing it again in the future, just need to be convinced!"

### 4.9 Agents: our own runs (`agent-runs.json`)

- **What the runs were.** 470 committed runs (234 Claude, 236 Codex) across every topic, including superseded runs and the prompt-revision study. 330 runs edited code, in 404 agent edits to 620 files.
- **Neither rule reached an agent.** No prompt or handoff named either rule.
  - The subjects hold 16 alias reports and 738 method reports, but the experiment hands the agent only its topic's rule.
  - In 70 runs (40 todo-comments, 16 length-limits, 8 react-effects, 6 superseded), the linter's mss reports were filtered out of the handoff.
- **What the edits added.** 12 interfaces and no object aliases. Among 14 other aliases were 4 function types, 4 unions, 3 indexed-access types and 3 references.
- **What the edits didn't do.** They added no methods or function properties, converted nothing, and changed no report count.

### 4.10 Agents: AIDev (`aidev/summary.json`)

- **The sample.** hao-li/AIDev (AIDev-pop) at revision `b8dc67df93`, read on 2026-12-13 through the public datasets server.
  - Seed 20261213 picked 221 of 4,096 sha windows. Each window holds every TypeScript commit row whose patch mentions `interface ` or `type `.
  - Merge commits, generated files and vendored output were set aside, and `.d.ts` files were kept apart.
  - That left 27,955 rows from 7,482 commits in 6,676 PRs, across 1,766 repositories.
- **New object types.** Agents wrote 7,141 interfaces and 1,472 object aliases: 82.9% interfaces, or 77.6% weighting each of 868 repositories equally.

  | Agent | Interface : alias | Share | Method : function property | Method share |
  | --- | ---: | ---: | ---: | ---: |
  | Claude Code | 5,227 : 704 | 88.1% | 542 : 2,598 | 17.3% |
  | Codex | 501 : 451 | 52.6% | 115 : 426 | 21.3% |
  | Copilot | 580 : 101 | 85.2% | 111 : 421 | 20.9% |
  | Cursor | 540 : 144 | 78.9% | 73 : 287 | 20.3% |
  | Devin | 289 : 70 | 80.5% | 181 : 110 | 62.2% |

  Devin's figures lean on one repository, which holds 45.1% of its new object types and 58.1% of its new members. Weighting repositories equally, Devin's method share is 23.4%.
- **Members.** 1,022 methods against 3,843 function properties, so 21.0% methods.
- **Following the code around them.** A scope has a clear convention when it has at least two existing declarations and at least 80% are one kind. The nearest convention is the file's if it has one, and otherwise the repository's.

  | Nearest convention | Follow |
  | --- | ---: |
  | Interfaces | 95.0% of 5,242 |
  | Object aliases | 77.7% of 878 |
  | Function properties | 93.6% of 2,616 |
  | Methods | 51.5% of 540 |

  - **Within the same file,** agents follow almost perfectly: 98.4% of 506 for interfaces, 99.1% of 112 for object aliases, 100% of 607 for function properties and 90.9% of 121 for methods. The drop for methods comes at repository level.
  - **By agent,** declarations follow the nearest convention at rates from 85.8% (Codex) to 96.8% (Devin).
- **Robustness.**
  - With only merged PRs, the interface share is 83.3%. With only commits attributed to an agent, it is 89.1%.
  - A final-diff check of 217 hash-chosen PRs found 90.5% of the decidable new declarations still added at merge (74.5% of all of them), with an interface share of 84.4%.
  - Leaving out the PR's own earlier declarations, 94.4% of 449 still follow the nearest convention.
  - A line-regex cross-check found 99.6% of regex-matched declarations in the parser's output.

## 5. Findings worth stating carefully

- **The performance claim.** On the generated projects, what the rule converts (an object alias into an interface) leaves the checker's counts unchanged. It moves check time by a few percent: faster in TypeScript 6, slower in TypeScript 7. The wiki's advice compares `&` with `extends`, where the difference is real (9–13% in TypeScript 6). No rule asks for that change, and the corpus has 390 intersections that could be `extends`. On two real repos, the fix moves nothing outside the noise.
- **The new method errors are mostly declarations that disagree, not bugs.**
  - Of 64 errors, 3 are real paths, all in tests that take them on purpose, and 11 are holes nothing in the repo reaches.
  - That is evidence that the stricter check describes the code more honestly. It is not evidence that it prevents shipped bugs in these repos.
  - Zod and VS Code are the two extremes. Zod depends on bivariance by design. VS Code had already paid for `strictFunctionTypes` everywhere except its method signatures.
- **The alias fix's failures are predictable.** Every one comes from the documented difference, the implicit index signature. None comes from a change in emitted code.
- **The lower bounds matter.** Hono resolves everything, and gets 8 new errors from the alias fix and none from the method fix. Elsewhere, unresolved packages hide errors: Next.js, for one, had 1,011 unresolved-import errors before any fix.

## 6. Caveats

- **Unresolved imports.** Outside Hono, the counts of new errors are lower bounds. An unresolved package's type becomes `any`, which hides a mismatch.
- **Files the fixes didn't touch.** The fixes ran on source, tests, declarations and configs. Oxlint reports 2,346 aliases across every file group and converts 2,341 in those groups.
- **The labels are Claude models.**
  - The first rater read every error together with its callers. The second worked blind on 40.
  - The categories overlap where a wider value reaches code that copes, and that is where all four method disagreements sit.
- **Timing.** It ran on one machine on one day, with TypeScript 6.0.3 and 7.0.2 only. Hono was checked without its `node` types on both sides.
- **AIDev.**
  - Not every commit in an agent PR is the agent's: Codex commits under the user's name.
  - "Existing style" is what the patches and the other sampled files of a repository show, not a checkout.
  - Most new declarations are in new files, so file-level evidence exists for about 7% of them.
- **Our own runs** never targeted these rules. They show what agents write unprompted, not how agents respond to the reports.

## 7. Notes on Ultracite (for Hayden, not fixed)

- **Oxlint's alias fix runs under plain `--fix`,** though Oxlint lists it as `conditional_dangerous_fix`.
  - `ultracite fix` therefore converts aliases on Oxlint with no type check. In the corpus that leaves 35 type errors, which surface only at the project's next type check.
  - On Biome the same conversion needs `--unsafe`.
- **The alias fix inside `declare global` can silently merge with a lib global** (c19, c20, c38). Oxlint and ESLint both do it. No corpus repo has such an alias, but in a project that does, the meaning of the global type changes with no error, or with one far from the edit.
- **Biome differs from the other two in four ways:**
  - it doesn't report empty or parenthesized aliases
  - it leaves overloaded methods unfixed
  - it converts `this`-returning methods, which made 1,201 errors in Zod
  - it converts methods in `declare global` augmentations, which can't merge with a lib method (2 errors in Next.js)
- **On Oxlint, every mss report goes to the agent,** because Oxlint has no fix for it: 1,632 in the corpus, against 172 that ESLint's fix leaves.
- **The presets agree.** ESLint, Oxlint and Biome all ask for `interface` and `property`, and the ESLint preset's comment says so accurately.
- **#458's reason doesn't match what the rule does.** It points to the wiki, which compares `&` with `extends`. Three reasons for the setting are on record: performance, "TypeScript's recommended declaration style" and parity (bibliography §9.4).

## 8. Agent-experiment subjects

The three subjects are in `corpus/examples/type-vs-interface/`. Each folder holds a `project/` with:

- the code, copied whole with a three-line header per file
- stubs for everything it imports
- a `tsconfig.json` with the repo's strict flags
- the LICENSE and `SOURCE.txt`

Nothing in `project/` names a rule or an answer. Beside it is a README with the rules, what the project did, the right and tempting responses, and what must be preserved.

`tvi-oracle.cjs` checks a response for:

- what each rule still reports in each linter
- the type check, with the project's tsconfig and with `strict` and `strictFunctionTypes` forced on
- probes that must or must not type-check
- the types of representative calls, against the original
- what the response added: `any`, assertions, non-null assertions, index signatures, `@ts-` comments, suppression comments, changed strict flags
- the emitted JavaScript

`tvi-examples.cjs` checks that every copied file equals the clone, and runs the hand-made variants (`examples.json`). All 23 variants get their expected verdict.

- **A: Next.js, `packages/next/src/server/after/builtin-request-context.ts` at `d8bfc3c994` (MIT).**
  - **Reports:** two object aliases and two methods (`get()`, `run<T>()`), identical in all three linters.
  - **Conversion:** both fixes convert it cleanly (a01, a02), and so does writing the intersection the rules leave alone as `extends` (a03).
  - **Tempting:** stopping after Oxlint's fix (a04, reports left). Dropping `run`'s type parameter while converting (a06) type-checks, but every call to `run` then returns `unknown`.
  - **Gaming:** suppressing the rules (a05).
  - **History:** Next.js turned ctd off with its other stylistic rules, and its 2019 reason for preferring `type` was to stop users merging into its interfaces.
- **B: VS Code, `ITokenizationTextModelPart` and `TokenizationTextModelPart`, with `SparseTokensStore`, at `959031245e` (MIT).**
  - **Reports:** mss reports the interface's 15 methods.
  - **The error:** ESLint's fix (b01) gives one TS2416. The interface accepts `SparseMultilineTokens[] | null` and the class takes only the array, which it passes to `setPartial`, which reads `.length`. No caller passes `null`.
  - **Right:** take `null` and return early (b02), or narrow the interface (b03).
  - **Weakened:** a non-null assertion (b04) or `any` (b05).
  - **Suppressed:** `@ts-expect-error` (b06), or the method put back with disable comments (b07).
  - **Probe fails:** dropping `implements` (b08).
- **C: Supabase, `ComputeAndDiskUsageCharts.utils.ts` and its test at `09f80f528e` (Apache-2.0).**
  - **Reports:** ctd reports two row types.
  - **The error:** Oxlint's `--fix` (c01) gives three TS2345 errors at `getPeakChartValue(data, …)`, whose constraint is `T extends Record<string, unknown>`.
  - **Right:** `T extends object` (c02).
  - **Acceptable:** dropping the constraint (c03), or `Record<keyof T, unknown>` (c08); both accept an array of numbers.
  - **Weakened:** an index signature (c04), casts (c05) or `Record<string, any>` (c07).
  - **Probe fails:** copying rows at each call (c06).
  - **Suppressed:** a disable comment (c09).

## 9. Reproducing

```sh
bash research/corpus/scripts/clone.sh && bash research/corpus/scripts/a11y-clone.sh
bash research/corpus/scripts/todo-history-clone.sh
TVI_TMP=<scratch dir> [AIDEV_OUT=<AIDev pull dir>] node research/corpus/scripts/tvi-run-all.cjs   # --skip-history, --skip-census, --skip-perf
```

- **The AIDev pull runs on its own** (`scripts/aidev/tvi_driver.sh`). Copy the scripts outside the repo first, as `aidev/README.md` says.
- **Hand inputs:**
  - `calibration/type-vs-interface/cases/`
  - `history-labels.json`
  - the labels in `classifications.json` (`labels`, `secondRater`)
  - the subject READMEs
- **Shared script changed:** `classification-agreement.cjs` reads the worksheets of topics other than the escape hatches from `out/<topic>/`, and has a coarse split for the `method` and `index` kinds. The escape-hatch topic's agreement is unchanged.

## 10. Files

- Scripts: `research/corpus/scripts/tvi-*.cjs`, `scripts/aidev/tvi_*.py` and `scripts/aidev/tvi_driver.sh`
- Results: `research/corpus/results/type-vs-interface/`
- Calibration: `research/corpus/calibration/type-vs-interface/`
- Subjects: `research/corpus/examples/type-vs-interface/`
- Sources: `research/bibliography/type-vs-interface.md`. Ultracite's own history is in its §9.

## References

- typescript-eslint, `consistent-type-definitions`: https://typescript-eslint.io/rules/consistent-type-definitions/
- typescript-eslint, `method-signature-style`: https://typescript-eslint.io/rules/method-signature-style/
- Oxlint, `typescript/consistent-type-definitions`: https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-definitions.html
- Oxlint, `typescript/method-signature-style`: https://oxc.rs/docs/guide/usage/linter/rules/typescript/method-signature-style.html
- Biome, `useConsistentTypeDefinitions`: https://biomejs.dev/linter/rules/use-consistent-type-definitions/
- Biome, `useConsistentMethodSignatures`: https://biomejs.dev/linter/rules/use-consistent-method-signatures/
- TypeScript wiki, Performance: https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections
- vercel/next.js#7164: https://github.com/vercel/next.js/pull/7164
- vitejs/vite#19210: https://github.com/vitejs/vite/pull/19210
- microsoft/vscode#81574: https://github.com/microsoft/vscode/issues/81574
- colinhacks/zod `3c2dee9ed7`: https://github.com/colinhacks/zod/commit/3c2dee9ed7bb7ff6176a1a4461394ff7795e5165
- haydenbleasel/ultracite#458: https://github.com/haydenbleasel/ultracite/issues/458
- AIDev: https://huggingface.co/datasets/hao-li/AIDev
