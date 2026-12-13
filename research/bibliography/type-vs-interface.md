# Interfaces, type aliases and method signatures: literature and source notes

Compiled 2026-12-13 for the Ultracite research post on how TypeScript object types are declared. The four focus rules: `typescript/consistent-type-definitions` (Oxlint, and typescript-eslint's `consistent-type-definitions` in ESLint, default `interface`), Biome's `useConsistentTypeDefinitions` (which Ultracite sets to `style: "interface"`), `typescript/method-signature-style` (Oxlint and typescript-eslint, default `property`) and Biome's `useConsistentMethodSignatures`. Around them: what still differs between an interface and an object type alias (declaration merging, implicit index signatures, display), the TypeScript team's advice and the performance wiki behind it, `strictFunctionTypes` and why methods stay bivariant, the neighbouring rules that interact with the fixes (`prefer-function-type`, `no-empty-interface`, `no-empty-object-type`), and what configs, style guides, real projects and agents do.

**How to read the tags**

- **VERIFIED**: the primary source (the spec, the PDF, the publisher or arXiv record, the official docs, the tool's source code or published package, the release notes, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record (Crossref, OpenAlex, Semantic Scholar or the publisher page) and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is a single user report, project doc, blog post, maintainer's account or vendor document, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks research or claims by a company that sells or owns a product in this space: Microsoft (TypeScript, with GitHub and VS Code), Google, Meta, Vercel, Oracle, Anthropic, OpenAI, Anysphere (Cursor), VoidZero (Oxc). Not every entry from these companies' open source projects carries the tag; it marks the ones where the company's product interest bears on the claim. Most of the TypeScript team's own statements carry it.
- **My check (local run)** marks results of running the tools here, with versions and the folder.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it is given as consecutive quoted segments. Double quotes inside a quote are shown as single quotes. Paper and document titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages and PDFs were found with WebSearch and read-only `gh` searches and read from copies saved with unauthenticated `curl` (`scratchpad/tvi-lit/scripts/fetch.sh`: `--max-filesize 10000000`, a generic User-Agent, pandoc or `pdftotext` for the text copy), from read-only `gh api`, or from shallow, blob-limited git clones (the TypeScript wiki, the old handbooks); every quote was copied from the saved raw text, not from a summary. Each entry's `**Text:**` line names the saved files its quotes come from. The work was split between five helpers and the coordinator: A wrote sections 1 and 2, B sections 3 and 8, C section 4, D section 5 and the fixer entries in section 7 (7.17–7.27), E section 6 and 7.1–7.16, and the coordinator section 9. Each helper's header, with the tags and commits it pinned and what it couldn't reach, is kept in `scratchpad/tvi-lit/<A–E>/draft.md`.

- **Versions and local runs.** Ultracite at `8507103e` (`8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87`), read in the worktree on branch `research/type-vs-interface`. Tools, all from the worktree's `node_modules` or the system, on one Mac: Oxlint 1.96.0 (with oxlint-tsgolint 7.0.2009 for the one type-aware run), ESLint 10.16.0 with @typescript-eslint/parser and eslint-plugin 8.74.0, Biome 2.6.10, TypeScript 6.0.3, `bun check` (Bun 1.4.5, TypeScript 7.0.2), Node v24.14.1, git 2.54.0. Sources pinned at: typescript-eslint `v8.74.0`, Oxc `oxlint_v1.96.0`, Biome `@biomejs/biome@2.6.10`, TSLint `6.1.3`, the TypeScript wiki at `865943bd` (10 Dec 2026), microsoft/TypeScript-Website `v2` at `0821ab78` (9 Dec 2026), microsoft/TypeScript at tag `v6.0.3` and `main` `9cb19ed1` (11 Dec 2026; the Go checker now lives there, and the microsoft/typescript-go repository is archived). No TypeScript release older than 6.0.3 was run; older behaviour comes from release notes, test baselines at release tags and maintainers' comments.
- **Blocked or partial.** Tweets weren't fetched (X needs a login): Daniel Rosenwasser's, Rob Palmer's, Andarist's, Michael Arnaldi's and orta's, cited only as the pages that link them describe them. Cardelli's 1984 LNCS paper is a scan over the 10 MB limit and is cited from Crossref, with the 1988 journal version read in full (4.17). Liskov and Wing's author copy is an OCR scan, so only lines with clean OCR are quoted (4.18). Northeastern's repository refused curl for Ming-Ho Yee's thesis, and goto.ucsd.edu timed out for Safe TypeScript; both were read from Wayback copies (8.8, 4.14). Semantic Scholar and one OpenAlex query answered 429. `gh api` has no access to the TypeScript wiki, so it was read from a git clone. Lee et al.'s per-construct counts exist only in a figure, read from the image (8.7). Effective TypeScript wasn't read.
- **Not run.** No agent was run for this file: what reaches an agent under `ultracite fix --claude` is read from the fix flags, the prompt and the diagnostics that remain (8.11, 9.7, 9.9). Vite+ wasn't run. No benchmark of alias against interface was run; that belongs to the corpus harness (3.5).
- **Links.** All 378 unique URLs in this file were requested on 13 Dec 2026 with `scratchpad/tvi-lit/scripts/check_urls.py` (results in `scratchpad/tvi-lit/main/check/url-status.tsv`). 354 answered 200 or 206 directly; three of those redirect elsewhere and the entries give both addresses (Cursor's rules page now lands on docs.grok.com, OpenAI's AGENTS.md guide on learn.chatgpt.com, GitHub's custom-instructions page on a new path). 17 github.com links answered 429 (rate limit) and were confirmed at the same ref through read-only `gh api`; the five ACM DOIs answered 403 to an automated client and are registered to the right dl.acm.org pages, as the doi.org handle API confirms; the TypeScript wiki's clone URL (404 in a browser) answers `git ls-remote` at `865943bd` (all in `scratchpad/tvi-lit/main/check/url-confirm.txt`). goto.ucsd.edu timed out, so the Safe TypeScript entry gives the Wayback copy it was read from (4.14).
- **How the rules were followed.** `gh` was used read-only (API reads, code search, no writes of any kind). No package-registry command was run: package metadata came from `node_modules` or the packages' repositories. No browser automation. Crossref and OpenAlex were queried without `mailto` and Semantic Scholar without a key; Unpaywall wasn't used. Nothing was installed or committed, and nothing outside `research/bibliography/` in the worktree was edited. Email addresses in saved commits, patches and API responses were redacted before reading.
- **Text in sources aimed at AI agents.** None of it was followed, and no source contained instructions aimed at this research. The instruction files in 8.2–8.6 (AGENTS.md, CLAUDE.md, Cursor rules) are themselves instructions to agents, read here as data. Several sources were written with AI help, and their entries say so: Inngest #1860 opens with a note that an agent wrote it (7.7), Orval #4479 ends with a Claude Code attribution (7.1), MapLibre #8432 carries an `Assisted-By` marker and a maintainer objected under the project's AI policy (7.10), Oxc PR #16745 and the oxc-captain bot's report and PR (5.13, 7.18), Biome PR #9544 (5.16), and typescript-eslint PR #13228, which ran a rule-review skill over every rule (5.9). Ultracite's own PR #469 came from an automated fixer (9.10). Many 2026 search hits come from small repositories run by agents; they weren't treated as independent evidence.
- **Overlaps.** A few sources appear in two sections from different angles: the performance wiki (2.6, 3.1–3.2 and the handbook's link in 2.4 and 3.7; a 2017 TSLint maintainer's view of the same cache in 5.11), Matt Pocock's _Type vs Interface_ article (3.11, 6.16 and 9.3, which links it), XO's choices (5.18 and 6.2), typescript-eslint's shared configs (5.3 and 6.1), the implicit index signature (1.6, 1.12, 5.4, 7.1–7.9, 7.16, 7.17), TSLint's interface rule (1.13, 5.10, 5.11), the `bivarianceHack` pattern (4.9 and 7.11), the overload fix (5.8 and 7.19), and Ultracite's agent loop (8.11, 8.12, 9.7, 9.9). The entries cross-reference each other; quote whichever fits the paragraph.

**About the items tagged My check.** These were run on 13 Dec 2026 with the versions listed above; each entry names its folder. They are illustrations on small hand-written files, not rates. The corpus measurements for this topic are being built separately in `research/corpus/results/type-vs-interface/`; nothing here depends on them. Move these checks into the harness before putting a number in the post.

**Hayden's account.** Hayden gave the reasons for both settings on 13 Dec 2026 by picking options in two multiple-choice questions, relayed in the brief. 9.8 records them, paraphrased, and lists the entries that bear on each part; the rest of section 9 records what the commits, issues and changelog show.

---

## Most useful for the post

1. **Aliases of object types were banned before they shipped.** In October 2014 the team made `type X = { ... }` a compile error telling users to write an interface; four days later Anders Hejlsberg dropped the ban, calling the restriction "a cure that's worse than the disease". In the same thread a contributor predicted half of each team would use each form: "This is of course why linters exist". (1.2, 1.3)
2. **Of what an alias couldn't do in 1.4, only merging is left.** Generic aliases came in 1.6, alias names in errors in 2.0, and `extends` and `implements` of object aliases in 2.2 (missing from its release notes). In 6.0.3 a plain object alias and an interface display alike except on their own hover and in re-aliases. (1.4, 1.5, 1.7, 1.8, 1.10, 1.14)
3. **The difference that breaks code is the implicit index signature, and it is deliberate.** Since 2.0 an object alias satisfies `Record<string, unknown>` and an interface doesn't; the design notes warned that switching between the two would change behaviour, and in 2022 the team closed the 91-comment request to change it as "an incredibly disruptive breaking change". (1.6, 1.12)
4. **The team's advice went from "always" to "personal preference".** The spec said interfaces "are generally preferred to type aliases" (1.4 to 2020) and the old handbook said to always use one where possible (2015 to 2020), for reasons that had expired by 2017. The current handbook says to choose "based on personal preference", with a December 2020 heuristic to start from `interface`. (2.1, 2.2, 2.4)
5. **The performance advice is about intersections, not about what these rules convert.** The wiki compares `interface ... extends` with `&` and says "a simple type alias to an object type acts very similarly to an interface". Neither rule touches an intersection. (3.1, 2.6)
6. **No one has shown a plain alias is slower, and the cache argument is out of date.** The wiki's caching sentence (July 2020) went stale with TypeScript 4.5, which caches relations involving intersections; the checker takes the same cached path for an alias and an interface; the one team-reported comparison found an alias about 3x faster, and Daniel Rosenwasser wrote that aliases "were actually faster than extending interfaces". Nobody on the team has said whether any of it applies to TypeScript 7. (3.2–3.5, 3.8)
7. **The claim grows as it travels toward agents.** Matt Pocock's article says `extends` is "slightly faster" than `&`, measures nothing and recommends `type` by default; Pocock's Cursor rule says `&` "has terrible performance in TypeScript" and is copied into 83 files; one AGENTS.md says intersections are slower under tsgo. (3.11, 8.3, 8.6)
8. **Method syntax opts out of `strictFunctionTypes`.** Under `strict`, a handler that needs a `MouseEvent` is accepted for `handle(e: Event): void` and rejected for `handle: (e: Event) => void`, and the accepted version crashes on a plain `Event`. TypeScript 7 behaves the same. Only the target's syntax matters. (4.6, 4.8, 4.10, 9.7)
9. **The exemption was a deliberate trade.** Anders Hejlsberg's PR #18654 (2.6, 2017) exempted method and constructor declarations so `Array<T>` stays covariant; the team has also cited unsafe class hierarchies in the DOM. Ryan Cavanaugh's 2024 prototype of strict methods broke the standard library, the DOM and readonly arrays, and every request for a strict-methods flag since 2017 has been closed or left open with the same answer. (4.6, 4.7, 4.11, 4.12)
10. **What measurement exists says strict method checks find real mistakes, but it comes from other settings.** Checking TypeScript 0.9.5's own compiler (about 80 KLOC) under sound rules turned up 130 covariant method-argument cases; across 1,883 Dart 1 projects sound overriding added 0.3 warnings per KLOC, most pointing at real mistakes; the TypeScript team's own harness had a bug that method bivariance hid. At VS Code's scale, `strictFunctionTypes` alone started at about 800 errors and took five months. (4.13, 4.14, 4.24, 7.14)
11. **Some code depends on bivariance on purpose.** React's types have written handlers as a `bivarianceHack` method since 2017; all three linters report the pattern and ESLint's fix turns it into a type error. Radix converted callbacks to properties across 49 packages in a minor release, broke narrower handlers within a week and restored `bivarianceHack`; WooCommerce reverted the same `--fix` on a public API. (4.9, 7.11, 7.13)
12. **The `interface` default was inherited, not argued.** TSLint's `interface-over-type-literal` (2016) came from DefinitelyTyped's conventions and was copied as `prefer-interface`; `consistent-type-definitions` (2019) was written because Sindre Sorhus asked to enforce aliases, and kept `interface` as the default, which the maintainers now defend as what most people write. TSLint dropped its rule from `recommended` in 6.0. (5.1, 5.2, 5.5, 5.10)
13. **`method-signature-style` was argued from soundness from day one.** Its author made `property` the default "to enforce maximum correctness" (2020), while TSLint's earlier `prefer-method-signature` enforced the opposite on the premise that the forms were "semantically equivalent". Upstream the rule is in no shared config but `all`. (5.3, 5.7, 5.12, 4.16)
14. **The fixes are judged by runtime, not by the type checker.** typescript-eslint has refused, in 2019, 2023 and 2026, to use type information to hold back fixes that break type checking. The same alias rewrite is a safe fix in Oxlint, a plain `--fix` in ESLint and an unsafe fix in Biome, and Oxlint has no method fix at all. (5.6, 5.13–5.16, 5.19, 7.26)
15. **The alias fix breaks index-signature code, and keeps doing it.** Reported to TSLint and typescript-eslint in 2019 and again in 2026 and never guarded; typescript-eslint's table of differences leaves it out. In Orval (November 2026) an autofix turned generated aliases into interfaces and every call to a helper typed `Record<string, unknown>` stopped compiling; Next.js `useParams`, Hono, type-fest's JSON types, Inngest and Vue's `EmitsOptions` reject interfaces the same way. (5.4, 7.1–7.7, 7.17)
16. **Aliases have the opposite cost.** An alias can't be augmented, so MapLibre users can't merge in a plugin's events; and the fix in the `type` direction breaks augmentation, which typescript-eslint and Oxlint guard only inside `declare` blocks. (1.11, 7.10, 7.18)
17. **The method fix has its own failure modes.** The overload-to-intersection rewrite isn't equivalent for implementers or merged declarations; `this`-returning methods broke a project in 2020 and were exempted only in December 2025; a script-file `Object.keys` augmentation stops compiling; a method with no return type becomes `() => any`; and a line comment before `=` still corrupts typescript-eslint's and Biome's output. (7.19–7.23, 7.25)
18. **Configs split on interface against type, with opposite reasons; on methods, all that choose pick properties.** typescript-eslint's `stylistic`, eslint-config-love, antfu and Shopify require interfaces; XO (declaration merging is "an anti-pattern"), MetaMask (interfaces don't work with its `Json` type), canonical and peerigon require aliases. (6.1–6.3, 6.6–6.9)
19. **Large projects turn the rule off.** Moving eight large repositories to typescript-eslint v6 in 2023, Josh Goldberg switched `consistent-type-definitions` off in six as a rule that "immediately reported a lot of complaints"; none of the 12 corpus repositories enables either rule today, and in the corpus census each fires about 1,550 times. (6.18, 6.19, 9.11)
20. **The method rule spread from one article.** After Matt Pocock's _Method Shorthand Syntax Considered Harmful_ (3 Feb 2024), antfu adopted the rule that day, tRPC opened a PR the next and TanStack Query followed within the week; the article's one-line summary of variance is backwards. (6.6, 6.17)
21. **Style guides' reasons for interfaces are stale.** Google's rests on a 2020 post about function-type aliases that hedges its own case; GitLab says "A class is not able to implement a type", false for object aliases since 2.2. (6.4, 6.15, 1.8)
22. **Nobody has counted.** No survey or study counts interfaces against object aliases in human or model-written TypeScript. Lee et al. count intersection types in agent PRs (11.7 per PR against 1.7 for humans, read from a figure) but not declarations. (6.20, 8.7–8.9)
23. **Agents get the convention from copied rules, not from vendors.** Vendors' docs don't pick; awesome-cursorrules leans to interfaces (21 of 257 files, 16 sharing one copied line); but AGENTS.md and CLAUDE.md files that name `consistent-type-definitions` more often set it to `type` (44 to 25 and 39 to 25), and three project files record the conversion breaking a build or a merge. (8.1, 8.2, 8.4, 8.5)
24. **Ultracite's own record.** `type` was the house style from 2022 to December 2025; the switch (#458) linked an article that recommends `type`; the reason was later given as performance, then as TypeScript's recommended style, then as parity. `method-signature-style` has been on in every ESLint config since 2022 and reached Oxlint and Biome in batches of newly available rules. (9.1, 9.3, 9.4, 9.6)
25. **In Ultracite's agent fix, the agent sees what the linter couldn't fix, after a conversion it isn't told about.** On Oxlint, `ultracite fix` converts aliases with no type check and leaves the method reports for the agent; on ESLint only the methods its fix skips do (those returning `this` or inside `declare` blocks); on Biome both rules' reports do unless `--unsafe` is passed. In the local run the Oxlint fix left a TS2345 that nothing in the loop reports unless `--type-check` is passed. (7.26, 8.11, 9.7, 9.9)

---

## 1. History of the two declarations

### 1.1 In TypeScript 0.8 (October 2012) an interface was simply a named object type: it could extend only other interfaces, had no type parameters, and merged with same-named declarations; there were no type aliases. VERIFIED (0.8 language specification, October 2012, Wayback capture); Vendor (Microsoft)

- **Citation:** Microsoft, _TypeScript Language Specification_, Version 0.8, October 2012, as served at `typescriptlang.org/Content/TypeScript Language Specification.pdf`; Wayback capture of 11 Oct 2012: https://web.archive.org/web/20121011070203/http://www.typescriptlang.org/Content/TypeScript%20Language%20Specification.pdf . For comparison, the Markdown spec at version 1.3 (September 2014): microsoft/TypeScript `doc/spec.md` at `7d18236b81e26fcac7ab7f4179716c6314f3b429`, https://github.com/microsoft/TypeScript/blob/7d18236b81e26fcac7ab7f4179716c6314f3b429/doc/spec.md
- **What it says:**
  - Section 1.3: "Programmers can give names to object types;" "we call named object types interfaces." Chapter 7: "An interface declaration declares a new named object type." "Interfaces have no run-time representation—they are purely a compile-time construct."
  - The 0.8 grammar is `interface Identifier InterfaceExtendsClauseopt ObjectType`, with no type parameters, and "An interface can inherit from zero or more base interfaces." The extends list is a list of interface names.
  - Merging was there from the start: interfaces and internal modules with the same qualified name "relative to a common root are automatically merged." The spec has no type alias declaration; "alias" appears only for import aliases.
  - Structural from the start: an interface type "is considered identical to, and can be substituted for," another interface type or object type literal with the same members.
  - By the 1.3 spec (Sept 2014) interfaces had type parameters and could extend classes ("The base types must be type references to class or interface types."), merging had its own section ("Interfaces are 'open-ended'"), and there were still no type aliases.
- **Caveat:** read from the PDF's text layer (pdftotext). The 0.8 spec isn't in the microsoft/TypeScript repository, whose history starts with a July 2014 snapshot.
- **For the post:** for two years TypeScript had one way to name an object type. Everything after 1.4 is the story of a second way arriving and the two converging.
- **Text:** `scratchpad/tvi-lit/A/text/ts-spec-0.8-wayback-20121011.txt`, `scratchpad/tvi-lit/A/text/ts-spec-0.8-wayback-20121011.raw.pdf`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@7d18236b81`

### 1.2 When type aliases were designed (October 2014), the team first decided to forbid `type X = { ... }` so that object types would be written as interfaces: an alias "would not be a named type" and couldn't be extended, implemented or reopened. VERIFIED (microsoft/TypeScript PR #957 and its comments, 24–28 Oct 2014); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Type aliases_, microsoft/TypeScript PR #957 (opened 24 Oct 2014, merged 28 Oct 2014), https://github.com/microsoft/TypeScript/pull/957 ; comments by Anders Hejlsberg (https://github.com/microsoft/TypeScript/pull/957#issuecomment-60464140 , #issuecomment-60464467 , #issuecomment-60690671 , #issuecomment-60806121) and Ryan Cavanaugh (https://github.com/microsoft/TypeScript/pull/957#issuecomment-60686871 , #issuecomment-60529102)
- **What it says:**
  - The PR body: aliases are "particuarly useful for naming types that are not object types," such as unions and primitives, and "cannot themselves have type parameters."
  - Asked whether `interface I { foo: number }` and `type I = { foo: number }` differ, Anders Hejlsberg: "From a semantic point of view there is no difference" "between an interface and a type alias for a similar object type". The difference is display: "type aliases are always 'dereferenced' to the aliased type," "whereas interfaces are displayed by their name." And: "interfaces support merged declarations whereas type aliases do not."
  - Ryan Cavanaugh documented the design meeting of 27 Oct 2014: unions, arrays, tuples, `typeof`, primitives, `Date` and function types should be aliasable, but "We do not want this to be valid." for `type o = { n: number; };`. The reason: someone would want `interface S extends o`, and heritage clauses only took named object types, so "It would be very annoying to have .d.ts authors or other people writing" `type o = { body };`. Making it a synonym for an interface was rejected: "we do not want two ways of doing the exact same thing." Recorded rules: aliases "may not be 'reopened' the way interfaces can", and "Error messages will show the resolved type of a type alias".
  - Anders Hejlsberg then made it a compile error: "Aliased type cannot be an object type literal. Use an interface declaration instead." The team kept the `type` keyword because they didn't like "the confusion that arises from using `interface`" "to declare types that aren't interfaces."
- **Caveat:** design-meeting minutes as written up by one participant; the meeting itself isn't recorded. The ban never shipped (1.3).
- **For the post:** the rule's premise, that object types should be interfaces, is the TypeScript team's own first instinct, written down before aliases existed. Their reasons were extension, reopening and display.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-957.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-957-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-pr-957.json`

### 1.3 Four days later the ban was dropped as "a cure that's worse than the disease," and a contributor's objection anticipated the consistency rule: with two ways, half a team uses each, "This is of course why linters exist". VERIFIED (PRs #998 and #1025, 30 Oct–1 Nov 2014; spec.md at `f35ad6bd` and `2094f0fa`); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Type aliases and other changes in language specification_, microsoft/TypeScript PR #998 (30 Oct–1 Nov 2014), https://github.com/microsoft/TypeScript/pull/998 , comments https://github.com/microsoft/TypeScript/pull/998#issuecomment-61127303 , #issuecomment-61138597 , #issuecomment-61141094 , #issuecomment-61157349 , #issuecomment-61164546 , #issuecomment-61181156 , #issuecomment-61246535 , #issuecomment-61371184 ; Anders Hejlsberg, _Allow type aliases for object type literals_, PR #1025 (opened and merged 1 Nov 2014), https://github.com/microsoft/TypeScript/pull/1025 ; spec drafts https://github.com/microsoft/TypeScript/blob/f35ad6bd2c8fe29494960af3ef3a86dc16a242f6/doc/spec.md#3.9 and https://github.com/microsoft/TypeScript/blob/2094f0fab820a59070ff3af8c3ea912a92884261/doc/spec.md#3.9
- **What it says:**
  - The first spec draft (30 Oct 2014): "To ensure that named object types are not inadvertently introduced" as aliases for anonymous object type literals, "a type alias is not permitted to alias an object type literal".
  - A user (sparecycles) asked why the spec's own example `type Text = string | { text: string }` was allowed but `type Point = { x: number; y: number; }` was "explicitly disallowed by spec". Anders Hejlsberg listed the differences (open-ended, derivable, displayed by name) and said "We feel that the confusion caused by these differences are better avoided." Ryan Cavanaugh: "We didn't really like the carve-out for object types either", and the risk was that "It's likely that a lot of .d.ts authors won't understand the distinction" and would use `type` "without realizing they're making it a pain to use the type" in heritage clauses.
  - NoelAbrahams (a user) argued against two mechanisms at all: "we end up having half the people using one mechanism" "the other half the other" "in an endless death spiral"; "This is of course why linters exist", but better solved "at source".
  - Anders Hejlsberg, 1 Nov 2014: "I think we just have to accept the overlap", because an alias is exactly the type it names and object literal types overlap with interfaces; "there will always be multiple ways to write a particular type." "artificial restrictions seem like a cure that's worse than the disease". PR #1025 "removes the (artificial) restriction that type aliases can't reference object type literals"; the spec section was rewritten the same day to list the differences instead (1.4, 2.1).
- **Caveat:** NoelAbrahams is a user, not a team member; the "linters" line is an argument, not a prediction anyone tested.
- **For the post:** the overlap was accepted knowingly, and the problem it creates (two spellings in one codebase) was named in 2014 along with the tool that would end up policing it.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-998.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-998-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-1025.json`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@f35ad6bd2c`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@2094f0fab8`

### 1.4 TypeScript 1.4 (January 2015) shipped type aliases as pure names for types; an alias of an object type couldn't be named in `extends` or `implements`, couldn't merge, couldn't take type parameters, and was shown expanded. VERIFIED (1.4 release notes at `0821ab78`; spec at `v1.4`; test baseline at `v1.4`; announcement post 16 Jan 2015; tag containment); Vendor (Microsoft)

- **Citation:** TypeScript 1.4 release notes, microsoft/TypeScript-Website `packages/documentation/copy/en/release-notes/TypeScript 1.4.md` at `0821ab78`, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-1-4.html ; _Announcing TypeScript 1.4_, TypeScript blog, 16 Jan 2015 (attributed on the page to Luke Hoban), https://devblogs.microsoft.com/typescript/announcing-typescript-1-4/ ; _TypeScript Language Specification_ §3.9 at tag `v1.4`, https://github.com/microsoft/TypeScript/blob/v1.4/doc/spec.md#3.9 ; `tests/baselines/reference/typeAliasesForObjectTypes.errors.txt` at `v1.4`, https://github.com/microsoft/TypeScript/blob/v1.4/tests/baselines/reference/typeAliasesForObjectTypes.errors.txt ; GitHub release v1.4 published 20 Jan 2015
- **What it says:**
  - Release notes: "Type aliases are exactly the same as their original types;" "they are simply alternative names". The blog adds: "You can use these aliases to better document your code and aid readability."
  - Spec §3.9: "Writing a reference to a type alias has exactly the same effect" as writing the aliased type. An interface "always introduces a named object type"; an alias can name "any kind of type, including primitive types and union types." Rewriting an interface as an alias loses four things: "An interface can be named in an extends or implements clause," "An interface can have multiple merged declarations," "An interface can have type parameters," (each "but a type alias for an object type literal cannot.") and "a type alias is always expanded to its structural representation."
  - The compiler's test for exactly this (`typeAliasesForObjectTypes.ts`) at `v1.4` expects "An interface may only extend a class or another interface." (TS2312) for `interface I1 extends T1`, "A class may only implement another class or interface." (TS2422) for `class C1 implements T1`, "Duplicate identifier 'T2'." (TS2300) for two `type T2` declarations, and parse errors for `type T3<T> = { x: T }`.
  - The PR's head commit is in `v1.4` and not in `v1.3` (compare API).
- **Caveat:** the spec section is Anders Hejlsberg's (1.3); the blog post's byline is as the page shows it today.
- **For the post:** the starting point of the gap. Every one of the four limits but merging has since gone (1.5, 1.8, 1.14).
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_1.4@0821ab78.md`, `scratchpad/tvi-lit/A/text/devblog-announcing-typescript-1-4.txt`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@v1.4`, `scratchpad/tvi-lit/A/src/ts-repo/typeAliasesForObjectTypes.errors.txt@v1.4`, `scratchpad/tvi-lit/A/src/ts-repo/typeAliasesForObjectTypes.ts@v1.4`, `scratchpad/tvi-lit/A/check/pr-containment.txt`, `scratchpad/tvi-lit/A/check/ts-release-dates.txt`

### 1.5 TypeScript 1.6 (September 2015) made aliases generic and added intersection types, which gave aliases their own way to compose object types. VERIFIED (1.6 release notes at `0821ab78`; spec at `v1.8.10`); Vendor (Microsoft)

- **Citation:** TypeScript 1.6 release notes, TypeScript-Website at `0821ab78`, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-1-6.html ; Anders Hejlsberg, _Generic type aliases_, microsoft/TypeScript PR #3397 (opened 5 Jun 2015, merged 9 Jun 2015; head commit in `v1.6.2`, not in `v1.5.3`), https://github.com/microsoft/TypeScript/pull/3397 ; spec at `v1.8.10`
- **What it says:**
  - "With TypeScript 1.6, type aliases can be generic." and "TypeScript 1.6 introduces intersection types, the logical complement of union types."
  - PR #3397: "With this PR type aliases can be generic." Its example includes `interface TaggedPair<T> extends Pair<T>`, where `Pair<T>` aliases an interface instantiation, which an interface could already extend.
  - The spec at `v1.8.10` dropped the type-parameters bullet but kept the rest of §3.9 unchanged, including "generally preferred" (2.1).
- **Caveat:** extending an alias that resolves to an interface or class worked before 2.2; what 2.2 added was extending aliases of object type literals and intersections (1.8).
- **For the post:** from 1.6 on, `type B = A & { ... }` was the alias's answer to `interface B extends A`, and the two ways of composing started to behave differently (conflicts, display, caching; 2.6, 1.14).
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_1.6@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TypeScript-pr-3397.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-3397.json`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@v1.8.10`, `scratchpad/tvi-lit/A/check/pr-containment.txt`

### 1.6 TypeScript 2.0 (September 2016) let object literal types, including aliases of object type literals but not interfaces, satisfy index signatures implicitly; the design meeting flagged that this would make switching between alias and interface change behaviour. VERIFIED (PR #7029; design notes #7059; 2.0 release notes; tag containment); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Implicit index signatures_, microsoft/TypeScript PR #7029 (opened 11 Feb 2016, merged 16 Feb 2016), https://github.com/microsoft/TypeScript/pull/7029 , fixing #6041 (_Why does { foo: T } not satisfy { [key:string]: T }?_, MrHen, 10 Dec 2015), https://github.com/microsoft/TypeScript/issues/6041 ; Ryan Cavanaugh, _Design Meeting Notes, 2/12/2016_, issue #7059, https://github.com/microsoft/TypeScript/issues/7059 ; TypeScript 2.0 release notes (_Implicit index signatures_), https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-0.html
- **What it says:**
  - Release notes: "An object literal type is now assignable to a type with an index signature" "if all known properties in the object literal are assignable to that index signature".
  - The PR defines the scope: "an object literal type is the inferred type of an object literal" or "a type declared using an object type literal" with no call or construct signatures. Interfaces aren't object literal types, so they're left out.
  - Design notes: "Q: What's the difference between an interface and an object literal type?" "Interface types are always explicit"; "No one is complaining about that (yet?)". Then: "Concern: Switching from type alias to interface is going to have behavioral differences" and "We could include interfaces, but it's a trade-off with detecting errors". The other differences listed: inheritance and "Display (name vs anonymous type)".
  - The PR's head commit is in `v2.0.0-beta` and not in `v1.8.10`.
- **Caveat:** the 2016 notes don't mention declaration merging; that reason appears in 2017 (1.12).
- **For the post:** the one difference that makes the consistent-type-definitions fix change type checking was introduced knowingly, with this exact conversion named as the cost.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-pr-7029.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-7029.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-7059.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-6041.json`, `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_2.0@0821ab78.md`, `scratchpad/tvi-lit/A/check/pr-containment.txt`

### 1.7 Until TypeScript 2.0, hovers and errors showed an alias's structure, not its name; users switched declarations to get the display they wanted, in both directions. VERIFIED (issues #8440, May 2016, and #10217, Aug 2016); ANECDOTAL (users' accounts); Vendor (Microsoft)

- **Citation:** myitcv, _Type hint for expression of alias type shows "underlying" type_, microsoft/TypeScript #8440 (3 May 2016, closed 20 May 2016, label Design Limitation), https://github.com/microsoft/TypeScript/issues/8440 , comments by Anders Hejlsberg (https://github.com/microsoft/TypeScript/issues/8440#issuecomment-216586544) and Mohamed Hegazy (#issuecomment-220788367 , #issuecomment-220795127); wkrueger, _The type keyword, compiler errors and and editor messages_, #10217 (9 Aug 2016, closed 10 Aug 2016, label Fixed), https://github.com/microsoft/TypeScript/issues/10217 , Ryan Cavanaugh's reply https://github.com/microsoft/TypeScript/issues/10217#issuecomment-238611691
- **What it says:**
  - #8440 (alias `A = string` hovers as `string`). Anders Hejlsberg: "A type can only have one associated name". For `type Foo = {...}` "we could possibly associate the name with the anonymous type", but not for unions and intersections, which are shared by structure for performance. Mohamed Hegazy: "Type aliases are just aliases and not named types." and "'Design limitation' would be a better label."
  - In the same thread a user (malibuzios) had gone the other way, converting interfaces to aliases "just to get a more detailed information when hovered!"
  - #10217: the opener had moved back to `interface` because `type x =` "generates really verbose error messages (and VS code tooltips)". Ryan Cavanaugh: "This is actually happening in 2.0 already as part of some other work." The caveat: "you'll only see the alias when the alias declaration was the first time" "the compiler saw that type".
- **Caveat:** I didn't find the 2.0 PR that made the change. Issue #13095 (_Display the name of type alias in quick-info consistently_, Dec 2016, closed 2018, labels Suggestion and Too Complex) shows alias display stayed inconsistent for some forms after 2.0.
- **For the post:** the advice that interfaces give better error messages (2.2, 2.5) was literally true before 2.0 for plain object aliases. 1.14 checks what's left today.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-8440.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-8440-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-10217.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-10217-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-13095.json`

### 1.8 TypeScript 2.2 (February 2017) let interfaces extend, and classes implement, aliases of object types and intersections; the release notes don't mention it, but the compiler's own test baseline shows the two errors disappearing. VERIFIED (PR #13604; baselines at `v2.1.6` and `v2.2.1`; tag containment; tsc 6.0.3 run); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Allow deriving from object and intersection types_, microsoft/TypeScript PR #13604 (opened 20 Jan 2017, merged 21 Jan 2017), https://github.com/microsoft/TypeScript/pull/13604 ; `tests/baselines/reference/typeAliasesForObjectTypes.errors.txt` at `v2.1.6` and `v2.2.1`, https://github.com/microsoft/TypeScript/blob/v2.2.1/tests/baselines/reference/typeAliasesForObjectTypes.errors.txt ; Elephant-Vessel, _Suggestion: Allow classes to implement type aliases_, #11207 (28 Sep 2016, closed as Fixed 15 Jan 2020), https://github.com/microsoft/TypeScript/issues/11207 ; impworks, _Spec inconsistency for type aliases_, #17287 (19 Jul 2017), https://github.com/microsoft/TypeScript/issues/17287 , Daniel Rosenwasser's reply https://github.com/microsoft/TypeScript/issues/17287#issuecomment-316753334 ; my run, `check/cases/heritage/heritage.ts`
- **What it says:**
  - PR: "we permit classes and interfaces to derive from object types" "and intersections of object types". "Object-like types include named object literal types, function types, constructor types," arrays, tuples, mapped types and intersections; the examples include `interface I1 extends T1` where `type T1 = { a: number }`.
  - The PR's baseline diff removes "An interface may only extend a class or another interface." and "A class may only implement another class or interface." from `typeAliasesForObjectTypes`; "Duplicate identifier 'T2'." stays. The merge commit is in `v2.2-rc` and `v2.2.1`, not in `v2.1.6`.
  - The 2.2 release notes describe mixin classes and the `object` type but not this change.
  - Before it, Ryan Cavanaugh had accepted #11207: "I don't see any reason not to" (Sept 2016). After it, Daniel Rosenwasser on #17287 (July 2017): "if a type reference resolves to an object type," "then you can use it in an implements clause".
  - My run (tsc 6.0.3): `interface I1 extends ObjAlias` and `class C1 implements ObjAlias` compile; an alias of a union still fails with "An interface can only extend an object type" "or intersection of object types with statically known members" (TS2312) and the class equivalent (TS2422).
- **Caveat:** the old handbook dates this to version 2.7, which doesn't hold on the TypeScript side; see 2.2 for where that number came from.
- **For the post:** the claim that you can't extend a type alias has been false for anything `consistent-type-definitions` reports since February 2017. What an alias can't do is have its own `extends` clause; it composes with `&`.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-pr-13604.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-pr-13604-files.json`, `scratchpad/tvi-lit/A/check/pr-13604-typeAliasesForObjectTypes.diff.txt`, `scratchpad/tvi-lit/A/src/ts-repo/typeAliasesForObjectTypes.errors.txt@v2.1.6`, `scratchpad/tvi-lit/A/src/ts-repo/typeAliasesForObjectTypes.errors.txt@v2.2.1`, `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_2.2@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-11207-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-17287-comments.json`, `scratchpad/tvi-lit/A/check/tsc-6.0.3-heritage.out`, `scratchpad/tvi-lit/A/check/pr-containment.txt`

### 1.9 Until TypeScript 3.7 (November 2019), some recursive types could only be written with an interface; 3.7 let aliases reference themselves in more positions. VERIFIED (3.7 release notes at `0821ab78`; PR #33050 metadata); Vendor (Microsoft)

- **Citation:** TypeScript 3.7 release notes, _(More) Recursive Type Aliases_, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html ; Anders Hejlsberg, _Recursive type references_, microsoft/TypeScript PR #33050 (opened 23 Aug 2019, merged 25 Sep 2019, milestone TypeScript 3.7.0), https://github.com/microsoft/TypeScript/pull/33050
- **What it says:** aliases "had a limitation in how they could be 'recursively' referenced." In 3.6 `type ValueOrArray<T> = T | Array<ValueOrArray<T>>;` gave "error: Type alias 'ValueOrArray' circularly references itself." though users could write the same type "by introducing an interface" (`interface ArrayOfValueOrArray<T> extends Array<ValueOrArray<T>> {}`).
- **Caveat:** about recursion through generics like `Array<…>`; aliases of object type literals could always refer to themselves inside the literal (spec §3.9 in 1.4). I read only the PR's metadata.
- **For the post:** one of the last cases where an interface was required for something aliases now do.
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_3.7@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-33050.json`

### 1.10 TypeScript 4.2's _Smarter Type Alias Preservation_ (February 2021) is about unions, intersections and re-aliased generic instantiations; it didn't change how a plain `type X = { ... }` displays, though the handbook later dated the error-message difference to it on a contributor's say-so. VERIFIED (4.2 release notes; PRs #42149 and #42284; TypeScript-Website PR #1685); Vendor (Microsoft)

- **Citation:** TypeScript 4.2 release notes, _Smarter Type Alias Preservation_, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-2.html ; Anders Hejlsberg, _Preserve type aliases for union and intersection types_, PR #42149 (29 Dec 2020–9 Jan 2021), https://github.com/microsoft/TypeScript/pull/42149 , and _Support re-aliasing of type alias instantiations_, PR #42284 (11 Jan 2021), https://github.com/microsoft/TypeScript/pull/42284 ; DuncanWilder, _Update documentation around `type` error reporting_, microsoft/TypeScript-Website PR #1685 (17–22 Mar 2021, merged by Orta Therox), https://github.com/microsoft/TypeScript-Website/pull/1685
- **What it says:**
  - Release notes: TypeScript "has always used" "a set of rules and guesses for when to reuse type aliases"; the example is `BasicPrimitive | undefined` printing as `string | number | boolean | undefined` in 4.1. PR #42149: before it, "an alias associated with a union type was lost" when the union became part of another union. PR #42284: for instantiations of aliased object, mapped or conditional types, "re-aliasing of such types consistently adopts and displays the new type alias".
  - PR #1685 added the handbook bullet "Prior to TypeScript version 4.2, type alias names" may appear in error messages, "sometimes in place of the equivalent anonymous type". Its basis was a playground comparison: "It appears that since version 4.2.3 (at least) the error message is descriptive". Orta Therox merged it: "I was thinking about this lately and wondered about re-writing this sentence entirely."
  - The playground that bullet links (decoded in `check/everyday-playground-decoded.txt`) makes the opposite point for a plain object alias: "So this still refers to Lizard". Only a transformed type, `Omit<…>`, is shown by its structure.
- **Caveat:** I didn't run 4.1 to compare. 1.7 suggests plain object aliases were named in errors from 2.0; 4.2 mattered for unions and transformed types.
- **For the post:** if the post dates the display difference, date it to 2016 for plain aliases and 2021 for unions and re-aliases, and say the handbook's "4.2" came from a contributor's observation.
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_4.2@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-42149.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-42284.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-pr-1685.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-pr-1685-comments.json`, `scratchpad/tvi-lit/A/src/ts-website/everyday-history/Everyday_Types@2f4aff28b5.md`, `scratchpad/tvi-lit/A/check/everyday-playground-decoded.txt`

### 1.11 Declaration merging is the difference that remains: interfaces merge across declarations, modules and the global scope (which is how `declare global { interface Window { ... } }` extends lib.dom), while a second `type` of the same name is "Duplicate identifier". VERIFIED (handbook _Declaration Merging_ at `0821ab78`; lib.dom.d.ts 6.0.3); My check (local run)

- **Citation:** TypeScript Handbook, _Declaration Merging_, microsoft/TypeScript-Website `packages/documentation/copy/en/reference/Declaration Merging.md` at `0821ab78`, https://www.typescriptlang.org/docs/handbook/declaration-merging.html ; Handbook, _Everyday Types_ at `0821ab78`, https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces ; `typescript` 6.0.3 `lib/lib.dom.d.ts`; my runs on 13 Dec 2026, `check/cases/merging/`
- **What it says:**
  - Handbook: merging means "the compiler merges two separate declarations declared with the same name" into one definition; its table marks Interface and Type Alias as type-creating only, and only interfaces have a _Merging Interfaces_ section. Module augmentation merges "as if they were declared in the same file as the original", with the limit "You can't declare new top-level declarations in the augmentation" ("just patches to existing declarations"). "You can also add declarations to the global scope from inside a module", and "Global augmentations have the same behavior and limits as module augmentations."
  - Everyday Types: "a type cannot be re-opened to add new properties" "vs an interface which is always extendable."
  - lib.dom.d.ts declares `interface Window extends EventTarget, …` and `declare var Window`; the file has 1,520 `interface` declarations and 353 `type` declarations at the start of a line (`check/lib-dom-window-excerpt.txt`).
  - My runs (tsc 6.0.3, `--strict`): two `type Options` declarations give "Duplicate identifier 'Options'." twice; two `interface Settings` merge. `declare global { interface Window { myAppConfig: … } }` compiles and `window.myAppConfig` type-checks; the same as `type Window = {…}` gives "Duplicate identifier 'Window'." in the file and twice in lib.dom.d.ts. Augmenting `declare module "./lib" { interface PluginOptionsAlias { … } }` where `lib.ts` exports `type PluginOptionsAlias` gives "Duplicate identifier 'PluginOptionsAlias'." in both files.
- **Caveat:** the lib.dom counts are line-start greps, not a parse.
- **For the post:** converting `interface` to `type` breaks any augmentation of it, in the same project or downstream; converting `type` to `interface` opens it to merging: a second declaration of the same name in the same scope, a Duplicate identifier error while both are aliases, is merged silently once both are interfaces. An alias that compiles can't already share a name with an interface in its scope (the `type Window` run), so the risk is in later declarations, not in the conversion itself. The rules only convert alias to interface, so this is the risk that applies.
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/reference-Declaration_Merging@0821ab78.md`, `scratchpad/tvi-lit/A/src/ts-website/handbook-v2-Everyday_Types@0821ab78.md`, `scratchpad/tvi-lit/A/check/lib-dom-window-excerpt.txt`, `scratchpad/tvi-lit/A/check/tsc-6.0.3-cases.out`

### 1.12 The index-signature split is "by design": in 2017 Ryan Cavanaugh tied it to interfaces being open to augmentation, in 2021 to letting functions demand a declared index signature, and in 2022 closed the 91-comment issue as not planned. VERIFIED (issue #15300 with comments and events; #41518; #42825; #60677); ANECDOTAL (maintainer's account); Vendor (Microsoft); My check (local run)

- **Citation:** RafaelSalguero, _Index signature is missing in type (only on interfaces, not on type alias)_, microsoft/TypeScript #15300 (opened 21 Apr 2017 against 2.2.2; labels Suggestion, In Discussion; closed as not planned and locked 18 Nov 2022; 91 comments; 367 thumbs-up), https://github.com/microsoft/TypeScript/issues/15300 , Ryan Cavanaugh's comments https://github.com/microsoft/TypeScript/issues/15300#issuecomment-332366024 (26 Sep 2017) and https://github.com/microsoft/TypeScript/issues/15300#issuecomment-1320620897 (18 Nov 2022); zachrip, _Types fulfill an interface, but interfaces do not_, #41518 (Nov 2020, Working as Intended), https://github.com/microsoft/TypeScript/issues/41518#issuecomment-726371178 ; Seally, _Types declared as an "interface" do not extend Record<PropertyKey, unknown>_, #42825 (Feb 2021), https://github.com/microsoft/TypeScript/issues/42825#issuecomment-789242594 ; #60677 (Dec 2024, closed as duplicate), https://github.com/microsoft/TypeScript/issues/60677 ; my run, `check/cases/indexsig/indexsig.ts`
- **What it says:**
  - 2017: "Just to fill people in, this behavior is currently by design." "Because interfaces can be augmented by additional declarations but type aliases can't," "it's 'safer' (heavy quotes on that one)" to infer the signature for aliases.
  - 2020 (#41518): "Type aliases can implicitly fulfill an index signature" "but not interfaces (since they're subject to declaration merging)"; Daniel Rosenwasser pointed to the 2016 design notes (1.6).
  - 2021 (#42825), a different reason: making every object assignable to `Record<string, unknown>` drew "concern from users at the time" that there would be "no way to indicate that they only wanted to accept things" "with a declared index signature", since writing through such an alias means "you can trivially corrupt it through" an indexed write.
  - 2022: changing it "would honestly be an incredibly disruptive breaking change"; "interfaces should declare an explicit index signature if they intend to be indexed". The issue was closed (state reason not_planned) and locked.
  - Duplicates keep coming: on #60677 (Dec 2024, closed as a duplicate) a user, MartinJohns, linked the 2017 comment and wrote that `interface` and `type` "are not interchangeably."
  - My run (tsc 6.0.3, `--strict`): the alias assigns to `Record<string, unknown>` and to `{ [key: string]: string }`; the interface fails both with TS2322 and "Index signature for type 'string' is missing in type 'UserInterface'."
- **Caveat:** the three reasons are one maintainer's comments years apart, not a design document; the 2016 design notes (1.6) give a fourth framing (interfaces are "always explicit").
- **For the post:** the headline cost of the `type`→`interface` fix, with the team's own statement that it won't change. Converting a type that's passed to a `Record<string, …>` parameter turns a passing build into a failing one.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15300.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15300-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15300-events.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-41518-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-42825-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-60677.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-60677-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-7059.json`, `scratchpad/tvi-lit/A/check/tsc-6.0.3-cases.out`

### 1.13 An early recorded breakage from a lint rule's alias-to-interface advice is from April 2017: TSLint's `interface-over-type-literal` asked for an interface that then failed an index signature, and each project's side pointed at the other. VERIFIED (microsoft/TypeScript #15123; palantir/tslint #2662); ANECDOTAL (one user's report)

- **Citation:** letorbi, _Invalid "Use an interface instead of a type literal" warning?_, microsoft/TypeScript #15123 (11 Apr 2017, closed same day, label External), https://github.com/microsoft/TypeScript/issues/15123 ; letorbi, _"Use an interface instead of a type literal" warning even though type cannot be replaced by interface_, palantir/tslint #2662 (2 May 2017, closed same day), https://github.com/palantir/tslint/issues/2662
- **What it says:**
  - The user's expectation: if the warning fires, "I should be able to replace the type literal by an interface" "without causing an error". Replacing `type TFoo` with `interface IFoo` broke `interface ITestC extends IParent`, whose `foo` was typed by an interface with a string index signature: "Index signature is missing in type 'IFoo'".
  - Ryan Cavanaugh: "Indeed this is from TSLint." In TSLint, ajafff (listed on the issue as a contributor): "The interface and the type literal should be handled the same", "I would consider this a bug in typescript, not in tslint.", pointing to #15300, opened eleven days earlier.
- **Caveat:** one report (TSLint 4.5.1, TypeScript 2.2.1); whether the rule had an autofix then isn't shown, and the rule's own history belongs to whoever covers the rules. I didn't search for earlier reports.
- **For the post:** the conversion trap reproduced in 9.7 and 7.17 was hit in the wild within months of the rule existing, and nobody owned it.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15123.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15123-comments.json`, `scratchpad/tvi-lit/A/src/gh/tslint-issue-2662.json`, `scratchpad/tvi-lit/A/src/gh/tslint-issue-2662-comments.json`

### 1.14 In TypeScript 6.0.3 a plain object alias and the equivalent interface display the same way almost everywhere; the differences left are the hover on the declaration itself, re-aliases, and composed types, where an intersection's error names its anonymous part. My check (local run); VERIFIED (5.9 release notes; #38040)

- **Citation:** my runs on 13 Dec 2026 with the TypeScript 6.0.3 language service (`check/quickinfo.mjs`, which calls `getQuickInfoAtPosition` and prints diagnostics with related information) and `tsc --declaration`; cases `check/cases/display/` (including the handbook's playground example and Orta Therox's playground example verbatim) and `check/cases/declemit/`; TypeScript 5.9 release notes, _Expandable Hovers (Preview)_, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-9.html ; mjsarfatti, _Intellisense should show internals of an interface declaration on hover_, #38040 (Apr 2020, closed 25 Apr 2025 as fixed by #61492), https://github.com/microsoft/TypeScript/issues/38040
- **What it says:**
  - Same display: `const pa: PointAlias` / `const pi: PointInterface`; `function fa(p: PointAlias): PointAlias`; `Partial<PointAlias>`, `Readonly<PointAlias>`, `BoxA<string>` all keep the alias name. Errors name both the same way ("Type 'Point3Alias' is not assignable to type 'string'."; related info "The expected type comes from property 'y' which is declared here on type 'PointAlias'"). The handbook's playground (Mammal, Lizard, `Omit`-based Arachnid) names all three in related information. Declaration emit keeps both names (`declemit.d.ts`).
  - Different: hovering the declaration shows `type PointAlias = { x: number; y: number; }` but only `interface PointInterface`. A non-generic re-alias (`type AliasOfAlias = PointAlias`) displays as `PointAlias` at use sites and expands on its own hover. A spread (`{ ...pa }`) loses the name for both.
  - Composition: for `const a5: Point3Alias = { x: 1, y: 2 }` (an alias of `PointAlias & { z: number }`) the error's first line names `Point3Alias`, but the missing property is reported as "required in type '{ z: number; }'."; the interface that `extends` gets one line naming it: "but required in type 'Point3Interface'." Orta Therox's playground example gives the same shape: `Chicken` is missing `nocturnal` "but required in type '{ nocturnal: true; }'."
  - Hover detail went the other way for interfaces: Ryan Cavanaugh (2020) saw "many more open questions around how to display an interface vs a type alias"; 5.9 "is now previewing a feature called expandable hovers".
- **Caveat:** small hand-written cases, one TypeScript version, not a survey of error messages. I didn't run TypeScript 7 (`bun check`) here.
- **For the post:** for the shapes `consistent-type-definitions` reports, the display argument is mostly gone; it survives for intersections, which the rule doesn't touch.
- **Text:** `scratchpad/tvi-lit/A/check/quickinfo-6.0.3.out`, `scratchpad/tvi-lit/A/check/tsc-6.0.3-cases.out`, `scratchpad/tvi-lit/A/check/declemit-out/declemit.d.ts`, `scratchpad/tvi-lit/A/src/ts-website/release-notes-TypeScript_5.9@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-38040.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-38040-comments.json`

---

## 2. What the TypeScript team has advised, and when

### 2.1 The language specification said from 1.4 (written November 2014) that interfaces "are generally preferred to type aliases", and kept saying it, with the stale `extends`/`implements` reason, until the spec was archived in 2020. VERIFIED (spec.md at `2094f0fa`, `v1.4`, `v1.8.10`; spec-ARCHIVED.md at `30cb2043`; #17287); Vendor (Microsoft)

- **Citation:** _TypeScript Language Specification_ §3.9/§3.10, microsoft/TypeScript `doc/spec.md` at `2094f0fa` (1 Nov 2014), `v1.4` and `v1.8.10`, and `doc/spec-ARCHIVED.md` (Version 1.8, January 2016) at `30cb20434a6b117e007a4959b2a7c16489f86069` (Nathan Shively-Sanders, _Mark spec files as archived_, #40373, 4 Sep 2020), https://github.com/microsoft/TypeScript/blob/30cb20434a6b117e007a4959b2a7c16489f86069/doc/spec-ARCHIVED.md ; the `doc` folder was removed on 5 Jan 2023 (Jake Bailey, #51791); impworks, _Spec inconsistency for type aliases_, #17287, Ryan Cavanaugh's closing comment https://github.com/microsoft/TypeScript/issues/17287#issuecomment-661287771
- **What it says:**
  - "Interface types have many similarities to type aliases for object type literals," "but since interface types offer more capabilities they are generally preferred to type aliases". The capabilities are the four in 1.4.
  - The sentence and the `extends`/`implements` bullet are unchanged in the archived 1.8 spec. In 2017 a user pointed out the bullet was wrong after 2.2 (1.8); in 2020 Ryan Cavanaugh closed it: "The spec is now an 'archived' artifact" "we won't be tracking defects against it anymore."
- **Caveat:** the spec wasn't updated after 1.8 for anything, so its staleness here isn't a choice about aliases.
- **For the post:** the earliest written advice to prefer interfaces is the spec's, and its reasons were capabilities aliases have since gained, except merging.
- **Text:** `scratchpad/tvi-lit/A/src/ts-spec/spec.md@2094f0fab8`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@v1.4`, `scratchpad/tvi-lit/A/src/ts-spec/spec.md@v1.8.10`, `scratchpad/tvi-lit/A/src/ts-spec/spec-ARCHIVED.md@30cb20434a`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-17287.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-17287-comments.json`

### 2.2 The old handbook told readers to "always use an interface over a type alias if possible" from October 2015 to 2020; its reasons (aliases can't be extended, aren't named in errors) went stale in 2016–2017, and a 2019 patch dating extension to "version 2.7" had no source. VERIFIED (microsoft/TypeScript-Handbook `pages/Advanced Types.md` at five commits; PR #1057; #28980; #39355); Vendor (Microsoft)

- **Citation:** microsoft/TypeScript-Handbook (archived), `pages/Advanced Types.md`, section _Interfaces vs. Type Aliases_: Daniel Rosenwasser, _Documented type aliases, union types._ (commit `4dadd446`, 13 Oct 2015), https://github.com/microsoft/TypeScript-Handbook/blob/4dadd44620b876049257bf978e10f94e62d18b02/pages/Advanced%20Types.md ; Daniel Rosenwasser, _Addressed feedback._ (`05e33ddd`, 4 Dec 2015); Nathan Shively-Sanders, _Document discriminated unions_ (`939650d3`, 27 Jun 2016) and follow-ups to Daniel Rosenwasser's `e5dd67e9` (11 Jul 2016), https://github.com/microsoft/TypeScript-Handbook/blob/e5dd67e932ae1058f2d3bce1e8888002059f46ee/pages/Advanced%20Types.md ; cryptoB0T (commit author name Brian), _update interface vs type aliases docs, to include features supported …_, TypeScript-Handbook PR #1057 (1–10 Jul 2019, merged by Orta Therox), https://github.com/microsoft/TypeScript-Handbook/pull/1057 ; final text at `543d2dff`, https://github.com/microsoft/TypeScript-Handbook/blob/543d2dff18ef2a081fba88753931142ffe887a1e/pages/Advanced%20Types.md#interfaces-vs-type-aliases ; carnesen, _Docs: Advanced Types section 'Interfaces vs. Type Aliases' is contradictory_, microsoft/TypeScript #28980 (12 Dec 2018, still open), https://github.com/microsoft/TypeScript/issues/28980 ; shockw4ver, _Type Aliases doesn't act as handbook said_, #39355 (Jul 2020), https://github.com/microsoft/TypeScript/issues/39355
- **What it says:**
  - Oct 2015: "type aliases cannot be extended or implemented from (nor can they extend/implement)." "Because you should usually try to leave your types open to extension," "you should always use an interface over a type alias if possible." Unions and tuples are the exception: there, "type aliases are usually the way to go."
  - Dec 2015: the reason became the open/closed principle: "an ideal property of software is being open to extension" (linked to Wikipedia's _Open/closed principle_).
  - June–July 2016 (Nathan Shively-Sanders, edited by Daniel Rosenwasser): a new first difference, "Type aliases don't create a new name" "for instance, error messages won't use the alias name", with `aliased(arg: Alias): Alias` said to hover as an object literal type. The `extends`/`implements` point became "A second more important difference".
  - July 2019 (PR #1057): "As of version 2.7, type aliases can be extended" by intersection. The PR body says "as this is supported since 2.7"; Orta Therox, reviewing, wrote "I couldn't find anything about this feature" in the release notes, "I also was a little stumped", updated the PR with an example, and merged it. The "always use an interface" sentence stayed.
  - Users reported the contradictions: #28980 (2018) on "create a new name" vs "don't create a new name"; a 2019 comment there: "This part of docs is a great candidate to update after 3 years." #39355 (2020): the hover example no longer showed an object literal. Orta Therox: it "will only show the literal when you hover over the type specifically". Ryan Cavanaugh closed it in 2024: "This page has been rewritten".
- **Caveat:** the old handbook is archived; its text now lives on as the website's deprecated reference page (2.3).
- **For the post:** a clean example of advice outliving its reasons. By the time it was rewritten (2020), the extension reason had been false for three years and the display reason for four.
- **Text:** `scratchpad/tvi-lit/A/src/ts-handbook/Advanced_Types.md@4dadd44620.md`, `scratchpad/tvi-lit/A/src/ts-handbook/Advanced_Types.md@05e33ddde1.md`, `scratchpad/tvi-lit/A/src/ts-handbook/Advanced_Types.md@e5dd67e932.md`, `scratchpad/tvi-lit/A/src/ts-handbook/Advanced_Types.md@e990b43bed.md`, `scratchpad/tvi-lit/A/src/ts-handbook/Advanced_Types.md@543d2dff18.md`, `scratchpad/tvi-lit/A/src/gh/TS-Handbook-pr-1057.json`, `scratchpad/tvi-lit/A/src/gh/TS-Handbook-pr-1057-comments.json`, `scratchpad/tvi-lit/A/src/gh/TS-Handbook-commits-Advanced-Types.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-28980.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-28980-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-39355.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-39355-comments.json`

### 2.3 In August 2020 Orta Therox rewrote the old page's case for interfaces after a user said it contradicted itself; that page, now deprecated, still says "we recommend using an interface over a type alias when possible". VERIFIED (TypeScript-Website #697; commits `2d15a3ed`, `6d30d461`; reference page at `0821ab78`); Vendor (Microsoft)

- **Citation:** daprahamian, _Docs: Type Alias vs. Interface guidance seems outdated_, microsoft/TypeScript-Website #697 (23 Jun 2020, closed 3 Aug 2020), https://github.com/microsoft/TypeScript-Website/issues/697 ; Orta Therox, _Does a twoslash run over advanced types_ (commit `2d15a3ed`, 1 Aug 2020) and _Take a better stab at types vs interfaces - #679_ (commit `6d30d461`, 3 Aug 2020), https://github.com/microsoft/TypeScript-Website/commit/6d30d46103fc90aefd94fd9b5fc18b882f054bfa ; TypeScript-Website `packages/documentation/copy/en/reference/Advanced Types.md` at `0821ab78` (front matter `deprecated_by: /docs/handbook/2/types-from-types.html`), https://www.typescriptlang.org/docs/handbook/advanced-types.html
- **What it says:**
  - #697: the "As of version 2.7" paragraph "seems to contradict the next paragraph", since it implies aliases are open to extension too. Orta Therox: "Agree, this isn't a great way to pitch it", pointing to the playground example (2.5).
  - 1 Aug 2020: the display and 2.7 paragraphs were replaced with "Almost all features of an 'interface' are available in 'type'," the key distinction being reopening, and a side-by-side table (extending vs intersections; reopening vs "Duplicate identifier 'Window'.").
  - 3 Aug 2020, a minute before Orta Therox closed #697: "you should always use an interface" became "Because an interface more closely maps how JavaScript objects work" by being open to extension, "we recommend using an interface over a type alias when possible." (The commit message cites #679, apparently meaning #697; #679 is an unrelated link fix.)
  - The page is deprecated; its front matter sends the `interfaces-vs-type-aliases` anchor to the new handbook's section (2.4).
- **Caveat:** that #679 means #697 is my inference from the dates and content.
- **For the post:** the recommendation survived the rewrite with a new reason (how JavaScript objects work), the old reason having gone.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TS-Website-issue-697.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-issue-697-comments.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-issue-697-events.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-commit-6d30d461.json`, `scratchpad/tvi-lit/A/src/ts-website/copy-en-Advanced_Types@2d15a3ed.md`, `scratchpad/tvi-lit/A/src/ts-website/copy-en-Advanced_Types@30c1b3c7.md`, `scratchpad/tvi-lit/A/src/ts-website/reference-Advanced_Types@6d30d461.md`, `scratchpad/tvi-lit/A/src/ts-website/reference-Advanced_Types@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TS-Website-issue-679.json`

### 2.4 The current handbook, drafted by Ryan Cavanaugh in 2018–2019, says to choose "based on personal preference"; the heuristic "use 'interface' until you need to use features from 'type'" was added in December 2020, and the performance bullet by a contributor in 2024. VERIFIED (TypeScript-New-Handbook at `5130fe2c`, `d3f8e3c7`; all 61 versions of Everyday Types in TypeScript-Website; PRs #1393, #1685, #3087); Vendor (Microsoft)

- **Citation:** Ryan Cavanaugh, microsoft/TypeScript-New-Handbook (archived), `Everyday Types.md`, commits `5130fe2c` (_Work work_, 27 Nov 2018) and `d3f8e3c7` (_wip_, 7 Feb 2019), https://github.com/microsoft/TypeScript-New-Handbook/blob/d3f8e3c742e0e2d2b6dc2b10236ba45cea7e93c0/Everyday%20Types.md ; TypeScript-Website `packages/documentation/copy/en/handbook-v2/Everyday Types.md`: added by Orta Therox in `eb8258a3` (_WIP on migrating the v2 handbook_, 19 Aug 2020); heuristic added in `00e2ad8a` (PR #1393, _Minor docs tweaks_, Orta Therox, 3 Dec 2020), https://github.com/microsoft/TypeScript-Website/pull/1393 ; table and "key distinction" moved in by `9e5fdb1e` (4 Mar 2021, _Move the V2 handbook to be the maiun handbook_); 4.2 bullet by PR #1685 (Mar 2021; 1.10); performance bullet by btoo, PR #3087 (26 Apr–5 Jun 2024, merged by Jake Bailey), https://github.com/microsoft/TypeScript-Website/pull/3087 ; current text at `0821ab78`, https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces
- **What it says:**
  - Ryan Cavanaugh's first draft (Nov 2018): "in many cases you can choose between them freely". The differences listed: "Classes can implement interfaces, but not type aliases", interfaces may be extended but not aliases, aliases don't merge, interfaces only declare object types, and display. The conclusion: "you can choose based on personal preference, and TypeScript will tell you" "if it needs something to be the other kind of name."
  - Feb 2019: the `implements` bullet was dropped (false since 2.2; 1.8); the `extend` bullet stayed until 8 Oct 2020.
  - 3 Dec 2020, Orta Therox appended: "If you would like a heuristic," "use 'interface' until you need to use features from 'type'."
  - Mar 2021: "Almost all features of an 'interface' are available in 'type'," with reopening as "the key distinction". Bullets today: the pre-4.2 error-message note; aliases "may not participate" in merging; interfaces only "declare the shapes of objects, not rename primitives"; interface names appear "in their original form" "but only when they are used by name"; and since June 2024, "Using interfaces with 'extends'" "can often be more performant for the compiler" "than type aliases with intersections", linking the Performance wiki (2.6). PR #3087's body links a comment on TypeScript-Website PR #3076.
- **Caveat:** the heuristic's commit is in a PR with an empty description; no recorded rationale. The 2024 bullet is about intersections vs `extends`, not about plain object aliases.
- **For the post:** the official advice today is a soft default ("personal preference", then a heuristic), not a rule. `consistent-type-definitions` at its default turns the heuristic into an error.
- **Text:** `scratchpad/tvi-lit/A/src/ts-handbook/New-Handbook-Everyday_Types@5130fe2ca1.md`, `scratchpad/tvi-lit/A/src/ts-handbook/New-Handbook-Everyday_Types@d3f8e3c742.md`, `scratchpad/tvi-lit/A/src/ts-handbook/New-Handbook-Everyday_Types@94990b3a05.md`, `scratchpad/tvi-lit/A/src/ts-website/everyday-history/Everyday_Types@eb8258a394.md`, `scratchpad/tvi-lit/A/src/ts-website/everyday-history/Everyday_Types@00e2ad8a4d.md`, `scratchpad/tvi-lit/A/src/ts-website/everyday-history/Everyday_Types@9e5fdb1efe.md`, `scratchpad/tvi-lit/A/src/ts-website/everyday-history/Everyday_Types@fe2e4741ab.md`, `scratchpad/tvi-lit/A/src/ts-website/handbook-v2-Everyday_Types@0821ab78.md`, `scratchpad/tvi-lit/A/src/gh/TS-Website-commits-Everyday-Types.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-pr-1393.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-pr-3087.json`

### 2.5 The website's playground example _Types vs Interfaces_ (Orta Therox, in the repo since October 2019) recommends interfaces for better error messages and says public types are "a better call" as interfaces; its own error-message example uses an intersection. VERIFIED (playground example at `0821ab78` and `f3e5f706`; commit history); My check (local run); Vendor (Microsoft)

- **Citation:** Orta Therox, `packages/playground-examples/copy/en/TypeScript/Language Extensions/Types vs Interfaces.ts`, microsoft/TypeScript-Website at `0821ab78` (first added as `packages/examples/en/…` in commit `66f17ad4`, 6 Oct 2019), https://github.com/microsoft/TypeScript-Website/blob/0821ab78cc011279042ca1028767db6f50d80be9/packages/playground-examples/copy/en/TypeScript/Language%20Extensions/Types%20vs%20Interfaces.ts ; my run of the file verbatim (`check/cases/display/playground-types-vs-interfaces.ts`)
- **What it says:**
  - "That said, we recommend you use interfaces over type" aliases. "Specifically, because you will get better error" messages, with `owl = chicken; chicken = owl;` as the demonstration, where `Owl` is `{ nocturnal: true } & BirdType`.
  - "interfaces are open and type aliases are closed."; for publicly exposed "types, it's a better call to make them an interface."
  - It also says both "support extending other interfaces and types", and links a Stack Overflow answer as the place for edge cases.
  - My run: the alias side's error names the anonymous intersection member ('{ nocturnal: true; }'); the interface side lists the missing properties against `Chicken`. A plain object alias wasn't part of the demonstration.
- **Caveat:** a playground sample, not the handbook. Later commits moved the file twice (Dec 2019, Jan 2020) and fixed a typo (Feb 2021).
- **For the post:** the error-message claim as the team's site made it in 2019, and why it holds for intersections rather than for `type X = { … }`.
- **Text:** `scratchpad/tvi-lit/A/src/ts-website/playground-Types_vs_Interfaces@0821ab78.ts`, `scratchpad/tvi-lit/A/src/ts-website/playground-Types_vs_Interfaces@f3e5f706.ts`, `scratchpad/tvi-lit/A/src/gh/TS-Website-commits-playground-Types-vs-Interfaces-older.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-commits-playground-Types-vs-Interfaces-old.json`, `scratchpad/tvi-lit/A/src/gh/TS-Website-commits-playground-Types-vs-Interfaces.json`, `scratchpad/tvi-lit/A/check/quickinfo-6.0.3.out`, `scratchpad/tvi-lit/A/check/tsc-6.0.3-cases.out`

### 2.6 The team's performance advice (Daniel Rosenwasser, wiki, July 2020, reworded November 2020) is about intersections versus `extends`, and opens by saying a simple object alias behaves "very similarly" to an interface. VERIFIED (TypeScript wiki `Performance.md` at `33935f52`, `1d5ca000`, `865943bd`); Vendor (Microsoft)

- **Citation:** Daniel Rosenwasser, _Performance_, microsoft/TypeScript wiki: _Using Interfaces Over Intersections_ added in revision `33935f52` (27 Jul 2020), rewritten as _Preferring Interfaces Over Intersections_ in `1d5ca000` (25 Nov 2020), unchanged at `865943bd` (10 Dec 2026); revisions https://github.com/microsoft/TypeScript/wiki/Performance/33935f52da621ca766107da59e2780a957566fca and https://github.com/microsoft/TypeScript/wiki/Performance/1d5ca0002be7173b1419bee8b4a16cf7cd837cda ; current page https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections (last edited 20 Feb 2026; the section is unchanged since `1d5ca000`)
- **What it says:**
  - July 2020: "a simple type alias to an object type acts very similarly to an interface"; "However, interfaces typically have better properties in type display", and once you compose types, "interfaces create a single flat object type that detects property conflicts." The same version already says intersections check every constituent and that relationships between interfaces "are also cached". The example replaces `type Foo = Bar & Baz & { … }` with `interface Foo extends Bar, Baz { … }`.
  - Nov 2020 (current): adds that intersections "just recursively merge properties, and in some cases produce" `never`, and that "Interfaces also display consistently better," because aliases to intersections "can't be displayed in part of other intersections." Conclusion: "extending types with" `interface`s/`extends` "is suggested over creating intersection types."
  - The page's first version (8 Oct 2019) had no such section.
- **Caveat:** dated here only; whether it holds is for the performance section. It is the source the handbook's 2024 bullet links (2.4).
- **For the post:** the team's performance advice doesn't cover `type X = { … }` versus `interface X { … }`, which is all `consistent-type-definitions` changes.
- **Text:** `scratchpad/tvi-lit/A/src/ts-wiki/Performance.md@33935f52da.md`, `scratchpad/tvi-lit/A/src/ts-wiki/Performance.md@1d5ca0002b.md`, `scratchpad/tvi-lit/A/src/ts-wiki/Performance.md@865943bd72.md`, `scratchpad/tvi-lit/A/src/ts-wiki/Performance.md@8065c7dd34.md`

### 2.7 Individual team members have stated preferences, not rules: Daniel Rosenwasser prefers interfaces for object types (2019), and Ryan Cavanaugh called a user's split (aliases internal, interfaces public) not a bad rule of thumb (2017). ANECDOTAL (maintainers' comments); Vendor (Microsoft)

- **Citation:** Daniel Rosenwasser, _Refactoring: Extract to interface_, microsoft/TypeScript #31640 (opened 29 May 2019, closed 28 Aug 2019), https://github.com/microsoft/TypeScript/issues/31640 ; Ryan Cavanaugh on #15300, 27 Sep 2017, https://github.com/microsoft/TypeScript/issues/15300#issuecomment-332591177 ; Anders Hejlsberg on #957, 25 Oct 2014 (1.2)
- **What it says:**
  - Daniel Rosenwasser, asking for an "Extract to interface" refactoring next to "extract to type alias": "a lot of people (myself included) prefer" interfaces "for object types rather than type aliases."
  - On #15300 a user asked whether to "use 'type' for internal interfaces since I don't need augmentation" and interfaces for external ones. Ryan Cavanaugh: there are other differences, "an interface but not a type alias" can be extended, so "it's not quite that simple, but" "as rules of thumb go it's not a bad one."
  - Anders Hejlsberg (2014), for contrast: semantically "there is no difference" for the same object type (1.2).
- **Caveat:** single comments, years apart. Ryan Cavanaugh's remark that you can extend an interface but not an alias came seven months after 2.2 let interfaces extend object aliases (1.8); it may mean that an alias can't have an `extends` clause of its own.
- **For the post:** the team's members disagree mildly and say so as preference; none of them asks for enforcement.
- **Text:** `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-31640.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-31640-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-15300-comments.json`, `scratchpad/tvi-lit/A/src/gh/TypeScript-issue-957-comments.json`

### 2.8 The TypeScript FAQ has no entry on choosing between interface and type alias, and its index-signature entry dates the fix to 1.8, a release too early. VERIFIED (wiki FAQ at `865943bd`; PR #7029 containment); negative finding

- **Citation:** microsoft/TypeScript wiki, _FAQ_, revision `865943bd722663a70c25331ee101c0a0d2e603c5` (10 Dec 2026), https://github.com/microsoft/TypeScript/wiki/FAQ/3ae7e652507d8877bb41c3906d70a4c17fdbd87e (the page's latest revision in the wiki at `865943bd`) ; the "1.8 and later" sentence added by Agustin Chiappe (wiki commit `95294e4b`, 24 Apr 2017); TypeScript Handbook, _Do's and Don'ts_ at `0821ab78`, https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html
- **What it says:**
  - FAQ headings on interfaces cover empty interfaces, run-time checks, `declare class` vs `interface`, interfaces extending classes and generic inference; on aliases only _Can I make a type alias nominal?_. None on choosing.
  - _Why am I getting an error about a missing index signature?_ opens "This isn't now an error in TypeScript 1.8 and later." and then explains the pre-2.0 contextual-typing rule that PR #7029 removed. #7029's head commit isn't in `v1.8.10` and is in `v2.0.0-beta` (1.6).
  - Do's and Don'ts (declaration files) says nothing about interface vs alias.
- **Caveat:** absence checked by headings and greps for "alias" and "interface".
- **For the post:** if the post wants the team's view, it's in the handbook section (2.4), not the FAQ.
- **Text:** `scratchpad/tvi-lit/A/src/ts-wiki/FAQ.md@865943bd72.md`, `scratchpad/tvi-lit/A/src/ts-website/declaration-files-Dos_and_Donts@0821ab78.md`, `scratchpad/tvi-lit/A/check/pr-containment.txt`

---

## 3. The performance argument

### 3.1 The wiki's performance advice compares `interface ... extends` with `&` intersections; of a plain object alias it says only that it acts "very similarly" to an interface. VERIFIED (TypeScript wiki `Performance.md` at `e966c639`, 20 Feb 2026); Vendor (Microsoft)

- **Citation:** TypeScript team, _Performance_ (TypeScript wiki), section _Preferring Interfaces Over Intersections_ under _Writing Easy-to-Compile Code_, https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections ; revision https://github.com/microsoft/TypeScript/wiki/Performance/e966c639821ca19aa261bfee35367e92be653d7c ; wiki git repository https://github.com/microsoft/TypeScript.wiki.git
- **What it says:**
  - The part opens: "Note that the following is not a bullet-proof set of rules."
  - The section starts with `interface Foo { prop: string }` beside `type Bar = { prop: string };` and says "a simple type alias to an object type acts very similarly to an interface". Composition is where it splits them: "and that's when the differences start to matter".
  - Its five points are all about `extends` against `&`: "Interfaces create a single flat object type that detects property conflicts"; intersections "just recursively merge properties" and can produce `never`; "Interfaces also display consistently better"; "Type relationships between interfaces are also cached" "as opposed to intersection types as a whole"; and against a target intersection "every constituent is checked before checking against the" flattened type.
  - The fix it shows turns `type Foo = Bar & Baz & { someProp: string; }` into `interface Foo extends Bar, Baz { someProp: string; }`.
  - A note added at the top on 20 Feb 2026 points to the Go port and says readers should "still use resources on this page to investigate issues with speed", while the native previews are "often up to 10x faster".
- **Caveat:** The page gives no numbers. It never claims a plain object alias is slower than an interface; the only speed claims are about intersections.
- **For the post:** The case `consistent-type-definitions` converts is the one the wiki calls very similar; the case its advice is about, an intersection, is left alone by both rules. The rules can't be justified by this section.
- **Text:** `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@e966c639.md`

### 3.2 The section was written in July 2020 by Daniel Rosenwasser and took its current wording in November 2020; its caching sentence predates the compiler changes in 3.3. VERIFIED (wiki git history, `git log --follow Performance.md`)

- **Citation:** microsoft/TypeScript.wiki git history of `Performance.md`: `8065c7d` (8 Oct 2019), `33935f52` (27 Jul 2020), `af711415` and `debc9f7f` (9 Sep 2020), `1d5ca000` (25 Nov 2020), `c89d84bd` (13 Sep 2022), `e966c639` (20 Feb 2026), https://github.com/microsoft/TypeScript.wiki.git
- **What it says:**
  - The page began on 8 Oct 2019 (Daniel Rosenwasser, "Initial write-up of performance best practices.").
  - `33935f52` (Daniel Rosenwasser, 27 Jul 2020) added a top-level section headed _Using Interfaces Over Intersections_. Its words then: interfaces "typically have better properties in type display"; intersections are where "every constituent is checked before checking against the effective type"; and "Type relationships between interfaces are also cached, as opposed to intersection types." The plain-alias sentence and example were already there.
  - Andrew Casey's commits of 9 Sep 2020 moved it under a new heading _Avoiding Anti-Patterns_ (`af711415`), then renamed that _Writing Easy-to-Compile Code_ and the section _Preferring Interfaces Over Intersections_ (`debc9f7f`).
  - `1d5ca000` (Daniel Rosenwasser, 25 Nov 2020) rewrote it to today's text, adding "as a whole", the `never` point and the display point.
  - The section's text hasn't changed since 25 Nov 2020; the page's last edit (`e966c639`) only added the TypeScript 7 note.
- **Caveat:** Wiki commit messages are mostly "Updated Performance (markdown)", so no reasoning is recorded. Author names only; emails redacted from the saved patch.
- **For the post:** The caching claim dates from mid-2020, before TypeScript 4.2 and 4.5 changed how intersection relations are cached (3.3).
- **Text:** `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@33935f52.md`, `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@1d5ca00.md`, `scratchpad/tvi-lit/B/src/ts-wiki-Performance-history.patch`

### 3.3 Since TypeScript 4.5, relations involving intersections are cached like any other; only small unions skip the cache, in 6.0 and in the TypeScript 7 Go checker. VERIFIED (PRs #37910, #46523, #46528, merge commits checked against release tags); Vendor (Microsoft); My check (TypeScript 6.0.3 lib and Go source at `9cb19ed1`)

- **Citation:** Anders Hejlsberg, _Cache complex union and intersection relations_, microsoft/TypeScript#37910 (opened 11 Apr 2020, merged 5 Jan 2021), https://github.com/microsoft/TypeScript/pull/37910 ; Anders Hejlsberg, _Always cache relations involving intersection types_, #46523 (merged 26 Oct 2021, fixes #46500), https://github.com/microsoft/TypeScript/pull/46523 ; experiment #46528, https://github.com/microsoft/TypeScript/pull/46528 ; `tsc/internal/checker/relater.go` at https://github.com/microsoft/TypeScript/blob/9cb19ed126c7a88004cb64ef52b2ecbf26f56b42/tsc/internal/checker/relater.go
- **What it says:**
  - #37910 "introduces caching for complex union and intersection relations", those with "a combined number of constituents of at least 4"; it "improves check time for our" union-heavy test code base "by about 12%". Its merge commit is in v4.2.2 and not in v4.1.5.
  - #46523 caches every relation involving an intersection. It fixed a 4.5 regression (#46500, an "excessively deep" instantiation error). On the broader experiment (#46528, closed unmerged), Hejlsberg wrote: "I'm going to be conservative and keep the non-caching behavior for small unions." The merge commit is in v4.5.2.
  - My check, TypeScript 6.0.3 `lib/typescript.js`: in `isRelatedTo`, every relation where either side is a structured type goes to `recursiveTypeRelatedTo`, which looks the pair up in the relation cache, unless `skipCaching` holds; `skipCaching` (line 69872) is true only when one side is a union of fewer than four types. An intersection is never skipped.
  - My check, Go checker at `9cb19ed1`: `relater.go` line 2809 has the same `skipCaching` condition (`len(source.Types()) < 4` for unions only).
- **Caveat:** This is about caching relation results. The wiki's other points (an intersection's constituents are checked before the flattened type, property merging, display) aren't addressed by these PRs, and reading code isn't a measurement; whether intersections still cost more is for the corpus harness.
- **For the post:** The wiki's caching contrast was true when written and stopped being true in TypeScript 4.5 (November 2021). Advice that still repeats it (3.11, 8.3, 8.6) is five years out of date on that point.
- **Text:** `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-37910.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-37910-checker.patch`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-46523.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-46523-comments.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-46528.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-issue-46500.json`, `scratchpad/tvi-lit/B/check/ts-caching-prs-release-tags.txt`, `scratchpad/tvi-lit/B/check/typescript-6.0.3-isRelatedTo-skipCaching.txt`, `scratchpad/tvi-lit/B/check/typescript-6.0.3-relation-cache.txt`, `scratchpad/tvi-lit/B/src/TypeScript-main-relater.go@9cb19ed1.go`

### 3.4 The one team measurement comparing an interface with an alias found the alias faster: about 3x in a 2021 repro, and Daniel Rosenwasser said type aliases "were actually faster than extending interfaces". ANECDOTAL (issue #42995 and PR #43624 threads, 2021); Vendor (Microsoft)

- **Citation:** Andrew Casey, _Check-time difference - interface vs type alias_, microsoft/TypeScript#42995 (27 Feb 2021, closed 1 Mar 2021), https://github.com/microsoft/TypeScript/issues/42995 ; Wesley Wigham, _Relate non-augmenting subtypes without resorting to structural comparison_, #43624 (opened 9 Apr 2021, merged 28 Apr 2021), https://github.com/microsoft/TypeScript/pull/43624 ; Anders Hejlsberg, #43623 (closed unmerged 1 Jun 2022), https://github.com/microsoft/TypeScript/pull/43623
- **What it says:**
  - #42995, reduced from emotion's CSS types: `interface ArrayCSSInterpolation extends Array<CSSInterpolation> { }` is commented "Check time = 1.2 seconds", the alias `type ArrayCSSInterpolation = Array<CSSInterpolation>` "Check time = 0.5 seconds"; "The interface takes ~3X as long to check."
  - Hejlsberg explained that "the aliased type is another array type" while the interface is "a distinct new object type", whose use "will cause structural evaluation of type operations in lots of places". Casey closed it: "Sounds like this is the expected effect of losing array-ness."
  - #43624 added a fast path that would "normalize any empty subtype to it's single base type", generalised at Hejlsberg's suggestion to all interfaces that add no members to a single base. On it, Rosenwasser wrote (13 Apr 2021) that the team had said "type aliases were actually faster than extending interfaces". Casey measured the Vanilla repository at "about 19s, rather than 22s". The merge commit is in v4.3.2, not v4.2.4.
- **Caveat:** About an empty interface extending a generic base (`Array`), which TypeScript 4.3 then special-cased; not about object-literal aliases. One reduced repro, timings as reported in the issue.
- **For the post:** The only team-reported comparison of an interface and an alias went the alias's way, in a corner case, and was fixed in the compiler. It is the counterweight to the claim that interfaces are faster.
- **Text:** `scratchpad/tvi-lit/B/src/gh/TypeScript-issue-42995.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-issue-42995-comments.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-43624.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-43624-comments.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-43623.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-pr-43623-comments.json`, `scratchpad/tvi-lit/B/check/ts-caching-prs-release-tags.txt`

### 3.5 Nothing from the team compares the speed of a plain object alias with an interface, and in the checker's code both take the same cached path. Negative finding; My check (TypeScript 6.0.3 lib, Go source at `9cb19ed1`)

- **Searched (13 Dec 2026):** every page of the wiki clone at `865943bd` (grep for alias and interface comparisons; only 3.1 and 3.6 touch it); the handbook (3.7); `gh search` of microsoft/TypeScript, microsoft/typescript-go and microsoft/TypeScript-Website issues and PRs with seven queries (titles in `check/gh-search/team-statement-searches.txt`); the threads in 3.3–3.4.
- **What the code shows:**
  - A plain alias `type X = { ... }` names an anonymous object type; an interface is an object type too. Both reach the same `recursiveTypeRelatedTo` cache (3.3), keyed by `getRelationKey`, which builds the key from the two types' ids (`${source.id},${target.id}`), not from a declaration's name (TypeScript 6.0.3 line 72058).
  - For generic declarations, both have a variance shortcut: instantiations of the same alias are related through `getAliasVariances` (6.0.3 lines 70713–70731; Go `relater.go` around line 3530), and instantiations of the same generic interface through `getVariances` on the type reference (6.0.3 line 71055).
- **Caveat:** Reading code isn't measuring. Interfaces have costs aliases don't (resolving base types, checking inherited properties, 3.4) and the reverse may exist; neither shows here.
- **For the post:** The post can say plainly that no TypeScript team source claims a speed difference for the conversion these rules make, and that the code gives no reason to expect one. Any number should come from the corpus harness.
- **Text:** `scratchpad/tvi-lit/B/check/gh-search/team-statement-searches.txt`, `scratchpad/tvi-lit/B/check/typescript-6.0.3-relation-cache.txt`, `scratchpad/tvi-lit/B/check/typescript-6.0.3-alias-variance.txt`, `scratchpad/tvi-lit/B/check/typescript-6.0.3-reference-variance.txt`, `scratchpad/tvi-lit/B/src/TypeScript-main-relater.go@9cb19ed1.go`

### 3.6 The same wiki page's own example uses a method signature in an interface and recommends pulling its return type into a type alias so "more information can be cached". VERIFIED (wiki `Performance.md` at `e966c639`; section added in `c89d84bd`, 13 Sep 2022); Vendor (Microsoft)

- **Citation:** TypeScript wiki, _Performance_, section _Naming Complex Types_ (added by Daniel Rosenwasser, 13 Sep 2022), https://github.com/microsoft/TypeScript/wiki/Performance#naming-complex-types
- **What it says:** The example is `interface SomeType<T> { foo<U>(x: U): U extends TypeA<T> ? ... : U; }`. Inline, "TypeScript has to re-run the conditional type" on each call; extracted as `type FooResult<U, T> = ...`, "more information can be cached by the compiler". The improved version keeps the method signature `foo<U>(x: U): FooResult<U, T>;`.
- **Caveat:** About naming a conditional type, not about how an object type is declared; no numbers.
- **For the post:** A useful nuance: the wiki recommends type aliases where they name a computed type, and its interface example is written in the method style `method-signature-style` reports.
- **Text:** `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@e966c639.md`

### 3.7 The handbook has linked to the wiki's advice since June 2024, after one maintainer said the team had avoided performance advice there and another accepted it as a link. VERIFIED (handbook source at `0821ab78`; PRs #3076 and #3087); Vendor (Microsoft)

- **Citation:** _Everyday Types_, TypeScript Handbook (microsoft/TypeScript-Website, `packages/documentation/copy/en/handbook-v2/Everyday Types.md` at `0821ab78`), https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces ; btoo, PR #3076 (24 Apr 2024, closed) and PR #3087 (merged 5 Jun 2024, commit `fe2e4741`), https://github.com/microsoft/TypeScript-Website/pull/3076 , https://github.com/microsoft/TypeScript-Website/pull/3087
- **What it says:**
  - The bullet list of differences ends: using interfaces with `extends` "can often be more performant for the compiler" "than type aliases with intersections", linking to the wiki section in 3.1. The next paragraph: "you can choose based on personal preference", with the heuristic to use `interface` until you need features from `type`.
  - On #3076, Orta Therox (26 Apr 2024): "We wanted to avoid putting performance recommendations in this list before", recommending against merging; Jake Bailey the same day: "Given this is a direct link to the wiki, I'm not against including it." Jake Bailey approved #3087.
- **Caveat:** The handbook's claim, like the wiki's, is about intersections. The handbook's interface-first heuristic is a style preference, not a performance claim.
- **For the post:** The handbook's performance bullet arrived in 2024 as a pointer to the 2020 wiki text, not as new team analysis.
- **Text:** `scratchpad/tvi-lit/B/src/handbook-Everyday-Types.md@0821ab78.md`, `scratchpad/tvi-lit/B/src/gh/TypeScript-Website-pr-3076.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-Website-pr-3076-comments.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-Website-pr-3087.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-Website-pr-3087-reviews.json`, `scratchpad/tvi-lit/B/src/gh/TypeScript-Website-commit-fe2e4741.json`

### 3.8 TypeScript 7 changed the speed, not the checker's logic, and nobody on the team has said whether the interface advice still applies to it. VERIFIED (four TypeScript blog posts; Go source); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _A 10x Faster TypeScript_ (TypeScript blog, 11 Mar 2025), https://devblogs.microsoft.com/typescript/typescript-native-port/ ; Daniel Rosenwasser, _Announcing TypeScript 7.0 Beta_ (21 Apr 2026), https://devblogs.microsoft.com/typescript/announcing-typescript-7-0-beta/ ; _Announcing TypeScript 7.0 RC_ (18 Jun 2026), https://devblogs.microsoft.com/typescript/announcing-typescript-7-0-rc/ ; _Announcing TypeScript 7.0_ (8 Jul 2026), https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- **What it says:**
  - March 2025: the port would "reduce most build times by 10x".
  - Beta: tsgo has "the same behavior on all TypeScript code as tsc from TypeScript 6.0".
  - Release: "This port was done as faithfully as possible", keeping "the structure and logic of the original codebase", with "speedups between 8x and 12x on full builds" (vscode 125.7s to 10.6s, 11.9x; tldraw 11.2s to 1.46s, 7.7x).
  - None of the four posts contains the word "interface" (grep count 0 in each). The wiki note (3.1) is the team's only performance guidance that mentions TypeScript 7.
  - My check: the Go checker keeps the 6.0 caching and variance code (3.3, 3.5).
- **Searched:** `gh search` of microsoft/typescript-go issues (two queries, 41 hits, titles checked; `check/gh-search/team-statement-searches.txt`); a web search for team statements on interfaces and intersections in tsgo found none.
- **Caveat:** Absence of a statement isn't a statement. Constant factors could differ between the Go and JavaScript implementations in ways the posts don't break down.
- **For the post:** Say plainly that the team hasn't addressed it; with the logic ported faithfully, any relative difference between forms should carry over, at a tenth of the cost.
- **Text:** `scratchpad/tvi-lit/B/text/ts7/typescript-native-port.txt`, `scratchpad/tvi-lit/B/text/ts7/announcing-typescript-7-0-beta.txt`, `scratchpad/tvi-lit/B/text/ts7/announcing-typescript-7-0-rc.txt`, `scratchpad/tvi-lit/B/text/ts7/announcing-typescript-7-0.txt`, `scratchpad/tvi-lit/B/check/gh-search/team-statement-searches.txt`

### 3.9 The tools that would show a difference report whole-program totals (`--extendedDiagnostics`) or per-file and per-expression timings (`--generateTrace`), not per-declaration costs. VERIFIED (wiki pages at `865943bd`); My check (tsc 6.0.3 output)

- **Citation:** TypeScript wiki, _Performance_ (section `extendedDiagnostics`) and _Performance-Tracing_, https://github.com/microsoft/TypeScript/wiki/Performance#extendeddiagnostics , https://github.com/microsoft/TypeScript/wiki/Performance-Tracing
- **What it says:**
  - Run with `--extendedDiagnostics` "to get a printout of where the compiler is spending its time". My run of tsc 6.0.3 on a one-file project printed Files, Lines, Identifiers, Symbols, Types, Instantiations, Memory used, the Assignability, Identity, Subtype and Strict subtype cache sizes, and phase times, all as program totals.
  - Tracing: `--generateTrace` "was introduced in TypeScript 4.1"; it writes `trace.json` and `types.json`, and its boxes of interest are `checkSourceFile`, `checkExpression` and `checkVariableDeclaration`; `@typescript/analyze-trace` summarises likely hot spots.
  - Both pages carry the warning "Read carefully before you jump to conclusions on this page!"
- **Caveat:** The cache-size counters count relations, not time; a smaller assignability cache after a change doesn't by itself mean a faster build.
- **For the post:** The harness can compare check time, Types, Instantiations and cache sizes before and after a conversion; a trace can localise a slow file, not a slow declaration style.
- **Text:** `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@e966c639.md`, `scratchpad/tvi-lit/B/src/ts-wiki-Performance-Tracing.md@865943bd.md`, `scratchpad/tvi-lit/B/check/tsc-extendedDiagnostics-fields.txt`

### 3.10 typescript-eslint's docs say the performance difference matters "Almost never"; Oxlint's and Biome's docs make no performance claim, and no linter's method-signature docs mention performance. VERIFIED (docs and sources at `v8.74.0`, `oxlint_v1.96.0`, `2.6.10`; PR #10731)

- **Citation:** typescript-eslint, _consistent-type-definitions_ (docs at `v8.74.0`), https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/docs/rules/consistent-type-definitions.mdx ; Josh Goldberg, _docs(eslint-plugin): [consistent-type-definitions] add FAQs_, PR #10731 (merged 24 Feb 2025, for issue #10227 opened 29 Oct 2024), https://github.com/typescript-eslint/typescript-eslint/pull/10731 ; Oxc `consistent_type_definitions.rs` and `method_signature_style.rs` at `oxlint_v1.96.0`; Biome `use_consistent_type_definitions.rs` and `use_consistent_method_signatures.rs` at `@biomejs/biome@2.6.10`; typescript-eslint _method-signature-style_ docs at `v8.74.0`
- **What it says:**
  - The FAQ table: General performance, both checked, "Both are optimized for performance in TypeScript's type checker." Edge case performance, interface only: "Large, complex logical types can be optimized better with interfaces".
  - "When do the performance differences between" the two matter? "Almost never." Most projects "do not -and should not- utilize types that exercise the performance differences".
  - On the default: "Interfaces are the prevailing, most common style in TypeScript."
  - The PR's author put equal ticks on each side "to try to convey that they're both fine to use".
  - grep of the four Oxc and Biome rule sources and the typescript-eslint method-signature-style docs for performance, faster and cache: no hits.
- **Caveat:** The FAQ's edge-case row cites no measurement; typescript-eslint is a community project.
- **For the post:** The most widely used implementation of the rule defaults to `interface` for prevalence, not speed, and says so.
- **Text:** `scratchpad/tvi-lit/B/src/rules/tseslint-consistent-type-definitions@v8.74.0.mdx`, `scratchpad/tvi-lit/B/src/gh/tseslint-pr-10731.json`, `scratchpad/tvi-lit/B/src/gh/tseslint-issue-10227.json`, `scratchpad/tvi-lit/B/src/rules/oxc-consistent_type_definitions@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/B/src/rules/oxc-method_signature_style@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/B/src/rules/biome-use_consistent_type_definitions@2.6.10.rs`, `scratchpad/tvi-lit/B/src/rules/biome-use_consistent_method_signatures@2.6.10.rs`, `scratchpad/tvi-lit/B/src/rules/tseslint-method-signature-style@v8.74.0.mdx`

### 3.11 Matt Pocock's Total TypeScript article says `extends` makes the checker "slightly faster" than `&`, explains it with a name-keyed cache, measures nothing, and recommends `type` by default. ANECDOTAL (article published 31 Jul 2023, modified 18 Dec 2023; Wayback capture of 31 Jul 2023)

- **Citation:** Matt Pocock, _Type vs Interface: Which Should You Use?_ (Total TypeScript), https://www.totaltypescript.com/type-vs-interface-which-should-you-use ; Wayback capture https://web.archive.org/web/20230731121605/https://www.totaltypescript.com/type-vs-interface-which-should-you-use ; _TypeScript Performance_ (Total TypeScript, 4 Sep 2023), https://www.totaltypescript.com/typescript-performance
- **What it says:**
  - "extends makes TypeScript's type checker run slightly faster than using &."
  - The mechanism: "TypeScript can cache that interface by its name in an internal registry"; with `&` "it has to compute it nearly every time". "It's a small optimization", but "if the interface is used many times, it adds up".
  - The current page opens: "use types by default until you need a specific feature of interfaces". The 31 Jul 2023 capture has the same performance paragraph and the same conclusion ("Default to type, not interface") but not that opening line.
  - The separate performance page lists "Using intersections instead of interfaces" among ways to address performance, the reverse of the article's advice, apparently a slip.
- **Caveat:** No measurement. The compiler's relation cache is keyed by type ids, not names, and has cached intersection relations since 4.5 (3.3, 3.5).
- **For the post:** The most-read community source calls the gain small and still recommends `type` by default, so it doesn't support converting aliases to interfaces for speed.
- **Text:** `scratchpad/tvi-lit/B/text/totaltypescript-type-vs-interface.txt`, `scratchpad/tvi-lit/B/text/totaltypescript-type-vs-interface-wayback-20230731.txt`, `scratchpad/tvi-lit/B/text/totaltypescript-typescript-performance.txt`, `scratchpad/tvi-lit/B/text/totaltypescript-type-vs-interface.raw.html`

### 3.12 The two community measurements found compare intersections with `extends`, and disagree. ANECDOTAL (a dev.to comment, 25 Jan 2023; a benchmark tool's README at `776a200c`)

- **Citation:** Udayan Maurya, _Type vs Interface_ (dev.to, 23 Jan 2023) and the author's comment of 25 Jan 2023, https://dev.to/udayanmaurya/type-vs-interface-45o7 ; Roman Kushyn (romeerez), _ts-check-perf_ README at `776a200c` (last push 9 Dec 2023), https://github.com/romeerez/ts-check-perf/blob/776a200c5f6ea8704090a2638b9eb258daa9c80b/README.md
- **What it says:**
  - Maurya: "I have ran performance benchmark for 10k intersect vs 10k interface extend." "Interface extend: 1 min 26 sec 629 ms"; "Type intersect: 2 min 33 sec 117 ms". No code, TypeScript version or machine given. The author still favoured types, calling the extra CI time "a good trade off".
  - ts-check-perf's README example compares `type Extended = Type & { ... }` with `interface Extended extends Interface { ... }`. At 1,000 runs: 35ms against 33ms, with the warning "Measurement numbers below 1 second should not be trusted"; at 1,000,000 runs: 2899ms against 2385ms, interface faster by 1.22x. Its benchmark.js example, on the same samples, prints "Fastest is type" (349,530 against 286,340 ops/sec, ±6.94% and ±17.00%).
- **Caveat:** Neither compares a plain alias with an interface. The README's setup snippet has a syntax error (`interface Interface = {`), so its example may not be what was timed.
- **For the post:** Even for intersections, the community numbers are one undocumented run and a tool whose two methods disagree.
- **Text:** `scratchpad/tvi-lit/B/text/community/devto-udayanmaurya-type-vs-interface.txt`, `scratchpad/tvi-lit/B/src/community/ts-check-perf-README.md`, `scratchpad/tvi-lit/B/src/community/ts-check-perf-SHA.txt`

### 3.13 No source connects `method-signature-style` to type-checking speed. Negative finding

- **Searched:** the wiki (3.1, 3.6), the handbook (3.7), the TypeScript 7 posts (3.8), the three linters' rule docs and sources (3.10), the team searches in 3.5.
- **What is nearby:** the wiki's _Using Faster Variance Checks_ says the compiler "can only take full advantage of this potential speedup if the" `strictFunctionTypes` flag is on, and method parameters are exempt from that flag's strict checking (another section's topic). No source says whether method syntax changes the cost of variance checks.
- **For the post:** Present `method-signature-style` as a soundness rule only; don't attach a performance claim to it.
- **Text:** `scratchpad/tvi-lit/B/src/ts-wiki-Performance.md@e966c639.md`

---

## 4. Variance and method bivariance

### 4.1 TypeScript started with every parameter bivariant: the 1.8 spec's assignment rule accepts a parameter type that is "assignable to or from" the other, and the Design Goals list soundness as a non-goal (2014). VERIFIED (spec 1.8 at tag `v3.9.7`; Design Goals wiki page); Vendor (Microsoft)

- **Citation:** Microsoft, _TypeScript Language Specification_, Version 1.8 (January 2016), section 3.11.4 _Assignment Compatibility_, https://github.com/microsoft/TypeScript/blob/v3.9.7/doc/spec.md ; Microsoft TypeScript team, _TypeScript Design Goals_ (wiki page created 28 Jul 2014 by Ryan Cavanaugh, commit `53ffa9b`), https://github.com/microsoft/TypeScript/wiki/TypeScript-Design-Goals
- **What it says:**
  - For a call or construct signature in the target, the source signature matches when, for each shared position, the source's parameter type "is assignable to or from the corresponding parameter type" in the target. There is no distinction between methods and function types in the rule.
  - The Design Goals' non-goals: "Apply a sound or 'provably correct' type system." Instead, "strike a balance between correctness and productivity".
- **Caveat:** The spec was archived and not updated after 1.8, so it doesn't describe `strictFunctionTypes`. The Design Goals line is already in `type-escape-hatches.md` 1.1, which calls the page undated; the wiki history dates the page and this line to its first version, 28 Jul 2014.
- **For the post:** The starting point: before 2017, methods and function types were checked the same way, both bivariantly, by design.
- **Text:** `scratchpad/tvi-lit/C/src/ts-spec/spec.md@v3.9.7.md`, `scratchpad/tvi-lit/C/src/ts-wiki/TypeScript-Design-Goals.md@865943bd.md`

### 4.2 The TypeScript FAQ has justified parameter bivariance with `Dog[]` and `Animal[]` since January 2016: if parameters were contravariant, `push` would make arrays invariant. The entry predates `strictFunctionTypes` and still reads as if every parameter were bivariant. VERIFIED (wiki git history; FAQ at `3ae7e652`; issues #49803 and #53798); My check (local run); Vendor (Microsoft)

- **Citation:** Microsoft TypeScript team, _FAQ_, section _Why are function parameters bivariant?_, microsoft/TypeScript wiki. The FAQ page's first version opened with the heading _Function parameters are bivariant_ (Daniel Rosenwasser, 8 Dec 2015, `d292a5a`); the question and its answer were written by Ryan Cavanaugh on 4 Jan 2016 (`2592b8d7`) and 14 Jan 2016 (`ac7dfdc`); edited by Daniel Rosenwasser on 3 Jul 2016 (`dedea3b`); kept, with its table-of-contents link dropped, when Ryan Cavanaugh rewrote the FAQ on 19 Apr 2024 (`c9dbad3`). Current page: https://github.com/microsoft/TypeScript/wiki/FAQ/3ae7e652507d8877bb41c3906d70a4c17fdbd87e ; first full draft: https://github.com/microsoft/TypeScript/wiki/FAQ/2592b8d7719360d22012b55ee7d62580b99d8df8 ; issue #49803 _Mention --strictFunctionTypes and method/constructor exclusions in FAQ_ (opened 6 Jul 2022 by jason-ha, open, label Docs) https://github.com/microsoft/TypeScript/issues/49803 ; issue #53798 (2023) https://github.com/microsoft/TypeScript/issues/53798
- **What it says:**
  - The example: `cloneAnimal(c, trainDog)` passes a `Dog`-only callback where an `Animal` callback is expected. The answer: "This is an unsoundness resulting from the lack of explicit" "covariant/contravariant annotations in the type system."
  - The argument: rejecting `Dog[]` where `Animal[]` is expected "would be incredibly annoying." Checking that assignment asks whether `Dog[].push` is assignable to `Animal[].push`, the same question as the callback. "If TypeScript forced contravariance on parameters" then `Dog[]` would not be assignable to `Animal[]`.
  - The conclusion (added 14 Jan 2016): "we have to take a correctness trade-off" "for the specific case of function argument types".
  - The 4 Jan 2016 draft stops mid-argument with "TODO: Keep writing".
  - Since 3 Sep 2019 (Jack Williams, `b7c0733a`) a separate list item says methods are always bivariant and function properties contravariant "under `strictFunctionTypes`", linking PR #18654.
  - #49803: a user who "spent hours reading on this topic" asked for the entry to mention the flag and the method exemption; a 2024 comment adds that the handbook has the same gap and that "its common to refactor an interface method to accept more types" "and not realize that the compiler will just accept implementations". Still open.
  - My check (tsc 6.0.3, `C/check/cases/faq`): the FAQ's own `cloneAnimal(c, trainDog)` example, made concrete, is error TS2345 under `strict` and compiles only with `strictFunctionTypes: false`.
- **Caveat:** A team FAQ, not a study. The argument is about arrays (where `push` is a method), which is why it survived 2.6: it is now the argument for method bivariance specifically, though the entry doesn't say so.
- **For the post:** The oldest written reason for bivariance, in the team's own words, and a sign of how the rule drifted: the entry's title is no longer true for function types under `strict`.
- **Text:** `scratchpad/tvi-lit/C/src/ts-wiki/FAQ.md@865943bd.md`, `scratchpad/tvi-lit/C/src/ts-wiki/FAQ.md@2592b8d7.md`, `scratchpad/tvi-lit/C/src/ts-wiki/FAQ-diff-dedea3b.patch`, `scratchpad/tvi-lit/C/src/ts-wiki/FAQ-diff-b7c0733a.patch`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-49803.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-49803-comments.json`, `scratchpad/tvi-lit/C/check/tsc-faq-example.txt`

### 4.3 Bierman, Abadi and Torgersen (ECOOP 2014) formalise TypeScript 0.9.5's call signatures as bivariant in their argument types and defend it as needed for real JavaScript patterns. VERIFIED (authors' submitted version, full text); Vendor (Microsoft: Abadi and Torgersen; Bierman was at Oracle)

- **Citation:** Gavin Bierman, Martín Abadi and Mads Torgersen, _Understanding TypeScript_, ECOOP 2014, LNCS 8586, Springer, pp. 257–281, https://doi.org/10.1007/978-3-662-44202-9_11 ; authors' submitted version https://users.soe.ucsc.edu/~abadi/Papers/FTS-submitted.pdf . Cross-reference: `type-escape-hatches.md` 1.2 (its general unsoundness claims).
- **What it says:**
  - Introduction, among deliberate holes: "TypeScript allows unsafe covariance of property types (despite their mutability) and parameter types". "Given the ridicule that other languages have endured for this decision", but "there are significant and sensible JavaScript patterns that just cannot be typed without covariance."
  - Section 6.3, _Unchecked covariance_: "Although this idiom is not in general safe" "dynamic programmers frequently make safe use of it." The example is a `Person` whose `eat` takes `any` and a `Vegetarian` whose `eat` takes `Vegetables`.
  - The formal rules "permit call signatures to be bivariant (either covariant or contravariant)" in argument types and covariant in result types.
- **Caveat:** Models TypeScript 0.9.5, three years before `strictFunctionTypes`. It makes no distinction between methods and function types, because the language then made none. No measurement of how often the idiom is used safely.
- **For the post:** The peer-reviewed statement of why TypeScript chose bivariance in the first place, by authors at Microsoft.
- **Text:** `scratchpad/tvi-lit/C/text/bierman-abadi-torgersen-2014-understanding-typescript.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1007_978-3-662-44202-9_11.json`

### 4.4 The handbook still teaches "Function Parameter Bivariance" as unsound but rare in practice, with a mouse-event handler as the motivating example; its one pointer to `strictFunctionTypes` doesn't mention that methods are exempt. VERIFIED (handbook source at TypeScript-Website `0821ab78`); Vendor (Microsoft)

- **Citation:** Microsoft, _Type Compatibility_ (handbook reference), section _Function Parameter Bivariance_, https://github.com/microsoft/TypeScript-Website/blob/0821ab78cc011279042ca1028767db6f50d80be9/packages/documentation/copy/en/reference/Type%20Compatibility.md (live: https://www.typescriptlang.org/docs/handbook/type-compatibility.html#function-parameter-bivariance)
- **What it says:**
  - "In practice, this sort of error is rare", "and allowing this enables many common JavaScript patterns."
  - The example passes `(e: MyMouseEvent) => ...` as a handler typed `(n: Event) => void`, commented "Unsound, but useful and common", and shows casts as "Undesirable alternatives in presence of soundness".
  - Then: "You can have TypeScript raise errors when this happens via the compiler flag" `strictFunctionTypes`. Nothing says the flag skips methods (CraigMacomber pointed this out on #49803 in March 2024; 4.2).
- **Caveat:** "Rare" is asserted, not measured. The example is a function-typed parameter, which `strictFunctionTypes` now does catch; the same handler declared as a method wouldn't be caught (4.10).
- **For the post:** The official docs frame the handler case as the reason for bivariance, which is exactly the case method syntax still lets through.
- **Text:** `scratchpad/tvi-lit/C/src/ts-website/Type_Compatibility@0821ab78.md`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-49803-comments.json`

### 4.5 TypeScript 2.4 (June 2017) made callback parameters stricter four months before 2.6, and that check applies inside methods too and doesn't depend on `strictFunctionTypes`. VERIFIED (2.4 release notes at `0821ab78`); My check (local run); Vendor (Microsoft)

- **Citation:** Microsoft, _TypeScript 2.4_ release notes, section _Strict contravariance for callback parameters_, https://github.com/microsoft/TypeScript-Website/blob/0821ab78cc011279042ca1028767db6f50d80be9/packages/documentation/copy/en/release-notes/TypeScript%202.4.md (live: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-4.html); release v2.4.1 published 27 Jun 2017.
- **What it says:**
  - "TypeScript has always compared parameters in a bivariant way." It wasn't a big issue for users "until we saw some of the adverse effects it had with" promises and observables.
  - The example is a method, `map<U>(f: (x: T) => U)` on `Mappable<T>`: before 2.4, `Mappable<number>` and `Mappable<string | number>` were assignable both ways; 2.4 catches it.
  - My check (tsc 6.0.3, `C/check/cases/callback`): `a = b` (a `Mappable<string | number>` into a `Mappable<number>`) is error TS2322 with `strict`, and still an error with `strictFunctionTypes: false`.
  - At `v6.0.3` the checker's comment explains why callbacks are special: a callback's own parameters are compared in one direction because, "similar to return values, callback parameters are output positions" (see 4.8).
- **Caveat:** Only callbacks with a single call signature get this treatment (per the checker comment). The post shouldn't say method parameters are entirely unchecked.
- **For the post:** Method bivariance has a hole in it: a method's callback parameter is checked in one direction even with methods exempt.
- **Text:** `scratchpad/tvi-lit/C/src/ts-website/TypeScript_2.4@0821ab78.md`, `scratchpad/tvi-lit/C/check/tsc-callback-in-method.txt`, `scratchpad/tvi-lit/C/src/checker-v6.0.3.ts`

### 4.6 `strictFunctionTypes` arrived in PR #18654 by Anders Hejlsberg (21 Sep to 2 Oct 2017; TypeScript 2.6): function types became contravariant, method and constructor declarations were exempted so `Array<T>` would stay covariant, and the line moved once during review after a contributor called it confusing. VERIFIED (PR, comments, reviews via `gh api`; design notes #18895); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg (ahejlsberg), PR #18654 _Strict function types_, microsoft/TypeScript (opened 21 Sep 2017, merged 2 Oct 2017, 25 commits), https://github.com/microsoft/TypeScript/pull/18654 ; _Design Meeting Notes, 10/2/2017_ (issue #18895, Daniel Rosenwasser) https://github.com/microsoft/TypeScript/issues/18895 ; issue #6102 _allow a flag that turns off covariant parameters when checking function assignability_ (14 Dec 2015) https://github.com/microsoft/TypeScript/issues/6102 ; TypeScript 2.6.1 published 31 Oct 2017.
- **What it says:**
  - The PR body: the mode checks parameters "contravariantly instead of bivariantly", except in method or constructor declarations. "Methods are excluded specifically to ensure generic classes and interfaces" such as `Array<T>` "continue to mostly relate covariantly." "The impact of strictly checking methods would be a much bigger breaking change" "as a large number of generic types would become invariant" ("even so, we may continue to explore this stricter mode"). It "Fixes" nine issues, the oldest #6102 from December 2015.
  - The boundary moved. On 26 Sep 2017 the strict check covered only function type literals, constructor type literals, function expressions, arrow functions and non-overloaded function declarations, so a call signature in braces stayed bivariant. gcnew (Marin Marinov): "I think the method vs non-method distinction is subtle and confusing." Hejlsberg agreed it was "somewhat subtle" but defended it at first, summarising the rule as "Functions types that originate within curlys are bivariant" "whereas function types declared with arrows are strictly contravariant." On 28 Sep, "After discussing the feedback on the subtlety", the team decided to "require pure contravariance for all function types" "except those originating in method and constructor declarations".
  - Cost: with the flag on, about "3% of the packages" on DefinitelyTyped (a list of 137) had new errors, all in their tests, though some fixes belonged in the `.d.ts` files; the figure stayed about 3% after the boundary moved. Some typings used a "covariant event pattern", where derived types specialise inherited event objects; Hejlsberg's first suggested fix was to switch such types to a bivariant call signature. `lodash` and `jquery` generic types became invariant.
  - Variance annotations were discussed and deferred: Asked why nobody would want explicit modifiers, Hejlsberg said on 27 Sep "Because in the vast majority of cases it is just noise." and the next day "I'm considering implementing the ability to specify variance annotations" (shipped in 4.7, 4.15).
  - Naming: Nathan Shively-Sanders (sandersn) asked for `--strictFunctionVariance` because it "gives us room to make functions even stricter in the future"; Hejlsberg kept the shorter name because it "doesn't immediately require you to explain what variance is."
  - The design meeting on merge day: "only methods and constructor types are exempty from the check" (sic); "Causes more breaks, but makes more consistent & predictable behavior."; "finding out why types have become invariant becomes extremely difficult!"
- **Caveat:** The PR body spells "construcor"; don't quote that sentence verbatim. The 3% figure is from the PR thread, not a published measurement. The 2.6 release notes reuse the PR body nearly word for word (`func-style.md` 2.19 quotes them).
- **For the post:** The primary source for the exemption and its stated reason (array covariance and breakage), with the detail that the team tried a narrower line first and moved it to "methods" because the narrower one confused people.
- **Text:** `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-18654.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-18654-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-18654-reviews.json`, `scratchpad/tvi-lit/C/src/gh/user-sandersn.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-18895.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-6102.json`, `scratchpad/tvi-lit/C/src/ts-website/TypeScript_2.6@0821ab78.md`

### 4.7 The reason for the exemption has been given four ways: array covariance (2017 PR), methods that are "so commonly incorrect" (2017 DefinitelyTyped PR), "inherently unsafe class hierarchies, including some in the DOM" (tsconfig reference, 2019), and people "broadly bad at writing class hierarchies" (Ryan Cavanaugh, 2017 and 2021). VERIFIED (sources below); Vendor (Microsoft)

- **Citation:** TypeScript 2.6 release notes (as 4.6); _strictFunctionTypes_ tsconfig reference at TypeScript-Website `0821ab78` (text added 9 Nov 2019, commit `eae5cc3a`, Orta Therox, "Move over some of the new handbook TSConfig docs") https://github.com/microsoft/TypeScript-Website/blob/0821ab78cc011279042ca1028767db6f50d80be9/packages/tsconfig-reference/copy/en/options/strictFunctionTypes.md (live: https://www.typescriptlang.org/tsconfig/#strictFunctionTypes) ; DefinitelyTyped PR #20219 _Strict function variance fixes_ (sandersn, 2–3 Oct 2017) https://github.com/DefinitelyTyped/DefinitelyTyped/pull/20219 ; RyanCavanaugh on issue #20530, 7 Dec 2017 https://github.com/microsoft/TypeScript/issues/20530#issuecomment-350016722 ; issue #42750 _Allowing subclasses to narrow types from the superclass breaks substitutability_ (11 Feb 2021, label Working as Intended) https://github.com/microsoft/TypeScript/issues/42750
- **What it says:**
  - 2.6 notes: methods are excluded "to ensure generic classes and interfaces" "continue to mostly relate covariantly."
  - DT #20219 (the PR that fixed DefinitelyTyped for the flag): "Methods are an exception because they are so commonly incorrect."
  - tsconfig reference: the team found "a large number of inherently unsafe class hierarchies, including some in the DOM", so "the setting only applies to functions written in function syntax" and "not to those in method syntax". Its example assigns a `string`-only function to a method slot typed `string | number`: "Ultimately an unsafe assignment, but not detected".
  - RyanCavanaugh (2017): "Things written in method syntax are still checked bivariantly" "due to people being broadly bad at writing class hierarchies" "that actually achieve substitutability (e.g. the DOM)".
  - RyanCavanaugh on #42750 (2021), a subclass method that narrows its parameter: "This is exactly method bivariance." The reason we still have it is "the widespread prevalence of classes with methods that behave this way" "(e.g. the DOM event methods, classes with overly strict 'compareTo' methods, etc)". When a user asked in 2024 to reopen it, as it "breaks typing of many OOP design patterns": "We're aware of what the implications of this are."
- **Caveat:** These aren't contradictory: the array reason is about generic types, the other three about class hierarchies (DOM events, overriding). None of them is a measurement; 4.12 is the closest the team came.
- **For the post:** The exemption protects two different things, covariant arrays and unsound-but-common class hierarchies, and the team has said both.
- **Text:** `scratchpad/tvi-lit/C/src/ts-website/TypeScript_2.6@0821ab78.md`, `scratchpad/tvi-lit/C/src/ts-website/strictFunctionTypes@0821ab78.md`, `scratchpad/tvi-lit/C/src/gh/DefinitelyTyped-pr-20219.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-20530-comment-350016722.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-42750-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-42750.json`

### 4.8 In the compiler today the exemption keys on the target's declaration kind (method declaration, method signature or constructor), and `Array` and tuples are hard-coded covariant as a shortcut. VERIFIED (`checker.ts` at `v6.0.3`; issue #40939); Vendor (Microsoft)

- **Citation:** microsoft/TypeScript `src/compiler/checker.ts` at `v6.0.3` (`compareSignaturesRelated`, around lines 21961–22004; `getVariances`, line 25007) https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts ; issue #40939 _Add a pedantic array variance option_ (5 Oct 2020, closed as Duplicate) https://github.com/microsoft/TypeScript/issues/40939
- **What it says:**
  - `strictVariance` is true only when `strictFunctionTypes` is on and the target signature's declaration kind is not `MethodDeclaration`, `MethodSignature` or `Constructor`. So it's the target type's syntax that decides, not the implementation's: a method implementation assigned to a function-typed property is checked strictly (4.10).
  - The comment above the parameter loop: "In order to ensure that any generic type Foo<T> is at least co-variant" with respect to `T`, "we need to relate parameters bi-variantly"; callback parameters are related one way because they "are output positions".
  - `getVariances`: "Arrays and tuples are known to be covariant" and skip the structural computation.
  - Andrew Branch (andrewbranch, a TypeScript team member) on #40939: "From a type system perspective, there's nothing special about arrays", and strict array variance "would arise naturally if we turned off bivariance for methods". The hard-coding: "They are a special case for performance reasons".
- **Caveat:** Source reading only; line numbers are for `v6.0.3`. TypeScript 7 (the Go port) wasn't read, but behaved the same in my check (4.10).
- **For the post:** Says precisely what the rule depends on: the declared form of the member being assigned to.
- **Text:** `scratchpad/tvi-lit/C/src/checker-v6.0.3.ts`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-40939-comments.json`, `scratchpad/tvi-lit/C/src/gh/user-andrewbranch.json`

### 4.9 The `bivarianceHack` pattern turns method bivariance into a tool: since October 2017 React's types write handlers as `{ bivarianceHack(event: E): void }["bivarianceHack"]`, and all three linters report it, with ESLint's fix (and Biome's unsafe fix) silently making it contravariant. VERIFIED (design notes #18895, DT PR #20219, @types/react 19.3.0); My check (local run)

- **Citation:** _Design Meeting Notes, 10/2/2017_ (#18895) https://github.com/microsoft/TypeScript/issues/18895 ; DefinitelyTyped PR #20219 (Nathan Shively-Sanders, opened 2 Oct 2017, merged 3 Oct 2017) https://github.com/DefinitelyTyped/DefinitelyTyped/pull/20219 ; `types/react/index.d.ts` at DefinitelyTyped `7e9aca9f` https://github.com/DefinitelyTyped/DefinitelyTyped/blob/7e9aca9f5e803b59adecd96f51c82962a33a8a2e/types/react/index.d.ts (lines 176–185, 2316); local run in `C/check/cases/hack`.
- **What it says:**
  - The design notes on merge day: "Hack to get back to bivariant mode" is to wrap the function type as a method in an object type and index it.
  - DT #20219: "the type `(a?: number) => object` can be rewritten" as an indexed method type, which is "identical in almost every way, except that it is related bivariantly". "I only used this hack to fix backbone and react" "where I believe the pattern is intended even if it's unsafe." The diff changed React's `EventHandler`, `Ref` and `Validator`.
  - @types/react 19.3.0 still has it: `EventHandler<E>` and `RefCallback<T>` are both written with `bivarianceHack`.
  - My check: a file that defines `EventHandler<E>` the React way and assigns an `EventHandler<MouseEv>` to an `EventHandler<SyntheticEvent>` compiles under `strict` (tsc 6.0.3). ESLint (`@typescript-eslint/method-signature-style`, `property`), Oxlint (`typescript/method-signature-style`) and Biome (`style/useConsistentMethodSignatures`) all report the `bivarianceHack(event: E): void` member. ESLint's `--fix` rewrites it to `{ bivarianceHack: (event: E) => void }["bivarianceHack"]`; the file then fails with TS2322 at the assignment ten lines away. Biome offers the same rewrite as an unsafe fix; Oxlint has no fix.
  - A GitHub code search for `bivarianceHack language:TypeScript` reported 3,300 files on 13 Dec 2026.
- **Caveat:** Linters don't lint `node_modules`, so React's own `.d.ts` isn't at risk; the hazard is projects that copy the pattern into their own types. The code-search count is GitHub's approximate total and includes vendored copies of @types/react; it says the pattern is widespread, not how many projects write it themselves.
- **For the post:** The cleanest example of method syntax carrying meaning: here the method form is the point, and a rule that treats method vs property as style rewrites it into a type error.
- **Text:** `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-18895.json`, `scratchpad/tvi-lit/C/src/gh/DefinitelyTyped-pr-20219.json`, `scratchpad/tvi-lit/C/src/gh/DefinitelyTyped-pr-20219-files.json`, `scratchpad/tvi-lit/C/src/types-react/index.d.ts@7e9aca9f.ts`, `scratchpad/tvi-lit/C/check/bivariance-hack-fix.txt`, `scratchpad/tvi-lit/C/src/gh/code-search-bivarianceHack-ts.json`

### 4.10 Under `strict`, a `MouseEvent` handler is accepted for `handle(e: Event): void` and rejected for `handle: (e: Event) => void`; the accepted version crashes at runtime on a plain `Event`; and a list type with a method `push` stays covariant while one with a property `push` becomes invariant. My check (local run)

- **Citation:** Hand-written cases in `C/check/cases/{strict,loose,emit,annot}`, run on 13 Dec 2026 with tsc 6.0.3 and `bun check` (Bun 1.4.5, TypeScript 7.0.2); emitted JavaScript run with Node v24.14.1.
- **What it says:**
  - (a) `const asMethod: HMethod = { handle(e: MouseEvent) {...} }` compiles; the same object typed `HProperty` (`handle: (e: Event) => void`) fails: `error TS2322: Type '(e: MouseEvent) => void' is not assignable to type '(e: Event) => void'.` with `Types of parameters 'e' and 'e' are incompatible.` The implementation is a method in both cases; only the target's form differs.
  - (b) With `strictFunctionTypes: false`, all cases compile (exit 0).
  - (c) `h.handle(new Event("x"))` on the method-typed handler compiles (exit 0); the emitted JavaScript throws `TypeError: Cannot read properties of undefined (reading 'toFixed')` in Node.
  - (d) `const animals: Animal[] = dogs; animals.push(cat)` compiles, putting a `Cat` in `dogs`. A `ListWithMethod<Dog>` (`push(item: T): void`) is assignable to `ListWithMethod<Animal>`; a `ListWithProperty<Dog>` (`push: (item: T) => void`) is not (TS2322, "Types of property 'push' are incompatible").
  - (f) `class CMethod implements IMethod` with `f(a: number)` against `f(a: number | string): number` compiles (the case in issue #58315); against the property form it is TS2416.
  - (g) `interface BoxMethod<out T> { set(value: T): void }` is accepted; the property form is TS2636 (not assignable "as implied by variance annotation").
  - TypeScript 7.0.2 (`bun check`) reports the same three errors in the strict cases and none with `strictFunctionTypes: false`.
- **Caveat:** Small hand-written illustrations, not rates. `lib.dom` types were used for (a) and (c); (c)'s runtime is Node's `Event`, not a browser.
- **For the post:** The before-and-after the post needs, with exact compiler output, including the runtime crash the method form allows.
- **Text:** `scratchpad/tvi-lit/C/check/tsc-variance.txt`, `scratchpad/tvi-lit/C/check/bun-check-variance.txt`, `scratchpad/tvi-lit/C/check/c-unsound-call-runtime.txt`, `scratchpad/tvi-lit/C/check/tsc-out-annotation.txt`

### 4.11 Users have asked for strict method checking since 2017; every request was closed or left open with the same answer, and in 2024 jcalz and Ryan Cavanaugh spelled out that it would make `Array<T>` invariant. VERIFIED (issues and comments via `gh api`); Vendor (Microsoft)

- **Citation:** #20263 _Typechecking fails to respect strictFunctionTypes rules on object methods_ (emcastro, 25 Nov 2017, label Question, closed by bot 12 Dec 2017) https://github.com/microsoft/TypeScript/issues/20263 ; #18770 _Strict variance and read-only versions of types_ (mattmccutchen, 26 Sep 2017, open, labels Suggestion, In Discussion) https://github.com/microsoft/TypeScript/issues/18770 ; #53798 _Class inheritance should not bypass generic parameter contravariance_ (Feavy, 16 Apr 2023, Working as Intended) https://github.com/microsoft/TypeScript/issues/53798 ; #57783 _Option `strictMethodType`: `strictFunctionType` for method syntax._ (Conaclos, 14 Mar 2024, closed 15 Mar 2024, no labels) https://github.com/microsoft/TypeScript/issues/57783 ; #58315 _Compiler allows narrower method signature than implemented interface_ (CComparon, 25 Apr 2024, Working as Intended) https://github.com/microsoft/TypeScript/issues/58315
- **What it says:**
  - #20263 (a month after 2.6 shipped): gcanti's advice was "use a function field (methods are still checked bivariantly)"; the reporter then asked for a flag "so that method type parameter positions are checked contravariantly instead of bivariantly".
  - #18770: mhegazy's sketch (26 Sep 2017) of what stricter variance would need starts with "A new flag that disables the bivariance comparisons for all functions and methods", plus parameter variance annotations and lower bounds. Open since.
  - #53798: RyanCavanaugh: "Variance annotations only apply when you're comparing two instantiations of the same type"; otherwise "the structural comparison succeeds on account of method parameter bivariance". "Variance annotations are an advanced feature".
  - #57783 (Conaclos, Victorien Elvinger, whose GitHub profile describes them as Biome's founder and lead maintainer, and who wrote Eiffel variance proposals on dev.eiffel.com in 2013 and 2014; see 4.20): "The difference between function properties and methods is not clear to many users." "The bivariance of methods can even be seen as a bug". jcalz: "Arrays are (unsoundly but conveniently) covariant in TypeScript" and "lots of code depends on that", showing that `push` would make `Array<T>` invariant. RyanCavanaugh: "This actually does break everything"; `const arr: number[] = []` would fail because the right side is `never[]`. Conaclos closed it: "I am no longer sure that this issue has any chance of being accepted".
  - #58315: a class method `f(a: number)` implementing `f(a: number | string)` and then called with `"42"`. RyanCavanaugh: "I just updated the FAQ with a new entry about method bivariance" (4.12).
- **Caveat:** Issue threads, not studies. The labels and close reasons are the TypeScript project's; its FAQ asks readers not to consult the close-reason field. Some search hits for `strictMethodTypes` were unrelated and dropped.
- **For the post:** Shows the demand and the steady answer, and puts the trade-off in one example (`Array<T>` and `push`).
- **Text:** `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-20263.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-20263-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-18770-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-53798-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-57783.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-57783-comments.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-58315.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-58315-comments.json`, `scratchpad/tvi-lit/C/src/gh/user-Conaclos.json`, `scratchpad/tvi-lit/C/src/eiffel/default-explicit-variance-revisions.json`

### 4.12 Ryan Cavanaugh prototyped strict method checking in March 2024 (a `demoStrictMethodTypes` branch) and reported the standard library, the DOM and readonly arrays breaking; a month later the FAQ gained "Why Method Bivariance?", which says a small project shows "hundreds of errors in longstanding code". VERIFIED (branch and commit via `gh api`; #57783 comments; FAQ commit `3894c3f2`); Vendor (Microsoft)

- **Citation:** Ryan Cavanaugh, branch `strictMethodTypes` in RyanCavanaugh/TypeScript, commit `951dc2cd` (19 Mar 2024) https://github.com/RyanCavanaugh/TypeScript/commit/951dc2cdffd4469ba7a57a990c3581af6587a6ef ; RyanCavanaugh on #57783 (19 Mar 2024) https://github.com/microsoft/TypeScript/issues/57783 ; FAQ entry _Why Method Bivariance?_ added 25 Apr 2024 (`3894c3f2`, Ryan Cavanaugh) https://github.com/microsoft/TypeScript/wiki/FAQ/3894c3f2c5946c19dc8f27a2f3dbf51732d95b27
- **What it says:**
  - The commit (message "Strict method types" with a shrug emoticon) adds a `demoStrictMethodTypes` option, applies strict variance to methods and constructors when it's on, and changes the hard-coded array variance to invariant.
  - On #57783: "Your dependencies on bivariance are almost certainly implicit." "Out of the gate, the core lib is broken": `Generator` and `AsyncGenerator` no longer extend their iterators, and `CallableFunction` and `NewableFunction` no longer extend `Function`. "The DOM also has hundreds of errors", making `HTMLElement` not assignable to `Node` through `addEventListener`. It "also breaks correct assumptions about array variance", for readonly arrays. "We'd need a number of fairly invasive scaffolding features to make this work palatably."
  - The FAQ now lists it under _Behavior That Looks Wrong (And Arguably Is) But Is Currently Working As Intended_: "narrower argument types are unsoundly allowed in subtypes of methods, but not functions". "A cursory check in a small project shows hundreds of errors in longstanding code" "where there aren't any existing complaints of unsoundness due to bivariance." "Out of the gate, this breaks array covariance". It lists three possible fixes, all called difficult: a per-site annotation on what a method returns ("If I knew what to write here I'd be proposing it"), a forced variance annotation, and an ownership model like Rust's. It also lists `readonly unknown[]` failing through `concat`, `Function` intersections and `@types/node` event emitters.
- **Caveat:** The small project and its hundreds of errors are unnamed and uncounted; the branch is a demo, not a measured experiment, and no numbers were published. The brief's lead (an experiment PR by Anders Hejlsberg or Jack Williams) did not hold: no such PR was found (4.11 search terms); this branch is the prototype.
- **For the post:** The team's most concrete account of what strict methods would cost, by the person who built the prototype.
- **Text:** `scratchpad/tvi-lit/C/src/gh/RyanCavanaugh-TypeScript-commit-951dc2cd.json`, `scratchpad/tvi-lit/C/src/gh/RyanCavanaugh-TypeScript-branch-strictMethodTypes.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-issue-57783-comments.json`, `scratchpad/tvi-lit/C/src/ts-wiki/FAQ.md@865943bd.md`, `scratchpad/tvi-lit/C/src/ts-wiki/FAQ-diff-3894c3f2.patch`

### 4.13 The TypeScript team fixed bugs in its own test harness that method bivariance had hidden: a `getSourceFile(fileName, languageVersion: number)` implementation of an interface method that takes `ScriptTarget | CreateSourceFileOptions`. VERIFIED (PR #55723 with diff; `types.ts` at its merge commit); Vendor (Microsoft)

- **Citation:** Jake Bailey (jakebailey), PR #55723 _Fix test harness bugs hidden by method behavior_ (opened 12 Sep 2023, merged 13 Sep 2023, merge commit `3f0c62bf`), https://github.com/microsoft/TypeScript/pull/55723 ; `CompilerHost.getSourceFile` in `src/compiler/types.ts` at `3f0c62bf` https://github.com/microsoft/TypeScript/blob/3f0c62bf02887237132907da739a76b21fe440d5/src/compiler/types.ts#L7707
- **What it says:**
  - The PR body: "these are still bugs that are hidden behind method variance rules" "which make the code misleading."
  - The diff: the harness's `CompilerHost.getSourceFile` declared its second parameter as `languageVersion: number` while the interface method takes `ScriptTarget | CreateSourceFileOptions`; its cache key built a string from the parameter, which works for a number but not for an options object. The fix widens the parameter and keys on `JSON.stringify` of it. `createSourceFileAndAssertInvariants` gets the same widening.
- **Caveat:** One small fix in test code, found while working on another PR (#52921), not by a search for such bugs.
- **For the post:** A real example, in the TypeScript compiler's own repository, of an implementation narrowing a method parameter and nothing reporting it.
- **Text:** `scratchpad/tvi-lit/C/src/gh/user-jakebailey.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-55723.json`, `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-55723-files.json`, `scratchpad/tvi-lit/C/src/types-ts@3f0c62bf.ts`

### 4.14 Making TypeScript 0.9.5 sound on its own compiler (about 80 KLOC) turned up 130 covariant method-argument cases, mostly in one visitor and in binary methods, and 98 bivariant array subtypings, among 478 static errors. VERIFIED (full text, Wayback copy of the authors' PDF); Vendor (Microsoft Research)

- **Citation:** Aseem Rastogi, Nikhil Swamy, Cédric Fournet, Gavin Bierman and Panagiotis Vekris, _Safe & Efficient Gradual Typing for TypeScript_, POPL 2015, pp. 167–180, https://doi.org/10.1145/2676726.2676971 ; author-hosted PDF https://goto.ucsd.edu/~pvekris/docs/safets.pdf (timed out on 13 Dec 2026; read from https://web.archive.org/web/20251112075315/https://goto.ucsd.edu/~pvekris/docs/safets.pdf)
- **What it says:**
  - Safe TypeScript is a sound compilation mode; section 5.3 bootstraps the compiler itself, "about 80 KLOC of code authored by the developers of TypeScript".
  - "Bootstrapping the Safe TypeScript code base resulted in 478 static type errors." "It took one author about 8 hours" to fix them.
  - "Covariant subtyping of method arguments was observed 130 times," "mostly in a single file that implemented a visitor pattern over an AST" and "due to binary methods in class inheritance". They were fixed "through the use of a runtime check". Separately, "Programmers confused methods and functions" 52 times.
  - "We detected 98 uses of bivariant subtyping of arrays"; covariant ones were fixed with an immutable `CheckedArray` type.
- **Caveat:** One codebase, written by the language's own developers, in TypeScript 0.9.5 (no `strictFunctionTypes`, no generics-heavy library types of today). Counts are of type errors, not of bugs; the paper doesn't say whether any of the 130 was a real bug.
- **For the post:** The only measurement found of method-argument covariance in real TypeScript code: it was common, concentrated in visitors and binary methods, and fixable in hours.
- **Text:** `scratchpad/tvi-lit/C/text/rastogi-et-al-2015-safe-typescript.flow.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1145_2676726.2676971.json`

### 4.15 TypeScript 4.7 (May 2022) added optional `in`/`out` variance annotations, which Hejlsberg had floated in the 2.6 PR; they don't make method parameters strict, because a type's members are still checked with method bivariance. VERIFIED (4.7 release notes at `0821ab78`; PR #48240; #53798); My check (local run); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, PR #48240 _Optional variance annotations_ (opened 13 Mar 2022, merged 22 Mar 2022) https://github.com/microsoft/TypeScript/pull/48240 ; _TypeScript 4.7_ release notes, section _Optional Variance Annotations for Type Parameters_ https://github.com/microsoft/TypeScript-Website/blob/0821ab78cc011279042ca1028767db6f50d80be9/packages/documentation/copy/en/release-notes/TypeScript%204.7.md (live: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-7.html); v4.7.2 published 24 May 2022.
- **What it says:**
  - PR: "This is why TypeScript strictly doesn't need variance annotations." They assert a relation and are checked against the type's structure.
  - Release notes: "we're now able to explicitly specify variance on type parameters"; reasons are readability and "precision and speed"; "We don't necessarily recommend annotating every type parameter with its variance".
  - The notes' own error example uses a function-typed property (`set: (value: T) => void`). My check (`C/check/cases/annot`): `interface BoxMethod<out T> { set(value: T): void }` compiles; the property form is TS2636. Flow's comparison page says the same: TypeScript "keeps method shorthand bivariant even under an out/in annotation" (4.23).
- **Caveat:** Variance annotations apply only when comparing two instantiations of the same generic type (RyanCavanaugh on #53798, 4.11).
- **For the post:** Explicit variance exists in TypeScript now, but it doesn't close the method hole; only the property form does.
- **Text:** `scratchpad/tvi-lit/C/src/gh/TypeScript-pr-48240.json`, `scratchpad/tvi-lit/C/src/ts-website/TypeScript_4.7@0821ab78.md`, `scratchpad/tvi-lit/C/check/tsc-out-annotation.txt`, `scratchpad/tvi-lit/C/text/flow-vs-typescript.txt`

### 4.16 typescript-eslint's `method-signature-style` docs give variance as the rule's reason and warn that switching syntax can add or remove type errors. VERIFIED (docs source at `v8.74.0`)

- **Citation:** typescript-eslint, _method-signature-style_ rule docs, `packages/eslint-plugin/docs/rules/method-signature-style.mdx` at `v8.74.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/docs/rules/method-signature-style.mdx (live: https://typescript-eslint.io/rules/method-signature-style). Cross-reference: `func-style.md` 2.19 (same rule at `v8.72.0`).
- **What it says:**
  - "most of the time it doesn't matter which one you use." With `strictFunctionTypes`, "methods are always bivariant in their arguments, while function properties are contravariant."
  - "This means that switching from method syntax to property syntax (or vice versa)" "can cause TypeScript to report new type errors or stop reporting existing ones."
  - It quotes the FAQ list item and links PR #18654.
- **Caveat:** The rule's fix still makes that switch (4.9); the docs warn about it but the fixer doesn't check types.
- **For the post:** The rule's own docs say its fix can change type checking, which is the point of 4.9 and 4.10.
- **Text:** `scratchpad/tvi-lit/C/src/typescript-eslint/method-signature-style.mdx@v8.74.0.mdx`

### 4.17 Cardelli's 1984 paper (journal version 1988) gives the function subtyping rule TypeScript's strict mode follows: parameters contravariant, results covariant. VERIFIED (1988 full text, author's copy); 1984 version VERIFIED (metadata)

- **Citation:** Luca Cardelli, _A Semantics of Multiple Inheritance_, Information and Computation 76(2/3), 138–164, February 1988, https://doi.org/10.1016/0890-5401(88)90007-7 ; author's copy https://lucacardelli.name/Papers/Inheritance.pdf ; first version in G. Kahn, D. B. MacQueen and G. Plotkin (eds.), _Semantics of Data Types_, LNCS 173, Springer, 1984, pp. 51–67, https://doi.org/10.1007/3-540-13346-1_2
- **What it says:**
  - With `car ≤ vehicle`, `t → car ≤ t → vehicle`, and "every function on vehicles is also a function on cars", so `vehicle → t ≤ car → t`.
  - "Something interesting is happening here": "the subtype relation is inverted on the left hand side of the arrow".
  - [Rule6]: if σ' ≤ σ and τ ≤ τ' then σ → τ ≤ σ' → τ'.
- **Caveat:** Records with function-valued fields, not classes with methods; the 1984 version wasn't read (scan over the size limit), and the rule is attributed to 1984 by Castagna (4.19) and by Cardelli's own publication list.
- **For the post:** The origin of the contravariant-parameter rule, two sentences long.
- **Text:** `scratchpad/tvi-lit/C/text/cardelli-1988-semantics-multiple-inheritance.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1016_0890-5401_88_90007-7.json`, `scratchpad/tvi-lit/C/src/crossref/10.1007_3-540-13346-1_2.json`

### 4.18 Liskov and Wing (1994) make contravariant arguments and covariant results the signature part of behavioural subtyping, and say those rules only prevent type errors, not wrong behaviour. VERIFIED (author's copy, OCR scan)

- **Citation:** Barbara H. Liskov and Jeannette M. Wing, _A Behavioral Notion of Subtyping_, ACM TOPLAS 16(6), 1811–1841, November 1994, https://doi.org/10.1145/197320.197383 ; author's copy https://www.cs.cmu.edu/~wing/publications/LiskovWing94.pdf
- **What it says:**
  - On the type-level rules: "these rules are not strong enough to ensure" correctness for every subtype, "since all they do is ensure that no type errors will occur." Stacks and queues both have `put` and `get`: "According to the contravariance rule, either could be" "a legal subtype of the other."
  - Figure 4, the definition of the subtype relation, opens its methods clause with a contravariance-of-arguments rule and a covariance-of-result rule; the text calls them "the standard contra/covariance rules", with pre- and postconditions as their behavioural counterparts.
- **Caveat:** The scan's OCR garbles symbols in Figure 4, so the rules are described rather than quoted. The paper takes contravariance as given; it doesn't discuss bivariance.
- **For the post:** The source the Liskov substitution principle comes from treats contravariant parameters as the minimum; TypeScript's method rule is below that minimum.
- **Text:** `scratchpad/tvi-lit/C/text/liskov-wing-1994-behavioral-subtyping.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1145_197320.197383.json`

### 4.19 Castagna (1995) records the covariance-versus-contravariance debate: covariant method parameters are unsound yet had "tenacious defenders", partly because unsoundness in O2 "has not caused many problems in practice". VERIFIED (author's copy, full text)

- **Citation:** Giuseppe Castagna, _Covariance and Contravariance: Conflict without a Cause_, ACM TOPLAS 17(3), 431–447, May 1995, https://doi.org/10.1145/203095.203096 ; author's copy https://www.irif.fr/~gc/papers/toplas95.pdf
- **What it says:**
  - Covariant parameters lose type safety. "Despite its unsoundness, covariant specialization has its tenacious defenders" "and not without cause." Eiffel and O2 use it.
  - The binary-method problem (an `equal` method): under contravariance a natural number "can no longer be used where a real number is expected!"
  - On O2: "the unsoundness of the type-checker has not caused many problems in practice." So "many people prefer to give up type safety".
  - Castagna's thesis: "the choice between covariance and contravariance is a false problem"; "covariance and contravariance are not opposing views, but distinct concepts" (subtyping versus specialization, resolved with multiple dispatch).
- **Caveat:** The O2 claim is reported, not measured in the paper. Castagna's resolution relies on multi-method dispatch, which JavaScript doesn't have.
- **For the post:** Shows TypeScript's rare-in-practice argument (4.4, 4.12) is the same one object-oriented language designers made in the early 1990s.
- **Text:** `scratchpad/tvi-lit/C/text/castagna-1995-covariance-contravariance.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1145_203095.203096.json`

### 4.20 Eiffel chose covariant argument redefinition on purpose; Bertrand Meyer's 1995 fix was to ban "polymorphic catcalls", argued from users who "almost never run into such problems", and a 2007–2013 Eiffel design page says the ECMA standard doesn't specify how to reject them statically. ANECDOTAL (designer's keynote text and project wiki)

- **Citation:** Bertrand Meyer, _Static typing and other mysteries of life_ (text of the 1995 OOPSLA and TOOLS PACIFIC keynotes), https://archive.eiffel.com/doc/manuals/technology/typing/paper/page.html ; Bertrand Meyer, _Beware of polymorphic catcalls_, https://archive.eiffel.com/doc/manuals/technology/typing/cat.html ; _Comparison of catcall solutions_, dev.eiffel.com (created 23 Jun 2007, last edited 29 Aug 2013 by Conaclos, per the MediaWiki API) https://dev.eiffel.com/Comparison_of_catcall_solutions
- **What it says:**
  - Meyer's skier example redefines `share (other: GIRL)` in a subclass of `SKIER`. "This is the policy known as covariance"; Meyer credits the term to Cardelli and dismisses the contravariant policy that "some professors have been promoting".
  - "Covariance, of course, is not without its problems." A call through a `SKIER` reference passes the wrong subtype. Yet "Eiffel users universally report that they almost never run into such problems" "in real software development"; Meyer calls this "the static typing paradox".
  - The proposed rule: "Polymorphic catcalls are invalid." (a call is a catcall if some redefinition changes an argument type or export status; an entity is polymorphic if it can be attached to objects of more than one type, and Meyer counts every routine argument as polymorphic).
  - The 2007–2013 wiki page: "Currently the ECMA Eiffel standard does not specify how the occurrence of catcalls" "should be statically rejected."
- **Caveat:** A designer's keynote and a project wiki, not studies; the claim about what users report is unmeasured, and the keynote includes jokes this post shouldn't repeat. Whether current EiffelStudio enforces the catcall rule wasn't checked.
- **For the post:** The best-known language that made parameter covariance a feature, and the same rare-in-practice defence, in its designer's words.
- **Text:** `scratchpad/tvi-lit/C/text/meyer-1995-static-typing.txt`, `scratchpad/tvi-lit/C/text/meyer-eiffel-catcalls.txt`, `scratchpad/tvi-lit/C/text/eiffel-dev-comparison-catcall-solutions.txt`, `scratchpad/tvi-lit/C/src/eiffel/comparison-catcall-revisions.json`

### 4.21 Java and C# took the array half of the trade-off: arrays are covariant and every store is checked at run time (`ArrayStoreException`), which C#'s docs call "not type safe". VERIFIED (JLS SE 25 §10.5; Microsoft Learn); Vendor (Oracle; Microsoft)

- **Citation:** _The Java Language Specification, Java SE 25 Edition_, §10.5 _Array Store Exception_, https://docs.oracle.com/javase/specs/jls/se25/html/jls-10.html#jls-10.5 ; Microsoft Learn, _Covariance and Contravariance (C#)_ (`ms.date` 2015-07-20, last updated 2022-07-30), https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/concepts/covariance-contravariance/
- **What it says:**
  - JLS: for an array of reference type, "an assignment to a component of the array is checked at run time"; if incompatible, an `ArrayStoreException` is thrown. The example assigns a `ColoredPoint[]` to a `Point[]` and stores a `Point`.
  - C#: array covariance converts `string[]` to `object[]`, "But this operation is not type safe"; its example notes that storing `10` into an `object[]` that is really a `String[10]` throws at run time. Delegates and generic interfaces use declared `in`/`out` variance instead.
- **Caveat:** These languages check stores at run time; TypeScript erases types, so the same covariant array assignment in TypeScript fails silently (4.10 (d)), with no exception.
- **For the post:** TypeScript keeps arrays covariant like Java and C#, but without the runtime check that makes it safe there.
- **Text:** `scratchpad/tvi-lit/C/text/jls-se25-ch10-arrays.txt`, `scratchpad/tvi-lit/C/text/csharp-covariance-contravariance.txt`

### 4.22 Dart requires sound parameter types when overriding and makes the unsound case explicit with a `covariant` keyword checked at run time; its generics are still covariant with run-time checks, and statically checked variance has been an open request since 2019. VERIFIED (dart.dev docs, page dated 11 Dec 2026; dart-lang/language #524); Vendor (Google)

- **Citation:** Dart team, _The Dart type system_ (docs reflect Dart 3.14, page last updated 2026-12-11), https://dart.dev/language/type-system ; Erik Ernst (eernstg), dart-lang/language issue #524 _Feature: Statically checked declaration-site variance_ (14 Aug 2019, open, labels feature, variance, dart-4.0) https://github.com/dart-lang/language/issues/524
- **What it says:**
  - Overrides: a parameter must keep its type or widen it. "Don't 'tighten' the parameter type by replacing the type with a subtype".
  - "Some (rarely used) coding patterns rely on tightening a type"; the `covariant` keyword allows it: "This removes the static error and instead checks for an invalid argument type" at runtime. It can go on the superclass or subclass parameter, and on setters and fields.
  - Generics: "a List of Cat is a subtype of a List of Animal".
  - #524: Dart's covariant generics rule "is not sound"; "a program with no compile-time errors can fail with a type error" at run time (for example `xs.add(e)` on a `List<num>` that is really a `List<int>`). "Dynamically checked covariance enables many software designs". The issue proposes `out`, `in` and `inout`, and its description links 30 issues, gathered since April 2023, where the problem came up.
- **Caveat:** Dart 1 had bivariant overrides (4.24); the move to sound overrides came with Dart 2, which wasn't researched here beyond the current docs.
- **For the post:** A language that faced the same trade-off and made the unsafe override opt-in and visible per parameter, rather than tied to method syntax.
- **Text:** `scratchpad/tvi-lit/C/text/dart-type-system.txt`, `scratchpad/tvi-lit/C/src/gh/dart-language-issue-524.json`, `scratchpad/tvi-lit/C/src/gh/user-eernstg.json`

### 4.23 Flow checks method parameters contravariantly, makes method shorthand read-only and arrays invariant, and says it "never uses bivariance"; its docs present TypeScript's method rule as a bivariance hole. VERIFIED (flow.org docs, updated Nov–Dec 2026); Vendor (Meta)

- **Citation:** Meta, _Flow and TypeScript_ (last updated 26 Nov 2026), https://flow.org/en/docs/flow-vs-typescript/ ; _Objects_ (last updated 9 Dec 2026), https://flow.org/en/docs/types/objects/ ; _Type Variance_ (last updated 17 Nov 2026), https://flow.org/en/docs/lang/variance/
- **What it says:**
  - Comparison table: method parameters in TypeScript are "Bivariant for method syntax; function-typed fields are contravariant."; in Flow, "Contravariant." Mutable arrays: covariant in TypeScript, invariant in Flow. "Flow never uses bivariance."
  - "Method parameters are contravariant in Flow but bivariant in TS". Its example: a `StringComparator` passed where a `Comparator` taking `string | number` is expected, which crashes at run time in TypeScript. "The bivariance hole is invisible at the call site".
  - Objects page: "object properties written with method syntax are read-only"; a method slot is covariant at the property and contravariant in its inputs, while a mutable function-typed field is invariant.
  - "Mutable arrays are invariant in Flow, covariant in TS"; Flow's answer is `ReadonlyArray<T>`.
- **Caveat:** A competitor's docs about TypeScript, written to show Flow's advantages. The price of Flow's choice (invariant arrays, annotations) is stated but not measured.
- **For the post:** The other JavaScript type checker made the opposite choice, and says what it costs: arrays you can't widen without `ReadonlyArray`.
- **Text:** `scratchpad/tvi-lit/C/text/flow-vs-typescript.txt`, `scratchpad/tvi-lit/C/text/flow-objects.txt`, `scratchpad/tvi-lit/C/text/flow-variance.txt`

### 4.24 On 1,883 Dart 1 projects (2.4M LOC), switching bivariant function subtyping and method overriding to sound rules added 0.3 warnings per KLOC, and most sampled new warnings pointed at real mistakes. VERIFIED (full text, authors' copy)

- **Citation:** Gianluca Mezzetti, Anders Møller and Fabio Strocco, _Type Unsoundness in Practice: An Empirical Study of Dart_, DLS 2016, pp. 13–24, https://doi.org/10.1145/2989225.2989227 ; authors' copy https://cs.au.dk/~amoeller/papers/undart/paper.pdf
- **What it says:**
  - Method: every library and application on Dart's pub repository (2,093 projects, May 2016); 1,883 analysable with Dart 1.16.1, 2.4 M LOC. The authors modified the type checker to make each source of unsoundness sound in turn, including bivariant parameters and results in function subtyping and in method overriding, and counted new warnings.
  - Abstract: "unsoundness caused by bivariant function subtyping and method overriding" "does not seem to help programmers."
  - For each of the four bivariance categories alone: "We get only 0.3 new warnings/KLOC", "and in only 1% of the benchmarks we get more than 5 new warnings". All four fixed together: more than 5 new warnings in 2.8% of projects.
  - A manual sample of 51 new warnings (all categories): "roughly 2/3 of the warnings are categorized as 'good'" (easy-to-fix mistakes), and "none of the 20 warnings in the 'bad' category are caused by programmers" exploiting unsoundness.
  - They quote Dart's spec on covariant generics: "sound type rules for generics fly in the face of programmer intuition".
- **Caveat:** Dart, not TypeScript; Dart 1 code, written against a checker that warned rather than errored. Counts warnings, not bugs; the qualitative sample is 51 warnings. Dart's bivariant overriding is about class overrides, close to TypeScript's method case, but Dart didn't have TypeScript's structural typing or `@types` ecosystem. The PDF's DOI line is malformed (`10.1145/10.1145/...`); Crossref confirms `10.1145/2989225.2989227`.
- **For the post:** The best evidence found that removing method bivariance costs little in real code, with the caveat that it's another language. It cuts against the TypeScript FAQ's hundreds of errors (4.12), though those came from libraries and the DOM, which were built around the exemption.
- **Text:** `scratchpad/tvi-lit/C/text/mezzetti-moller-strocco-2016-type-unsoundness-dart.flow.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1145_2989225.2989227.json`

### 4.25 In six Java generic libraries, 32% of generic classes and interfaces had single-variance type parameters and 13% of generic method signatures were more restrictive than needed: variance is common, and people get it wrong by hand. VERIFIED (full text, authors' copy)

- **Citation:** John Altidor, Shan Shan Huang and Yannis Smaragdakis, _Taming the Wildcards: Combining Definition- and Use-Site Variance_, PLDI 2011, pp. 602–613, https://doi.org/10.1145/1993498.1993569 ; authors' copy https://yanniss.github.io/variance-pldi11.pdf
- **What it says:**
  - Method: a modular inference of definition-site variance for Java, applied to six generic libraries including `java.*`.
  - "32% of the generic classes and interfaces have single-variance type parameters." "13% of all signatures of methods using generics are" "found to use too-restricted types." Abstract: 20–58% of definitions single-variance depending on the library; "up to 91% of existing wildcard annotations are unnecessary".
- **Caveat:** Java's explicit wildcards, not TypeScript's inferred structural variance or method bivariance. It shows how often variance matters and how often hand-written variance is off, nothing about TypeScript methods.
- **For the post:** Context only: if the post argues for explicit variance, this is evidence that hand-written variance annotations are often wrong.
- **Text:** `scratchpad/tvi-lit/C/text/altidor-huang-smaragdakis-2011-taming-wildcards.flow.txt`, `scratchpad/tvi-lit/C/src/crossref/10.1145_1993498.1993569.json`

---

## 5. The rules and their fixes

### 5.1 `consistent-type-definitions` began as a request for the opposite: Sindre Sorhus asked typescript-eslint to enforce type aliases, and PR #463 answered with a two-way rule that kept `interface` as the default, released in v1.11.0 (June 2019). VERIFIED (issue #142, PR #463, release notes)

- **Citation:** sindresorhus (Sindre Sorhus), _[no-type-alias] Support enforcing the inverse_, typescript-eslint/typescript-eslint #142, 26 Jan 2019, closed 20 Jul 2019, https://github.com/typescript-eslint/typescript-eslint/issues/142 ; otofu-square, _feat(eslint-plugin): add `consistent-type-definitions` rule_, PR #463, opened 24 Apr 2019, merged 20 Jun 2019 (commit `ec87d067a8`), https://github.com/typescript-eslint/typescript-eslint/pull/463 ; release v1.11.0, 23 Jun 2019, https://github.com/typescript-eslint/typescript-eslint/releases/tag/v1.11.0
- **What it says:**
  - Sindre Sorhus wanted the inverse of `no-type-alias`: "I actually prefer them", and "I want to use type aliases as long as the compiler permits it." The issue listed two remaining differences (a class can't implement a union alias; aliases don't merge) and linked TSLint #3248 (5.11).
  - bradzacher (Brad Zacher, a typescript-eslint team member), the same day: "I've gotten used to writing type statements for everything."
  - PR #463 first proposed a `prefer-type-alias` rule as the inverse of `prefer-interface`, then became `consistent-type-definitions` with an `interface` or `type` option. bradzacher closed #142: "This was fixed in #463".
  - The v1.11.0 release notes list the new rule with PR #463 and commit `ec87d06`. Containment checked: `ec87d067a8` is in v1.11.0 and not in v1.10.2 (`check/release-containment.txt`).
- **Caveat:** the request and the first comments came from people who preferred type aliases; the default `interface` was kept from `prefer-interface` (5.2), not argued in the thread.
- **For the post:** the rule exists in both directions because someone wanted aliases; the default came from what it replaced.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-142.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-142-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-463.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-release-v1.11.0.txt`, `scratchpad/tvi-lit/D/check/release-containment.txt`

### 5.2 The default came from `prefer-interface`, which eslint-plugin-typescript put in its recommended config in December 2018 with TSLint's reason, "can be implemented, extended and merged"; typescript-eslint deprecated it for `consistent-type-definitions` and dropped it from `recommended` in v2.0.0. VERIFIED (source, docs and configs at the commits and tags named)

- **Citation:** armano2, _Add rule `prefer-interface`_, bradzacher/eslint-plugin-typescript PR #238, merged 16 Dec 2018, https://github.com/bradzacher/eslint-plugin-typescript/pull/238 ; bradzacher, _[FEAT] Recommended config_, PR #261, merged 22 Dec 2018, https://github.com/bradzacher/eslint-plugin-typescript/pull/261 ; `lib/rules/prefer-interface.js` and `docs/rules/prefer-interface.md` at `2087aac`, https://github.com/bradzacher/eslint-plugin-typescript/blob/2087aac3e5f371b4d65e8edfa622a38a8c0bb806/docs/rules/prefer-interface.md ; `lib/configs/recommended.json` at `1.0.0-rc.0`, https://github.com/bradzacher/eslint-plugin-typescript/blob/1.0.0-rc.0/lib/configs/recommended.json ; typescript-eslint `prefer-interface` source and docs at `ec87d067a8`, https://github.com/typescript-eslint/typescript-eslint/blob/ec87d067a83c3b36790fb0f6c07145a80e738ec5/packages/eslint-plugin/docs/rules/prefer-interface.md ; `recommended.json` at `v1.13.0` and `v2.0.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v1.13.0/packages/eslint-plugin/src/configs/recommended.json , https://github.com/typescript-eslint/typescript-eslint/blob/v2.0.0/packages/eslint-plugin/src/configs/recommended.json ; bradzacher, _feat(eslint-plugin)!: change recommended config_, PR #729, merged 13 Aug 2019, https://github.com/typescript-eslint/typescript-eslint/pull/729 ; PR #739, _feat(eslint-plugin)!: remove deprecated rules_, merged 24 Jul 2019, https://github.com/typescript-eslint/typescript-eslint/pull/739
- **What it says:**
  - The rule's docs (both repositories): "Interfaces are generally preferred over type literals" "because interfaces can be implemented, extended and merged." Its message: 'Use an interface instead of a type literal.' Its source set `recommended: "error"`.
  - eslint-plugin-typescript `1.0.0-rc.0` recommended config: `"typescript/prefer-interface": "error"`. typescript-eslint `v1.13.0` recommended: `"@typescript-eslint/prefer-interface": "error"`.
  - At `ec87d067a8` the typescript-eslint rule is `deprecated: true` with `replacedBy: ['consistent-type-definitions']`, and its docs say it is deprecated in favour of `consistent-type-definitions` and list TSLint's `interface-over-type-literal` as the equivalent.
  - PR #739 removed deprecated rules (merged 24 Jul 2019) and PR #729 changed the recommended config for v2 (released 13 Aug 2019). `recommended.json` at `v2.0.0` has neither `prefer-interface` nor `consistent-type-definitions`.
- **Caveat:** PR #729 points to issue #651 for what was included and why; #651 wasn't read for this rule.
- **For the post:** the "implemented, extended and merged" reason is TSLint's 2016 rationale (5.10), copied twice; and through v1.13.0 typescript-eslint's `recommended` config turned it on.
- **Text:** `scratchpad/tvi-lit/D/src/tseslint/eslint-plugin-typescript-docs-prefer-interface@2087aac.md`, `scratchpad/tvi-lit/D/src/tseslint/eslint-plugin-typescript-prefer-interface@2087aac.js`, `scratchpad/tvi-lit/D/src/tseslint/eslint-plugin-typescript-recommended@1.0.0-rc.0.json`, `scratchpad/tvi-lit/D/src/tseslint/docs-prefer-interface@ec87d067a8.md`, `scratchpad/tvi-lit/D/src/tseslint/src-prefer-interface@ec87d067a8.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-v1.13.0-recommended.json`, `scratchpad/tvi-lit/D/src/tseslint/configs-v2.0.0-recommended.json`, `scratchpad/tvi-lit/D/text/gh/eslint-plugin-typescript-pr-238.txt`, `scratchpad/tvi-lit/D/text/gh/eslint-plugin-typescript-pr-261.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-729.txt`

### 5.3 Since v6 `consistent-type-definitions` is in typescript-eslint's `stylistic` configs; `method-signature-style` has only ever been in `all`. VERIFIED (config sources at `v5.62.0`, `v6.0.0` and `v8.74.0`)

- **Citation:** typescript-eslint `packages/eslint-plugin/src/configs/strict.ts` at `v5.62.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v5.62.0/packages/eslint-plugin/src/configs/strict.ts ; `stylistic.ts` and `strict.ts` at `v6.0.0` (released 10 Jul 2023), https://github.com/typescript-eslint/typescript-eslint/blob/v6.0.0/packages/eslint-plugin/src/configs/stylistic.ts ; `src/configs/flat/{all,stylistic,stylistic-type-checked,strict,strict-type-checked,recommended}.ts` at `v8.74.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/src/configs/flat/stylistic.ts , https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/src/configs/flat/all.ts ; JoshuaKGoldberg (Josh Goldberg), _feat(eslint-plugin): rework configs: recommended, strict, stylistic; -type-checked_, PR #5251, merged 15 Feb 2023, https://github.com/typescript-eslint/typescript-eslint/pull/5251
- **What it says:**
  - `v5.62.0` `strict`: `'@typescript-eslint/consistent-type-definitions': 'warn'`.
  - `v6.0.0` `stylistic`: `'@typescript-eslint/consistent-type-definitions': 'error'`; `v6.0.0` `strict` doesn't have it.
  - `v8.74.0`: `consistent-type-definitions` is in `all`, `stylistic` and `stylistic-type-checked`; `prefer-function-type` is in the same three; `method-signature-style` is only in `all`; `strict`, `strict-type-checked` and `recommended` have none of them. The rule source declares `recommended: 'stylistic'`; `method-signature-style` declares no `recommended`.
  - Same as `func-style.md` 2.18 found at `v8.72.0`.
- **Caveat:** the strict config's history before v5.62.0 wasn't traced.
- **For the post:** both linters that copy typescript-eslint treat interface-over-alias as opinion (stylistic), and nobody upstream recommends `method-signature-style` by default; Ultracite turning both on at error is its own choice (see notes).
- **Text:** `scratchpad/tvi-lit/D/src/tseslint/configs-v5.62.0-strict.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-v6.0.0-stylistic.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-v6.0.0-strict.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-all@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-stylistic@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-stylistic-type-checked@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-strict@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-strict-type-checked@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/configs-flat-recommended@v8.74.0.ts`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-5251.txt`

### 5.4 At v8.74.0 `consistent-type-definitions` reports only an alias whose whole type is an object literal, fixes it by editing three token ranges, and its docs call the two forms "generally very similar"; the docs' table of differences leaves out implicit index signatures, the one that breaks the fix (7.17). VERIFIED (source and docs at `v8.74.0`, docs PR #10731)

- **Citation:** `packages/eslint-plugin/src/rules/consistent-type-definitions.ts` and `docs/rules/consistent-type-definitions.mdx` at `v8.74.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/src/rules/consistent-type-definitions.ts , https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/docs/rules/consistent-type-definitions.mdx ; JoshuaKGoldberg, _Docs: Add explanation of the differences & preference between interfaces and types in consistent-type-definitions_, issue #10227, 29 Oct 2024, https://github.com/typescript-eslint/typescript-eslint/issues/10227 ; JoshuaKGoldberg, _docs(eslint-plugin): [consistent-type-definitions] add FAQs_, PR #10731, merged 24 Feb 2025, https://github.com/typescript-eslint/typescript-eslint/pull/10731
- **What it says:**
  - Selector `TSTypeAliasDeclaration[typeAnnotation.type='TSTypeLiteral']`, so intersections, unions and mapped types aren't matched. A parenthesized literal is matched (5.19); its fix once left a trailing parenthesis (#10233, 7.24). Message `interfaceOverType`: ``Use an `interface` instead of a `type`.`` Default option `'interface'`; `fixable: 'code'`, no suggestions.
  - The fix replaces the `type` keyword with `interface`, replaces everything from the end of the token before `=` (comments included) up to `{` with one space, and deletes from the closing `}` to the end of the statement. The source comment on the `'type'` direction reads "remove automatically fix when the interface is within a declare global", citing #2707; that guard applies only to the `'type'` option (7.18).
  - Docs: "The two are generally very similar, and can often be used interchangeably." FAQ: "There are very few differences between interfaces and object types in TypeScript." Its table has rows for object shapes, general and edge-case performance ("Large, complex logical types can be optimized better with interfaces by TypeScript's type checker."), "Traditional semantics" ("Interfaces are typically the default in much -though not all- of the TypeScript community."), non-object shapes, logical types and merging. It has no row for index signatures or assignability to `Record`.
  - On performance: "Almost never." On the default: "Interfaces are the prevailing, most common style in TypeScript."
  - When Not To Use It: for manual choice, or "if your project is a dependency or dependent of another project" that relies on one style, with disable comments instead of turning the rule off.
  - Issue #10227 asked for the FAQ and for neutrality: "I think we'll want to stay away from putting forward opinions."
- **Caveat:** the docs' performance claims are the maintainers' summary; section 3 covers the TypeScript wiki and the measurements.
- **For the post:** the rule's own docs say the choice barely matters, and the fix is applied silently with plain `--fix`, yet the one difference the docs leave out is what breaks fixed code.
- **Text:** `scratchpad/tvi-lit/D/src/tseslint/src-consistent-type-definitions@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/docs-consistent-type-definitions@v8.74.0.mdx`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-10227.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-10731.txt`

### 5.5 Asked twice to switch the default to `type`, typescript-eslint said no: the majority still write interfaces, merging is rare, and interfaces are easier for TypeScript to name in declarations. ANECDOTAL (maintainers' comments on issues #8316 and #11940)

- **Citation:** e-oz, _Configs: consistent-type-definitions should have 'type' as default, not 'interface'_, typescript-eslint #8316, 30 Jan 2024, closed not planned, https://github.com/typescript-eslint/typescript-eslint/issues/8316 ; eskwisit, _Configs: consistent-type-definitions does not comply with any recommendation from TypeScript_, #11940, 7 Jan 2026, closed not planned, https://github.com/typescript-eslint/typescript-eslint/issues/11940
- **What it says:**
  - bradzacher on #8316: "The majority of the TS community still defaults to interfaces." "Declaration merging is really rare overall". "Interfaces are also easier for TS to name in type declarations" and "This gap is closing but still slightly in favour of interfaces."
  - bradzacher on #11940: "The rule is optional - it isn't in our recommended set." The default "picks the one which represented the historically higher usage in the ecosystem."
- **Caveat:** "majority" and "historically higher usage" are maintainers' impressions; no count is given in either thread. The declaration-naming claim is about emitted `.d.ts` files and isn't measured there.
- **For the post:** the default rests on community habit, which the corpus counts can test.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-8316.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-8316-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11940.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11940-comments.txt`

### 5.6 typescript-eslint keeps both fixers purely syntactic and has refused, in 2019, 2023 and 2026, to use type information to avoid fixes that break type checking; its stated test for a safe fix is runtime safety. ANECDOTAL (maintainers' comments); VERIFIED (issue metadata)

- **Citation:** Hoishin, _[consistent-type-definitions] auto fix causes type error_, #718, 18 Jul 2019, closed 12 Sep 2019, https://github.com/typescript-eslint/typescript-eslint/issues/718 ; tylerlaprade, _Bug: [consistent-type-definitions] Introduces bugs and errors when declaration-merging_, #7137, 23 Jun 2023, closed not planned (labels `working as intended`), https://github.com/typescript-eslint/typescript-eslint/issues/7137 ; TiMESPLiNTER, _Enhancement: [consistent-type-definitions] allow `type` when `interface` would need an implicit index signature it can't have_, #12653, 3 Aug 2026, closed, https://github.com/typescript-eslint/typescript-eslint/issues/12653 ; andreww2012, _docs: `method-signature-style` autofix impacts type-checking behavior_, #11806, 28 Nov 2025, closed by docs PR #12037, https://github.com/typescript-eslint/typescript-eslint/issues/11806
- **What it says:**
  - #718 (index signatures, 7.17). bradzacher: "Reading more into it, it's by design, and there's no way around it." "We straight up can't detect this case." and "This is a no-go perf wise." Hoishin: "The auto fix shouldn't cause type error like this." bradzacher: "I feel like having the fixer is too valuable for this rule."
  - #7137 (merging, `type` option). bradzacher: "This is working as intended and a known problem"; detecting it needs type information, and the case is "a fraction of a percent of all types you write". The advice is a disable comment.
  - #12653 (Express's `ParamsDictionary`). kirkwaiblinger (Kirk Waiblinger): "Using type information for this rule is a nonstarter." "It's a breaking change to address a very-edge case".
  - #11806 (`method-signature-style`). andreww2012: "the autofix cannot be considered safe (I expect autofixes not to alter logic)". kirkwaiblinger: "Making the change can break the build" and "In my mind autofix safety tends to be about _runtime_ safety (and ergonomics)."
- **Caveat:** these are maintainers' positions in issue threads, not documented policy. The `method-signature-style` docs did gain a warning after #11806 (5.8).
- **For the post:** the fixers were never meant to preserve type checking; type errors after `--fix` are expected and left to the compiler or a disable comment.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-718.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-718-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-7137.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-7137-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-12653.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-12653-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11806.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11806-comments.txt`

### 5.7 `method-signature-style` came from a user who noticed method syntax is looser under strict mode; phaux wrote it with `property` as the default "to enforce maximum correctness", released in v2.27.0 (April 2020). VERIFIED (issue #1598, PR #1685, original docs at `c49d771ba6`, release notes)

- **Citation:** nstepien, _Add a new rule to enforce a method syntax_, typescript-eslint #1598, 12 Feb 2020, https://github.com/typescript-eslint/typescript-eslint/issues/1598 ; phaux, _feat(eslint-plugin): new rule method-signature-style_, PR #1685, opened 6 Mar 2020, merged 3 Apr 2020, https://github.com/typescript-eslint/typescript-eslint/pull/1685 ; `docs/rules/method-signature-style.md` at `c49d771ba6`, https://github.com/typescript-eslint/typescript-eslint/blob/c49d771ba62f1a21d3c1aec106341daddfcd3c9a/packages/eslint-plugin/docs/rules/method-signature-style.md ; release v2.27.0, 6 Apr 2020, https://github.com/typescript-eslint/typescript-eslint/releases/tag/v2.27.0
- **What it says:**
  - nstepien found "the shorthand method syntax is looser type-wise than the non-shorthand syntax", with an object literal whose method narrowed a parameter and drew no error.
  - The original docs: `"property"`: "Use this to enforce maximum correctness together with TypeScript's strict mode." `"method"`: "Use this if you aren't using TypeScript's strict mode and prefer this style." They quoted the TypeScript FAQ on bivariance and linked TypeScript PR #18654.
  - On the PR, boris-petrov asked "how are we supposed to handle overloaded methods?" and bradzacher answered with an intersection of function types: "Under the hood this is essentially how TS does overloads."
  - v2.27.0's notes list the new rule with PR #1685. Containment: `c49d771ba6` is in v2.27.0, not v2.26.0.
- **Caveat:** at release the fixer turned overloads into duplicate properties (7.19); the intersection fix came a month later.
- **For the post:** unlike `consistent-type-definitions`, this rule was argued from type safety, not style, from the start.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1598.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-1685.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-1685-comments.txt`, `scratchpad/tvi-lit/D/src/tseslint/docs-method-signature-style@c49d771ba6.md`, `scratchpad/tvi-lit/D/text/gh/tseslint-release-v2.27.0.txt`, `scratchpad/tvi-lit/D/check/release-containment.txt`

### 5.8 At v8.74.0 the `method-signature-style` fix rewrites overloads as an intersection, writes `any` for a missing return type, and skips methods returning `this`, anything inside a `declare`/`namespace` block, getters and setters; each exception came from a bug report. VERIFIED (source and docs at `v8.74.0`; PRs and release notes named)

- **Citation:** `packages/eslint-plugin/src/rules/method-signature-style.ts` and `docs/rules/method-signature-style.mdx` at `v8.74.0`, https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/src/rules/method-signature-style.ts , https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/docs/rules/method-signature-style.mdx ; PRs #1861 (bradzacher, 7 Apr 2020) https://github.com/typescript-eslint/typescript-eslint/pull/1861 , #1966 (sosukesuzuki, merged 4 May 2020) https://github.com/typescript-eslint/typescript-eslint/pull/1966 , #2678 (aggmoulik, merged 19 Oct 2020) https://github.com/typescript-eslint/typescript-eslint/pull/2678 , #2708 (a-tarasyuk, 25 Oct 2020) https://github.com/typescript-eslint/typescript-eslint/pull/2708 , #2836 (bradzacher, 1 Dec 2020) https://github.com/typescript-eslint/typescript-eslint/pull/2836 , #4777 (timdeschryver, merged 3 Apr 2022) https://github.com/typescript-eslint/typescript-eslint/pull/4777 , #11813 (JoshuaKGoldberg, merged 16 Dec 2025, released in v8.50.1) https://github.com/typescript-eslint/typescript-eslint/pull/11813 , #12447 (mnaoumov, merged 6 Jul 2026, released in v8.63.0) https://github.com/typescript-eslint/typescript-eslint/pull/12447 , #12037 (andreahlert, merged 17 Feb 2026) https://github.com/typescript-eslint/typescript-eslint/pull/12037
- **What it says:**
  - Messages: `errorMethod` 'Shorthand method signature is forbidden. Use a function property instead.'; `errorProperty` for the `method` option; and a suggestion message for converting a `readonly` property. `fixable: 'code'`, `hasSuggestions: true`, default `'property'`, no `recommended`.
  - Overloads in one body become `name: ((...) => R1) & ((...) => R2)` (#1966, #2708). A method with no return type gets `any`: "we just make it explicit here so we can do the fix" (added by #2836 to stop a crash on such methods). No fix when the return type mentions `this` (#11813), when any ancestor is a `TSModuleDeclaration` (#2678: `declare global`, `declare module`, `namespace`), and getters and setters aren't reported (#4777). In `method` mode a `readonly` function property gets a suggestion, not a fix (#12447).
  - Docs at v8.74.0: "The two are very similar;" "most of the time it doesn't matter which one you use." Then: switching "can cause TypeScript to report new type errors or stop reporting existing ones." The `property` example labels the intersection "this is equivalent to the overload".
  - When Not To Use It gained (PR #12037, after #11806): "Running the autofix across many files at once could introduce multiple TypeScript errors," with advice to adopt it incrementally.
  - Release notes v8.50.1 list "ignore methods that return" `this` (#11813); v8.63.0 list the `readonly` suggestion (#12447).
- **Caveat:** the module-declaration guard looks only at ancestors in the same file; a global augmentation in a script file or a `.d.ts` without a `declare` block is still fixed (7.21). "Equivalent to the overload" doesn't hold for assignability under `strictFunctionTypes` (7.19).
- **For the post:** the fixer's exceptions are a list of past breakages, and it still fixes the cases that cost the most (variance, merged globals).
- **Text:** `scratchpad/tvi-lit/D/src/tseslint/src-method-signature-style@v8.74.0.ts`, `scratchpad/tvi-lit/D/src/tseslint/docs-method-signature-style@v8.74.0.mdx`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-2836-files.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-1966.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-2678.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-11813.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-12447.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-12037.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-release-v8.50.1.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-release-v8.63.0.txt`

### 5.9 An open draft typescript-eslint PR (November 2026) would stop the `type` direction from fixing interfaces that merge, offer only a suggestion where they might, and extend the `this` exception to overload siblings. VERIFIED (PR metadata and patches at head `c91e16fbef`; draft, unmerged)

- **Citation:** JoshuaKGoldberg, _fix(eslint-plugin): fix bugs found reviewing every rule_, typescript-eslint PR #13228, opened 21 Nov 2026, draft, open (last updated 8 Dec 2026, head `c91e16fbefa96093cfd9a693b6858f83159d5f6e`), https://github.com/typescript-eslint/typescript-eslint/pull/13228
- **What it says:**
  - The PR body says it ran a rule-review skill built from past reviews over every rule and fixed the findings; the AI-policy checkbox is ticked.
  - `consistent-type-definitions`, `type` option only: a new `getInterfaceMerging` helper returns `merged` when another interface or class of the same name exists (a type alias of that name would then be a duplicate identifier), and `mergeable` inside `declare global`, `declare module` or an ambient namespace, in `.d.ts` files, and for a top-level interface named after a lib type in a script file. Merged: report with no fix. Mergeable: "Where other declarations can merge with the interface, the fix" "may not compile, so it's only suggested".
  - `method-signature-style`: the `this` check now covers every overload of the name, not just the reported one.
  - Neither change touches the `interface` direction, so the line-comment bug in 7.25 isn't addressed.
- **Caveat:** a draft; it may change or not merge. Not in any release.
- **For the post:** only if it lands: typescript-eslint would then treat merging as a reason to withhold the fix, the position it declined in #7137 (5.6).
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-pr-13228.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-13228-rule-patches.txt`

### 5.10 TSLint's `interface-over-type-literal` (4.2.0, December 2016) came from rules written for DefinitelyTyped; it was in `tslint:recommended` through 5.x and was removed in 6.0.0 as one of the "annoying formatting rules". VERIFIED (source and configs at the tags named, issue #1844, PRs #1890, #2617, #4871, CHANGELOG)

- **Citation:** _New rules for linting type declarations_, palantir/tslint #1844 (author account deleted, shown as `ghost`), 11 Dec 2016, https://github.com/palantir/tslint/issues/1844 ; _Add `interface-over-type-literal` rule_, PR #1890 (account `ghost`; commit author "Andy"), merged 17 Dec 2016, https://github.com/palantir/tslint/pull/1890 ; `src/rules/interfaceOverTypeLiteralRule.ts` at `6.1.3`, https://github.com/palantir/tslint/blob/6.1.3/src/rules/interfaceOverTypeLiteralRule.ts ; `src/configs/latest.ts` at `4.5.1`, `recommended.ts` at `5.0.0` and `5.20.1` and `6.1.3`, https://github.com/palantir/tslint/blob/5.0.0/src/configs/recommended.ts , https://github.com/palantir/tslint/blob/6.1.3/src/configs/recommended.ts ; JoshuaKGoldberg, _Removed annoying formatting rules from recommended ruleset_, PR #4871, merged 7 Oct 2019 (commit `a108465ba1`), https://github.com/palantir/tslint/pull/4871 ; `CHANGELOG.md` at `6.1.3`, https://github.com/palantir/tslint/blob/6.1.3/CHANGELOG.md
- **What it says:**
  - #1844 offered rules from Microsoft's types-publisher (for DefinitelyTyped) that "most may be of general use", including `interface-over-type-literal`, `no-empty-interface`, `unified-signatures` and a `functional-interfaces` rule preferring a function type alias over a call-signature interface. nchen63 replied "I like it" to the interface rule.
  - The rule: "Prefer an interface declaration over a type literal" with the rationale "Interfaces are generally preferred over type literals" "because interfaces can be implemented, extended and merged." Type `style`, `hasFix: true`, message "Use an interface instead of a type literal."
  - CHANGELOG: new rule in v4.2.0 (#1890, released 23 Dec 2016); a fixer in v5.2.0 (#2617). In `tslint:latest` at 4.5.1 and in `tslint:recommended` at 5.0.0 and 5.20.1; gone from `recommended` at 6.1.3, while `callable-types` stays.
  - Commit `a108465ba1` deletes `"interface-over-type-literal": true` from `recommended.ts`; PR #4871 says it fixes #3248 among others. TSLint 6.0.0 was released 21 Jan 2020.
- **Caveat:** the deleted GitHub account can't be linked to a person from the API; only the commit author name "Andy" is recorded.
- **For the post:** the interface preference entered linting from DefinitelyTyped's declaration-file conventions, and TSLint itself later demoted it to a formatting opinion.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tslint-releases-selected.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-issue-1844.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-issue-1844-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-pr-1890.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-commits-interfaceOverTypeLiteralRule.txt`, `scratchpad/tvi-lit/D/src/tslint/interfaceOverTypeLiteralRule@6.1.3.ts`, `scratchpad/tvi-lit/D/src/tslint/CHANGELOG@6.1.3.md`, `scratchpad/tvi-lit/D/src/tslint/configs-latest@4.5.1.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-recommended@5.0.0.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-recommended@5.20.1.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-recommended@6.1.3.ts`, `scratchpad/tvi-lit/D/text/gh/tslint-commit-a108465ba1.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-pr-4871.txt`

### 5.11 The TSLint thread that removed it holds the earliest record found of the autofix breaking code (an index signature, 2019; a hand conversion on the rule's advice broke the same way in 2017, 1.13) and a 2017 maintainer note that interfaces "used to be cached" while aliases were recomputed. ANECDOTAL (issue comments); VERIFIED (issue metadata)

- **Citation:** navels, _interface-over-type-literal shouldn't be recommended_, palantir/tslint #3248, 25 Sep 2017, closed, https://github.com/palantir/tslint/issues/3248
- **What it says:**
  - ajafff (Klaus Meinhardt), 26 Sep 2017: "Since a type alias and an interface can be used (almost) interchangeably", and "interfaces used to be cached while anonymous types like type aliases" "were recomputed for ever usage." "That performance gap will be almost gone with the next typescript version."
  - adidahiya (Adi Dahiya), 16 Nov 2018: `tslint:recommended` "should remove this overly-opinionated rule configuration as a breaking change".
  - lukescott, 7 Mar 2019: "The recommendation actually breaks code." After `tslint --fix` turned `type Foo` into `interface Foo`, passing it to a function taking an index-signature interface failed with "Index signature is missing in type 'Foo'." And "IMO, any rule that breaks code should not be a recommendation."
- **Caveat:** ajafff's performance remark names no TypeScript version or measurement; treat it as a 2017 maintainer's recollection. The performance question belongs to other sections.
- **For the post:** the index-signature failure was reported against the first linter to automate this fix, two years before typescript-eslint's #718 (7.17).
- **Text:** `scratchpad/tvi-lit/D/text/gh/tslint-issue-3248.txt`, `scratchpad/tvi-lit/D/text/gh/tslint-issue-3248-comments.txt`

### 5.12 TSLint's `prefer-method-signature` (4.4.0, January 2017) enforced the opposite of `method-signature-style`, on the premise that the two forms were "semantically equivalent"; `strictFunctionTypes` arrived nine months later and exempted methods. VERIFIED (source and configs at `6.1.3` and `5.14.0`, PR #2028, TypeScript #13148 comment, TypeScript PR #18654 metadata)

- **Citation:** andy-hanson (Andy Hanson), _Add `prefer-method-signature` rule_, palantir/tslint PR #2028, merged 14 Jan 2017, https://github.com/palantir/tslint/pull/2028 ; `src/rules/preferMethodSignatureRule.ts` at `6.1.3`, https://github.com/palantir/tslint/blob/6.1.3/src/rules/preferMethodSignatureRule.ts ; `src/configs/all.ts` at `5.14.0` and `6.1.3`, https://github.com/palantir/tslint/blob/5.14.0/src/configs/all.ts ; sandersn (Nathan Shively-Sanders), comment on microsoft/TypeScript #13148, 3 Jan 2017, https://github.com/microsoft/TypeScript/issues/13148#issuecomment-270204165 ; ahejlsberg (Anders Hejlsberg), _Strict function types_, microsoft/TypeScript PR #18654, merged 2 Oct 2017, https://github.com/microsoft/TypeScript/pull/18654 ; Vendor (Microsoft) for the TypeScript items
- **What it says:**
  - PR #2028: the rule recommends `foo(): void` over `foo: () => void`. "It looks like these will be semantically equivalent in TS2.2." "(And were in 2.0.)", citing the TypeScript comment.
  - That comment is about object spread, not parameter checking: "in 2.1, you can control own-enumerable in interfaces with a syntactic distinction" (a property signature is own-enumerable, a method isn't).
  - The rule's message: "Use a method signature instead of a property signature of function type." `hasFix: true`; no rationale field. It isn't in `tslint:recommended` at 5.0.0, 5.20.1 or 6.1.3; it is in `tslint:all` (5.14.0 and 6.1.3).
  - TypeScript PR #18654 (merged 2 Oct 2017) made parameter checking stricter for function types "except those originating in method or construcor declarations" (sic).
- **Caveat:** "semantically equivalent" was written before `strictFunctionTypes`; whether it was ever true for spread or `this` isn't settled here.
- **For the post:** the opposite rule existed, with a fixer, and its premise was overtaken by a compiler change; the variance argument for `property` is post-2017.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tslint-pr-2028.txt`, `scratchpad/tvi-lit/D/text/gh/TypeScript-issue-13148-comment-270204165.txt`, `scratchpad/tvi-lit/D/src/tslint/preferMethodSignatureRule@6.1.3.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-all@5.14.0.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-all@6.1.3.ts`, `scratchpad/tvi-lit/D/src/tslint/configs-recommended@6.1.3.ts`, `scratchpad/tvi-lit/D/text/gh/TypeScript-pr-18654.txt`

### 5.13 Oxlint's `typescript/consistent-type-definitions` (ported April 2024 from typescript-eslint's tests) applies the alias-to-interface rewrite as a safe fix everywhere; only the `type` direction inside `declare global` is marked dangerous. VERIFIED (source and rule metadata at `oxlint_v1.96.0`, PRs); Vendor (VoidZero)

- **Citation:** `crates/oxc_linter/src/rules/typescript/consistent_type_definitions.rs` at `oxlint_v1.96.0`, https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/rules/typescript/consistent_type_definitions.rs ; `crates/oxc_linter/src/fixer/fix.rs` at the same tag, https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/fixer/fix.rs ; todor-a, PR #2885 (merged 10 Apr 2024) https://github.com/oxc-project/oxc/pull/2885 and PR #3045 (fixer, merged 22 Apr 2024, closes #2933) https://github.com/oxc-project/oxc/pull/3045 ; camc314, PRs #14909 (29 Oct 2025) https://github.com/oxc-project/oxc/pull/14909 , #16745 (11 Dec 2025) https://github.com/oxc-project/oxc/pull/16745 , #16998 (17 Dec 2025) https://github.com/oxc-project/oxc/pull/16998 , #30371 (26 Nov 2026) https://github.com/oxc-project/oxc/pull/30371 ; shuxiachai, PR #29634 (16 Nov 2026) https://github.com/oxc-project/oxc/pull/29634
- **What it says:**
  - Metadata: `typescript, style, conditional_fix_dangerous, version = "0.2.17"`. The rule list of the installed 1.96.0 shows fix `conditional_dangerous_fix`, not recommended.
  - Messages name the two keywords; the fix's help is "Convert this type alias to an interface." The doc comment copies typescript-eslint's "generally very similar" wording.
  - It matches `without_parenthesized()`, so `type A = ({ ... })` is reported (#16998, after bradzacher's report #14911). The `interface` direction always uses `diagnostic_with_fix` (safe). The `type` direction uses `diagnostic_with_dangerous_fix` only when an ancestor is `TSGlobalDeclaration` (#16745, whose body says "generated with help from Claude Opus 4.5"); inside `declare module` it is a safe fix (7.18).
  - #30371 edits the keyword, the `=` and the trailing tokens separately, "matching typescript-eslint", and when a line comment precedes `=` the line break is kept, "so the body does not end up inside the comment." (7.25)
  - Oxc's fix kinds: a suggestion "may change the meaning of the code."; dangerous fixes and suggestions "may break the code."
  - PR #3045 copied typescript-eslint's fix test cases. Containment: all the PRs above are in `oxlint_v1.96.0` (`check/release-containment.txt`).
- **Caveat:** "safe" here is Oxc's label for a fix kind; the fix can still break type checking (7.17, 7.26).
- **For the post:** in Oxlint this rewrite runs under plain `--fix`, alongside formatting-level fixes.
- **Text:** `scratchpad/tvi-lit/D/src/oxc/consistent_type_definitions@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/D/src/oxc/fixer-fix@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/D/check/oxlint-rules.json`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-2885.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-3045.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-16745.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-16998.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-30371.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-14911.txt`

### 5.14 Oxlint's `typescript/method-signature-style` (Oxlint 1.68.0, June 2026) reports but has no fix. VERIFIED (source and rule metadata at `oxlint_v1.96.0`, PR #22679); Vendor (VoidZero)

- **Citation:** `crates/oxc_linter/src/rules/typescript/method_signature_style.rs` at `oxlint_v1.96.0`, https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/rules/typescript/method_signature_style.rs ; baevm, _feat(linter/typescript): implement `method-signature-style` rule_, PR #22679, opened 22 May 2026, merged 1 Jun 2026, https://github.com/oxc-project/oxc/pull/22679 ; camc314, earlier attempt PR #19599, closed unmerged 26 Mar 2026, https://github.com/oxc-project/oxc/pull/19599
- **What it says:**
  - Message "Use a property signature instead of a method signature." with help "Replace the method signature with a property whose type is a function type." (the `method` option has the mirror pair). Metadata `typescript, style, pending, version = "1.68.0"`; the installed rule list shows fix `pending`.
  - Its doc comment copies typescript-eslint's docs, including the bivariance paragraph and "this is equivalent to the overload".
  - PR #22679: "It uses all upstream test cases." (with four setter cases edited to type-check). Copilot and a Codex bot reviewed it, as did camc314.
- **Caveat:** no recorded reason for leaving out the fixer.
- **For the post:** under Oxlint the rule is a report only, so the variance and merging breakages in 7.19–7.22 come from ESLint and Biome's fixes, or from whoever edits by hand (including agents).
- **Text:** `scratchpad/tvi-lit/D/src/oxc/method_signature_style@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/D/check/oxlint-rules.json`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-22679.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-19599.txt`

### 5.15 Biome's `useConsistentTypeDefinitions` (2.1.4, August 2025) is not recommended, defaults to information severity, has only an unsafe fix, and skips empty and parenthesized literals. VERIFIED (source and options at `2.6.10`, CHANGELOG, PRs, `biome explain`)

- **Citation:** `crates/biome_js_analyze/src/lint/style/use_consistent_type_definitions.rs` at `2bd04a2562`, https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/crates/biome_js_analyze/src/lint/style/use_consistent_type_definitions.rs ; `packages/@biomejs/biome/CHANGELOG.md` at the same commit, https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/packages/@biomejs/biome/CHANGELOG.md ; jakeleventhal, PR #7053, opened 28 Jul 2025, merged 5 Aug 2025, https://github.com/biomejs/biome/pull/7053 ; ematipico, PR #7758 (promotion), https://github.com/biomejs/biome/pull/7758 ; siketyan, PR #8921, merged 31 Jan 2026, https://github.com/biomejs/biome/pull/8921
- **What it says:**
  - Metadata: `version: "2.1.4"`, `sources: &[RuleSource::EslintTypeScript("consistent-type-definitions").same()]`, `recommended: false`, `severity: Severity::Information`, `fix_kind: FixKind::Unsafe`. `biome explain` (installed 2.6.10): "Fix: unsafe", "Default severity: info".
  - Diagnostic, as printed: "Use of the type detected." with the note "The codebase should use a consistent coding style for the definition of types." Fix label "Use interface.".
  - It converts only when the alias's type is directly an object type (a parenthesized literal isn't) with at least one member: "Empty object type declarations will be left as-is" because of `noEmptyInterface` (#8921, CHANGELOG 2.3.14: "can cause an infinite loop when both rules are enabled."). The `type` style skips interfaces with `extends`.
  - CHANGELOG: added in 2.1.4 (#7053, resolving discussion #7036); promoted from nursery to `style` in 2.3.0 (#7758). Options default `style: interface`.
- **Caveat:** Biome's unsafe fixes run only with `--write --unsafe`; Ultracite sets the rule to `error` with `style: "interface"`.
- **For the post:** of the three linters, only Biome labels the rewrite unsafe.
- **Text:** `scratchpad/tvi-lit/D/src/biome/biome_js_analyze_src_lint_style_use_consistent_type_definitions.rs@2.6.10`, `scratchpad/tvi-lit/D/src/biome/biome_rule_options_src_use_consistent_type_definitions.rs@2.6.10`, `scratchpad/tvi-lit/D/src/biome/biome-CHANGELOG@2.6.10.md`, `scratchpad/tvi-lit/D/check/biome-explain-useConsistentTypeDefinitions.txt`, `scratchpad/tvi-lit/D/check/out/biome-report.nocolor.txt`, `scratchpad/tvi-lit/D/text/gh/biome-pr-7053.txt`, `scratchpad/tvi-lit/D/text/gh/biome-pr-8921.txt`

### 5.16 Biome's `useConsistentMethodSignatures` (nursery in 2.3.14, unsafe fix in 2.4.9, `style` in 2.5.0) explains the variance difference in its docs and diagnostic, and its fix skips overloads, methods without a return type and `readonly` properties. VERIFIED (source at `2.6.10`, CHANGELOG, PRs); the fix PR was written with AI help

- **Citation:** `crates/biome_js_analyze/src/lint/style/use_consistent_method_signatures.rs` at `2bd04a2562`, https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/crates/biome_js_analyze/src/lint/style/use_consistent_method_signatures.rs ; Bertie690, PR #8786, opened 17 Jan 2026, merged 31 Jan 2026, https://github.com/biomejs/biome/pull/8786 ; ViniciusDev26, PR #9544, merged 22 Mar 2026, https://github.com/biomejs/biome/pull/9544 ; `crates/biome_analyze/src/rule.rs` at `2bd04a2562` (fix kinds), https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/crates/biome_analyze/src/rule.rs
- **What it says:**
  - Metadata: `version: "2.3.14"`, `recommended: false`, `fix_kind: FixKind::Unsafe`, source `method-signature-style` (same). Default `style` is property.
  - Docs walk through an `Emitter` whose method accepts a narrower `SpecialEvent` and whose property can't, and say "Using one form consistently avoids unexpected differences in type checking." Without `strictFunctionTypes`, "the choice is only stylistic."
  - Diagnostic: "Prefer using property-style over method-style method signatures." Notes: "Property-style function declarations also allow for stricter type checking" when `strictFunctionTypes` is on, and a pointer to the `style` option.
  - PR #8786: "No code fix is currently implemented". PR #9544: "This PR was written with the assistance of Claude Code (AI)." It skips overloads, which "would require generating intersection types", and `readonly` properties; the source also returns no fix for a method without a return type annotation.
  - CHANGELOG: nursery rule in 2.3.14 (#8786), unsafe fix in 2.4.9 (#9544), promoted in 2.5.0.
  - Biome's fix kinds: unsafe fixes "Usually these fixes remove comments, or change" "the semantic of the program."
- **Caveat:** unlike typescript-eslint, Biome's fix has no exception for `this` return types or for `declare` blocks (5.19, 7.20, 7.21).
- **For the post:** the only one of the three whose diagnostic tells the user why the property form is preferred.
- **Text:** `scratchpad/tvi-lit/D/src/biome/biome_js_analyze_src_lint_style_use_consistent_method_signatures.rs@2.6.10`, `scratchpad/tvi-lit/D/src/biome/biome_rule_options_src_use_consistent_method_signatures.rs@2.6.10`, `scratchpad/tvi-lit/D/src/biome/biome_analyze-rule.rs@2.6.10`, `scratchpad/tvi-lit/D/src/biome/biome-CHANGELOG@2.6.10.md`, `scratchpad/tvi-lit/D/check/biome-explain-useConsistentMethodSignatures.txt`, `scratchpad/tvi-lit/D/check/out/biome-report.nocolor.txt`, `scratchpad/tvi-lit/D/text/gh/biome-pr-8786.txt`, `scratchpad/tvi-lit/D/text/gh/biome-pr-9544.txt`

### 5.17 Deno's linter has neither rule; DefinitelyTyped's current ESLint config enforces `interface` but not the property style, and dtslint, its TSLint predecessor, inherited `interface-over-type-literal` and switched `prefer-method-signature` off. VERIFIED (rule lists and configs at the refs named)

- **Citation:** denoland/deno_lint `src/rules` at `0.84.1` and at `main` (`e9ae6b7739`), https://github.com/denoland/deno_lint/tree/0.84.1/src/rules ; denoland/deno `Cargo.toml` at `cce5534201` (pins `deno_lint = "=0.84.1"`), https://github.com/denoland/deno/blob/cce553420133a4c6369cf56a3105df85cf0746a8/Cargo.toml ; microsoft/DefinitelyTyped-tools `packages/eslint-plugin/src/configs/all.ts` at `7fa455229a`, https://github.com/microsoft/DefinitelyTyped-tools/blob/7fa455229a94204a53e4b4ac77989ad72267f6a0/packages/eslint-plugin/src/configs/all.ts ; microsoft/dtslint (archived) `dtslint.json` and `package.json` at `1ccb5736f1`, https://github.com/microsoft/dtslint/blob/1ccb5736f1e99a81db56df8b59625fd64d8bc061/dtslint.json
- **What it says:**
  - deno_lint 0.84.1 has 122 files in `src/rules` (121 on `main`); none is about interface versus type or method signatures. Related ones: `no_empty_interface`, `adjacent_overload_signatures`, `ban_types`. Deno's CLI adds `no_sloppy_imports` and `no_slow_types`.
  - DefinitelyTyped-tools' `all` config sets `"@typescript-eslint/consistent-type-definitions": "error"` (default `interface`) and `no-empty-interface`, and no `method-signature-style` or `prefer-function-type`. Its own rules include `prefer-declare-function` and `no-single-declare-module`.
  - dtslint 4.2.1 (TSLint 5.14.0) extends `tslint:all`, which has `interface-over-type-literal`, `prefer-method-signature` and `callable-types`. dtslint's file sets `"prefer-method-signature": false, // TODO?` and `"callable-types": false`, and leaves `interface-over-type-literal` on.
- **Caveat:** the DefinitelyTyped repository's own lint config wasn't read; it may differ from the plugin's `all`.
- **For the post:** the declaration-file community that originated the interface preference still enforces it, but has never enforced either method style.
- **Text:** `scratchpad/tvi-lit/D/src/other/deno_lint-rules-0.84.1.txt`, `scratchpad/tvi-lit/D/src/other/deno_lint-rules-main-e9ae6b7739.txt`, `scratchpad/tvi-lit/D/src/other/deno-Cargo.toml@cce5534`, `scratchpad/tvi-lit/D/src/other/deno-cli-lint-rules@cce5534.txt`, `scratchpad/tvi-lit/D/src/other/dt-tools-configs-all@7fa4552.ts`, `scratchpad/tvi-lit/D/src/other/dt-tools-eslint-plugin-rules@7fa455229a.txt`, `scratchpad/tvi-lit/D/src/other/dtslint.json@1ccb5736f1`, `scratchpad/tvi-lit/D/src/other/dtslint-package.json@1ccb5736f1`, `scratchpad/tvi-lit/D/src/tslint/configs-all@5.14.0.ts`

### 5.18 Popular shared configs split: xo enforces `type` and turned `method-signature-style` off for six years over "weird TypeScript issues" before re-enabling it in November 2026; eslint-config-love enforces `interface` and the property style. VERIFIED (configs and commits at the refs named); ANECDOTAL (the commit comments)

- **Citation:** sindresorhus, commits `3183fad515` (7 Apr 2020) and `60c6062eb6` (17 Oct 2020) in xojs/eslint-config-xo-typescript (archived; merged into eslint-config-xo), https://github.com/xojs/eslint-config-xo-typescript/commit/60c6062eb6cd6e8412e73b4a0a66433996131467 ; `index.js` at `94546ef2ab`, https://github.com/xojs/eslint-config-xo-typescript/blob/94546ef2ab2495414f4aad8fee39d7e3e45bf911/index.js ; commit `0ec8dd1a79` (16 Nov 2026) in xojs/eslint-config-xo, https://github.com/xojs/eslint-config-xo/commit/0ec8dd1a799d9b6dcecc311978c6bc9f6f847888 ; `source/typescript-rules.js` at `v9.0.0` (released 12 Dec 2026), https://github.com/xojs/eslint-config-xo/blob/v9.0.0/source/typescript-rules.js ; mightyiam/eslint-config-love `src/plugin-usage/typescript-eslint.ts` at `v158.0.0`, https://github.com/mightyiam/eslint-config-love/blob/v158.0.0/src/plugin-usage/typescript-eslint.ts ; eslint-plugin-functional `docs/rules/prefer-property-signatures.md` at `v10.0.1`, https://github.com/eslint-functional/eslint-plugin-functional/blob/v10.0.1/docs/rules/prefer-property-signatures.md
- **What it says:**
  - xo: `consistent-type-definitions` set to `'type'`. `method-signature-style` was added on 7 Apr 2020, the day after v2.27.0, then commented out: "Disabled for now as it causes too many weird TypeScript issues." "I'm not sure whether the problems are caused by bugs in TS" "or problems in my types." The 2020 TODO said 2022; by `94546ef2ab` it said 2026.
  - Commit `0ec8dd1a79` (titled "Update dependencies") re-enabled it: "The property style keeps parameter types strictly checked, as the method shorthand is bivariant." It is in v9.0.0.
  - eslint-config-love v158.0.0: `'consistent-type-definitions': ['error', 'interface']`, `'method-signature-style': ['error']`, `'prefer-function-type': ['error']`.
  - eslint-plugin-functional `prefer-property-signatures` (in its `stylistic` config, needs type information) prefers property signatures because only they can be `readonly`, and notes the property form doesn't support overloading.
- **Caveat:** three configs, picked because their sources could be opened, not a survey. The xo comments don't say which TypeScript issues they were.
- **For the post:** a maintainer of a large config ran into this rule's type-checking side effects and backed off for six years; the major shared configs disagree on the default.
- **Text:** `scratchpad/tvi-lit/D/text/gh/xo-typescript-commit-3183fad515.txt`, `scratchpad/tvi-lit/D/text/gh/xo-typescript-commit-60c6062eb6.txt`, `scratchpad/tvi-lit/D/src/other/xo-typescript-index.js@94546ef`, `scratchpad/tvi-lit/D/text/gh/eslint-config-xo-commit-0ec8dd1a79.txt`, `scratchpad/tvi-lit/D/src/other/eslint-config-xo-typescript-rules.js@v9.0.0`, `scratchpad/tvi-lit/D/src/other/eslint-config-love-typescript-eslint.ts@v158.0.0`, `scratchpad/tvi-lit/D/src/other/functional-docs-prefer-property-signatures@v10.0.1.md`, `scratchpad/tvi-lit/D/check/release-containment.txt`

### 5.19 On the same 32 declarations the three linters agree on what to report except two aliases, and disagree on what to fix: Oxlint fixes every alias and no method, ESLint fixes most of both, Biome changes nothing without `--unsafe`. My check (local run, 13 Dec 2026)

- **Citation:** cases `ctd.ts`, `msig.ts`, `msig-noreturn.ts`, `global-script.ts` and `combo.ts` in `scratchpad/tvi-lit/D/check/cases/` (ambient modules in `libs.d.ts`); runs by `check/run.sh`; versions in the header.
- **What it says:** 16 alias cases (C1–C16) and 15 method cases (M1–M15) plus G1 (a script-file augmentation of `ObjectConstructor`). Only the two focus rules were on. The original files type-check except M15 (`TS7010`, implicit `any` return), by design.

  | Case | Oxlint report / `--fix` | ESLint report / `--fix` | Biome report / `--write --unsafe` |
  | --- | --- | --- | --- |
  | Plain, generic default, call-only, export, `export default`, `declare type`, same-line code (C1, C2, C4, C8–C10, C14) | reported / fixed, compiles | reported / fixed, compiles | reported / fixed, compiles (inline literals re-indented with a trailing space) |
  | Parenthesized `type A = ({...})` (C3) | reported / fixed | reported / fixed | not reported |
  | Empty `type A = {}` (C5) | reported / fixed | reported / fixed | not reported |
  | Comments around `=` (C6) | fixed; comment between `=` and `{` dropped | same | same |
  | Line comment before `=` (C7) | fixed, line break kept, compiles | fixed, `{` swallowed by the comment: `TS1005` | fixed, `{` swallowed: `TS1005`, `TS1128` |
  | In `declare global`, `declare module`, `namespace` (C11–C13) | reported / fixed | reported / fixed | reported / fixed |
  | Intersection, union, mapped (C15, C16) | not reported | not reported | not reported |
  | Methods M1, M3–M6, M9, M11 | reported / not fixed | reported / fixed | reported / fixed |
  | Overloads (M2, M10) | reported / not fixed | reported / intersection | reported / not fixed |
  | Getter/setter (M7), `readonly` property (M14) | not reported | not reported | not reported |
  | `clone(): this` (M8) | reported / not fixed | reported / not fixed | reported / `clone: () => this` |
  | In `declare global` (M12), in `declare module` merging with a lib method (M13) | reported / not fixed | reported / not fixed | reported / fixed; M13 then fails `TS2717` |
  | Script-file `ObjectConstructor.keys` (G1) | reported / not fixed | reported / fixed: `TS2717`, `TS2322` | reported / fixed: `TS2717`, `TS2322` |
  | No return type (M15) | reported / not fixed | reported / `noReturn: () => any`, `TS7010` gone | reported / not fixed |
  - Messages as printed: Oxlint ``Use `interface` instead of `type`.`` (help "Convert this type alias to an interface.") and "Use a property signature instead of a method signature."; ESLint ``Use an `interface` instead of a `type` `` and "Shorthand method signature is forbidden. Use a function property instead"; Biome "Use of the type detected." and "Prefer using property-style over method-style method signatures." Oxlint labels the alias at the `type` keyword, ESLint at the name, Biome the whole declaration.
  - Oxlint's output was identical with `--fix`, `--fix-suggestions` and `--fix-dangerously`. Biome's plain `--write` changed nothing. ESLint reported 34 problems, 31 fixable (M8, M12, M13 not).

- **Caveat:** hand-written cases chosen to probe edges, not a sample of real code. With both rules on, M9 and M10 (type literals) were also converted to interfaces by the first rule, as expected.
- **For the post:** a ready-made table for the paragraph on what each linter does; the C7 and M15 rows are new findings (7.23, 7.25).
- **Text:** `scratchpad/tvi-lit/D/check/out/oxlint-report.txt`, `scratchpad/tvi-lit/D/check/out/eslint-report.txt`, `scratchpad/tvi-lit/D/check/out/biome-report.nocolor.txt`, `scratchpad/tvi-lit/D/check/out/oxlint-fix.diff`, `scratchpad/tvi-lit/D/check/out/eslint-fix.diff`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe.diff`, `scratchpad/tvi-lit/D/check/out/oxlint-fix.tsc.txt`, `scratchpad/tvi-lit/D/check/out/eslint-fix.tsc.txt`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe.tsc.txt`, `scratchpad/tvi-lit/D/check/out/original.tsc.txt`, `scratchpad/tvi-lit/D/check/out/noreturn.tsc.txt`

---

## 6. Configs and style guides

### 6.1 typescript-eslint has put `consistent-type-definitions` in its `stylistic` config since v6 (July 2023), after one major version in `strict`; `method-signature-style` is in no shared config but `all`. VERIFIED (rule metadata at `v4.33.0`, `v5.62.0`, `v6.0.0`; configs and shared-configs docs at `v8.74.0`)

- **Citation:** typescript-eslint, _Shared Configs_ (`docs/users/Shared_Configurations.mdx`) and `packages/eslint-plugin/src/configs/flat/stylistic.ts` at tag `v8.74.0` (commit `5987e7c9768739cda34069ccd381be1d4e173119`), https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/docs/users/Shared_Configurations.mdx ; https://github.com/typescript-eslint/typescript-eslint/blob/v8.74.0/packages/eslint-plugin/src/configs/flat/stylistic.ts ; rule source at https://github.com/typescript-eslint/typescript-eslint/blob/v5.62.0/packages/eslint-plugin/src/rules/consistent-type-definitions.ts and https://github.com/typescript-eslint/typescript-eslint/blob/v6.0.0/packages/eslint-plugin/src/rules/consistent-type-definitions.ts
- **What it says:**
  - At `v8.74.0`, `consistent-type-definitions` is `'error'` (default option `interface`) in `stylistic`, `stylistic-type-checked` and `all`; `method-signature-style` appears only in `all`, and its metadata has no `recommended` key.
  - History of the rule's `recommended` field: none in `v4.33.0` (category "Stylistic Issues"), `'strict'` in `v5.62.0`, `'stylistic'` from `v6.0.0` (released 10 Jul 2023). `method-signature-style` was `recommended: false` in v4 and v5.
  - The docs describe `stylistic` as "Rules considered to be best practice for modern TypeScript codebases," "but that do not impact program logic." and suggest `recommended` plus `stylistic` "to start".
- **Caveat:** Section 5 has the rule docs and fixers in detail. The "do not impact program logic" line sits awkwardly with the index-signature difference (1.6, 1.12), which a conversion can expose; see 7.1.
- **For the post:** Anyone who extends `stylistic` gets the interface rule without choosing it; that is how it reached Next.js, Astro, Babel and tRPC, which then turned it off (6.18).
- **Text:** `scratchpad/tvi-lit/E/src/configs/tseslint-v8.74.0-docs_users_Shared_Configurations.mdx`, `scratchpad/tvi-lit/E/src/configs/tseslint-v8.74.0-packages_eslint-plugin_src_configs_flat_stylistic.ts`, `scratchpad/tvi-lit/E/src/configs/tseslint-v4.33.0-consistent-type-definitions.ts`, `scratchpad/tvi-lit/E/src/configs/tseslint-v5.62.0-consistent-type-definitions.ts`, `scratchpad/tvi-lit/E/src/configs/tseslint-v6.0.0-consistent-type-definitions.ts`

### 6.2 XO enforces `type`, not `interface`, and its author calls declaration merging an anti-pattern; XO turned `method-signature-style` on in 2020, off six months later for "weird TypeScript issues", and back on in November 2026 for bivariance. VERIFIED (commits and issues via `gh api`); ANECDOTAL (one maintainer's reasons)

- **Citation:** Sindre Sorhus, xojs/eslint-config-xo-typescript commits `f63e6d95` (26 Jun 2019), `3183fad5` (7 Apr 2020), `60c6062e` (17 Oct 2020), `7decafc7` (4 Jun 2022); issues #57 (Jonah Snider, Jun 2022) and #63 (fregante, Aug 2022); xojs/eslint-config-xo commit `0ec8dd1a` (16 Nov 2026) and `source/typescript-rules.js` at `d32819e5`, https://github.com/xojs/eslint-config-xo/blob/d32819e5db26ea6ad95967ae11bb0979ab35e583/source/typescript-rules.js ; https://github.com/xojs/eslint-config-xo-typescript/issues/57 ; https://github.com/xojs/eslint-config-xo-typescript/issues/63 ; https://github.com/xojs/eslint-config-xo-typescript/commit/60c6062eb6cd6e8412e73b4a0a66433996131467 ; https://github.com/xojs/eslint-config-xo/commit/0ec8dd1a799d9b6dcecc311978c6bc9f6f847888
- **What it says:**
  - 2019: the rule was added commented out with `'type'`: "Disabled because it's not fully usable yet". Before 2022 the comment read "I just don't want to deal with the churn yet."
  - #57 asked to enable it and noted "It may be worth revisiting the decision to prefer `type` over `interface`." citing Jamieson's post (6.4). Sindre Sorhus enabled it with `'type'` (commit `7decafc7`, "Fixes #57").
  - #63 asked to drop it: "This rule’s autofix breaks code like declaration merging," citing a Rosenwasser tweet. The reply: "Declaration merging is IMHO an anti-pattern that should be used sparingly" and "in general, I think `type` is better." Closed as not planned. fregante: "I'm literally this close to publishing" a less idealistic fork.
  - `method-signature-style`: added 7 Apr 2020; disabled 17 Oct 2020 with "Disabled for now as it causes too many weird TypeScript issues." and "I'm not sure whether the problems are caused by bugs in TS" "or problems in my types." The TODO moved from 2022 to 2026.
  - 16 Nov 2026 (in a commit titled "Update dependencies"): "The property style keeps parameter types strictly checked, as the method shorthand is bivariant." The rule is `'error'` at HEAD; `consistent-type-definitions` is `['error', 'type']`.
- **Caveat:** The "weird TypeScript issues" were never written down, so they can't be checked. XO's `type` direction fails the other way: converting an interface someone merges into breaks the merge (#63; also 7.10).
- **For the post:** The best-known shared config that picks `type` gives a reason (merging is dangerous) opposite to the reasons for `interface`; and XO, which tried the method rule early, backed off for six years without a recorded cause.
- **Text:** `scratchpad/tvi-lit/E/text/gh/xo-ts-commit-f63e6d95cf.txt`, `scratchpad/tvi-lit/E/text/gh/xo-ts-commit-7decafc7a9.txt`, `scratchpad/tvi-lit/E/text/gh/xo-ts-commit-60c6062eb6.txt`, `scratchpad/tvi-lit/E/text/gh/xo-ts-issue-57.txt`, `scratchpad/tvi-lit/E/text/gh/xo-ts-issue-63.txt`, `scratchpad/tvi-lit/E/text/gh/xo-eslint-config-commit-0ec8dd1a79.txt`, `scratchpad/tvi-lit/E/src/configs/xo-typescript-rules.js@d32819e5db26ea6ad95967ae11bb0979ab35e583`

### 6.3 eslint-config-love (formerly eslint-config-standard-with-typescript) has required interfaces since 2019 and property signatures since 2020; its maintainer says contravariance is "the only reason" for the method rule and kept it against a mixin complaint. VERIFIED (config at `ba4b6e7b`, changelog, issues #1062 and #1327); ANECDOTAL (maintainer's account)

- **Citation:** Shahar Or (mightyiam) and contributors, _eslint-config-love_ `src/plugin-usage/typescript-eslint.ts` and `CHANGELOG.md` at `ba4b6e7bb344073830df1edc165a87ee5e4f4146` (v158.0.0); issue #1062 _@typescript-eslint/method-signature-style and the mixin pattern_ (opened 19 Feb 2023, closed 4 Nov 2023), https://github.com/mightyiam/eslint-config-love/blob/ba4b6e7bb344073830df1edc165a87ee5e4f4146/src/plugin-usage/typescript-eslint.ts ; https://github.com/mightyiam/eslint-config-love/issues/1062 ; https://github.com/mightyiam/eslint-config-love/issues/1327
- **What it says:**
  - At HEAD: `'consistent-type-definitions': ['error', 'interface']` and `'method-signature-style': ['error']` (default `property`). The interface setting is present from v9.0.0 (30 Aug 2019) without a changelog entry giving a reason; `method-signature-style` arrived in v17.0.0 (16 May 2020) as a breaking change, commit `aecc59e5`.
  - #1062 (reported against ts-standard 12.0.2): a property-style interface member plus a class method in a mixin gives TS2425, so the reporter faced "mutually exclusive requirements of TS and ESlint".
  - mightyiam's recap (14 Oct 2023): "The reason—the only reason—for enabling this rule" is contravariant checking under `strictFunctionTypes`; "that is the only benefit of this rule, it seems." After rewriting the example with abstract classes: "we don't see 'can't do mixin pattern' as a reason to disable this rule."
  - A follow-up (#1327) on unbound methods closed with "I think we're happy with `no-unsafe-*` rules."
- **Caveat:** One maintainer team's view. TS2425 is reproduced in 7.15.
- **For the post:** The one recorded reason for the method rule in this config is the variance argument, stated as the only benefit.
- **Text:** `scratchpad/tvi-lit/E/src/configs/eslint-config-love-typescript-eslint.ts@ba4b6e7`, `scratchpad/tvi-lit/E/src/configs/eslint-config-love-CHANGELOG.md@ba4b6e7`, `scratchpad/tvi-lit/E/text/gh/love-issue-1062.txt`, `scratchpad/tvi-lit/E/text/gh/love-issue-1327.txt`, `scratchpad/tvi-lit/E/text/gh/love-commit-aecc59e5cf.txt`

### 6.4 Google's TypeScript guide says to prefer interfaces over object type aliases, for consistency and because of "interesting technical reasons" on a 2020 blog post; that post's example is a function-type alias, and the post itself says TypeScript 4.2 may make its reasons "less compelling". VERIFIED (guide at google/styleguide `6bd108a8` and `bfa71446`; Jamieson's post); Vendor (Google)

- **Citation:** Google, _Google TypeScript Style Guide_, "Prefer interfaces over type literal aliases" (`tsguide.md` at `6bd108a865999fd4b3233d4b2879e4832cac0ee9`, 11 Dec 2026; first published as `tsguide.html` in commit `bfa71446db07c5f9dd6abecbef5309e09e52b672`, 2 Jan 2021), https://google.github.io/styleguide/tsguide.html#prefer-interfaces ; https://github.com/google/styleguide/blob/6bd108a865999fd4b3233d4b2879e4832cac0ee9/tsguide.md ; Nicholas Jamieson, _TypeScript: Prefer Interfaces_, 26 Oct 2020, https://ncjamieson.com/prefer-interfaces/
- **What it says:**
  - "when declaring types for objects, use interfaces instead of a type" "alias for the object literal expression."
  - Why: "under the principle of just choosing one out of two forms to prevent variation," plus "interesting technical reasons to prefer interface" (a link to Jamieson's post), and a quote of "the TypeScript team lead": "There is no benefit to type aliases" "when there are so many issues around display/perf." The section is the same in the 2021 original.
  - Elsewhere the guide prefers interface `extends` to `Pick<>` because interfaces make grouping explicit, "improves IDE support, allows better optimization".
  - Jamieson's post attributes the quote to Daniel Rosenwasser and builds on a Rob Palmer thread about a 700 KB declaration file. Its demonstration is `type ReadCallback = (content: string) => string;`, a function type: scoped inside an IIFE, the alias is inlined into the `.d.ts` output, while an interface in the same place is a compile error. No object type literal appears. A note at the top: "the reasons for preferring interfaces might be less compelling." after TypeScript 4.2's alias preservation.
- **Caveat:** The guide's technical reason rests on a secondary post whose example isn't the construct the rule converts, and which hedges itself. Google's own `gts` doesn't enforce the rule (6.5). On what 4.2 changed, see 1.10.
- **For the post:** The most cited style guide's performance reason traces to display and `.d.ts` inlining of function-type aliases in 2020, not to object aliases today.
- **Text:** `scratchpad/tvi-lit/E/src/docs/google-tsguide-6bd108a865999fd4b3233d4b2879e4832cac0ee9.md`, `scratchpad/tvi-lit/E/text/google-tsguide-2021-bfa71446db.txt`, `scratchpad/tvi-lit/E/text/ncjamieson-prefer-interfaces.txt`

### 6.5 Google's own linter config (gts) and the Airbnb TypeScript config set neither rule. VERIFIED (gts at `bd623c03`; eslint-config-airbnb-typescript at `a81480ef`)

- **Citation:** Google, _gts_ v7.0.0, `src/index.js` at `bd623c03dc9f319b64564cac7478162734739599` (16 Jan 2026), https://github.com/google/gts/blob/bd623c03dc9f319b64564cac7478162734739599/src/index.js ; Matt Turnbull, _eslint-config-airbnb-typescript_, `lib/shared.js` at `a81480efa6b0e3f6dbaf4dbf6317142bc58fbb3a` (archived; last commit 12 May 2025), https://github.com/iamturns/eslint-config-airbnb-typescript/blob/a81480efa6b0e3f6dbaf4dbf6317142bc58fbb3a/lib/shared.js
- **What it says:**
  - gts extends `tseslint.configs.recommended` only and names neither rule, so the interface preference in Google's guide (6.4) isn't enforced by Google's public tool.
  - The Airbnb TypeScript config only swaps Airbnb's base rules for typescript-eslint equivalents; it names neither rule. Its README says the repo is archived. Airbnb's own guide (airbnb/javascript) has no TypeScript section.
- **Caveat:** Absence in a config isn't a stated position.
- **For the post:** Two of the most installed configs leave the choice alone.
- **Text:** `scratchpad/tvi-lit/E/src/configs/gts-src-index.js@bd623c0`, `scratchpad/tvi-lit/E/src/configs/airbnb-typescript-shared.js@a81480e`, `scratchpad/tvi-lit/E/src/configs/airbnb-typescript-README.md@a81480e`

### 6.6 Anthony Fu's config requires interfaces and property signatures; the method rule went in on 3 Feb 2024, the day Matt Pocock's "Method Shorthand Syntax Considered Harmful" was published, with the article as its only comment. VERIFIED (config at `bb201369`; commit `d205d0d3`)

- **Citation:** Anthony Fu, _@antfu/eslint-config_ v10.0.0, `src/configs/typescript.ts` at `bb2013690a517ea9b369d36d79a5708356326a64` (23 Oct 2026); commit `d205d0d368c9151a4a52d3dbb327447a4a33d3c0` (3 Feb 2024), https://github.com/antfu/eslint-config/blob/bb2013690a517ea9b369d36d79a5708356326a64/src/configs/typescript.ts ; https://github.com/antfu/eslint-config/commit/d205d0d368c9151a4a52d3dbb327447a4a33d3c0
- **What it says:**
  - `'ts/consistent-type-definitions': ['error', 'interface']` (no comment) and `'ts/method-signature-style': ['error', 'property']` with a trailing link to totaltypescript.com/method-shorthand-syntax-considered-harmful.
  - The commit is titled "feat: enable `method-signature-style`" and dated 2024-02-03 18:31 UTC; the article's CMS record says it was created 2024-02-03 10:49 UTC (6.17).
- **Caveat:** No reason is recorded for the interface choice.
- **For the post:** Shows how quickly one article moved a widely used config (see also TanStack and tRPC in 6.17).
- **Text:** `scratchpad/tvi-lit/E/src/configs/antfu-typescript.ts@bb20136`, `scratchpad/tvi-lit/E/text/gh/antfu-commit-d205d0d368.txt`, `scratchpad/tvi-lit/E/text/totaltypescript-method-shorthand-2026-12-13.raw.html`

### 6.7 MetaMask's shared config forbids interfaces because "they don't work with our `Json` type": the index-signature difference, turned into a style rule. VERIFIED (PR #216, merged 15 Dec 2021; config at `cc6b6b76`); ANECDOTAL (one team's reasons)

- **Citation:** Erik Marks (rekmarks), _Forbid TypeScript interfaces_, MetaMask/eslint-config PR #216 (opened 29 Nov 2021, merged 15 Dec 2021); `packages/typescript/src/index.mjs` at `cc6b6b76f692bb0056ca0789ac8d722d7204f1c0` (20 Jul 2026), https://github.com/MetaMask/eslint-config/pull/216 ; https://github.com/MetaMask/eslint-config/blob/cc6b6b76f692bb0056ca0789ac8d722d7204f1c0/packages/typescript/src/index.mjs
- **What it says:**
  - At HEAD: `'@typescript-eslint/consistent-type-definitions': ['error', 'type']`.
  - The PR: "TypeScript interfaces suck, they don't work with our `Json` type," and declaration merging is a "good language feature" in the way "a knife without a handle" is a good cooking instrument.
  - The approving review: "I've never had to use an interface, personally."
  - A 2025 PR in metamask-extension (#37184) shows the codebase still needs interfaces in one `global.d.ts` namespace block for declaration merging, with a disable comment.
- **Caveat:** The approving reviewer suggested linking a Slack thread for the rationale; no public version exists.
- **For the post:** A real codebase picked `type` for exactly the reason in 7.1–7.6: a `Json` type with an index signature rejects interfaces.
- **Text:** `scratchpad/tvi-lit/E/text/gh/MetaMask_eslint-config-216.txt`, `scratchpad/tvi-lit/E/src/configs/metamask-eslint-config-typescript-index.mjs@cc6b6b7`, `scratchpad/tvi-lit/E/text/gh/MetaMask_metamask-extension-37184.txt`

### 6.8 peerigon's config prefers `type` and property signatures, turns both off in `.d.ts` files, and in November 2026 kept the method rule while dropping other style rules that slowed coding agents, calling it a guard against "method bivariance". VERIFIED (rules at `2d9dfeb4`; PR #256); ANECDOTAL (one team's session data)

- **Citation:** peerigon, _@peerigon/configs_ `eslint/rules/typescript.js` at `2d9dfeb40e751b734cb58553ef7e1977f6417228` (8 Dec 2026); Johannes Ewald (jhnns), _feat(eslint,oxlint)!: drop high-friction style rules that add little consistency_, PR #256 (merged 5 Nov 2026), https://github.com/peerigon/configs/blob/2d9dfeb40e751b734cb58553ef7e1977f6417228/eslint/rules/typescript.js ; https://github.com/peerigon/configs/pull/256
- **What it says:**
  - `consistent-type-definitions: ["warn", "type"]` and `method-signature-style: ["warn", "property"]`; for ambient files both are off: "In d.ts files it might be necessary to merge an existing interface" and "In d.ts files it's sometimes necessary to overload existing methods".
  - PR #256: "Most code in consumer projects is written by coding agents now." It analysed 256 sessions from Claude Code transcripts in 12 consumer repos, turned off a handful of style rules, and kept `method-signature-style` among rules that "look stylistic, but each one prevents a class of bugs:" (listing "method bivariance").
  - The PR found "Only 31 of the 880 lint runs used `--fix`".
- **Caveat:** The session numbers are the team's own and skewed (one repo had about 70% of reports). The PR doesn't break out how often `method-signature-style` fired.
- **For the post:** A config maintainer who measured agent friction kept the method rule on correctness grounds; useful for the agents section too.
- **Text:** `scratchpad/tvi-lit/E/src/configs/peerigon-eslint-rules-typescript.js@2d9dfeb`, `scratchpad/tvi-lit/E/text/gh/peerigon_configs-256.txt`

### 6.9 The other shared configs split on the type-definition rule but agree on the method rule whenever they set it: canonical picks `type`, Shopify `interface`, and canonical, TanStack and Vercel's archived guide all pick property signatures. VERIFIED (configs at pinned commits)

- **Citation:** Gajus Kuizinas, _eslint-config-canonical_ `configurations/typescript.ts` at `03d391779fad022783ab7897feb846f3baa5efa0`; Shopify, _web-configs_ `packages/eslint-plugin/lib/config/typescript.js` at `6a9bca4e0474fee9f3af4000ee4615dbcf37ba6c`; TanStack, _config_ `packages/oxlint-config/src/typescript.ts` and `packages/eslint-config/src/typescript.ts` at `e3cc8e6ec57318842dd54ffba909c99357530f67`; Vercel, _style-guide_ (archived) `eslint/rules/typescript/index.js` and `eslint/typescript.js` at `b56b657cc5feb57d13175a58eb78fc8f732b5002`, https://github.com/gajus/eslint-config-canonical/blob/03d391779fad022783ab7897feb846f3baa5efa0/configurations/typescript.ts ; https://github.com/Shopify/web-configs/blob/6a9bca4e0474fee9f3af4000ee4615dbcf37ba6c/packages/eslint-plugin/lib/config/typescript.js ; https://github.com/TanStack/config/blob/e3cc8e6ec57318842dd54ffba909c99357530f67/packages/oxlint-config/src/typescript.ts ; https://github.com/vercel/style-guide/blob/b56b657cc5feb57d13175a58eb78fc8f732b5002/eslint/rules/typescript/index.js
- **What it says:**
  - canonical: `consistent-type-definitions: [2, 'type']`, `method-signature-style: [2, 'property']`, no comment.
  - Shopify: `consistent-type-definitions: ['error', 'interface']` with the comment "Consistent with type definition either interface or type"; no method rule.
  - TanStack (Oxlint and ESLint configs): `method-signature-style: ['error', 'property']`, commented "Shorthand method style is less strict"; no type-definition rule.
  - Vercel's archived style guide extends `stylistic-type-checked` (so `interface`) and sets `method-signature-style: 'warn'`: "These have enhanced typechecking, whereas method signatures do not."
  - Tally with 6.1–6.8 (11 configs and guides): `interface` in typescript-eslint stylistic, eslint-config-love, antfu, Shopify, Vercel; `type` in XO, canonical, MetaMask, peerigon; neither in gts, Airbnb TS, TanStack. Every config that sets the method rule picks `property`; none picks `method`.
- **Caveat:** A convenience sample of well-known configs, not a census. Download counts weren't checked (no registry commands).
- **For the post:** The claim that interfaces are the convention holds for the default preset, but the configs people choose are split; the property-signature side has no dissenters among configs that set it.
- **Text:** `scratchpad/tvi-lit/E/src/configs/canonical-typescript.ts@03d3917`, `scratchpad/tvi-lit/E/src/configs/shopify-typescript.js@6a9bca4`, `scratchpad/tvi-lit/E/src/configs/tanstack-config-oxlint-config-typescript.ts@e3cc8e6`, `scratchpad/tvi-lit/E/src/configs/tanstack-config-eslint-config-typescript.ts@e3cc8e6`, `scratchpad/tvi-lit/E/src/configs/vercel-style-guide-typescript-index.js@b56b657`, `scratchpad/tvi-lit/E/src/configs/vercel-style-guide-eslint-typescript.js@b56b657`

### 6.10 Biome's default rule set reports neither `useConsistentTypeDefinitions` nor `useConsistentMethodSignatures`; both are opt-in `style` rules with unsafe fixes. My check (local run, Biome 2.6.10)

- **Citation:** Biome 2.6.10 from the worktree, run on `scratchpad/tvi-lit/E/check/cases/biome-recommended/a.ts` with an empty `biome.json`, plus `biome explain` for both rules (13 Dec 2026).
- **What it says:**
  - A file with `type Point = { x: number; y: number }` and an interface with `handle(e: Event): void` gets no diagnostics under the default config.
  - `biome explain`: both rules have "Fix: unsafe" and "Default severity: info"; `useConsistentTypeDefinitions` is available from 2.1.4 and `useConsistentMethodSignatures` from 2.3.14.
- **Caveat:** 5.15 and 5.16 cover Biome's rule sources and options.
- **For the post:** Biome users only get these rules if a config like Ultracite's turns them on.
- **Text:** `scratchpad/tvi-lit/E/check/biome-recommended-run.txt`

### 6.11 Deno's style guide doesn't choose between interfaces and type aliases; its examples use interfaces for options objects and a `type SharedKey = {}` in the naming section. VERIFIED (denoland/docs at `3ded386c`)

- **Citation:** Deno, _Deno style guide_ (`runtime/contributing/style_guide.md` at `3ded386c530356ac203dafe5cc50e3ca50854377`, 10 Dec 2026), https://github.com/denoland/docs/blob/3ded386c530356ac203dafe5cc50e3ca50854377/runtime/contributing/style_guide.md
- **What it says:**
  - The rules about interfaces are about exporting them ("Export all interfaces that are used as parameters to an exported member") and naming (`PascalCase` for "classes, types, interfaces, and enums").
  - Options objects are written `export interface ResolveOptions { ... }`; the naming example uses `type SharedKey = {};`.
- **Caveat:** Silence, not a position.
- **For the post:** Not every major guide takes a side.
- **Text:** `scratchpad/tvi-lit/E/src/docs/deno-style_guide@3ded386.md`

### 6.12 The React TypeScript Cheatsheet says "Use Interface until You Need Type" but also to "consider using `type`" for props and state, and qualifies the performance argument with Rosenwasser's own "grain of salt". VERIFIED (cheatsheet at `c550e41b`, blame; HN comment via the HN API)

- **Citation:** typescript-cheatsheets/react, `docs/basic/getting-started/basic-type-examples.md`, "Types or Interfaces?" at `c550e41b98f7ec20d993eb3c2acc4cbf6eac2e29` (9 Sep 2026); lines by swyx (TL;DR added 1 Feb 2021, the rest 6–8 Dec 2020); Daniel Rosenwasser, Hacker News comment 25201887 (24 Nov 2020), https://github.com/typescript-cheatsheets/react/blob/c550e41b98f7ec20d993eb3c2acc4cbf6eac2e29/docs/basic/getting-started/basic-type-examples.md ; https://news.ycombinator.com/item?id=25201887
- **What it says:**
  - TL;DR: "Use Interface until You Need Type", credited to orta.
  - Rule of thumb: interfaces for public API definitions so consumers can merge into them, and "consider using `type` for your React Component Props and State," "for consistency and because it is more constrained."
  - Note: performance reasons to prefer interfaces at scale, linking the wiki, saying to "take this with a grain of salt", and linking an HN comment in which Rosenwasser, the wiki page's author, writes "Please take the advice with a grain of salt." and "The document was meant for users who've hit rough perf issues,".
  - A table says type aliases expand in error messages and interfaces don't, and that classes can't implement a type "in some cases".
- **Caveat:** The table's error-message row is out of date for object aliases (1.14). orta's tweet wasn't fetched.
- **For the post:** The most read React+TS reference gives both answers on one page, which is a fair picture of the community.
- **Text:** `scratchpad/tvi-lit/E/src/docs/react-ts-cheatsheet-basic-type-examples@c550e41.md`, `scratchpad/tvi-lit/E/src/gh/react-cheatsheet-blame.json`, `scratchpad/tvi-lit/E/src/docs/hn-item-25201887.json`

### 6.13 Angular's style guide and its contributors' coding standards say nothing about interfaces versus type aliases beyond naming. VERIFIED (angular/angular at `5dd2c450`); Vendor (Google)

- **Citation:** Angular team, _Angular coding style guide_ (`adev/src/content/best-practices/style-guide.md`) and _Angular Framework Coding Standards_ (`contributing-docs/coding-standards.md`) at `5dd2c450a1caaaadb11ccdb9b323b3f152883375` (10 Dec 2026), https://github.com/angular/angular/blob/5dd2c450a1caaaadb11ccdb9b323b3f152883375/adev/src/content/best-practices/style-guide.md ; https://github.com/angular/angular/blob/5dd2c450a1caaaadb11ccdb9b323b3f152883375/contributing-docs/coding-standards.md
- **What it says:**
  - The style guide's only interface advice is to implement lifecycle hook interfaces.
  - The coding standards (for Angular's own code) say "Do not prefix interfaces with `I`." and "Do not suffix interfaces with `Interface`.", and name the Google JavaScript Style Guide as the basis for Angular's style.
- **Caveat:** Silence, not a position.
- **For the post:** Google's framework doesn't restate its company guide's interface rule.
- **Text:** `scratchpad/tvi-lit/E/src/docs/angular-style-guide@5dd2c45.md`, `scratchpad/tvi-lit/E/src/docs/angular-coding-standards@5dd2c45.md`

### 6.14 The TypeScript repo's coding guidelines are explicitly not advice for users and don't mention type aliases, but the repo's own lint config has required interfaces since June 2019 and does so today through `stylistic`. VERIFIED (wiki at `5bd8d0cd`; commits `afb5c9bf`, `e48123e2`; config at `9cb19ed1`; PR #54693); Vendor (Microsoft)

- **Citation:** microsoft/TypeScript wiki, _Coding guidelines_ (`Coding-guidelines.md` at `5bd8d0cdc8bb8fb8192199dba2b56c5b27e614cb`, 24 May 2021); Alexander T. (a-tarasyuk), commits `afb5c9bfcf7a1a0f0f2e89167de2f2179db53585` (14 Jun 2019) and `e48123e2035d14b0d7843254166e015d34b792c4` (24 Jul 2019); `eslint.config.mjs` at `9cb19ed126c7a88004cb64ef52b2ecbf26f56b42` (11 Dec 2026); Josh Goldberg, PR #54693 (merged 14 Jul 2023), https://github.com/microsoft/TypeScript/wiki/Coding-guidelines ; https://github.com/microsoft/TypeScript/commit/afb5c9bfcf7a1a0f0f2e89167de2f2179db53585 ; https://github.com/microsoft/TypeScript/blob/9cb19ed126c7a88004cb64ef52b2ecbf26f56b42/eslint.config.mjs ; https://github.com/microsoft/TypeScript/pull/54693
- **What it says:**
  - The wiki page opens "This is NOT a prescriptive guideline for the TypeScript community" and lists "Do not use `I` as a prefix for interface names." Nothing on aliases or method syntax.
  - June 2019: `@typescript-eslint/prefer-interface` turned on, converting `type Author = { ... }` and others in the repo's scripts to interfaces; July 2019: replaced by `consistent-type-definitions: ["error", "interface"]`. PR #54693 (2023) removed the explicit setting because `stylistic` now supplies it; at HEAD the config spreads `tseslint.configs.stylistic` with no override.
- **Caveat:** This is the team's house style, not advice to users (A 2.x covers what the team advises).
- **For the post:** The TypeScript team lints its own code to interfaces while telling users to choose by preference.
- **Text:** `scratchpad/tvi-lit/E/src/docs/ts-wiki-Coding-guidelines.md@5bd8d0c`, `scratchpad/tvi-lit/E/text/gh/microsoft_TypeScript-commit-afb5c9bfcf.txt`, `scratchpad/tvi-lit/E/text/gh/microsoft_TypeScript-commit-e48123e203.txt`, `scratchpad/tvi-lit/E/text/gh/microsoft_TypeScript-pr-54693.txt`, `scratchpad/tvi-lit/E/src/configs/TypeScript-eslint.config.mjs@9cb19ed`

### 6.15 GitLab's TypeScript guide prefers interfaces because "A class is not able to implement a type", which hasn't been true for object type aliases since TypeScript 2.2. VERIFIED (guide at `a521f53d`); My check (local run, TypeScript 6.0.3)

- **Citation:** GitLab, _TypeScript_ (frontend development guidelines), `doc/development/fe_guide/style/typescript.md` at `a521f53d935d1ed9e70ce57b265aa46e0638230c` (added 19 Oct 2023), https://docs.gitlab.com/development/fe_guide/style/typescript/ ; https://gitlab.com/gitlab-org/gitlab/-/blob/a521f53d935d1ed9e70ce57b265aa46e0638230c/doc/development/fe_guide/style/typescript.md
- **What it says:**
  - "Prefer declaring a new interface over declaring a new type alias" "when defining new structures."
  - Reason: "only interfaces can be used" with `implements`; "A class is not able to implement a type (only an interface)," so a type "would restrict the usability of the structure." It then quotes the handbook's heuristic.
  - My run: `class A implements Fooer` where `type Fooer = { foo: () => string }` compiles under `--strict`; only a union alias fails (TS2422).
- **Caveat:** 1.8 dates the change to TypeScript 2.2 (2017). GitLab's example uses the property form `foo: () => string`.
- **For the post:** A big company's guide still gives a reason that stopped being true years ago, a sign the interface preference outlived its reasons.
- **Text:** `scratchpad/tvi-lit/E/src/docs/gitlab-fe-style-typescript@a521f53d93.md`, `scratchpad/tvi-lit/E/text/gitlab-fe-typescript-style.txt`, `scratchpad/tvi-lit/E/check/tsc-constraints-bivariance.txt`, `scratchpad/tvi-lit/E/check/cases/ts/implements-alias.ts`

### 6.16 Matt Pocock's "Type vs Interface: Which Should You Use?" recommends `type` by default, for declaration merging and implicit index signatures, and interfaces for inheritance; the recommendation hasn't changed since the first capture (31 Jul 2023). ANECDOTAL (an individual's guidance; current page and Wayback captures)

- **Citation:** Matt Pocock, _Type vs Interface: Which Should You Use?_, Total TypeScript (CMS record created 31 Jul 2023, updated 18 Dec 2023; read 13 Dec 2026), https://www.totaltypescript.com/type-vs-interface-which-should-you-use ; Wayback captures https://web.archive.org/web/20230731121605/https://www.totaltypescript.com/type-vs-interface-which-should-you-use and https://web.archive.org/web/20231121090825/https://www.totaltypescript.com/type-vs-interface-which-should-you-use (CDX lists 28 captures to 1 Nov 2026)
- **What it says:**
  - "You should use types by default until you need a specific feature of interfaces," with `extends` as the example. The ending: "I'd like to recommend the opposite." of the TypeScript team, and "It's a little more flexible and a little less surprising."
  - Reasons against interfaces: merging ("leading to unexpected bugs", with `no-redeclare` as the guard) and "Type aliases have an implicit index signature of Record<PropertyKey, unknown>," with the "Index signature for type 'string' is missing" error.
  - For interfaces: "extends makes TypeScript's type checker run slightly faster than using &." citing the performance wiki.
  - The first capture (31 Jul 2023) has the same sections and conclusion; the one-line summary at the top appears by 21 Nov 2023.
- **Caveat:** Two statements are loose: "Interfaces can use extends, types can't." (aliases can be extended by interfaces and composed with `&`), and the index signature isn't literally `Record<PropertyKey, unknown>`. The performance claim is about `extends` versus `&`, not about plain object aliases (3.1).
- **For the post:** The most widely read counter-position to the default rule; its two reasons are exactly the two behaviours that converting changes.
- **Text:** `scratchpad/tvi-lit/E/text/totaltypescript-type-vs-interface-2026-12-13.txt`, `scratchpad/tvi-lit/E/text/wayback-totaltypescript-type-vs-interface-20230731121605.txt`, `scratchpad/tvi-lit/E/text/wayback-totaltypescript-type-vs-interface-20231121090825.txt`, `scratchpad/tvi-lit/E/src/docs/wayback-cdx-totaltypescript-type-vs-interface.json`, `scratchpad/tvi-lit/E/text/totaltypescript-type-vs-interface-2026-12-13.raw.html`

### 6.17 Matt Pocock's "Method Shorthand Syntax Considered Harmful" (3 Feb 2024) set off a week of adoptions of `method-signature-style` (antfu the same day, a tRPC PR the next, TanStack Query within the week), and repeats a wrong description of variance. ANECDOTAL (article); VERIFIED (PRs and commits via `gh api`)

- **Citation:** Matt Pocock, _Method Shorthand Syntax Considered Harmful_, Total TypeScript (CMS record created 3 Feb 2024, updated 15 Feb 2024), https://www.totaltypescript.com/method-shorthand-syntax-considered-harmful ; tRPC PR #5445 (KATT, 4 Feb 2024, closed unmerged 6 Sep 2024), https://github.com/trpc/trpc/pull/5445 ; TanStack Query PR #6847 (Lachlan Collins, opened 6 Feb, merged 10 Feb 2024), https://github.com/TanStack/query/pull/6847
- **What it says:**
  - Prompted by a tweet from Andarist, it says "method shorthand syntax should be avoided in almost all cases." and recommends the typescript-eslint rule. On why methods are bivariant: "I'm going to cop to the fact" "that I'm not quite sure what those reasons are."
  - Its explanation of the property form: "It only accepts a type that is narrower than the original type." For parameters it is the reverse: a property-typed function accepts handlers whose parameter is wider (4.6, 4.10).
  - TanStack Query's PR quotes that paragraph, enables the rule and rewrites 19 lines in three packages. tRPC's PR links the article and was closed without merging or comment; tRPC's current Oxlint config has neither rule (6.19). antfu's commit is in 6.6.
  - Later citations: molindo/eslint-config-molindo #87 (comment of 12 Feb 2024) and bamlab/react-native-project-config #119 (RFC, Aug 2024).
- **Caveat:** The article's dog example is correct; only the summary sentence is wrong. The week of adoptions is a coincidence of dates I can show, not a stated cause, except where the PR or commit links the article (all three do).
- **For the post:** The method rule's spread in 2024 came from a blog post, and the post's one-line summary of variance is backwards.
- **Text:** `scratchpad/tvi-lit/E/text/totaltypescript-method-shorthand-2026-12-13.txt`, `scratchpad/tvi-lit/E/text/totaltypescript-method-shorthand-2026-12-13.raw.html`, `scratchpad/tvi-lit/E/text/gh/trpc_trpc-5445.txt`, `scratchpad/tvi-lit/E/text/gh/TanStack_query-6847.txt`, `scratchpad/tvi-lit/E/text/gh/molindo_eslint-config-molindo-87.txt`, `scratchpad/tvi-lit/E/text/gh/bamlab_react-native-project-config-119.txt`

### 6.18 When a typescript-eslint maintainer moved large projects onto the v6 configs in 2023, `consistent-type-definitions` was switched off in six of eight (Astro, Babel, Next.js, tRPC, Redux, Redux Toolkit) as a rule that "immediately reported a lot of complaints"; TypeScript and create-t3-app kept it. VERIFIED (the PRs' diffs via `gh api`; issue #6760)

- **Citation:** Josh Goldberg, _Try out v6 beta on various important community repos_, typescript-eslint issue #6760 (24 Mar 2023), https://github.com/typescript-eslint/typescript-eslint/issues/6760 ; PRs withastro/astro #7425 (merged 3 Jul 2023), babel/babel #15716 (merged 13 Jul 2023), vercel/next.js #52948 (merged 31 Jul 2023), trpc/trpc #4541 (merged 28 Jun 2023), reduxjs/redux #4566 and reduxjs/redux-toolkit #3541 (not merged), microsoft/TypeScript #54693 (merged 14 Jul 2023), t3-oss/create-t3-app #1476 (merged 12 Jul 2023): https://github.com/withastro/astro/pull/7425 ; https://github.com/babel/babel/pull/15716 ; https://github.com/vercel/next.js/pull/52948 ; https://github.com/trpc/trpc/pull/4541 ; https://github.com/reduxjs/redux/pull/4566 ; https://github.com/reduxjs/redux-toolkit/pull/3541
- **What it says:**
  - Next.js #52948 describes the method: enable the presets, then "add a disable for any rule that immediately reported a lot of complaints" under "Todo: investigate, for each of these rules, whether we want them."
  - Astro, Babel, Next.js, Redux and Redux Toolkit set `consistent-type-definitions: 'off'` under such a Todo; tRPC's PR puts it under "These rules enabled in typescript-eslint's configs don't apply here".
  - TypeScript #54693 deleted its explicit `["error", "interface"]` because `stylistic` covers it; create-t3-app added `stylistic-type-checked` with no override.
  - Three years on, the rule is still `'off'` in Next.js (`eslint.config.mjs` at `8d7b6a4c`) and Astro (`eslint.config.js` at `131575e7`), and tRPC's Oxlint port of `stylisticTypeChecked` lists the preset's other rules but not this one (`.oxlintrc.json` at `a226cdbe`).
- **Caveat:** "Todo" disables were a triage step, not decisions on the rule's merit, and two PRs never merged. None of the PRs says why this rule in particular was noisy (presumably the number of existing `type X = { ... }` declarations).
- **For the post:** In practice, big codebases that adopted the default preset opted out of exactly this rule and never came back to it.
- **Text:** `scratchpad/tvi-lit/E/text/gh/tseslint-issue-6760.txt`, `scratchpad/tvi-lit/E/text/gh/withastro_astro-7425.txt`, `scratchpad/tvi-lit/E/text/gh/babel_babel-pr-15716.txt`, `scratchpad/tvi-lit/E/text/gh/vercel_next.js-pr-52948.txt`, `scratchpad/tvi-lit/E/text/gh/trpc_trpc-pr-4541.txt`, `scratchpad/tvi-lit/E/text/gh/reduxjs_redux-pr-4566.txt`, `scratchpad/tvi-lit/E/text/gh/reduxjs_redux-toolkit-pr-3541.txt`, `scratchpad/tvi-lit/E/text/gh/microsoft_TypeScript-pr-54693.txt`, `scratchpad/tvi-lit/E/text/gh/t3-oss_create-t3-app-pr-1476.txt`, `scratchpad/tvi-lit/E/check/corpus-lint-configs.txt`

### 6.19 None of the 12 corpus repos enables either rule at HEAD: Next.js and Astro turn `consistent-type-definitions` off, tRPC leaves it out, and the rest name neither rule. VERIFIED (root lint configs at pinned HEADs via `gh api`); My check (grep)

- **Citation:** Root ESLint, Biome and Oxlint configs of colinhacks/zod `4690a90`, honojs/hono `f6e5ce1473`, trpc/trpc `a226cdb`, vitejs/vite `b021d81`, withastro/astro `131575e`, excalidraw/excalidraw `a0351b8`, vercel/next.js `8d7b6a4`, microsoft/vscode `5a0880b`, shadcn-ui/ui `c666d3c`, radix-ui/primitives `a45c1df`, adobe/react-spectrum `0a1095a`, supabase/supabase `6cf74b7e20`, read 13 Dec 2026, e.g. https://github.com/vercel/next.js/blob/8d7b6a4c80f626330aa5e47e128296b6db11efc4/eslint.config.mjs ; https://github.com/withastro/astro/blob/131575e703d4a4b911e569453babbde7529533a9/eslint.config.js
- **What it says:**
  - Next.js extends `tseslint.configs.stylistic` and sets `consistent-type-definitions: 'off'`; Astro extends `stylisticTypeChecked` and sets it `'off'`; tRPC's hand-written Oxlint rule list omits it.
  - zod's Biome config (the `recommended` set, which has neither rule; 6.10), Vite's and VS Code's Oxlint configs, Excalidraw's and shadcn/ui's `.eslintrc.json`, Radix's and React Spectrum's `.oxlintrc.json` and VS Code's `eslint.config.js` name neither rule nor a stylistic preset; Hono and Supabase have no root lint config.
  - No corpus repo enables `method-signature-style` or Biome's equivalents.
- **Caveat:** Root configs only; package-level configs weren't read. Absence doesn't tell you what the code looks like (the corpus counts are being measured separately).
- **For the post:** The rules Ultracite turns on are ones none of these projects run, so corpus numbers will show what code looks like without them.
- **Text:** `scratchpad/tvi-lit/E/check/corpus-lint-configs.txt`, `scratchpad/tvi-lit/E/src/configs/vercel_next.js-eslint.config.mjs@8d7b6a4`, `scratchpad/tvi-lit/E/src/configs/astro-eslint.config.js@131575e`, `scratchpad/tvi-lit/E/src/configs/trpc-oxlintrc.json@a226cdb`

### 6.20 I found no survey or measurement of how often JS/TS projects use interfaces versus object type aliases. My check (survey question files, literature search)

- **Citation:** Devographics/surveys `state_of_js/js2024`, `js2025`, `js2026` `questions.yml` at `79290016aff8359199f31291840dd0cebe8038a6`; Scarsbrook, Utting and Ko, _TypeScript's Evolution: An Analysis of Feature Adoption Over Time_, arXiv:2303.09802 (17 Mar 2023), https://arxiv.org/abs/2303.09802 ; https://github.com/Devographics/surveys/tree/79290016aff8359199f31291840dd0cebe8038a6/state_of_js
- **What it says:**
  - The three State of JS question files (1,670, 1,940 and 1,979 lines) contain no question mentioning interfaces or type aliases. The repo has no State of TypeScript folder (its surveys are AI, CSS, Devs, GraphQL, HTML, JS and React).
  - The arXiv paper studies 13 features added in TypeScript 4.x (such as the `satisfies` operator) across 454 repositories; it doesn't count interface or alias declarations.
  - Web searches for surveys and GitHub-scale counts turned up blog posts and style guides only.
- **Caveat:** A negative finding from the sources I searched; a study could exist that I missed.
- **For the post:** The claim that interfaces are "the prevailing" style (typescript-eslint's docs) has no measurement behind it; the corpus harness can supply one.
- **Text:** `scratchpad/tvi-lit/E/src/docs/stateofjs-js2024-questions.yml@7929001`, `scratchpad/tvi-lit/E/src/docs/stateofjs-js2025-questions.yml@7929001`, `scratchpad/tvi-lit/E/src/docs/stateofjs-js2026-questions.yml@7929001`, `scratchpad/tvi-lit/E/check/devographics-surveys-folders.txt`, `scratchpad/tvi-lit/E/src/configs/tseslint-v8.74.0-packages_eslint-plugin_docs_rules_consistent-type-definitions.mdx`, `scratchpad/tvi-lit/E/text/arxiv-2303.09802-abs.txt`, `scratchpad/tvi-lit/E/text/arxiv-2303.09802-pdf.txt`

---

## 7. Bugs and costs

### 7.1 Orval (November 2026): a user's `consistent-type-definitions` autofix turned generated `type` aliases into interfaces and every call to a generated helper typed `Record<string, unknown>` stopped compiling; Orval changed the helper to accept `object`. VERIFIED (issue #4478, PR #4479 merged 9 Nov 2026)

- **Citation:** cyb456, _type error in generated code after 8.47 update_, orval-labs/orval #4478 (9 Nov 2026); Melloware, _fix(angular): accept interface-typed params in filterParams helper_, #4479 (merged 9 Nov 2026), https://github.com/orval-labs/orval/issues/4478 ; https://github.com/orval-labs/orval/pull/4479
- **What it says:**
  - The reporter: the error goes away "after disabling that rule" (`@typescript-eslint/consistent-type-definitions`, run in an `afterAllFilesWrite` hook).
  - The maintainer explains the implicit index signature and offers two workarounds (turn the rule off for the generated folder, or set it to `type`), then: "Generated code shouldn't be this fragile to a common lint autofix, though."
  - The fix types the helper's input as `object` and adds a regression test with an interface argument. The PR's footer says it was generated with Claude Code.
- **Caveat:** One report, quickly fixed upstream; the hook ran the fix over generated files, which most projects ignore.
- **For the post:** The cleanest public case of the lint fix itself breaking a build: the fix is "safe" for the declaration and unsafe for every caller that needs an index signature.
- **Text:** `scratchpad/tvi-lit/E/text/gh/orval-labs_orval-4478.txt`, `scratchpad/tvi-lit/E/text/gh/orval-labs_orval-4479.txt`

### 7.2 Kubb (September 2026): with `syntaxType: 'interface'`, Kubb's generated fetch clients didn't type-check against Kubb's own client, which typed path parameters `Record<string, unknown>` and headers `HeadersInit`. VERIFIED (issue #875, closed as completed 11 Sep 2026)

- **Citation:** ghettoDdOS, _plugin-fetch: generated clients do not typecheck when plugin-ts emits interfaces (syntaxType: 'interface')_, kubb-labs/plugins #875 (10 Sep 2026), https://github.com/kubb-labs/plugins/issues/875
- **What it says:**
  - "Every operation with path parameters fails, plus every operation with header parameters." The errors are `Index signature for type 'string' is missing in type 'GetPetPath'` and the same for `PingHeaders` against `Record<string, HeaderValue>`.
  - The reporter notes query parameters were unaffected because that field was already typed `unknown`, and that giving `path` the same treatment wasn't a one-line change.
- **Caveat:** Closed as completed without a linked PR in the issue; I didn't trace the fix.
- **For the post:** A code generator that offers both styles broke itself with one of them; the generated-code case recurs (7.1, 7.4).
- **Text:** `scratchpad/tvi-lit/E/text/gh/kubb-labs_plugins-875.txt`

### 7.3 antdv-next (December 2026): component emits declared as interfaces failed Vue's `EmitsOptions` in the published `.d.ts`, 161 errors across 127 files; the fix moved 77 emits types to aliases through a wrapper the config's `consistent-type-definitions` can't rewrite, and banned new `...Emits` interfaces. VERIFIED (PR #1237, merged 10 Dec 2026)

- **Citation:** jiangrong-devops, _fix(types): declare component emits as type aliases so published d.ts satisfies Vue EmitsOptions_, antdv-next/antdv-next #1237 (merged 10 Dec 2026), https://github.com/antdv-next/antdv-next/pull/1237
- **What it says:**
  - English summary in the PR: interfaces "do not carry the implicit string index signature" that Vue's constraint needs, so consumers with `strict` and `skipLibCheck: false` get TS2344; "Baseline: 161 errors across 127 output files,".
  - The fix (described in Chinese and English) adds `export type EmitsMap<Emits> = Emits` and rewrites 77 emits types in 73 files as `type XxxEmits = EmitsMap<...>`: because the right-hand side is a type reference, not an object literal, the ESLint `ts/consistent-type-definitions` rule won't rewrite it back to an interface. A `no-restricted-syntax` rule now bans interfaces whose names end in `Emits`. The one incompatibility it lists: consumers can no longer augment the emits types by declaration merging (TS2300).
- **Caveat:** The project uses antfu's config (6.6), which enforces interfaces. The errors only show for consumers with `skipLibCheck: false`.
- **For the post:** A library had to engineer around the interface rule to ship types that compile, at the cost of merging.
- **Text:** `scratchpad/tvi-lit/E/text/gh/antdv-next_antdv-next-1237.txt`

### 7.4 Hono (corpus repo): `Bindings` typed `Record<string, unknown>` rejected interfaces, which Cloudflare's `wrangler types` generates; Hono loosened the constraint to `object` in July 2024, accepting that "any non-primitive" now passes. VERIFIED (issues #2981, #1158, #2912; PR #3136 merged 16 Jul 2024)

- **Citation:** scrawnyColeman, _Hono router generic type-errors if it receives an `interface` instead of a `type`_, honojs/hono #2981 (16 Jun 2024, closed 17 Jul 2024); ottomated, _feat(types): allow passing `interface`s as Bindings / Variables_, #3136 (merged 16 Jul 2024); ayame113, _Allow using interface in `ctx.jsonT()`_, #1158 (Jun 2023); cormojs, #2912 (Jun 2024), https://github.com/honojs/hono/issues/2981 ; https://github.com/honojs/hono/pull/3136 ; https://github.com/honojs/hono/issues/1158 ; https://github.com/honojs/hono/issues/2912
- **What it says:**
  - Yusuke Wada on #2981: "This is not a real bug but a known issue related to TypeScript's limitations." A user replied that the only workaround was to edit the interface to a type after every `wrangler types` run.
  - PR #3136 changed `Bindings` and `Variables` from `Record<string, unknown>` to `object`; con: "Looser type - any non-primitive could hypothetically be passed in".
  - #1158 (2023): `c.jsonT()` validates against `JSONValue`, so an interface fails; the suggested workaround maps the interface to a type, recursively for nested interfaces. #2912 (2024): an RPC route returning an array of interfaces typed its output as `never`.
- **Caveat:** The JSON cases are a design choice to reject non-JSON values, not a bug.
- **For the post:** In a corpus repo, the interface/alias split surfaced through another vendor's generated code, and the fix weakened the library's type.
- **Text:** `scratchpad/tvi-lit/E/text/gh/honojs_hono-2981.txt`, `scratchpad/tvi-lit/E/text/gh/honojs_hono-pr-3136.txt`, `scratchpad/tvi-lit/E/text/gh/honojs_hono-1158.txt`, `scratchpad/tvi-lit/E/text/gh/honojs_hono-2912.txt`

### 7.5 Next.js (corpus repo): `useParams<T extends Params>` rejects interface types; the issue has been open since February 2024 and a fix PR since April 2026 without review. VERIFIED (issue #61951, PR #92661; source at `8d7b6a4c`)

- **Citation:** miguelSoldado1, _Type constraint error in useParams hook_, vercel/next.js #61951 (12 Feb 2024, open); yogeshwaran-c, _useParams: accept interface types in the generic parameter_, #92661 (11 Apr 2026, open); `packages/next/src/client/components/navigation.ts` and `packages/next/src/server/request/params.ts` at `8d7b6a4c80f626330aa5e47e128296b6db11efc4`, https://github.com/vercel/next.js/issues/61951 ; https://github.com/vercel/next.js/pull/92661 ; https://github.com/vercel/next.js/blob/8d7b6a4c80f626330aa5e47e128296b6db11efc4/packages/next/src/client/components/navigation.ts
- **What it says:**
  - At HEAD: `export function useParams<T extends Params = Params>(): T` with `type Params = Record<string, ParamValue>`.
  - The issue's repro fails with TS2344 for `interface PageParams` and passes for the same `type`; the reporter calls it a bug. A later commenter explains the index signature.
  - The PR proposes `T extends { [K in keyof T]: ParamValue }` and argues "Interfaces are the idiomatic way to declare object shapes in TypeScript projects,". Its only comments are bot CI-approval prompts.
- **Caveat:** Next.js's own lint config turns the interface rule off (6.18), so its maintainers don't hit this in their code.
- **For the post:** A user of Next.js who follows the interface rule hits this in one of the framework's most used hooks.
- **Text:** `scratchpad/tvi-lit/E/text/gh/vercel_next.js-61951.txt`, `scratchpad/tvi-lit/E/text/gh/vercel_next.js-92661.txt`, `scratchpad/tvi-lit/E/src/configs/nextjs-navigation.ts@8d7b6a4`, `scratchpad/tvi-lit/E/src/configs/nextjs-params.ts@8d7b6a4`

### 7.6 type-fest's `JsonValue` and `Jsonifiable` reject interfaces at every nesting level; in October 2026 Sindre Sorhus closed both reports as "how TypeScript works" and documented three workarounds. VERIFIED (issues #815 and #778; `source/json-value.d.ts` at `3e079170`)

- **Citation:** fregante, _`JsonValue` can receive `type` but not `interface`_, sindresorhus/type-fest #815 (15 Feb 2024, closed 14 Oct 2026); bleistift-zwei, _Nested structure without index signature is not assignable to `Jsonifiable`_, #778 (3 Dec 2023, closed 15 Oct 2026); `source/json-value.d.ts` at `3e079170b4a928a045d02d10af7a1c5c8c044f2c`, https://github.com/sindresorhus/type-fest/issues/815 ; https://github.com/sindresorhus/type-fest/issues/778 ; https://github.com/sindresorhus/type-fest/blob/3e079170b4a928a045d02d10af7a1c5c8c044f2c/source/json-value.d.ts
- **What it says:**
  - Both closing comments begin "This is how TypeScript works, so type-fest cannot fix it in" the type, and give the fixes: use a type alias, extend `JsonObject`, or convert with `Jsonify` / `SimplifyDeep`. #778: "This applies at every level, so a nested interface also fails."
  - The docs now say "An `interface` is not assignable to `JsonValue`," and list the same fixes.
  - The closing comments describe #15300's closure differently ("'by design'" in #815, "'not planned'" in #778); 1.12 has the actual history.
- **Caveat:** type-fest is linted with XO, which enforces `type` (6.2), so its own code never meets this.
- **For the post:** The most used type-utility library tells users to write aliases, the opposite of the interface rule, for any value that has to be JSON.
- **Text:** `scratchpad/tvi-lit/E/text/gh/sindresorhus_type-fest-815.txt`, `scratchpad/tvi-lit/E/text/gh/sindresorhus_type-fest-778.txt`, `scratchpad/tvi-lit/E/src/configs/type-fest-json-value.d.ts@3e07917`

### 7.7 Inngest v4 (October 2026): typed triggers constrain payloads to `Record<string, unknown>`, so apps with interface payloads "have to rewrite them as type aliases to adopt typed triggers"; three fix PRs are open. VERIFIED (issue #1860; PRs #1862, #1896); ANECDOTAL (one report)

- **Citation:** Jason Kuhrt (via an AI agent), _[BUG] v4 typed triggers reject interface payload types (Record<string, unknown> constraint)_, inngest/inngest-js #1860 (28 Oct 2026, open); PRs #1862 (28 Oct) and #1896 (20 Nov 2026), both open, https://github.com/inngest/inngest-js/issues/1860 ; https://github.com/inngest/inngest-js/pull/1862 ; https://github.com/inngest/inngest-js/pull/1896
- **What it says:**
  - The issue opens "Written by an AI agent (Claude) on behalf of" the reporter, and later shows `Record<string, any>` and `object` constraints accept the interface while `Record<string, unknown>` doesn't; the reporter carries a declarations-only patch meanwhile.
  - A follow-up (written by another agent, Antigravity) shows real Standard Schema values built from interfaces fail the same way.
- **Caveat:** Written by agents; I checked the constraint claims locally (7.16), not against Inngest's source.
- **For the post:** The pattern is still being introduced in new library APIs in 2026.
- **Text:** `scratchpad/tvi-lit/E/text/gh/inngest_inngest-js-1860.txt`, `scratchpad/tvi-lit/E/text/gh/inngest_inngest-js-1862.txt`, `scratchpad/tvi-lit/E/text/gh/inngest_inngest-js-1896.txt`

### 7.8 SuperTokens' metadata API rejects interfaces, and its maintainer's answer was "We generally prefer using `type` instead of `interface` as types are more flexible." VERIFIED (issue #857, open since June 2024; PR #1093); ANECDOTAL (one exchange)

- **Citation:** markusenglund, _JSONObject type used for metadata doesn't accept typescript interface_, supertokens/supertokens-node #857 (13 Jun 2024, open); Krish6115, PR #1093 (6 Nov 2026, open), https://github.com/supertokens/supertokens-node/issues/857 ; https://github.com/supertokens/supertokens-node/pull/1093
- **What it says:**
  - Rishabh Poddar: "I don't think this is an issue with our SDK though." The reporter: "Your preferences might not be shared by the consumers of your library." and they need a class as the metadata type because of their framework.
  - The maintainer: "We will see what we can do about this" "if more people face this same issue."
- **Caveat:** A single exchange.
- **For the post:** Library authors who chose aliases push the conversion cost onto users who chose interfaces, and vice versa.
- **Text:** `scratchpad/tvi-lit/E/text/gh/supertokens_supertokens-node-857.txt`, `scratchpad/tvi-lit/E/text/gh/supertokens_supertokens-node-1093.txt`

### 7.9 The same break has been reported against libraries since 2019, and in 2020 a Recoil user put the lint conflict plainly: changing to `type` "works well but triggers eslint rules". VERIFIED (issues via `gh api`; search counts); ANECDOTAL (individual reports)

- **Citation:** Oliver Joseph Ash, _Suggestion: use `type` instead of `interface`_, seek-oss/css-modules-typescript-loader #11 (17 Apr 2019); israelKusayev, _[Typescript] Use selectorFamily with an interface_, facebookexperimental/Recoil #629 (30 Sep 2020, open); Alec Larson, _Routes cannot use `interface` types in their return type_, alien-rpc/alien-rpc #6 (16 Oct 2024); Tobbe Lundberg, _Remove the index signature from LoggedInUser_, cedarjs/cedar #3002 (11 Oct 2026, closed 25 Oct 2026), https://github.com/seek-oss/css-modules-typescript-loader/issues/11 ; https://github.com/facebookexperimental/Recoil/issues/629 ; https://github.com/alien-rpc/alien-rpc/issues/6 ; https://github.com/cedarjs/cedar/issues/3002
- **What it says:**
  - 2019: "`interface`s are open to extension, whereas `type`s are not." so generated CSS-module typings should be aliases.
  - Recoil: `SerializableParam` rejects an interface parameter; a later commenter: "Changing `interface` to `type` works well but triggers eslint rules". Open since 2020.
  - alien-rpc: the route result's `JSON` type rejects interfaces; the issue tells users to use the `type` keyword.
  - Cedar: an index signature on `LoggedInUser` made interface-typed users fail and also hid typos ("`currentUser.emial` type-checks as `unknown`"); the proposal removes the index signature instead.
  - A GitHub issue search for `"Index signature for type" "is missing in type" interface type alias` returned 210 issues and PRs (13 Dec 2026), many from 2026.
- **Caveat:** Search counts are fuzzy and include unrelated hits; the four cases above were read in full.
- **For the post:** The conflict between the rule and index-signature APIs is old, recurring and still open in places.
- **Text:** `scratchpad/tvi-lit/E/text/gh/seek-oss_css-modules-typescript-loader-11.txt`, `scratchpad/tvi-lit/E/text/gh/facebookexperimental_Recoil-629.txt`, `scratchpad/tvi-lit/E/text/gh/alien-rpc_alien-rpc-6.txt`, `scratchpad/tvi-lit/E/text/gh/cedarjs_cedar-3002.txt`, `scratchpad/tvi-lit/E/check/tracker-searches.txt`

### 7.10 The reverse cost: MapLibre's event maps are type aliases, so a project using `mapbox-gl-draw` can't merge in that plugin's `draw.*` events; one upgrade to v6 brought 16 type errors, and a PR to add an interface to merge into is still open. VERIFIED (PR #8432 and comments); ANECDOTAL (one user's upgrade)

- **Citation:** add-le, _fix(types): let consumers declare their own map events again_, maplibre/maplibre-gl-js #8432 (13 Sep 2026, open), https://github.com/maplibre/maplibre-gl-js/pull/8432
- **What it says:**
  - Upgrading a Stencil component library from `maplibre-gl` 5.24 to 6.9 "produced 16 type errors across 5 files", 13 of them rejected event names; `MapEventType` "is emitted as a `type` alias, so declaration merging isn't available".
  - The proposal adds an empty `interface CustomMapEventType {}` for consumers to augment. The maintainer asked for "something more subtle", then: "Please avoid pasting long AI responses, it violates our AI policy..."
- **Caveat:** The PR is marked as AI-assisted. It shows what `type` costs, the side XO and MetaMask choose. The `type` direction's autofix doesn't break global augmentation: checking which of its config's 49 fixable rules could break code, docx's maintainer found that `consistent-type-definitions` leaves an interface in `declare global` as it is (dolanmiu/docx #3948, Nov 2026; the fixer is in 5.13 and 7.18).
- **For the post:** Converting in either direction has a cost: interfaces lose implicit index signatures, aliases lose augmentation.
- **Text:** `scratchpad/tvi-lit/E/text/gh/maplibre_maplibre-gl-js-8432.txt`, `scratchpad/tvi-lit/E/text/gh/dolanmiu_docx-3948.txt`

### 7.11 Radix Primitives (corpus repo, October 2026) turned callback props from methods into function-typed properties across 49 packages in a minor release; handlers with a narrower parameter stopped compiling, and a patch restored bivariance with `bivarianceHack` in 31 props. VERIFIED (PR #4173, issue #4197, PRs #4200 and #4201); My check (local run)

- **Citation:** Chance Strickland, _Accept `undefined` on all optional props to support `exactOptionalPropertyTypes`_, radix-ui/primitives #4173 (merged 6 Oct 2026); Michaël De Boey, _Handlers with a narrower parameter type no longer type-check since #4173_, #4197 (12 Oct 2026), fix PRs #4200 and #4201 (merged 12 Oct 2026), https://github.com/radix-ui/primitives/issues/4197 ; https://github.com/radix-ui/primitives/pull/4200 ; https://github.com/radix-ui/primitives/pull/4201
- **What it says:**
  - `onValueChange?(value: string): void` became `onValueChange?: ((value: string) => void) | undefined`, so a `Select` handler typed `(value: 'hours' | 'days') => void` gives TS2322.
  - "All 49 packages in #4173 were released as minor versions," "this shows up as a type error after a minor update."
  - The fix: `{ bivarianceHack(value: string): void }['bivarianceHack'] | undefined`, applied to the props that were methods before #4173; props that were already properties keep the stricter check.
  - My run (TypeScript 6.0.3, `--strict`): the method form and the `bivarianceHack` form accept the narrower handler, the property form rejects it (TS2322).
- **Caveat:** #4173 was a hand change for `exactOptionalPropertyTypes`, not a lint fix, but it is the change `method-signature-style` asks for. The code that broke is the unsound pattern the rule exists to catch; my reading is that users write it because they know which item values their own `Select` holds, which the prop's `string` type can't express. See 4.9 on `bivarianceHack`.
- **For the post:** In a corpus repo, the method-to-property switch broke users in a minor release within a week and was walked back; the rule's safety argument and its cost meet in one place.
- **Text:** `scratchpad/tvi-lit/E/text/gh/radix-ui_primitives-4197.txt`, `scratchpad/tvi-lit/E/text/gh/radix-ui_primitives-4200.txt`, `scratchpad/tvi-lit/E/text/gh/radix-ui_primitives-4201.txt`, `scratchpad/tvi-lit/E/text/gh/radix-ui_primitives-4173.txt`, `scratchpad/tvi-lit/E/check/tsc-constraints-bivariance.txt`, `scratchpad/tvi-lit/E/check/cases/ts/bivariance-hack.ts`

### 7.12 vuetify/0 (July 2026): a new function-typed property broke `master`'s type check, and because the repo forbids method shorthand with `method-signature-style`, the fix typed the parameter `never` and cast at the call site. VERIFIED (PR #728, merged 27 Jul 2026)

- **Citation:** John Leider, _fix(useProxyModel): accept contexts that narrow browse's value type_, vuetifyjs/0 #728 (merged 27 Jul 2026), https://github.com/vuetifyjs/0/pull/728
- **What it says:**
  - `browse?: (value: unknown) => …` on an interface rejected the Progress and Slider contexts, whose `browse` takes a `ShallowRef<number>`; master was red on `typecheck`, which "also takes down the Release workflow and every open PR."
  - "Method shorthand would give bivariant parameters and fix this outright," "but the repo forbids it" (the rule). The parameter became `never`, with a cast at the single call site, "putting the unsoundness at the one spot that is actually unsound".
- **Caveat:** The maintainer judged the explicit cast better than bivariance; this is a cost the team accepted, not a complaint.
- **For the post:** Under the rule, code that relies on method bivariance has to be rewritten with `never` parameters or casts; the unsoundness moves, it doesn't vanish.
- **Text:** `scratchpad/tvi-lit/E/text/gh/vuetifyjs_0-728.txt`

### 7.13 WooCommerce (October 2026): an `eslint --fix` run during a Prettier upgrade switched a public hook's callbacks to property signatures; the team reverted to method syntax behind a disable comment to "Preserve callback parameter variance for existing TypeScript consumers." VERIFIED (PRs #69365 review comment and #69602, merged 12 Oct 2026)

- **Citation:** Luigi Teschio (gigitux), _Restore async filter callback TypeScript compatibility_, woocommerce/woocommerce #69602 (merged 12 Oct 2026); review comment by Raluca Stan on #69365 (7 Oct 2026), https://github.com/woocommerce/woocommerce/pull/69602 ; https://github.com/woocommerce/woocommerce/pull/69365#discussion_r4206272223
- **What it says:**
  - The review: "It appears you ran ESlint with --fix, this change doesn't come from Prettier." and suggests a disable comment or running Prettier without the ESLint fix.
  - #69602: the signature change "may bring some TS errors", so `UseAsyncFilterInput<T>`'s four callbacks go back to method syntax between `eslint-disable`/`eslint-enable` comments for `method-signature-style`.
- **Caveat:** No consumer error is shown; the revert is precautionary. The ticket behind it is titled "ai-regression-review".
- **For the post:** For a published API, the method rule's fix is a breaking change for consumers, so libraries opt out where they have users.
- **Text:** `scratchpad/tvi-lit/E/text/gh/woocommerce_woocommerce-69602.txt`, `scratchpad/tvi-lit/E/text/gh/woocommerce-69365-review-comment-4206272223.txt`

### 7.14 VS Code's 2019–2020 move to `strictFunctionTypes` started at about 800 errors, took five months, and left engineers calling some errors cryptic: the scale of the checking that the property form opts methods into. VERIFIED (issue #81574 and comments); Vendor (Microsoft)

- **Citation:** Matt Bierner, _enable strictFunctionTypes in VS Code codebase_, microsoft/vscode #81574 (27 Sep 2019, closed 18 Feb 2020), https://github.com/microsoft/vscode/issues/81574
- **What it says:**
  - The motivation was a real hole: dependency-injected constructors could be created with `undefined` for a `string` parameter.
  - "There are about 800 or so errors related to this" "in our code base today." and "many are rather cryptic and some may prove difficult to fix". A later count: "This leaves 960 errors for" the flag; by 10 Dec 2019, "185 errors in 75 files". One engineer: "this is just beyond my skills."
- **Caveat:** An analogue: `strictFunctionTypes` exempts methods (4.6), so this is the cost of contravariant checking for function types, not of `method-signature-style`. 4.12 has the team's own estimate for strict methods.
- **For the post:** Turning methods into properties brings them under the same check; at VS Code's size, that check took months.
- **Text:** `scratchpad/tvi-lit/E/text/gh/microsoft_vscode-81574.txt`

### 7.15 Property signatures conflict with class methods in mixins: a class method overriding a property-style member is TS2425, which pushed a ts-standard user into "mutually exclusive requirements" in 2023 and still errors in TypeScript 6.0.3. VERIFIED (eslint-config-love #1062); My check (local run)

- **Citation:** JerryCauser, eslint-config-love #1062 (19 Feb 2023), https://github.com/mightyiam/eslint-config-love/issues/1062 ; my run of `scratchpad/tvi-lit/E/check/cases/ts/mixin-ts2425.ts` with TypeScript 6.0.3, `--strict`
- **What it says:**
  - With `load: (s: string) => Promise<void>` on the instance interface, a mixin class's `async load(s)` method gives "Class 'ProtoInstance' defines instance member property 'load'," "but extended class 'A' defines it as instance member function." (TS2425). With `load(s: string): Promise<void>` it compiles.
  - A contributor (rostislav-simonik) first suggested an arrow-function class field; the reporter replied that a field adds per-instance overhead and loses correct inheritance. The closing answer was to restructure with abstract classes (6.3).
- **Caveat:** Applies when a constructor is typed through an interface; ordinary `implements` is unaffected.
- **For the post:** One place where the property form isn't just stricter but rejects a legitimate class pattern.
- **Text:** `scratchpad/tvi-lit/E/text/gh/love-issue-1062.txt`, `scratchpad/tvi-lit/E/check/tsc-constraints-bivariance.txt`, `scratchpad/tvi-lit/E/check/cases/ts/mixin-ts2425.ts`

### 7.16 What libraries change to accept interfaces: `Record<string, unknown>` rejects an interface, while `object`, `Record<string, any>` and a mapped constraint over `keyof T` accept it. My check (local run, TypeScript 6.0.3)

- **Citation:** `scratchpad/tvi-lit/E/check/cases/ts/constraints.ts`, run with TypeScript 6.0.3 `--strict` on 13 Dec 2026.
- **What it says:**
  - For `interface ParamsI { id: string; page: number }`, only `viaRecordUnknown(pi)` errors (TS2345, "Index signature for type 'string' is missing in type 'ParamsI'."); `Record<string, any>`, `object` and `T extends { [K in keyof T]: string | number }` all accept it; the alias passes all four.
  - These are the fixes chosen upstream: `object` in Orval (7.1) and Hono (7.4), `Record<string, any>` proposed for Inngest (7.7), the mapped type proposed for Next.js (7.5).
- **Caveat:** `object` and `Record<string, any>` stop checking the values; the mapped type keeps the check.
- **For the post:** The break is fixable at the library boundary without giving up type safety, but the user who runs the fix can't change the library.
- **Text:** `scratchpad/tvi-lit/E/check/tsc-constraints-bivariance.txt`, `scratchpad/tvi-lit/E/check/cases/ts/constraints.ts`

### 7.17 Converting an alias to an interface breaks code that passes it where an index signature is required, and every linter's fix does it; reported in 2019 to TSLint and typescript-eslint and again in 2026, each time declined. VERIFIED (issues); My check (local run, 13 Dec 2026)

- **Citation:** palantir/tslint #3248 (lukescott, 7 Mar 2019), https://github.com/palantir/tslint/issues/3248 ; typescript-eslint #718 (Hoishin, 18 Jul 2019), https://github.com/typescript-eslint/typescript-eslint/issues/718 ; typescript-eslint #12653 (TiMESPLiNTER, 3 Aug 2026), https://github.com/typescript-eslint/typescript-eslint/issues/12653 ; local case `check/sem/s1-index.ts`
- **What it says:**
  - TSLint: after `--fix`, "Index signature is missing in type 'Foo'." (5.11). typescript-eslint #718: bradzacher called it "by design", linked TypeScript #15300, and proposed `Pick<T, keyof T>` or a disable comment (5.6). #12653 asked for an option to allow `type` when an index signature is needed (Express's `ParamsDictionary`); declined because it needs type information.
  - My check: `type RouteParams = { id: string }` passed to `<P extends Record<string, string>>` and assigned to `Record<string, unknown>` compiles. After the fix from Oxlint, ESLint or Biome (`--unsafe`), `tsc --strict` reports `TS2345` and `TS2322`, "Index signature for type 'string' is missing in type 'RouteParams'."
- **Caveat:** how often real code hits this isn't measured here; the corpus work can count aliases used as `Record` arguments.
- **For the post:** the most common way the `interface` fix breaks a build, known since the first fixer and never guarded.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tslint-issue-3248-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-718-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-12653.txt`, `scratchpad/tvi-lit/D/check/sem/s1-index.ts`, `scratchpad/tvi-lit/D/check/out-sem/oxlint.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/eslint.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/biome.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/original.tsc.txt`

### 7.18 In the `type` direction the fix breaks declaration merging; typescript-eslint dropped the fix only inside `declare global` (2020), Oxlint marks it dangerous there, and in November 2026 Oxlint declined a fix for `declare module` "to preserve compatibility with typescript-eslint". VERIFIED (issues and PRs); Vendor (VoidZero) for the Oxc items

- **Citation:** Eugleo, _[consistent-type-definitions] Interface gets changed into type when extending Array.prototype, breaking the code_, typescript-eslint #2707, 25 Oct 2020, https://github.com/typescript-eslint/typescript-eslint/issues/2707 ; ddubrava, PR #2739, merged 14 Nov 2020, https://github.com/typescript-eslint/typescript-eslint/pull/2739 ; typescript-eslint #7137 (2023, 5.6); JakobJingleheimer, oxc-project/oxc #16743, 11 Dec 2025, https://github.com/oxc-project/oxc/issues/16743 ; lovrozagar, _linter: `typescript/consistent-type-definitions` fix turns an interface in `declare module` into a type, which breaks module augmentation_, oxc #29625, 15 Nov 2026, closed not planned, https://github.com/oxc-project/oxc/issues/29625 ; oxc-captain[bot], PR #29626, closed unmerged, https://github.com/oxc-project/oxc/pull/29626 ; PaulRBerg, biomejs/biome #8449, 14 Dec 2025, https://github.com/biomejs/biome/issues/8449
- **What it says:**
  - typescript-eslint: bradzacher, on #2707, would accept a PR to drop the fix inside `declare global`; #2739 did. `declare module` and namespaces are still fixed (5.4), and #7137's MUI module augmentation was closed as working as intended.
  - Oxc #16743: the `type` fix turned `NodeJS.ProcessEnv` inside `declare global` into a type alias, "which is wrong and breaks"; PR #16745 made it dangerous there (5.13).
  - Oxc #29625 (Oxlint 1.93.0): the safe fix turned an `interface` in `declare module "./lib.ts"` into a type; "A module augmentation only works through interface declaration merging". `tsc` then reported duplicate identifiers. A bot triaged it ("This report was made by an LLM.") and opened PR #29626 to skip ambient declarations; camc314 closed both: "Closing this to preserve compatibility with typescript-eslint." citing bradzacher's #7137 comment.
  - Biome #8449 (`type` style, `interface Window` in `declare global`): ematipico closed it, "The rule no longer triggers in this case, so it's fixed."
- **Caveat:** none of this affects Ultracite's direction (`interface`), only projects that switch to `type`.
- **For the post:** merging is the reason an `interface` can't always become a `type`; the linters guard only the `declare global` case, and Oxlint follows typescript-eslint's choices even when they knowingly leave a broken fix.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-2707.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-2707-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-2739.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-16743.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-29625.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-29625-comments.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-29626-comment-6901133408.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-29626.txt`, `scratchpad/tvi-lit/D/text/gh/biome-issue-8449.txt`, `scratchpad/tvi-lit/D/text/gh/biome-issue-8449-comments.txt`

### 7.19 typescript-eslint's overload fix, an intersection of function types, compiles for calls but is not "equivalent to the overload": it loses method bivariance and clashes with a later declaration of the same name. VERIFIED (issues #1911, #2340, #4106); My check (local run, 13 Dec 2026)

- **Citation:** merlinnot, _[method-signature-style] Autofixer generates uncompilable code_, #1911, 17 Apr 2020, https://github.com/typescript-eslint/typescript-eslint/issues/1911 ; milesj, _[method-signature-style] Using `property` breaks overloading for declared/global/merged types_, #2340, 29 Jul 2020, https://github.com/typescript-eslint/typescript-eslint/issues/2340 ; loynoir, _[method-signature-style] allow skip overload_, #4106, 8 Nov 2021, https://github.com/typescript-eslint/typescript-eslint/issues/4106 ; local cases `check/sem/s3-overloads.ts`, `check/sem/s5-overload-variance.ts`
- **What it says:**
  - #1911: the first fixer turned each overload into its own property, a duplicate identifier. bradzacher: "The correct fix for overloads should be" an intersection; #1966 did that.
  - #2340: with Jest's `Matchers` merged through `declare global`, "one of my projects type's completely broke." bradzacher listed three options (accept it, drop the fixer in module declarations, use type information): "This is 'the most correct', but it's a rather large breaking change" about the last, "leaning towards the second one." #2678 did that.
  - #4106: bradzacher declined skipping overloads: "Overloads are still methods." Ignoring them "introduces unsafety into the codebase".
  - My check S3: after ESLint's intersection fix, calls with both overloads, an object literal, a class `implements` and `Parameters<Emitter["on"]>` all still compile.
  - My check S5: an object whose `handle(e: MouseEvent, ...)` is accepted by two `handle(e: Event...)` method overloads fails after ESLint's fix (`TS2322`), and a second `interface Listener` declaring another `handle` fails `TS2717`, because ESLint converted it to a property too. Biome left the overloads and converted the single later method, which also fails `TS2717`. Oxlint made no change.
- **Caveat:** S5 is constructed to show both effects; how often overloads are declared across merged interfaces in real code isn't measured.
- **For the post:** the docs' "equivalent" holds for calling, not for implementing; the fix both tightens parameter checks (as intended) and can break merging (not intended).
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1911.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1911-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-2340.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-2340-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-4106-comments.txt`, `scratchpad/tvi-lit/D/check/sem/s3-overloads.ts`, `scratchpad/tvi-lit/D/check/sem/s5-overload-variance.ts`, `scratchpad/tvi-lit/D/check/out-sem/eslint.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/biome.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/oxlint.tsc.txt`, `scratchpad/tvi-lit/D/src/tseslint/docs-method-signature-style@v8.74.0.mdx`

### 7.20 A method returning `this`, reported broken in refined-github in May 2020, was exempted from typescript-eslint's fix only in December 2025; Biome still converts it. VERIFIED (issue #1991, PR #11813, release notes); My check (local run, 13 Dec 2026)

- **Citation:** fregante, _[method-signature-style] Shouldn't affect methods that use `this`_, typescript-eslint #1991, 8 May 2020, https://github.com/typescript-eslint/typescript-eslint/issues/1991 ; PR #11813, merged 16 Dec 2025, in v8.50.1 (22 Dec 2025), https://github.com/typescript-eslint/typescript-eslint/pull/11813 ; local cases M8 and `check/sem/s4-this.ts`
- **What it says:**
  - fregante: "It causes errors elsewhere in the code", in refined-github. bradzacher: "Looking at the types that TS generates, it looks like it works fine". fregante: "I guess it breaks extended classes", with `interface Node extends EventTarget { cloneNode: ... => this }`, which merges with the DOM lib's `Node`.
  - The issue stayed open five and a half years until #11813.
  - My check: Biome's unsafe fix turns `clone(): this` into `clone: () => this` (M8); in a plain subtype case (S4) that still compiles. ESLint and Oxlint leave it.
- **Caveat:** the failure in #1991 comes from merging with a lib interface (7.21), not from `this` itself; the S4 case doesn't reproduce a break.
- **For the post:** an example of a fixer exception that took years and still differs between linters.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1991.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1991-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-11813.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-release-v8.50.1.txt`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe/msig.ts`, `scratchpad/tvi-lit/D/check/out-sem/biome.tsc.txt`

### 7.21 Augmenting a global interface outside a `declare` block, in a script file or a `.d.ts`, slips past every guard: ESLint and Biome convert the method and the augmentation no longer compiles. VERIFIED (Biome #9040); My check (local run, 13 Dec 2026)

- **Citation:** jakeleventhal, _🐛 `useConsistentMethodSignatures` is not style-only in `.d.ts` global augmentations (changes ObjectConstructor typing behavior)_, biomejs/biome #9040, 12 Feb 2026, closed, https://github.com/biomejs/biome/issues/9040 ; local case `check/cases/global-script.ts` (G1)
- **What it says:**
  - Biome #9040: converting `keys`, `entries` and `fromEntries` on `ObjectConstructor` in a `.d.ts` changed typing; "type behavior changed in downstream code". dyc3: "The rule does not have a fix yet," "but when it does it will be marked unsafe." The fix arrived in 2.4.9 (5.16) and converts this case.
  - My check G1: a script file (no import or export) adds `keys<T extends object>(o: T): Array<keyof T>` to `ObjectConstructor`; the original compiles and types `Object.keys(obj)` as the key union. After ESLint's or Biome's fix: `TS2717` "Subsequent property declarations must have the same type." and `TS2322` at the call site. typescript-eslint's guard looks for a `TSModuleDeclaration` ancestor, which a script-file augmentation doesn't have.
- **Caveat:** the open draft PR in 5.9 adds script-file detection only to the `consistent-type-definitions` `type` direction, not to this rule.
- **For the post:** the `Object.keys` augmentation is a pattern people copy; with Ultracite's ESLint or Biome preset, `--fix` (ESLint) or `--unsafe` (Biome) breaks it.
- **Text:** `scratchpad/tvi-lit/D/text/gh/biome-issue-9040.txt`, `scratchpad/tvi-lit/D/text/gh/biome-issue-9040-comments.txt`, `scratchpad/tvi-lit/D/check/cases/global-script.ts`, `scratchpad/tvi-lit/D/check/out/eslint-fix.tsc.txt`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe.tsc.txt`, `scratchpad/tvi-lit/D/check/out/original.tsc.txt`

### 7.22 The property fix turns on contravariant checks, so a correct-looking fix produces new type errors; one user hit it in a real repository in 2025, and the typescript-eslint docs now warn against fixing a large codebase at once. VERIFIED (issue #11806, PR #12037); My check (local run, 13 Dec 2026)

- **Citation:** typescript-eslint #11806 (andreww2012, 28 Nov 2025), https://github.com/typescript-eslint/typescript-eslint/issues/11806 ; andreahlert, _docs(eslint-plugin): [method-signature-style] clarify autofix impact on type checking_, PR #12037, merged 17 Feb 2026, https://github.com/typescript-eslint/typescript-eslint/pull/12037 ; local case `check/sem/s2-variance.ts`
- **What it says:**
  - #11806: in JoshuaKGoldberg's eslint-plugin-package-json, changing `create(context: ...)` from a method to a property made `PackageJsonRuleModule<[], []>` no longer assignable to `PackageJsonRuleModule<unknown[], JSONSchema[]>` (`TS2322`). The reporter's concern: when many rules are adopted at once with `--fix`, the cause of new type errors is hard to find.
  - bradzacher: the docs state the difference, but "Feels like there's a missing sentence here". PR #12037 added the large-codebase warning (5.8).
  - My check S2: `const mouseOnly = { handle(e: MouseEvent) {...} }` assigned to `interface Handler { handle(e: Event): void }` compiles; after ESLint's fix or Biome's unsafe fix, `TS2322` (parameters `Event` and `MouseEvent` incompatible). Oxlint reports and leaves it.
  - xo's six-year opt-out (5.18) is the same cost seen by a config maintainer.
- **Caveat:** a new error here usually points at a real unsoundness, which is the rule's purpose; the cost is that the fix surfaces it far from where it was written.
- **For the post:** the case for the rule and the cost of its fix are the same mechanism.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11806.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-11806-comments.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-12037.txt`, `scratchpad/tvi-lit/D/check/sem/s2-variance.ts`, `scratchpad/tvi-lit/D/check/out-sem/eslint.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/biome.tsc.txt`, `scratchpad/tvi-lit/D/check/out-sem/oxlint.tsc.txt`

### 7.23 For a method with no return type, typescript-eslint's fix writes `() => any`, which silences the strict-mode implicit-`any` error and then trips `no-explicit-any`. My check (local run, 13 Dec 2026); VERIFIED (source, PR #2836)

- **Citation:** `src/rules/method-signature-style.ts` at `v8.74.0` (`getMethodReturnType`); bradzacher, _fix(eslint-plugin): [method-signature-style] fix crash with methods without a return type_, PR #2836, merged 1 Dec 2020, fixing AriPerkkio's crash report #2834, https://github.com/typescript-eslint/typescript-eslint/pull/2836 ; local case `check/cases/msig-noreturn.ts` (M15)
- **What it says:**
  - The fallback `'any'` came with #2836, whose test expects `methodReturningImplicitAny: () => any`; the source comment says "we just make it explicit here so we can do the fix".
  - My check: `interface M15 { noReturn() }` fails `tsc --strict` with `TS7010` (implicit `any` return). After ESLint's fix it reads `noReturn: () => any` and compiles with exit 0; ESLint's `no-explicit-any` (on in Ultracite's ESLint preset) then reports "Unexpected any. Specify a different type". Biome and Oxlint leave it unfixed.
  - Tracker searches for this behaviour in typescript-eslint found no issue (`check/tracker-searches.txt`).
- **Caveat:** declarations without return types are rare in strict code; this is an edge case, but one where `--fix` turns a compiler error into a lint error.
- **For the post:** a small example of a fixer making code compile by writing `any`.
- **Text:** `scratchpad/tvi-lit/D/src/tseslint/src-method-signature-style@v8.74.0.ts`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-2836.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-pr-2836-files.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-2834.txt`, `scratchpad/tvi-lit/D/check/out/noreturn.tsc.txt`, `scratchpad/tvi-lit/D/check/out/eslint-fix-noreturn-no-explicit-any.txt`, `scratchpad/tvi-lit/D/check/tracker-searches.txt`

### 7.24 Both rules' fixers have repeatedly produced code that doesn't parse, crashed, or lost comments, in all three linters. VERIFIED (issues and PRs)

- **Citation:** typescript-eslint #1857 (astorije, 6 Apr 2020; fixed by #1861 the next day) https://github.com/typescript-eslint/typescript-eslint/issues/1857 , #4333 (armano2, 20 Dec 2021; #4334) https://github.com/typescript-eslint/typescript-eslint/issues/4333 , #10233 (rdecoito, 29 Oct 2024; #10235, merged 4 Nov 2024) https://github.com/typescript-eslint/typescript-eslint/issues/10233 , #12446 (mnaoumov, 22 Jun 2026; #12447) https://github.com/typescript-eslint/typescript-eslint/issues/12446 , #3003 (tao-cumplido, 5 Feb 2021) https://github.com/typescript-eslint/typescript-eslint/issues/3003 ; Oxc #7552 (qarmin, 30 Nov 2024; #7560), #14833 (bradzacher, 20 Oct 2025; #14909), #29634 (16 Nov 2026), https://github.com/oxc-project/oxc/issues/7552 , https://github.com/oxc-project/oxc/issues/14833 , https://github.com/oxc-project/oxc/pull/29634 ; Biome #8759 (dqunbp, 13 Jan 2026), https://github.com/biomejs/biome/issues/8759
- **What it says:**
  - typescript-eslint: multiline parameters fixed into invalid code (#1857); `declare type` mis-fixed (#4333); a parenthesized alias left a trailing parenthesis (#10233); `readonly` kept on a converted method signature, invalid syntax (#12446). With `prefer-function-type` also on, the two fixes together produced `interface X () => void` (#3003); bradzacher: "This is a buggy interaction with ESLint if anything." (labelled `external`).
  - Oxc: a panic on a non-ASCII character between `declare` and `type` (#7552); comments mistaken for the `type` token and lost by a whole-node rewrite, bradzacher: "The fixer for the rule also does lose comments in some locations", whereas "the typescript-eslint fixer picks individual tokens to change or delete" (#14833); the `type` direction followed by code on the same line hit "Linter fixer produced invalid syntax." (#29634).
  - Biome: with `noEmptyInterface`, `biome check --write --unsafe` on `type Foo = {}` "causes Biome to hang indefinitely" (#8759; fixed in 2.3.14, 5.15).
- **Caveat:** all are fixed; the list shows how often a simple keyword swap goes wrong at the edges, not current behaviour (for that see 5.19 and 7.25).
- **For the post:** context for trusting `--fix` on these rules: every implementation has shipped broken output at some point.
- **Text:** `scratchpad/tvi-lit/D/text/gh/tseslint-issue-1857.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-4333.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-10233.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-12446.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-3003.txt`, `scratchpad/tvi-lit/D/text/gh/tseslint-issue-3003-comments.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-7552.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-14833.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-issue-14833-comments.txt`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-29634.txt`, `scratchpad/tvi-lit/D/text/gh/biome-issue-8759.txt`

### 7.25 Current releases still break on a line comment before `=`: typescript-eslint 8.74.0 and Biome 2.6.10 put the `{` inside the comment, which Oxlint fixed in November 2026; all three drop a comment between `=` and `{`. My check (local run, 13 Dec 2026); VERIFIED (Oxc PR #30371)

- **Citation:** local case C7 and C6 in `check/cases/ctd.ts`; camc314, _fix(linter/typescript/consistent-type-definitions): export the bare name for generic defaults and keep header comments_, oxc PR #30371, merged 26 Nov 2026, https://github.com/oxc-project/oxc/pull/30371 ; typescript-eslint `consistent-type-definitions.ts` at `v8.74.0`
- **What it says:**
  - Input C7: `type LineBeforeEq // a line comment` then `= { a: string };` on the next line. ESLint's fix gives `interface LineBeforeEq // a line comment { a: string }` on one line, so `tsc` reports `TS1005` ('{' expected). The cause is visible in the source: the replaced range starts after the last token or comment before `=`, so the `{` lands on the comment's line. Biome's unsafe fix gives `interface LineBeforeEq // a line comment{`, with `TS1005` and `TS1128`. Oxlint 1.96.0 keeps the line break and compiles, the behaviour PR #30371 added.
  - Input C6: `type Commented /* after name */ = /* before brace */ {`. All three outputs keep `/* after name */` and drop `/* before brace */`.
  - No issue for the line-comment case was found in typescript-eslint's or Biome's tracker, and the open draft PR in 5.9 doesn't touch this path (`check/tracker-searches.txt`).
- **Caveat:** a line comment before `=` is unusual formatting; the point is that the fixes rewrite text, not syntax trees, and comments fall through.
- **For the post:** a reproducible bug in two current fixers, worth reporting upstream before the post cites it.
- **Text:** `scratchpad/tvi-lit/D/check/cases/ctd.ts`, `scratchpad/tvi-lit/D/check/out/eslint-fix/ctd.ts`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe/ctd.ts`, `scratchpad/tvi-lit/D/check/out/oxlint-fix/ctd.ts`, `scratchpad/tvi-lit/D/check/out/eslint-fix.tsc.txt`, `scratchpad/tvi-lit/D/check/out/biome-write-unsafe.tsc.txt`, `scratchpad/tvi-lit/D/check/out/oxlint-fix.tsc.txt`, `scratchpad/tvi-lit/D/src/tseslint/src-consistent-type-definitions@v8.74.0.ts`, `scratchpad/tvi-lit/D/text/gh/oxc-pr-30371.txt`, `scratchpad/tvi-lit/D/check/tracker-searches.txt`

### 7.26 The same alias-to-interface rewrite is a safe fix in Oxlint, an ordinary `--fix` in ESLint and an unsafe fix in Biome, while the method rewrite has no fix in Oxlint; so what `ultracite fix` changes depends on the provider. VERIFIED (rule metadata and fix-kind definitions); My check (local run, 13 Dec 2026)

- **Citation:** Oxc `fixer/fix.rs` and `consistent_type_definitions.rs` at `oxlint_v1.96.0` (5.13); typescript-eslint rule metadata at `v8.74.0` (5.4, 5.8); Biome `biome_analyze/src/rule.rs` and the two rules at `2bd04a2562` (5.15, 5.16); local runs (5.19)
- **What it says:**
  - Oxlint: `consistent-type-definitions` fix kind `conditional_dangerous_fix`: the `interface` direction (the one Ultracite uses) is always a safe fix, including inside `declare global`, and only the `type` direction inside `declare global` is dangerous (5.13); `method-signature-style` `pending` (no fix).
  - ESLint: both rules `fixable: 'code'`, applied by `--fix` with no safe/unsafe distinction (plus suggestions for the `readonly` case in `method` mode).
  - Biome: both `FixKind::Unsafe`. Its definition of safe: "Usually these fixes don't change the semantic of the program." Plain `--write` changed nothing in my run.
  - Result on the same files: Oxlint rewrote aliases only; ESLint rewrote aliases and methods; Biome's plain `--write` neither.
- **Caveat:** how `ultracite fix` maps onto each tool's safe and unsafe flags wasn't checked here.
- **For the post:** Oxlint's safe label is about runtime behaviour, the same test typescript-eslint applies (5.6); type-level changes (7.17) aren't counted.
- **Text:** `scratchpad/tvi-lit/D/src/oxc/fixer-fix@oxlint_v1.96.0.rs`, `scratchpad/tvi-lit/D/check/oxlint-rules.json`, `scratchpad/tvi-lit/D/src/biome/biome_analyze-rule.rs@2.6.10`, `scratchpad/tvi-lit/D/check/out/biome-write.diff`, `scratchpad/tvi-lit/D/check/out/oxlint-fix.diff`, `scratchpad/tvi-lit/D/check/out/eslint-fix.diff`

### 7.27 With Ultracite's neighbouring rules on, an empty alias bounces between rules: Oxlint's safe fix makes `type X = {}` an empty interface that two other rules then flag, and with suggestions it ends as `type X = object`, a narrower type; `prefer-function-type` and this rule pull a call-only alias in opposite directions but now converge. My check (local run, 13 Dec 2026); VERIFIED (Biome #8759, #7873, typescript-eslint #3003)

- **Citation:** local cases `check/cases-empty.ts.txt` and `check/cases/combo.ts`; Biome #7873 (dbartholomae, 25 Oct 2025), https://github.com/biomejs/biome/issues/7873 , and #8759 (7.24); typescript-eslint #3003 (7.24)
- **What it says:**
  - Oxlint 1.96.0 with `consistent-type-definitions`, `no-empty-interface` and `no-empty-object-type` (all on in Ultracite's Oxlint core): plain `--fix` turns `type EmptyAlias = {};` into `interface EmptyAlias {}`, which `no-empty-interface` and `no-empty-object-type` then report on every later run. With `--fix-suggestions --fix-dangerously` the second pass gives `type EmptyAlias = object`. `tsc` accepts `const a: {} = "text"` but rejects `const b: object = "text"` (`TS2322`), so the end state is a narrower type, reached through a suggestion, which Oxc says "may change the meaning of the code."
  - ESLint with `consistent-type-definitions` and `no-empty-object-type`: `--fix` gives `interface EmptyAlias {}`, then `no-empty-object-type` reports the empty interface.
  - Biome avoids this by not reporting empty literals (#8921), after #7873 (conflict with `noEmptyInterface`) and #8759 (the hang).
  - Call-only literal with `prefer-function-type` on: ESLint's `--fix` reaches `type ComboFn = () => void` in one invocation (the #3003 breakage doesn't reproduce at 8.74.0). Oxlint's first `--fix` gives `interface ComboFn { (): void }`, the second `type ComboFn = () => void;`.
- **Caveat:** Biome wasn't run on the combination case. Empty aliases are uncommon outside props placeholders.
- **For the post:** a concrete case where rules that each make sense alone push a declaration through two rewrites, and where the final shape changes the type.
- **Text:** `scratchpad/tvi-lit/D/check/out-empty/oxlint-empty-safe.txt`, `scratchpad/tvi-lit/D/check/out-empty/oxlint-empty.txt`, `scratchpad/tvi-lit/D/check/out-empty/eslint-empty.txt`, `scratchpad/tvi-lit/D/check/sem-extra/empty-vs-object.tsc.txt`, `scratchpad/tvi-lit/D/text/gh/biome-issue-7873.txt`, `scratchpad/tvi-lit/D/text/gh/biome-pr-8921.txt`, `scratchpad/tvi-lit/D/check/out/combo-eslint/combo.ts`, `scratchpad/tvi-lit/D/check/out/combo-oxlint/combo.ts`, `scratchpad/tvi-lit/D/check/out/combo-oxlint-pass2/combo.ts`, `scratchpad/tvi-lit/D/src/oxc/fixer-fix@oxlint_v1.96.0.rs`

---

## 8. LLMs and agents

### 8.1 Agent vendors' docs don't tell agents to choose `interface` or `type`; GitHub's one TypeScript instruction example says "Define interfaces for all object shapes". ANECDOTAL (official docs, read 13 Dec 2026); Vendor (Anthropic; OpenAI; Anysphere; GitHub/Microsoft)

- **Citation:** Anthropic, Claude Code docs _Best practices_, _Memory_ and _Common workflows_ (markdown versions), https://code.claude.com/docs/en/best-practices.md , https://code.claude.com/docs/en/memory.md , https://code.claude.com/docs/en/common-workflows.md ; OpenAI, _AGENTS.md_ guide, https://developers.openai.com/codex/guides/agents-md (redirects to https://learn.chatgpt.com/docs/agent-configuration/agents-md ); https://agents.md/ ; Cursor, _Rules_, https://cursor.com/docs/rules (redirects to https://docs.grok.com/build/agents-window/rules ); GitHub, _Customizing code review_ tutorial, https://docs.github.com/en/copilot/tutorials/customize-code-review , and _Adding repository custom instructions_, https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions (redirects to `.../copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions`)
- **What it says:**
  - Claude Code: no guidance on interfaces, type aliases or method signatures. The only hit is unrelated: "Request documentation for public APIs, interfaces, and complex logic". The best-practices page asks for "the exact test, typecheck, and lint commands".
  - OpenAI's guide and agents.md: no hits for interface or type alias; agents.md's sample asks for TypeScript strict mode.
  - Cursor: only an example rule's "Props interface at top", and the advice against "Copying entire style guides: Use a linter instead."
  - GitHub: the code-review tutorial's sample `.github/instructions/typescript.instructions.md` says "Define interfaces for all object shapes", with an `interface DataShape` example, and "Use functional components with TypeScript props interfaces". The repository-instructions page has nothing.
  - None says anything about method signature style.
- **Caveat:** Docs change; read once. Cursor's docs URL now lands on a Grok-branded page, as `filenames.md` 9.3 also found.
- **For the post:** The one vendor that says anything tells its agent to use interfaces for object shapes, which matches Ultracite's default; the others leave it to the project or the linter.
- **Text:** `scratchpad/tvi-lit/B/text/vendor/claude-code-best-practices.txt`, `scratchpad/tvi-lit/B/text/vendor/claude-code-memory.txt`, `scratchpad/tvi-lit/B/text/vendor/claude-code-common-workflows.txt`, `scratchpad/tvi-lit/B/text/vendor/openai-codex-agents-md.txt`, `scratchpad/tvi-lit/B/text/vendor/agents-md.txt`, `scratchpad/tvi-lit/B/text/vendor/cursor-docs-rules.txt`, `scratchpad/tvi-lit/B/text/vendor/gh-copilot-customize-code-review.txt`, `scratchpad/tvi-lit/B/text/vendor/gh-copilot-repo-instructions.txt`

### 8.2 In instruction collections, awesome-cursorrules leans to interfaces (21 of 257 files, 16 of them sharing one copied line, against 2 for `type`); awesome-copilot and Vercel's agent-skills state no preference; none mentions method signature style. My check (files at pinned commits, 13 Dec 2026); Vendor (GitHub/Microsoft for awesome-copilot; Vercel for agent-skills)

- **Citation:** github/awesome-copilot at `661f6a79` (895 instruction, agent and skill files; 154 mention TypeScript), https://github.com/github/awesome-copilot/tree/661f6a79af554bc8dde726805b757a35b3a6224a ; PatrickJS/awesome-cursorrules at `b044f956` (257 rules files; 130 mention TypeScript), https://github.com/PatrickJS/awesome-cursorrules/tree/b044f956f021b6e8877f16781bcfc466a6a120e9 ; vercel-labs/agent-skills at `18e8440f` (211 markdown files; 134 mention TypeScript), https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97
- **What it says:**
  - awesome-cursorrules: 21 files state a preference for interfaces. 16 share the line "Use TypeScript for all code; prefer interfaces over types." Others: "Prefer interfaces over type aliases for objects."; "Prefer interfaces over types for object definitions" next to "Use type for unions, intersections, and mapped types"; one adds "for their extendability and ability to merge". Two files prefer `type`: "Prefer Types over Interfaces if possible", and one that says to use `type` over `interface` unless extending.
  - awesome-copilot: no file states a preference; mentions are "Use TypeScript interfaces for props." and "Define interfaces for app-specific data structures".
  - agent-skills: no file states a preference.
  - Every "method signature" hit in the three collections is about Java, C#, Go or SQL code, not TypeScript's method syntax.
  - Declarations in TypeScript code examples (my rough count): awesome-copilot 20 interfaces in 8 files against 1 object-literal alias; awesome-cursorrules 28 in 14 files against 1; agent-skills 11 interfaces in 5 files against 21 object-literal aliases in 9 files (some agent-skills files repeat others).
- **Caveat:** Grep-based; preference lines were read by hand, example counts are a regex over code fences. The copied line comes from one template that spread through the collection; it isn't 16 independent opinions.
- **For the post:** The instruction text agents receive mostly says "prefer interfaces" with no reason given, or the merging reason, which is the behaviour other sections show can surprise. Cross-reference `type-imports.md` 8.22 and `filenames.md` 9.5 for the same collections at older commits.
- **Text:** `scratchpad/tvi-lit/B/check/collections-interface-type-candidates.txt`, `scratchpad/tvi-lit/B/check/collections-interface-type-loose.txt`, `scratchpad/tvi-lit/B/check/cursorrules-preference-tally.txt`, `scratchpad/tvi-lit/B/check/collections-decl-counts.txt`, `scratchpad/tvi-lit/B/src/collections/github_awesome-copilot-SHA.txt`, `scratchpad/tvi-lit/B/src/collections/PatrickJS_awesome-cursorrules-SHA.txt`, `scratchpad/tvi-lit/B/src/collections/vercel-labs_agent-skills-SHA.txt`

### 8.3 Matt Pocock's Cursor rule says `&` "has terrible performance in TypeScript"; its text is in 83 files across 78 repositories. ANECDOTAL (rule file at `fd2f2802`, added 14 Apr 2025; GitHub code search, 13 Dec 2026)

- **Citation:** Matt Pocock, `interface-extends.md` in mattpocock/total-typescript-monorepo (added in `f21dbf87`, 14 Apr 2025), https://github.com/mattpocock/total-typescript-monorepo/blob/fd2f2802c859a5880eec8ad9f035d02583946d04/apps/written-content/articles/cursor-rules/rules/interface-extends.md ; the accompanying article _Cursor Rules for Better AI Development_, https://www.totaltypescript.com/cursor-rules-for-better-ai-development ; GitHub code search for the exact phrase "ALWAYS prefer interfaces when modelling inheritance" and for "terrible performance in TypeScript"
- **What it says:**
  - The rule: "ALWAYS prefer interfaces when modelling inheritance." The `&` operator "has terrible performance in TypeScript", and should be used only where `interface extends` isn't possible. Its BAD example intersects two plain object aliases; its GOOD example rewrites all three as interfaces, the last one empty apart from a comment.
  - Code search: 83 files in 78 repositories contain the first sentence; file names include `interface-extends.md` (33), `interface-extends.mdc` (26), `typescript.mdc` (5), `ts-interface-extends.instructions.md` (5) and `copilot-instructions.md` (5). The phrase "terrible performance in TypeScript" is in 84 files.
- **Caveat:** Code search counts are approximate. The same author's article calls the gain "a small optimization" (3.11); the rule strengthens it, and its premise about caching has been outdated since TypeScript 4.5 (3.3).
- **For the post:** A concrete case of a performance claim travelling into agent context, stronger than its source, and copied without the context.
- **Text:** `scratchpad/tvi-lit/B/src/pocock/rules-interface-extends.md`, `scratchpad/tvi-lit/B/src/pocock/total-typescript-monorepo-main-SHA.txt`, `scratchpad/tvi-lit/B/src/pocock/cursor-rules-article.md`, `scratchpad/tvi-lit/B/check/gh-search/pocock-interface-extends-copies.json`, `scratchpad/tvi-lit/B/check/gh-search/terrible-performance-copies.json`, `scratchpad/tvi-lit/B/text/totaltypescript-type-vs-interface.txt`

### 8.4 In AGENTS.md and CLAUDE.md files, free-text advice mostly says "prefer interfaces", but the files that name `consistent-type-definitions` more often set it to `type`. My check (GitHub code search and hand classification, 13 Dec 2026)

- **Citation:** GitHub code search (`filename:AGENTS.md` and `filename:CLAUDE.md`), run 13 Dec 2026; all hits for the rule name read and classified by direction.
- **What it says:**
  - Phrase counts (AGENTS.md / CLAUDE.md): "prefer interfaces over types" 254 / 251; "prefer interface over type" 107 / 14; "prefer types over interfaces" 28 / 32; "prefer type over interface" 8 / 18.
  - Files naming `consistent-type-definitions`: AGENTS.md 81 (type 44, interface 25, other 12); CLAUDE.md 71 (type 39, interface 25, other 7). "Other" is a rule turned off or overridden with no stated direction, a rule list, a data file or an exception note.
  - `method-signature-style` appears in 10 AGENTS.md and 8 CLAUDE.md files.
- **Caveat:** Code search indexes default branches and its counts are approximate; phrase hits include copies (8.2, 8.3) and can't detect negation; projects that name the rule are self-selected, and several repositories appear in both lists.
- **For the post:** Copied prose leans to interfaces, but projects that configure the rule tend to pick `type`, the opposite of the linters' default. A hypothesis only: people who name the rule are often overriding the default.
- **Text:** `scratchpad/tvi-lit/B/check/gh-search/code-search-counts.tsv`, `scratchpad/tvi-lit/B/check/gh-search/ctd-tally.txt`, `scratchpad/tvi-lit/B/check/gh-search/ctd-AGENTS.json`, `scratchpad/tvi-lit/B/check/gh-search/ctd-CLAUDE.json`, `scratchpad/tvi-lit/B/check/gh-search/run-date.txt`

### 8.5 Project instruction files record what the conversion breaks: one autofix that broke the build through the implicit index signature, and one augmentation the reverse fix would break. ANECDOTAL (three repository files at pinned commits)

- **Citation:** Manuel-Antunes/axon-graphql-posts, `CLAUDE.md` at `46fab943` (repository created 6 Sep 2026, 0 stars), https://github.com/Manuel-Antunes/axon-graphql-posts/blob/46fab9438691cd835857727494edda9531c1198e/CLAUDE.md ; k35o/k8ordo, `packages/i18n/CLAUDE.md` at `2a0c15ec`, https://github.com/k35o/k8ordo/blob/2a0c15ecd36adf85f585339a4d5f9da698e0f32f/packages/i18n/CLAUDE.md ; kyh/vibedgames, `AGENTS.md` at `b627c6b9`, https://github.com/kyh/vibedgames/blob/b627c6b91bd0c900451ded2626614e8381afc168/AGENTS.md
- **What it says:**
  - axon-graphql-posts (ESLint, rule at `interface`): the rule "is AUTO-FIXABLE and the auto-fix BROKE the build". `--fix` converted 11 declarations; one failed with `TS2352: Conversion of type 'Representation[]' to type 'Record<string, unknown>[]' may be a mistake`. The file explains: "An object type alias gets an IMPLICIT INDEX SIGNATURE; an interface does not." The declaration went back to `type` with a disable comment and the reason. The lesson it draws: running the typecheck after an automatic fix is "not diligence, it is part of the fix". "Here the lint went green and the build broke."
  - k8ordo (Vite+, rule at `type`): a test's module augmentation needs a disable comment, or `vp check --fix` "turns the interface into a type and breaks the merge".
  - vibedgames: the rule is off for JSON payload modules, because "a type alias gets an implicit index signature and an interface never does".
- **Caveat:** Three small projects; whether a person or an agent wrote each passage isn't recorded.
- **For the post:** Real reports of both failure modes other sections reproduce on scratch files (index signatures, declaration merging), written down for agents after a fix went wrong.
- **Text:** `scratchpad/tvi-lit/B/src/agent-files/axon-graphql-posts-CLAUDE@46fab943.md`, `scratchpad/tvi-lit/B/src/agent-files/k8ordo-i18n-CLAUDE@2a0c15ec.md`, `scratchpad/tvi-lit/B/src/agent-files/vibedgames-AGENTS@b627c6b9.md`

### 8.6 A project's AGENTS.md repeats the performance claim for TypeScript 7: intersections "recompute structurally, which is slower under tsgo". ANECDOTAL (espetro/dits `packages/shared/AGENTS.md` at `a5e92520`)

- **Citation:** espetro/dits, `packages/shared/AGENTS.md` at `a5e92520` (repository created 3 Sep 2026), https://github.com/espetro/dits/blob/a5e92520c37d611a5dd038220e6c06a26d4ec135/packages/shared/AGENTS.md
- **What it says:** "`extends` over `&` for composition": "interface members resolve lazily and are cached"; "intersections recompute structurally, which is slower under tsgo".
- **Caveat:** No source is given; no TypeScript team source says this about tsgo (3.8), and intersection relations are cached (3.3).
- **For the post:** An example of the 2020 claim carried into agent instructions for the Go compiler, with nothing behind it.
- **Text:** `scratchpad/tvi-lit/B/src/agent-files/dits-shared-AGENTS@a5e92520.md`

### 8.7 Lee, Ul Hassan and Hindle count intersection types in agent PRs (about 7x the human rate per PR) but not interfaces or type aliases. VERIFIED (arXiv v2 full text; figure image; replication package on Zenodo)

- **Citation:** Imgyeong Lee, Tayyib Ul Hassan and Abram Hindle, _Mining Type Constructs Using Patterns in AI-Generated Code_ (MSR '26 Mining Challenge; arXiv 2602.17955v2, updated 22 Apr 2026), https://arxiv.org/abs/2602.17955 ; replication package, doi:10.5281/zenodo.19685727 (published 19 Jan 2026), https://zenodo.org/records/19685727
- **What it says:**
  - Table 1 starts from 33,596 agent PRs and 5,080 human PRs (rows labelled TS–AI Agent and TS–Human) and keeps 545 and 269 type-related TypeScript PRs after a regex parser and an LLM classifier. The abstract: "AI agents are 9x more prone to use the 'any' keyword".
  - Figure 2 (read from the image): mean uses per PR, agents against humans: intersection types 11.7 against 1.7; union types 27.8 against 2.9; type assertions 27.2 against 1.9; generics 31.7 against 3.6.
  - The package's `extract_typescript_type_prs.py` uses the patterns `\btype\s+\w+\s*=` and `\binterface\s+\w+` only under the comment `Type-related patterns (for filtering only, no scoring)`; intersections are counted with the regex `[A-Za-z0-9)\]]\s*&\s*[A-Za-z0-9(\[]`, which also matches a bitwise `&`.
- **Caveat:** Regex counts per PR, not per declaration; agent PRs differ in size and task; humans' type-related PRs are a small filtered set. The 33,596 equals the whole curated AIDev subset in `filenames.md` 9.8, so the starting row may cover every language. Already in `type-escape-hatches.md` 6.4 for `any`.
- **For the post:** The one study of agent-written type constructs shows agents write `&` far more often per PR, the construct the wiki's advice is about, and counted nothing the rule converts.
- **Text:** `scratchpad/tvi-lit/B/text/papers/arxiv-2602.17955.txt`, `scratchpad/tvi-lit/B/src/arxiv-batch.xml`, `scratchpad/tvi-lit/B/src/zenodo-19685727.json`, `scratchpad/tvi-lit/B/check/lee-figures/fig-002.png`

### 8.8 Type-prediction research treats an interface and an object alias as interchangeable outputs and doesn't count which a model writes. VERIFIED (Yee and Guha arXiv v2; Cassano et al. arXiv v1; Yee's thesis via the Wayback Machine; AgenticTyper arXiv)

- **Citation:** Ming-Ho Yee and Arjun Guha, _Do Machine Learning Models Produce TypeScript Types That Type Check?_ (ECOOP 2023; arXiv 2302.12163v2), https://arxiv.org/abs/2302.12163 ; Federico Cassano, Ming-Ho Yee, Noah Shinn, Arjun Guha and Steven Holtzen, _Type Prediction With Program Decomposition and Fill-in-the-Type Training_ (arXiv 2305.17145v1, 25 May 2023), https://arxiv.org/abs/2305.17145 ; Ming-Ho Yee, _Predicting TypeScript Type Annotations and Definitions with Machine Learning_ (PhD dissertation, Northeastern University, April 2024), doi:10.17760/d20653005, read at https://web.archive.org/web/20261203225839id_/https://repository.library.northeastern.edu/files/neu:4f241c784/fulltext.pdf ; Pohle, _AgenticTyper_ (arXiv 2602.21251), https://arxiv.org/abs/2602.21251
- **What it says:**
  - Yee and Guha: TypeWeaver on 513 packages; packages that type check: DeepTyper 95 of 460 (20.7%), LambdaNet 39 of 439 (8.9%), InCoder 94 of 493 (19.1%). Interfaces come up only as predictable user-defined types, "all the classes and interfaces defined in source projects", and as `.d.ts` declarations.
  - OpenTau predicts annotations including "class and interface fields"; its dataset scoring prefers "Type definition density" and dropped a file whose type definition had an index signature.
  - Yee's thesis (StenoType, chapter 5) generates missing definitions. A definition "could be a class definition", "an interface definition, or a type alias for an object type". The training instruction is "Add type annotations and interfaces", chosen after informal testing; the multi-step instruction is "Add a type alias or interface for Circle". The examples shown generate interfaces. No count of which form the model wrote.
  - AgenticTyper's text mentions only that agents "design reusable type definitions"; nothing on declaration form.
- **Caveat:** These are migration and prediction studies; declaration style was never a variable. Already in `type-escape-hatches.md` 6.2, 6.3 and 6.5 for other purposes.
- **For the post:** Researchers prompting models for types phrase the request as "interfaces" and accept either form, which says nothing about what agents choose unprompted.
- **Text:** `scratchpad/tvi-lit/B/text/papers/arxiv-2302.12163.txt`, `scratchpad/tvi-lit/B/text/papers/arxiv-2305.17145.txt`, `scratchpad/tvi-lit/B/text/papers/yee-thesis.txt`, `scratchpad/tvi-lit/B/src/search/openalex-yee-thesis.json`, `scratchpad/tvi-lit/B/text/papers/arxiv-2602.21251.txt`, `scratchpad/tvi-lit/B/src/arxiv-batch.xml`

### 8.9 No study counts interfaces against type aliases in human or model-written TypeScript. Negative finding

- **Searched (13 Dec 2026):** arXiv API: abstracts with TypeScript, interface and alias (0 results); TypeScript and "type aliases" (0); TypeScript with agent, agentic or LLM and types (16 results, titles read; Lee et al. and AgenticTyper opened). OpenAlex: "TypeScript type alias interface" (842 results, first 25 titles read; none counts declarations). Semantic Scholar and a first OpenAlex query were rate-limited (saved). Also the studies in 8.7–8.8 and the earlier searches in `type-escape-hatches.md` section 6 and `type-imports.md` 8.20.
- **For the post:** What agents write, interface or alias, needs the post's own corpus or agent experiment.
- **Text:** `scratchpad/tvi-lit/B/src/search/arxiv-ts-interface-alias.xml`, `scratchpad/tvi-lit/B/src/search/arxiv-ts-type-aliases.xml`, `scratchpad/tvi-lit/B/src/search/arxiv-ts-agents-types.xml`, `scratchpad/tvi-lit/B/src/search/openalex2.json`, `scratchpad/tvi-lit/B/src/search/openalex-ts-alias-interface.json`, `scratchpad/tvi-lit/B/src/search/s2-ts-interfaces-aliases.json`

### 8.10 AIDev, the dataset behind Lee et al.: arXiv v1 is still the current version; its growth is in `filenames.md` 9.8. VERIFIED (metadata + abstract, arXiv 2507.15003v1, 20 Jul 2025)

- **Citation:** Hao Li, Haoxiang Zhang and Ahmed E. Hassan, _The Rise of AI Teammates in Software Engineering (SE) 3.0_ (arXiv 2507.15003v1, 20 Jul 2025), https://arxiv.org/abs/2507.15003
- **What it says:** "Spanning over 456,000 pull requests by five leading agents" across 61,000 repositories; the full text reports "TypeScript is the most common language across all agents".
- **Caveat:** I didn't pull the dataset. `filenames.md` 9.8 records the v5 release (7,685,281 PRs) and its `pr_commit_details` patches; not re-verified here.
- **For the post:** Patches in AIDev could show which declaration form agent PRs add, which no published study has counted (8.9).
- **Text:** `scratchpad/tvi-lit/B/src/arxiv-batch.xml`, `scratchpad/tvi-lit/B/text/papers/arxiv-2507.15003.txt`

### 8.11 Under `ultracite fix --claude` or `--codex` the linter's own fixes run first: on Oxlint only `method-signature-style` reaches the agent, on ESLint neither rule does except where the method fix skips (5.8), on Biome both do unless `--unsafe` is passed; by default nothing in the loop runs the type checker (9.9), and other files' results are dropped. VERIFIED (source at `8507103e`); My check (Oxlint 1.96.0)

- **Citation:** `packages/cli/src/agent-fix/prompt.ts` (last changed `6a8d57fa`, 18 Nov 2026), `agent-fix/index.ts` and `agent-fix/linters.ts` (last changed `eaaacd31`, 5 Dec 2026) in haydenbleasel/ultracite, worktree at `8507103e`; Oxlint 1.96.0 run in `scratchpad/tvi-lit/B/check/cases/agent-view/`, 13 Dec 2026
- **What it says:**
  - The fix pass runs before the agent: Oxlint with `--fix` (or `--fix-dangerously` when the user passes `--unsafe`), ESLint with `eslint --fix`, Biome with `biome check --write`. Oxlint's and ESLint's `consistent-type-definitions` fixes are plain fixes, so aliases are converted before the agent sees a report. ESLint also fixes `method-signature-style`; Oxlint has no fix for it, so on Oxlint those reports reach the agent. Biome's fixes for both rules are unsafe-only, so Biome users' agents get both unless `--unsafe` is passed (the fix behaviour per linter is checked in 9.7 and 5.19).
  - The prompt: "Edit only the file above." "For a style rule, keep runtime behavior the same." "Writing the code in the form the rule asks for is the fix". "Do not add suppression comments". "Don't run the linter or other commands to check your edit."
  - Verification re-lints the one file and keeps only its diagnostics; the comment says "only this file's results matter here".
  - My check: Oxlint's JSON for `type User = { id: string; name: string }` gives the message to use `interface` instead of `type` and the help "Convert this type alias to an interface."; for `handle(event: Event): void` in an interface, "Use a property signature instead of a method signature." with help "Replace the method signature with a property whose type is a function type." `--fix` converted the alias; `--fix --fix-suggestions --fix-dangerously` left the method signature as it was.
- **What follows:** Neither message mentions index signatures, declaration merging or parameter checking. A conversion that breaks a `Record<string, unknown>` use elsewhere (8.5) would surface only in another file, which the loop doesn't check, and the agent is told not to run commands. The prompt's style rule speaks of runtime behaviour; both conversions are erased at runtime but can change type checking.
- **Caveat:** Read from source; I didn't run an agent. With Vite+, the lint step can include a type-check (`vitePlusTypeCheckFlags`); I didn't trace whether that reports other files, but the per-file filter applies either way.
- **For the post:** For Oxlint users (Ultracite's recommended linter), the agent's part is the method-signature rewrite, where changing `handle(e: Event)` to `handle: (e: Event) => void` can reject handlers that were accepted before; the fix loop wouldn't notice in another file.
- **Text:** `scratchpad/tvi-lit/B/src/ultracite/prompt.ts`, `scratchpad/tvi-lit/B/src/ultracite/agent-fix-index.ts`, `scratchpad/tvi-lit/B/src/ultracite/agent-fix-linters.ts`, `scratchpad/tvi-lit/B/src/ultracite/HEAD.txt`, `scratchpad/tvi-lit/B/check/oxlint-agent-view.txt`

### 8.12 Ultracite's agent rules say nothing about interfaces, type aliases or method signatures; until November 2025 the template told agents to use either form consistently. VERIFIED (sources at `8507103e`; git history)

- **Citation:** `packages/cli/src/data/rules.ts` (last changed `8507103e`, 11 Dec 2026), `skills/ultracite/references/code-standards.md` (`972f6c9a`, 29 Nov 2026), `skills/ultracite/SKILL.md` (`e5bff751`, 5 Dec 2026); `git log -S` over the repository; issue #343, https://github.com/haydenbleasel/ultracite/issues/343
- **What it says:**
  - grep of the three files for interface, type alias and method signature finds nothing; the nearest line is about explicit parameter and return types.
  - History: `d0ba90bc` (Composable rules, #322, 20 Oct 2025) had a line telling agents to use either `interface` or `type` consistently, in `packages/cli/src/agents/rules.ts` and `.cursor/rules/ultracite.mdc`. By 2 Nov 2025 it read "Use consistent arrow fn bodies and either" `interface` or `type` consistently, and `18ed1f31` ("Resolves #343", 2 Nov 2025; issue _Rules improvements_) removed it; `2df05bc8` (the Bun migration, the same day) removed the Cursor copy.
- **Caveat:** Neither commit message gives a reason beyond the issue's title. The current template deliberately doesn't restate rules (AGENTS.md, under `data/rules.ts`).
- **For the post:** An agent in an Ultracite project learns the declaration style only from the diagnostic (8.11), whose wording gives no reason.
- **Text:** `scratchpad/tvi-lit/B/src/ultracite/rules.ts`, `scratchpad/tvi-lit/B/src/ultracite/code-standards.md`, `scratchpad/tvi-lit/B/src/ultracite/SKILL.md`, `scratchpad/tvi-lit/B/src/ultracite/rules-history-interface-or-type.txt`, `scratchpad/tvi-lit/B/src/ultracite/rules-history-interface-or-type-log.txt`, `scratchpad/tvi-lit/B/src/gh/ultracite-issue-343.json`

### 8.13 Cross-references to earlier bibliographies. Not re-verified

- **Studies of model-written types:** `type-escape-hatches.md` 6.1 (type-constrained decoding), 6.2 (Yee and Guha), 6.3 (OpenTau), 6.4 (Lee et al. on `any`), 6.5 (AgenticTyper), 6.6 (AIDev), 6.8 (agents and type errors). 8.7–8.8 re-opened the three that bear on declarations.
- **Vendor docs and collections:** `type-imports.md` 8.21–8.22, `filenames.md` 9.1–9.5, `func-style.md` 8.4–8.9 found the vendors silent on their topics, except GitHub's examples; 8.1–8.2 find the same, with GitHub's example again the exception.
- **Agent fix limits:** `filenames.md` 9.12–9.14 (edit only the reported file; the diagnostic is the agent's only channel), which 8.11–8.12 repeat for this rule pair.
- **No study of the specific behaviour:** `type-imports.md` 8.20, `func-style.md` 8.3 and 8.14, `filenames.md` 9.11; 8.9 here is the same kind of negative finding.
- **Text:** none; these are pointers to other files in `research/bibliography/`, not re-read for this file.

---

## 9. Ultracite's own history

Everything in this section was read from the repository at `8507103e` (`8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87`, the worktree's HEAD, 13 Dec 2026), from `git log -S` over the rule and option names, from `packages/cli/CHANGELOG.md`, and from the issues and pull requests on haydenbleasel/ultracite, read with `gh` (read-only). Email addresses are redacted in every saved commit. Hayden's own account of the two settings arrived through the brief and is in 9.8.

### 9.1 `type` was the house style from the first config in 2022 until December 2025, and `method-signature-style` has been on in every ESLint config Ultracite shipped; neither choice has a recorded reason before #458. VERIFIED (git history, CHANGELOG, issues and PRs)

- **Citation:** haydenbleasel/ultracite git history, `git log -S` for `consistent-type-definitions`, `method-signature-style`, `useConsistentTypeDefinitions`, `useConsistentMethodSignatures`, `"style": "interface"`, `"style": "type"`, `interface-over-type-literal` and `prefer-method-signature` (excluding `apps/`, `research/` and the CHANGELOG), https://github.com/haydenbleasel/ultracite/commits/main
- **What it says:** the timeline, with the commit that made each change:

| Date | Commit | Change |
| --- | --- | --- |
| 18 Mar 2022 | `e403fb15` | First ESLint config (package `harmony` 1.0.0, typescript-eslint ^5.15.0): `consistent-type-definitions` `["error", "type"]`, `method-signature-style` `"error"` (default `property`), `prefer-function-type` and `no-empty-interface` on. Commit message: "Create ESLint configuration". |
| 8 Jun 2023 | `c52fef07` (#115) | "Migrate to opt-in config": every non-deprecated typescript-eslint rule on by a loop, with `consistent-type-definitions` kept at `type` as an override. `method-signature-style` now comes from the loop. |
| 18 Jul 2024 | `c92a9d2e` (#140) | Switch to Biome 1.8.3; ESLint removed. Neither rule exists in the Biome config. |
| 14 Aug 2025 | `1c34286e` (#245) | Biome 2.2.0: `useConsistentTypeDefinitions` added in the `nursery` group with `"style": "type"`. |
| Oct 2025 | (Biome 2.3.0, #334) | Biome moves the rule from `nursery` to `style`; users' own overrides break (9.5). |
| 21 Dec 2025 | `a9423928` ("Resolves #458") | Biome: `"style": "type"` becomes `"style": "interface"`. Released in 6.5.0 the same day. |
| 28 Dec 2025 | `c4a205f8` (#466, V7) | Oxlint core arrives with the whole `style` category on, which includes `typescript/consistent-type-definitions` at its default, `interface`. ESLint returns with every typescript-eslint rule on, `method-signature-style` included, and `consistent-type-definitions` overridden to `type`. |
| 13 Apr 2026 | `a63d9c57` | Oxlint core lists `"typescript/consistent-type-definitions": "error"` by name. |
| 7 Jun 2026 | `30971a87` | Oxlint 1.66.0 to 1.68.0; `"typescript/method-signature-style": "error"` added to Oxlint core (released in 7.8.2). |
| 4 Jul 2026 | `aea7fc06` | Biome 2.4.16 to 2.5.2; `useConsistentMethodSignatures` `"error"` added (released in 7.9.0). |
| 4 Jul 2026 | `2687cf9f` | ESLint's `type` override removed, so ESLint enforces `interface` too (released in 7.9.0). |

- The 2022 commit message, the 2023 PR and the 2024 Biome switch say nothing about either choice. `git log -S` for the TSLint names finds nothing.
- So from 28 Dec 2025 to 4 Jul 2026 (7.0.0 to 7.8.x), the three presets disagreed: Oxlint and Biome asked for `interface`, ESLint for `type`.
- **Caveat:** `git log -S` finds commits that add or remove a string; a rule turned on by a loop over a plugin's rules (typescript-eslint from June 2023, Oxlint's `style` category in V7) shows up through the loop, not the rule name. The V7 Oxlint config (`.oxlintrc.json`) turns categories on, and the Oxlint 1.35.0 source declares the rule in the `style` category (`consistent_type_definitions.rs` at `apps_v1.35.0`), which is how it was on before `a63d9c57` named it. The 2022 and 2023 packages were named `harmony` and `@beskar-labs/harmony`; the rename to `ultracite` was `1c1feda2` (27 May 2024).
- **For the post:** Ultracite enforced `type` for three and a half years and switched in a day; the post shouldn't present `interface` as a long-standing position. `method-signature-style` is the older of the two settings.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/git-log-S.txt`, `scratchpad/tvi-lit/main/src/ultracite/e403fb15-src-eslint.js`, `scratchpad/tvi-lit/main/src/ultracite/e403fb15-package.json`, `scratchpad/tvi-lit/main/src/ultracite/c52fef07-rules-typescript.mjs`, `scratchpad/tvi-lit/main/src/ultracite/c92a9d2e-parent-src-rules-typescript.mjs`, `scratchpad/tvi-lit/main/src/ultracite/c92a9d2e-biome.json`, `scratchpad/tvi-lit/main/src/ultracite/1c34286e.diff`, `scratchpad/tvi-lit/main/src/ultracite/1c34286e-biome.jsonc`, `scratchpad/tvi-lit/main/src/ultracite/a9423928.diff`, `scratchpad/tvi-lit/main/src/ultracite/c4a205f8-oxlint-core.oxlintrc.json`, `scratchpad/tvi-lit/main/src/ultracite/c4a205f8-eslint-typescript.mjs`, `scratchpad/tvi-lit/main/src/ultracite/c4a205f8-biome-core.jsonc`, `scratchpad/tvi-lit/main/src/oxc/consistent_type_definitions.rs@apps_v1.35.0`, `scratchpad/tvi-lit/main/src/ultracite/30971a87.diff`, `scratchpad/tvi-lit/main/src/ultracite/aea7fc06.diff`, `scratchpad/tvi-lit/main/src/ultracite/2687cf9f.diff`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_CHANGELOG.md-8507103e`

### 9.2 What each preset sets at `8507103e`: `interface` and `property` in all three linters, in core only. VERIFIED (preset source)

- **Citation:** haydenbleasel/ultracite `packages/cli/config` at `8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87`: https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/packages/cli/config/oxlint/core/index.mjs , https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/packages/cli/config/eslint/core/rules/typescript.mjs , https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/packages/cli/config/biome/core/biome.jsonc
- **What it says:**
  - **Oxlint core:** `"typescript/consistent-type-definitions": "error"` and `"typescript/method-signature-style": "error"`, both with default options (`interface`, `property`), and no comment beside either. `typescript/prefer-function-type` is on too.
  - **ESLint core:** every non-deprecated typescript-eslint rule at `"error"`, with no override for either rule. The file's comment: "consistent-type-definitions is left at its default ('interface')," "matching oxlint and Biome's useConsistentTypeDefinitions." Both rules are syntactic, so they run in core, not in the type-aware preset.
  - **Biome core:** `useConsistentTypeDefinitions` at `error` with `"style": "interface"`; `useConsistentMethodSignatures` at `"error"` with Biome's default options; `useShorthandFunctionType` on.
  - No framework preset (Oxlint, ESLint or Biome) overrides either rule.
  - The policy behind turning every rule on is in `AGENTS.md`: "Prefer maximum strictness over parity with a tool's defaults." and "Every non-nursery rule a plugin implements is listed explicitly in the oxlint presets".
- **Caveat:** Biome's default `style` for `useConsistentMethodSignatures` is taken from section 5, not restated in the preset.
- **For the post:** link to the configuration docs for current settings; the post can say only that all three linters ask for interfaces and property-style signatures.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/packages_cli_config_oxlint_core_index.mjs-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_config_eslint_core_rules_typescript.mjs-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_config_eslint_core_eslint.config.mjs-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_config_biome_core_biome.jsonc-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/AGENTS.md-8507103e`

### 9.3 Issue #458: the switch to `interface` linked Matt Pocock's article, which recommends the opposite, and Hayden's later comment gave performance as the reason. VERIFIED (issue, comments, timeline); ANECDOTAL as a maintainer's reasoning

- **Citation:** haydenbleasel/ultracite issue #458, _Switch to interface_, opened by Hayden Bleasel on 21 Dec 2025 18:45 UTC, closed as completed at 19:21 UTC by commit `a9423928`, labels `enhancement` and `biome`, https://github.com/haydenbleasel/ultracite/issues/458
- **What it says:**
  - The issue's whole body is a link to Matt Pocock's _Type vs Interface: Which Should You Use?_ (Total TypeScript). The fix landed 36 minutes after the issue was opened, with the changeset "Use `interface` as consistent type definition".
  - A week later two users asked why. stefanofa (28 Dec 2025): "Why switch from `type` to `interface` here?" and "Even Matt’s article you mentioned suggests defaulting to type". giacomoferretti linked the article's `#default-to-type-not-interface` section. faw01 (2 Jan 2026) posted a Biome override setting `"style": "type"`, noting "v7 defaults to interfaces now".
  - Hayden's reply (3 Jan 2026): "Primarily it's for performance benefits." "The TypeScript team's performance wiki explicitly recommends interfaces for object types." "When using extends, TypeScript caches interfaces by name in an internal registry," "enabling faster type-checking compared to intersection types (&)." "For a linting tool that gets run frequently, this optimization matters."
  - On the article: Hayden wrote that Matt Pocock had changed their mind several times and had settled on "doesn't matter lol", after a discussion between them on X. The reply ends: "I'm open to changing it again in the future, just need to be convinced!"
  - Nobody replied after that, and the issue stayed closed.
- **Caveat:** the comment came 13 days after the change; the issue's own body gives no reason. Its account of the mechanism ("caches interfaces by name in an internal registry") follows the wording of the article the issue linked (3.11) more closely than the wiki's, which says relationships between interfaces are cached (3.1). The X discussion it mentions wasn't found or read. Whether the wiki says what the comment attributes to it, and whether it applies to what the rule converts, is in section 3. Both rules are syntactic, so declaration style can only affect the runs that build a TypeScript program: the project's type check, and type-aware linting when it's on (Oxlint's `oxlint-tsgolint`, or typescript-eslint's type-checked rules).
- **For the post:** the one recorded reason. Quote it, then test it: the wiki's advice compares `extends` with `&`, while the rule rewrites `type X = { ... }`, which involves neither.
- **Text:** `scratchpad/tvi-lit/main/src/gh/ultracite-issue-458.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-458-comments.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-458-timeline.json`, `scratchpad/tvi-lit/main/src/ultracite/a9423928.diff`

### 9.4 The changelog's reason was rewritten four months later to "TypeScript's recommended declaration style". VERIFIED (CHANGELOG and commit `7748b21d`)

- **Citation:** haydenbleasel/ultracite `packages/cli/CHANGELOG.md` at `8507103e`, 6.5.0 entry a942392, https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/packages/cli/CHANGELOG.md ; commit `7748b21d`, _Improve changelog content_ (23 Apr 2026), https://github.com/haydenbleasel/ultracite/commit/7748b21df1e548898995a0f39753a54152c266ba
- **What it says:**
  - Released in 6.5.0 (tag dated 21 Dec 2025) as "Use `interface` as consistent type definition".
  - `7748b21d` replaced that line with "Switch `useConsistentTypeDefinitions` in the core preset from `type` to `interface`," "matching TypeScript's recommended declaration style for object shapes."
  - The ESLint alignment in 7.9.0 (`2687cf9f`) gives parity as its reason: "`consistent-type-definitions` now enforces `interface` instead of `type`, matching oxlint and Biome". The commit message says the same: "let consistent-type-definitions enforce interface (matching oxlint and" "Biome)".
- **Caveat:** the rewrite was part of a pass over the whole changelog, not a decision about this rule. Whether TypeScript recommends `interface`, and in what words, is section 2.
- **For the post:** three different reasons are on record for the same setting: performance (#458), TypeScript's own recommendation (the changelog) and cross-linter parity (ESLint). Hayden's account (9.8) names the first.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/7748b21d-changelog.diff`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_CHANGELOG.md-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/2687cf9f.diff`

### 9.5 While Biome enforced `type`, users turned the rule off or suppressed it, and Biome's nursery-to-style move broke their overrides. ANECDOTAL (three user reports)

- **Citation:** haydenbleasel/ultracite issues #274 (_Failed to run Ultracite: …_, 1 Sep 2025), #335 (_Biome 2.3.0_, 25 Oct 2025) and #383 (_Found an unknown key `useConsistentTypeDefinitions`_, 5 Nov 2025), https://github.com/haydenbleasel/ultracite/issues/274 , https://github.com/haydenbleasel/ultracite/issues/335 , https://github.com/haydenbleasel/ultracite/issues/383 ; PR #334 (_Biome 2.3.0_, 24 Oct 2025)
- **What it says:**
  - #274 (Ultracite 5.2.5, Biome 2.2.0): the reporter's config sets `"useConsistentTypeDefinitions": "off"` under `nursery`.
  - #335 (a comment by jsa4000, 25 Oct 2025): a `biome-ignore` comment in their code had to change from `lint/nursery/useConsistentTypeDefinitions` to `lint/style/useConsistentTypeDefinitions`; the comment's reason was "Default type definition".
  - #383: the reporter's override `"useConsistentTypeDefinitions": "off"` failed with "Found an unknown key"; Hayden: "Biome moved the `useConsistentTypeDefinitions` rule from nursery to style."
- **Caveat:** none of the three says why they turned it off; they are configs that happen to be visible in bug reports. All three are from the period when the preset asked for `type`, so they say nothing about `interface`.
- **For the post:** a small sign that a type-declaration style rule is one users switch off; not a rate.
- **Text:** `scratchpad/tvi-lit/main/src/gh/ultracite-issue-274.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-335.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-335-comments.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-383.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-383-comments.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-334.json`

### 9.6 `method-signature-style` arrived in each linter as one of a batch of newly available rules, never on its own. VERIFIED (changesets and CHANGELOG)

- **Citation:** commits `30971a87` (7 Jun 2026, changeset `new-oxlint-style-rules.md`, released in 7.8.2) and `aea7fc06` (4 Jul 2026, changeset `biome-2-5-2.md`, released in 7.9.0), https://github.com/haydenbleasel/ultracite/commit/30971a8716901d75f50ffca3b78020df15078a8e , https://github.com/haydenbleasel/ultracite/commit/aea7fc062cae318f7564abb132b35a074067719f ; Oxc `crates/oxc_linter/src/rules/typescript/method_signature_style.rs` at `apps_v1.68.0`
- **What it says:**
  - Oxlint: "Enable newly available Oxlint and Stylelint rules in the shared configs." The Oxlint core list names `typescript/method-signature-style` with four other rules. The rule's source at Oxlint 1.68.0 declares `version = "1.68.0"`, the release Ultracite upgraded to in this commit.
  - Biome: "Update Biome to 2.5.2 and enable the newly-stabilized rules." `useConsistentMethodSignatures` isn't named in the changeset; it is one of the lines the diff adds.
  - ESLint: on since 2022 by name, and from June 2023 through a loop over every rule (9.1).
- **Caveat:** the record shows how the rule arrived, not why it is wanted; the reason is Hayden's account (9.8).
- **For the post:** the rule is on because Ultracite turns on every rule a plugin ships unless there's a reason not to; the variance argument for it (section 4) is the reason it earns its place, not the reason it arrived.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/30971a87.diff`, `scratchpad/tvi-lit/main/src/ultracite/aea7fc06.diff`, `scratchpad/tvi-lit/main/src/oxc/method_signature_style.rs@apps_v1.68.0`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_CHANGELOG.md-8507103e`

### 9.7 With Ultracite's presets, `ultracite fix` converts aliases on Oxlint and ESLint without checking types, and what reaches an agent depends on the linter. My check (local run, 13 Dec 2026)

- **Citation:** my run of Oxlint 1.96.0, ESLint 10.16.0 with @typescript-eslint/eslint-plugin 8.74.0, and Biome 2.6.10, each with Ultracite's core preset at `8507103e`, then TypeScript 6.0.3 (`tsc -p .`, `strict`), on one file in `scratchpad/tvi-lit/main/check/presets/proj` (an exported object alias, an interface with a method and an overloaded method, an alias passed to a `Record<string, unknown>` parameter, and a handler whose method takes `MouseEvent`); the fix flags are those `packages/cli/src/commands/fix.ts` passes (`oxlint --fix`, `eslint --fix`, `biome check --write`; `--unsafe` maps to `--fix-dangerously` and Biome's `--unsafe`)
- **What it says:**
  - The original passes `tsc` under `strict`.
  - **Oxlint `--fix`:** both aliases become interfaces; the three method signatures are still reported ("Use a property signature instead of a method signature."), since Oxlint has no fix for that rule. `tsc` now fails: "Argument of type 'Point' is not assignable to parameter of type 'Record<string, unknown>'." with "Index signature for type 'string' is missing in type 'Point'." In `ultracite fix --claude`, the three method reports are what the agent receives; the new type error is not among them.
  - **ESLint `--fix`:** both rules fixed, nothing left for an agent. The overloads become `((name: "a", …) => void) & ((name: "b", …) => void)`. `tsc` fails twice: the same TS2345, and TS2322, "Type '(event: MouseEvent) => void' is not assignable to type '(event: Event) => void'." The handler that reads `event.clientX` from any `Event` was accepted before.
  - **Biome `check --write`:** neither fix applies (both are unsafe), so all five reports reach an agent. With `--unsafe`, the two overload signatures are still reported, and `tsc` fails with the same two errors.
  - With `--type-aware --type-check` (Oxlint's flags, which `ultracite fix` passes through), the first `--fix` pass already reports `typescript(TS2345)` on the converted alias. Without it, nothing reports the error until the project's own type check.
  - `type Callback = { (value: string): void }`: the first Oxlint pass makes it an interface, `prefer-function-type` then reports the interface, and the second pass makes it `type Callback = (value: string) => void;` (Ultracite's `fix` runs a second Oxlint pass when the first reports anything).
- **Caveat:** an illustration on one hand-written file, not a rate; the corpus work measures what the fixes do to real projects. `fix --claude` itself wasn't run; which reports reach the agent is read from the fix flags and the remaining diagnostics. The agent-fix loop re-lints after each attempt and doesn't type-check (9.9).
- **For the post:** the safe fix is safe for the linter, not for the type checker; and on Oxlint the agent sees only the method reports, after a conversion it was never told about.
- **Text:** `scratchpad/tvi-lit/main/check/presets/oxlint-preset.txt`, `scratchpad/tvi-lit/main/check/presets/eslint-preset.txt`, `scratchpad/tvi-lit/main/check/presets/biome-preset.txt`, `scratchpad/tvi-lit/main/check/presets/type-check-flag.txt`, `scratchpad/tvi-lit/main/check/presets/callsig-oxlint.txt`, `scratchpad/tvi-lit/main/check/presets/proj/src/types.ts`

### 9.8 Hayden's account of the two settings. ANECDOTAL (the maintainer's account, given on 13 Dec 2026 by picking options in two multiple-choice questions, relayed in the brief; not Hayden's own words and not in the record)

- **Text:** `scratchpad/tvi-lit/main/src/ultracite/hayden-account-2026-12-13.txt` (the brief's description of the two answers); `scratchpad/tvi-lit/C/src/typescript-eslint/method-signature-style.mdx@v8.74.0.mdx` (the one quote).
- **`interface`:** Hayden picked the option saying the #458 comment is the whole reason: performance, as the TypeScript wiki describes it (9.3).
- **`method-signature-style`:** Hayden picked the option combining two reasons: the strictness policy of turning every rule on, and the stricter parameter checking that property signatures get under `strictFunctionTypes`.
- **What bears on each part:**
  - _Performance._ The wiki section Hayden cites compares `interface ... extends` with `&` intersections, and of a plain object alias, the only thing these rules convert, it says it acts very similarly to an interface (3.1). Its caching sentence dates from July 2020 and went out of date with TypeScript 4.5, which caches relations involving intersections too (3.2, 3.3). No TypeScript team source claims a speed difference between `type X = { ... }` and the same interface, and both take the same cached path in the checker (3.5); the one team-reported comparison found an alias faster, in a corner case (3.4). Nobody on the team has said whether any of it applies to TypeScript 7 (3.8), and typescript-eslint's own FAQ says the difference matters almost never (3.10). The mechanism in the #458 comment, a cache keyed by the interface's name in an internal registry, is the wording of Matt Pocock's article (3.11), not the wiki's; the compiler keys its relation cache by type ids (3.5). The corpus work measures the conversion directly.
  - _The strictness policy._ AGENTS.md states it (9.2), and the record agrees: the rule arrived in each linter in a batch of newly available rules (9.6), and in ESLint through a loop over every rule (9.1).
  - _Stricter parameter checking._ This half is well supported: `strictFunctionTypes` exempts method and constructor declarations on purpose, so only the property form gets contravariant parameter checks (4.6–4.8), and under `strict` a handler typed for `MouseEvent` passes a method signature `handle(e: Event): void` and fails the property form, while the passing version crashes on a plain `Event` (4.10, 9.7). typescript-eslint gives variance as the rule's reason, and the rule's author made `property` the default for "maximum correctness" (4.16, 5.7). The costs are on record too: the conversion surfaces errors in code that relied on bivariance, some of it deliberate (React's `bivarianceHack`, Radix's patch, WooCommerce's revert), and the TypeScript team kept methods bivariant because strict methods break `Array<T>`, the DOM and the standard library (4.9, 4.11, 4.12, 7.11, 7.13, 7.22).

### 9.9 What Ultracite tells agents: nothing about interfaces, aliases or method signatures; the fix prompt confines the agent to the reported file and doesn't ask for a type check. VERIFIED (source at `8507103e`)

- **Citation:** haydenbleasel/ultracite `packages/cli/src/agent-fix/prompt.ts`, `packages/cli/src/data/rules.ts`, `skills/ultracite/references/code-standards.md`, `packages/cli/src/commands/fix.ts` and `apps/docs/docs/(get-started)/usage.mdx` at https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/packages/cli/src/agent-fix/prompt.ts
- **What it says:**
  - `rules.ts` (the AGENTS.md block) and `code-standards.md` (the skill) never mention interfaces, type aliases, method signatures or variance. The one line about types in the block: "Don't add a disable comment, change the lint config, or use `any`" "or a type assertion to get past a rule, unless you're asked to."
  - The `fix --claude` / `--codex` prompt: "Edit only the file above." "Do not create, delete, or modify any other file." If the proper fix needs other files, "leave the issue for review and say what the fix is." "For a style rule, keep runtime behavior the same." "Writing the code in the form the rule asks for is the fix". And: "Don't run the linter or other commands to check your edit."
  - The loop re-lints the file after each attempt; it doesn't run a type check unless the project is on Vite+ with type checking, or the user passes Oxlint's `--type-check`, which the docs call experimental ("You can also enable TypeScript compiler diagnostics (experimental) at runtime").
- **Caveat:** whether an agent converting a method signature notices that an implementation in another file no longer type-checks, and what it does then, is for the agent experiment; the prompt allows it to leave the report for review.
- **For the post:** a method-to-property conversion can fail the type check in a file the agent may not edit; the prompt's way out is "left for review", and nothing in the loop shows the agent the type error.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/packages_cli_src_agent-fix_prompt.ts-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/packages_cli_src_data_rules.ts-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/skills_ultracite_references_code-standards.md-8507103e`, `scratchpad/tvi-lit/main/src/ultracite/apps_docs_usage.mdx-8507103e`

### 9.10 An automated "Ultracite Cloud" PR on Ultracite's own repo converted 21 type aliases to interfaces a week after the switch; it was closed without merging or comment. ANECDOTAL (one PR)

- **Citation:** haydenbleasel/ultracite PR #469, _AI-generated fix using Ultracite Cloud_, opened 28 Dec 2025 05:13 UTC, closed by Hayden Bleasel at 20:18 UTC the same day, not merged, https://github.com/haydenbleasel/ultracite/pull/469
- **What it says:** the body: "Convert 21 type aliases to interfaces for better type declaration consistency", among other formatting and style changes; footer: "This PR was automatically created by [Ultracite Cloud]". The only comments are from bots.
- **Caveat:** no reason is given for closing it, and it mixed the conversion with unrelated edits; it doesn't show the conversion was wrong.
- **For the post:** probably not for the post; it shows that an automated fixer will apply the conversion in bulk the moment the rule flips.
- **Text:** `scratchpad/tvi-lit/main/src/gh/ultracite-issue-469.json`, `scratchpad/tvi-lit/main/src/gh/ultracite-issue-469-comments.json`

### 9.11 In the corpus census of 7 Dec 2026, the two rules fired about 1,550 times each across 12 repositories, and never in Ultracite's own code. VERIFIED (repository file)

- **Citation:** haydenbleasel/ultracite `research/corpus/results/filenames/rule-census.md` (generated 7 Dec 2026 by `scripts/rule-census.cjs`, Oxlint 1.96.0, core + react + js-plugins), https://github.com/haydenbleasel/ultracite/blob/8507103e6ca9dbbb2d23d81aa8a6bea328eb8c87/research/corpus/results/filenames/rule-census.md
- **What it says:**
  - `typescript/method-signature-style`: 1,572 reports over 12 repositories (1,143,356 lines), 13.7 per 10k lines, in 10 of 12; VS Code 669 and Next.js 195.
  - `typescript/consistent-type-definitions`: 1,544 reports, 13.5 per 10k lines, in 11 of 12; Next.js 577 and Supabase 403.
  - Ultracite's own code: 0 for both.
- **Caveat:** the census counts reports, not declarations, so it doesn't say what share of declarations break the rule; the corpus work for this post measures that.
- **For the post:** cross-reference only; the corpus results for this post replace it.
- **Text:** `scratchpad/tvi-lit/main/src/ultracite/research-filenames-rule-census.md-8507103e`

---

## Notes on Ultracite's presets (for Hayden, not for the post)

Checked in the worktree (`research/type-vs-interface`, at `8507103e`) on 13 Dec 2026. Per AGENTS.md, these are for you to decide on, not to write around. Your account of both settings is in 9.8.

**What the record says about the two settings**

- **The performance reason for `interface` doesn't reach the conversion the rule makes.** The wiki section your #458 comment cites compares `extends` with `&`, and says a plain object alias acts very similarly to an interface; its caching sentence went out of date with TypeScript 4.5; no team source claims a plain alias is slower, the checker takes the same cached path for both, and the one team-reported comparison found an alias faster (3.1–3.5, 9.8). The registry-by-name mechanism in the comment is Matt Pocock's wording, and that article recommends `type` by default (3.11, 9.3). The corpus work measures it directly, so the post can say what the numbers show. If the setting stays, the reasons the sources do support are consistency and prevalence, typescript-eslint's own (5.5, 3.10), and the handbook's heuristic for when you have no preference (2.4).
- **Three reasons are on record for the same setting.** Performance (#458 comment, 3 Jan 2026), "TypeScript's recommended declaration style" (the changelog line as rewritten on 23 Apr 2026) and parity with Oxlint and Biome (`2687cf9f`). Worth settling on one before the post quotes any of them (9.3, 9.4).
- **The strictness half of `method-signature-style` is well supported, and the rule is stricter than upstream.** `strictFunctionTypes` exempts methods on purpose and the property form gets the contravariant check (4.6–4.10). Upstream the rule is in no typescript-eslint config but `all`, and `consistent-type-definitions` only in `stylistic` (5.3, 6.1); Ultracite has both at error in all three providers.
- **Ultracite was on `type` for three and a half years, and the presets disagreed for six months.** From 28 Dec 2025 to 4 Jul 2026 (7.0.0 to 7.8.x), Oxlint and Biome asked for `interface` and ESLint for `type` (9.1). Users had been turning the Biome rule off or suppressing it while it was `type` (9.5).

**What the fixes do with these presets**

- **`ultracite fix` converts aliases on Oxlint and ESLint with no type check, and the conversion can break the build.** An alias passed to a `Record<string, unknown>` parameter stops compiling (TS2345) after Oxlint's safe fix or ESLint's `--fix` (9.7, 7.17). Real APIs that reject interfaces this way include Next.js `useParams`, Hono's JSON helpers, type-fest's JSON types, Inngest's triggers and Vue's `EmitsOptions` (7.3–7.7); Orval's users hit it through exactly this autofix (7.1). Passing Oxlint's `--type-aware --type-check` reports the TS2345 in the first pass (9.7), which may be worth a line in the docs.
- **On Oxlint the agent gets only the method reports, after an alias conversion it isn't told about.** `fix --claude` re-lints the one file, drops other files' results and doesn't type-check by default, and the prompt tells the agent not to run commands, so a break in another file isn't seen (8.11, 9.7, 9.9). The prompt's style-rule line is about runtime behaviour; both conversions are erased at runtime but change type checking. A case for the agent experiment rather than a preset change.
- **The method fixes break some patterns people copy.** ESLint's `--fix` (and Biome's `--unsafe`) turns React's `bivarianceHack` pattern into a type error (4.9), turns overloads into an intersection that isn't equivalent for implementers (9.7, 7.19), and breaks a script-file or `.d.ts` `Object.keys` augmentation of `ObjectConstructor` with TS2717 (7.21). On Oxlint, which has no fix, each of these reaches the agent as a report whose obvious edit causes the break.
- **An empty alias bounces between rules that are all on in Oxlint core.** `type X = {}` becomes `interface X {}` under the safe fix, which `no-empty-interface` and `no-empty-object-type` then report; only with suggestions, which `ultracite fix` doesn't pass, does it end as `type X = object`, a narrower type (7.27).
- **typescript-eslint's fix writes `() => any` for a method with no return type**, hiding strict mode's implicit-`any` error and then tripping `no-explicit-any`, which is on (7.23).
- **A converted alias is open to merging later.** A second declaration of the same name, an error while both are aliases, merges silently once both are interfaces (1.11). Small, but it is the one way the conversion can loosen checking.

**Upstream (your call)**

- Two fixer bugs reproduced here have no tracker issue that the searches found: the line comment before `=` that typescript-eslint 8.74.0 and Biome 2.6.10 turn into broken output (Oxlint fixed it in November 2026), and typescript-eslint's `() => any` fallback (7.23, 7.25). Add rows to `upstream.md` if either is filed.
- An open draft typescript-eslint PR would stop the `type` direction fixing interfaces that merge; it doesn't touch the `interface` direction or the method rule (5.9).

## Things that turned out wrong or different

Leads in the brief that didn't hold, and earlier claims (in this repo, in the helpers' drafts or upstream) that the sources contradict. Each points at the entry with the evidence.

**History and the team's advice (sections 1, 2)**

- **Type aliases didn't arrive without debate.** The team first banned aliases of object type literals outright (a compile error telling users to write an interface, 28 Oct 2014) and dropped the ban on 1 Nov 2014, before 1.4 shipped. (1.2, 1.3)
- **Classes implementing and interfaces extending object type aliases came in 2.2**, as the lead guessed, but the 2.2 release notes don't mention it; the evidence is PR #13604 and the compiler's test baseline. (1.8)
- **The old handbook's claim that aliases could be extended as of version 2.7** has no source: intersections date from 1.6, `interface extends Alias` from 2.2, and the 2.7 release notes say nothing about aliases. (2.2, 1.5, 1.8)
- **The old handbook's claim that error messages don't use an alias's name** (added June 2016) was out of date for object aliases with 2.0 and stayed until 2020. (1.7, 2.2)
- **The current handbook dates the error-message difference to before 4.2** on a contributor's playground observation; 4.2's changes were about unions and re-aliased instantiations, and in 6.0.3 plain object aliases display like interfaces except on their own hover, for re-aliases and in intersections. (1.10, 1.14)
- **Ryan Cavanaugh's first new-handbook draft (Nov 2018)** said classes can implement interfaces but not aliases, and a bullet saying aliases can't be extended survived on the website until Oct 2020; both were false for object aliases since 2.2. The spec kept the same stale bullet until it was archived. (2.4, 2.1)
- **The index-signature split has more than one stated reason.** The lead expected augmentation; the 2016 design notes say interface types are explicit, Ryan Cavanaugh gave augmentation in 2017 and 2020, and in 2021 it was users wanting a way to require a declared index signature. (1.6, 1.12)
- **The wiki FAQ dates implicit index signatures to 1.8.** They shipped in 2.0. (2.8)
- **Orta Therox's commit message for the August 2020 rewrite cites #679**, an unrelated PR; the issue it closed is #697. (2.3)

**Performance (section 3)**

- **The wiki's caching sentence** (interfaces cached, intersections not; 2020, linked from the handbook in 2024, repeated by Matt Pocock's article and Cursor rule) has been out of date since TypeScript 4.5. (3.2, 3.3)
- **Interfaces being faster than type aliases**, as a general claim: no team source says it for plain object aliases, and the one team measurement found an alias about 3x faster in a corner case. (3.1, 3.4, 3.5)
- **The handbook's performance bullet is new**, added in June 2024 as a link to the wiki, after a maintainer recalled the team had kept performance advice out of that list. (3.7)
- **Matt Pocock's article recommends `type` by default**, not interfaces, and calls its performance point small; Total TypeScript's separate performance page lists intersections, not interfaces, as a fix, apparently a slip. (3.11)
- **A 2017 TSLint maintainer already said the gap was closing**: interfaces "used to be cached" and the gap would be almost gone in the next release. (5.11)

**Variance (section 4)**

- **The strict-method experiment wasn't a PR by Anders Hejlsberg or Jack Williams,** as a lead had it. It was a branch by Ryan Cavanaugh (`demoStrictMethodTypes`, 19 Mar 2024), shared in a comment on #57783. (4.12)
- **The FAQ entry _Why are function parameters bivariant?_ is out of date.** Written in January 2016, before `strictFunctionTypes`; under `strict` its own example is a compile error (#49803, open). _Why Method Bivariance?_ is a separate entry from April 2024. (4.2, 4.12)
- **The exemption boundary moved during review.** PR #18654 first exempted call signatures in braces too; after a contributor's objection only method and constructor declarations were exempted. (4.6)
- **Methods aren't simply bivariant.** Since 2.4, a callback parameter inside a method is checked strictly, with or without `strictFunctionTypes`; and it's the target's syntax that matters, not the implementation's. (4.5, 4.8, 4.10)
- **The tsconfig reference's wording is loose**: the strict check applies to everything except method and constructor declarations, not only to functions written in function syntax; and the handbook's pointer to `strictFunctionTypes` doesn't mention that methods are exempt. (4.4, 4.6)
- **`in`/`out` annotations (4.7) don't make method parameters strict.** (4.15)
- **The Design Goals page can be dated**: `type-escape-hatches.md` 1.1 calls it undated; the wiki history shows Ryan Cavanaugh created it on 28 Jul 2014. (4.1)

**The rules, configs and fixes (sections 5, 6, 7)**

- **typescript-eslint's `declare global` exception is for the other direction.** It withholds the fix only when converting an interface to a type; with the default `interface`, aliases inside `declare` blocks are reported and fixed. Oxlint's dangerous marking is also only for the `type` direction. (5.4, 5.13, 7.18)
- **The docs' claim that the intersection is equivalent to the overload doesn't hold for assignability**, or for a later merged declaration. (5.8, 5.14, 7.19)
- **Biome's method fix goes further than typescript-eslint's**: it converts methods returning `this` and methods inside `declare` blocks. (5.16, 5.19, 7.20)
- **TSLint did have the opposite method rule**, as the lead guessed: `prefer-method-signature`, on the premise the forms were equivalent; DefinitelyTyped's dtslint left it off. TSLint's interface rule was removed from `tslint:recommended` in 6.0. (5.10, 5.12, 5.17)
- **`consistent-type-definitions` was in typescript-eslint's `strict` config in v5**, not `stylistic`; it moved in v6.0.0. typescript-eslint describes `stylistic` rules as not affecting program logic, which the index-signature difference contradicts. (5.3, 6.1)
- **XO enforces `type`, not `interface`,** and turned `method-signature-style` back on in November 2026 after six years off. (5.18, 6.2)
- **Google's guide credits its performance quote to the TypeScript team lead**; the post it links attributes it to Daniel Rosenwasser, its example is a function-type alias, and it hedges its own case after 4.2. (6.4)
- **GitLab says a class can't implement a type**, false for object aliases since 2.2. (6.15, 1.8)
- **Matt Pocock's method article gets variance backwards**: a property-typed function accepts handlers with wider parameter types, not only narrower ones. TanStack Query's PR quoted the sentence. (6.17)
- **The earliest index-signature break on record isn't from a fixer.** In April 2017 a user converted by hand on TSLint's advice and hit it (1.13); the earliest fixer report is TSLint's in 2019 (5.11, 7.17).
- **type-fest's two closing comments describe #15300's closure differently.** (7.6, 1.12)

**Agents and Ultracite (sections 8, 9)**

- **`method-signature-style` didn't first come in with `30971a87`.** That commit added it to Oxlint; it had been on in Ultracite's ESLint config since the first one in March 2022, by name and later through the every-rule loop. (9.1, 9.6)
- **#458 linked an article that recommends the opposite.** Matt Pocock's _Type vs Interface_ says to default to `type`. (9.3, 3.11)
- **The changelog's reason for `interface` was rewritten** four months after the release, from a plain description to "TypeScript's recommended declaration style". (9.4)
- **ESLint didn't enforce `type` continuously until 2026**: it was removed from Ultracite from July 2024 to December 2025, when Biome alone ran. (9.1)
- **Until November 2025 Ultracite's agent rules told agents to use either form consistently**; the line was removed with #343. (8.12)
- **Lee et al. don't count interfaces or type aliases**; their patterns for them are filters only. (8.7)

## Unverified or dropped

**History and the team's advice (sections 1, 2)**

- The 2.0 PR that started showing alias names for object types in errors and quick info: not identified; only Ryan Cavanaugh's comment on #10217 says it happened in 2.0. (1.7)
- Whether Orta Therox's playground sample existed before it was added to TypeScript-Website on 6 Oct 2019: not looked into. The TypeScript-Website #3076 comment that PR #3087 cites wasn't opened.
- Team tweets and talks on interface versus type weren't looked for beyond what GitHub and the docs record.

**Performance (section 3)**

- A team statement on whether the interface advice holds for TypeScript 7: none found. (3.8)
- Any measurement of a plain object alias against an interface, team or community: none found, and none run here. (3.5, 3.12)
- #31553 was seen in searches and not read.

**Variance (section 4)**

- Cardelli's 1984 full text (scan over the size limit; cited from Crossref and the 1988 version). (4.17)
- Altidor, Reichenbach and Smaragdakis (ECOOP 2012), Kotlin's `in`/`out`, Scala's `+`/`-`, Stephan Boyer's variance post: not opened or not used.
- Dart 2's move to sound overrides: only today's docs read. Whether EiffelStudio enforces catcall rules today: not checked. (4.20, 4.22)
- A TypeScript-specific study of method bivariance in today's code: none found. (4.14, 4.24)

**The rules, configs and fixes (sections 5, 6, 7)**

- Why Oxlint's `method-signature-style` has no fixer: PR #22679 doesn't say. (5.14)
- Biome discussion #7036 (behind `useConsistentTypeDefinitions`), typescript-eslint #651 (the v2 recommended-config reasoning), eslint-plugin-jsdoc's `ts-method-signature-style` and eslint-plugin-functional's source: not read.
- Why Biome #8449 stopped reporting `interface Window` in `declare global` under the `type` style: no reason given, not tested.
- When typescript-eslint's `strict` config first included `consistent-type-definitions`: only `v5.62.0` checked. DefinitelyTyped's own lint config: only the plugin's `all` config read.
- Tweets by Daniel Rosenwasser, Rob Palmer, Andarist, Michael Arnaldi and orta (X needs a login); _Effective TypeScript_'s item on type versus interface: not read.
- The issues behind XO's 2020 disabling of `method-signature-style`, eslint-config-love's 2019 reason for `interface`, and MetaMask's full rationale (a private Slack thread): not recorded where they could be read.
- Kubb #875's fixing change: not traced. dmecke/game-engine #9 and bryntum #14066: titles only.
- Dropped as off-topic: firebase-js-sdk #10471, supabase #52526, vite #19376, and many 2026 hits from agent-run repositories.

**Agents and Ultracite (sections 8, 9)**

- Lee et al.'s per-construct numbers are read from a figure, not text; the quote checker can't confirm them. (8.7)
- The LIPIcs version of Yee and Guha wasn't reopened; arXiv v2 says it is the ECOOP 2023 paper. (8.8)
- f0rbit/forbit-astro's AGENTS.md (a code-search fragment about the autofix and merging interfaces): seen only as a fragment, not cited.
- Vite+'s type-check step in the agent loop: not traced. `fix --claude` wasn't run; what reaches the agent is read from the flags and the remaining diagnostics. (8.11, 9.7)
- Why the 2022 config chose `type`, and why Ultracite's ESLint config had `method-signature-style` on: no commit message, issue or changelog entry says, and Hayden's account covers only the current settings. (9.1, 9.8)
- What generated the "Ultracite Cloud" PR #469: not recorded on the PR. (9.10)
