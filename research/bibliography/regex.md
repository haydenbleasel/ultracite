# Regular expressions and the rules about them: literature and source notes

Compiled 2026-11-29 for the Ultracite research post on regular expressions. The two focus rules: ESLint's `require-unicode-regexp` (Biome: `useUnicodeRegex`) and `prefer-named-capture-group` (Biome: `useNamedCaptureGroup`). Around them, the regex rules Ultracite turns on: `no-useless-escape`, `no-misleading-character-class`, `no-control-regex`, `no-invalid-regexp`, `no-empty-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-div-regex`, `prefer-regex-literals`, `typescript/prefer-regexp-exec`, `unicorn/prefer-regexp-test` (and, on ESLint, unicorn's newer `prefer-regexp-exec` and `prefer-regexp-escape`), Biome's `useTopLevelRegex`, `noUselessEscapeInRegex`, `useRegexLiterals`, `useRegexpTest` and the rest of its regex rules, React Doctor's `js-hoist-regexp`, and SonarJS's regex rules (`slow-regex`, `super-linear-regex`, `regex-complexity`, `concise-regex`, `unicode-aware-regex`, `stateful-regex` and 17 more). Oxlint core turns on all the ESLint-core rules, `typescript/prefer-regexp-exec` (type-aware) and `unicorn/prefer-regexp-test`; SonarJS's and React Doctor's rules run in Oxlint only through the opt-in `js-plugins` preset; ESLint core turns on every rule in `@eslint/js`'s `configs.all`, every non-deprecated unicorn and SonarJS rule (SonarJS's regex rules among them), and typescript-eslint's `prefer-regexp-exec` only in the type-aware preset; Biome core turns on all twelve of Biome's regex rules (section 10.2 has the table). The questions: what the `u` flag (and `v`) changes when you add it to an existing regex, whether the rules' fixes and suggestions are safe, whether named groups help readers and what converting a group changes for the code that reads it, what the performance and ReDoS rules can and can't see, and what happens when agents are held to these rules. ReDoS as a security class, CWE-1333 and the two ReDoS advisories in the corpus are in `security-rules.md` (and its corpus report); code-understandability research in general is in `cognitive-complexity.md`; agents and lint in `type-escape-hatches.md` §6, `import-cycles.md` §5, `nested-ternaries.md` §10 and `type-imports.md` §8. This file cross-references them rather than repeating them.

**How to read the tags**

- **VERIFIED**: the primary source (the spec, the PDF, the publisher or arXiv record, the official docs, the tool's source code or published package, the release notes, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record (Crossref, OpenAlex, Semantic Scholar or the publisher page) and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is a single user report, project doc, blog post, maintainer's account or vendor document, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks research or claims by a company that sells or owns a product in this space: Microsoft/GitHub, Google, Meta, Apple, Mozilla, Vercel, Anthropic, OpenAI, Anysphere (Cursor), Sonar, VoidZero/Oxc, Cloudflare, Stack Overflow, DeepScan.
- **My check (local run)** marks results of running the tools here, with versions and the folder.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it is given as consecutive quoted segments. Double quotes inside a quote are shown as single quotes. Paper and document titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages and PDFs were found with WebSearch and WebFetch and read from copies saved with unauthenticated `curl` (`scratchpad/regex-lit/scripts/fetch.sh`: `--max-filesize 10000000`, a generic User-Agent, pandoc or `pdftotext` for the text copy) or read-only `gh api`; every quote was copied from the saved raw text, not from a summary. Specs and proposals: ECMA-262 3rd edition (1999), 5.1, and the 6th to 16th editions (ES2015–ES2025) from `262.ecma-international.org`, and the current draft as served 29 Nov 2026; ECMA-402 draft; tc39/proposals `c688b97e` and each regex proposal's README at its last commit; tc39/notes `749ff741`; ES bug 3157 through the Wayback Machine; Unicode CaseFolding-17.0.0, UTS #18 revision 25 and UAX #29 revision 49. Code and docs at pinned tags or commits: ESLint `v10.15.0` and `@eslint/js` 10.0.1; typescript-eslint `v8.73.0`; eslint-plugin-unicorn `v80.0.0` (and `better-regex` at `v41.0.0`, `v48.0.0`, `v53.0.0`, `v62.0.0`, `v64.0.0`); Oxc at `oxlint_v1.95.0` (`846e62ab`); Biome `@biomejs/biome@2.6.9` (`cfef4254`); eslint-plugin-sonarjs 4.2.2 (installed) and SonarSource/SonarJS at `aebf8d46` and tag `14.6.0.46571`; eslint-plugin-regexp `v3.3.3` (`8200d299`); refa 0.12.1, regexp-ast-analysis 0.7.1, scslre 0.3.0 and @eslint-community/regexpp 4.12.2 (installed); oxlint-plugin-react-doctor 0.9.23 and millionco/react-doctor `react-doctor@0.9.23`; V8 `13.6.233.17` (the V8 in Node v24.14.1) and `6dedd772`; WebKit `2c035c66` and Bun's fork `d6375c72`; CPython `v3.14.0`, Perl `v5.40.0`, Ruby `v3_4_0` and `v3_2_0`, the PCRE1 ChangeLog (Wayback, 2022), Java SE 7 docs; the shared configs as published on npm (eslint-config-standard 17.1.0, neostandard 0.14.1, eslint-config-xo 8.0.0, eslint-config-airbnb-base 15.0.0, gts 7.0.0, @antfu/eslint-config 10.0.0); google/styleguide `8bdadbb0`, airbnb/javascript `8ed19247`, mdn/content `e21e38d7`; Devographics/surveys `9ca29f12`; vercel-labs/agent-skills `5a37a632`; semgrep/semgrep-rules `a5ad1714`; and the other tags and commits named in each entry. Metadata came from Crossref and OpenAlex (no `mailto`), Semantic Scholar (no key), the arXiv API and the Wayback Machine. Five research helpers worked in parallel under the same rules: sections 1.1–1.19 and 2 (`A/`), 1.20–1.29 and 3 (`B/`), 4, 5 and 9 (`C/`), 6.1–6.39 and 7.1–7.19 (`D/`), 6.40–6.78, 7.20–7.39 and 8 (`E/`, with two forks of that helper); section 10 and the notes are mine (`main/`). Every quote in this file was then checked by script against the saved source texts only, never against drafts (`scratchpad/regex-lit/scripts/check_quotes.py`, which searches only `*/src`, `*/text` and `*/check`; output in `scratchpad/regex-lit/main/quote-check.txt`).

- **Blocked or partial:** dl.acm.org refused automated fetches (Thompson 1968 is metadata and abstract only, 1.27); stackstatus.tumblr.com returned 403 (read through the Wayback Machine, 3.4); pcre.org refused curl (a 2022 Wayback capture was used, 4.8); Iowa State's repository returned 403 for Chapman's 2016 thesis; SonarSource's RSPEC rule descriptions are no longer public (the rules site redirects, the rspec repository returns 404, and the Wayback Machine was offline when tried), so SonarJS rule rationale comes from the rules' own metadata, messages, source and tests (3.11, 6.53); the Lingua Franca regex corpus (94 MB) was over the size cap and wasn't downloaded (5.4). Other limits are noted in the entries they affect.
- **Links:** every one of the 227 unique URLs below was requested on 29 Nov 2026 (`scratchpad/regex-lit/scripts/check_urls.py`, output in `scratchpad/regex-lit/main/check/url-status.txt`). 209 answered 200 or 206. The 13 ACM and IEEE DOIs answered 403 or 202, as those publishers do for automated clients; their records were checked in Crossref. Three GitHub file links returned 503 once and were confirmed through the API (`scratchpad/regex-lit/main/check/url-503-recheck.txt`). stackstatus.net (403) and pcre.org (no connection) are cited with Wayback copies, which resolve.
- **Not run (not installed):** eslint-plugin-regexp (read from source at `v3.3.3`), Biome before 2.6.9, Oxlint before 1.95.0, ESLint before 10.15.0. Oxlint with Ultracite's whole `js-plugins` preset ran only in `main/` (its JS plugins had to be given by absolute path from the scratch folder); helpers ran SonarJS through ESLint.
- **`gh` was used read-only** on public repositories: issues, PRs, comments, commits, files, releases and search. Nothing was posted, starred or opened.
- **Nothing was installed.** The worktree's Oxlint 1.95.0 (with oxlint-tsgolint 7.0.2008), ESLint 10.15.0 with typescript-eslint 8.73.0, unicorn 80.0.0 and SonarJS 4.2.2, Biome 2.6.9, oxlint-plugin-react-doctor 0.9.23 and the analysis libraries above, and the machine's Node v24.14.1 and Bun 1.4.5, were run on small hand-written files in the scratchpad. Email addresses in saved commits and diffs were redacted. Nothing was left running.
- **One request slip, reported by the helper for sections 1.20–1.29 and 3:** early on, `npm view eslint-plugin-sonarjs time --json` was run once. `~/.npmrc` holds an auth-token line (counted, not read), so the npm CLI may have sent that token to registry.npmjs.org, the service that issued it, with that one read. Every other request was unauthenticated `curl` or read-only `gh`. No email address, name or other account detail was put in any URL, query, header or form, and Unpaywall wasn't used.
- **Embedded instructions:** React Doctor's rule pages and the vendors' agent-instruction files are written as prompts for models; Biome PR #12050 carries a bot comment with a hidden notice addressed to AI agents; several 2026 issues and PRs (Oxc #29467, #29463, #22759, #29508, Biome #11933, #11939, and some in section 7) say an AI agent wrote or helped write them, and SonarJS #7257 and React Doctor #1189 carry bot summaries. All were read as data and not followed. No source tried to direct the work.

**About the items tagged My check.** These were run on 29 Nov 2026 with the binaries listed above; each entry names its folder. They are illustrations on small hand-written files, not rates. The corpus measurements for this topic are being built separately in `research/corpus/results/regex/`; nothing here depends on them. Move these checks into the harness before putting a number in the post.

Hayden gave the reason for the two focus rules on 29 Nov 2026, relayed after this file was first compiled; it is recorded as Hayden's account in 10.12, with the sources that bear on it.

---

## Most useful for the post

1. **`u` does two jobs at once.** It makes a pattern read code points instead of UTF-16 code units, and it switches off the forgiving Annex B grammar browsers accept. The strictness was deliberate: TC39 decided in March 2012, and wrote into the spec in 2014, that unknown escapes are errors under `u`, so that `\p{…}` (2018) and `v` (2024) could be added later. (1.1–1.3)
2. **An invalid regex literal stops the whole file.** It is an early error: one `/\:/u` makes Node refuse the module, and every module that imports it, before line 1 runs. Of 28 small patterns valid without `u`, 20 throw with it (`\-`, `\:`, a lone `{` or `]`, `\c`, `[\w-a]`, `\8`, `\012`). (1.4–1.6)
3. **Without `u`, astral characters fall apart quietly.** `.` and negated classes miss an emoji, `replace` with a class leaves half a surrogate pair behind, `/\u{1F600}/` matches the text `u{1F600}`, and `/\p{L}/` matches the text `p{L}`. Real reports: Wikimedia's sentence splitter, Obsidian Dataview, Prism, Element's flag emoji. (1.7, 1.8, 2.6–2.9)
4. **With `i`, adding `u` changes the case algorithm.** Exactly two non-ASCII characters start matching `[a-z]`, `\w` and `\b`: K (U+212A, Kelvin sign) and ſ (U+017F, long s). Valibot's email, base64 and IP validators accepted them under a config that required `u`. ESLint's maintainers keep the flag a suggestion because the rule "doesn't guarantee that the regex with the `u` flag added" "will be fully equivalent." (1.9–1.11, 2.15, 2.16, 6.2)
5. **In real code, `u` breaks on escapes nobody needed.** Escaping helpers and old schemas produce `\-`, `\:` and `\,`, which throw under `u`: jsonschema, ajv with the Azure Pipelines schema, stdlib, VuePress, minimatch (and through it Node's `fs.globSync`), LangChain's MCP adapters. `RegExp.escape` (ES2025, after ten years) hex-escapes so its output is safe under `u` and `v`. (2.10–2.14, 1.17, 7.35, 7.38, 7.39)
6. **`u` still isn't characters as people see them, and `v` is a second migration.** An astronaut emoji is four code points and one grapheme, so a four-character limit accepts it; `Intl.Segmenter` is the tool. `v` can match a whole emoji sequence, but it requires escaping `( ) [ ] { } / - \ |` in classes, and about 7–9% of Chrome page loads run a `u` regex that is a syntax error under `v`. (2.3, 2.4, 1.16, 8.5)
7. **Naming a group is safe; de-capturing it isn't.** Named groups keep their numbers, so `$2$1` and `m[1]` still work. Making the first group non-capturing turns `"ab".replace(/(a)(b)/, "$2$1")` from `"ba"` into `"$2b"`, shifts `m[1]`, and drops the separator from `split` output. ESLint's suggestion offers both edits (and names every group `temp1`); Oxlint and Biome offer neither; eslint-plugin-regexp de-captures only trailing groups, and only when asked. (1.12, 1.13, 6.6, 6.7, 6.47, 7.30, 7.31, 10.3)
8. **Nobody has measured whether named groups help readers.** The one controlled comprehension study (180 crowd workers) compared equivalent small regexes and found octal and hex escapes hurt, but never tested names, comments or verbose mode. A 2016 survey of 18 Python developers leaned toward numbered references, Prettier's maintainers rejected the rule for making short regexes longer, and MDN's case for names is refactoring safety. (4.1, 4.3, 4.5, 6.73, 8.14)
9. **The best measured argument for `u` is portability.** Copied between languages, regexes behave differently 15% of the time; without `u`, JavaScript reads `\A`, `\Z` and `\p{N}` as plain letters (31 npm modules used `\A…\Z`), and with `u` those become load-time errors or get their intended meaning. In 2018 only 48 of 305,691 unique npm regexes used `u`. (5.1, 5.2, 5.4)
10. **Regexes are barely tested, and their bugs mostly aren't in the shape a linter sees.** Only 17% of Java regexes ran in any test; in 13 JavaScript projects 75 of 204 string bugs were regex bugs, mostly missing cases and anchors, and JSHint caught one. (5.6, 5.8, 5.9)
11. **Every default JavaScript engine backtracks.** V8 and SpiderMonkey share Irregexp; JavaScriptCore runs YARR, which gives up after 100 million match calls and reports no match (Bun returned `null` where Node matched). V8's linear engine exists but sits behind flags Node 24 leaves off; with them, `/(a+)+$/` on 28 a's drops from 3.5 s to 0.2 ms. (1.20–1.25)
12. **Most ReDoS is quadratic, not exponential.** About 1% of unique npm regexes are super-linear, and only 7% of those are exponential. Both famous outages were quadratic (Stack Overflow's `\s+$` trim, Cloudflare's `.*(?:.*=.*)`), and a 2025 survey of the field found no documented ReDoS attack in the wild. (3.2, 3.4–3.6)
13. **SonarJS split its ReDoS rule along that line in June 2026,** which is why the security post's two advisories fall to different rules: Zod's exponential email regex to `slow-regex`, Hono's quadratic split to `super-linear-regex`. Both run scslre, which only tries attacks that repeat one character; on one shared set of 37,651 regexes, seven earlier detectors found 1–37% of the vulnerable ones. (3.7, 3.10–3.15)
14. **Hoisting a regex literal barely matters in V8.** A literal is parsed once and each evaluation copies a cached boilerplate: about 0.3 ns a call saved in Node, nothing measurable in Bun, against 30–100 ns for a `new RegExp` in a loop. Biome's `useTopLevelRegex` flags only literals (its own docs warn hoisting "can hurt startup times"), React Doctor's `js-hoist-regexp` only constructors, and on nine cases they never overlapped. (3.16–3.22)
15. **Hoisting a `g` regex changes results, and it keeps shipping.** A shared `/x/g` used with `test` alternates `true` and `false`; ES3 had exactly this for every literal, and ES5 removed it. Node's REPL, Vite (three times), GitHub Desktop, shadcn and Astro shipped the bug. The hoisting rules exempt `g` and `y`, `sonarjs/stateful-regex` misses the real shapes, and no rule in Ultracite's presets flags it. (1.18, 1.19, 6.56, 6.78, 7.20–7.29, 10.5)
16. **Oxlint's "safe" fix for `unicorn/prefer-regexp-test` reintroduces that bug.** With a stored `g` regex, plain `ultracite fix` on Oxlint rewrites `s.match(WORD)` to `WORD.test(s)`, and the function then returns `true,false,true,false`. unicorn fixed the same bug in its own rule in 2021 and 2022 and now only suggests the edit; no Oxc report was found. (7.1–7.4, 6.16, 10.4)
17. **Adding `u` is safe only when proven, and only one implementation proves it.** eslint-plugin-regexp adds `u` only when every part of the pattern provably matches the same characters (refa and regexp-ast-analysis), which covered 60% of Prism's 4,236 regexes in a maintainer's measurement. ESLint's suggestion checks only that the pattern still parses; Biome's safe fix runs a byte scan and ignores `i`, so `ultracite fix` on Biome adds `u` to every literal it can, changing what Kelvin, long s and emoji match; before Biome 2.6.7 (11 Nov 2026) it didn't even check that the result parsed. (6.2, 6.29, 6.42–6.45, 7.17, 10.3)
18. **Regex autofixes keep relearning old bugs.** `no-regex-spaces`' class-quantifier bug hit ESLint in 2019 and Biome in 2026; Oxlint's `no-useless-escape` fix once wrote an out-of-order range; Biome's recommended `noMisleadingCharacterClass` can still write a syntax error; unicorn removed `better-regex` in 65.0.0 "due to bugs"; typescript-eslint's `prefer-regexp-exec` has a five-year trail of `g`-flag fix bugs. Oxlint 1.94.0 demoted its escape and spaces fixes to suggestions because they change `.source`. (6.18, 6.22, 6.23, 6.33, 6.34, 7.5–7.19)
19. **Popular configs mostly don't enforce either focus rule.** Of nine configs, only XO enforces the `u`/`v` flag and named groups, and XO had the flag rule off from 2018 to 2026 because it "causes too much churn"; ESLint kept `require-unicode-regexp` out of `recommended` for ES5's sake; Airbnb turns both off; Google's guides say nothing about regexes. Ultracite sits at the strict end with XO. (6.14, 6.69–6.74, 8.8)
20. **Projects that adopted a careful regex linter found tens of mostly equivalent rewrites each,** with the ReDoS rule the hardest to satisfy; Cypress's adoption touched about 140 regexes and an autofix dropped an `m` flag a test pinned. Oxlint won't port eslint-plugin-regexp because of the analysis libraries it needs. (8.9–8.17)
21. **Models write correct regexes more often, and don't think about performance.** GPT-3.5 passed every test on the first try for 33.4% of 762 real requests; 2025 models solve over 90% of example-based tasks; about 10% of 274,320 model-written regexes were ReDoS-prone, almost all polynomial; in real ChatGPT conversations the model never warned about ReDoS; asked to shorten a regex, most open models returned a non-equivalent one more than half the time. (9.1–9.4, 9.7)
22. **The agent-PR ReDoS figure needs qualifiers.** CWE-1333 was the top Semgrep category in security-related agent PRs, but most of those findings come from 15 rejected Copilot PRs, and Semgrep's label also covers any `new RegExp(arg)`. (9.9, 10.9)
23. **Agents are told almost nothing about regexes.** No vendor's agent docs mention them; Ultracite's agent rules have one line, "Use top-level regex literals instead of creating them in loops", with no word about `g` or `y`, flags or groups; Vercel's "correct" hoisting example is itself quadratic. Ultracite's own fix loop met an agent that "dodged" `no-control-regex` "with an escape-respell". (9.11, 9.12, 10.6, 10.7)
24. **Ultracite's history.** Both focus rules were in the first config (March 2022), off for 17 months while Ultracite was Biome-only, then back as each linter got a port: ESLint in Dec 2025, Oxlint in May and June 2026, Biome in Oct 2026 (with the safe `u` fix). No commit, issue or changeset gives a reason beyond "for correct Unicode handling" and matching the Oxlint presets; Hayden's account is "it was the strictness policy", which fits every config since 2022 and AGENTS.md's "Turn a rule off only with a comment saying why". The same days the Oxlint rules came on, Ultracite converted its own regexes, naming the groups something read and de-capturing the rest. (10.1, 10.11, 10.12)

---

## 1. What the language does

1.1–1.6 are the `u` flag and the Annex B grammar it switches off, and why that makes a literal a load-time error. 1.7–1.11 are code points and case folding. 1.12–1.17 are the features added from ES2018 to ES2025, with their stage-4 years. 1.18–1.19 are `lastIndex` and the ES3-to-ES5 change in what a regex literal evaluates to. 1.20–1.29 are the engines: V8's Irregexp and its linear engine, JavaScriptCore's YARR, SpiderMonkey, the automata background, and the memoization and non-backtracking defenses that shipped.

### 1.1 ES2015 split every pattern into a "BMP pattern" and a "Unicode pattern", chosen by the `u` flag; the current draft adds `v` to the same switch. VERIFIED (ECMA-262 6th edition and current draft)

- **Citation:** Ecma International, _ECMAScript 2015 Language Specification_ (ECMA-262 6th edition, June 2015), §21.2.2 Pattern Semantics and Introduction, https://262.ecma-international.org/6.0/ ; _ECMAScript Language Specification_ (draft, as served 29 Nov 2026), §22.2.2 Pattern Semantics, https://tc39.es/ecma262/multipage/text-processing.html
- **What it says:**
  - ES2015: "A Pattern is either a BMP pattern or a Unicode pattern" "depending upon whether or not its associated flags contain a" `u`. A BMP pattern reads the string as "a sequence of 16-bit values"; for a Unicode pattern a character "means a UTF-16 encoded code point".
  - ES2015's own example: the G clef U+1D11E is one character as a Unicode pattern, but as a BMP pattern it becomes "a two element List consisting of the code units 0xD834 and 0xDD1E."
  - The ES2015 introduction lists the flag's purpose among the edition's additions: "additional support for Unicode supplemental characters in strings and regular expressions."
  - Draft: "A Pattern is a BMP pattern if its associated flags contain" "neither a u nor a v." `RegExpBuiltinExec` turns on `fullUnicode` when the flags contain `u` or `v` and then matches against `StringToCodePoints(string)`; otherwise against code units (draft §22.2.7.2 steps 9 and 11).
- **Caveat:** section numbers differ between editions (21.2 in ES2015, 22.2 now).
- **For the post:** the clean statement of what `u` is: one pattern, two readings of the same string. Everything else in this section (escapes, classes, case folding) follows from which reading is chosen.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-es2015-6.0.txt`, `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`

### 1.2 The forgiving grammar that browsers accept lives in Annex B, and Annex B applies only to patterns without `u` or `v`. VERIFIED (ECMA-262 Annex B, ES2015 B.1.4 and draft B.1.2; draft §17.1)

- **Citation:** ECMA-262 6th edition, Annex B.1.4 Regular Expressions Patterns and §16.1 Forbidden Extensions; ECMA-262 draft (29 Nov 2026), Annex B introduction, B.1.2 Regular Expressions Patterns (B.1.2.1–B.1.2.9) and §17.1 Forbidden Extensions, https://tc39.es/ecma262/multipage/additional-ecmascript-features-for-web-browsers.html and https://tc39.es/ecma262/multipage/error-handling-and-language-extensions.html
- **What it says:**
  - Annex B is "required when the ECMAScript host is a web browser." and "normative but optional if the ECMAScript host is not a web browser."
  - B.1.2 (B.1.4 in ES2015, same words): "This alternative pattern grammar and semantics only changes the syntax" "and semantics of BMP patterns." and "none of these extensions change the syntax of Unicode patterns".
  - What the extended grammar allows, all guarded by `[~UnicodeMode]` (read from the B.1.2 grammar and early errors): `ExtendedPatternCharacter` (any source character except `^ $ \ . * + ? ( ) [ |`, so a lone `]`, `{` or `}` is a literal); `InvalidBracedQuantifier` (a braced quantifier with nothing before it, such as `/{2}/`, is still an early error, while `/{a}/` and `/{2,/` are literals); `IdentityEscape` that accepts any source character but `c` (and `k` once the pattern has a named group), so `\:`, `\-`, `\a`, `\p` mean the character itself; `\` followed by `c` without a control letter matches a backslash, so `/\c/` matches the two characters `\c`; `LegacyOctalEscapeSequence`; a `DecimalEscape` is a backreference only if its number is at most the number of capturing groups, so `\2` with one group falls back to an octal or identity escape; `ClassEscape :: c ClassControlLetter`; a class range whose end is a class escape such as `[\w-a]` is an error only "and this production has a" `[UnicodeMode]` parameter (B.1.2.1), and `CharacterRangeOrUnion` turns it into a union with `-` instead; and `QuantifiableAssertion`, so `(?=a)*` parses.
  - The draft's `ParsePattern` in B.1.2.9 parses with `[~UnicodeMode]` only when neither flag is set, and with both: "Let parseResult be a List containing one or more SyntaxError objects."
  - §17.1: the pattern grammars "must not be extended to recognize any of the source characters A-Z or a-z" as an `IdentityEscape` in Unicode mode. ES2015 §16.1 has the same rule.
- **Caveat:** the list of extensions is my reading of the B.1.2 grammar (one long production block in the saved text); I checked each item against Node in 1.5 and `scratchpad/regex-lit/A/check/annexb-extra.txt` (`/{2}/` gives "Nothing to repeat" in both modes; `/\2(a)/` matches U+0002 then `a`; `/\8/` matches `8`; `/[\w-a]/` matches `-`). Lookbehind is not quantifiable in either mode.
- **For the post:** the reason a pattern that has always worked can break: the code relied on Annex B, which a `u` pattern never gets. The Annex is also what makes non-`u` patterns hard to lint: almost any typo is a valid literal.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-annexb.txt`, `scratchpad/regex-lit/A/text/ecma262-draft-errors.txt`, `scratchpad/regex-lit/A/text/ecma262-es2015-6.0.txt`, `scratchpad/regex-lit/A/check/annexb-extra.txt`

### 1.3 The strictness of `u` was deliberate: TC39 reserved unknown escapes under `u` (decided 2012, spelled out in 2014) so the syntax could grow, and `\p{…}` (2018) and `v` (2024) were built on that reservation. VERIFIED (ES bug 3157, Wayback copy; property escapes and v-flag READMEs); ANECDOTAL (the bug thread's comments)

- **Citation:** ECMAScript Bugzilla, Bug 3157, _Reserve `\p{}` and `\P{}` within `/u` RegExp patterns_, reported by Mathias Bynens 26 Aug 2014, resolved FIXED in rev28 by Allen Wirfs-Brock (14 Oct 2014), Wayback copy https://web.archive.org/web/20141214085510/https://bugs.ecmascript.org/show_bug.cgi?id=3157 ; tc39/proposal-regexp-unicode-property-escapes README (`31d9c834`), FAQ "What about backwards compatibility?"; tc39/proposal-regexp-v-flag README (`afe5cfb2`), FAQ.
- **What it says:**
  - Claude Pache (comment 1): "We may also want to reserve \X for 'grapheme cluster', for example." and asked to stop reading `\<letter>` as the letter "at the prospect to attach more useful meaning to these sequences."
  - Norbert (display name only, comment 4): "This was already decided by TC39 at the March 2012 meeting". Claude Pache (comment 5): what was missing was to forbid engines to accept other identity escapes, and only "when the u-flag is set." because of backward compatibility.
  - Allen Wirfs-Brock (comment 9): "Added a 16.1 restriction forbidding extendings IdentifyEscape" "to include a-z and A-Z for /u patterns." (sic) and "Added text to B.1.4 that clarifies that the Annix B extensions" "don't change the syntax or semantics of Unicode RegExps." (sic). That is the sentence quoted in 1.2.
  - Property escapes README: without `u`, `\p` "is an (unnecessary) escape sequence for" `p`, so "ECMAScript 2015 made unnecessary escape sequences like \p and \P throw an exception" with `u`, which let `\p{…}` take a meaning there.
  - v-flag README: "Banning the use of unknown escape sequences in u RegExps was a conscious choice" "made to enable this kind of extension."
- **Caveat:** Bugzilla shows display names only; I haven't identified "Norbert" from the saved page. `\X` was never added (2.3).
- **For the post:** the history explains the trade: `u` buys a grammar that can call an unknown escape a typo and can grow, at the cost of rejecting escapes that browsers had accepted since the 1990s.
- **Text:** `scratchpad/regex-lit/A/src/es-bug-3157-wayback.html`, `scratchpad/regex-lit/A/text/es-bug-3157-wayback.txt`, `scratchpad/regex-lit/A/src/proposal-regexp-unicode-property-escapes-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-v-flag-README.md`

### 1.4 An invalid regex literal is an early error: the script or module containing it never runs, not even the lines above it. VERIFIED (ECMA-262 draft §12.9.5, §13.2.7, §17; ES2015 §12.2.8.1; ES5.1 §7.8.5)

- **Citation:** ECMA-262 draft (29 Nov 2026), §12.9.5 Regular Expression Literals, §13.2.7.1 Static Semantics: Early Errors, §13.2.7.2 IsValidRegularExpressionLiteral, §17 Error Handling and Language Extensions; ES2015 §12.2.8.1; ES5.1 §7.8.5, https://262.ecma-international.org/5.1/
- **What it says:**
  - The lexer only finds the end of the literal; the body and flags are "subsequently parsed again using the more stringent ECMAScript Regular Expression grammar" (§12.9.5).
  - §13.2.7.1: "It is a Syntax Error if IsValidRegularExpressionLiteral(RegularExpressionLiteral) is false." §13.2.7.2 returns false for unknown or repeated flags, and when `ParsePattern(patternText, u, v)` fails.
  - §17: "An early error is an error that can be detected and reported" "prior to the evaluation of any construct in the Script containing the error." "The presence of an early error prevents the evaluation of the construct." For modules: "Early errors in a Module are reported at the point when the Module" "would be evaluated and the Module is never initialized."
  - ES2015 §12.2.8.1 already had it: "It is a Syntax Error if BodyText of RegularExpressionLiteral cannot be recognized" "using the goal symbol Pattern of the ECMAScript RegExp grammar". ES5.1 put it as: "If the call to new RegExp would generate an error as specified in 15.10.4.1," "the error must be treated as an early error (Clause 16)." Its Annex E lists this as new: "Edition 5 requires early reporting of any possible RegExp constructor errors"; before, engines "were permitted to defer the reporting of such errors" until the object was created at run time.
  - By contrast, `new RegExp(string, flags)` throws at run time, when that line runs.
- **Caveat:** for a module graph, the host links before evaluating; 1.6 shows the effect in Node.
- **For the post:** adding `u` to a literal is not a local change. If the pattern relied on Annex B, the whole file, and for ES modules every module that imports it, fails before any code runs. A lint fix that adds the flag has to prove the pattern still parses.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-lexical.txt`, `scratchpad/regex-lit/A/text/ecma262-draft-expressions.txt`, `scratchpad/regex-lit/A/text/ecma262-draft-errors.txt`, `scratchpad/regex-lit/A/text/ecma262-es2015-6.0.txt`, `scratchpad/regex-lit/A/text/ecma262-es5.1.txt`

### 1.5 My check: 28 of 29 small patterns are valid without `u`; 20 of those 28 are SyntaxErrors with `u`, and `[\w-]` breaks only under `v`. My check (local run)

- **Citation:** Node v24.14.1 (V8 13.6.233.17-node.44), 29 Nov 2026. Case file `scratchpad/regex-lit/A/cases/syntax.mjs`; output `scratchpad/regex-lit/A/check/syntax.txt`. Each pattern is compiled as a literal through `vm.Script` (the early error) and through `new RegExp` (same message in every case).
- **What it says:**
  - Valid without `u`, SyntaxError with `u` (V8's message after the colon): `/\:/` and `/\-/` ("Invalid escape"); `/a{/` and `/a{1/` ("Incomplete quantifier"); `/{/`, `/}/` and `/]/` ("Lone quantifier brackets"); `/\c/`, `/\c1/` and `/[\c]/` ("Invalid Unicode escape"); `/[\w-a]/` and `/[a-\w]/` ("Invalid character class"); `/\2(a)/` and `/\8/` ("Invalid escape"); `/\012/` ("Invalid decimal escape"); `/(?=a)*/` ("Invalid quantifier"); `/\a/`, `/\_/` and `/\x/` ("Invalid escape"); `/\k<x>/` ("Invalid named capture referenced").
  - Valid in both modes: `/[\-]/`, `/[\w-]/`, `/\cA/`, `/\1(a)/` (a forward reference), `/\0/`, `/\//`, `/\p{L}/` and `/\u{1F600}/` (both valid, with different meanings, see 1.8).
  - Under `v` as well as `u`: every `u` error above, plus `/[\w-]/v` ("Invalid character class"). `/[z-a]/` is an error in all three modes.
  - An example message: "SyntaxError: Invalid regular expression: /\:/u: Invalid escape".
- **Caveat:** one engine; other engines word the messages differently (SpiderMonkey's "invalid identity escape" wording appears in 2.12). V8's "Invalid Unicode escape" for `\c` is its wording, not the spec's.
- **For the post:** the concrete list of what `u` rejects. The usual cause in real code is an escape of a character that never needed one (`\-`, `\:`, `\/` is fine), which is exactly what escaping helpers produce (2.12–2.14).
- **Text:** `scratchpad/regex-lit/A/check/syntax.txt`, `scratchpad/regex-lit/A/src/gh/stdlib-js_stdlib-701.json`

### 1.6 My check: one `/\:/u` makes Node refuse the whole module, its importers and a CommonJS script, before their first line runs. My check (local run)

- **Citation:** Node v24.14.1, 29 Nov 2026. Cases `scratchpad/regex-lit/A/cases/module-fail/` (`bad.mjs`, `main.mjs`, `ok-sibling.mjs`, `dynamic.mjs`, `bad-script.cjs`, `good-no-u.mjs`); output `scratchpad/regex-lit/A/check/module-fail.txt`. Also an accidental case: the first run of `cases/semantics.mjs`, `scratchpad/regex-lit/A/check/semantics-first-run-module-failed.txt`.
- **What it says:**
  - `node bad.mjs` (line 1 logs, line 2 is `export const colon = /\:/u;`): nothing logged, "SyntaxError: Invalid regular expression: /\:/u: Invalid escape", exit code 1.
  - `node main.mjs`, which imports a harmless sibling first and then `bad.mjs`: the same error, and neither the sibling nor `main.mjs` logged anything; exit code 1.
  - `node dynamic.mjs`: `await import("./bad.mjs")` rejects with the SyntaxError and the importer carries on; exit code 0.
  - `node bad-script.cjs`, where the literal sits inside a function that is never called: the script still fails before its first line; exit code 1.
  - The same file with `/\:/` (no `u`) runs and prints `true`.
  - The accidental case: a 265-line test file failed to load, printing nothing, because one literal, `/^[a-z--[aeiou]]+$/v`, was invalid ("Invalid set operation in character class"; a range can't be an operand of `--` without its own brackets).
- **Caveat:** Node's ESM loader; a bundler that inlines modules into one file spreads the failure to the whole bundle (not run here).
- **For the post:** the strongest argument for treating adding the `u` flag as a change that needs proof: the failure is not where the regex is used, it is the whole program.
- **Text:** `scratchpad/regex-lit/A/check/module-fail.txt`, `scratchpad/regex-lit/A/check/semantics-first-run-module-failed.txt`

### 1.7 Without `u`, `.`, quantifiers, classes, negated classes and `\S`, `\W`, `\D` see an astral character as two code units; the 2014 guide by a TC39 champion advised using `u` for new code but not adding it to old code blindly. VERIFIED (ECMA-262 6th edition); ANECDOTAL (blog post by a TC39 champion)

- **Citation:** Mathias Bynens, _Unicode-aware regular expressions in ES2015_, mathiasbynens.be, published 26 Aug 2014, updated after June 2016 (as served 29 Nov 2026), https://mathiasbynens.be/notes/es6-unicode-regex ; ECMA-262 6th edition §21.2.2.
- **What it says:**
  - "Published 26th August 2014". Without `u`, `.` matches only BMP symbols; "When the ES2015 u flag is set, . matches astral symbols too."
  - Quantifiers: without the flag, a quantifier after an astral symbol "applies only to the low surrogate of that symbol."
  - Classes: "the JavaScript engine treats it as two separate ‘characters’:" "one for each of its surrogate halves." A negated class `/[^a]/` is equivalent to `/[\0-\x60\x62-\uFFFF]/` without the flag.
  - The flag "affects the meaning of the character class escapes \D, \S, and \W." `\d`, `\s` and `\w` "are not affected by the u flag."
  - Without the flag, "/\u{1234}/ is equivalent to /u{1234}/, which matches 1234 consecutive u symbols". With it, "/\a/u throws an error, because \a is not a reserved escape sequence."
  - Advice: "Use the u flag for every regular expression you write from now on." then "don’t blindly add the u flag to existing regular expressions," "as it might change their meaning in subtle ways." and "Avoid combining the u and i flags."
- **Caveat:** a blog post, kept up to date by its author (Bynens was a champion of the property escapes, dotAll and v-flag proposals, 1.14, 1.16); every claim used here was rerun in 1.8. The author's affiliation (Google) is on the page; it is a personal note, not Vendor research.
- **For the post:** the plainest catalogue of what `u` changes, and the original advice not to add it blindly, from the person who reserved `\p` (1.3).
- **Text:** `scratchpad/regex-lit/A/text/bynens-es6-unicode-regex.txt`, `scratchpad/regex-lit/A/src/bynens-es6-unicode-regex.html`

### 1.8 My check: without `u`, an emoji fails `^.$`, a class holding it matches either half, and `replace` leaves a lone surrogate behind; `\u{…}` and `\p{…}` silently mean something else. My check (local run)

- **Citation:** Node v24.14.1, 29 Nov 2026; case `scratchpad/regex-lit/A/cases/semantics.mjs`, output `scratchpad/regex-lit/A/check/semantics.txt` (sections "\u{...} without u", ". and string length", "a character class holding an astral character", "negated classes").
- **What it says:**
  - `"😀".length` is 2 and `[..."😀"].length` is 1. `/^.$/.test("😀")` is `false` and `/^..$/.test("😀")` is `true`; with `u`, `/^.$/u` is `true`. `/^😀{2}$/.test("😀😀")` is `false`, `true` with `u`.
  - `/^[😀]$/.test("😀")` is `false`; `/[😀]/.test("\uD83D")` (a lone high surrogate) is `true`. `"😀".replace(/[😀]/, "x")` gives `x` followed by the lone `\uDE00`; with `u` it gives `x`. `"😀".match(/[😀]/g)` has 2 matches, 1 with `u`.
  - `/^[^a]$/`, `/^\S$/`, `/^\W$/` and `/^\D$/` all fail on `"😀"` and all pass with `u`. `"😀".replace(/\W/, "")` leaves the lone `\uDE00`.
  - With `u`, a lone surrogate is one character: `/^.$/u.test("\uD83D")` is `true`, and `/\uD83D/u` does not match inside `"😀"` (it does without `u`).
  - `/\u{1F600}/` without `u` does not match `"😀"` but matches the text `u{1F600}`; `/^\u{4}$/` matches `uuuu`. `/\p{L}/` without `u` matches the text `p{L}`.
  - `"😀".split(/(?:)/)` gives the two halves; `"😀".split(/(?:)/u)` gives the one code point.
- **Caveat:** emoji are the vivid case; any astral character (historic scripts, CJK Extension B, math alphanumerics) behaves the same. See 2.4 for what `u` still gets wrong.
- **For the post:** a five-line demonstration of half an emoji left behind, and of the quieter failure: without `u`, `\p{L}` is not an error, it just never matches a letter.
- **Text:** `scratchpad/regex-lit/A/check/semantics.txt`

### 1.9 With `i`, a non-Unicode pattern compares `toUppercase` results; with `iu` it compares simple case folds, so U+212A KELVIN SIGN and U+017F LONG S match `k` and `s` only under `iu`. VERIFIED (ECMA-262 draft §22.2.2.7.3, ES2015 §21.2.2.8.2, CaseFolding-17.0.0.txt)

- **Citation:** ECMA-262 draft (29 Nov 2026), §22.2.2.7.3 Canonicalize ( regexpRecord, char ) and its Note; ECMA-262 6th edition, §21.2.2.8.2 Canonicalize ( ch ) and NOTE 4; Unicode Consortium, _CaseFolding-17.0.0.txt_ (Date: 2025-07-30), https://www.unicode.org/Public/17.0.0/ucd/CaseFolding.txt
- **What it says:**
  - With either Unicode flag and `i`: "If the file CaseFolding.txt of the Unicode Character Database provides" "a simple or common case folding mapping for char," return that mapping. Without one, the spec maps through `toUppercase` and then: "If the numeric value of char ≥ 128 and the numeric value" "of mappedCodePoint < 128, return char."
  - The draft's Note names both characters: long s "case-folds to s (U+0073 LATIN SMALL LETTER S)" and Kelvin "case-folds to k (U+006B LATIN SMALL LETTER K)". "Strings containing those code points are matched by regular expressions such as /[a-z]/ui." Without `u`, "strings such as '\u017F ſ' and '\u212A K' are not matched by /[a-z]/i."
  - The same Note: the simple mapping "does not map, for example, ß (U+00DF LATIN SMALL LETTER SHARP S)" "to ss or SS." ES2015's NOTE 4 had the same rule: "This prevents Unicode code points such as U+017F and U+212A" from matching `/[a-z]/i`.
  - CaseFolding-17.0.0.txt: `017F; C; 0073; # LATIN SMALL LETTER LONG S` and `212A; C; 006B; # KELVIN SIGN`. Scanning the file's C and S entries, these are the only two non-ASCII code points that fold to an ASCII letter, digit or underscore (script output in 1.11).
- **Caveat:** Bynens's note (1.7) says U+017F "canonicalizes to `S`"; the file folds it to lower-case `s`. Same effect under `i`.
- **For the post:** the precise reason `iu` is not `i` plus Unicode: case-insensitive matching changes algorithm, and the visible difference for ASCII-looking patterns is exactly two characters, both of which look like letters.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/text/ecma262-es2015-6.0.txt`, `scratchpad/regex-lit/A/src/CaseFolding-17.0.0.txt`, `scratchpad/regex-lit/A/text/bynens-es6-unicode-regex.txt`

### 1.10 Since ES2017, `\w`, `\W`, `\b` and `\B` under `iu` include U+017F and U+212A; ES2015 had `/\W/iu` matching `S` and `K`, and a 2016 PR fixed it. VERIFIED (tc39/ecma262 PRs #516 and #525; ES2016, ES2017 and draft text)

- **Citation:** tc39/ecma262 PR #516, _RegExp Processing of CharacterClassEscape for \W should be the same as !\w with unicode and ignoreCase flags._, Michael Saboff, 4 Apr 2016 (withdrawn); PR #525, _Unify handling of RegExp CharacterClassEscapes \w and \W and Word Asserts \b and \B_, Michael Saboff, opened 6 Apr 2016, merged 22 Jun 2016 (`996af87b`), https://github.com/tc39/ecma262/pull/525 ; ECMA-262 7th edition (ES2016) and 8th edition (ES2017) §21.2.2.6.1; draft §22.2.2.9.3 WordCharacters.
- **What it says:**
  - PR #525: "Given the current CaseFolding.txt contents, this will add \u017f (lower case long s)" "and \u212a (Kelvin symbol) to the returned set." "It also means that \w == !\W and !\w == \W" whatever the flags.
  - Gorkem Yakin (`goyakin`, 19 Apr 2016) pointed out that the change would split `\w` from `\b`; Claude Pache replied that the two already disagreed under `ui`; Brian Terlson (23 May 2016): "We have consensus on this PR with the addition aligning \b and \B." Michael Saboff then added a common `WordCharacters` operation for both.
  - Draft: "Let extraWordChars be the CharSet containing all characters c such that c" "is not in basicWordChars but Canonicalize(regexpRecord, c) is in basicWordChars." and "Assert: extraWordChars is empty unless HasEitherUnicodeFlag(regexpRecord) is true".
  - Bynens's note on the ES2015 text: `/\W/iu` "also matched U+017F, and strangely, S"; "This was rectified in June 2016."
  - Edition check: `WordCharacters` and "Unless Unicode and IgnoreCase are both true, U is empty." are in ES2017 (8th edition) and absent from ES2016 (7th edition).
- **Caveat:** the GitHub profile (`msaboff`, Michael Saboff) names no employer, so none is given here. Engine bugs to align with the change are listed in the PR comments (V8, JavaScriptCore, SpiderMonkey, ChakraCore).
- **For the post:** a concrete case of the committee choosing a small, consistent oddity (two extra word characters) over a larger one; it also means `\b` moves under `iu`, which matters for any word-boundary regex that gains `u`.
- **Text:** `scratchpad/regex-lit/A/src/ecma262-pr-525.json`, `scratchpad/regex-lit/A/src/ecma262-pr-525-comments.json`, `scratchpad/regex-lit/A/src/ecma262-pr-516.json`, `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/text/bynens-es6-unicode-regex.txt`, `scratchpad/regex-lit/A/text/ecma262-es2017-8.0.txt`

### 1.11 My check: `/\w/iu` matches exactly two non-ASCII code points, and adding `u` to `/\b\w+\b/gi` turns `a`, `b` into one word around a Kelvin sign. My check (local run)

- **Citation:** Node v24.14.1 (Unicode 17.0), 29 Nov 2026; case `scratchpad/regex-lit/A/cases/semantics.mjs` (section "case folding"), output `scratchpad/regex-lit/A/check/semantics.txt`.
- **What it says:**
  - `/k/i.test("\u212A")` is `false`, `/k/iu` is `true`; `/s/i.test("\u017F")` is `false`, `/s/iu` is `true`; `/[a-z]/iu.test("\u212A")` is `true`.
  - `/\w/`, `/\w/i` and `/\w/u` do not match U+212A; `/\w/iu` and `/\w/iv` do. `/\W/iu` matches neither U+017F nor `s`.
  - `/\b/i.test("\u212A")` is `false`, `/\b/iu` is `true`. `"a\u212Ab".match(/\b\w+\b/gi)` gives `["a","b"]`; with `giu` it gives the single match `a\u212Ab`.
  - A loop over every code point from U+0080 to U+10FFFF (surrogates skipped) found 2 matched by `/\w/iu`: U+017F and U+212A.
  - Other folds that differ: `/\u2126/iu.test("ω")` (OHM SIGN) is `true`, `false` with `i` alone; `/\u1E9E/iu.test("ß")` is `true`, `false` with `i`; `/ß/iu.test("ss")` is `false`.
- **Caveat:** illustrations; the count of two depends on CaseFolding.txt, which Unicode keeps stable for these entries but could in principle extend.
- **For the post:** a validator written as `/^[a-z0-9_]+$/i` that gains `u` starts accepting ſ (U+017F) and K (U+212A); 2.15 is a library that shipped exactly that.
- **Text:** `scratchpad/regex-lit/A/check/semantics.txt`

### 1.12 Named capture groups (ES2018) add `match.groups`, `\k<name>` and `$<name>`, and stay numbered; `\k` keeps its old meaning in a pattern without named groups and without `u`. VERIFIED (proposal README; finished-proposals; draft RegExpBuiltinExec and Annex B)

- **Citation:** tc39/proposal-regexp-named-groups README at `80c0cbd7` (Stage 4; champions Daniel Ehrenberg (Igalia) and Mathias Bynens (Google)), https://github.com/tc39/proposal-regexp-named-groups ; tc39/proposals `finished-proposals.md` at `c688b97e` (authors Gorkem Yakin, Daniel Ehrenberg; expected publication year 2018); ECMA-262 draft §22.2.7.2 steps 30–32 and B.1.2.9.
- **What it says:**
  - Syntax `(?<name>...)`; results on a `groups` object. "Numbered references to the groups are also created, just as for non-named groups."
  - Replacement strings use `$<name>`; a replacement function gets the groups object as a new last argument, and "Named captures would still participate in numbering, as usual."
  - "The groups object is only created for RegExps with named groups." In the draft, `groups` is a null-prototype object when the regexp contains a `GroupName`, `undefined` otherwise.
  - Without `u`, `/\k<foo>/` matched the literal `k<foo>`; the proposal keeps that unless the pattern contains a named group. The README calls it "a refactoring hazard, although only for code which contained" `\k`. The draft's B.1.2.9 re-parses a non-Unicode pattern with `[+NamedCaptureGroups]` when it contains a `GroupName`.
  - The ES2025 edition's history: ES2018 "also included four new regular expression features: the dotAll flag," "named capture groups, Unicode property escapes, and look-behind assertions."
- **Caveat:** README examples use `u` but the feature works without it (1.13).
- **For the post:** naming a group is safe for every numbered use (`match[2]`, `$2`); removing a group or making it non-capturing is not (1.13). That distinction matters for any rule that suggests named or non-capturing groups.
- **Text:** `scratchpad/regex-lit/A/src/proposal-regexp-named-groups-README.md`, `scratchpad/regex-lit/A/src/tc39-proposals-finished-proposals.md`, `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/text/ecma262-draft-annexb.txt`, `scratchpad/regex-lit/A/text/ecma262-es2025-16.0.txt`

### 1.13 My check: naming a group leaves `$2$1` working; making the first group non-capturing turns `"ba"` into `"$2b"`. Capturing groups in a `split` separator go into the output. VERIFIED (draft §22.2.6.14 and its Note 2); My check (local run)

- **Citation:** ECMA-262 draft §22.2.6.14 RegExp.prototype [ %Symbol.split% ]; Node v24.14.1, 29 Nov 2026, `scratchpad/regex-lit/A/cases/semantics.mjs` (sections "split" and "capture numbering"), output `scratchpad/regex-lit/A/check/semantics.txt`.
- **What it says:**
  - `"ab".replace(/(a)(b)/, "$2$1")` is `"ba"`; `"ab".replace(/(?<first>a)(b)/, "$2$1")` is still `"ba"`, and `"$2$<first>"` also gives `"ba"`; `"ab".replace(/(?:a)(b)/, "$2$1")` is `"$2b"` (`$2` no longer refers to a group and is kept as text). `/(?:a)(b)/.exec("ab")[2]` is `undefined`.
  - A replacement callback on `/(?<first>a)(?<second>b)/` gets 6 arguments, the last being `{"first":"a","second":"b"}`. `"$<first>"` with no named groups stays literal.
  - Spec Note 2: "If the regular expression contains capturing parentheses, then each time a separator is matched" the captures "of the capturing parentheses are spliced into the output array." The steps copy each capture into the result after each substring (step 19.4.9).
  - `"a,b,c".split(/(,)/)` gives `["a",",","b",",","c"]`; `split(/(?:,)/)` and `split(/,/)` give `["a","b","c"]`.
- **Caveat:** small cases; `$<name>` handling of missing names follows `GetSubstitution` (not quoted here).
- **For the post:** the two edits a regex rule might suggest have opposite safety: naming is invisible to numbered references, de-capturing renumbers every later group and changes `split` output.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.14 ES2018's other three: lookbehind accepts any pattern and matches backwards, `s` makes `.` match line terminators, and `\p{…}` exists only with `u` and rejects unknown names. VERIFIED (proposal READMEs; finished-proposals; ES2017 and ES2018 editions)

- **Citation:** tc39/proposal-regexp-lookbehind README at `cae696b4` (authors Gorkem Yakin, Nozomu Katō, Daniel Ehrenberg); tc39/proposal-regexp-dotall-flag README at `aa712307` (author Mathias Bynens); tc39/proposal-regexp-unicode-property-escapes README at `31d9c834` (author Mathias Bynens); `finished-proposals.md` at `c688b97e` (all three: 2018); ECMA-262 9th edition (ES2018), https://262.ecma-international.org/9.0/
- **What it says:**
  - Lookbehind: `(?<=...)` and `(?<!...)`. "All regular expression patterns, even unbounded ones, are allowed as part of lookbehind assertions." Inside one, matching runs right to left, so greedy groups on the right take the most characters.
  - dotAll: `.` "doesn’t match astral characters" without `u` and doesn't match line terminators; "Developers wishing to truly match any character, including these line terminator characters, cannot use" `.` and fall back on "cryptic workarounds like [\s\S] or [^]".
  - Property escapes are "available in regular expressions that have the u flag set"; "The use of an unknown property name or value triggers an early SyntaxError." The supported list "is a superset of what UTS18 RL1.2 requires." On loose matching and aliases: "Strictness is preferred over ambiguity."
  - Edition check: `GroupName`, `(?<=`, `dotAll` and `UnicodePropertyValueExpression` are absent from the ES2017 text and present in ES2018.
- **Caveat:** README status lines are as of their last commits (2018 for lookbehind and dotAll).
- **For the post:** `\p{…}` is the only way to say any letter in JavaScript, and it needs `u`; without it the same text is the literal `p{…}` (1.8). That is the strongest practical reason a codebase moves to `u`.
- **Text:** `scratchpad/regex-lit/A/src/proposal-regexp-lookbehind-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-dotall-flag-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-unicode-property-escapes-README.md`, `scratchpad/regex-lit/A/src/tc39-proposals-finished-proposals.md`

### 1.15 The `d` flag (ES2022) adds start and end indices for every group, and only on request, for performance. VERIFIED (proposal README; finished-proposals; ES2022 edition)

- **Citation:** tc39/proposal-regexp-match-indices README at `bcffbc74` (Stage 4; champion Ron Buckton); `finished-proposals.md` (expected publication year 2022); ECMA-262 13th edition (ES2022), https://262.ecma-international.org/13.0/ ; ES2025 edition history.
- **What it says:**
  - The proposal adds an `indices` array of start/end pairs, with a `groups` property for named groups. "For performance reasons, indices will only be added to the result" "if the d flag is specified."
  - Why `d`: it is in the word "indices", `i` was taken, and `n` means something else in other engines.
  - ES2022 "introduced" "regular expression match indices via the /d flag," (edition history in ES2025). `hasIndices` appears in the ES2022 text.
  - My check: `/a(?<z>b)/d.exec("ab").indices` is `[[0,2],[1,2]]`, `indices.groups.z` is `[1,2]` (`scratchpad/regex-lit/A/check/semantics.txt`).
- **Caveat:** none beyond the usual: the ES2021 edition wasn't opened to confirm absence.
- **For the post:** a feature-history footnote; relevant only if the post covers flag ordering or unused-flag rules.
- **Text:** `scratchpad/regex-lit/A/src/proposal-regexp-match-indices-README.md`, `scratchpad/regex-lit/A/src/tc39-proposals-finished-proposals.md`, `scratchpad/regex-lit/A/text/ecma262-es2025-16.0.txt`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.16 The `v` flag (ES2024) needed a new flag because its class syntax would change patterns that are valid under `u`; under `v`, `( ) [ ] { } / - \ |` must be escaped in a class and doubled punctuation is reserved. VERIFIED (proposal README; draft grammar; finished-proposals); My check (local run)

- **Citation:** tc39/proposal-regexp-v-flag README at `afe5cfb2` (authors Markus Scherer, Mathias Bynens; stage 4 at the 16 May 2023 meeting; merged into the spec 15 Jun 2023 via tc39/ecma262 PR #2418), https://github.com/tc39/proposal-regexp-v-flag ; ECMA-262 draft §22.2.1 (`ClassSetCharacter`, `ClassSetSyntaxCharacter`, `ClassSetReservedDoublePunctuator`, `ClassSetReservedPunctuator`); `finished-proposals.md` (2024); Node run in `scratchpad/regex-lit/A/check/semantics.txt` (section "v flag").
- **What it says:**
  - The constraint: "we don’t want to change behavior of any regular expression pattern" "that currently does not throw an exception." Four options were weighed; a prefix inside `u` patterns was rejected because "Waldemar pointed out that the prefix looks like it should be enough" and people would forget `u`. So "a new flag is the simplest, most user-friendly, and syntactically and semantically cleanest way". "It should imply and build on the u flag."
  - What `v` adds: set difference `[A--B]`, intersection `[A&&B]`, nested classes, `\q{…}` string literals and properties of strings such as `\p{RGI_Emoji}`; "simpler parsing of dashes and square brackets"; improved case-insensitive matching ("The u flag suffers from confusing case-insensitive matching behavior.").
  - What breaks moving from `u` to `v`: "Some previously valid patterns are now errors", a class with an unescaped `(` `)` `[` `{` `}` `/` `-` `|`, or a double punctuator such as `[&&]`, `[!!]`, `[##]`, `[$$]`. The reason: "we are proposing to reserve doubled ASCII punctuation and symbols for future use."
  - Draft grammar: `ClassSetSyntaxCharacter :: one of ( ) [ ] { } / - \ |`; `ClassSetReservedDoublePunctuator :: one of && !! ## $$ %% ** ++ ,, .. :: ;; << == >> ?? @@ ^^ ~~` plus a doubled backtick; under `v` a `ClassSetReservedPunctuator` (`& - ! # % , : ; < = > @ ~` and the backtick) may be escaped. `u` and `v` together are a SyntaxError (draft `ParsePattern`).
  - My check: under `v`, `[(]`, `[)]`, `[{]`, `[}]`, `[/]`, `[-]`, `[a-]`, `[|]` ("Invalid character in character class"), `[[]` ("Unterminated character class"), `[&&]`, `[!!]`, `[##]`, `[$$]`, `[a$$b]` ("Invalid set operation in character class") all fail and are valid under `u`; `[\(]`, `[\[]`, `[\/]`, `[\-]`, `[a&&b]`, `[!]`, `[#]` pass. `[a-z--[aeiou]]` fails and `[[a-z]--[aeiou]]` works. `new RegExp("a", "uv")` throws.
  - My check: `"👩🏽‍🚀".match(/\p{RGI_Emoji}/gv)` returns the whole four-code-point sequence; `"👩🏽‍🚀".match(/\p{Emoji}/gu)` returns three separate code points.
- **Caveat:** the README's case-insensitivity point links to the v8.dev explainer, which I didn't open (Vendor, Google).
- **For the post:** moving `u` to `v` is a second migration with its own breakages, mostly unescaped `-` and `/` in classes; and `v` is the first mode where a regex can match a whole emoji sequence as one unit.
- **Text:** `scratchpad/regex-lit/A/src/proposal-regexp-v-flag-README.md`, `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/src/tc39-proposals-finished-proposals.md`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.17 ES2025 added duplicate named groups (in different alternatives only), inline modifiers `(?i:…)` and `RegExp.escape`; the `x` flag is still Stage 1. VERIFIED (proposal READMEs; finished-proposals; stage lists; ES2024 and ES2025 editions); My check (local run)

- **Citation:** tc39/proposal-duplicate-named-capturing-groups README at `32323f5d` (Kevin Gibbons; spec PR tc39/ecma262 #2721); tc39/proposal-regexp-modifiers README at `99385a23` (Ron Buckton); tc39/proposal-regex-escaping README at `f578e937` (champions Jordan Harband, Kevin Gibbons); tc39/proposal-regexp-x-mode README at `a0842a48` (Ron Buckton); tc39/proposals at `c688b97e`: `finished-proposals.md`, `README.md` (Stage 3 table), `stage-1-proposals.md`; ECMA-262 15th (ES2024) and 16th (ES2025) editions.
- **What it says:**
  - Duplicate names: previously "named capturing groups in a regex need to be unique"; now "this proposal only allow you to re-use names when they occur" "in different | alternatives" (sic), so at most one group with a name can participate. Stage 4 at the April 2024 meeting; finished-proposals gives 2025.
  - Modifiers: "Modifiers allow you to change the currently active RegExp flags within a subexpression." in the form `(?ims-ims:…)`; "Certain flags cannot be modified mid-expression." "These currently include g (global), y (sticky), u (unicode), and d (hasIndices)." The unbounded `(?i)` form was dropped in December 2021. Finished-proposals: 2025.
  - `RegExp.escape`: building a regex from user text naively "would match . against any character rather than matching it against a dot." The README's examples escape a leading letter as `\x54` and spaces as `\x20`; "we now escape anything that could possible cause a 'context escape'." (sic). Finished-proposals: 2025.
  - The ES2025 history says the edition "added the RegExp.escape method for escaping a string" and "added syntax for enabling and disabling modifier flags inline within regular expressions;". It doesn't mention duplicate names, but the ES2025 text has `MightBothParticipate` (the duplicate-name rule) and the ES2024 text doesn't; `RegularExpressionModifiers` and `RegExp.escape` likewise appear first in ES2025.
  - `x` flag: README status "Stage: 1"; "The extended mode (x) flag treats unescaped whitespace characters as insignificant,". Still listed in `stage-1-proposals.md` (as "RegExp Extended Mode and Comments") in October 2026, with `\R` escape and atomic operators. Two regex proposals sit at Stage 3: "Legacy RegExp features in JavaScript" and "RegExp Buffer Boundaries" (`\A`, `\z`, `\Z`).
  - My check (Node 24.14.1): duplicate names across alternatives work (`"12-2024"` gives `groups.y` `"2024"`), duplicate names in one alternative throw "Duplicate capture group name"; `(?i:a)b` matches `Ab` but not `AB`; `RegExp.escape("a.b*c")` is `\x61\.b\*c`; `new RegExp("a b", "x")` throws "Invalid flags supplied to RegExp constructor 'x'".
- **Caveat:** stage tables change; quote them with the commit date.
- **For the post:** `RegExp.escape` is the standard answer to the escaping helpers in 2.12–2.13, and it is designed to be safe under `u` and `v` (it escapes with `\x` rather than identity escapes). There is no comment syntax yet.
- **Text:** `scratchpad/regex-lit/A/src/proposal-duplicate-named-capturing-groups-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-modifiers-README.md`, `scratchpad/regex-lit/A/src/proposal-regex-escaping-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-x-mode-README.md`, `scratchpad/regex-lit/A/src/tc39-proposals-finished-proposals.md`, `scratchpad/regex-lit/A/src/tc39-proposals-README.md`, `scratchpad/regex-lit/A/src/tc39-proposals-stage-1-proposals.md`, `scratchpad/regex-lit/A/text/ecma262-es2025-16.0.txt`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.18 A `g` or `y` regex carries `lastIndex` between calls, so a shared one alternates `true` and `false` on the same input; `match`, `replace`, `search`, `split` and `matchAll` each treat it differently. VERIFIED (draft §22.2.7.2, §22.2.6.8–22.2.6.16, §22.1.3.14); My check (local run)

- **Citation:** ECMA-262 draft (29 Nov 2026) §22.2.7.2 RegExpBuiltinExec; §22.2.6.8 [ %Symbol.match% ], §22.2.6.9 [ %Symbol.matchAll% ], §22.2.6.11 [ %Symbol.replace% ], §22.2.6.12 [ %Symbol.search% ], §22.2.6.14 [ %Symbol.split% ], §22.2.6.16 test; §22.1.3.14 String.prototype.matchAll. Node v24.14.1, `scratchpad/regex-lit/A/cases/semantics.mjs` (section "stateful lastIndex"), output `scratchpad/regex-lit/A/check/semantics.txt`.
- **What it says:**
  - RegExpBuiltinExec reads `lastIndex` first; "If global is false and sticky is false, set lastIndex to 0." On a failed match past the end, or a sticky failure, it sets `lastIndex` to 0; on success with `g` or `y` it writes the match end back. `test` is just `RegExpExec` returning true or false.
  - `match` with `g` sets `lastIndex` to 0 before looping; without `g` it is one `RegExpExec`. `replace` with `g` sets it to 0. `search` saves and restores it: "The 'lastIndex' and 'global' properties of this RegExp object are ignored" "The 'lastIndex' property is left unchanged." `split` works on a new splitter built with `y` added, "ignoring its 'global', 'lastIndex', and 'sticky' properties". `matchAll` builds a new matcher, copies `lastIndex` into it, and "is designed to typically act without mutating its inputs." `String.prototype.matchAll` and `replaceAll` throw a TypeError for a regex without `g`.
  - My check: `const re = /x/g;` then `re.test("x")` is `true` (`lastIndex` 1), again `false` (`lastIndex` 0), a third time `true`. `["x","x","x","x"].map((s) => re.test(s))` gives `[true,false,true,false]`; the same with `/x/g` written inside the callback gives four `true`s, and a module-scope `/x/` without `g` gives four `true`s.
  - My check: `/x/y` on `"xx"` three times gives `[true,true,false]`. With `lastIndex` preset to 2: `"aaa".match(g2)` returns three matches and leaves 0; `matchAll` yields 1 match (it starts at 2) and leaves 2; `replace` replaces all and leaves 0; `search` returns 1 and leaves 2; `split` ignores and leaves 2; `exec` starts at index 2.
- **Caveat:** the `y` flag (ES2015) is in the same steps; `d` doesn't affect state.
- **For the post:** hoisting the regex to module scope is a safe refactor only without `g` and `y`, or when the code only calls `match`, `replace`, `split`, `matchAll` or `search`. Biome's own hoisting rule skips `g` and `y` for this reason (see Notes for Hayden).
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.19 In ES3 a regex literal was one object created at parse time and shared by every evaluation; ES5 made each evaluation create a new object and listed it as an incompatibility. VERIFIED (ECMA-262 3rd edition PDF §7.8.5; 5.1 §7.8.5 and Annex E); My check (local run)

- **Citation:** Ecma International, _ECMAScript Language Specification_, ECMA-262 3rd edition (December 1999), §7.8.5 Regular Expression Literals, https://www.ecma-international.org/wp-content/uploads/ECMA-262_3rd_edition_december_1999.pdf ; ECMA-262 5.1 edition (June 2011), §7.8.5 and Annex E, https://262.ecma-international.org/5.1/ ; Node run in `scratchpad/regex-lit/A/check/semantics.txt` (section "a literal is a new object").
- **What it says:**
  - ES3: a literal is "converted to a RegExp object (section 15.10) when it is scanned." "The object is created before evaluation of the containing program or function begins." "Evaluation of the literal produces a reference to that object;" "it does not create a new object."
  - ES5.1 §7.8.5: "each time the literal is evaluated, a new object is created" as if by `new RegExp(Pattern, Flags)`.
  - ES5.1 Annex E (changes that introduce incompatibilities with ES3): "Regular expression literals now return a unique object each time the literal is evaluated." "This change is detectable by any programs that test the object identity" "of such literal values or that are sensitive to the shared side effects."
  - My check: with `const make = () => /a/g;`, `make() === make()` is `false`. A `/a/g` literal inside a loop body tested on `"a"` three times gives `[true,true,true]`; the same literal hoisted above the loop gives `[true,false,true]`.
- **Caveat:** the "shared side effects" in ES3 were exactly `lastIndex` (1.18).
- **For the post:** the history behind the hoisting question: ES3 already had shared literals and their `lastIndex` surprises; ES5 removed them, and hoisting a `g` regex by hand brings them back.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-es3.txt`, `scratchpad/regex-lit/A/text/ecma262-es5.1.txt`, `scratchpad/regex-lit/A/check/semantics.txt`

### 1.20 V8's Irregexp (2009) replaced a PCRE-derived engine and compiles each regex to native code that backtracks; its authors already named backtracking-free techniques as hard for JavaScript. VERIFIED (blog post); Vendor (Google)

- **Citation:** Erik Corry, Christian Plesner Hansen and Lasse Reichstein Holst Nielsen, _Irregexp, Google Chrome's New Regexp Implementation_, Chromium Blog, 4 Feb 2009. https://blog.chromium.org/2009/02/irregexp-google-chromes-new-regexp.html
- **What it says:**
  - Irregexp is "a completely new implementation of regular expressions (regexps) in the V8 JavaScript engine", shipped in the Chrome 2.0.160.0 dev channel.
  - "Our previous implementation was based on the widely used PCRE library", in the form WebKit adapted (JSCRE).
  - Irregexp "first converts a regexp into an intermediate automaton representation."
  - "After optimization we generate native machine code which uses backtracking".
  - "There are techniques to avoid backtracking altogether" "but the nature of regexps in JavaScript makes it difficult to apply them".
- **Caveat:** a launch post; no worst-case discussion.
- **For the post:** the origin of the engine Node and Chrome still run by default: a backtracking matcher by design, chosen for speed on web regexes.
- **Text:** `scratchpad/regex-lit/B/text/chromium-blog-2009-irregexp.txt`

### 1.21 Since V8 7.9 (Chrome 79, 2019), a regex is interpreted as bytecode on its first run and compiled to native code on the next; Node 24 ships that default. VERIFIED (V8 blog; Node's option list; V8 source); Vendor (Google)

- **Citation:** Patrick Thier and Ana Peško, _Improving V8 regular expressions_, V8 blog, 4 Oct 2019, https://v8.dev/blog/regexp-tier-up ; `node --v8-options` on Node v24.14.1; `src/objects/js-regexp.{h,cc}` and `src/flags/flag-definitions.h` at V8 `13.6.233.17`.
- **What it says:**
  - Before: "V8 compiles regular expressions to native code upon the first execution."
  - After: "we interpret the regular expression once, and then tier up." "Starting with V8 v7.9 (Chrome 79) we tier up regular expressions".
  - The result: "we’ve reduced V8’s heap code size between 4 and 7% on real sites". Long subjects skip the interpreter: "we’ve added a heuristic that eagerly tiers-up for these strings." The source sets that at 1,000 characters (`kTierUpForSubjectLengthValue = 1000`).
  - Node v24.14.1 lists `--regexp-tier-up` on and `--regexp-tier-up-ticks=1` (`B/check/node-v8-options-regexp.txt`).
  - In the source the tick counter lives on `IrRegExpData` (`ticks_until_tier_up`), the compiled data that regex objects with the same source share (3.17), not on each `JSRegExp` object.
- **Caveat:** the post's memory figures are from Facebook, Reddit, Twitter and Tumblr browsing stories, measured by V8.
- **For the post:** a regex that runs twice is native code either way, which matters for the hoisting question (3.17–3.18).
- **Text:** `scratchpad/regex-lit/B/text/v8-regexp-tier-up.txt`, `scratchpad/regex-lit/B/check/node-v8-options-regexp.txt`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_objects_js-regexp.h`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_objects_js-regexp.cc`

### 1.22 V8 has had a linear-time engine since 8.8 (2021), behind two flags that are still off by default in Node 24; with them on, `/(a+)+$/` goes from seconds to under a millisecond. VERIFIED (V8 blog, Node option list, V8 source); My check (local run); Vendor (Google)

- **Citation:** Martin Bidlingmaier, _An additional non-backtracking RegExp engine_, V8 blog, 11 Jan 2021, https://v8.dev/blog/non-backtracking-regexp ; `node --v8-options` (v24.14.1); `include/v8-regexp.h` and `src/flags/flag-definitions.h` at V8 `13.6.233.17`.
- **What it says:**
  - "Starting with v8.8, V8 ships with a new experimental non-backtracking RegExp engine", "which guarantees execution in linear time" "with respect to the size of the subject string."
  - `--enable-experimental-regexp-engine` makes V8 accept the non-standard `l` flag; such a regex runs only on the new engine, and one the engine can't handle throws at construction. The fallback flag switches to the new engine after 50,000 backtracks (`--regexp-backtracks-before-fallback`).
  - The fallback applies only if the regex has no backreferences, no lookarounds, no large or deeply nested counted repetition, and neither the `u` nor the `i` flag.
  - Why it stays experimental: "Irregexp is orders of magnitude faster than the new engine on most common patterns."
  - On the old engine, `/(a*)*b/.exec('a'.repeat(100))` "does not finish within our lifetimes if executed by Irregexp."
  - The limits are structural: "backreferences, lookahead and lookbehind cannot be supported without major changes". The engine follows RE2 and Rust's regex crate (1.26).
  - Node v24.14.1 lists both flags, default off: one is to "recognize regexps with 'l' flag, run them on experimental engine", the other to "fall back to a breadth-first regexp engine on excessive backtracking". V8's public header: `kLinear` regexes are "guaranteed to be executed in asymptotic linear time".
  - My check (`B/cases/engine-flags.mjs`, `B/check/engine-flags-run.txt`): `/(a+)+$/` on `"a"*n + "!"` took 71, 227, 874 and 3,470 ms for n = 20, 24, 26, 28 (about ×4 per two characters). With `--enable-experimental-regexp-engine-on-excessive-backtracks`: 1.17, 0.26, 0.21, 0.21 ms. With `l`: under 0.3 ms. Without the flag, `new RegExp("(a+)+$", "l")` throws "Invalid flags supplied to RegExp constructor 'l'"; with it, `/(a)\1/l` and `/(?=a)a/l` throw "Cannot be executed in linear time".
- **Caveat:** the blog spells the fallback flag `--enable-experimental-regexp_engine-on-excessive-backtracks`, with one underscore; Node's list has the hyphenated name. I didn't check Chrome's or Deno's defaults. Timings are single runs on one machine.
- **For the post:** the fix for catastrophic backtracking exists inside V8 today, but no JavaScript program gets it unless whoever starts the process passes a V8 flag. By default the engine doesn't protect you, so the regex itself has to be safe.
- **Text:** `scratchpad/regex-lit/B/text/v8-non-backtracking-regexp.txt`, `scratchpad/regex-lit/B/check/node-v8-options-regexp.txt`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/include_v8-regexp.h`, `scratchpad/regex-lit/B/check/engine-flags-run.txt`

### 1.23 V8's C++ API can cap backtracking per regex and fail the match, but JavaScript code has no way to ask for it. VERIFIED (V8 source at `13.6.233.17`); Vendor (Google)

- **Citation:** `include/v8-regexp.h`, `src/regexp/regexp.cc` and `src/objects/js-regexp.h` at V8 `13.6.233.17`, https://github.com/v8/v8/blob/13.6.233.17/include/v8-regexp.h
- **What it says:**
  - `RegExp::NewWithBacktrackLimit`: "Like New, but additionally specifies a backtrack limit." If the "backtracks done in one Exec call hits the limit," "a match failure is immediately returned."
  - A limit of 0 means none (`kNoBacktrackLimit = 0`). `RegExp::Compile` skips the compilation cache for limited regexes: "Caching is based only on the pattern and flags," and limited code differs.
- **Caveat:** an embedder API. ECMA-262 has no timeout or step limit, and `node --v8-options` lists no per-regex limit, only the fallback threshold (1.22). I didn't check whether Chrome or Node use the API internally.
- **For the post:** a silent failed match is what a cap gives you; compare JavaScriptCore, which does it for every regex (1.24).
- **Text:** `scratchpad/regex-lit/B/src/v8-13.6.233.17/include_v8-regexp.h`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_regexp_regexp.cc`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_objects_js-regexp.h`

### 1.24 JavaScriptCore's YARR (2009) is a backtracking engine with a hard step limit; when it hits the limit it reports no match, so a correct answer can come back wrong. VERIFIED (WebKit bugs, wiki notes, source and commit); My check (local run, Bun); Vendor (Apple)

- **Citation:** WebKit bug 25165, _First step towards replacing PCRE and completing regular expression JIT_, Gavin Barraclough, 13 Apr 2009, https://bugs.webkit.org/show_bug.cgi?id=25165 ; WebKit wiki, _JSCRegExpProcessingAndJSCGoals_ (notes of a talk by Michael Saboff, undated), https://trac.webkit.org/wiki/JSCRegExpProcessingAndJSCGoals ; WebKit bug 200190, 26 Jul 2019, https://bugs.webkit.org/show_bug.cgi?id=200190 ; `Source/JavaScriptCore/yarr/Yarr.h` and `YarrInterpreter.cpp` at WebKit `2c035c66`; commit `d3096280` (Daniel Liu, 23 Jan 2025), _Increase Yarr matchLimit_; oven-sh/WebKit `d6375c72` `yarr/Yarr.h`.
- **What it says:**
  - 2009: "Land a new regex interpreter, YARR (yet another regex runtime)." It was "a more correct implementation of the ECMA regex language" than the PCRE port.
  - Wiki notes: "Uses backtracking algorithm (not DFA based)", partly "because JS regular expressions are irregular".
  - `Yarr.h` limits "recursive" match calls to "avoid spending exponential time on complex regular expressions." (`matchLimit = 100'000'000`). The 2025 commit raised it from 1,000,000: "The current limit of 1 million was set in 2010 for PCRE compatibility."
  - In the interpreter, hitting the limit returns `ErrorHitLimit` from the match loop, and `interpret()` then returns the unset offset, that is, no match. The JIT's exit for the limit returns `JSRegExpResult::ErrorNoMatch` (`generateJITFailReturn` in `YarrJIT.cpp`).
  - 2019, Michael Saboff on a wrong `search` result: "The JSC regex engine is a backtracking matcher that can execute in polynomial time". "The engine has a loop limit that will fail if a match isn't" "found after 1,000,000 iterations." "We consider this a bug and are working on a resolution."
  - My check (`B/cases/engine-limit.mjs`, `engine-compare.mjs`): `/(a+)+!b|a+!/.exec("a"*28 + "!")` returned a 29-character match in Node (1,472 ms) and `null` in Bun 1.4.5 (619 ms); n = 26 matched in both. `/(a+)+$/` in Bun stops growing at about 390 ms from n = 26 to n = 40, while Node reached 14 s at n = 30. Bug 200190's own case now returns 0 in both.
- **Caveat:** Bun runs Oven's WebKit fork, whose `Yarr.h` has the same limit; Safari wasn't run. The limit counts match calls, not wall time, so how long it takes to hit varies.
- **For the post:** the three JavaScript engines all backtrack (V8 and SpiderMonkey share Irregexp, 1.25). JavaScriptCore's guard swaps a hang for a wrong answer, which is its own kind of bug for a validator.
- **Text:** `scratchpad/regex-lit/B/text/webkit-bug-25165.txt`, `scratchpad/regex-lit/B/text/webkit-wiki-JSCRegExpProcessingAndJSCGoals.txt`, `scratchpad/regex-lit/B/text/webkit-bug-200190.txt`, `scratchpad/regex-lit/B/src/webkit/Yarr.h`, `scratchpad/regex-lit/B/src/webkit/YarrInterpreter.cpp`, `scratchpad/regex-lit/B/src/webkit/YarrJIT.cpp`, `scratchpad/regex-lit/B/src/webkit/commit-d30962803b.json`, `scratchpad/regex-lit/B/src/webkit/oven-d6375c72-Yarr.h`, `scratchpad/regex-lit/B/check/engine-limit-run.txt`, `scratchpad/regex-lit/B/check/engine-compare-run.txt`

### 1.25 SpiderMonkey moved from YARR to a fork of Irregexp in 2014, then in 2020 (Firefox 78) to V8's own Irregexp through a shim, so two of the three engines share one backtracking matcher. VERIFIED (Mozilla Hacks post); Vendor (Mozilla)

- **Citation:** Iain Ireland, _A New RegExp Engine in SpiderMonkey_, Mozilla Hacks, 4 Jun 2020, https://hacks.mozilla.org/2020/06/a-new-regexp-engine-in-spidermonkey/
- **What it says:**
  - "In 2014, we took advantage of this flexibility" "to replace YARR (our previous RegExp engine)" "with a forked copy of Irregexp, the engine used in V8."
  - The fork fell behind on ES2018 features. Now "SpiderMonkey is using the very latest version of Irregexp, imported from the V8 repository," with a shim layer in between.
  - "Both SpiderMonkey and V8 interpret RegExps on first use," "then tier up to compiling them later." "The new engine is available in Firefox 78,".
  - In the comments, on why not Rust's regex crate: it "can’t handle some features of regexps, like backreferences and lookaround."
- **Caveat:** the post doesn't discuss worst-case time or whether SpiderMonkey exposes V8's linear engine.
- **For the post:** the lead said SpiderMonkey switched to Irregexp in 2020; it switched in 2014 and moved to upstream Irregexp in 2020. What a ReDoS lint rule assumes holds in all three engines: the default matcher backtracks.
- **Text:** `scratchpad/regex-lit/B/text/mozilla-hacks-2020-new-regexp-engine.txt`

### 1.26 Russ Cox's 2007 article is the standard account of backtracking against automata: a Thompson-style matcher has no pathological regexes, and only backreferences force the slow path. VERIFIED (the four articles)

- **Citation:** Russ Cox, _Regular Expression Matching Can Be Simple And Fast (but is slow in Java, Perl, PHP, Python, Ruby, ...)_, January 2007, https://swtch.com/~rsc/regexp/regexp1.html ; follow-ups _Regular Expression Matching: the Virtual Machine Approach_ (December 2009, regexp2.html), _Regular Expression Matching in the Wild_ (March 2010, regexp3.html), _Regular Expression Matching with a Trigram Index_ (January 2012, regexp4.html).
- **What it says:**
  - On `a?ⁿaⁿ` against `aⁿ`: "Perl requires over sixty seconds to match a 29-character string." and "the Thompson NFA implementation is a million times faster than Perl".
  - "there are no regular expressions that are pathological for the Thompson NFA implementation."
  - Thompson's simulation is O(mn) for a pattern of length m and text of length n.
  - Backreferences: "no one knows how to implement regular expressions with backreferences efficiently," and "the problem is NP-complete,".
  - On Perl's memoized backtracking: "Memoization does not completely solve the problem, though:" it costs memory of about text size times pattern size.
  - 2010: PCRE was dropped for Google Code Search because "it is easy to make searches take exponential time or arbitrary stack depth." RE2 "guarantees linear time execution and a fixed stack footprint." "RE2 disallows PCRE features that cannot be implemented efficiently using automata."
- **Caveat:** an engineer's essays, not peer-reviewed; the 2007 timings are for engines of that year. The article doesn't mention JavaScript engines.
- **For the post:** the clearest source for why ReDoS is an engine property. V8's linear engine cites this series (1.22), and Cloudflare's write-up retells it (3.5).
- **Text:** `scratchpad/regex-lit/B/text/rsc-regexp1.txt`, `scratchpad/regex-lit/B/text/rsc-regexp3.txt`

### 1.27 Thompson's 1968 CACM paper compiled a regular expression into IBM 7094 code that searches text in one pass. VERIFIED (metadata + abstract)

- **Citation:** Ken Thompson, _Programming Techniques: Regular expression search algorithm_, Communications of the ACM 11(6):419–422, June 1968. https://doi.org/10.1145/363347.363387
- **What it says (abstract, from Crossref):** "A method for locating specific character strings embedded in character text is described". The compiler takes a regular expression and "produces an IBM 7094 program as object language."
- **Secondary, for context:** Cloudflare's 2019 write-up (3.5) notes "Thompson’s paper doesn’t actually talk about NFA," and Cox's 2007 article says the same of the first constructions (1.26).
- **Caveat:** ACM's PDF is listed as open access, but dl.acm.org refused automated fetches, so the full text wasn't read. Don't quote the paper beyond its abstract.
- **For the post:** the linear-time method was published in 1968, 41 years before V8 shipped Irregexp, a backtracking engine (1.20).
- **Text:** `scratchpad/regex-lit/B/src/crossref-thompson-1968.json`, `scratchpad/regex-lit/B/text/cloudflare-2019-07-02-outage.txt`

### 1.28 Davis, Servant and Lee (IEEE S&P 2021) showed memoization can make a backtracking engine linear for most regexes at modest memory, and found that no engine had adopted a real defense. VERIFIED (full text); VERIFIED (metadata + abstract) for the 2026 follow-up

- **Citation:** James C. Davis, Francisco Servant and Dongyoon Lee, _Using Selective Memoization to Defeat Regular Expression Denial of Service (ReDoS)_, 2021 IEEE Symposium on Security and Privacy, DOI 10.1109/SP40001.2021.00032 (Crossref); author copy https://www3.cs.stonybrook.edu/~dongyoon/papers/SP-21-Memoization.pdf . Follow-up: Martin Berglund, Brink van der Merwe and Iain le Roux, _Selective Memoization for Efficient Backtracking Regular Expression Matching_, NCMA 2026, EPTCS 446:1–17, arXiv 2606.26678.
- **What it says:**
  - "Full memoization is sound and compatible, but its space costs are too high." "No effective ReDoS defense has been adopted in practice."
  - Selective memoization helps "by an order of magnitude for the median regex," and run-length encoding "further lowers the space cost to constant for 90% of regexes."
  - Corpus: "It contains 537,806 regexes from 193,524 software projects." with 51,224 super-linear regexes. The prototype, built on Cox's backtracking engine, handles 454,060 (84%) of them, including 48,505 (95%) of the super-linear ones.
  - Existing defenses: .NET has a time cap; PHP and Perl count steps; Perl has had an undocumented "superlinear cache" since 1999.
  - Engine maintainers: "we corresponded with maintainers of four backtracking regex engines." "All indicated interest in our technique." But "most lacked confidence in their benchmark suites to assess performance impacts." and "some maintainers also stated that an optimized backtracking engine outperforms" Thompson-style engines in common cases.
  - The 2026 follow-up proposes picking memoized states by "a minimum feedback vertex set of an automaton."
- **Method:** prototype memoizing engine, evaluated on the Davis et al. polyglot corpus with the corpus's attack inputs.
- **Caveat:** the prototype isn't a JavaScript engine. Lookarounds and backreferences get weaker guarantees (backreferences stay parameterized).
- **For the post:** the research that Ruby adopted a year later (1.29). The maintainers' worry about common-case speed is the same reason V8 gives for keeping its linear engine behind a flag (1.22).
- **Text:** `scratchpad/regex-lit/B/text/davis-2021-sp-memoization.txt`, `scratchpad/regex-lit/B/text/arxiv-2606.26678-abs.txt`, `scratchpad/regex-lit/B/src/crossref-search-davis-2021.json`

### 1.29 Two engines shipped a defense in 2022: Ruby 3.2 memoizes by default (citing Davis et al.), and .NET 7 added an opt-in non-backtracking mode. VERIFIED (release notes, feature ticket, vendor docs); Vendor (Microsoft) for .NET

- **Citation:** Ruby, _Ruby 3.2.0 Released_, 25 Dec 2022, https://www.ruby-lang.org/en/news/2022/12/25/ruby-3-2-0-released/ ; `NEWS.md` at `v3_2_0`; Ruby Feature #19104, _Introduce the cache-based optimization for Regexp matching_, https://bugs.ruby-lang.org/issues/19104 ; Stephen Toub, _Regular Expression Improvements in .NET 7_, .NET Blog, 12 May 2022, https://devblogs.microsoft.com/dotnet/regular-expression-improvements-in-dotnet-7/ ; Microsoft Learn, _Regular expression options_, https://learn.microsoft.com/en-us/dotnet/standard/base-types/regular-expression-options
- **What it says:**
  - Ruby: "Regexp’s matching algorithm has been greatly improved by using a memoization technique." The example: "This match takes 10 sec. in Ruby 3.1, and 0.003 sec. in Ruby 3.2". Most matching "(about 90% in our experiments)" can now "be completed in linear time." NEWS: "Many (but not all) Regexp matching is now in linear time," plus `Regexp.timeout=` and `Regexp.linear_time?`.
  - Feature #19104 (filed by make_now_just, Hiroya Fujinami) cites Davis, Servant and Lee 2021 as its basis. With look-around, backreferences, atomic groups or large counted repetition, "the optimization is not applied." Across the standard library, WEBrick and Rails, 118 of 1,506 regexes (7.84%) couldn't be optimized.
  - .NET 7: "using the new RegexOptions.NonBacktracking options flag," "grounded in the Symbolic Regex Matcher work from Microsoft Research (MSR)." It "doesn’t support everything the other built-in engines support": no backreferences, lookarounds, atomic groups, balancing groups, conditionals or `\G`. And "the goal of NonBacktracking is not to be always faster than the backtracking engines." The docs: it "guarantees linear-time processing in the length of the input."
- **Caveat:** neither is JavaScript; they show what an engine-level fix looks like and what it leaves out. The SoK (3.6) found exponential cases still pass Ruby's defense in its sample.
- **For the post:** Ruby made the defense the default; .NET and V8 made it opt-in. The features each one leaves out are the same ones Cox named (1.26).
- **Text:** `scratchpad/regex-lit/B/text/ruby-3.2.0-released.txt`, `scratchpad/regex-lit/B/text/ruby-v3_2_0-NEWS.md`, `scratchpad/regex-lit/B/text/ruby-bug-19104.txt`, `scratchpad/regex-lit/B/text/dotnet7-regex-improvements.txt`, `scratchpad/regex-lit/B/text/learn-dotnet-regex-options.txt`

---

## 2. Unicode in practice

2.1–2.2 are UTS #18 and how far JavaScript meets it. 2.3–2.4 are grapheme clusters and what a code-point regex still splits. 2.5 is what ESLint's `no-misleading-character-class` detects. 2.6–2.16 are single reports from real projects: 2.6–2.9 a regex that wasn't Unicode-aware, 2.10–2.14 adding `u` made a pattern throw, 2.15–2.16 adding `u` changed what `i` matched. Every report is ANECDOTAL.

### 2.1 UTS #18 defines two levels of Unicode regex support (a third was retracted): Level 1 is code points, properties, set operations, simple case folding and line boundaries; Level 2 adds grapheme clusters, canonical equivalence and default word boundaries. VERIFIED (UTS #18 revision 25)

- **Citation:** Mark Davis (editor), _Unicode Technical Standard #18: Unicode Regular Expressions_, Version 25, 2025-01-16, https://www.unicode.org/reports/tr18/tr18-25.html (latest https://www.unicode.org/reports/tr18/)
- **What it says:**
  - "Version 25". Contents: "1 Basic Unicode Support: Level 1", "2 Extended Unicode Support: Level 2", "3 Tailored Support: Level 3 (Retracted)".
  - "Level 1 is the minimally useful level of support for Unicode." "All regex implementations dealing with Unicode should be at least at Level 1."
  - Level 1 (C1): RL1.1 Hex Notation, RL1.2 Properties, RL1.2a Compatibility Properties, RL1.3 Subtraction and Intersection, RL1.4 Simple Word Boundaries, RL1.5 Simple Loose Matches, RL1.6 Line Boundaries, RL1.7 Supplementary Code Points.
  - Level 2 (C2): RL2.1 Canonical Equivalents, RL2.2 Extended Grapheme Clusters and Character Classes with Strings, RL2.3 Default Word Boundaries, RL2.4 Default Case Conversion, RL2.5 Name Properties, RL2.6 Wildcards in Property Values, RL2.7 Full Properties. At Level 2 "the regular expression engine also accounts for extended grapheme clusters".
  - RL1.7: "a sequence consisting of a leading surrogate followed by a trailing surrogate" "shall be handled as a single code point in matching."
  - RL1.4: "The class of <word_character> includes all the Alphabetic values" plus decimals and the joiners. RL1.6: an implementation "shall recognize not only CRLF, LF, CR, but also NEL (U+0085)," and U+2028, U+2029. RL1.5: "at Level 1 only simple case matches are necessary."
  - RL2.2: "an implementation shall provide a mechanism for matching against an arbitrary extended grapheme cluster," with the example that "an implementation could interpret \X as matching any extended grapheme cluster,". It also defines the `\q{…}` syntax for strings in classes.
  - Conformance can be partial: an implementation "may claim conformance to Level 1, except for Subtraction and Intersection."
- **Caveat:** the UTS is revised with each Unicode version; cite revision 25. The acknowledgments credit Andy Heninger as long-time co-editor.
- **For the post:** the yardstick for being Unicode-aware: JavaScript's `u` flag is about RL1.7, and most of the rest of Level 1 needs `\p` or `v`.
- **Text:** `scratchpad/regex-lit/A/text/uts18.txt`, `scratchpad/regex-lit/A/src/uts18.html`

### 2.2 The spec and the proposals claim RL1.2 (and point to UTS #18 for set operations and `\q`); by my reading of the standard and my runs, JavaScript with `v` meets most of Level 1 but not RL1.4 or RL1.6, and none of Level 2's grapheme or canonical-equivalence requirements. VERIFIED (draft §22.2.2.9.7 notes; property escapes and v-flag READMEs; UTS #18); My check (local run)

- **Citation:** ECMA-262 draft, §22.2.2.9.7 UnicodeMatchProperty and its notes (Tables 65–67); tc39/proposal-regexp-unicode-property-escapes README; tc39/proposal-regexp-v-flag README; UTS #18 revision 25; Node v24.14.1 runs `scratchpad/regex-lit/A/cases/graphemes.mjs` → `scratchpad/regex-lit/A/check/graphemes.txt`, and `semantics.txt`.
- **What it says (sources):**
  - Draft: "The listed properties form a superset of what UTS18 RL1.2 requires." and "To ensure interoperability, implementations must not support any other property names or aliases."
  - The property escapes README says the same: the list "is a superset of what UTS18 RL1.2 requires."
  - The v-flag README motivates set operations with "the recommendation to support set operations in" UTS #18, and reserves doubled punctuation so a later proposal could add `~~` for symmetric difference "as suggested in" UTS #18. UTS #18's §2.2.1 uses the same `\q{…}` notation that `v` adopted.
- **What my runs show, requirement by requirement (my reading, no source states this as a conformance claim):**
  - RL1.1 hex notation: `\u{…}` only with `u` or `v`. RL1.7: only with `u` or `v` (1.8).
  - RL1.2: `\p{…}` with `u` or `v` (1.14). RL1.3: `--` and `&&` only with `v` (1.16).
  - RL1.4: not met. `\w` and `\b` stay ASCII-only even with `u`: `"café naïve".match(/\b\w+\b/gu)` gives `["caf","na","ve"]`, while `/^\p{L}+$/u.test("café")` is `true`.
  - RL1.5: simple folding with `u` (σ, ς and Σ all match under `iu`; ß doesn't match `ss`). Without `u`, the `toUppercase` rule of 1.9.
  - RL1.6: not met. `.` excludes LF, CR, U+2028 and U+2029 but matches NEL, VT and FF; `"a\r\nb".split(/^/m)` puts a line start between CR and LF (`["a\r","\n","b"]`), which UTS #18 says shouldn't happen.
  - RL2.1 canonical equivalence: not met. A decomposed `e` + U+0301 doesn't match `/^\u00E9$/u`; `normalize("NFC")` first does.
  - RL2.2: `\X` and `\b{g}` don't exist; `v` supplies the half about character classes with strings (`\q{…}`, properties of strings). RL2.3 default word boundaries: no `\b{w}`.
- **Caveat:** the requirement-by-requirement column is my reading of UTS #18 against my runs, not a published assessment; I found no TC39 or Unicode document that states JavaScript's level. Tag it as such in the post.
- **For the post:** adding `u` gets you Level 1's code-point basics; the rest of Level 1 needs deliberate `\p` or `v`, and nothing in the regex language gives you user-perceived characters.
- **Text:** `scratchpad/regex-lit/A/text/ecma262-draft-text-processing.txt`, `scratchpad/regex-lit/A/src/proposal-regexp-unicode-property-escapes-README.md`, `scratchpad/regex-lit/A/src/proposal-regexp-v-flag-README.md`, `scratchpad/regex-lit/A/text/uts18.txt`, `scratchpad/regex-lit/A/check/graphemes.txt`

### 2.3 A user-perceived character is an extended grapheme cluster (UAX #29); JavaScript has no regex for it and offers `Intl.Segmenter` (ECMA-402, 2022) instead, whose boundaries are implementation-dependent. VERIFIED (UAX #29 revision 49; ECMA-402 draft; tc39/proposals ecma402 finished list; UTS #18; ES bug 3157)

- **Citation:** Unicode Consortium, _Unicode Standard Annex #29: Unicode Text Segmentation_, revision 49 (Unicode 18.0.0), https://www.unicode.org/reports/tr29/ ; Ecma International, _ECMAScript Internationalization API Specification_ (ECMA-402 draft, as served 29 Nov 2026), §19 Segmenter Objects and §19.8, https://tc39.es/ecma402/ ; tc39/proposals `ecma402/finished-proposals.md` at `c688b97e` (Intl.Segmenter: Daniel Ehrenberg, Richard Gibson; 2022).
- **What it says:**
  - UAX #29 covers "grapheme clusters ('user-perceived characters'), words, and sentences." Its example: "'G' + grave-accent is a user-perceived character" though it is two code points.
  - ECMA-402: the `granularity` option is one of "grapheme", "word" or "sentence" (default "grapheme"). "Boundary determination is implementation-dependent, but general default algorithms are specified in" "Unicode Standard Annex #29."
  - UTS #18 RL2.2 asks for `\X` (2.1). TC39 discussed reserving it in 2014 ("We may also want to reserve \X for 'grapheme cluster',", 1.3); no proposal to add it is in the 2026 stage lists I read.
- **Caveat:** "implementation-dependent" means engines can and do differ in edge cases, and results change with each Unicode/ICU version.
- **For the post:** the correct tool for counting, truncating or splitting what a user sees is `Intl.Segmenter`, not a regex, with or without flags.
- **Text:** `scratchpad/regex-lit/A/text/uax29.txt`, `scratchpad/regex-lit/A/text/ecma402-draft.txt`, `scratchpad/regex-lit/A/src/tc39-proposals-ecma402-finished-proposals.md`, `scratchpad/regex-lit/A/src/es-bug-3157-wayback.html`

### 2.4 My check: with `u`, an astronaut emoji is 4 characters to a regex and 1 to `Intl.Segmenter`; a regex limited to 4 characters accepts it, and code-point truncation cuts it to the bare woman emoji. My check (local run)

- **Citation:** Node v24.14.1 (ICU 78.2, Unicode 17.0), 29 Nov 2026; case `scratchpad/regex-lit/A/cases/graphemes.mjs` (strings built from escapes), output `scratchpad/regex-lit/A/check/graphemes.txt`.
- **What it says (code units / code points / `/./gsu` matches / graphemes):**
  - Woman astronaut, medium skin tone (U+1F469 U+1F3FD U+200D U+1F680): 7 / 4 / 4 / 1. Family ZWJ sequence: 8 / 5 / 5 / 1. Flag of Belgium (two regional indicators): 4 / 2 / 2 / 1. `e` + U+0301: 2 / 2 / 2 / 1. Keycap 1 (`1`, U+FE0F, U+20E3): 3 / 3 / 3 / 1. Hindi क्ष (U+0915 U+094D U+0937): 3 / 3 / 3 / 1. CRLF: 2 / 2 / 2 / 1.
  - `/^.$/su` fails on all of these except precomposed `é`. `/^\p{RGI_Emoji}$/v` matches the astronaut, the family, the flag and the keycap as one unit, and not the combining sequence or the Hindi syllable.
  - Truncation of `"hi " + astronaut` to 4: `slice(0, 4)` ends in a lone `U+D83D`; `/^.{0,4}/su` ends in the bare `U+1F469` (skin tone, joiner and rocket gone); the first 4 graphemes from `Intl.Segmenter` keep the whole emoji.
  - `/^.{1,4}$/u` accepts the astronaut as at most 4 characters; it is 1 grapheme.
  - A class holding a flag, `/^[🇧🇪]$/u`, doesn't match the flag (it is two code points); `/^[\q{🇧🇪}]$/v` does.
  - `"cafe" + U+0301` gives `["cafe"]` from `/\p{L}+/gu` (the accent is a mark, not a letter) and the whole word from `/[\p{L}\p{M}]+/gu`.
- **Caveat:** grapheme counts depend on the ICU version; one engine.
- **For the post:** the demonstration that `u` is not enough: code points fix surrogate halves, not user-perceived characters. Length limits, truncation and per-character highlighting need `Intl.Segmenter`; matching known emoji needs `v` and `\p{RGI_Emoji}`.
- **Text:** `scratchpad/regex-lit/A/check/graphemes.txt`

### 2.5 ESLint's `no-misleading-character-class` reports five kinds of multi-code-point sequence, only inside character classes, and offers to add `u` only when the pattern would still parse. VERIFIED (docs and source at ESLint v10.15.0); My check (local run)

- **Citation:** ESLint `docs/src/rules/no-misleading-character-class.md`, `lib/rules/no-misleading-character-class.js` (author Toru Nagashima), `lib/rules/utils/regular-expressions.js` and `lib/rules/utils/unicode/is-combining-character.js`, all at tag `v10.15.0`, https://github.com/eslint/eslint/blob/v10.15.0/lib/rules/no-misleading-character-class.js ; local run of ESLint 10.15.0 with only this rule on `scratchpad/regex-lit/A/cases/eslint-nmcc/cases.js`, output `scratchpad/regex-lit/A/check/eslint-nmcc.txt` and `eslint-nmcc.json`.
- **What it says:**
  - Docs: class syntax "cannot handle characters which are made by multiple code points as a character;" "This rule reports regular expressions which include multiple code point characters" "in character class syntax."
  - The five kinds and their messages (source): a surrogate pair without `u` ("Unexpected surrogate pair in character class. Use 'u' flag."), a combining mark after a base character (any of `Mc`, `Me`, `Mn`, tested with `/^\p{M}$/u`), an emoji modifier ("Unexpected modified Emoji in character class."), a pair of regional indicators ("Unexpected national flag in character class."), and characters joined by U+200D ("Unexpected joined character sequence in character class."). It also flags a surrogate pair written with `\u{…}` escapes.
  - The rule walks only `onCharacterClassEnter`; patterns that fail to parse are skipped ("Ignore regular expressions with syntax errors"). It checks literals and `RegExp(...)` calls with static strings.
  - The suggestion "Add unicode 'u' flag to regex." is offered only for the surrogate-pair kind, and only if `isValidWithUnicodeFlag` passes: it "Checks if the given regular expression pattern would be valid with the u flag." It checks syntax only, not whether matches change under `i` (1.9).
  - The docs' correct examples include `/^[\q{👶🏻}]$/v`; an `allowEscape` option accepts sequences written as escapes.
  - My check (9 reports on 15 cases): reported `/^[👍]$/` (with suggestion), `/^[👶🏽]$/u`, `/^[🇯🇵]$/u`, `/^[👩‍🚀]$/u`, `/^[e\u0301]$/u` (decomposed `e` plus U+0301), `/[👍]/` (with suggestion), `new RegExp("[👍]")` and `split(/[👍]/)` (with suggestion), and `/[👍\:]/` with no suggestion (adding `u` would break `\:`). Not reported: `/^.$/.test("👍")`, `/^👍+$/`, `"👍".replace(/\W/g, "")`, `/^[👍]$/u`, `/^👩‍🚀$/u` and `/^[\q{👩‍🚀}]$/v`.
- **Caveat:** the rule's history and the other linters' versions are in 6.11 and 6.24; this entry is what the v10.15.0 code detects. Ultracite's Oxlint and Biome cores both turn the rule on (Notes).
- **For the post:** the rule catches the class case of 1.8 and 2.4 and nothing else: `.`, quantifiers and `\W` on astral text, and every grapheme-length bug, are invisible to it.
- **Text:** `scratchpad/regex-lit/A/src/eslint-v10.15.0-no-misleading-character-class.md`, `scratchpad/regex-lit/A/src/eslint-v10.15.0-no-misleading-character-class.js`, `scratchpad/regex-lit/A/src/eslint-v10.15.0-utils-regular-expressions.js`, `scratchpad/regex-lit/A/src/eslint-v10.15.0-is-combining-character.js`, `scratchpad/regex-lit/A/check/eslint-nmcc.txt`

### 2.6 Report: Wikimedia's sentence segmenter split a string of astral characters into lone surrogates because a terminator class held astral characters; `u` fixed it. ANECDOTAL (single report with maintainers' comments)

- **Citation:** wikimedia/sentencex-js #2, "GLOBAL_SENTENCE_BOUNDARY_REGEX fails on certain characters above U+FFFF", opened 20 Oct 2023 by `divec`, closed 2 Nov 2023, https://github.com/wikimedia/sentencex-js/issues/2
- **What it says:**
  - Ten U+1BC00 characters (non-BMP characters "close in value to a sentence terminator"), one sentence in the Python version, came back from the JS version as eleven pieces made of `\ud82f` and `\udc00` halves.
  - "This happens because Javascript RegExp character classes work in unicode code units." The reporter proposed a disjunction instead of a class.
  - Santhosh Thottingal (2 Nov 2023): "I used the `u` flag of js Regex to handle the issue" of characters above U+FFFF; the reporter agreed `/u` "is an alternative fix for this issue."
- **Caveat:** single report. Not an emoji, which is the point: any astral character in a class does this.
- **For the post:** a clean, real case of 1.8: a class of astral terminators matched half-characters and cut text into invalid strings.
- **Text:** `scratchpad/regex-lit/A/src/gh/wikimedia_sentencex-js-2.json`, `scratchpad/regex-lit/A/src/gh/wikimedia_sentencex-js-2-comments.json`

### 2.7 Report: in Obsidian Dataview, a class of six emoji without `u` also matched `👤`, cutting task names short; `\p{Lu}` silently matched nothing. ANECDOTAL (single feature request with user comments; open)

- **Citation:** blacksmithgu/obsidian-dataview #1656, _Add unicode flag to regex of `regexmatch()` function (and all other functions which allow regex)_, opened 11 Dec 2022 by Carsten Schabacker (`cschaba`), open as of 29 Nov 2026, https://github.com/blacksmithgu/obsidian-dataview/issues/1656 ; comment by `fzadow`, 26 Dec 2023.
- **What it says:**
  - The request: `\p{Lu}` "seems to be not working" in a query; the plugin's functions build regexes without `u` (a 2023 comment points at the line: "here is just a 'g' and not 'gu'").
  - `fzadow`: `regexreplace(Tasks.text, "[📅⏳🛫⏫🔼🔽].*$", "")` was meant to strip dates, "it will _also_ match other characters such as 👤." A task containing `👤Anne` was shown as "Ask [[".
- **Caveat:** single report; the explanation (📅 and 👤 share the high surrogate U+D83D) is mine, not in the thread. Without `u` the plugin's `\p{Lu}` is the literal `p{Lu}`, a silent no-match rather than an error (1.8).
- **For the post:** the user-visible symptom of a class holding emoji without `u`: a match on the wrong emoji, and data cut off at it.
- **Text:** `scratchpad/regex-lit/A/src/gh/blacksmithgu_obsidian-dataview-1656.json`, `scratchpad/regex-lit/A/src/gh/blacksmithgu_obsidian-dataview-1656-comments.json`

### 2.8 Report: Prism split the Scheme character literal `#\💩` into two tokens because its grammar used `\S` without `u`; in 2021 the maintainers couldn't use `u` for browser support. ANECDOTAL (single report with a maintainer's reply)

- **Citation:** PrismJS/prism #2692, "Emoji issue with characters in Scheme", opened 3 Jan 2021 by `jcubic`, closed the same day, https://github.com/PrismJS/prism/issues/2692
- **What it says:**
  - Copying the highlighted `#\💩` gave a replacement character, because the emoji was "splitted into two html element."
  - Michael Schmidt (`RunDevelopment`): the `u` flag does what's needed, "Unfortunately, we can't use that flag because of browser support (maybe in the future)." The grammar "uses `\S` to handle single-character (UTF16) Scheme chars."
- **Caveat:** single report; Prism supported old browsers then.
- **For the post:** shows the 2015–2021 gap: the fix existed, but projects that shipped to old browsers couldn't use it, which is part of why so much code still lacks `u`.
- **Text:** `scratchpad/regex-lit/A/src/gh/PrismJS_prism-2692.json`, `scratchpad/regex-lit/A/src/gh/PrismJS_prism-2692-comments.json`

### 2.9 Report: Element rendered the England, Scotland and Wales flags as black flags because its emoji handling split them by code point; even `/(?:)/u` splits flags, and the fix was a grapheme splitter. ANECDOTAL (single report with maintainers' comments)

- **Citation:** element-hq/element-web #22196, "Flag emojis for England, Scotland, and Wales get turned into black flags", opened 14 May 2022 by `duxovni`, closed 25 May 2023, https://github.com/element-hq/element-web/issues/22196 ; also eklem/words-n-numbers #193, "Emojis regex don't work properly", 5 Apr 2022, closed 15 Jul 2023, https://github.com/eklem/words-n-numbers/issues/193
- **What it says:**
  - Element: the composer showed only U+1F3F4 while the tag characters were still there (7 backspaces to delete). Will Hunt (`Half-Shot`) traced it to code that "seems to find emoji by regex". Michael Telatynski (`t3chguy`): `/(?:)/u` "also does the wrong thing, it splits 🇩🇪 to regional D, E marks separately." The fix used `grapheme-splitter` "instead as its already a transitive dependency" (sic).
  - words-n-numbers: "Current unicode property escapes doesn't work for all emojis." The maintainer waited for `\p{RGI_Emoji}` and used `rgi-emoji-regex-pattern` meanwhile.
- **Caveat:** single reports. The subdivision flags are tag sequences (U+1F3F4 plus tag characters), the hardest case for any splitter.
- **For the post:** the real-world version of 2.4: code-point-aware splitting is still wrong for flags and ZWJ sequences; grapheme segmentation (or `v` with `\p{RGI_Emoji}`) is the fix.
- **Text:** `scratchpad/regex-lit/A/src/gh/element-hq_element-web-22196.json`, `scratchpad/regex-lit/A/src/gh/element-hq_element-web-22196-comments.json`, `scratchpad/regex-lit/A/src/gh/eklem_words-n-numbers-193.json`, `scratchpad/regex-lit/A/src/gh/eklem_words-n-numbers-193-comments.json`

### 2.10 Report: jsonschema 1.2.7 (2020) started compiling schema patterns with `u`, and a UUID pattern with `\-` broke a user's builds on release. ANECDOTAL (single report with a project member's reply)

- **Citation:** tdegrunt/jsonschema #311, "@1.2.7 Invalid regular expression", opened and closed 30 Sep 2020 by Mason Saucier (`jmsaucier`), https://github.com/tdegrunt/jsonschema/issues/311 ; the commit the reporter named, `35db08da` ("patternProperties: Test regex with 'u' flag", 25 Sep 2020).
- **What it says:**
  - The error: `Invalid regular expression: /[0-9a-f]{8}\-[0-9a-f]{4}…/: Invalid escape` for a schema `pattern`.
  - Austin Wright (`awwright`): the `u` flag "also enables some additional strict behavior, like not permitting unnecessary escapes..."; the fix is to drop the backslash.
  - The reporter: "tests and builds started failing with the newly published version." "I find it odd that it starts validating differently if it's unicode or not."
- **Caveat:** single report; the named commit changes `new RegExp(pattern)` to `new RegExp(pattern, 'u')` for `patternProperties`; I didn't trace the matching change for `pattern`.
- **For the post:** a library adding `u` is a breaking change for every user-supplied pattern it compiles.
- **Text:** `scratchpad/regex-lit/A/src/gh/tdegrunt_jsonschema-311.json`, `scratchpad/regex-lit/A/src/gh/tdegrunt_jsonschema-311-comments.json`, `scratchpad/regex-lit/A/src/gh/tdegrunt_jsonschema-commit-35db08da.json`

### 2.11 Report: the Azure Pipelines schema (microsoft/azure-pipelines-vscode) has a pattern with a `\:` escape that ajv, which compiles with `u` as JSON Schema requires, rejects; v8r couldn't load the schema. ANECDOTAL (single report with the maintainer's analysis)

- **Citation:** chris48s/v8r #328, "Azure pipelines invalid escape", opened 21 Jun 2023 by Borja Domínguez (`bdovaz`), open as of 29 Nov 2026, https://github.com/chris48s/v8r/issues/328
- **What it says:**
  - The error came from ajv loading `service-schema.json` from microsoft/azure-pipelines-vscode. The pattern's classes escape `/`, `^`, `[`, `]` and `\`, all allowed under `u`, and `:`, which isn't.
  - The maintainer (`chris48s`, 13 Aug 2023): "AJV constructs regular expressions with the unicode `u` flag, as required by the spec" and "In javascript, Unnecessary escape sequences are invalid with the `u` flag."
  - The reporter opened ajv issue #2296.
- **Caveat:** single report; I didn't open the JSON Schema spec text the maintainer links, or ajv #2296.
- **For the post:** a pattern written for one engine (the schema works in Azure DevOps) fails in another because of `u`: a portability cost that lint can't see from inside the schema.
- **Text:** `scratchpad/regex-lit/A/src/gh/chris48s_v8r-328.json`, `scratchpad/regex-lit/A/src/gh/chris48s_v8r-328-comments.json`

### 2.12 Reports: escaping helpers that escape `-` produce patterns that throw under `u`: stdlib's `escape-regexp-string` (2022, labelled `wont-fix`) and VuePress's search plugin (2026), where the search box disappears. ANECDOTAL (two single reports)

- **Citation:** stdlib-js/stdlib #701, "Regexp escape error with Regexp option 'u' and dash in string", opened 14 Dec 2022 by Maurizio De Santis (`mdesantis`), https://github.com/stdlib-js/stdlib/issues/701 ; vuepress/ecosystem #1167, _[Bug report] plugin-search: a query containing "-" throws "Invalid escape" and the search box disappears_, opened 28 Nov 2026 by `fas89`, https://github.com/vuepress/ecosystem/issues/1167
- **What it says:**
  - stdlib: `new RegExp(rescape("en-US"), "u")` throws "Invalid regular expression: /en\-US/: Invalid escape". Athan (`kgryte`): "this does not appear to be a bug on our side"; a 2026 comment says the issue is labelled `wont-fix`.
  - VuePress: a query like `a-b` gives "SyntaxError: Invalid regular expression: /(?=.*\ba\-b).+/giu: Invalid escape"; it happens inside a computed, so "the suggestions never render and the box unmounts." The proposed fix drops `-` from the escaped set.
- **Caveat:** single reports; the VuePress one is two days old and unanswered.
- **For the post:** the common `escapeRegExp` that escapes `-` just in case is unsafe under `u`; `RegExp.escape` (1.17) avoids identity escapes.
- **Text:** `scratchpad/regex-lit/A/src/gh/stdlib-js_stdlib-701.json`, `scratchpad/regex-lit/A/src/gh/stdlib-js_stdlib-701-comments.json`, `scratchpad/regex-lit/A/src/gh/vuepress_ecosystem-1167.json`

### 2.13 Report: minimatch 10 turns on `u` when a glob has a POSIX class but still escapes `,`, `-`, `#` and spaces, so globs like `,[[:space:]]` threw; Node's `path.matchesGlob` and `fs.globSync` inherited it. ANECDOTAL (two single reports)

- **Citation:** isaacs/minimatch #273, "Invalid regex generated when glob includes comma and character class", opened 6 Nov 2025 by Piotr Kaminski (`pkaminski`), closed 27 Oct 2026, https://github.com/isaacs/minimatch/issues/273 ; nodejs/node #67322, _path.matchesGlob() and fs.globSync() throw SyntaxError for POSIX classes next to -, ',', # or a space_, opened 7 Nov 2026, closed 8 Nov 2026, https://github.com/nodejs/node/issues/67322
- **What it says:**
  - minimatch 10.1.1: `minimatch('foo', ',[[:space:]]')` throws "SyntaxError: Invalid regular expression: /^\,[\p{Z}\t\r\n\v\f]$/u: Invalid escape".
  - Node v24.22.2 and v26.13.0: `fs.globSync("log-[[:digit:]].txt")` throws "Invalid regular expression: /^log\-[\p{Nd}]\.txt$/u: Invalid escape". The report: the vendored minimatch 10 escapes those characters and "POSIX classes switch on the `u` flag, under which those escapes are invalid"; it says minimatch 11 fixed it (#273).
  - The Node report states it was found with a differential-testing tool and "the report was drafted with AI assistance and reviewed and edited by me."
- **Caveat:** single reports; I didn't read minimatch's fix.
- **For the post:** a library that turns `u` on only for some inputs (here, when `\p` is needed) makes its escaping wrong for exactly those inputs; it reached Node core.
- **Text:** `scratchpad/regex-lit/A/src/gh/isaacs_minimatch-273.json`, `scratchpad/regex-lit/A/src/gh/nodejs_node-67322.json`

### 2.14 Report: an MCP tool schema with `^https\:\/\/` (the reporter says PayPal's) made every invocation through LangChain.js fail, because the validator compiles patterns with `u`, lazily. ANECDOTAL (single report; no replies)

- **Citation:** langchain-ai/langchainjs #11351, _mcp-adapters: MCP tools with unicode-invalid JSON-schema regex patterns fail every invocation (SyntaxError from @cfworker/json-schema's /u compile)_, opened 12 Aug 2026 by Suresh Attaluri (`whysosuresh`), open, https://github.com/langchain-ai/langchainjs/issues/11351
- **What it says:**
  - Patterns "legal plain ECMAScript" but "invalid under the `u` flag", e.g. `"^https\\:\\/\\/"`; `@cfworker/json-schema` compiles with `new RegExp(pattern, 'u')`, uncaught.
  - "The tool is permanently uncallable, and the error reads like a bug in" "the caller's arguments rather than the vendor's schema."
- **Caveat:** single report, unanswered; the PayPal example is the reporter's claim, not checked.
- **For the post:** the agent-era version of 2.10 and 2.11: model tool schemas are regexes written for one engine and compiled with `u` by another.
- **Text:** `scratchpad/regex-lit/A/src/gh/langchain-ai_langchainjs-11351.json`

### 2.15 Report: Valibot's email, base64 and IP validators used `iu`, so they accepted `K` (U+212A) and `ſ` (U+017F); four PRs from 2025 to 2026 changed them. The project's ESLint config required `u` on every regex. ANECDOTAL (PRs with maintainer replies; config at a pinned commit)

- **Citation:** open-circle/valibot #1067 (issue, 2 Mar 2025) and PR #1068, "Change rfcEmail regexp to the original one in HTML specs", Tatsunori Uchino (`tats-u`), merged 5 Mar 2025, https://github.com/open-circle/valibot/pull/1068 ; PR #1075 (email, opened 10 Mar 2025, merged 9 Sep 2026); PR #1719 (base64, merged 20 Nov 2026); PR #1750 (ip/ipv6, merged 28 Nov 2026); `library/eslint.config.js` and `library/src/regex.ts` at `c1d8e27a` (1 Mar 2025).
- **What it says:**
  - #1067: Valibot's `rfcEmail` regex came from the WHATWG HTML spec, whose version has "no `i` or `u` flag" and doesn't use `\w`. Valibot's at `c1d8e27a` starts `/^[\w.!#$%&'*+/=?^` and ends `$/iu` (the local-part class uses `\w`).
  - #1068: the example `"\u212a\u017f@example.com"`; "This is due to `iu`." The author guessed "Probably the current regex is the form that was modified by ESLint." Fabian Hiller had thought the minified form meant the same.
  - #1719: `BASE64_REGEX` `/^(?:[\da-z+/]{4})*…$/iu` accepted `foo\u017F`; "They are the only non-ASCII code points the regex accepts." "So a value can pass `base64()` and then fail," "or silently lose data, when it is decoded."
  - The ESLint config at `c1d8e27a` sets `regexp/require-unicode-regexp` to `error` with the comment "/u flag is faster and enables regexp strict mode", and turns `regexp/use-ignore-case` off.
- **Caveat:** whether a lint autofix or suggestion rewrote these regexes isn't shown; only the config and the PR author's guess are. Several of the later PRs carry AI review bots' comments. eslint-plugin-regexp's rules are in 6.40–6.52.
- **For the post:** the clearest real case of 1.9–1.11: `u` added for strictness turned `i` into Unicode case folding, and validators accepted two non-ASCII letters; the email fix took 18 months to merge (PR opened Mar 2025, merged Sep 2026).
- **Text:** `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1067.json`, `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1068.json`, `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1068-comments.json`, `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1075.json`, `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1719.json`, `scratchpad/regex-lit/A/src/gh/open-circle_valibot-1750.json`, `scratchpad/regex-lit/A/src/gh/valibot-c1d8e27a-eslint.config.js`, `scratchpad/regex-lit/A/src/gh/valibot-c1d8e27a-regex.ts`

### 2.16 Report: the same author asked ESLint to document that `require-unicode-regexp` changes `\w` with `i`; the maintainers said the flag is a suggestion, not a fix, because it isn't equivalent. ANECDOTAL (single issue with maintainers' replies)

- **Citation:** eslint/eslint #19474, _Doc: regexp/require-unicode-regexp must be turned off when both of `i` flag and `\w` are used_, opened 4 Mar 2025 by Tatsunori Uchino (`tats-u`), closed 12 Mar 2025, https://github.com/eslint/eslint/issues/19474
- **What it says:**
  - Milos Djermanovic: "This rule doesn't guarantee that the regex with the `u` flag added" "will be fully equivalent." "That's why adding the flag is implemented as suggestion rather than autofix." Nicholas C. Zakas (`nzakas`) agreed and invited a docs PR.
- **Caveat:** single issue; the rule's history and current docs are in 6.1–6.4.
- **For the post:** the upstream maintainers' own statement that adding `u` is not a safe mechanical change.
- **Text:** `scratchpad/regex-lit/A/src/gh/eslint_eslint-19474.json`, `scratchpad/regex-lit/A/src/gh/eslint_eslint-19474-comments.json`

---

## 3. ReDoS and regex performance

3.1–3.6 are the vulnerability class, the measurements and the two outages. 3.7–3.10 are detectors. 3.11–3.14 are the SonarJS rules and what they share with eslint-plugin-regexp. 3.15 is the two advisories from the security post. 3.16–3.23 are hoisting. ReDoS as a security class, CWE-1333 and the agent-PR figures are in `security-rules.md` (3.19 and the corpus report); this section adds the measurements, the detectors and the rules.

### 3.1 CWE-1333 names the weakness as worst-case complexity, not a pattern shape; OWASP's older page defines an "Evil Regex" by its structure. VERIFIED (CWE entry, OWASP page)

- **Citation:** MITRE, _CWE-1333: Inefficient Regular Expression Complexity_ (CWE 4.4, submitted 17 Jan 2021), https://cwe.mitre.org/data/definitions/1333.html ; OWASP, _Regular expression Denial of Service - ReDoS_ (author Adar Weidman), https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS
- **What it says:**
  - CWE: "The product uses a regular expression with a worst-case computational complexity" "that is inefficient and possibly exponential." Mitigations include "Set backtracking limits in the configuration of the regular expression implementation," and "Do not use regular expressions with untrusted input."
  - CWE's own example is `(\w+\s?)*$`, a pattern run in 3.14.
  - OWASP: a pattern "is called Evil Regex if it can get stuck on crafted input." It lists `(a+)+$`, `([a-zA-Z]+)*$`, `(a|aa)+$` and `(a|a?)+$`, and cites Crosby and Wallach (USENIX Security 2003) and "Regular expression Denial of Service Revisited, Sep-2009".
- **Caveat:** both are reference pages that change; OWASP's covers exponential cases only, while most real ones are polynomial (3.2).
- **For the post:** SonarJS's `slow-regex` maps to CWE-1333 (3.11). In agent-written security PRs, CWE-1333 was the largest Semgrep category (36.2% of 853 findings): see `security-rules.md` 3.19 (Rabbi et al.).
- **Text:** `scratchpad/regex-lit/B/text/cwe-1333.txt`, `scratchpad/regex-lit/B/text/owasp-redos.txt`

### 3.2 Davis, Coghlan, Servant and Lee (ESEC/FSE 2018): about 1% of unique regexes in npm and PyPI are super-linear, most of them polynomial, and the textbook anti-patterns mostly flag safe regexes. VERIFIED (full text, NSF repository copy)

- **Citation:** James C. Davis, Christy A. Coghlan, Francisco Servant and Dongyoon Lee, _The Impact of Regular Expression Denial of Service (ReDoS) in Practice: An Empirical Study at the Ecosystem Scale_, ESEC/FSE 2018, pp. 246–256, DOI 10.1145/3236024.3236027; copy https://par.nsf.gov/servlets/purl/10105720
- **What it says:**
  - "we detected thousands of super-linear regexes affecting over 10,000 modules".
  - Table 1: npm, 375,652 of 565,219 modules cloned (66%), 349,852 unique regexes, 3,589 super-linear (1%), in 13,018 modules (3%). PyPI: 72,750 of 126,304 (58%), 63,352 unique regexes, 704 super-linear (1%), 705 modules (1%). "about 1% of all unique regexes in both npm" "and pypi were SL regexes."
  - Degree (Table 2): "only 7% of the SL regexes from npm and 6% of" "those from pypi were exponential." npm: 245 exponential, 2,638 quadratic, 535 cubic. So rxxr2 and the nested-quantifier heuristics, which look only for exponential cases, "will thus miss" "about 90% of SL regexes."
  - Anti-patterns (Table 4): "these anti-patterns appear to be necessary," "but not sufficient, signals of super-linear behavior." For example, "in npm 12% of the SL regexes had star height > 1," "but 94% of the regexes with star height > 1 were linear-time." False-positive rates ran 90–98%. Footnote: "The safe-regex tool [46] is implemented incorrectly,".
  - Node core: the v4 path-parsing regexes, CVE-2018-7158.
  - Fixes: "48 (17%) of our disclosures have resulted in fixes so far." out of 284. Given the three options (trim the input, revise the regex, replace it with a parser), "The use of Revise rose from 49% to 73%,".
  - "We believe that ReDoS vulnerabilities are a larger" "threat in practice than might have been guessed."
- **Method:** static extraction of regex literals and constructor patterns (dynamic patterns skipped, so the counts are lower bounds); three static detectors (rxxr2, regex-static-analysis, rexploiter), each limited to 5 minutes and 1 GB; every predicted attack validated in Node and Python, with up to 85,615 pumps and a 10-second threshold.
- **Caveat:** 2018 engines (Node v4–v9). Nothing in the paper measures whether the regexes take user input. It doesn't report agreement between detectors; it merges them and validates dynamically.
- **For the post:** the denominator for how common it is: about 1 in 100 distinct regexes, mostly quadratic. A lint rule that looks only for nested quantifiers misses most of them, and one that flags every overlap mostly flags safe code.
- **Text:** `scratchpad/regex-lit/B/text/davis-2018-fse-redos-ecosystem.txt`

### 3.3 Staicu and Pradel (USENIX Security 2018) found 25 new ReDoS bugs in popular npm modules, and that 339 of 2,846 Express sites (12%) were vulnerable to at least one. VERIFIED (full text)

- **Citation:** Cristian-Alexandru Staicu and Michael Pradel, _Freezing the Web: A Study of ReDoS Vulnerabilities in JavaScript-based Web Servers_, 27th USENIX Security Symposium, 2018 (the paper starts on p. 361). https://www.usenix.org/conference/usenixsecurity18/presentation/staicu
- **What it says:**
  - JavaScript's single thread "makes JavaScript-based web servers particularly susceptible to ReDoS attacks."
  - "we identify 25 previously unknown vulnerabilities in popular modules" and test 2,846 sites; "339 of these web sites suffer from at least one ReDoS vulnerability." "Out of 2,846 studied websites, we find 12% to be vulnerable."
  - One bug did most of the damage, "with a single vulnerability that causes 241 sites to" "be exploitable." The modules include `debug`, `lodash`, `mime`, `ajv`, `moment`, `forwarded` and `ua-parser-js` (Figure 5).
  - On Node, `/(a+)+b/` against 30 `a` characters took about 15 seconds; 35 took over 8 minutes.
  - On safe-regex, the only JavaScript tool the authors knew of: "this approach is notoriously prone to both" "false positives and false negatives,".
- **Method:** 324,791 regexes from the 10,000 most popular npm modules (138,123 with repetition), semi-automatic search for known-bad shapes, manual exploit crafting, then live sites (identified by `X-Powered-By: Express`) compared on response time with crafted and random inputs of increasing size, without attacking them.
- **Caveat:** 2017–2018 engines and sites; the sites were chosen by a header Express sets by default.
- **For the post:** the reason ReDoS is a JavaScript server problem in particular: one slow match blocks every request on the process.
- **Text:** `scratchpad/regex-lit/B/text/staicu-pradel-2018-usenix.txt`

### 3.4 Stack Overflow went down for 34 minutes in July 2016 because a quadratic trim regex met a post with about 20,000 spaces, on the page the load balancer used as its health check. ANECDOTAL (postmortem, read through the Wayback Machine); Vendor (Stack Overflow); My check (local run)

- **Citation:** Stack Exchange Network Status, _Outage Postmortem - July 20, 2016_, http://stackstatus.net/post/147710624694/outage-postmortem-july-20-2016 ; read from the Wayback Machine snapshot of 20 Jul 2016 21:03 UTC (https://web.archive.org/web/20160720210357/http://stackstatus.net/post/147710624694/outage-postmortem-july-20-2016); the tumblr URL returns 403 to curl.
- **What it says:**
  - "we experienced a 34 minute outage starting at 14:44 UTC." The cause was "a malformed post that caused one of our regular expressions to consume high CPU". The post was on the home page, and "Since the home page is what our load balancer uses for the health check," every server was taken out of rotation.
  - The regex: `^[\s\u200c]+|[\s\u200c]+$`, simplified to `\s+$`. The post held "roughly 20,000 consecutive characters of whitespace".
  - "This is not classic catastrophic backtracking" "(performance is O(n²), not exponential, in length),". "This regular expression has been replaced with a substring function."
  - Follow-ups: audit the regexes and post validation, a way to disable the health check, and an outage checklist.
  - The postmortem gives the work as 199,990,000 checks; the sum it writes out, 20,000 + 19,999 + … + 1, is 200,010,000 (my arithmetic). It doesn't name the language or engine.
- **My check** (`B/cases/engine-compare.mjs`): on 20,000 spaces then `x`, the full regex took 629 ms and `\s+$` 624 ms in Node v24.14.1; `\s+$` on 100,000 spaces took 15.7 s. Bun 1.4.5: 210 ms, 215 ms and 5.3 s. scslre classes `\s+$` as a Move report (3.10), which is the shape of this bug: a scan restarted at every space.
- **Caveat:** a vendor's own account, and one incident.
- **For the post:** the cleanest example of a regex that looks harmless, is quadratic not exponential, and caused an outage because of where it ran.
- **Text:** `scratchpad/regex-lit/B/text/stackstatus-2016-07-20-wayback-20160720.txt`, `scratchpad/regex-lit/B/check/engine-compare-run.txt`

### 3.5 Cloudflare's 2 July 2019 outage was one WAF rule whose regex backtracked heavily on live traffic; the write-up lists eleven causes, from the regex to a CPU guard removed weeks earlier. ANECDOTAL (vendor postmortem); Vendor (Cloudflare); My check (local run)

- **Citation:** John Graham-Cumming, _Details of the Cloudflare outage on July 2, 2019_, Cloudflare blog, 12 Jul 2019. https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/
- **What it says:**
  - A new WAF Managed Rule "caused CPUs to become exhausted on every CPU core that handles HTTP/HTTPS traffic". It explains "how the Cloudflare service went down for 27 minutes", and at one point "we had lost 80% of our traffic."
  - The full regex is in the post and in `B/cases/patterns.cjs`. "The critical part is" `.*(?:.*=.*)`, treated as `.*.*=.*`. With 20 `x` after the `=`, "the engine takes 555 steps to match!"; without the `x=`, 4,067 steps to fail.
  - "The Lua WAF uses PCRE internally, and it uses backtracking for matching" "and has no mechanism to protect against a runaway expression."
  - Among the eleven causes: "A protection that would have helped prevent excessive CPU use by a regular expression" "was removed by mistake during a refactoring of the WAF weeks prior", and "The test suite didn’t have a way of identifying excessive CPU consumption."
  - Remedies: restore the guard, "Manually inspecting all 3,868 rules in the WAF Managed Rules", add per-rule profiling, and "Switching to either the re2 or Rust regex engine which both have run-time guarantees." The WAF ships fast: "476 change requests have been handled for the WAF Managed Rules" in 60 days.
  - The appendix explains Thompson's algorithm (1.27).
- **My check** (`B/cases/engine-compare.mjs`, `B/check/scslre-run.txt`): scslre finds only polynomial reports (Trade and Move) in the full regex, no exponential one. In Node, on `"1"` + n `x` (no `=`), it took 1.6, 24.8 and 386 ms for n = 1,000, 4,000 and 16,000, roughly ×16 per ×4, so quadratic. On `"x="` + 16,000 `x` it took 0.1 ms. Bun: 0.6, 8.8 and 139.6 ms.
- **Caveat:** PCRE, not a JavaScript engine; the step counts are from Perl's Regexp::Debugger. The planned engine switch had a 31 July target in the post; I didn't verify that it happened.
- **For the post:** the outage was a deployment failure as much as a regex one. The same regex is quadratic in V8 today, so the lesson that carries over is the missing worst-case guarantee, not this particular pattern.
- **Text:** `scratchpad/regex-lit/B/text/cloudflare-2019-07-02-outage.txt`, `scratchpad/regex-lit/B/check/engine-compare-run.txt`, `scratchpad/regex-lit/B/check/scslre-run.txt`

### 3.6 The ReDoS SoK (Bhuiyan et al., ASIA CCS 2025): engines now ship partial defenses, papers rarely test real exploitation, and nobody has documented a ReDoS attack in the wild. VERIFIED (arXiv v4 full text)

- **Citation:** Masudul Hasan Masud Bhuiyan, Berk Çakar, Ethan H. Burmane, James C. Davis and Cristian-Alexandru Staicu, _SoK: A Literature and Engineering Review of Regular Expression Denial of Service (ReDoS)_, ASIA CCS 2025, pp. 1659–1675; arXiv 2406.11618v4 (26 Aug 2025). https://arxiv.org/abs/2406.11618
- **What it says:**
  - In the literature (35 papers, 2015–2024), "almost no studies evaluate whether and how ReDoS vulnerabilities can be weaponized". "To the best of our knowledge," "there has been no public description of a DoS attack that exploited ReDoS,".
  - Engines: "many mainstream regex engines have introduced partial or full ReDoS defenses," "rendering many threat models obsolete." Table 5 rates V8's defense (the Thompson-style engine, 2021, 1,558 lines of code) as off by default and "Partial"; Ruby's memoization (2022) on by default; .NET's time cap (2012) and derivatives engine (2022) opt-in; Rust and Go "Safe"; Python "Not Safe".
  - On V8: "in Node.js, it remains" "an experimental feature that is not enabled by default". In their re-measurement on 500 exponential and 500 polynomial candidates from the Davis corpus, defenses that were off by default "we activated them." So the finding that exponential behavior "is resolved" "in C# and JavaScript but persists in Ruby and Java, while polynomial" "behavior continues to manifest in JavaScript and Java." is about V8 with the flag on.
  - Developers push back: "Snyk has stated that ReDoS is the most neglected vulnerability type [77]," and engineers at GitHub "consider it a low severity vulnerability,". The scanners, including "the integration of safe-regex into eslint", "analyze only the regex, without considering" "reachability constraints as well as other input constraints."
- **Method:** systematic literature review of top security, software engineering and programming languages venues; engine source review; dynamic re-measurement.
- **Caveat:** two authors wrote 3.2 and 3.3, so the review covers its own authors' work. The CVE counts use a keyword search.
- **For the post:** the fairest framing: ReDoS is real and common in code, but rarely exploited in public, engine-dependent, and judged without reachability by every lint rule.
- **Text:** `scratchpad/regex-lit/B/text/bhuiyan-2025-sok-redos-v4.txt`, `scratchpad/regex-lit/B/text/arxiv-2406.11618-abs.txt`

### 3.7 On one shared set of 37,651 regexes (ReDoSHunter, USENIX Security 2021), the seven existing detectors found between 1% and 37% of the vulnerable ones, and safe-regex, the one with the best recall, was wrong about 4 times in 10. VERIFIED (full text)

- **Citation:** Yeting Li, Zixuan Chen, Jialun Cao, Zhiwu Xu, Qiancheng Peng, Haiming Chen, Liyuan Chen and Shing-Chi Cheung, _ReDoSHunter: A Combined Static and Dynamic Approach for Regular Expression DoS Detection_, 30th USENIX Security Symposium, 2021. https://www.usenix.org/conference/usenixsecurity21/presentation/li-yeting
- **What it says:**
  - Existing tools "all suffer from either poor precision" "or poor recall in the detection of vulnerable regexes."
  - Data: 13,597 regexes from Python projects, 8,699 from RegExLib and 15,355 from Snort, 37,651 in all.
  - Table 8, Node.js 14 column (9,646 vulnerable regexes): safe-regex 3,540 true and 2,568 false positives (precision 57.96%, recall 36.70%); Rexploiter 1,915/425 (81.84%, 19.85%); Regexploit 1,032/21 (98.01%, 10.70%); NFAA 842/146 (85.22%, 8.73%); RXXR2 219/10 (95.63%, 2.27%); ReScue 179/9 (95.21%, 1.86%); SDL 102/10 (91.07%, 1.06%). ReDoSHunter: 9,646/0, 100% and 100%. The Java-8 column, which the text discusses: "safe-regex achieves the highest recall 36.35%" "among all baselines with 61.56% precision."
  - Results depend on the engine: one regex "is ReDoS-vulnerable in Python" "2/3, Java-8 and Node.js 4-16, but not in Java-13."
  - "ReDoSHunter uncovered 28 new ReDoS-vulnerabilities in" "26 well-maintained popular projects,".
- **Method:** the eight tools' candidate lists were pooled, then "three experts analyzed the candidates and identified the real vulnerable ones" by hand.
- **Caveat:** the ground truth is the union of the tools' own candidates, so a vulnerability no tool reported can't count against anyone. The authors' tool scoring 100% on that basis is the main limit. A quarter of these regexes being vulnerable reflects RegExLib and Snort, not typical application code (compare about 1% in 3.2).
- **For the post:** the strongest measured statement of the trade-off: quick static checks either miss most cases or flag many safe ones. SonarJS's analyser isn't in the comparison; it's narrower than any of them by design (3.10).
- **Text:** `scratchpad/regex-lit/B/text/li-2021-usenix-redoshunter.txt`, `scratchpad/regex-lit/B/text/li-2021-usenix-redoshunter-layout.txt`

### 3.8 The detectors' own READMEs agree that static checks are approximate: safe-regex warns of false positives and negatives, vuln-regex-detector validates dynamically, and Regexploit treats only cubic or worse as exploitable. VERIFIED (READMEs at pinned commits)

- **Citation:** davisjam/safe-regex `9041d808`; davisjam/vuln-regex-detector `54ddfd60`; doyensec/regexploit `e0ad915b`; makenowjust-labs/recheck `cc66ef1f` (READMEs).
- **What it says:**
  - safe-regex limits star height to 1: "This module has both false positives and false negatives." It points to vuln-regex-detector "for improved accuracy".
  - vuln-regex-detector extracts, detects, then validates: "The vulnerability detectors are not always correct." By default it queries a cache server at Virginia Tech: "the default configuration of this repo is to query a server".
  - Regexploit reports a polynomial degree: "For explotability, cubic complexity or higher is typically required" (sic) unless very long inputs are allowed.
  - recheck calls itself "The trustworthy ReDoS checker"; its README gives no method.
- **Caveat:** READMEs, not evaluations; 3.2, 3.3 and 3.7 have the measured numbers. eslint-plugin-security's `detect-unsafe-regex` is safe-regex (`security-rules.md` 4.1.7).
- **For the post:** the tools' authors make the same point the studies do: a static ReDoS check is a lead to confirm, not a verdict. Worth knowing that the default vuln-regex-detector setup sends your regexes to a remote server.
- **Text:** `scratchpad/regex-lit/B/src/detectors/davisjam_safe-regex-README.md`, `scratchpad/regex-lit/B/src/detectors/davisjam_vuln-regex-detector-README.md`, `scratchpad/regex-lit/B/src/detectors/doyensec_regexploit-README.md`, `scratchpad/regex-lit/B/src/detectors/makenowjust-labs_recheck-README.md`

### 3.9 Automatic repair is now a research tool: RegexScalpel (USENIX Security 2022) fixed 348 more of 448 vulnerable regexes than the best earlier method. VERIFIED (full text)

- **Citation:** Yeting Li et al., _RegexScalpel: Regular Expression Denial of Service (ReDoS) Defense by Localize-and-Fix_, 31st USENIX Security Symposium, 2022. https://www.usenix.org/conference/usenixsecurity22/presentation/li-yeting
- **What it says:** earlier repair methods may produce regexes that "are not semantically equivalent or similar to the original ones," or "are still vulnerable to ReDoS attacks." On "a total number of 448 vulnerable regexes," RegexScalpel fixed "348 more regexes than the best" existing method, and its fixes in ten projects (Python and NLTK among them) were merged, "resulting in 8 confirmed" CVEs.
- **Caveat:** abstract and introduction read; the repair rules themselves weren't checked.
- **For the post:** a rewrite has to keep the language the regex accepts. Davis et al. found developers revise the regex by preference (3.2), and that is the hard option.
- **Text:** `scratchpad/regex-lit/B/text/li-2022-usenix-regexscalpel.txt`

### 3.10 scslre, the analyser behind SonarJS's two backtracking rules, only looks for attacks that repeat one character, and one of its three report types (Move) isn't backtracking at all. VERIFIED (README and type docs of the installed 0.3.0); My check (local run)

- **Citation:** Michael Schmidt (RunDevelopment), _scslre_ 0.3.0, MIT, https://github.com/RunDevelopment/scslre (README at `b1ca09a0`; installed package `node_modules/.bun/scslre@0.3.0`).
- **What it says:**
  - It finds "JS RegExp with super-linear worst-case time complexity" "for attack strings that repeat a single character." The README example it can't detect: `/^(ab)*(ab)*$/` pumped with `ab`.
  - "This library is not intended as a full static analysis". It points to recheck and vuln-regex-detector for that.
  - False negatives: it searches for polynomial cases, and "Finds of exponential backtracking are only a byproduct." False positives: it assumes a prefix and a rejecting suffix exist.
  - "all reports of exponential backtracking must be fixed".
  - Three report types: Trade (two quantifiers exchanging characters, e.g. `/\d*\w+/`), Self (a quantifier reaching itself, e.g. `(?:a+)+`) and Move. Move "is not caused by backtracking but by the matching algorithm itself.": the engine retries at every start position. "This type can never cause exponential backtracking." Anchored or sticky regexes are immune.
  - Each report has a `fix()` that returns an equivalent regex when it can.
- **My check** (`B/cases/scslre-blindspot.cjs`): scslre gives 0 reports for `/^(ab)*(ab)*$/`; in Node it took 6.6, 26.7 and 115 ms on 2,000, 4,000 and 8,000 `ab` pairs, which is quadratic.
- **Caveat:** the GitHub profile name for RunDevelopment is Michael Schmidt, matching the package's author field. That person is a major eslint-plugin-regexp contributor (147 commits) but not its author, which is Yosuke Ota (ota-meshi). The lead had this backwards.
- **For the post:** what the SonarJS rules can and can't see is decided here, in a lightweight analyser whose author describes it as a supplement.
- **Text:** `scratchpad/regex-lit/B/src/scslre-0.3.0/README.md`, `scratchpad/regex-lit/B/src/scslre-0.3.0/index.d.ts`, `scratchpad/regex-lit/B/src/scslre-0.3.0/package.json`, `scratchpad/regex-lit/B/src/detectors/gh-user-RunDevelopment.json`, `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-contributors.json`, `scratchpad/regex-lit/B/check/scslre-blindspot.txt`

### 3.11 Since June 2026 SonarJS splits scslre's output: `slow-regex` (S5852) reports only exponential cases as a vulnerability, `super-linear-regex` (S8786) reports polynomial-only cases as a code smell. VERIFIED (installed 4.2.2 source, SonarJS source and metadata at `14.6.0.46571`, PR #7257, npm tarballs)

- **Citation:** eslint-plugin-sonarjs 4.2.2 `cjs/S5852/*`, `cjs/S8786/*`, `cjs/helpers/regex/rule-template.js` and `extract.js` (installed); SonarJS `packages/analysis/src/jsts/rules/S5852/rule.ts` before (`46d2810cdc`) and after PR #7257, _JS-1825 S5852: only report in case of exponential backtracking + add rule S8786_, by pierre-loup-tristant-sonarsource, merged 17 Jun 2026, https://github.com/SonarSource/SonarJS/pull/7257 ; rule JSON at `14.6.0.46571`; npm tarballs 4.0.3 and 4.1.0 (published 18 Jun 2026).
- **What it says:**
  - Both rules call scslre's `analyse` on each regex. `slow-regex` reports if any report is exponential: "Fix this regular expression that is vulnerable to exponential backtracking," "as it can lead to denial of service". `super-linear-regex` reports if there are non-exponential reports and no exponential one: "Simplify this regular expression to reduce its runtime," "as it has super-linear performance due to backtracking".
  - Before the split (up to 4.0.3), S5852 reported any scslre report: "which is vulnerable to super-linear runtime due to backtracking," "cannot lead to denial of service". 4.1.0 has the new message.
  - Metadata: S5852 is `VULNERABILITY`, security impact HIGH, CWE-1333, tags `type-dependent` and `former-hotspot`. S8786 is `CODE_SMELL`, reliability impact MEDIUM, tags `regex` and `performance`. Both are in the "Sonar way" and "Sonar agentic AI" profiles. Neither has a fix.
  - What they read: regex literals, `RegExp`/`new RegExp` with a pattern built from literals or a `const` initializer, and, only with type information, a string argument to `match`, `matchAll` or `search` on a string. A regex scslre can't parse is skipped: it "does not understand every regexp accepted by the JS parser."
  - `meta.docs.requiresTypeChecking` is `true` for S5852 and `false` for S8786, although both use the same template and the types only add the string-method case. Ultracite's ESLint `worksWithoutTypes` list keeps `slow-regex` in core for that reason.
- **Caveat:** the RSPEC prose (rules.sonarsource.com) wasn't read; the SonarSource/rspec repository is private.
- **For the post:** the vulnerability label now goes only on exponential cases. The more common quadratic ones (3.2), including Hono's advisory (3.15), sit under a performance rule whose message blames backtracking even for Move reports that aren't backtracking (3.10).
- **Text:** `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S5852-rule.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S8786-rule.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S5852-generated-meta.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S8786-generated-meta.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/helpers-regex-rule-template.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/helpers-regex-extract.js`, `scratchpad/regex-lit/B/src/sonarjs-46d2810cdc-S5852-rule.ts`, `scratchpad/regex-lit/B/src/sonarjs-4.0.3-S5852-rule.js`, `scratchpad/regex-lit/B/src/sonarjs-4.1.0-S5852-rule.js`, `scratchpad/regex-lit/B/src/sonarjs-pr-7257.json`, `scratchpad/regex-lit/B/src/sonarjs-14.6.0/S5852.json`, `scratchpad/regex-lit/B/src/sonarjs-14.6.0/S8786.json`, `scratchpad/regex-lit/B/src/ultracite/eslint-sonarjs-worksWithoutTypes.txt`

### 3.12 SonarJS's `regex-complexity` (S5843) is a readability score, not a performance check: it adds points for quantifiers, classes, alternations and lookarounds, weighted by nesting, and reports above 20. VERIFIED (installed 4.2.2 source and metadata)

- **Citation:** eslint-plugin-sonarjs 4.2.2 `cjs/S5843/{rule,config,generated-meta}.js`; SonarJS `S5843.json` at `14.6.0.46571`.
- **What it says:**
  - `DEFAULT_THRESHOLD = 20`, option `threshold`, described as "The maximum authorized complexity." The message: "Simplify this regular expression to reduce its complexity from" N "to the" 20 "allowed."
  - Scoring: each quantifier and lookaround adds the current nesting level, each character class and backreference adds 1, each extra alternative adds points, and nesting grows inside groups, classes, quantifiers and lookarounds. Patterns joined with `+` are scored together.
  - Metadata: `CODE_SMELL`, maintainability MEDIUM, attribute `CLEAR`; remediation is linear in the "number of complexity points over the configurable limit". `requiresTypeChecking: true` (types only add the string-method case); it skips generated files.
- **For the post:** the one regex rule here about people reading the pattern. The Cloudflare regex scores 34 (3.14).
- **Text:** `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S5843-rule.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S5843-config.js`, `scratchpad/regex-lit/B/src/sonarjs-4.2.2/S5843-generated-meta.js`, `scratchpad/regex-lit/B/src/sonarjs-14.6.0/S5843.json`, `scratchpad/regex-lit/B/check/eslint-sonarjs-run.txt`

### 3.13 eslint-plugin-regexp uses the same analyser but splits it differently: its recommended backtracking rule drops Move reports and can fix, and the Move rule is off by default. VERIFIED (docs, source and README at `v3.3.3`)

- **Citation:** Yosuke Ota (ota-meshi) and contributors, eslint-plugin-regexp `v3.3.3` (`8200d299`): `docs/rules/no-super-linear-backtracking.md`, `docs/rules/no-super-linear-move.md`, `lib/rules/no-super-linear-backtracking.ts`, `lib/rules/no-super-linear-move.ts`, `README.md`, `package.json`. https://github.com/ota-meshi/eslint-plugin-regexp
- **What it says:**
  - `no-super-linear-backtracking`: "This rule reports cases of exponential and polynomial backtracking." It's in the recommended configs and autofixable (scslre's `fix()`). It calls `analyse` with `reportTypes: { Move: false }`.
  - Limits: "The rule only implements a very simplistic detection method" and "this rule will never be able to perfectly detect all cases super-linear backtracking." The default `report: "certain"` reports ambiguity only when the rule can prove a rejecting suffix exists.
  - `no-super-linear-move` reports runtime "caused by a regex being moved across the input string." It isn't in a recommended config. It flags `/a+b/` and `/<.*?>/`, and passes `/^\s*foo:/` without the `m` flag.
- **Caveat:** eslint-plugin-regexp isn't installed in the worktree or used by Ultracite; read only.
- **For the post:** the same engine, configured two ways. SonarJS's `super-linear-regex` includes Move reports, which eslint-plugin-regexp's default setup leaves out. That's how SonarJS caught Hono's `split(/\s*,\s*/)` (3.14, 3.15).
- **Text:** `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-v3.3.3-no-super-linear-backtracking.md`, `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-v3.3.3-no-super-linear-move.md`, `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-v3.3.3-no-super-linear-backtracking.ts`, `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-v3.3.3-no-super-linear-move.ts`, `scratchpad/regex-lit/B/src/detectors/ota-meshi_eslint-plugin-regexp-README.md`, `scratchpad/regex-lit/B/src/detectors/eslint-plugin-regexp-v3.3.3-package.json`

### 3.14 My check: what the three SonarJS rules report on the textbook, outage and advisory patterns, and what they can't see. My check (local run)

- **Citation:** ESLint 10.15.0 with eslint-plugin-sonarjs 4.2.2 and @typescript-eslint/parser 8.73.0, run 29 Nov 2026 on `B/cases/eslint/{cases.js,typed.ts,untyped.ts}` with a flat config enabling only `slow-regex`, `super-linear-regex` and `regex-complexity`; scslre 0.3.0 directly via `B/cases/scslre-run.cjs` and `scslre-reporttypes.cjs`.
- **What it says:**
  - `slow-regex`: `/(a+)+$/`, `/^(\w+\s?)*$/`, Zod 3.22.2's email regex (3.15), `new RegExp("(a+)+$")` and `new RegExp(PATTERN)` where `PATTERN` is a `const` string. All are scslre Self reports, exponential.
  - `super-linear-regex`: Hono's `/\s*,\s*/`, Stack Overflow's regex and its `\s+$` form (Move only), and the Cloudflare regex and `.*.*=.*` (Trade and Move).
  - `regex-complexity`: only the Cloudflare regex: "Simplify this regular expression to reduce its complexity from 34 to the 20 allowed".
  - Nothing on Zod's fixed 3.22.3 regex, `/^[a-z0-9-]+$/` or `new RegExp(p)` with a parameter. `s.match("(a+)+$")` is reported only in the typed file.
  - With Move reports dropped, as eslint-plugin-regexp's recommended rule does, Hono's and both Stack Overflow patterns get no report at all (`B/check/scslre-reporttypes.txt`). That's an inference from calling scslre the same way; I didn't run eslint-plugin-regexp.
- **Caveat:** illustrations, not rates. Corpus counts are in `research/corpus/results/security-rules/` (107 `super-linear-regex` hits on eight repos).
- **For the post:** the two outages were both quadratic, not exponential. A rule that reported exponential cases only would have missed both, and Hono's advisory as well (3.15).
- **Text:** `scratchpad/regex-lit/B/check/eslint-sonarjs-run.txt`, `scratchpad/regex-lit/B/check/scslre-run.txt`, `scratchpad/regex-lit/B/check/scslre-reporttypes.txt`

### 3.15 The two ReDoS advisories in the security post fall on either side of SonarJS's split: Zod's is exponential (`slow-regex`), Hono's is a quadratic Move (`super-linear-regex`), and since 13 Oct 2026 both rules run in Oxlint's js-plugins preset. VERIFIED (GitHub advisories, fix commits, Ultracite commit); My check (local run)

- **Citation:** GHSA-m95q-7qp3-xv42 (Zod 3.22.2, CVE-2023-4316, published 28 Sep 2023, CWE-1333) and fix commit colinhacks/zod `2ba00fe2`; GHSA-8j4g-w8fx-2239 (Hono CORS, published 3 Aug 2026, CWE-1333) and fix commit honojs/hono `93fc250d` (4.12.34); Ultracite `7984c6e9` (13 Oct 2026). Cross-reference: `security-rules.md` and `research/corpus/results/security-rules/REPORT.md` (2 of 226 judged advisories flagged).
- **What it says:**
  - Zod "allows an attacker to perform a denial of service while validating emails." The old regex `^([A-Z0-9_+-]+\.?)*[A-Z0-9_+-]@…` nests a quantified group (star height 2). scslre: Self, exponential. The fix adds lookaheads and `([A-Z0-9_+-\.]*)`: no scslre report, and no SonarJS report (3.14).
  - Hono's CORS middleware parsed a header "using a regular expression whose running time is quadratic in the input length." "This parsing runs under the default configuration." The fix replaced `split(/\s*,\s*/)` with `split(',').map((h) => h.trim())`. scslre: one Move report. My check: in Node, a 50,000-space header took 3.9 s to split; in Bun, 589 ms.
  - Ultracite's commit message: "The security rules research found Oxlint's js-plugins preset missing" `slow-regex` and three others; the preset now lists them. So the REPORT's line that `slow-regex` isn't in js-plugins describes the presets before `7984c6e9`.
- **For the post:** use the pair to show the split. Both fixes removed the regex's ambiguity or the regex itself; neither added an input-length cap.
- **Text:** `scratchpad/regex-lit/B/src/ghsa-m95q-7qp3-xv42.json`, `scratchpad/regex-lit/B/src/ghsa-8j4g-w8fx-2239.json`, `scratchpad/regex-lit/B/src/zod-commit-2ba00fe2.json`, `scratchpad/regex-lit/B/src/hono-commit-93fc250d.json`, `scratchpad/regex-lit/B/src/ultracite/7984c6e9-message.txt`, `scratchpad/regex-lit/B/check/scslre-run.txt`, `scratchpad/regex-lit/B/check/engine-compare-run.txt`

### 3.16 ECMA-262: evaluating a regex literal creates a new RegExp object every time. That has been the rule since ES5 (2009); in ES3 a literal was one object, created before its function ran. VERIFIED (ES3 1999 PDF, ES5.1, current draft)

- **Citation:** Ecma International, _ECMA-262_ 3rd edition (December 1999) §7.8.5; 5.1 edition (2011) §7.8.5 and Annex E; ECMAScript 2027 draft (served 29 Nov 2026) §13.2.7.3 Runtime Semantics: Evaluation. https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html
- **What it says:**
  - ES3: a literal is converted to a RegExp object when it's scanned. "The object is created before evaluation of the containing program or function begins." Evaluating it "does not create a new object."
  - ES5.1: a literal is "converted to a RegExp object (see 15.10) each time the literal is evaluated." Annex E lists the change: "Regular expression literals now return a unique object each time the literal is evaluated." and notes it is detectable by programs "sensitive to the shared side effects".
  - Draft: `PrimaryExpression : RegularExpressionLiteral` evaluates to "Return ! RegExpCreate(pattern, flags)."
- **Caveat:** the spec defines objects, not compilation; engines share the compiled form (3.17). The `lastIndex` side of this belongs to the spec helper.
- **For the post:** the semantic fact behind both hoisting rules. Hoisting a literal recreates ES3's shared object by hand, which is why hoisting a `g` regex changes behaviour rather than just speed (3.19–3.21).
- **Text:** `scratchpad/regex-lit/B/text/ecma262-3rd-1999.txt`, `scratchpad/regex-lit/B/text/ecma262-5.1.txt`, `scratchpad/regex-lit/B/text/ecma262-draft-expressions.txt`

### 3.17 In V8 a regex literal in a function compiles once: each evaluation copies a cached boilerplate that shares the compiled data, and `new RegExp` finds earlier compilations in a cache keyed by source and flags. VERIFIED (V8 source at `13.6.233.17`); ANECDOTAL (V8 engineer's mailing-list reply); Vendor (Google)

- **Citation:** V8 `13.6.233.17`: `src/runtime/runtime-literals.cc` (`Runtime_CreateRegExpLiteral`), `src/builtins/builtins-constructor-gen.cc` (`CreateRegExpLiteral`), `src/regexp/regexp.cc` (`RegExp::Compile`), `src/codegen/compilation-cache.h`; Jakob Gruber, reply in _V8 Regex Optimizations_, v8-users, 23 Oct 2019, https://groups.google.com/g/v8-users/c/K1dUxqpqRvQ/m/uBgJ42PMAgAJ
- **What it says:**
  - Literal sites: "JSRegExp literal sites are initialized in a two-step process:" the first evaluation creates a plain object, the second stores a boilerplate in the function's feedback vector, and after that "callers should instead copy the boilerplate into a new JSRegExp". The fast path allocates a `JSRegExp`, copies the boilerplate's data, source and flags, and sets `lastIndex` to 0, so the copy shares the parsed and compiled `RegExpData`. Without a feedback vector: "We don't have a vector; don't create a boilerplate, simply construct a" plain regex.
  - Constructor: `RegExp::Compile` first looks up the compilation cache; "Caching is based only on the pattern and flags,". The cache has two generations ("The number of generations for the RegExp sub cache.") and drops the oldest at each mark-compact garbage collection (`MarkCompactPrologue`).
  - Parse at creation, compile at first use: creation parses the pattern ("Throw an exception if we fail to parse the pattern.") and stores data; Irregexp code is generated on the first exec (`EnsureCompiledIrregexp`). Gruber: "a regexp is compiled lazily at the first exec call." "we cache compilation artifacts keyed on {pattern,flags}," and "constructing a regexp instance is expected to be cheaper from a literal" than from the constructor.
  - The tier-up counter is on the shared data (1.21), so copies of a literal tier up together.
- **Caveat:** read from source, not traced. Other engines differ (3.18 has Bun numbers). The cache is an implementation detail with no stability promise.
- **For the post:** the premise that a regex literal is recompiled on every call is false in V8. What a hot function pays for an inline literal is one small object allocation per call. For a constructor, it's a cache lookup plus the allocation.
- **Text:** `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_runtime_runtime-literals.cc`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_builtins_builtins-constructor-gen.cc`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_regexp_regexp.cc`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_codegen_compilation-cache.h`, `scratchpad/regex-lit/B/src/v8-13.6.233.17/src_codegen_compilation-cache.cc`, `scratchpad/regex-lit/B/text/v8-users-regex-optimizations.txt`

### 3.18 My check: hoisting a regex literal saves about 0.3 ns a call in Node (2 ns for a long pattern) and nothing measurable in Bun; hoisting a `new RegExp` saves 30–100 ns a call. My check (local run)

- **Citation:** `B/cases/bench/hoist-bench.mjs`, run 29 Nov 2026 on an Apple M1 Pro with Node v24.14.1 (V8 13.6.233.17-node.44) and Bun 1.4.5. Raw output: `B/check/hoist-bench-node.txt`, `B/check/hoist-bench-bun.txt`.
- **Method:** one variant per process; 1,000 input strings (a third digits-only); 500,000 warm-up calls; then 21 timed rounds of 1,000,000 calls, reporting the median, min and max ns per call; a match count kept the work live. Three repetitions of all eight variants, interleaved.
- **What it says (ranges of the medians across the three repetitions):** within a run, min to max was 0.2–0.5 ns for the short literal and 1.1–2.4 ns for the email literal, about the size of its 2 ns gap, but the medians repeated to within 0.3 ns.
  - Node: `/^\d+$/` inline 14.6–14.7 ns, hoisted 14.2–14.5. Zod's 3.22.3 email regex with `i` inline 41.1–41.3, hoisted 39.1–39.2. `new RegExp("^\\d+$")` inline 61.2–63.8, hoisted 14.2–14.5. Email regex via `new RegExp(src, "i")` inline 140.9–142.6. A pattern string built each call 92.2–94.5.
  - Bun: `/^\d+$/` inline 4.2, hoisted 4.2–4.4. Email literal inline 21.6–22.3, hoisted 21.6–22.3. `new RegExp("^\\d+$")` inline 35.6–36.2, hoisted 4.1–4.2. Email `new RegExp` inline 24.1–24.6. Built string 61.7–62.4.
- **Caveat:** a microbenchmark of `test` on short strings in a tight loop. It measures per-call overhead and nothing about garbage-collection pressure in a real app, cold code or startup. The one-time compile cost is the same either way, since compilation is lazy (3.17). Don't quote these as rates.
- **For the post:** the measured case for hoisting is the constructor in a loop, which React Doctor flags. The literal case, which Biome flags, is within noise in Bun and a few percent in Node.
- **Text:** `scratchpad/regex-lit/B/check/hoist-bench-node.txt`, `scratchpad/regex-lit/B/check/hoist-bench-bun.txt`

### 3.19 Biome's `useTopLevelRegex` (1.8.0, 2024) flags every regex literal inside a function, has no fix, and upstream doesn't recommend it; it began as a maintainer's intuition, and a reviewer's request for evidence was answered by citing MDN's RegExp page. VERIFIED (`biome explain`, source at `@biomejs/biome@2.6.9`, issues #2148 and #2872, PRs #2794 and #2926)

- **Citation:** Biome `crates/biome_js_analyze/src/lint/performance/use_top_level_regex.rs` at `cfef4254`; `biome explain useTopLevelRegex` (2.6.9); biomejs/biome #2148, _Implement rule `useTopLevelRegex`_, ematipico, 21 Mar 2024; PR #2794 (dyc3, merged 15 May 2024); #2872 and PR #2926 (lucasweng, merged 21 May 2024), which skip `g` and `y`.
- **What it says:**
  - Docs: "Regex literals create a new RegExp object when they are evaluated." "this rule is not recommended for all cases." "Placing regex literals at the top level can hurt startup times." It "ignores regular expressions with the" `g` and `y` flags, "as they maintain internal state and can cause" side effects in `test` and `exec`.
  - Summary: "No fix available.", default severity warn, "Available from version: 1.8.0", group `performance`; the source has `recommended: false`. The query is `JsRegexLiteralExpression`, so `new RegExp(...)` is never checked. Static class blocks and static properties count as top level.
  - Diagnostic: "This can lead to performance issues if this function is called frequently."
  - #2148: ematipico wrote "regex requires a parsing phase, which could be expensive for some long ones." and "I'm sure there is some optimisation," but "recreating a new regex every time we call the function" "is definitely not optimal." arendjr: hoisting "will cause startup performance of the bundle to suffer." and "So I'm not sure I would recommend enabling the rule by default,". RiESAEX: "Because Regex has internal state, lifting or inlining it is a danger task" "for both humans and compilers."
  - PR #2794 review: ematipico proposed "Regex literals are parsed every time they are used" "to create a new RegExp object." Conaclos: "Is this true? I was not aware of that." "It could be nice to have some links to resources that give some evidence." dyc3: "I was slightly wrong. Fixed and added a source." The merged doc text cites the MDN RegExp page. No measurement appears in the thread.
  - The docs' example, `/[a-Z]*/`, isn't a valid regex: Node throws "Range out of order in character class" (`B/check/biome-example-regex-node.txt`).
- **Caveat:** project docs and discussion; no benchmark from Biome.
- **For the post:** the rule's premise (parsing on every call) is the one 3.17 rules out for V8, and its scope (literals only) is the case 3.18 finds cheapest. The history shows it was proposed on intuition and questioned by a maintainer during review.
- **Text:** `scratchpad/regex-lit/B/check/biome-explain-useTopLevelRegex.txt`, `scratchpad/regex-lit/B/src/biome-2.6.9/use_top_level_regex.rs`, `scratchpad/regex-lit/B/src/biome-issue-2148.json`, `scratchpad/regex-lit/B/src/biome-issue-2148-comments.json`, `scratchpad/regex-lit/B/src/biome-pr-2794.json`, `scratchpad/regex-lit/B/src/biome-pr-2794-review-comments.json`, `scratchpad/regex-lit/B/src/biome-pr-2794-files.json`, `scratchpad/regex-lit/B/src/biome-issue-2872.json`, `scratchpad/regex-lit/B/src/biome-pr-2926.json`, `scratchpad/regex-lit/B/check/biome-example-regex-node.txt`

### 3.20 React Doctor's `js-hoist-regexp` flags only `new RegExp` with a constant pattern inside a loop or array callback; until July 2026 it also told you to hoist `g` and `y` regexes, which changes results. ANECDOTAL (project source, PR and docs)

- **Citation:** millionco/react-doctor at `react-doctor@0.9.23` (`dfffab3b`), `packages/oxlint-plugin-react-doctor/src/plugin/rules/js-performance/js-hoist-regexp.ts`; installed oxlint-plugin-react-doctor 0.9.23 (`dist/core.js`, `dist/index.js`); PR #1189, _fix(rule): preserve stateful RegExp loop semantics (MVP)_, aidenybai, merged 13 Jul 2026; rule page https://react.doctor/docs/rules/react-doctor/js-hoist-regexp
- **What it says:**
  - Title "RegExp built inside a loop", severity warn. The recommendation: move it "to a constant outside the loop so it isn't rebuilt on every pass". The message begins with the code `new RegExp()`, then "rebuilds the pattern on every loop pass." "Move it to a constant outside the loop."
  - Scope: `new RegExp(...)` and `RegExp(...)` calls whose pattern is a literal or a template with no expressions, inside loops (array iteration callbacks count as loops). Regex literals are never reported, though the recommendation mentions "large regex literals".
  - PR #1189: the rule had been recommending hoisting `g` and `y` regexes even though their `lastIndex` "changes repeated loop results." The fix keeps stateful constructions in place, except as the direct argument of `replaceAll` on a proven string, and records a runtime witness: fresh `[true,true,true]` against hoisted `[true,false,true]`.
  - The rule page (labelled for 0.9.3) is written for agents. It says to "Move only loop-invariant, non-stateful RegExp construction out of a measured hot loop", lists the required evidence as source code, runtime behavior and measurement, and warns: "The diagnostic proves only that the detector’s modeled source pattern matched."
- **Caveat:** one project's code and docs. The page's instructions are aimed at agents; read as data.
- **For the post:** the rule targets the case my benchmark finds worth fixing (3.18), and its own docs ask for a measurement before acting. Its g/y history shows the semantic trap is real.
- **Text:** `scratchpad/regex-lit/B/src/react-doctor-0.9.23/rule-js-hoist-regexp.ts`, `scratchpad/regex-lit/B/src/react-doctor-pr-1189.json`, `scratchpad/regex-lit/B/text/react-doctor-docs-js-hoist-regexp.txt`

### 3.21 Vercel's agent skill "Hoist RegExp Creation" rates the gain LOW-MEDIUM with no measurement, and the example it marks Incorrect is a dynamic pattern that can't be hoisted. ANECDOTAL (vendor agent-instruction file); Vendor (Vercel)

- **Citation:** vercel-labs/agent-skills `skills/react-best-practices/rules/js-hoist-regexp.md` at `5a37a632` (added in `7f05869a`, 14 Jan 2026). https://github.com/vercel-labs/agent-skills
- **What it says:**
  - Front matter: `impact: LOW-MEDIUM`, `impactDescription: avoids recreation`.
  - "Don't create RegExp inside render." "Hoist to module scope or memoize with" `useMemo()`.
  - The example marked Incorrect builds a `new RegExp` from a template literal around the `query` prop, with flags `gi`, so it can only be memoized. The one marked Correct adds `escapeRegex(query)`, which fixes a regex-injection bug the hoisting doesn't cause.
  - It warns that a global regex has mutable `lastIndex`, with `regex.test('foo')` returning true and then false.
- **Caveat:** a vendor's instructions for coding agents, with no benchmark; the file came in with the skill's initial import, so its own history is short.
- **For the post:** agents get this advice in plain words. The useful part is the warning about `g`; the performance claim is unmeasured.
- **Text:** `scratchpad/regex-lit/B/src/vercel-agent-skills-js-hoist-regexp.md`, `scratchpad/regex-lit/B/src/vercel-agent-skills-commits-js-hoist-regexp.json`

### 3.22 My check: on the same nine cases, Biome's rule and React Doctor's flag disjoint sets: Biome only the literals, React Doctor only the constructors. My check (local run)

- **Citation:** `B/cases/hoist/hoist.js`, run with Biome 2.6.9 (only `useTopLevelRegex` on) and Oxlint 1.95.0 with oxlint-plugin-react-doctor 0.9.23 (only `js-hoist-regexp` on), 29 Nov 2026.
- **What it says:**
  - Biome: line 3 (`/^\d+$/` in a function) and line 4 (the same literal in a loop). Not the hoisted constant, not `/a/g`, and none of the four constructors.
  - React Doctor: line 5 (`new RegExp("^\\d+$")` in a `for…of`) and line 7 (`new RegExp("^\\d+:")` in a `.map` callback). Not the literal in a loop, not `new RegExp("a", "g")`, not `new RegExp(p)` with a parameter.
  - No case was flagged by both.
- **Caveat:** nine hand-written lines.
- **For the post:** The advice to hoist regexes means two different rules in Ultracite's presets. The one on by default in Biome core covers the cheap case, and the opt-in one covers the expensive case (3.18). See the notes for Hayden.
- **Text:** `scratchpad/regex-lit/B/check/hoist-biome-run.txt`, `scratchpad/regex-lit/B/check/hoist-oxlint-react-doctor-run.txt`

### 3.23 What the hoisting rules' docs say about `g` and `y`. VERIFIED (the docs and sources in 3.19–3.21)

- **What it says:**
  - Biome skips `g` and `y` (since PR #2926, May 2024) because they "maintain internal state" (3.19).
  - React Doctor skipped nothing until PR #1189 (July 2026); now it skips them unless the regex goes straight to `replaceAll` on a string (3.20).
  - Vercel's skill warns about `lastIndex` but doesn't say to leave `g` regexes in place (3.21).
  - ES3 already had the hazard: one shared literal object meant one shared `lastIndex`. ES5's Annex E notes that the change is detectable by programs sensitive to those shared side effects (3.16).
- **For the post:** any advice to hoist needs the `g`/`y` exception. Biome added it six days after the rule merged; React Doctor added it in July 2026.
- **Text:** `scratchpad/regex-lit/B/check/biome-explain-useTopLevelRegex.txt`, `scratchpad/regex-lit/B/src/react-doctor-pr-1189.json`, `scratchpad/regex-lit/B/src/vercel-agent-skills-js-hoist-regexp.md`, `scratchpad/regex-lit/B/text/ecma262-5.1.txt`

---

## 4. Readability and named groups

4.1–4.5 are the human studies. 4.6–4.11 are named groups and extended mode in other languages, from their docs and changelogs. 4.12 is how naming a group interacts with numbering. 4.13 is TC39's extended-mode proposal.

### 4.1 The one controlled comprehension study compared equivalent regexes written different ways: octal and hex escapes hurt, and named groups weren't tested. VERIFIED (accepted-version PDF from NSF PAR; Crossref record)

- **Citation:** Carl Chapman, Peipei Wang and Kathryn T. Stolee, _Exploring Regular Expression Comprehension_, ASE 2017, pp. 405–416, https://doi.org/10.1109/ASE.2017.8115653 ; PDF https://par.nsf.gov/servlets/purl/10064124
- **What it says:**
  - "We found that some regex expression representations are more understandable than others." The abstract's example: a range such as `[0-9]` "is often more understandable than a default character class" such as `[\d]`.
  - Size: "A total of 60 regexes were evaluated, constructing 42 pairs" and "Each regex pattern was evaluated by 30 participants." 180 participants in all; one pair was dropped for a design flaw, leaving 41 pairs over 58 regexes.
  - Implications: "it is easier to understand regexes that do not use hex or octal characters", repetition operators such as `?` "can decrease comprehension", and ranges are "often more understandable than" `\w`.
  - The significant pairwise differences (α < 0.05): in composition, `(\{|\})` over `([}{])` (alternation over a class), literals over hex once and literals over octal twice; in matching, the spelled-out alternation `(deedo|deedodo)` over `(deedo(do)?)`, and literals over octal twice. Two of the composition differences conflicted with the matching scores.
  - DFA size mattered in the opposite direction from intuition: "The larger the DFA of a regex (up to size eight)," "the more understandable it was." The authors note the range tested was two to eight states.
  - Named groups appear only in future work: the paper lists a backreference equivalence class, `(X)q\1 ≡ (?P<name>X)q\g<name>`, as a model it did not test.
- **Method:** Amazon Mechanical Turk; workers had to pass a five-question regex qualifier; each task showed 10 regexes, asked which of five strings each matched, and asked for one matching string. Regexes were trimmed from a Python corpus of 13,597 patterns.
- **Caveat:** crowd workers, not developers in context; "Participants evaluated regular expressions on MTurk," and the authors say the setting "may not be reflective enough" of real practice. Tiny regexes only. Python semantics.
- **For the post:** the only experiment on regex readability tests character classes, repetition and escapes, not names, comments or flags. Use it to say readability of regex syntax has been measured once, on small patterns, and that named groups are untested.
- **Text:** `scratchpad/regex-lit/C/text/chapman-ase2017-comprehension.txt`, `scratchpad/regex-lit/C/src/crossref-chapman-ase2017.json`

### 4.2 Professional developers say regexes are valuable and hard to read; most don't know about ReDoS. VERIFIED (arXiv full text of the ASE 2019 paper; Crossref record)

- **Citation:** Louis G. Michael IV, James Donohue, James C. Davis, Dongyoon Lee and Francisco Servant, _Regexes are Hard: Decision-making, Difficulties, and Risks in Programming Regular Expressions_, ASE 2019, pp. 415–426, https://doi.org/10.1109/ASE.2019.00047 ; arXiv 2303.02555 (posted 5 Mar 2023), https://arxiv.org/abs/2303.02555
- **What it says:**
  - Sample: "We obtained survey responses from 121 developers for our first survey and 158" for the second (279 in all), plus 17 interviews.
  - Value: "88% of developers agreed that regexes were valuable to their job." (first survey, n = 121).
  - Difficulty: "65% of respondents agreed that they" found regexes daunting when learning, and "most developers (70%) disagreed with the statement that" "regular expressions are more readable than other code". The paper doesn't say which survey these two come from; the surrounding text describes the first survey's questions.
  - In interviews regex syntax was "terse", "cryptic" and "Illegible gibberish"; developers blamed "lack of comments/documentation, poor style".
  - The documentation tactic developers described is extended mode in all but name: "break regexes across multiple lines, providing a comment about each individual part", and the authors add: "This is not a universally supported feature across all regex implementations,".
  - Developers disagreed on whether regexes need documentation at all; some "would consider them self documenting,".
  - Portability: second-survey developers "worry about syntactic and semantic differences (over 50%)". Security: "Only 38% of all surveyed developers knew of the possible vulnerability." (ReDoS, n = 279).
- **Method:** two surveys (one inside a large media company, one by snowball sampling and message boards), open coding of free responses, semi-structured interviews.
- **Caveat:** self-report; percentages are read off figures for some questions; the arXiv copy is a 2023 posting of the 2019 paper.
- **For the post:** the people the rules serve say regexes are less readable than other code, and the fix they reach for (multi-line, commented regexes) isn't available in JavaScript (4.13). The 38% ReDoS awareness figure is the human baseline for 9.1–9.4.
- **Text:** `scratchpad/regex-lit/C/text/michael-ase2019-regexes-are-hard.txt`, `scratchpad/regex-lit/C/src/crossref-regexes-hard.json`

### 4.3 In 1,645 Python projects, capture groups were in half of all patterns and named groups in 6.7%; the 18 developers surveyed preferred numbered references. VERIFIED (author PDF; Crossref record)

- **Citation:** Carl Chapman and Kathryn T. Stolee, _Exploring Regular Expression Usage and Context in Python_, ISSTA 2016, pp. 282–293, https://doi.org/10.1145/2931037.2931073 ; PDF https://kstolee.github.io/assets/papers/2016issta.pdf
- **What it says:**
  - Corpus: "we scanned 3,898 Python projects, 42.2% (1,645) of which use the re module." 53,894 call sites; after dropping calls with flags or dynamic patterns, 13,597 distinct patterns.
  - Flags: "Of all utilizations, 87.3% had no flag, or explicitly specified the default flag." The 12.7% with flags were left out of the feature analysis, so the paper gives no count for `re.VERBOSE` specifically.
  - Feature table (patterns out of 13,597; projects out of 1,645): capture groups 7,130 (52.4%) and 1,194 (72.6%); non-capturing groups 791 (5.8%) and 404 (24.6%); named groups `(?P<name>x)` 915 (6.7%) and 354 (21.5%); inline options `(?i)` 231 (1.7%) and 154 (9.4%); numbered backreferences 60 (0.4%) and 84 (5.1%); named backreferences `(?P=name)` 17 (0.1%) and 28 (1.7%).
  - Survey: "The survey was completed by 18 participants (82% response rate)". Asked about numbered or named backreferences, 12 (66%) always used numbered and 6 said it depends; "No participants preferred named capture groups." The authors conclude this "corroborates our findings that numbered are generally preferred over named capture groups."
  - Pain points (open question, n = 18): "hard to compose" 11 (61%), "hard to read" 7 (39%), inconsistency across implementations 3 (17%).
- **Caveat:** the survey question was about backreferences, and the corpus count that backs it is named backreferences (1.7% of projects), not named groups (21.5%), so the conclusion that numbered groups are preferred is a stretch. 18 respondents. Python, 2016.
- **For the post:** the only adoption number for named groups in real code: about a fifth of regex-using Python projects had one, a decade ago. Nobody has measured whether they help.
- **Text:** `scratchpad/regex-lit/C/text/chapman-issta2016-python-usage.txt`, `scratchpad/regex-lit/C/src/crossref-chapman-issta2016.json`

### 4.4 Writing regexes to pass tests: 29 students fully passed 28 of 94 attempts, and copy-pasting from another language caused compile errors. VERIFIED (accepted-version PDF from NSF PAR; Crossref record)

- **Citation:** Gina R. Bai, Brian Clee, Nischal Shrestha, Carl Chapman, Cimone Wright and Kathryn T. Stolee, _Exploring Tools and Strategies Used During Regular Expression Composition Tasks_, ICPC 2019, pp. 197–208, https://doi.org/10.1109/ICPC.2019.00039 ; PDF https://par.nsf.gov/servlets/purl/10100320
- **What it says:**
  - "In this study, 29 students are tasked with composing regular expressions" in Java against JUnit tests, for one hour, with any tools.
  - "participants were 30% successful (28 of 94 attempts) at achieving a 100% pass rate" on the tests.
  - "compile errors often arise when participants searched for a result and copy/pasted" a regex from another language.
- **Caveat:** students, Java, a lab hour; exploratory.
- **For the post:** composition is hard even with tests in hand, and reuse across dialects fails at the syntax level; pairs with 5.1.
- **Text:** `scratchpad/regex-lit/C/text/par-10100320.txt`, `scratchpad/regex-lit/C/src/crossref-chapman-ase2017.json`

### 4.5 No study measures whether named groups, inline comments or verbose mode make regexes easier to understand. Negative finding

- **Searched:** the full texts of 4.1–4.4, 5.1, 5.3 and 9.3 for named groups, comments, `VERBOSE`, `/x` and free-spacing; web searches for comprehension or readability experiments on named capture groups, verbose mode or regex comments (29 Nov 2026); arXiv title search for regex papers (all years) and abstract search for regex plus comprehension.
- **Found:**
  - 4.1 tests none of them and lists a named-backreference equivalence only as future work.
  - 4.2 records developers asking for multi-line commented regexes, but measures nothing.
  - 4.3 counts named groups in Python code and asks 18 people about named backreferences.
  - Çakar et al. (9.3) say "Prior work has shown the difficulty of comprehending and comparing regexes" but "no validated formulae exist" to rank regexes by comprehensibility.
- **Caveat:** a negative search result; theses and non-English venues weren't covered (Iowa State's repository blocked the 2016 thesis behind 4.3).
- **For the post:** say plainly that the case for `prefer-named-capture-group` is an argument from self-documentation, not from measured comprehension.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2503.20579-reuse-all-you-need.txt`

### 4.6 Python invented the `(?P<name>...)` syntax; its re module had named groups, `(?x)` verbose mode and `(?#...)` comments from 1.5. VERIFIED (Python 1.5 library reference; CPython `Misc/HISTORY`, HOWTO and `re` docs at `v3.14.0`)

- **Citation:** Python 1.5 Library Reference, "Regular Expression Syntax", https://docs.python.org/release/1.5/lib/node65.html ; CPython `Misc/HISTORY` ("From 1.5a3 to 1.5a4"), `Doc/howto/regex.rst` and `Doc/library/re.rst` at tag `v3.14.0`, https://github.com/python/cpython/tree/v3.14.0/Doc
- **What it says:**
  - Python 1.5's reference lists `(?iLmsx)`, `(?:...)`, `(?P<name>...)`, `(?P=name)` and `(?#...)`. Of named groups: "A symbolic group is also a numbered group," and of `(?#...)`: "A comment; the contents of the parentheses are simply ignored."
  - The PCRE-based module arrived in a 1.5 alpha: "A completely new re.py module is provided" (thanks to Andrew Kuchling, Tim Peters and Jeffrey Ollie), using Philip Hazel's PCRE.
  - The HOWTO today: "The syntax for a named group is one of the Python-specific extensions:" and when `?` is followed by `P`, "you know that it's an extension that's specific to Python."
  - `re.VERBOSE` "allows you to write regular expressions that look nicer and are more readable" by ignoring whitespace and treating `#` as a line comment.
- **Caveat:** the 1.5 release date isn't on the pages saved (python.org's 1.5 page redirects to 1.5.2, released 13 April 1999); the HISTORY file has no dates for the alphas.
- **For the post:** named groups and verbose mode are a 1990s idea. JavaScript got named groups 20 years later (1.12) and still has no verbose mode (4.13).
- **Text:** `scratchpad/regex-lit/C/text/py15-lib-node65-re-syntax.txt`, `scratchpad/regex-lit/C/src/lang/cpython-v3.14.0-Misc-HISTORY`, `scratchpad/regex-lit/C/src/lang/cpython-v3.14.0-howto-regex.rst`, `scratchpad/regex-lit/C/src/lang/cpython-v3.14.0-library-re.rst`, `scratchpad/regex-lit/C/text/python-org-release-1.5.txt`

### 4.7 Perl added `(?<NAME>...)` in 5.10.0, accepts Python's spelling, and its manual says regex syntax was built for compactness over legibility. VERIFIED (perl5100delta, perl5260delta and perlre at `v5.40.0`)

- **Citation:** Perl 5 Porters, `perl5100delta` ("what is new for perl 5.10.0"), `perl5260delta` and `perlre`, `pod/` at tag `v5.40.0`, https://github.com/Perl/perl5/tree/v5.40.0/pod
- **What it says:**
  - 5.10.0: "It is now possible to name capturing parenthesis in a pattern" with `(?<NAME>....)`, `\k<NAME>` and the `%+`/`%-` hashes (Yves Orton).
  - Numbering stays sequential, unlike .NET: the delta explains that `$2` is the named group in `/(A)(?<B>B)(C)(?<D>D)/` and adds "This is considered a feature."
  - perlre: "As of Perl 5.10.0, Perl supports several Python/PCRE-specific extensions", including `(?P<NAME>pattern)`.
  - perlre on the syntax: "These rules were designed for compactness of expression, rather than legibility and maintainability." `/x` lets you "break up your regular expression into more readable parts." with `#` comments.
  - 5.26 added `/xx`: "TAB and SPACE characters within a bracketed character class are generally ignored".
- **Caveat:** when `/x` itself arrived (Perl 5.000, 1994) isn't in any saved file; no `perl5000delta` exists at the tag.
- **For the post:** Perl's own manual is a good primary source for the claim that regex syntax trades readability for brevity, and for verbose mode as the long-standing answer.
- **Text:** `scratchpad/regex-lit/C/src/lang/perl-v5.40.0-perl5100delta.pod`, `scratchpad/regex-lit/C/src/lang/perl-v5.40.0-perlre.pod`, `scratchpad/regex-lit/C/src/lang/perl-v5.40.0-perl5260delta.pod`

### 4.8 PCRE took Python's syntax in 4.0 (February 2003) and added the Perl 5.10 and .NET spellings in 7.0 (December 2006). VERIFIED (PCRE1 ChangeLog, Wayback capture)

- **Citation:** Philip Hazel, PCRE1 `ChangeLog` (to 8.45), https://www.pcre.org/original/changelog.txt , read from the Wayback capture of 24 Jan 2022, https://web.archive.org/web/20220124025612/http://www.pcre.org/original/changelog.txt
- **What it says:**
  - Version 4.0 (17-Feb-03), item 36: "Added support for named subpatterns." using the Python syntax, with `(?P>name)` "which is a PCRE extension to the Python extension."
  - Version 7.0 (19-Dec-06), item 34: features from the coming Perl 5.10 were mostly "syntactic alternatives for features that PCRE had previously implemented using the Python syntax"; `(?<name>...)` and `(?'name'...)` were added, and "The new forms, as well as being in Perl 5.10, are also .NET compatible."
- **Caveat:** pcre.org refused direct fetches; the 2022 capture is the 8.45 ChangeLog.
- **For the post:** the `(?<name>...)` spelling JavaScript adopted traces to .NET and Perl 5.10, not to Python, the language that introduced named groups.
- **Text:** `scratchpad/regex-lit/C/src/lang/pcre1-changelog-wb2021.txt`

### 4.9 Java added named groups in Java 7; comments mode was already there. VERIFIED (Java SE 7 API docs)

- **Citation:** Oracle, Java SE 7 API, `java.util.regex.Matcher` and `java.util.regex.Pattern`, https://docs.oracle.com/javase/7/docs/api/java/util/regex/Matcher.html , https://docs.oracle.com/javase/7/docs/api/java/util/regex/Pattern.html (read 29 Nov 2026)
- **What it says:**
  - `Matcher.group(String name)` returns the text "captured by the given named-capturing group during the previous match operation." and is marked Since 1.7.
  - `Pattern.COMMENTS`: "Permits whitespace and comments in pattern." "Comments mode can also be enabled via the embedded flag expression (?x)."
- **Caveat:** "Since: 1.7" is the API tag, not a release note.
- **Text:** `scratchpad/regex-lit/C/text/java7-Matcher.txt`, `scratchpad/regex-lit/C/text/java7-Pattern.txt`

### 4.10 .NET supports `(?<name>...)` and `(?'name'...)` and numbers named groups after unnamed ones; its docs go back only to .NET Framework 1.1. VERIFIED (Microsoft Learn, read 29 Nov 2026); Vendor (Microsoft)

- **Citation:** Microsoft Learn, _Grouping Constructs in Regular Expressions_, https://learn.microsoft.com/en-us/dotnet/standard/base-types/grouping-constructs-in-regular-expressions ; `Regex.GetGroupNames`, https://learn.microsoft.com/en-us/dotnet/api/system.text.regularexpressions.regex.getgroupnames
- **What it says:**
  - Named matched subexpressions use `(?<name>subexpression)` or `(?'name'subexpression)`, and "Named matched subexpressions are numbered consecutively from left to right after matched subexpressions."
  - The `GetGroupNames` page's earliest .NET Framework moniker is `netframework-1.1`.
- **Caveat:** the lead's .NET 1.0 date couldn't be confirmed; Microsoft Learn doesn't document 1.0. Perl's 5.10 delta (4.7) and PCRE 7.0 (4.8) show .NET had the syntax by 2006–2007.
- **Text:** `scratchpad/regex-lit/C/text/dotnet-grouping-constructs.txt`, `scratchpad/regex-lit/C/src/lang/dotnet-regex-getgroupnames.html`

### 4.11 Ruby 1.9.1 added the named-capture methods, and in Ruby a named group turns off the unnamed ones. VERIFIED (Ruby `NEWS-1.9.1` and `_regexp.rdoc` at `v3_4_0`)

- **Citation:** Ruby core, `doc/NEWS/NEWS-1.9.1` and `doc/_regexp.rdoc` at tag `v3_4_0`, https://github.com/ruby/ruby/tree/v3_4_0/doc
- **What it says:**
  - NEWS-1.9.1 lists `Regexp#named_captures`, `Regexp#names` and `MatchData#names` among new methods.
  - Current docs: names are written `?<name>` or `?'name'`, and "When a regexp contains a named capture, there are no unnamed captures:".
  - Only when a regexp with named groups appears before `=~` are the captures assigned to local variables.
- **Caveat:** the lead's Oniguruma isn't named in the saved NEWS file; that Ruby 1.9 moved to Oniguruma wasn't checked against a primary source.
- **Text:** `scratchpad/regex-lit/C/src/lang/ruby-v3_4_0-NEWS-1.9.1`, `scratchpad/regex-lit/C/src/lang/ruby-v3_4_0-_regexp.rdoc`

### 4.12 Naming a group never changes group numbers in JavaScript, but it can in .NET and Ruby. VERIFIED (Lingua Franca Table 4; docs in 4.7, 4.10, 4.11); My check (local run)

- **Citation:** Davis et al., FSE 2019 (5.1), Table 4, "Nuanced" row; plus 4.7, 4.10, 4.11. My check: Node v24.14.1, `scratchpad/regex-lit/C/cases/named-numbering.mjs`, output in `scratchpad/regex-lit/C/check/named-numbering.node.txt` (29 Nov 2026).
- **What it says:**
  - Lingua Franca's witness `/(a)(?<b>b)/`, "Named and unnamed capture groups?", is "Both" in JavaScript, Java, PHP and Perl, "Named only" in Ruby, and a syntax error in Python, Go and Rust, which in 2018 spelled it `(?P<b>...)`.
  - My check: `/(x)(?<foo>y)(z)/.exec("xyz")` gives `["xyz","x","y","z"]` with `groups.foo === "y"`, the same numbering as `/(x)(y)(z)/`.
- **Caveat:** a single-line run; Ruby and .NET weren't run.
- **For the post:** in JavaScript, adding a name to an existing group is safe for code that reads `match[2]`; the same edit in Ruby or .NET renumbers groups. Relevant when a rule asks for names and an agent applies the change.
- **Text:** `scratchpad/regex-lit/C/text/par-10105728-layout.txt`, `scratchpad/regex-lit/C/check/named-numbering.node.txt`

### 4.13 JavaScript's extended mode (`x` flag and comments) has been at Stage 1 since October 2021, and its line comments wouldn't work in regex literals. VERIFIED (proposal README at `a0842a48`; TC39 notes for 27 Oct 2021; proposals list at `c688b97e`)

- **Citation:** Ron Buckton, _Regular Expression Extended Mode and Comments for ECMAScript_, https://github.com/tc39/proposal-regexp-x-mode (README at `a0842a48`, last commit 28 Oct 2021); TC39 meeting notes, 27 Oct 2021, "RegExp extended mode and comments", https://github.com/tc39/notes/blob/749ff7411c34689dd86df2f8f31fda74018bb312/meetings/2021-10/oct-27.md ; tc39/proposals `stage-1-proposals.md` at `c688b97e` (14 Oct 2026).
- **What it says:**
  - Motivation: to "write regular expressions that are easier to read and understand" through insignificant whitespace and comments; prior art listed is Perl, PCRE, Boost.Regex, .NET, Oniguruma, Hyperscan, ICU and GLib.
  - Proposed: an `x` flag, `(?#comment)` inline comments, and `#` line comments. Line comments are "Not supported in x mode in a Regular Expression Literal", since literals can't span lines, so multi-line commented patterns would need `new RegExp(String.raw...)`.
  - At the meeting: "I would use white space padding and comments with every regex." (JSC) and "it really is a big win for learnability of the language," (PFC). Kevin Gibbons and Waldemar Horwat raised lexer ambiguities with comments containing `/`, `[` or `]` (KG: "There are ambiguities."). Conclusion: Stage 1.
  - The 2026 proposals list still shows it at Stage 1 with only the 2021 meeting linked. RegExp Modifiers (`(?i:...)`) finished in 2025, but the proposal says `x` could later be used inside a modifier.
- **Caveat:** stage per the proposals list as of 14 Oct 2026; nothing checked after that.
- **For the post:** the multi-line commented regex developers asked for in 4.2 exists in Python, Perl, Java, .NET, PCRE and Ruby, and not in JavaScript. A JavaScript regex is documented with a comment above it, names for its groups, or by building it from named pieces.
- **Text:** `scratchpad/regex-lit/C/src/gh/x-mode-README.md`, `scratchpad/regex-lit/C/src/gh/tc39-notes-2021-10-oct-27.md`, `scratchpad/regex-lit/C/src/gh/tc39-proposals-stage-1-proposals.md`, `scratchpad/regex-lit/C/src/gh/tc39-proposals-finished-proposals.md`

---

## 5. Empirical studies of regexes in code

5.1–5.2 are the polyglot corpus and its JavaScript-specific traps. 5.3–5.5 are feature and usage counts (5.4 is the only feature table for npm). 5.6–5.7 are testing and evolution. 5.8–5.9 are bug studies, 5.9 in JavaScript only.

### 5.1 Regexes copied between languages usually compile but behave differently 15% of the time, and npm is where Internet regexes are reused most. VERIFIED (published-version PDF from NSF PAR; arXiv copy)

- **Citation:** James C. Davis, Louis G. Michael IV, Christy A. Coghlan, Francisco Servant and Dongyoon Lee, _Why Aren't Regular Expressions a Lingua Franca? An Empirical Study on the Re-use and Portability of Regular Expressions_, ESEC/FSE 2019, https://doi.org/10.1145/3338906.3338909 ; PDF https://par.nsf.gov/servlets/purl/10105728 ; arXiv 2105.04397. Artifact: https://github.com/SBULeeLab/LinguaFranca-FSE19 (`a75bd517`).
- **What it says:**
  - Survey of 158 developers: most re-use regexes across languages and "about half reported that they believe regexes are a universal language."
  - Corpus: 537,806 unique regexes from 193,524 modules in eight languages. JavaScript: 24,997 npm modules, 150,922 unique regexes (6.0 per module, the second highest after Ruby's 6.1); TypeScript was transpiled and included.
  - Result: "15% exhibit semantic differences across languages and 10% exhibit performance differences across languages." Table 3: 15.4% (82,582) with any difference witness; 8.1% (43,417) disagree on whether there is a match, 4.2% (22,597) on the matched substring, 7.5% (40,457) on capture groups.
  - About 98% of witnesses (80,736 of 82,582) were explained by known causes, and "more than half of the 'unusual' behaviors were unspecified in" the language's documentation; "Testing, not reading the manual, is the only way for developers" to learn them.
  - Re-use: "15% of npm modules contain an Internet regex." (Stack Overflow or RegExLib, 15 characters or longer), the highest of any language.
  - The experiment used each language's default flags: "We used default flags."
- **Caveat:** modules (top 25,000 by stars per registry), not applications; the HEAD of each default branch, cloned around 2018 (the Stack Overflow snapshot is September 2018). Witnesses come from generated inputs, so some differences may never be hit in practice.
- **For the post:** the measured cost of treating regexes as portable. In JavaScript, default flags mean no `u`, which is where several of the differences in 5.2 come from.
- **Text:** `scratchpad/regex-lit/C/text/par-10105728.txt`, `scratchpad/regex-lit/C/text/davis-fse2019-lingua-franca.txt`, `scratchpad/regex-lit/C/src/gh/linguafranca-data_production-regexes_README.md`

### 5.2 Without the `u` flag, JavaScript silently reads other languages' escapes as literal letters; with it, the same patterns are syntax errors or get their intended meaning. VERIFIED (Lingua Franca Table 4 and §8); My check (local run)

- **Citation:** Davis et al., FSE 2019 (5.1), Table 4 and §8 (_Regex bugs_). My check: Node v24.14.1, `scratchpad/regex-lit/C/cases/named-numbering.mjs` and `scratchpad/regex-lit/C/cases/u-flag-witnesses.mjs`, outputs in `scratchpad/regex-lit/C/check/` (29 Nov 2026).
- **What it says:**
  - Table 4's "False friends 1" rows, where a notation is a feature elsewhere and literal text in JavaScript: `/\Qa\E/` matches "QaE", `/\Ab\Z/` matches "AbZ", `/a\z/` matches "az", `/\e/` matches "e", `/\x{41}/` matches a run of 41 x's, `/(a)\g1/` matches "ag1", `/\p{N}/` matches "p{N}", `/\pN/` matches "pN".
  - "Nuanced" rows: in JavaScript `/[]]/` is an empty class followed by `]` (other languages read a class containing `]`), and `/((a)|(b))+/` on "ab" leaves group 2 empty where others keep "a".
  - In npm: "in JavaScript the anchor notation /\Ab\Z/ is interpreted literally as AbZ," and among the npm modules "we identified 31 modules that used this notation."
  - My check: without `u`, all eight of those patterns match the literal text in V8. With `u`, seven throw `SyntaxError` (`\Q…\E`, `\A…\Z`, `\z`, `\e`, `\x{41}`, `\g1`, `\pN`), and `/\p{N}/u` becomes a Unicode-number class that matches "5" and not "p{N}". `/\cC/` is a control character either way. `/[]]/` matches neither "]" nor "x]".
- **Caveat:** the 31 modules are candidate bugs found by a linter-style scan; the authors had begun filing reports. Lingua Franca ran default flags only, so its tables say nothing about `u` itself; the `u` results are my run.
- **For the post:** the strongest measured case for `require-unicode-regexp`: the `u` flag turns a class of silent copy-paste bugs into load-time errors, and gives `\p{…}` the meaning its author expected. Note what the other helper finds about whether the rule's fix is automatic.
- **Text:** `scratchpad/regex-lit/C/text/par-10105728-layout.txt`, `scratchpad/regex-lit/C/text/par-10105728.txt`, `scratchpad/regex-lit/C/check/named-numbering.node.txt`, `scratchpad/regex-lit/C/check/u-flag-witnesses.node.txt`

### 5.3 Across eight languages regex use ranges from 23% to 71% of modules; JavaScript regexes use fewer distinct features, and non-regular features stay under 5%. VERIFIED (author PDF; Crossref record)

- **Citation:** James C. Davis, Daniel Moyer, Ayaan M. Kazerouni and Dongyoon Lee, _Testing Regex Generalizability And Its Implications: A Large-Scale Many-Language Measurement Study_, ASE 2019, pp. 427–439, https://doi.org/10.1109/ASE.2019.00048 ; PDF https://www3.cs.stonybrook.edu/~dongyoon/papers/ASE-19-RegexGen.pdf
- **What it says:**
  - Uses the 537,806-regex corpus from 5.1 and an earlier 75 K-project corpus to test whether findings from one or two languages generalize.
  - Regex use is "ranging from 23 % (Go) to 71 % (Perl)" of modules; "only 5 % of Rust modules contained regexes."
  - "Regexes in Ruby (large effects) and JavaScript (moderate) tend to use fewer features" than PHP, Python, Go and Rust.
  - Feature popularity is similar everywhere: "capture groups like /(a)/ are a popular feature," while "inline flag changes like /(?i)CaSE/ are relatively rarely used."
  - Backreferences and lookarounds stay below 5% in every language that supports them; super-linear regexes are estimated at 20–40% under partial-match semantics, which the authors call upper bounds.
- **Caveat:** static extraction; module registries; the super-linear estimate is static and unvalidated per language.
- **For the post:** JavaScript regexes are typical of regexes everywhere, so Python- and Java-only findings (4.1, 4.3, 5.6, 5.7) are a reasonable guide, with the caveat that JavaScript has its own flag semantics (5.2).
- **Text:** `scratchpad/regex-lit/C/text/davis-ase2019-generalizability.txt`, `scratchpad/regex-lit/C/src/crossref-generalizability.json`

### 5.4 The only feature table for npm: in 2018, 35% of packages had a regex and the `u` flag appeared in 48 of 305,691 unique regexes. VERIFIED (arXiv v4 full text of the PLDI 2019 paper)

- **Citation:** Blake Loring, Duncan Mitchell and Johannes Kinder, _Sound Regular Expression Semantics for Dynamic Symbolic Execution of JavaScript_, PLDI 2019; arXiv 1810.05661 v4 (13 Mar 2020, typo fixes to the PLDI version), https://arxiv.org/abs/1810.05661
- **What it says:**
  - "Nearly 35% of NPM packages contain a regex, 20% contain a capture group" and "4% contain a backreference." Table 4: 145,100 of 415,487 packages with regexes; 84,972 (20.5%) with capture groups; 15,968 (3.8%) with backreferences.
  - Table 5, unique regexes (n = 305,691; 9,552,546 regex occurrences in total): capture groups 119,051 (38.94%); global flag 90,356 (29.56%); ignore-case 58,831 (19.25%); non-capturing groups 25,946 (8.49%); multiline 10,604 (3.47%); lookaheads 3,123 (1.02%); backreferences 2,437 (0.80%); sticky 60 (0.02%); unicode 48 (0.02%).
  - Named groups and lookbehinds have no row; both arrived in ES2018.
  - Scope: literals and calls only, "We do not detect expressions of the form new RegExp(...)," so "Our numbers therefore provide a lower bound for regex usage."
- **Caveat:** the snapshot date isn't stated beyond the 2018 submission; counts include vendored dependencies, which is why the authors also give unique counts.
- **For the post:** a baseline for how rare the `u` flag was before linters pushed it: 0.02% of unique npm regexes. Capture groups are in about four in ten, the population `prefer-named-capture-group` applies to. No later npm feature count turned up (see Unverified).
- **Text:** `scratchpad/regex-lit/C/text/arxiv-1810.05661-loring-js-regex-semantics.txt`, `scratchpad/regex-lit/C/text/arxiv-1810.05661-loring-layout.txt`, `scratchpad/regex-lit/C/text/arxiv-1810.05661-abs.txt`

### 5.5 More than 30% of npm modules use a regex, and about 1% of unique npm regexes are super-linear. VERIFIED (published-version PDF from NSF PAR); cross-reference 3.2

- **Citation:** James C. Davis, Christy A. Coghlan, Francisco Servant and Dongyoon Lee, _The Impact of Regular Expression Denial of Service (ReDoS) in Practice: An Empirical Study at the Ecosystem Scale_, ESEC/FSE 2018, pp. 246–256, https://doi.org/10.1145/3236024.3236027 ; PDF https://par.nsf.gov/servlets/purl/10105720
- **What it says:**
  - Cloned 375,652 of 565,219 npm modules (66%); found 349,852 unique regexes; "more than 30% of npm and pypi modules use at least one regex,".
  - "about 1% of the unique regexes were SL regexes" (3,589 in npm); "3% of npm modules and 1% of pypi modules contained" at least one.
- **Caveat:** included here only for the usage denominators; its ReDoS findings belong to the ReDoS section.
- **Text:** `scratchpad/regex-lit/C/text/davis-fse2018-redos-in-practice.txt`

### 5.6 In 1,225 Java projects only 17% of regexes were exercised by tests, usually with one or two inputs. VERIFIED (author PDF; Crossref record)

- **Citation:** Peipei Wang and Kathryn T. Stolee, _How Well Are Regular Expressions Tested in the Wild?_, ESEC/FSE 2018, pp. 668–678, https://doi.org/10.1145/3236024.3236072 ; PDF https://wangpeipei90.github.io/papers/fse2018.pdf
- **What it says:**
  - "only 17% of the regular expressions in the repositories are tested at all." Of 18,426 call sites found statically, 3,093 (16.8%) ran during the test suites.
  - For tested regexes the median is two inputs, and "For nearly 42% of the tested regular expressions, only one test input is used."
  - Of 15,096 regexes seen in tests, 10,970 (72.7%) were tested only with failing inputs (4,941) or only with matching ones (6,029).
  - Average DFA node and edge coverage were 59% and 29%.
- **Caveat:** Java only; coverage of the DFA, not of the code.
- **For the post:** regexes are among the least-tested code in a project, so a lint rule is often the only check a regex ever gets.
- **Text:** `scratchpad/regex-lit/C/text/wang-fse2018-regex-testing.txt`, `scratchpad/regex-lit/C/src/crossref-fse2018.json`

### 5.7 Most regexes are never edited after they're committed, and edits usually widen what they match. VERIFIED (author PDF; Crossref record)

- **Citation:** Peipei Wang, Gina R. Bai and Kathryn T. Stolee, _Exploring Regular Expression Evolution_, SANER 2019, pp. 502–513, https://doi.org/10.1109/SANER.2019.8667972 ; PDF https://kstolee.github.io/assets/papers/saner2019regex.pdf
- **What it says:**
  - GitHub dataset: "4,156 literal regular expressions in 727 GitHub" Java projects (from 1,114), plus 739 regexes typed in 92 edit chains during recorded problem-solving sessions.
  - "95% of literal regular expressions in GitHub" do not evolve.
  - "Over half the edits in the GitHub dataset expand the scope" of the language.
- **Caveat:** Java; the second author is Gina R. Bai, not Chris Brown as the lead had it.
- **Text:** `scratchpad/regex-lit/C/text/wang-saner2019-regex-evolution.txt`, `scratchpad/regex-lit/C/src/crossref-saner2019.json`

### 5.8 In 356 regex bugs fixed at Apache, Mozilla, Facebook and Google, regexes were usually too strict, half the fixes added no tests, and a few were lint-detectable smells. VERIFIED (arXiv preprint full text; Crossref record of the EMSE article)

- **Citation:** Peipei Wang, Chris Brown, Jamie A. Jennings and Kathryn T. Stolee, _Demystifying Regular Expression Bugs: A comprehensive study on regular expression bug causes, fixes, and testing_, Empirical Software Engineering 27, article 21 (online 5 Nov 2021), https://doi.org/10.1007/s10664-021-10033-1 ; preprint arXiv 2104.09693
- **What it says:**
  - Data: "664 merged pull requests from 195 GitHub repositories" (Java, JavaScript and Python, before 1 Feb 2019); 356 bugs in 350 PRs after filtering.
  - Root causes: the regex itself 218 (61.2%), the regex API 33 (9.3%), other code 105 (29.5%). Incorrect behaviour of the regex "is the dominant root cause of regular expression bugs (165/356, 46.3%)."
  - "Rejecting valid strings represents 61.8% of the incorrect behavior bugs."; "developers write regular expressions that are too constrained three-times as often as" too relaxed.
  - "Compile errors occur in eight of the PRs, representing 2.2% of all regex-related PRs".
  - Smells: of ten "regex representation" smells, six "regex representation code smells can be detected by lint tools" in Python and JavaScript; the example is ESLint's `no-regex-spaces`. Two performance smells were ReDoS.
  - A JavaScript API bug: facebook/jest#3001, a `g`-flag regex reused with `test()` resumes from `lastIndex`, "a unique feature in JavaScript stateful regex methods".
  - "most (51%) of the regex-related pull requests do not contain test code changes."
- **Caveat:** merged PRs that mention "regex" or "regular expression" only; four large organisations.
- **For the post:** lint rules see the small slice of regex bugs that are visible in the pattern (spaces, escapes, stateful flags, invalid syntax); the large slice, a pattern that is wrong for the data, needs tests. Pairs with 5.9.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2104.09693-wang-demystifying-regex-bugs.txt`, `scratchpad/regex-lit/C/src/crossref-demystifying.json`

### 5.9 In 13 JavaScript projects, 75 of 204 string bugs (37%) were in regexes, and JSHint caught one of them. VERIFIED (authors' preprint; Crossref record)

- **Citation:** Aryaz Eghbali and Michael Pradel, _No Strings Attached: An Empirical Study of String-related Software Bugs_, ASE 2020, pp. 956–967, https://doi.org/10.1145/3324884.3416576 ; preprint http://software-lab.org/publications/ase2020.pdf ; data https://github.com/sola-st/string-bugs
- **What it says:**
  - 204 string bugs from small fixes (up to four changed lines) in "13 popular open-source projects." in JavaScript.
  - "75 out of the 204 studied bugs (37%) to be within a regular expression".
  - Table 2's six recurring regex patterns (not exclusive): "A case is missing in a list of alternatives." 15; an incomplete chain of `replace` calls 15; missing `?`, `{}` or `*` 14; a wrong literal part 7; "Missing anchors (start and end of string)." 7; "Character should be escaped." 5.
  - Incorrect regexes most often lead to incorrect output (almost half of them).
  - Linters: JSHint gave 218 warnings near fixed lines; "Only one out of the 218 warnings points to one of the string-related bugs." "It warns about an invalid regular expression, which was fixed by the developer."
- **Caveat:** JSHint only, in 2020; no regex-specific linter (eslint-plugin-regexp, sonarjs) was tried. Small fixes only.
- **For the post:** the closest thing to a measured base rate of regex bugs in JavaScript. A modern regex linter could be run on the 75 buggy regexes from the public dataset to see how many it flags (not done here).
- **Text:** `scratchpad/regex-lit/C/text/eghbali-ase2020-string-bugs.txt`, `scratchpad/regex-lit/C/src/crossref-eghbali.json`

---

## 6. The rules

6.1–6.14 are ESLint core. 6.15–6.18 are typescript-eslint and unicorn. 6.19–6.27 are Oxlint. 6.28–6.35 are Biome. 6.36–6.39 are cross-linter checks. 6.40–6.52 and 6.75 are eslint-plugin-regexp, which Ultracite doesn't use but which is the main point of comparison for what a careful implementation does, and the two analysis libraries its fixers rely on. 6.53–6.64 are SonarJS's regex rules other than the three in section 3. 6.65–6.74 are what popular configs and guides choose, and 6.76–6.78 are rules elsewhere that bear on stateful regexes (Testing Library, DeepScan, Biome).

### 6.1 `require-unicode-regexp` was proposed by Toru Nagashima in February 2018 as a "strict mode" for regexes and shipped in ESLint 5.3.0. VERIFIED (issue #9961, PR #10698, changelog, docs)

- **Citation:** mysticatea (Toru Nagashima), "Rule Proposal: require-unicode-regexp", eslint/eslint #9961, 9 Feb 2018, https://github.com/eslint/eslint/issues/9961 ; PR #10698, opened 29 Jul 2018, merged 2 Aug 2018, https://github.com/eslint/eslint/pull/10698 ; `CHANGELOG.md` and `docs/src/rules/require-unicode-regexp.md` at `v10.15.0`.
- **What it says:**
  - The proposal: "This rule enforces people to use RegExp `u` flag." It cites Annex B and examples such as `/a{/` matching `"a{12}"` while `/a{/u` is an "Incomplete quantifier".
  - "The `u` flag makes clearer syntax and helps to catch mistakes early." The proposer compared it to the `strict` rule: "disabling legacy syntax to catch mistakes early."
  - ljharb thought the first name too broad ("'strict' is pretty broad.") and suggested: "What about `require-unicode-regexp`?"
  - Changelog, v5.3.0 (3 Aug 2018): "New: require-unicode-regexp rule (fixes #9961) (#10698) (Toru Nagashima)".
  - Docs give two effects: the flag makes the regex handle "UTF-16 surrogate pairs correctly", and throws "syntax errors early as disabling" Annex B extensions. The docs end with a note that adding `u` to a regex with `i` and `\w` "can change its behavior due to Unicode case folding." That note was added in v9.23.0 (PR #19510).
- **Caveat:** the rule is not in `eslint:recommended` (6.14).
- **For the post:** the rule began as a way to turn off Annex B's error recovery, not as a Unicode-correctness rule; the case-folding caveat came seven years later.
- **Text:** `scratchpad/regex-lit/D/src/gh/eslint-issue-9961.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-9961-comments.json`, `scratchpad/regex-lit/D/src/eslint/CHANGELOG-v10.15.0.md`, `scratchpad/regex-lit/D/src/eslint/require-unicode-regexp.md`

### 6.2 Its suggestion (8.37.0) checks only that the pattern still parses with `u`; the maintainers chose a suggestion over a fix because they could not tell when meaning changes. VERIFIED (rule and util source at `v10.15.0`, issue #15089, PR #17007)

- **Citation:** ESLint `lib/rules/require-unicode-regexp.js` and `lib/rules/utils/regular-expressions.js` at `v10.15.0`; Yash-Singh1, "Rule Change: Suggestions for `require-unicode-regexp`", #15089, 21 Sep 2021, https://github.com/eslint/eslint/issues/15089 ; JoshuaKGoldberg (Josh Goldberg), PR #17007, merged 28 Mar 2023 (v8.37.0), https://github.com/eslint/eslint/pull/17007
- **What it says:**
  - The suggestion is offered when `isValidWithUnicodeFlag(ecmaVersion, pattern, requireFlag)` is true. That function runs regexpp's `validatePattern` with `unicode: true` (or `unicodeSets: true`) and returns false on a throw, or when `ecmaVersion` is 5 or lower (2023 or lower for `v`). Its doc comment: "`true` if the pattern would be valid with the `u` flag."
  - Nothing else is checked: not the `i` flag, not `.`, negated classes or `\W`, and not escapes like `\u{...}` whose meaning differs.
  - For `RegExp()` and `new RegExp()`, the suggestion needs a static string pattern. It edits a string or template flags argument, or adds `, "u"` when there is none. The source says: "We intentionally don't suggest concatenating + 'u' to non-literals".
  - #15089: ljharb wrote "This seems very dangerous, unless it only does the autofix" "when the `u` flag would not change semantics." mdjermanovic answered "This is doable, but seems very complicated." The reasons: no surrogate-matching parts such as `.`, `\D`, `\S`, `\W`; "The `i` flag has a different mapping when `u` flag is set."; and patterns like `/\u{1}/`.
  - nzakas: "This seems like a risky thing to autofix. Maybe a suggestion would be better?" Later: "At some point we need to trust that developers have tests". It was accepted once the same change was accepted for `no-misleading-character-class`.
- **Caveat:** the rule reports `new RegExp(s)` with no flags argument but offers nothing there (6.4).
- **For the post:** ESLint's own maintainers listed exactly the cases (case folding, `.`, `\u{}`) where adding `u` changes behaviour, and that is why the rule never got a fix.
- **Text:** `scratchpad/regex-lit/D/src/eslint/require-unicode-regexp.js`, `scratchpad/regex-lit/D/src/eslint/utils-regular-expressions.js`, `scratchpad/regex-lit/D/src/gh/eslint-issue-15089.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-15089-comments.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-17007.json`

### 6.3 `requireFlag` (9.10.0) lets a project demand `v`, and the maintainers were wary of using it to demand `u`. VERIFIED (issue #18712, PR #18836, docs)

- **Citation:** brettz9 (Brett Zamir), "Rule Change: `require-v-flag` boolean option in `require-unicode-regexp`", #18712, 24 Jul 2024, https://github.com/eslint/eslint/issues/18712 ; PR #18836, merged 5 Sep 2024 (v9.10.0), https://github.com/eslint/eslint/pull/18836 ; docs at `v10.15.0`.
- **What it says:**
  - The reason given: "Changing from the `u` flag to the `v` flag is not necessarily trivial," so it is better to enforce `v` now if the environment supports it.
  - nzakas proposed going both ways: "maybe the option would be `requireFlag`" with the values `u` and `v`.
  - mdjermanovic: "I'm not sure if a core rule should have an option" "to enforce the `u` flag over the `v` flag." Disallowing newer features was said to suit environment plugins.
  - Docs: the `u` flag "may be preferred in environments that do not support the `v` flag." With `requireFlag`, the suggestion swaps one flag for the other or adds the required one.
- **Caveat:** Ultracite sets no options, so either flag satisfies the rule.
- **For the post:** a one-line history note; the option exists, but the post shouldn't recommend a setting (evergreen rule).
- **Text:** `scratchpad/regex-lit/D/src/gh/eslint-issue-18712.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-18712-comments.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-18836.json`, `scratchpad/regex-lit/D/src/eslint/require-unicode-regexp.md`

### 6.4 My check: ESLint's `u` suggestion is offered where it changes what the regex matches, and withheld where `u` would be a syntax error. My check (local run)

- **Citation:** ESLint 10.15.0, `require-unicode-regexp` alone; `scratchpad/regex-lit/D/scripts/eslint-suggest.mjs` applies each suggestion on its own to a copy, and `scripts/behave.mjs` runs every file in Node 24.14.1. Outputs in `scratchpad/regex-lit/D/check/eslint/require-unicode-regexp-src/`.
- **What it says:**
  - Reported 30 times; every report says "Use the 'u' flag." and the suggestion says "Add the 'u' flag."
  - No suggestion for `/\:x/`, `/a{/`, `/^[👍]\:$/`, `/(a)\k/` (all invalid with `u`) or `new RegExp(s)` (no static pattern).
  - Suggestions that change Node results: `/k/i` to `/k/iu` (now matches U+212A KELVIN SIGN), `/s/i` to `/s/iu` (matches U+017F), `/^\w+$/i` to `/^\w+$/iu` (matches `ſK`), `/^.$/u` and `/^[^a]$/u` (now match one emoji), `/^[👍]$/u` (now matches the emoji), and `/\u{1F600}/u`, which stops matching the text `u{1F600}` and matches the emoji instead.
  - Suggestions with no change on these inputs: groups, `g` regexes, spaces, `new RegExp("a+", "u")` and `new RegExp("\\d", "gu")`.
- **Caveat:** illustrations on small files, not rates; a change on these inputs is a change in meaning, but no change only means these inputs didn't show one.
- **For the post:** the suggestion's guard is that the pattern still parses, which lets through both kinds of meaning change: wider case folding and code-point matching (usually what people want) and `\u{...}` reinterpretation (almost never seen in practice).
- **Text:** `scratchpad/regex-lit/D/check/eslint/require-unicode-regexp-src/summary.txt`, `scratchpad/regex-lit/D/check/eslint/require-unicode-regexp-src/suggestions-behave.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 6.5 `prefer-named-capture-group` was proposed by Sindre Sorhus and added by Pig Fang in ESLint 5.15.0 (March 2019) for readability. VERIFIED (issue #11381, PR #11392, docs, changelog)

- **Citation:** sindresorhus, "Rule proposal: Use named capture groups for regex", #11381, 12 Feb 2019, https://github.com/eslint/eslint/issues/11381 ; g-plane (Pig Fang), PR #11392, merged 2 Mar 2019, https://github.com/eslint/eslint/pull/11392 ; docs and changelog at `v10.15.0`.
- **What it says:**
  - Changelog, v5.15.0 (1 Mar 2019): "New: add rule 'prefer-named-capture-group' (fixes #11381) (#11392) (Pig Fang)".
  - Docs: named groups, from ECMAScript 2018, "can improve their readability." If the group need not capture, "use a non-capturing group".
  - Message: "Capture group '{{group}}' should be converted to a named or non-capturing group."
  - Docs "When Not To Use It": ES2017 and older targets.
- **Caveat:** the rule also inspects `RegExp()` calls whose pattern is a static string.
- **For the post:** the stated reason is readability only; the rule makes no correctness claim.
- **Text:** `scratchpad/regex-lit/D/src/gh/eslint-issue-11381.json`, `scratchpad/regex-lit/D/src/eslint/prefer-named-capture-group.md`, `scratchpad/regex-lit/D/src/eslint/prefer-named-capture-group.js`, `scratchpad/regex-lit/D/src/eslint/CHANGELOG-v10.15.0.md`

### 6.6 Since 8.29.0 it suggests either `(?<tempN>` or `(?:`; the second turns the group off, which renumbers every later group. VERIFIED (source at `v10.15.0`, issue #16530, PR #16544)

- **Citation:** `lib/rules/prefer-named-capture-group.js` at `v10.15.0`; JoshuaKGoldberg, "Rule Change: prefer-named-capture-group: add suggestion fixer", #16530, 9 Nov 2022; PR #16544, merged 27 Nov 2022 (v8.29.0), https://github.com/eslint/eslint/pull/16544
- **What it says:**
  - Suggestion "Add name to capture group." inserts `?<temp${highestTempCount + 1}>` after the `(`, where the count is the highest `tempN` already in the pattern.
  - Suggestion "Convert group to non-capturing." inserts `?:` after the `(`. Nothing checks `m[1]`, `$1`, `split` or backreferences that rely on the group.
  - Suggestions are given only for regex literals, string literals without a backslash, and templates whose raw text equals the pattern, after mdjermanovic showed index mismatches with escapes in strings.
  - mdjermanovic on the issue: "this would be the first core rule suggestion that requires additional user action" (renaming `temp1`).
  - Josh Goldberg on the PR: "I'm not highly confident there aren't edge cases I didn't think of."
- **Caveat:** adding a name keeps the group's number, so `m[1]` and `$1` still work after the first suggestion.
- **For the post:** the two suggestions look alike in an editor menu but only one keeps behaviour, and neither checks a named-group quirk (6.7).
- **Text:** `scratchpad/regex-lit/D/src/eslint/prefer-named-capture-group.js`, `scratchpad/regex-lit/D/src/gh/eslint-issue-16530.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-16530-comments.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-16544.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-16544-review-comments.json`

### 6.7 My check: the non-capturing suggestion broke indexing, `replace` and `split`, and the naming suggestion turned `/(a)\k/` into a syntax error. My check (local run)

- **Citation:** ESLint 10.15.0, `prefer-named-capture-group` alone, each suggestion applied separately; `scratchpad/regex-lit/D/check/eslint/prefer-named-capture-group-src/`.
- **What it says:**
  - `/(\d+)-(\d+)/.exec("12-34")`: original `m[1], m[2]` is `["12","34"]`; with the first group made `(?:` it is `["34",null]`.
  - `"ab".replace(/(a)(b)/, "$2$1")` gives `"ba"`; with `(?:a)` it gives `"$2b"`, since `$2` no longer refers to a group.
  - `"a,b".split(/(,)/)` gives `["a",",","b"]`; with `(?:,)` the separator is dropped: `["a","b"]`.
  - `/(a)\k/` (legal in Annex B: `\k` is a literal `k` when there are no named groups) became `/(?<temp1>a)\k/`, and loading the module threw "Invalid named reference".
  - Every "Add name" variant kept its results on the other inputs.
- **Caveat:** suggestions are applied by people, not by `--fix`; the `\k` case is contrived.
- **For the post:** a concrete example of a suggestion that looks safe and isn't, and a reason to say that renaming is the safe option and removing the capture needs a look at every use.
- **Text:** `scratchpad/regex-lit/D/check/eslint/prefer-named-capture-group-src/summary.txt`, `scratchpad/regex-lit/D/check/eslint/prefer-named-capture-group-src/suggestions-behave.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 6.8 `no-useless-escape` (2.5.0, 2016) was refused an autofix because a useless escape is often a bug; it got two suggestions in 6.7.0 as the first user of ESLint's suggestions API. VERIFIED (changelog; issues #10700 and #16276; RFC 30 comment; PR #12384; source and docs at `v10.15.0`)

- **Citation:** changelog at `v10.15.0`; pantosha, "Add fixer for no-useless-escape", #10700, 30 Jul 2018, https://github.com/eslint/eslint/issues/10700 ; wdoug (Will Douglas), "New: Add suggestions API", PR #12384, merged 22 Nov 2019 (v6.7.0), https://github.com/eslint/eslint/pull/12384 ; mysticatea, comment on eslint/rfcs #30, 15 Jul 2019, https://github.com/eslint/rfcs/pull/30#issuecomment-511543730 ; `lib/rules/no-useless-escape.js`, `docs/src/rules/no-useless-escape.md`.
- **What it says:**
  - Changelog, v2.5.0 (25 Mar 2016): "New: Rule - No useless escape (fixes #5460) (Onur Temizkan)".
  - #10700, not-an-aardvark: a fixer was proposed twice before (#7188, #7379) and declined because "the `no-useless-escape` rule is often highlighting a mistake in the user's code," and "Autofixing the rule would often prevent the user from seeing the error,". platinumazure: "it's super important to us that autofix does not break users' code".
  - PR #12384 added the suggestions API and changed `no-useless-escape` to use it. mysticatea had explained why there are two: "the two are different solutions for the same error."
  - The two suggestions at `v10.15.0`: "Remove the `\\`. This maintains the current functionality." and "Replace the `\\` with `\\\\` to include the actual backslash character." (the second is skipped inside `v`-mode set operations). In a directive the first reads "Remove the `\\` if it was inserted by mistake."
  - The rule parses each regex with its own `u` and `v` flags and skips patterns regexpp can't parse. `v`-flag support came in v8.46.0 (PR #17420, Yosuke Ota); `allowRegexCharacters` in v9.27.0 (PR #19705).
  - Docs: "This rule flags escapes that can be safely removed without changing behavior."
- **Caveat:** "maintains the current functionality" is true of what the regex matches, not of its `.source` (6.37).
- **For the post:** the clearest statement of the design choice: a lint report about an escape is often a sign of a different intended regex, so the tool won't guess.
- **Text:** `scratchpad/regex-lit/D/src/eslint/CHANGELOG-v10.15.0.md`, `scratchpad/regex-lit/D/src/gh/eslint-issue-10700.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-10700-comments.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-12384.json`, `scratchpad/regex-lit/D/src/gh/eslint-rfcs-30-comment-511543730.json`, `scratchpad/regex-lit/D/src/eslint/no-useless-escape.js`, `scratchpad/regex-lit/D/src/eslint/no-useless-escape.md`

### 6.9 `prefer-regex-literals` (6.4.0, 2019) has suggestions only, keeps the constructor's flags, and leaves `new RegExp(/re/)` alone unless `disallowRedundantWrapping` is set. VERIFIED (source and docs at `v10.15.0`; PRs #12254, #15077, #16658; changelog)

- **Citation:** mdjermanovic, PR #12254, merged 14 Sep 2019 (v6.4.0), fixes #12238, https://github.com/eslint/eslint/pull/12254 ; Yash-Singh1, PR #15077, merged 17 Dec 2021 (v8.5.0); yeonjuan, PR #16658, merged 3 Jan 2023 (v8.32.0); `lib/rules/prefer-regex-literals.js`, `docs/src/rules/prefer-regex-literals.md`.
- **What it says:**
  - Reports `RegExp()` and `new RegExp()` whose one or two arguments are static strings, static templates or `String.raw` templates. Message: "Use a regular expression literal instead of the 'RegExp' constructor."
  - One suggestion, "Replace with an equivalent regular expression literal." It writes `/${pattern}/${flags}`, escaping `/`, newlines and other control characters. It is withheld if there are comments inside, if the token before can't precede a regex, if the pattern isn't valid for the flags and `ecmaVersion`, or if the pattern has characters outside a fixed allowed set.
  - `disallowRedundantWrapping` (default false) reports `new RegExp(/abc/)` and `new RegExp(/abc/, 'u')`. With two arguments it offers the flags argument alone ("Replace with an equivalent regular expression literal with flags '{{ flags }}'.") and, when they differ, the merged flags ("Replace with a regular expression literal with flags '{{ flags }}'.").
  - Docs reason: it is "a common mistake to omit the extra `\` in the string literal," so `new RegExp("^\d\.$")` means `/^d.$/`.
- **Caveat:** none of my cases changed behaviour under the suggestion (6.36).
- **For the post:** the rule's real target is double escaping in strings, and ESLint still won't autofix it.
- **Text:** `scratchpad/regex-lit/D/src/eslint/prefer-regex-literals.js`, `scratchpad/regex-lit/D/src/eslint/prefer-regex-literals.md`, `scratchpad/regex-lit/D/src/gh/eslint-pr-12254.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-15077.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-16658.json`

### 6.10 `no-invalid-regexp` knows the flags `dgimsuvy`, validates against the latest spec whatever the parser settings, and has no fix. VERIFIED (source and docs at `v10.15.0`, changelog)

- **Citation:** `lib/rules/no-invalid-regexp.js` (author line: Michael Ficarra) and `docs/src/rules/no-invalid-regexp.md` at `v10.15.0`; changelog.
- **What it says:**
  - `const validFlags = "dgimsuvy";` Unknown flags give `Invalid flags supplied to RegExp constructor '${flagsToCheck}'`; duplicates (v9.10.0, PR #18837) give `Duplicate flags ('${duplicateFlags.join("")}') supplied to RegExp constructor`; and `u` with `v` gives "Regex 'u' and 'v' flags cannot be used together".
  - When flags aren't static, the pattern is reported only if it fails with `u`, with `v` and with neither.
  - `allowConstructorFlags` (v2.3.0, #5249) is "a case-sensitive array of flags" to ignore.
  - Docs: the rule "validates regular expressions per the latest ECMAScript specification," "regardless of your parser settings." Literals aren't checked: an invalid literal "is a `SyntaxError` when the code is parsed".
- **Caveat:** none.
- **For the post:** the constructor is the only place a bad pattern survives until runtime, and this is the only rule here that is purely about errors.
- **Text:** `scratchpad/regex-lit/D/src/eslint/no-invalid-regexp.js`, `scratchpad/regex-lit/D/src/eslint/no-invalid-regexp.md`, `scratchpad/regex-lit/D/src/eslint/CHANGELOG-v10.15.0.md`

### 6.11 `no-misleading-character-class` (5.3.0) suggests `u` only for surrogate pairs, checks only that the pattern still parses, and stopped suggesting it next to `\u{}` escapes in 8.50.0. VERIFIED (source and docs at `v10.15.0`; PRs #10511, #15867, #17571, #18208)

- **Citation:** mysticatea, PR #10511, merged 30 Jul 2018 (v5.3.0), fixes #10049; mdjermanovic, PR #15867, merged 20 May 2022 (v8.16.0); ota-meshi, PR #17571, merged 18 Sep 2023 (v8.50.0); fasttime, PR #18208, merged 10 May 2024 (v9.3.0); `lib/rules/no-misleading-character-class.js` and docs at `v10.15.0`.
- **What it says:**
  - Five kinds: combining marks, emoji modifiers, regional-indicator pairs, ZWJ sequences, and a surrogate pair without `u`.
  - Only the last has a suggestion, "Add unicode 'u' flag to regex.", which appends `u` if `isValidWithUnicodeFlag` passes (6.2).
  - A pair written with a `\u{...}` escape isn't treated as a pair without the flag. PR #17571: "changed to not suggest u flag, when Unicode code point escapes were included."
  - `allowEscape` (default false) allows any grouping "as long as they are written using escape sequences".
  - Adding `u` changes the whole regex, not just the class: the same guard, the same gaps as 6.2.
- **Caveat:** in `eslint:recommended`.
- **For the post:** the one recommended ESLint rule that proposes adding `u`, and only for the case where `u` is plainly the intent.
- **Text:** `scratchpad/regex-lit/D/src/eslint/no-misleading-character-class.js`, `scratchpad/regex-lit/D/src/eslint/no-misleading-character-class.md`, `scratchpad/regex-lit/D/src/gh/eslint-pr-10511.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-15867.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-17571.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-18208.json`

### 6.12 `no-control-regex`, `no-empty-character-class` and `no-useless-backreference` report likely mistakes and never fix. VERIFIED (source and docs at `v10.15.0`, changelog)

- **Citation:** `lib/rules/no-control-regex.js` (Nicholas C. Zakas), `no-empty-character-class.js` (Ian Christian Myers), `no-useless-backreference.js` and their docs at `v10.15.0`; mdjermanovic, PR #12690, merged 9 Jan 2020, fixes #12673.
- **What it says:**
  - `no-control-regex`: "Unexpected control character(s) in regular expression: {{controlChars}}." It flags raw U+0000–U+001F, `\x00`–`\x1F` and `\u0000`–`\u001F`, in literals and in static `RegExp()` patterns.
  - `no-empty-character-class` (first as `no-empty-class`, v0.0.9, 2013): "Empty class." for `[]`; `[^]` is allowed.
  - `no-useless-backreference` (v7.0.0-alpha.0, Jan 2020): backreferences into another alternative, forward, nested or into a negative lookaround always match the empty string and "can be removed without changing the behavior".
  - None has `fixable` or `hasSuggestions`.
- **Caveat:** none.
- **For the post:** the correctness rules are the ones with no automatic edit at all.
- **Text:** `scratchpad/regex-lit/D/src/eslint/no-control-regex.js`, `scratchpad/regex-lit/D/src/eslint/no-empty-character-class.js`, `scratchpad/regex-lit/D/src/eslint/no-useless-backreference.js`, `scratchpad/regex-lit/D/src/eslint/no-useless-backreference.md`, `scratchpad/regex-lit/D/src/eslint/CHANGELOG-v10.15.0.md`

### 6.13 Two ESLint regex rules autofix: `no-regex-spaces` writes `" {N}"` and `no-div-regex` writes `[=]`, the second chosen so it wouldn't trip `no-useless-escape`. VERIFIED (source at `v10.15.0`; PRs #7113, #12231, #11744; issue #11355)

- **Citation:** not-an-aardvark (Teddy Katz), PR #7113, merged 14 Sep 2016 (v3.6.0); mdjermanovic, PR #12231, merged 29 Sep 2019 (v6.5.0), fixes #12226; coreyfarrell, "Suggested fix for `no-div-regex` trips `no-useless-escape`", #11355, 4 Feb 2019; joe-re, PR #11744, merged 25 May 2019 (v6.0.0-alpha.2); `lib/rules/no-regex-spaces.js`, `lib/rules/no-div-regex.js`.
- **What it says:**
  - `no-regex-spaces` message: "Spaces are hard to count. Use {{{length}}}." Fix: replace the run with ` {N}`, outside character classes, only when the raw text equals the pattern; only the first run per regex is reported.
  - `no-div-regex` message: "A regular expression literal can be confused with '/='." Fix: the `=` becomes `[=]`. The rule is `frozen: true`.
  - #11355: `/\=*$/` gets a `no-useless-escape` error, while `/[=]*$/` is "accepted by both rules". platinumazure: "the best option is to have `no-div-regex` use `[=]` in its autofix."
- **Caveat:** both fixes keep what the regex matches but change `.source` (6.37). Oxlint now treats that as a reason to make them suggestions (6.23).
- **For the post:** rules interact: a fix has to satisfy the other rules too, and the escape rule shaped the division-regex rule's fix.
- **Text:** `scratchpad/regex-lit/D/src/eslint/no-regex-spaces.js`, `scratchpad/regex-lit/D/src/eslint/no-div-regex.js`, `scratchpad/regex-lit/D/src/gh/eslint-issue-11355.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-11355-comments.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-7113.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-11744.json`

### 6.14 `eslint:recommended` (in `@eslint/js` 10.0.1) has seven of the eleven regex rules, not `require-unicode-regexp`, `prefer-named-capture-group`, `prefer-regex-literals` or `no-div-regex`. VERIFIED (installed config file; rule `meta.docs.recommended` at `v10.15.0`)

- **Citation:** `@eslint/js` 10.0.1, `src/configs/eslint-recommended.js` (installed copy); `meta.docs.recommended` in each rule at `v10.15.0`.
- **What it says:**
  - Recommended ("error"): `no-control-regex`, `no-empty-character-class`, `no-invalid-regexp`, `no-misleading-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-useless-escape`.
  - `recommended: false` in source: `require-unicode-regexp`, `prefer-named-capture-group`, `prefer-regex-literals`, `no-div-regex`.
- **Caveat:** Ultracite's ESLint preset starts from `configs.all`, so all eleven are on there.
- **For the post:** upstream recommends the bug-finding rules and leaves the style rules opt-in.
- **Text:** `scratchpad/regex-lit/D/src/eslint-js-10.0.1/eslint-recommended.js`, `scratchpad/regex-lit/D/src/eslint/require-unicode-regexp.js`, `scratchpad/regex-lit/D/src/eslint/prefer-named-capture-group.js`, `scratchpad/regex-lit/D/src/eslint/prefer-regex-literals.js`, `scratchpad/regex-lit/D/src/eslint/no-div-regex.js`

### 6.15 typescript-eslint's `prefer-regexp-exec` (1.9.0) is a type-checked, autofixing, stylistic rule that skips a regex unless it can prove the `g` flag absent. VERIFIED (source and docs at `v8.73.0`; changelog; installed configs; issue #3389)

- **Citation:** `packages/eslint-plugin/src/rules/prefer-regexp-exec.ts` and `docs/rules/prefer-regexp-exec.mdx` at `v8.73.0`; changelog; installed plugin configs (`check/tseslint-configs-prefer-regexp-exec.txt`); rrthomas, #3389, 15 May 2021, https://github.com/typescript-eslint/typescript-eslint/issues/3389
- **What it says:**
  - Changelog: added in 1.9.0 (2019-05-12, #305); autofix in 4.22.0 (2021-04-12, #3207).
  - Meta: `recommended: 'stylistic'`, `requiresTypeChecking: true`, `fixable: 'code'`, message "Use the `RegExp#exec()` method instead." It is "error" in `stylistic-type-checked` and `stylistic-type-checked-only`.
  - It reports `str.match(x)` only when the receiver's type is `string`. It returns early if the argument is a static RegExp with `g`, or is not static and `definitelyDoesNotContainGlobalFlag` is false. That helper returns true only for `RegExp(...)` or `new RegExp(...)` with no flags or static flags without `g`. Its comment: "we have syntactic proof that the /g flag is absent."
  - The fix writes `${regExp}.exec(${obj})`, `${arg}.exec(${obj})` or `RegExp(${arg}).exec(${obj})`.
  - Docs: "Keeping to consistently using one of the two can help improve code readability." Speed is the tie-break.
  - #3389 found the old Stack Overflow quote behind the speed claim missing. rrthomas then "rewritten the docs to give consistency as the primary justification,".
- **Caveat:** `new RegExp(pattern)` with no flags counts as proof of no `g`, though it copies `pattern`'s flags (7.8).
- **For the post:** the one regex rule that needs type information, and its justification is consistency, with performance as a footnote.
- **Text:** `scratchpad/regex-lit/D/src/tseslint/prefer-regexp-exec.ts`, `scratchpad/regex-lit/D/src/tseslint/prefer-regexp-exec.mdx`, `scratchpad/regex-lit/D/src/tseslint/eslint-plugin-CHANGELOG-v8.73.0.md`, `scratchpad/regex-lit/D/check/tseslint-configs-prefer-regexp-exec.txt`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-3389.json`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-3389-comments.json`

### 6.16 unicorn's `prefer-regexp-test` autofixes only a literal with neither `g` nor `y`, or a value it can show is non-global and non-sticky; anything else gets a suggestion. VERIFIED (source and docs at `v80.0.0`; commit history; releases)

- **Citation:** `rules/prefer-regexp-test.js` and `docs/rules/prefer-regexp-test.md` at `v80.0.0`; fisker, PR #970 (released v26.0.0, 11 Jan 2021); PR #1173 (v30.0.0); PR #1954 (v45.0.0).
- **What it says:**
  - Messages: "Prefer `.test(…)` over `.exec(…)`.", "Prefer `RegExp#test(…)` over `String#match(…)`." and a `search` variant. The suggestion reads "Switch to `RegExp#test(…)`."
  - `isSafeRegExp` is true for a literal whose flags include neither `g` nor `y`, or for a non-literal whose `getStaticRegExp` value is not global and not sticky. `canAutofix` needs `isRegExp` or a known `global === false` (also `sticky === false` for `search`). Otherwise `problem.suggest`.
  - `.length` checks are suggestion-only. The same rule covers `exec` to `test`: a hoisted `/x/g` with `RE.exec(s)` got a suggestion, not a fix (6.36).
  - Docs: `test()` "exclusively returns a boolean and therefore is more efficient." Enabled in `recommended` and `unopinionated`.
- **Caveat:** it reports only in boolean contexts.
- **For the post:** unicorn's version is the reference for how careful the fix should be; it got there through two bug reports (7.1, 7.2).
- **Text:** `scratchpad/regex-lit/D/src/unicorn/rules_prefer-regexp-test.js`, `scratchpad/regex-lit/D/src/unicorn/docs_rules_prefer-regexp-test.md`, `scratchpad/regex-lit/D/src/gh/unicorn-prefer-regexp-test-commits.txt`, `scratchpad/regex-lit/D/src/gh/unicorn-pr-1954.json`

### 6.17 unicorn 80.0.0 added its own `prefer-regexp-exec`, which needs no type information, plus `prefer-regexp-escape` (68.0.0). VERIFIED (docs at `v80.0.0`; installed meta; releases)

- **Citation:** `docs/rules/prefer-regexp-exec.md` and `docs/rules/prefer-regexp-escape.md` at `v80.0.0`; PR #3978 (released v80.0.0, 15 Nov 2026); PR #3367 (v68.0.0, 19 Jun 2026); installed meta, `check/unicorn-80-rule-meta.txt`.
- **What it says:**
  - `prefer-regexp-exec`: "Prefer `RegExp#exec()` over `String#match()` for non-global regular expressions." It "Checks known string receivers and statically non-global regexps," and "JSDoc and TypeScript string types are trusted." Fixable; in `recommended`, off in `unopinionated`.
  - On my TypeScript case it fixed `s.match(/x(\d)/)` only and left `new RegExp(p)`, parameters, a `g` constant and dynamic flags alone (6.36).
  - `prefer-regexp-escape` (fixable, with suggestions, not in `recommended`) targets hand-written escaping such as `.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')` and packages like `escape-string-regexp`.
  - `better-regex` is a deprecated stub in 80.0.0 with "Removed. Prefer `eslint-plugin-regexp`".
- **Caveat:** Oxlint has neither rule (6.19).
- **For the post:** ecosystems keep converging on the same question, whether the regex is global; unicorn answers it without types.
- **Text:** `scratchpad/regex-lit/D/src/unicorn/docs_rules_prefer-regexp-exec.md`, `scratchpad/regex-lit/D/src/unicorn/docs_rules_prefer-regexp-escape.md`, `scratchpad/regex-lit/D/src/unicorn/readme.md`, `scratchpad/regex-lit/D/check/unicorn-80-rule-meta.txt`, `scratchpad/regex-lit/D/check/eslint/unicorn_prefer-regexp-exec-ts/summary.txt`

### 6.18 unicorn's `better-regex` rewrote regexes with two third-party libraries, was dropped from `recommended` in 56.0.0 and removed in 65.0.0 "due to bugs". VERIFIED (source at `v41.0.0`, `v48.0.0`, `v64.0.0`; PRs #522, #2443, #2881, #2968; deleted-rules doc at `v80.0.0`)

- **Citation:** `rules/better-regex.js` and `docs/rules/better-regex.md` at `v64.0.0`, `package.json` at `v64.0.0`; fisker, PR #522 (v17.0.0, 8 Mar 2020); fregante, PR #2443 (v56.0.0, 3 Oct 2024); sindresorhus, PR #2881 (v64.0.0); fregante, "Drop `better-regex` rule", PR #2968, merged 28 May 2026 (v65.0.0), https://github.com/sindresorhus/eslint-plugin-unicorn/pull/2968 ; `docs/deleted-and-deprecated-rules.md` at `v80.0.0`.
- **What it says:**
  - Renamed from `regex-shorthand` in v17.0.0: it "does more than just preferring the shorthand." Docs: "Improve regexes by making them shorter, consistent, and safer." It uses `regexp-tree` (literals, `optimize`) and `clean-regexp` (`new RegExp` strings). It was an autofix, not a suggestion.
  - It skipped `u` literals (and `v` by v64): "Regular Expressions with `u` and `v` flag are not well handled by `regexp-tree`".
  - v44.0.0 stopped fixing when `.source` or `.toString()` is used (#1903); v64.0.0 worked around `/|/` becoming `//` (#2881). sindresorhus: "A better fix is to fix the library, but I doubt that will happen,".
  - PR #2443: "I advise using a more granular plugin dedicated to regex". PR #2968: "The underlying package has severe bugs and hasn't seen a release in 3+ years". It closed five open bug reports.
  - Deleted-rules doc: "Removed due to bugs and lack of support of the underlying library."
- **Caveat:** the bugs are in 7.14–7.16.
- **For the post:** the clearest history of a regex-rewriting autofix: six years, a stream of meaning-changing rewrites, and removal in favour of eslint-plugin-regexp.
- **Text:** `scratchpad/regex-lit/D/src/unicorn/better-regex-v64.0.0.js`, `scratchpad/regex-lit/D/src/unicorn/better-regex-v64.0.0.md`, `scratchpad/regex-lit/D/src/unicorn/package-v64.0.0.json`, `scratchpad/regex-lit/D/src/unicorn/better-regex-v41.0.0.js`, `scratchpad/regex-lit/D/src/unicorn/docs_deleted-and-deprecated-rules.md`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-2443.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-2968.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-2881.json`, `scratchpad/regex-lit/D/src/gh/unicorn-better-regex-commits.txt`

### 6.19 Oxlint 1.95.0's own metadata: five regex rules have no fix, three are "pending", four are suggestions, and only `unicorn/prefer-regexp-test` can apply a safe fix. VERIFIED (`oxlint --rules --format=json`; rule macros at `oxlint_v1.95.0`); Vendor (VoidZero/Oxc)

- **Citation:** `oxlint --rules --format=json` from the worktree, saved as `check/oxlint-1.95.0-rules.json`; `declare_oxc_lint!` blocks in each rule file at `oxlint_v1.95.0`.
- **What it says:**
  - `"fix": "none"`: `no-control-regex`, `no-empty-character-class`, `no-invalid-regexp`, `no-useless-backreference`, and `typescript/prefer-regexp-exec` (type-aware, but see 6.26).
  - `"pending"`: `require-unicode-regexp` (since 1.63.0), `prefer-regex-literals` (1.64.0), `prefer-named-capture-group` (1.68.0).
  - `"fixable_suggestion"`: `no-div-regex`, `no-misleading-character-class`, `no-regex-spaces`; `"fixable_dangerous_suggestion"`: `no-useless-escape`.
  - `"fixable_safe_fix_or_suggestion"`: `unicorn/prefer-regexp-test`.
  - No `unicorn/prefer-regexp-exec`, `prefer-regexp-escape` or `better-regex`.
- **Caveat:** `pending` is Oxc's label for a rule with no fixer yet.
- **For the post:** Oxlint ports most of these rules without fixes; where ESLint autofixes (`no-regex-spaces`, `no-div-regex`) Oxlint now only suggests.
- **Text:** `scratchpad/regex-lit/D/check/oxlint-1.95.0-rules.json`, `scratchpad/regex-lit/D/src/oxc/require_unicode_regexp.rs`, `scratchpad/regex-lit/D/src/oxc/prefer_regex_literals.rs`, `scratchpad/regex-lit/D/src/oxc/prefer_named_capture_group.rs`

### 6.20 Oxlint's `require-unicode-regexp` (1.63.0) reports "Use the 'u' flag." with the help "Add the 'u' flag." and has no fix or suggestion. VERIFIED (source at `oxlint_v1.95.0`, PR #22096); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `crates/oxc_linter/src/rules/eslint/require_unicode_regexp.rs` at `oxlint_v1.95.0`; baevm, PR #22096, merged 4 May 2026, https://github.com/oxc-project/oxc/pull/22096 ; run in `scratchpad/regex-lit/D/check/oxlint/eslint_require-unicode-regexp/`.
- **What it says:**
  - The diagnostic is `("Use the 'u' flag.", "Add the 'u' flag.")` as message and help, with a note "The 'u' and 'v' flags enable Unicode-aware regular expression behavior and stricter pattern parsing." It is emitted with `ctx.diagnostic`, which carries no fix.
  - `requireFlag` (`u`/`v`) is supported, as in ESLint.
  - PR #22096: "passes all upstream tests".
  - My run: 30 reports, and `--fix`, `--fix-suggestions` and `--fix-dangerously` changed no file. This confirms the earlier finding that neither rule has a fix in Oxlint.
- **Caveat:** the help text echoes ESLint's suggestion label, but Oxlint has no suggestion behind it.
- **For the post:** under Oxlint, adding `u` is always a manual edit, so a person (or agent) decides each one.
- **Text:** `scratchpad/regex-lit/D/src/oxc/require_unicode_regexp.rs`, `scratchpad/regex-lit/D/src/gh/oxc-pr-22096.json`, `scratchpad/regex-lit/D/check/oxlint/eslint_require-unicode-regexp/report.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_require-unicode-regexp/fix-dangerously/diff.txt`

### 6.21 Oxlint's `prefer-named-capture-group` (1.68.0) has no fix and no non-capturing suggestion; its help offers only a named group. VERIFIED (source at `oxlint_v1.95.0`, PR #22759); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `prefer_named_capture_group.rs` at `oxlint_v1.95.0`; secustor, PR #22759, merged 27 May 2026, https://github.com/oxc-project/oxc/pull/22759 ; run in `check/oxlint/eslint_prefer-named-capture-group/`.
- **What it says:**
  - Message "Capture group should be named." with help "Use a named capture group like '(?<name>...)'" and the count of unnamed groups.
  - ESLint also reports each group but at the regex's position; Oxlint points at the group itself. My run had six reports.
  - The PR: "The PR is mostly generated by ClaudeCode using Opus 4.7 and Sonnet 4.6". It proposed `allow_unnamed_groups` and `additional_reg_exp_functions` options, which aren't in the file at `oxlint_v1.95.0`.
- **Caveat:** none.
- **For the post:** Oxlint never offers `(?:`, the edit that broke behaviour in 6.7.
- **Text:** `scratchpad/regex-lit/D/src/oxc/prefer_named_capture_group.rs`, `scratchpad/regex-lit/D/src/gh/oxc-pr-22759.json`, `scratchpad/regex-lit/D/check/oxlint/eslint_prefer-named-capture-group/report.txt`

### 6.22 Oxlint's `no-useless-escape` offers one suggestion (remove the backslash), not ESLint's second; it was a safe fix until 1.94.0. VERIFIED (source at `oxlint_v1.95.0`; issue #29467, PR #29508); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `no_useless_escape.rs` at `oxlint_v1.95.0`; jasonkuhrt, #29467, 13 Nov 2026; oxc-captain[bot], PR #29508, merged 15 Nov 2026 (oxlint 1.94.0); run in `check/oxlint/eslint_no-useless-escape/`.
- **What it says:**
  - Regex escapes use `ctx.diagnostic_with_suggestion(...)` replacing `\x` with `x`; strings use `FixKind::Suggestion`, or `FixKind::DangerousSuggestion` in a `"use strict"` directive. That's why the JSON says "dangerous".
  - Output: "Unnecessary escape character ':' help: Replace `\:` with `:`."
  - There is no suggestion to add a backslash; it knows `v`-mode class rules (`unicode_sets`).
  - My run: plain `--fix` changed nothing; `--fix-suggestions` turned `/\:x/` into `/:x/`, `/[\w\-]/` into `/[\w-]/` and `/^[👍]\:$/` into `/^[👍]:$/`, and `.source` changed (6.37).
  - PR #29508: "ESLint exposes these rewrites only as suggestions."
- **Caveat:** the earlier finding that the fix removed `\:` holds for `--fix-suggestions` and `--fix-dangerously` (10.3) in 1.95.0, and for plain `--fix` before 1.94.0.
- **For the post:** Oxlint reached ESLint's position in Nov 2026, after an agent-written report.
- **Text:** `scratchpad/regex-lit/D/src/oxc/no_useless_escape.rs`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-useless-escape/report.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-useless-escape/fix/diff.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-useless-escape/fix-suggestions/diff.txt`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29508.json`

### 6.23 Oxlint's `no-regex-spaces` and `no-div-regex` offer suggestions where ESLint autofixes, because the rewrite changes `.source`. VERIFIED (source at `oxlint_v1.95.0`; issue #29463, PR #29499); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `no_regex_spaces.rs` and `no_div_regex.rs` at `oxlint_v1.95.0`; jasonkuhrt, #29463, 13 Nov 2026; PR #29499 (oxlint 1.94.0); runs in `check/oxlint/eslint_no-regex-spaces/` and `eslint_no-div-regex/`.
- **What it says:**
  - `no-regex-spaces`: "Multiple consecutive spaces are hard to count." help "Use a quantifier: ` {2}`", via `diagnostic_with_suggestion`. It skips `[a  b]`.
  - `no-div-regex`: "A regular expression literal can be confused with '/='." help "Rewrite `/=` into `/[=]`", a suggestion.
  - #29463: the rewrite "keeps what the regex matches, but changes its `source` and `toString()`,".
  - My run: nothing under `--fix`; under `--fix-suggestions`, `/a  b/` to `/a {2}b/`, `/a   +/` to `/a {2} +/`, `/=b/` to `/[=]b/`; matches unchanged, `.source` changed.
- **Caveat:** Oxlint suggests `[=]` rather than reporting it as a safe fix, though ESLint and Biome both class it as safe.
- **For the post:** the three linters disagree on whether a change to `.source` counts as a behaviour change.
- **Text:** `scratchpad/regex-lit/D/src/oxc/no_regex_spaces.rs`, `scratchpad/regex-lit/D/src/oxc/no_div_regex.rs`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29463.json`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-regex-spaces/report.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-div-regex/report.txt`

### 6.24 Oxlint's `no-misleading-character-class` suggests `u` (since 1.67.0) only when the pattern validates with `u`. VERIFIED (source at `oxlint_v1.95.0`; PRs #22631, #22681; tag comparison); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `no_misleading_character_class.rs` at `oxlint_v1.95.0`; Sysix, PRs #22631 (merged 21 May 2026) and #22681 (merged 24 May 2026); `check/oxc-compare-tags.txt` (both commits are after `oxlint_v1.66.0` and in `oxlint_v1.67.0`); run in `check/oxlint/eslint_no-misleading-character-class/`.
- **What it says:**
  - Help "Add the Unicode flag 'u'." for a surrogate pair without `u`. The fix calls `validate_regex_pattern(..., Some("u"))` and does nothing if that fails. Constructors with `u` or `v` already in their flags get no edit.
  - The other four kinds get a diagnostic with help text and no edit.
  - My run: `--fix-suggestions` changed `/^[👍]$/` to `/^[👍]$/u`, and left `/^[👍]\:$/` and `/^[👍]{$/` alone.
- **Caveat:** the same guard as ESLint: the pattern still parses (6.2).
- **For the post:** both ESLint and Oxlint check validity before adding `u`; Biome's rule doesn't (6.34).
- **Text:** `scratchpad/regex-lit/D/src/oxc/no_misleading_character_class.rs`, `scratchpad/regex-lit/D/check/oxc-compare-tags.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-misleading-character-class/report.txt`, `scratchpad/regex-lit/D/check/oxlint/eslint_no-misleading-character-class/fix-suggestions/diff.txt`

### 6.25 Oxlint's `prefer-regex-literals`, `no-invalid-regexp`, `no-control-regex`, `no-empty-character-class` and `no-useless-backreference` report without edits. VERIFIED (source at `oxlint_v1.95.0`, PR #22192); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** rule files at `oxlint_v1.95.0`; baevm, PR #22192, merged 6 May 2026; `check/oxlint/eslint_prefer-regex-literals/report.txt`.
- **What it says:**
  - `prefer-regex-literals` has `disallowRedundantWrapping` and ESLint's three messages, with backticks around `RegExp`: "Use a regular expression literal instead of the `RegExp` constructor." There is no suggestion; ESLint has one.
  - `no-invalid-regexp`: "Invalid regular expression: Unknown flag" lists d, g, i, m, s, u, v, y; also duplicate-flag and "`u` and `v` flags should be used alone" messages; `allowConstructorFlags` is supported.
  - `no-empty-character-class`: "Empty character class will not match anything". `no-useless-backreference` help suggests relocating the backreference.
  - My run: five `prefer-regex-literals` reports, no edits under any fix flag.
- **Caveat:** PR #22192 says it "passes all upstream tests".
- **For the post:** for most regex rules, Oxlint's diagnostics carry more help text and fewer edits than ESLint's.
- **Text:** `scratchpad/regex-lit/D/src/oxc/prefer_regex_literals.rs`, `scratchpad/regex-lit/D/src/oxc/no_invalid_regexp.rs`, `scratchpad/regex-lit/D/src/oxc/no_empty_character_class.rs`, `scratchpad/regex-lit/D/src/gh/oxc-pr-22192.json`, `scratchpad/regex-lit/D/check/oxlint/eslint_prefer-regex-literals/report.txt`

### 6.26 Oxlint lists `typescript/prefer-regexp-exec` as having no fix, but its type-aware backend autofixes it, including the `new RegExp(p)` case typescript-eslint declined to fix. My check (local run); VERIFIED (rule stub at `oxlint_v1.95.0`); Vendor (VoidZero/Oxc)

- **Citation:** `crates/oxc_linter/src/rules/typescript/prefer_regexp_exec.rs` at `oxlint_v1.95.0` (an empty `impl Rule`, `PreferRegexpExec(tsgolint)`); `tsgolint.rs` (binary lookup via `OXLINT_TSGOLINT_PATH`); oxlint-tsgolint 7.0.2008 from the worktree store; run in `check/oxlint/typescript_prefer-regexp-exec/`.
- **What it says:**
  - The rules JSON says `"fix": "none"` and `"type_aware": true`.
  - With `--type-aware` it reported `s.match(/x(\d)/)` and `s.match(new RegExp(p))` ("Use the `RegExp#exec()` method instead."). Plain `--fix` rewrote both to `/x(\d)/.exec(s)` and `new RegExp(p).exec(s)`.
  - With `p = /x/g`, the second went from `["x","x"]` to `["x"]` (7.8). `s.match(re)` for a parameter, a `g` constant and dynamic flags weren't reported.
  - Without `OXLINT_TSGOLINT_PATH` (run from the scratch folder) it failed: "Failed to find type-aware linter executable."
- **Caveat:** one TypeScript file; the metadata mismatch may only affect docs.
- **For the post:** a rule table that says no fix isn't always what `--fix` does; check the run.
- **Text:** `scratchpad/regex-lit/D/src/oxc/prefer_regexp_exec.rs`, `scratchpad/regex-lit/D/src/oxc/tsgolint.rs`, `scratchpad/regex-lit/D/check/oxlint-1.95.0-rules.json`, `scratchpad/regex-lit/D/check/oxlint/typescript_prefer-regexp-exec/report.txt`, `scratchpad/regex-lit/D/check/oxlint/typescript_prefer-regexp-exec/fix/diff.txt`, `scratchpad/regex-lit/D/check/oxlint/typescript_prefer-regexp-exec/fix/behave.txt`, `scratchpad/regex-lit/D/check/oxlint/typescript_prefer-regexp-exec/without-tsgolint-path.txt`

### 6.27 My check: rule by rule, plain `oxlint --fix` changed only `unicorn/prefer-regexp-test` and `typescript/prefer-regexp-exec` sites, and both changed results. My check (local run)

- **Citation:** Oxlint 1.95.0, each rule alone (`-A all -D <rule>`), on copies with `--fix`, `--fix --fix-suggestions`, and `--fix --fix-suggestions --fix-dangerously`; `scratchpad/regex-lit/D/scripts/run-oxlint.sh`; outputs `check/oxlint/*/`.
- **What it says:**
  - `--fix`: only `unicorn/prefer-regexp-test` (four files) and `typescript/prefer-regexp-exec` edited anything. Changes: the hoisted `/x/g` case (7.4), the `let` constructor case (7.4) and `new RegExp(p)` (6.26).
  - `--fix-suggestions` added `no-useless-escape`, `no-regex-spaces`, `no-div-regex` and `no-misleading-character-class`. Their matches were unchanged except `/^[👍]$/u`, which now matches the emoji; `.source` changed for escapes and spaces.
  - `--fix-dangerously` gave the same files as `--fix-suggestions`.
- **Caveat:** single-rule runs; the full Ultracite preset can chain fixes.
- **For the post:** under Oxlint the risky regex edits are the ones `--fix` applies, not the ones behind the suggestion flag.
- **Text:** `scratchpad/regex-lit/D/check/behaviour-changes.txt`, `scratchpad/regex-lit/D/check/oxlint/unicorn_prefer-regexp-test/fix/diff.txt`, `scratchpad/regex-lit/D/check/oxlint/version.txt`

### 6.28 Biome's twelve regex rules: four are safe-fix and recommended, `useUnicodeRegex` is a safe fix outside `recommended`, `useRegexpTest` is unsafe, and five have no fix. VERIFIED (rule macros at `@biomejs/biome@2.6.9`; `biome explain`; changelog)

- **Citation:** `declare_lint_rule!` blocks in `crates/biome_js_analyze/src/lint/**` at `@biomejs/biome@2.6.9`; `biome explain <rule>` output, `check/biome-explain/`; `CHANGELOG.md` at the tag.
- **What it says (group, since, fix, recommended, source rule):**
  - `complexity/noAdjacentSpacesInRegex`: 1.0.0, safe, recommended, `no-regex-spaces`.
  - `complexity/noUselessEscapeInRegex`: 1.9.0, safe, recommended, `no-useless-escape`.
  - `complexity/useRegexLiterals`: 1.3.0, safe, recommended, `prefer-regex-literals`.
  - `suspicious/noMisleadingCharacterClass`: 1.5.0, safe, recommended, `no-misleading-character-class`.
  - `complexity/noDivRegex`: 2.3.12, safe, not recommended, `no-div-regex`.
  - `style/useUnicodeRegex`: 2.4.5, safe, not recommended, `require-unicode-regexp`.
  - `complexity/useRegexpTest`: 2.4.13, unsafe, not recommended, unicorn `prefer-regexp-test`.
  - No fix: `style/useNamedCaptureGroup` (2.4.5, `prefer-named-capture-group`); `performance/useTopLevelRegex` (1.8.0, no source rule); `correctness/noEmptyCharacterClassInRegex` (1.3.0, recommended); `suspicious/noControlCharactersInRegex` (1.0.0, recommended); `suspicious/noUselessRegexBackrefs` (2.0.0, recommended, also eslint-plugin-regexp's rule).
  - `useUnicodeRegex`, `useNamedCaptureGroup` and `useRegexpTest` left the nursery in 2.6.2.
- **Caveat:** "Since" is the first version the rule appeared in, often in the nursery.
- **For the post:** Biome is the only linter that applies the `u` flag with a plain `--write`.
- **Text:** `scratchpad/regex-lit/D/src/biome/use_unicode_regex.rs`, `scratchpad/regex-lit/D/src/biome/use_regexp_test.rs`, `scratchpad/regex-lit/D/src/biome/no_div_regex.rs`, `scratchpad/regex-lit/D/src/biome/no_useless_regex_backrefs.rs`, `scratchpad/regex-lit/D/check/biome-explain/useUnicodeRegex.txt`, `scratchpad/regex-lit/D/check/biome-explain/useRegexpTest.txt`, `scratchpad/regex-lit/D/check/biome-explain/noMisleadingCharacterClass.txt`, `scratchpad/regex-lit/D/src/biome/CHANGELOG-2.6.9.md`

### 6.29 Biome's `useUnicodeRegex` decides on its fix with a hand-written byte scan for patterns that stay valid with `u`; it never looks at `i`, `.` or negated classes, and its "safe" fix changed matching. VERIFIED (source at `@biomejs/biome@2.6.9`; issue #11933, PR #12050, changelog); My check (local run)

- **Citation:** `crates/biome_js_analyze/src/lint/style/use_unicode_regex.rs` at `@biomejs/biome@2.6.9`; xcb3d, PR #8773 (2.4.5); dor-sr, PR #12050, merged 6 Nov 2026 (2.6.7); run in `check/biome/useUnicodeRegex/`.
- **What it says:**
  - `action()` returns no fix unless `is_pattern_valid_with_unicode_flag(node)` is true. For literals that calls `is_valid_unicode_pattern(pattern)`; for constructors, only a static string literal pattern without legacy octal escapes or U+FFFD.
  - Its comment: "Conservatively checks, in a single pass, that a pattern valid without the" "`u` flag is also valid with it." and "When in doubt, this function returns `false`."
  - The scan rejects unknown identity escapes, lone `{`, `}` and `]`, a class escape as a range end, quantified lookaheads, modifiers, and backreferences past the group count.
  - `\u` is accepted only before four hex digits that are not a surrogate, so `\u{1F600}` gets no fix. Its comment: "Surrogate pairs are combined into a single code point in Unicode mode."
  - There is no check of `i`, `.`, negated classes or `\W`. The fix appends `u` to a literal or to a static flags string. A constructor with no flags argument gets no fix.
  - Doc comment: for invalid patterns "no fix is offered because adding the `u` flag would break the code." The 2.6.7 changelog says it no longer offers the flag "that become invalid or change meaning in Unicode mode,". In 2.6.9 that holds for invalid patterns and `\u{}`, not for case folding.
  - My run (`biome lint --write`): `/k/iu`, `/s/iu`, `/^\w+$/iu`, `/^.$/u`, `/^[^a]$/u`, `/^[👍]$/u` and `new RegExp("\\d", "gu")`. Node results changed for the case-fold, dot, negated-class and emoji cases. No fix for `/\:x/`, `/a{/`, `/\u{1F600}/`, `/(a)\k/`, `new RegExp("a+")`.
- **Caveat:** in short, it scans the pattern bytes rather than re-parsing with `u`, special-cases `\u` (four hex digits only), and has no idea that `iu` changes case folding.
- **For the post:** Biome marks a meaning-changing edit "safe". The post can show `/k/i` to `/k/iu` matching the Kelvin sign.
- **Text:** `scratchpad/regex-lit/D/src/biome/use_unicode_regex.rs`, `scratchpad/regex-lit/D/src/biome/CHANGELOG-2.6.9.md`, `scratchpad/regex-lit/D/src/gh/biome-issue-12050.json`, `scratchpad/regex-lit/D/check/biome/useUnicodeRegex/report/biome-out.txt`, `scratchpad/regex-lit/D/check/biome/useUnicodeRegex/write/diff.txt`, `scratchpad/regex-lit/D/check/biome/useUnicodeRegex/write/behave.txt`

### 6.30 Biome's `useRegexpTest` is the only prefer-test fix marked unsafe for the `lastIndex` reason, and it reports only inline literals and `new RegExp`. VERIFIED (source at `@biomejs/biome@2.6.9`, changelog); My check (local run)

- **Citation:** `crates/biome_js_analyze/src/lint/complexity/use_regexp_test.rs` at `@biomejs/biome@2.6.9`; ryan-m-walker, PR #9702 (2.4.13); run in `check/biome/useRegexpTest/`.
- **What it says:**
  - Doc comment: "The fix is marked as unsafe because `match()` and `exec()`" "can have side effects when used with" global or sticky regexes, "since they advance the `lastIndex` property differently than `test()`."
  - `is_regexp` accepts only a regex literal or `new RegExp(...)` (also via `window`/`globalThis`). An identifier such as a hoisted constant isn't reported at all.
  - Message: ".match() and .exec() are not designed for boolean checks." with "Unsafe fix: Use .test() instead."
  - My run: one report (`str.match(/x/g)`); `--write` changed nothing; `--write --unsafe` wrote `/x/g.test(str)`, same results.
- **Caveat:** the unsafe label is broad; for a fresh literal, as here, the rewrite is harmless.
- **For the post:** Biome's docs name the `lastIndex` hazard that Oxlint's fix ignores (7.4).
- **Text:** `scratchpad/regex-lit/D/src/biome/use_regexp_test.rs`, `scratchpad/regex-lit/D/check/biome/useRegexpTest/report/biome-out.txt`, `scratchpad/regex-lit/D/check/biome/useRegexpTest/write-unsafe/diff.txt`

### 6.31 Biome's docs give a reason for each style rule, and `useTopLevelRegex` skips `g` and `y` regexes for the `lastIndex` reason. VERIFIED (`biome explain` output, 2.6.9)

- **Citation:** `biome explain` for `useNamedCaptureGroup`, `useRegexLiterals`, `useTopLevelRegex`, `noDivRegex`, `noAdjacentSpacesInRegex`, `noEmptyCharacterClassInRegex`, `noUselessRegexBackrefs`, `noControlCharactersInRegex` (Biome 2.6.9), `check/biome-explain/`.
- **What it says:**
  - `useNamedCaptureGroup`: "Numbered capture groups like `(...)` can be difficult to work with,".
  - `useRegexLiterals`: "Using regular expression literals avoids some escaping required in a string literal,".
  - `useTopLevelRegex`: "this rule ignores regular expressions with the `g` and/or `y` flags," and it warns "Placing regex literals at the top level can hurt startup times." (Its rationale is in 3.19.)
  - `noEmptyCharacterClassInRegex`: "Empty character classes don't match anything." `noUselessRegexBackrefs`: backreferences that "always match an empty string".
- **Caveat:** rationale only; no study.
- **For the post:** `useTopLevelRegex` and `useRegexpTest` are the only Biome docs that mention `lastIndex`, and they handle it in opposite ways: one skips stateful regexes, the other marks its fix unsafe.
- **Text:** `scratchpad/regex-lit/D/check/biome-explain/useNamedCaptureGroup.txt`, `scratchpad/regex-lit/D/check/biome-explain/useRegexLiterals.txt`, `scratchpad/regex-lit/D/check/biome-explain/useTopLevelRegex.txt`, `scratchpad/regex-lit/D/check/biome-explain/noEmptyCharacterClassInRegex.txt`, `scratchpad/regex-lit/D/check/biome-explain/noUselessRegexBackrefs.txt`

### 6.32 Biome's escape, spaces, division and literal rules are all safe fixes that keep matches and change `.source`. VERIFIED (source at `@biomejs/biome@2.6.9`); My check (local run)

- **Citation:** `no_useless_escape_in_regex.rs`, `no_adjacent_spaces_in_regex.rs`, `no_div_regex.rs`, `use_regex_literals.rs` at `@biomejs/biome@2.6.9`; runs in `check/biome/<rule>/`.
- **What it says:**
  - `noUselessEscapeInRegex`: "The character doesn't need to be escaped." with "Safe fix: Unescape the character." It reports `\p`, `\P` and `\k` in non-Unicode regexes with the note "The escape sequence is only useful if the regular expression is unicode-aware."
  - `noAdjacentSpacesInRegex`: "Safe fix: Use a quantifier instead." `/a   +/` became `/a {3,}/`, where ESLint wrote `/a {2} +/`; both match the same.
  - `noDivRegex`: "Safe fix: Replace with [=]." `useRegexLiterals`: "Safe fix: Use a literal notation instead." Four constructors became literals. `new RegExp(s)` was left alone.
  - Results unchanged except `.source` for the escape and spaces fixes.
- **Caveat:** each had meaning-changing bugs earlier (7.10, 7.18, 7.19).
- **For the post:** Biome counts a `.source` change as safe, as ESLint does; Oxlint doesn't (6.23).
- **Text:** `scratchpad/regex-lit/D/src/biome/no_useless_escape_in_regex.rs`, `scratchpad/regex-lit/D/check/biome/noUselessEscapeInRegex/report/biome-out.txt`, `scratchpad/regex-lit/D/check/biome/noAdjacentSpacesInRegex/report/biome-out.txt`, `scratchpad/regex-lit/D/check/biome/noAdjacentSpacesInRegex/write/diff.txt`, `scratchpad/regex-lit/D/check/biome/noDivRegex/report/biome-out.txt`, `scratchpad/regex-lit/D/check/biome/useRegexLiterals/report/biome-out.txt`

### 6.33 Biome's `noMisleadingCharacterClass` adds `u` with no validity check at all. VERIFIED (source at `@biomejs/biome@2.6.9`)

- **Citation:** `crates/biome_js_analyze/src/lint/suspicious/no_misleading_character_class.rs` at `@biomejs/biome@2.6.9`.
- **What it says:**
  - `action()`: if the state is `Message::SurrogatePairWithoutUFlag`, it builds a new token `format!("{text}u")` and returns "Add unicode "u" flag to regex" (the `u` in an `Emphasis` tag). There is no call like `is_valid_unicode_pattern` (6.29).
  - The diagnostic: "A character class cannot match a surrogate pair." "Add the 'u' unicode flag to match against them."
  - The rule's fix kind is `FixKind::Safe` and it is recommended.
- **Caveat:** source reading; the run is 6.34.
- **For the post:** Biome's two `u`-adding rules don't share the same guard.
- **Text:** `scratchpad/regex-lit/D/src/biome/no_misleading_character_class.rs`, `scratchpad/regex-lit/D/check/biome/noMisleadingCharacterClass/report/biome-out.txt`

### 6.34 My check: Biome 2.6.9's recommended `noMisleadingCharacterClass` writes a syntax error with plain `--write`, alone and with all twelve regex rules on; I found no report of it. My check (local run)

- **Citation:** Biome 2.6.9; `noMisleadingCharacterClass` alone (`check/biome/noMisleadingCharacterClass/`) and the twelve rules Ultracite's Biome core enables (`check/biome/combined-12-rules/`, `scripts/run-biome-combined.sh`); Node 24.14.1. Searched biomejs/biome for `noMisleadingCharacterClass in:title` and `"misleading" "u flag"`.
- **What it says:**
  - Alone: `/^[👍]\:$/` became `/^[👍]\:$/u`, and loading it threw "Invalid regular expression: /^[👍]\:$/u: Invalid escape". `/^[👍]{$/` became `/^[👍]{$/u`: "Incomplete quantifier".
  - All twelve rules: the escape case survived because `noUselessEscapeInRegex` removed `\:` first; `/^[👍]{$/u` still failed. `useUnicodeRegex` correctly withheld its fix for the same pattern.
  - Same results with `--write --unsafe`.
  - ESLint and Oxlint withheld `u` for both patterns (6.11, 6.24).
- **Caveat:** contrived patterns (an emoji class next to an Annex B quirk); one file each.
- **For the post:** a recommended "safe" fix that can stop a module from loading, in the same version that fixed the same mistake in a sibling rule.
- **Text:** `scratchpad/regex-lit/D/check/biome/noMisleadingCharacterClass/write/behave.txt`, `scratchpad/regex-lit/D/check/biome/noMisleadingCharacterClass/write/diff.txt`, `scratchpad/regex-lit/D/check/biome/combined-12-rules/write/behave.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 6.35 My check: with all twelve regex rules on, `biome lint --write` changed the results of seven of the 25 JavaScript case files. My check (local run)

- **Citation:** Biome 2.6.9, `check/biome/combined-12-rules/write/` and `write-unsafe/`.
- **What it says:**
  - Changed: `.source` of `/\:x/` (now `/:x/u`) and `/a  b/` (now `/a {2}b/u`); case-fold, dot and negated-class matches; both emoji classes (`/^[👍]$/u`, and `/^[👍]:$/u`, which now matches `👍:`); and the `/^[👍]{$/u` syntax error.
  - Rules chained: `new RegExp("a+")` became `/a+/u` (literal fix, then flag fix), and `/=b/` became `/[=]b/u`.
  - `--unsafe` added only `/x/gu.test(str)`, which behaved the same.
- **Caveat:** 25 small files; counts are illustrations.
- **For the post:** in Biome, the `u` flag is added project-wide by a plain write.
- **Text:** `scratchpad/regex-lit/D/check/biome/combined-12-rules/write/diff.txt`, `scratchpad/regex-lit/D/check/biome/combined-12-rules/write/behave.txt`, `scratchpad/regex-lit/D/check/biome/combined-12-rules/write-unsafe/diff.txt`

### 6.36 My check: rule by rule, ESLint's `--fix` changed results only through typescript-eslint's `prefer-regexp-exec`; every other change needed a suggestion. My check (local run)

- **Citation:** ESLint 10.15.0 with typescript-eslint 8.73.0 and unicorn 80.0.0; `scratchpad/regex-lit/D/scripts/run-eslint.sh`, config `cases/eslint.config.mjs` (one rule via `RULE`); outputs `check/eslint/*/`.
- **What it says:**
  - Autofixes: `no-regex-spaces` (`/a  b/` to `/a {2}b/`, `.source` changed), `no-div-regex` (`[=]`), typescript-eslint `prefer-regexp-exec` and unicorn `prefer-regexp-exec`.
  - Only typescript-eslint's `s.match(new RegExp(p))` to `new RegExp(p).exec(s)` changed a result: `["x","x"]` to `["x"]`.
  - unicorn `prefer-regexp-test` offered suggestions only, for inline `/x/g`, hoisted `/x/g`, `let re = new RegExp("foo", "g")` and `RE.exec(s)`. Applied, the hoisted case alternated true and false.
  - Suggestions that changed results: 6.4, 6.7, both `no-useless-escape` variants of `/\:x/`, and `no-misleading-character-class` on `/^[👍]$/`.
- **Caveat:** none of these are rates.
- **For the post:** ESLint keeps meaning-changing edits behind an editor click, except for one type-checked rule.
- **Text:** `scratchpad/regex-lit/D/check/behaviour-changes.txt`, `scratchpad/regex-lit/D/check/eslint/unicorn_prefer-regexp-test-src/summary.txt`, `scratchpad/regex-lit/D/check/eslint/typescript-eslint_prefer-regexp-exec-ts/summary.txt`, `scratchpad/regex-lit/D/check/eslint/no-regex-spaces-src/summary.txt`

### 6.37 My check: every escape or spaces edit that keeps what a regex matches changes the regex's `.source`. My check (local run)

- **Citation:** cases `c01-esc-colon.js` and `c22-spaces.js`, Node 24.14.1; ESLint suggestion and fix, Oxlint suggestions, Biome safe fixes.
- **What it says:**
  - `/\:x/.source` is `\:x`; after the edit `/:x/.source` is `:x`, in all three linters.
  - `/a  b/.source` is `a  b`; after `no-regex-spaces` (ESLint autofix, Oxlint suggestion) or `noAdjacentSpacesInRegex` (Biome safe fix) it is `a {2}b`.
  - What the regexes match didn't change.
- **Caveat:** code that reads `.source` or `toString()` of a regex literal is rare. unicorn's `better-regex` stopped fixing in exactly that case (6.18).
- **For the post:** "safe" depends on what counts as behaviour; the linters draw that line in different places.
- **Text:** `scratchpad/regex-lit/D/check/node/original-src.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 6.38 My check: twelve calibration cases across the three linters. My check (local run)

- **Citation:** the case files in `scratchpad/regex-lit/D/cases/src/` and `cases/ts/`, and all runs above.
- **What it says:**
  - `/\:x/`: escape suggestion (ESLint, Oxlint), safe fix (Biome); no `u` edit anywhere (invalid with `u`).
  - `/[\w\-]/`: escape removal everywhere (a suggestion in ESLint and Oxlint, a safe fix in Biome); `u` is valid here, suggested by ESLint and fixed by Biome.
  - `/a{/`: no edit from any tool.
  - `/(\d+)-(\d+)/` read by `m[1]`, `replace(/(a)(b)/, "$2$1")` and `split(/(,)/)`: only ESLint's `(?:` suggestion breaks them (6.7); Oxlint and Biome have no fix.
  - `new RegExp("a+")`: ESLint suggestion `/a+/`, Biome safe fix `/a+/`, Oxlint none. `new RegExp(s)`: left alone, though all three report it for the missing flag. `new RegExp("\\d", "g")` becomes `/\d/g`, unchanged.
  - `/k/i`: only Biome's `--write` adds `u` (now matches U+212A); ESLint suggests it; Oxlint never.
  - `if (str.match(/x/g))`: Oxlint `--fix` and Biome `--unsafe` write `/x/g.test(str)`, ESLint suggests it; no result change for a fresh literal.
  - `re.test` on a module-scope `/x/g`: no rule in any linter reports it, though it alternates true and false.
- **Caveat:** see the individual entries.
- **For the post:** a ready table for the post.
- **Text:** `scratchpad/regex-lit/D/check/behaviour-changes.txt`, `scratchpad/regex-lit/D/check/node/original-src.txt`, `scratchpad/regex-lit/D/check/eslint/require-unicode-regexp-src/summary.txt`

### 6.39 Running the regexes in Node confirms what each `u` edit changes: case folding, code points, `\u{}` and Annex B syntax. My check (local run)

- **Citation:** Node v24.14.1 on the original and edited case files (`check/node/original-src.txt`, the variant outputs listed in `check/behaviour-changes.txt`).
- **What it says:**
  - Without `u`, `/k/i`, `/s/i` and `/^\w+$/i` reject U+212A and U+017F; with `iu` they accept them.
  - Without `u`, `/^.$/` and `/^[^a]$/` reject one emoji (two code units); with `u` they accept it.
  - `/\u{1F600}/` matches the text `u{1F600}` without `u` and the emoji with it.
  - `/\:x/u`, `/a{/u`, `/^[👍]{$/u` and `/(?<temp1>a)\k/` are syntax errors at load time.
- **Caveat:** Node 24 only; the outcomes follow ECMA-262 (1.4–1.13).
- **For the post:** the four ways adding `u` changes a regex, each shown by a one-line test.
- **Text:** `scratchpad/regex-lit/D/check/node/original-src.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 6.40 eslint-plugin-regexp is a dedicated regex linter of 80 rules, started by Yosuke Ota in June 2020 and co-maintained with Michael Schmidt, who in 2021 brought over all of ESLint core's regex rules. VERIFIED (repository metadata, `package.json`, README and issue #325 at `v3.3.3`)

- **Citation:** Yosuke Ota (ota-meshi) and Michael Schmidt (RunDevelopment), _eslint-plugin-regexp_, GitHub repository created 20 Jun 2020, release `v3.3.3` (1 Nov 2026, tag commit `8200d299`), README and `package.json` at that tag, https://github.com/ota-meshi/eslint-plugin-regexp/tree/v3.3.3 ; issue #325, _Bring over all of ESLint's regex rules_, opened 8 Sep 2021 by Michael Schmidt, closed 23 Sep 2021, https://github.com/ota-meshi/eslint-plugin-regexp/issues/325
- **What it says:**
  - README: the plugin is "for finding RegExp mistakes and RegExp style guide violations." It lists "80 plugin rules for regular expression syntax and features."
  - `package.json`: author "Yosuke Ota", contributor "Michael Schmidt"; runtime dependencies include `@eslint-community/regexpp`, `refa`, `regexp-ast-analysis` and `scslre` (6.45).
  - #325, Michael Schmidt on why: "We have more precise error reporting (better user experience)" and the plugin handles complex `RegExp` constructors better. The issue records "Consensus: Yes, let's bring them all over." For `prefer-regex-literals`: "I don't think that we can improve this rule".
  - Yosuke Ota: "I think it benefits users, as you say." The ported rules include `require-unicode-regexp` (#331) and `prefer-named-capture-group` (#330); `no-regex-spaces` was judged a subset of an existing rule.
  - The repository had 779 stars when read (29 Nov 2026).
- **Caveat:** stars are a weak popularity signal; monthly downloads (16.5 million) are in 8.7. The plugin is not installed in the worktree, so everything here is read from source at the tag, not run.
- **For the post:** the plugin to hold up as the careful implementation: a parser-based analysis of each pattern rather than text matching, written by the people who also wrote the analysis libraries.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/README.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/package.json`, `scratchpad/regex-lit/E/src/gh-repo-ota-meshi_eslint-plugin-regexp.json`, `scratchpad/regex-lit/E/src/gh/regexp-325.json`, `scratchpad/regex-lit/E/src/gh/regexp-325-comments.json`

### 6.41 Its `recommended` config turns on 60 of the 80 rules and leaves out every rule this post is about except `no-super-linear-backtracking`, `no-useless-escape` and `no-unused-capturing-group`. VERIFIED (config source and README table at `v3.3.3`)

- **Citation:** eslint-plugin-regexp `lib/configs/rules/recommended.ts` and README rule table at `v3.3.3`, https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/lib/configs/rules/recommended.ts
- **What it says:**
  - 60 `regexp/` rules (54 `error`, 6 `warn`), plus ESLint core's `no-control-regex`, `no-misleading-character-class`, `no-regex-spaces` and `prefer-regex-literals` on, and core `no-invalid-regexp`, `no-useless-backreference` and `no-empty-character-class` off with the comment "The ESLint rule will report fewer cases than our rule".
  - In `recommended`: `no-super-linear-backtracking`, `no-unused-capturing-group`, `no-useless-escape`, `strict`, `no-missing-g-flag`, and `no-useless-flag` (warn).
  - Not in `recommended`: `require-unicode-regexp`, `require-unicode-sets-regexp`, `prefer-named-capture-group`, `no-super-linear-move`, `prefer-regexp-exec` and `prefer-regexp-test` (blank in the README's config column; `recommended: false` in each rule's meta).
- **Caveat:** "recommended" is the maintainers' judgment of what suits most users, not a measurement.
- **For the post:** the people who built the most careful flag fixer (6.42) still don't put the flag rule, or the named-group rule, in their default set. That's a useful calibration for how much those two rules are style.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/configs/rules/recommended.ts`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/README.md`

### 6.42 `regexp/require-unicode-regexp` adds `u` automatically only when it can prove the pattern parses the same way and every character, class and quantifier matches the same characters; otherwise it reports without a fix. VERIFIED (rule source and docs at `v3.3.3`); My check (local run of `regexp-ast-analysis` 0.7.1)

- **Citation:** eslint-plugin-regexp, `lib/rules/require-unicode-regexp.ts` and `docs/rules/require-unicode-regexp.md` at `v3.3.3` (rule added in v1.2.0 by PR #331, Michael Schmidt, 19 Sep 2021), https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/lib/rules/require-unicode-regexp.ts
- **What it says:**
  - Docs: the fix is applied only where it is "statically guaranteed to be safe to do so." "In all other cases, the developer has to check that adding the" flag is harmless. A regex with `u` or `v` passes (`if (!flags.unicode && !flags.unicodeSets)`; `v` support came in PR #586, Sep 2023).
  - Syntactic check (`isSyntacticallyCompatible`): the pattern must parse with `u`; any identity escape of a letter other than `\b \f \n \r \t \v` (so `\u{42}`, `\p{L}`, `\a`) makes it incompatible; so does an astral character inside a class (`/[😃]/`) or under a quantifier (`/😃+/`).
  - Semantic check (`isSemanticallyCompatible`): for every character, class and set, `toUnicodeSet` (6.45) is computed with and without `u` and the ranges must be equal; classes that touch surrogates are rejected ("we won't be able to guarantee that the" result holds); `\b`/`\B` under `i` is rejected because "The case canonicalization in Unicode mode is different which" changes them; `*`/`+` over astral-capable sets get a five-condition proof.
  - The code's own summary: it checks "whether the regex would keep its behaviour if the u flag were" added.
  - My check: with `regexp-ast-analysis` 0.7.1, `toUnicodeSet` of `[a-z]` under `i` gains U+017F and U+212A when `u` is added (so `/[a-z]/i` is reported but not fixed); `[a-z]` with no flags gives identical ranges (fixable); `[^a]` and `.` extend from U+FFFF to U+10FFFF (handled by the quantifier and surrogate logic, not the plain range test).
- **Caveat:** the syntactic pass says it ignores "the sematic differences between escape sequences and so on"; those are left to the per-element semantic pass. I didn't run the rule itself (the plugin isn't installed), only the library function it calls.
- **For the post:** the model for a fix that keeps the pattern's meaning: prove it, and when you can't, report and leave it to a person. Compare ESLint core's rule, which only checks that the pattern is still valid with `u` and offers a suggestion (6.2).
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/rules/require-unicode-regexp.ts`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/require-unicode-regexp.md`, `scratchpad/regex-lit/E/check/raa-tounicodeset.txt`, `scratchpad/regex-lit/E/scripts/raa-check.cjs`

### 6.43 On Prism's 4,236 regexes without `u`, the careful fixer could add the flag to 60% after a 2021 improvement; the other 40% still needed a person. ANECDOTAL (maintainer's measurement in a PR)

- **Citation:** Michael Schmidt, _Improve `regexp/require-unicode-regexp` fixes_, eslint-plugin-regexp PR #352, opened 6 Oct 2021, merged 7 Oct 2021, https://github.com/ota-meshi/eslint-plugin-regexp/pull/352
- **What it says:**
  - The PR teaches the fixer to handle quantifiers such as `a.*?b`.
  - On Prism's codebase ("which has 0" regexes with `u`): 4,236 problems before and after; fixable went from 2,222 to 2,562. "The number of fixable regexes went from 52% to 60%."
- **Method:** one run of the old and new rule on one codebase (Prism, a syntax highlighter whose source is mostly regexes), by the rule's author; Prism's commit isn't given.
- **Caveat:** a single, unpinned run on an unusually regex-heavy project. It measures how often the proof succeeds, not how often adding `u` would actually have changed behaviour; the unfixable 40% are cases the analysis can't prove safe, many of which may be harmless.
- **For the post:** the only number found for how much of a real codebase a safe `u`-flag fix can cover. It bounds what an agent or a fixer can do without reading each pattern.
- **Text:** `scratchpad/regex-lit/E/src/gh/regexp-352.json`, `scratchpad/regex-lit/E/src/gh/regexp-352-comments.json`

### 6.44 `regexp/require-unicode-sets-regexp` (2023) asks for `v` and fixes only regexes that already have `u`, after checking every class matches the same set and the pattern parses under `v`. VERIFIED (rule source and docs at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `lib/rules/require-unicode-sets-regexp.ts` and `docs/rules/require-unicode-sets-regexp.md` at `v3.3.3` (introduced in v2.0.0-next.7; requested by Michael Schmidt in issue #582, 8 Sep 2023, implemented by Yosuke Ota in PR #598, 12 Sep 2023, per the saved search results), https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/lib/rules/require-unicode-sets-regexp.ts
- **What it says:**
  - Source: "Only patterns with the u flag are auto-fixed." For legacy regexes the docs point to running it together with `regexp/require-unicode-regexp`, so `u` is proved first.
  - Compatibility: each character class's `toUnicodeSet` under the old flags must equal its set under `v`, the class may not contain a reserved double punctuator, and the whole pattern must parse with `unicodeSets: true`, because, as the source comment says, `v` has stricter escapes.
  - Docs: again only where "statically guaranteed to be safe to do so."
- **Caveat:** not in `recommended` (6.41). The fix rewrites `u` to `v`; no separate check of `\p{…}` property-of-strings semantics, which can't appear in a `u` regex anyway.
- **For the post:** shows the second step (`u` to `v`) needs its own proof, because `v` changes class syntax. XO requires `v` (6.69).
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/rules/require-unicode-sets-regexp.ts`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/require-unicode-sets-regexp.md`, `scratchpad/regex-lit/E/src/gh/search-regexp-require-unicode.json`

### 6.45 The proofs come from two libraries by Michael Schmidt: refa (2020), which turns JS regexes into character sets and automata, and regexp-ast-analysis (2021), which answers questions about a parsed pattern; SonarJS pulls in the same stack through scslre. VERIFIED (installed READMEs, type declarations and `package.json`s; repository metadata)

- **Citation:** Michael Schmidt, _refa_ 0.12.1 (repository created 23 Mar 2020), https://github.com/RunDevelopment/refa ; _regexp-ast-analysis_ 0.7.1 (created 8 Apr 2021), https://github.com/RunDevelopment/regexp-ast-analysis ; _scslre_ 0.3.0 (created 27 Dec 2020), https://github.com/RunDevelopment/scslre ; all read from the worktree's `node_modules/.bun` store; eslint-plugin-sonarjs 4.2.2 `package.json`.
- **What it says:**
  - regexp-ast-analysis README: "All functions operate on AST nodes produced by" regexpp, and characters "are parsed by" refa. Its `toUnicodeSet` "Converts the given element or array of elements into a refa" `UnicodeSet`; other functions the plugin's fixers call include `getFirstCharAfter`, `hasSomeDescendant`, `getCapturingGroupNumber`, `isPotentiallyEmpty` and `getLengthRange`, each documented with its handling of backreferences.
  - refa README: converts JS RegExp to its own AST and DFA/NFA, with "All flags are fully supported" and "Limited support for simple backreferences"; the library "will never be able to support some modern features of regex engines" such as backreferences and recursion.
  - Dependencies: regexp-ast-analysis depends on refa; scslre depends on both; eslint-plugin-regexp depends on all three; eslint-plugin-sonarjs 4.2.2 depends on `@eslint-community/regexpp` and `scslre`.
  - Stars when read: refa 31, regexp-ast-analysis 5, scslre 2.
- **Caveat:** I read the declarations and READMEs, not the implementations. That SonarJS uses scslre for `slow-regex`/`super-linear-regex` is confirmed in 3.10–3.11; here it's only the dependency list.
- **For the post:** the reason the careful fixers can prove anything: they reason about the set of characters each part of the pattern matches, not its text. Few people know these three small libraries sit under two of the main regex linters.
- **Text:** `scratchpad/regex-lit/E/src/regexp-ast-analysis@0.7.1/README.md`, `scratchpad/regex-lit/E/src/regexp-ast-analysis@0.7.1/index.d.ts`, `scratchpad/regex-lit/E/src/regexp-ast-analysis@0.7.1/package.json`, `scratchpad/regex-lit/E/src/refa@0.12.1/README.md`, `scratchpad/regex-lit/E/src/refa@0.12.1/package.json`, `scratchpad/regex-lit/E/src/scslre@0.3.0/package.json`, `scratchpad/regex-lit/E/src/sonarjs-4.2.2/package.json`, `scratchpad/regex-lit/E/src/gh-repo-RunDevelopment_refa.json`, `scratchpad/regex-lit/E/src/gh-repo-RunDevelopment_regexp-ast-analysis.json`, `scratchpad/regex-lit/E/src/gh-repo-RunDevelopment_scslre.json`

### 6.46 `regexp/prefer-named-capture-group` is filed as a stylistic rule, has no fix, and isn't in `recommended`. VERIFIED (rule source and docs at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `lib/rules/prefer-named-capture-group.ts` and `docs/rules/prefer-named-capture-group.md` at `v3.3.3` (introduced in v1.2.0, PR #330 per #325), https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/docs/rules/prefer-named-capture-group.md
- **What it says:**
  - Meta: `category: "Stylistic Issues"`, `recommended: false`, no `fixable`, no suggestions.
  - Message: a capture group "should be converted to a named or non-capturing group."
  - Docs: it improves on the core rule's report position and also checks `new RegExp()` arguments; related rules are `prefer-named-backreference`, `prefer-named-replacement` and `prefer-result-array-groups`.
- **Caveat:** no stated rationale beyond the core rule's; MDN's case for named groups is in 6.73.
- **For the post:** naming a group is a judgment call no tool fills in, and the message offers `(?:…)` as the other way out, which is the de-capturing edit that can break `$1` and `split` (6.47, section 7).
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/rules/prefer-named-capture-group.ts`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/prefer-named-capture-group.md`

### 6.47 `regexp/no-unused-capturing-group` is in `recommended` but its fix is off by default, it fixes only trailing groups so numbering can't shift, and it stays silent when the regex reaches `split` or anywhere it can't follow. VERIFIED (rule source, docs, issue #230 and PR #276); My check (Node v24.14.1)

- **Citation:** eslint-plugin-regexp, `lib/rules/no-unused-capturing-group.ts`, `lib/utils/extract-capturing-group-references.ts` and `docs/rules/no-unused-capturing-group.md` at `v3.3.3`; issue #230, _Add auto-fix for `no-unused-capturing-group`?_, opened by fisker Cheung 4 Jun 2021; PR #276 by Michael Schmidt, merged 27 Jul 2021; https://github.com/ota-meshi/eslint-plugin-regexp/issues/230
- **What it says:**
  - Docs: "This rule is not fixable by default." "Unused capturing groups can indicate a mistake in the code that uses the regex," "so changing the regex might not be the right fix." Its case for the rule: "Capturing groups are slower than non-capturing groups." and an unused group reads like an unused variable.
  - Source: only groups at the end of the pattern are fixable (it walks the groups in reverse and stops at the first used one), so no later `$n` or `m[n]` is renumbered; any `UnknownUsage` or `UnknownRef` (for example the regex passed to an unknown function) means no report; a `Split` usage marks every numbered group as used; groups with backreferences are never reported.
  - #230: Yosuke Ota: "The report may have misused the regular expression" so "it should be a suggestion instead of an auto-fix." Michael Schmidt: "Auto fixes should only be used where it is at least 99% clear" "what the correct code is." "Suggestions are the right tool here IMO." The trailing-group limit came from the same thread.
  - PR #276: suggestions always, fixes only with `fixable: true`, "so fixing is opt-in."
  - Later false positives, both fixed: #675 (Dec 2023, a group used through `.indices[1]` with the `d` flag) and #992 (Jun 2026, matches consumed through `matchAll(...).toArray()`).
  - My check (details in 7.31): de-capturing changes `split` output, leaves `$2` as literal text, and shifts `m[1]` to the next group.
- **Caveat:** the usage tracking is per file; #675 and #992 show it can still miss a use, which is why the fix being opt-in matters.
- **For the post:** the clearest statement from linter authors that de-capturing a group is not a safe mechanical fix, with the three ways it breaks code shown by a one-line run each.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-unused-capturing-group.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/rules/no-unused-capturing-group.ts`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/utils/extract-capturing-group-references.ts`, `scratchpad/regex-lit/E/src/gh/regexp-230.json`, `scratchpad/regex-lit/E/src/gh/regexp-230-comments.json`, `scratchpad/regex-lit/E/src/gh/regexp-276.json`, `scratchpad/regex-lit/E/src/gh/regexp-675.json`, `scratchpad/regex-lit/E/src/gh/regexp-992.json`, `scratchpad/regex-lit/E/check/node-semantics.txt`

### 6.48 The plugin's two ReDoS rules split certainty from coverage: `no-super-linear-backtracking` is recommended, reports only proven cases and fixes some; `no-super-linear-move` isn't recommended and has no fix. VERIFIED (docs at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `docs/rules/no-super-linear-backtracking.md` (since v0.13.0) and `docs/rules/no-super-linear-move.md` at `v3.3.3`, https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/docs/rules/no-super-linear-backtracking.md
- **What it says:**
  - Backtracking: the rule "can only detect very simple cases of super-linear backtracking right now" and "will never be able to perfectly detect all cases"; default `report: "certain"` reports ambiguity only when it "can prove that there exists a rejecting suffix"; `"potential"` adds cases the developer must judge. Some cases get an autofix ("not all cases can automatically be fixed").
  - Move: reports quadratic runtime from the regex being moved across the input (e.g. `/a+b/`, `/<.*?>/`), with fixes left to the developer: "Adequate testing and code review are necessary" because there is "no one-size-fits-all solution." Its example is a real minimatch regex limited to 64 repetitions.
- **Caveat:** ReDoS theory and SonarJS's equivalents are in section 3; this entry is only about how the plugin scopes and fixes them. The backtracking fix has an open bug with `v` (6.52).
- **For the post:** a careful implementation separates proven from possible and defaults to proven; XO turns on both rules (6.69), antfu only the recommended one (6.72).
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-super-linear-backtracking.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-super-linear-move.md`

### 6.49 The plugin's `no-useless-escape` parses the pattern and catches escapes ESLint's core rule misses, and `regexp/strict` reports Annex B leniencies such as `/\u{42}/` without `u`, which matches 42 `u`s. VERIFIED (docs at `v3.3.3`); My check (Node v24.14.1)

- **Citation:** eslint-plugin-regexp, `docs/rules/no-useless-escape.md` (since v0.4.0) and `docs/rules/strict.md` (since v0.12.0) at `v3.3.3`, https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/docs/rules/strict.md
- **What it says:**
  - `no-useless-escape` checks "with deeper regular expression parsing than the ESLint core's" rule: `/\x7/`, `/\u41/` and `/\u{[41]}/` are reported by the plugin and not by core; `/\a/` by both. It notes "You may be able to find another mistake by finding unnecessary escapes."
  - `strict`: under Annex B "some ambiguous pattern syntax may also succeed in parsing as a valid pattern." It wants `\}`, `\{` and `\]` escaped and treats `/\u{42}/` without `u` as bad; fixable, with suggestions.
  - My check: `/\u{42}/.test('B')` is `false`, `/\u{42}/u.test('B')` is `true`, and `/\u{42}/.test('u'.repeat(42))` is `true`.
- **Caveat:** both are in `recommended`. Core `no-useless-escape` is D's.
- **For the post:** the Annex B example is the cleanest demonstration that adding `u` can change what a regex matches, which is why 6.42's fixer refuses any pattern with a letter identity escape.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-useless-escape.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/strict.md`, `scratchpad/regex-lit/E/check/node-semantics.txt`

### 6.50 The plugin's `prefer-regexp-exec` and `prefer-regexp-test` are both opt-in; the `test` fixer skips `match` calls whose regex is known to be global or might not be a RegExp. VERIFIED (docs and source at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `docs/rules/prefer-regexp-exec.md`, `docs/rules/prefer-regexp-test.md` and `lib/rules/prefer-regexp-test.ts` at `v3.3.3` (both since v0.3.0), https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/lib/rules/prefer-regexp-test.ts
- **What it says:**
  - `prefer-regexp-exec`: the docs say `RegExp#exec` is faster than `String#match` when there's no `g`; inspired by typescript-eslint's rule; no fix.
  - `prefer-regexp-test`: inspired by unicorn's rule; for `str.match(re)` it returns early when the static value of `re` has `g`, and won't fix when the argument isn't known to be a RegExp: "If the argument is not RegExp, it will not be autofix." It also won't fix when either side has side effects. For `re.exec(s)` in a boolean context it rewrites `exec` to `test`.
- **Caveat:** neither is in `recommended`. Following `prefer-regexp-exec`'s message on a global regex broke a real bot, and the maintainer declined to make the rule skip unknown flags (8.13). Whether these fixers are safe in general, and the typescript-eslint and unicorn versions, are D's. When `re` is a global regex the plugin can't evaluate statically, the `match` to `test` fix would still apply; I didn't test this.
- **For the post:** another example of the plugin declining to fix when it can't see the flags.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/prefer-regexp-exec.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/prefer-regexp-test.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/rules/prefer-regexp-test.ts`

### 6.51 On the `g` flag the plugin checks the opposite of the stateful bug: `no-useless-flag` wants `g` removed when a regex is used once, treats two `test` calls on one global regex as intended, and `no-missing-g-flag` adds `g` where `matchAll` would throw. VERIFIED (docs at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `docs/rules/no-useless-flag.md` and `docs/rules/no-missing-g-flag.md` (since v1.10.0) at `v3.3.3`, https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/docs/rules/no-useless-flag.md
- **What it says:**
  - `no-useless-flag` (warn in `recommended`, fixable): bad examples include `/foo/g.test(string);` and a stored global regex tested once ("You have used it only once."); good examples include the same regex tested twice in a row, and `/foo/y` used twice. `str.split(/foo/y)` is bad (sticky is ignored by `split`).
  - `no-missing-g-flag` (in `recommended`, fixable): `matchAll` and `replaceAll` with a regex lacking `g` "will be a runtime error."
- **Caveat:** neither rule claims to find `lastIndex` bugs. Removing a `g` that the code relies on for `exec` loops would be a behaviour change; the rule's usage tracking is what keeps it from doing that, and I didn't test it. Cypress's adoption found an autofix that dropped an `m` flag a test pinned (8.16).
- **For the post:** no rule in the careful plugin flags a global regex reused across different inputs; that's SonarJS's `stateful-regex` (6.56), which has its own blind spots.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-useless-flag.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-missing-g-flag.md`

### 6.52 Even the careful plugin ships fixes that change meaning: an `optimal-quantifier-concatenation` fix bug open since April 2024, and an invalid `v`-flag fix in `no-super-linear-backtracking` found in October 2026. ANECDOTAL (issue #736, PR #1079, issue #546); My check (Node v24.14.1)

- **Citation:** Eugene (Eugeno), _Applying fix for regexp/optimal-quantifier-concatenation break the regex logic_, issue #736, 23 Apr 2024, open when read, https://github.com/ota-meshi/eslint-plugin-regexp/issues/736 ; Wleeaf, _Fix invalid autofix of `regexp/no-super-linear-backtracking` with the `v` flag_, PR #1079, 26 Oct 2026, open when read, https://github.com/ota-meshi/eslint-plugin-regexp/pull/1079 ; Kevin Locke, issue #546, 4 Aug 2023, https://github.com/ota-meshi/eslint-plugin-regexp/issues/546
- **What it says:**
  - #736 (plugin 2.5.0): the fix turned `/^(?!.*(?=.*-)(?=.*,)).*$/` into `/^(?!.*(?=-)(?=.*,)).*$/`, and `.test('1,2-3')` went from `false` to `true`. Michael Schmidt: "Is indeed incorrect." My check reproduces both results in Node.
  - #1079: the backtracking fix "comes from scslre, which writes character classes in" `u`-mode syntax, so with `v` the output can be a syntax error; the case is a real regex from eslint-plugin-jsdoc. The PR's author found it "by running every fixable rule on each of the 3,945 distinct regex literals" in the repository's `node_modules`.
  - #546 was a false alarm: `use-ignore-case` "knows about this and doesn't suggest anything in this case" (the Kelvin sign under `iu`), and the reporter withdrew it.
- **Caveat:** two bugs in a plugin with 80 rules and a five-year history isn't a rate. #1079 looks like a systematic differential test, but its results beyond this one bug aren't published.
- **For the post:** honest limit for 6.42: proof-based fixers are much safer, not perfect, and the failures sit in the cleverest rewrites (lookaround reasoning, scslre's class printer).
- **Text:** `scratchpad/regex-lit/E/src/gh/regexp-736.json`, `scratchpad/regex-lit/E/src/gh/regexp-736-comments.json`, `scratchpad/regex-lit/E/src/gh/regexp-1079.json`, `scratchpad/regex-lit/E/src/gh/regexp-546.json`, `scratchpad/regex-lit/E/src/gh/regexp-546-comments.json`, `scratchpad/regex-lit/E/check/node-semantics.txt`

### 6.53 SonarSource shipped its JavaScript regex rules in two batches in August and September 2021, and the public rule pages they linked are gone: Sonar now says its standalone rules site "is no longer available." VERIFIED (community announcement JSON, SonarCloud API records, Sonar's rules page); Vendor (Sonar)

- **Citation:** Alexandre Gigleux (SonarSource), _Write efficient, error-free and safe regular expressions in JavaScript and TypeScript_, Sonar Community, 6 Aug 2021, follow-up post 15 Sep 2021, https://community.sonarsource.com/t/write-efficient-error-free-and-safe-regular-expressions-in-javascript-and-typescript/47720 ; SonarCloud web API `api/rules/show?key=javascript:<key>&organization=sonarsource` (read 29 Nov 2026); Sonar, _SonarQube rules_ page, https://www.sonarsource.com/products/sonarqube/rules/ (read 29 Nov 2026)
- **What it says:**
  - Announcement: "Writing regular expressions is error-prone, can take time, and once written," finding errors "can also be extremely difficult." Batch one listed 6 bug rules (S5856, S5850, S5868, S6323, S6328, S6324) and 5 code-smell rules (S5860, S6035, S6326, S6331, S6325); the follow-up added 8 (S6351, S5867, S5842, S5869, S6019, S5843, S6353, and the S5852 hotspot).
  - SonarCloud `createdAt`: 10 Aug 2021 for batch one, 14 Sep 2021 for batch two, 28 Jun 2022 for S6397, 28 Mar 2023 for S2639 and 2 May 2023 for S6594.
  - `rules.sonarsource.com/javascript/RSPEC-6351` now redirects to a page that says: "The standalone rules website is no longer available." The `sonarsource.github.io/rspec` site redirects to a GitHub login, and the SonarSource/rspec repository returns 404 to the API.
- **Caveat:** the rule descriptions (RSPEC's explanatory text) couldn't be read anywhere public, so the rationale for each rule in 6.54–6.64 comes from its title, message, source and tests, not from RSPEC prose. The Wayback Machine was offline when tried.
- **For the post:** dates the rule family, and is a caution: the rules' own published rationale is no longer citable.
- **Text:** `scratchpad/regex-lit/E/src/sonar-community-47720.json`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6351.json`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S5867.json`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6397.json`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S2639.json`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6594.json`, `scratchpad/regex-lit/E/text/sonarsource-rules-page.txt`

### 6.54 SonarJS 4.2.2 has 20 regex rules besides the three in section 3; none has an autofix, three offer suggestions, two are left out of SonarJS's `recommended`, and only three actually need type information. VERIFIED (installed plugin metadata, configs and source; SonarJS rule JSON at the plugin's commit); Vendor (Sonar)

- **Citation:** eslint-plugin-sonarjs 4.2.2 (published 28 Sep 2026; `gitHead` `aebf8d46`), read from the worktree; SonarSource/SonarJS at `aebf8d46933ec80ff3437ceb69e320b5a97b7108`, `packages/analysis/src/jsts/rules/S*/rule.ts` and `sonar-plugin/javascript-checks/src/main/resources/org/sonar/l10n/javascript/rules/javascript/S*.json`
- **What it says:** (from `meta`, `configs.recommended`, the source, and the rule JSON's `defaultQualityProfiles`)

  | Rule | RSPEC | Type | Fix | Types needed | `recommended` |
  | --- | --- | --- | --- | --- | --- |
  | `anchor-precedence` | S5850 | problem | none | no | on |
  | `comment-regex` | S124 | suggestion | none | no | off |
  | `concise-regex` | S6353 | suggestion | none | no | on |
  | `duplicates-in-character-class` | S5869 | suggestion | none | no | on |
  | `empty-string-repetition` | S5842 | problem | none | no | on |
  | `existing-groups` | S6328 | problem | none | yes | on |
  | `no-control-regex` | S6324 | problem | none | no | on |
  | `no-empty-after-reluctant` | S6019 | suggestion | none | no | on |
  | `no-empty-alternatives` | S6323 | problem | none | no | on |
  | `no-empty-character-class` | S2639 | problem | none | no | on |
  | `no-empty-group` | S6331 | suggestion | none | no | on |
  | `no-invalid-regexp` | S5856 | problem | none | no | on |
  | `no-misleading-character-class` | S5868 | problem | suggestion | no | on |
  | `no-regex-spaces` | S6326 | suggestion | suggestion | no | on |
  | `prefer-regexp-exec` | S6594 | suggestion | suggestion | yes | on |
  | `single-char-in-character-classes` | S6397 | suggestion | none | no | on |
  | `single-character-alternation` | S6035 | suggestion | none | no | on |
  | `stateful-regex` | S6351 | problem | none | no | on |
  | `unicode-aware-regex` | S5867 | problem | none | no | off |
  | `unused-named-groups` | S5860 | suggestion | none | yes | on |

  Plus S6325 ("Regular expression literals should be used when possible"), which SonarJS implements as ESLint's `prefer-regex-literals` (`implementation = 'external'`), so it isn't an `eslint-plugin-sonarjs` rule. In SonarQube's profiles, S5867 and S124 are in no default profile; S5842 is in "Sonar way" but not "Sonar agentic AI"; the rest are in both.

- **Caveat:** the types column is what the code does, not the `requiresTypeChecking` flag (6.55). The 20 include S124, which matches comments, not regexes in code.
- **For the post:** a compact picture of a vendor rule set: many small pattern checks, all report-only, nearly all on by default.
- **Text:** `scratchpad/regex-lit/E/check/sonarjs-4.2.2-meta.json`, `scratchpad/regex-lit/E/check/sonarjs-4.2.2-recommended-regex.txt`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S5867.json`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S5842.json`, `scratchpad/regex-lit/E/src/sonarjs-src/S6325-meta.ts`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6325.json`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S6351.json`

### 6.55 SonarJS marks 18 of these 20 rules `requiresTypeChecking`, but its regex rule template only uses types to find string-method calls like `str.match('a+')`; three rules return nothing without types. VERIFIED (installed rule template and sources); My check (ESLint 10.15.0 without type information)

- **Citation:** eslint-plugin-sonarjs 4.2.2, `cjs/helpers/regex/rule-template.js`; sources of S5856, S5860, S6328 and S6594 at SonarJS `aebf8d46`; Ultracite worktree `packages/cli/config/eslint/core/rules/sonarjs.mjs` (read-only, at `86f79644`)
- **What it says:**
  - `createRegExpRule` takes parser services only if present, checks every regex literal and `RegExp` constructor, and adds string-method regexes when `services && isStringRegexMethodCall(...)`. So the rules built on it work without types, minus implicit string patterns.
  - `existing-groups`, `unused-named-groups` and `prefer-regexp-exec` start with `if (!isRequiredParserServices(services)) { return {}; }`. `no-invalid-regexp` only uses types to recognise `str.match(...)`.
  - My check: without a TypeScript program, ESLint 10.15.0 reported 18 findings from 11 SonarJS regex rules on three hand-written files (`check/sonar-regex-eslint.txt`).
  - Ultracite's `worksWithoutTypes` list includes all the template-based rules and leaves out the three; in the worktree they land in the ESLint type-aware preset only, and the Oxlint `js-plugins` preset doesn't list them (`check/ultracite-sonarjs-regex-split.txt`).
- **Caveat:** the two unmarked rules are `stateful-regex` and `comment-regex` (`check/sonarjs-4.2.2-meta.json`). Rules on implicit string patterns (`str.match("a+")`) do lose coverage without types.
- **For the post:** a reminder that a rule's requires-types flag can be conservative; Ultracite already accounts for it.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-4.2.2/helpers-regex/rule-template.js`, `scratchpad/regex-lit/E/src/sonarjs-src/S5856-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S5860-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6328-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6594-rule.ts`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`, `scratchpad/regex-lit/E/check/ultracite-sonarjs-regex-split.txt`

### 6.56 `sonarjs/stateful-regex` catches three shapes of global-regex misuse, but not the most common one: a module-level `/…/g` used at one call site in a function that's called with different strings. VERIFIED (rule source at `aebf8d46`); My check (ESLint 10.15.0, SonarJS 4.2.2, Node v24.14.1)

- **Citation:** SonarSource, `packages/analysis/src/jsts/rules/S6351/rule.ts` at SonarJS `aebf8d46`, https://github.com/SonarSource/SonarJS/blob/aebf8d46933ec80ff3437ceb69e320b5a97b7108/packages/analysis/src/jsts/rules/S6351/rule.ts ; RSPEC S6351, _Regular expressions with the global flag should be used with caution_ (SonarCloud record, created 14 Sep 2021)
- **What it says:**
  - Shape 1: `exec` called on a global regex literal or constructor inside a `while` condition: "Extract this regular expression to avoid infinite loop."
  - Shape 2: a regex with both `g` and `y`: "Remove the 'g' flag from this regex" "as it is shadowed by the 'y' flag."
  - Shape 3: a variable whose single write is a `g` regex, with `exec`/`test` called on it with more than one distinct argument text in the file, unless the code assigns its `lastIndex` or one argument is `''`: "Remove the 'g' flag from this regex as it is used on different inputs."
  - My check (`cases/sonar/stateful.js`): reported shape 3 for `WORD.test(a) && WORD.test(b)` and for a `new RegExp("x", "g")`, shape 1 and shape 2; did not report a module-level `/\d/g` tested inside `hasDigit(s)` (one call site), a `lastIndex` reset (correctly), a sticky-only `/a/y` reused on two inputs, a global regex on an object property, or an exported global regex.
  - In Node, that unreported `hasDigit` returns `true`, `false`, `true` for `'a1'`, `'b2'`, `'c3'`, and `/a/y` tested twice on `'ab'` gives `true`, `false`.
- **Caveat:** distinct inputs are compared by source text, so `f(x)` called from two places counts as one input. The rule has no fix. It isn't type-aware, so it can't follow a regex across modules.
- **For the post:** the rule to cite for the claim that linters can catch some `lastIndex` bugs, with the exact case it misses, which is the one hoisting creates. See section 7 for real reports.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S6351-rule.ts`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`, `scratchpad/regex-lit/E/cases/sonar/stateful.js`, `scratchpad/regex-lit/E/check/node-semantics.txt`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6351.json`

### 6.57 SonarJS's own `comment-regex` has the stateful bug: given the `g` flag in its options, it reports only every other matching comment. My check (ESLint 10.15.0, SonarJS 4.2.2); VERIFIED (rule source)

- **Citation:** SonarSource, `packages/analysis/src/jsts/rules/S124/rule.ts` at SonarJS `aebf8d46` and `cjs/S124/config.js` in eslint-plugin-sonarjs 4.2.2
- **What it says:**
  - The rule builds one `new RegExp(options.regularExpression, cleanedFlags)`, keeping any of `gimusy` the user passes, then calls `pattern?.test(rawTextTrimmed)` for each comment in the file.
  - My check: with `regularExpression: "HACK"` and `flags: "g"`, a file with four `// HACK …` comments got reports on lines 1 and 3 only; without `g`, all four. With no options the rule reports nothing (`regularExpression` defaults to `''`, so no pattern is built).
  - Running `sonarjs/stateful-regex` on the plugin's compiled `S124/rule.js` reports nothing (one call site, flags not a literal).
- **Caveat:** a corner of an opt-in rule; most users never pass `g`. Not reported upstream as far as I searched (SonarJS has no public issue tracker; I didn't search Sonar Community).
- **For the post:** a tidy illustration that the bug class bites careful vendors too, and that the vendor's own rule for it doesn't see it.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S124-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-4.2.2/cjs/S124/config.js`, `scratchpad/regex-lit/E/check/sonar-comment-regex-g.txt`, `scratchpad/regex-lit/E/check/sonar-stateful-on-s124.txt`, `scratchpad/regex-lit/E/cases/comment-regex/g.js`

### 6.58 `sonarjs/unicode-aware-regex` is much narrower than ESLint's `require-unicode-regexp`: it only asks for `u` when the pattern uses `\p{…}`/`\P{…}` or a decimal-looking `\u{dddd}`, and SonarJS leaves it out of `recommended` and every default profile. VERIFIED (rule source, metadata, ESLint docs at `v10.15.0`); My check (ESLint 10.15.0, Node v24.14.1); Vendor (Sonar)

- **Citation:** SonarSource, `packages/analysis/src/jsts/rules/S5867/rule.ts` at SonarJS `aebf8d46`; RSPEC S5867 metadata (`defaultQualityProfiles: []`); ESLint, `docs/src/rules/require-unicode-regexp.md` and `lib/rules/require-unicode-regexp.js` at `v10.15.0`
- **What it says:**
  - The rule walks the regex: a `\p` or `\P` character followed by `{Name}` or `{Name=Value}`, or a quantifier whose raw text starts with `\u` and whose minimum has 4 or 5 digits, sets the report: "Enable the 'u' flag for this regex using Unicode constructs." No fix.
  - It was announced in 2021 under the title "Regular expressions with Unicode property escapes should set Unicode flag" and is off in the plugin's `recommended`; its rule JSON lists no default quality profile.
  - ESLint's rule reports every regex without `u` or `v` (option `requireFlag`), explains `u` by surrogate pairs and by disabling Annex B so syntax errors surface early, and offers suggestions only when the pattern is still valid (`isValidWithUnicodeFlag`).
  - My check: reported `/\p{L}/`, `/\P{Lu}/`, `/\p{L}/i`, `new RegExp("\\p{Script=Greek}")`, `/\u{1234}/` and `/\u{12345}/`; did not report `/\u{1F600}/`, `/\u{1F60}/` or `/\u{42}/` (all change meaning with `u`), `/[😀]/`, `/😀+/`, or `/\p{L}/v`.
  - In Node, `/\p{L}/.test('a')` is `false` and `/\p{L}/.test('p{L}')` is `true`: without `u`, `\p{L}` means the letters `p{L}`.
- **Caveat:** the `\u{…}` check keys on regexpp parsing `{1234}` as a quantifier, so hex escapes with a letter digit slip through. Astral characters are `no-misleading-character-class`'s job.
- **For the post:** the sharp version of the u-flag argument: SonarSource only insists where omitting `u` is almost certainly a bug, and even then not by default. ESLint's rule asks for the flag everywhere, for strictness.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S5867-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S5867.json`, `scratchpad/regex-lit/E/src/sonar-community-47720.json`, `scratchpad/regex-lit/E/src/eslint-v10.15.0/docs_src_rules_require-unicode-regexp.md`, `scratchpad/regex-lit/E/src/eslint-v10.15.0/lib_rules_require-unicode-regexp.js`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`, `scratchpad/regex-lit/E/check/sonar-unicode2-eslint.txt`, `scratchpad/regex-lit/E/check/node-semantics.txt`

### 6.59 With type information, `sonarjs/existing-groups` catches a `$2` left pointing at nothing after a group is de-captured, and `unused-named-groups` pushes named groups to be used by name; nothing catches a shifted `m[1]`. VERIFIED (rule sources); My check (ESLint 10.15.0, @typescript-eslint/parser 8.73.0, TypeScript 6.0.3)

- **Citation:** SonarSource, `S6328/rule.ts` (`existing-groups`) and `S5860/rule.ts` (`unused-named-groups`) at SonarJS `aebf8d46`
- **What it says:**
  - `existing-groups`: for `str.replace(pattern, substr)` on a string (needs types), it collects the pattern's capturing groups and reports any `$n` or `$<name>` that doesn't exist: "Referencing non-existing group".
  - `unused-named-groups`: tracks named groups through `exec`, `match`, `.groups.<name>` and indexes, and reports "Directly use the group names instead of their numbers." and "Use the named groups of this regex or remove the names."
  - My check (`cases/sonar-typed/groups.ts`): `s.replace(/(?:a)(b)/, "$2$1")` got "Referencing non-existing group: $2"; `$1` on a named group got the "Directly use the group names" report; `s.match(/(?:\d+)-(\d+)/)?.[1]` (silently the second number now) got only `prefer-regexp-exec`; `/(?<year>\d{4})/.test(s)` got no unused-name report.
- **Caveat:** neither runs without types, so neither runs in Ultracite's default presets (6.55).
- **For the post:** the one existing check that would have caught a de-capturing mistake in a replacement string, and it's type-aware only.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S6328-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S5860-rule.ts`, `scratchpad/regex-lit/E/check/sonar-typed-groups.txt`, `scratchpad/regex-lit/E/cases/sonar-typed/groups.ts`

### 6.60 `sonarjs/concise-regex` tells you to replace `[\w\W]` and `[\d\D]` with `.`, which doesn't match line breaks without the `s` flag; it only checks `s` for `[\s\S]`. VERIFIED (rule source and unit tests at `aebf8d46`); My check (ESLint 10.15.0, Node v24.14.1)

- **Citation:** SonarSource, `packages/analysis/src/jsts/rules/S6353/rule.ts` and `unit.test.ts` at SonarJS `aebf8d46`
- **What it says:**
  - The rule flags `{0,1}`, `{0,}`, `{1,}`, `{1}`, `{1,1}`, `{0}`, `{n,n}`, `[0-9]`, `[^0-9]`, `[0-9a-zA-Z_]` (in any order) and classes that match any character, with messages like "Use concise character class syntax '\d' instead of '[0-9]'" (check output). No fix.
  - The any-character check: `(hasLowerEscapeW && hasUpperEscapeW) || (hasLowerEscapeD && hasUpperEscapeD) || (hasLowerEscapeS && hasUpperEscapeS && flags.dotAll)`. The unit tests make `/[\s\S]/` valid but `/[\d\D]/` and `/[\w\W]/` invalid, each with the message to use '.'.
  - My check: ESLint reported "Use concise character class syntax '.' instead of '[\w\W]'" on `/[\w\W]/` and on `/[\w\W]/u` (in Ultracite's ESLint core preset). In Node, `/[\w\W]/.test('\n')` and `/[\d\D]/.test('\n')` are `true`, `/./.test('\n')` is `false`.
- **Caveat:** a message, not a fix, so code only changes if someone (or an agent) follows it. Not reported upstream as far as I know; I didn't search Sonar Community.
- **For the post:** a concrete case where a rule's advice, followed literally, changes what the regex matches. Agents follow messages literally.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S6353-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6353-unit.test.ts`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`, `scratchpad/regex-lit/E/check/ultracite-eslint-core-dupes.txt`, `scratchpad/regex-lit/E/check/node-semantics.txt`

### 6.61 Three SonarJS rules tidy character classes and alternations (`single-char-in-character-classes`, `single-character-alternation`, `duplicates-in-character-class`); all are report-only code smells. VERIFIED (rule sources and metadata); My check (ESLint 10.15.0)

- **Citation:** SonarSource, `S6397/rule.ts`, `S6035/rule.ts`, `S5869/rule.ts` at SonarJS `aebf8d46`; SonarCloud records (S6397 created 28 Jun 2022; S6035 10 Aug 2021; S5869 14 Sep 2021)
- **What it says:**
  - `single-char-in-character-classes`: `/[a]/` gets "Replace this character class by the character itself".
  - `single-character-alternation`: `/a|b|c/` gets "Replace this alternation with a character class."
  - `duplicates-in-character-class`: `/[aa]/` gets "Remove duplicates in this character class."
  - All three are `CODE_SMELL` in SonarQube and have no fix in the plugin.
- **Caveat:** the rationale (readability, and for alternation, performance) is implied by the titles; the RSPEC text wasn't available (6.53).
- **For the post:** these are the tidying rules; none of them can change behaviour because none of them edits code.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S6397-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6035-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S5869-rule.ts`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6397.json`

### 6.62 Five SonarJS rules catch patterns that match less than they seem to: misplaced anchors, repetitions of empty matches, pointless reluctance, empty alternatives and empty groups. VERIFIED (rule sources and metadata); My check (ESLint 10.15.0)

- **Citation:** SonarSource, `S5850` (`anchor-precedence`), `S5842` (`empty-string-repetition`), `S6019` (`no-empty-after-reluctant`), `S6323` (`no-empty-alternatives`), `S6331` (`no-empty-group`) `rule.ts` at SonarJS `aebf8d46`
- **What it says:**
  - `empty-string-repetition`: `/(a*)*/` gets "Rework this part of the regex to not match the empty string."
  - `no-empty-after-reluctant`: `/a*?$/` gets "Remove the '?' from this unnecessarily reluctant quantifier."; a reluctant quantifier followed by nothing gets "Fix this reluctant quantifier that will only ever match" its minimum.
  - `no-empty-alternatives`: `/a||b/` gets "Remove this empty alternative."; `no-empty-group`: `/a()/` gets "Remove this empty group."
  - `anchor-precedence` (`BUG`): `/^a|b$/`, where the anchors bind to single alternatives, is flagged; my case was reported (see check file).
- **Caveat:** none has a fix. My check file shows one line per rule; I didn't measure false positives.
- **For the post:** the bug-finding half of SonarJS's set, all reported without rewriting.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S5850-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S5842-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6019-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6323-rule.ts`, `scratchpad/regex-lit/E/src/sonarjs-src/S6331-rule.ts`, `scratchpad/regex-lit/E/check/sonar-regex-eslint.txt`

### 6.63 SonarJS reimplements five ESLint core regex rules under the same names, so a config that runs both, as Ultracite's ESLint core does, reports those problems twice. VERIFIED (rule `meta.js` in the plugin); My check (Ultracite ESLint core preset, ESLint 10.15.0)

- **Citation:** eslint-plugin-sonarjs 4.2.2 `cjs/S6324`, `S5856`, `S6326`, `S5868`, `S2639` `meta.js` (`implementation = 'original'`); Ultracite worktree `packages/cli/config/eslint/core/eslint.config.mjs` and `rules/eslint.mjs` (core starts from `@eslint/js` `configs.all`)
- **What it says:**
  - `no-control-regex`, `no-invalid-regexp`, `no-regex-spaces`, `no-misleading-character-class` and `no-empty-character-class` are SonarJS's own code ("original"), not wrappers of ESLint's. S6325 is the reverse: SonarJS uses ESLint's `prefer-regex-literals` directly.
  - My check (`cases/ultracite-eslint/dupes.js`, Ultracite's ESLint core config): 17 reports on 8 regexes. Each of `/\x01/u`, `/a   b/u`, `/[👍]/`, `/^a[]/u` and `new RegExp("[", "u")` got one report from the core rule and one from the SonarJS rule; `/\p{L}/` got `require-unicode-regexp` and `sonarjs/unicode-aware-regex`. A hoisted `/\d/gu` tested in an arrow function got nothing.
- **Caveat:** a hand-written file, not a measurement of how often this happens in real code. Oxlint's js-plugins run couldn't be reproduced from the scratch folder (plugins didn't resolve), so this is the ESLint preset only.
- **For the post:** a small, concrete cost of turning everything on: duplicate reports for the same regex, which an agent has to read and fix twice.
- **Text:** `scratchpad/regex-lit/E/check/ultracite-eslint-core-dupes.txt`, `scratchpad/regex-lit/E/cases/ultracite-eslint/dupes.js`, `scratchpad/regex-lit/E/src/sonarjs-4.2.2/cjs/S6324/meta.js`, `scratchpad/regex-lit/E/src/sonarjs-src/S6325-meta.ts`

### 6.64 SonarJS's `prefer-regexp-exec` needs types, skips regexes it knows are global, and offers (never applies) a rewrite to `RegExp(re).exec(str)`. VERIFIED (rule source at `aebf8d46`); My check

- **Citation:** SonarSource, `packages/analysis/src/jsts/rules/S6594/rule.ts` at SonarJS `aebf8d46` (RSPEC S6594, created 2 May 2023)
- **What it says:**
  - Message: "Use the 'RegExp.exec()' method instead."; suggestion text: "Replace with 'RegExp.exec()'", which writes `RegExp(${regText}).exec(${strText})`.
  - It returns early when the parsed regex has `global`, and when the result variable's `.length` is read.
  - My check: `s.match(GLOBAL)` with `const GLOBAL = /a/g` was not reported; `s.match(/(?:\d+)-(\d+)/)?.[1]` was.
- **Caveat:** the typescript-eslint rule of the same name is D's. I didn't test a global regex whose flags SonarJS can't resolve.
- **For the post:** the third implementation of the same preference (with typescript-eslint's and unicorn's), each with its own guard against `g`.
- **Text:** `scratchpad/regex-lit/E/src/sonarjs-src/S6594-rule.ts`, `scratchpad/regex-lit/E/check/sonar-typed-groups.txt`, `scratchpad/regex-lit/E/src/rspec/sonarcloud-api-S6594.json`

### 6.65 typescript-eslint puts its three regex-touching rules (`prefer-regexp-exec`, `prefer-includes`, `prefer-string-starts-ends-with`) only in `stylistic-type-checked`, and has no rule about flags or named groups. VERIFIED (installed shared configs, 8.73.0)

- **Citation:** @typescript-eslint/eslint-plugin 8.73.0, `dist/configs/flat/*.js`, read from the worktree
- **What it says:**
  - `stylistic-type-checked` (and `-only`, and `all`): `'@typescript-eslint/prefer-includes': 'error'`, `'@typescript-eslint/prefer-regexp-exec': 'error'`, `'@typescript-eslint/prefer-string-starts-ends-with': 'error'`.
  - `recommended`, `recommended-type-checked`, `strict`, `strict-type-checked` and `stylistic` contain none of them.
- **Caveat:** the rules' own docs and fixes are D's. `prefer-includes` and `prefer-string-starts-ends-with` are listed because they rewrite simple regex tests (`/foo/.test(s)`, `/^foo/.test(s)`) into string methods.
- **For the post:** typescript-eslint treats regex method choice as style, and opt-in style at that.
- **Text:** `scratchpad/regex-lit/E/src/typescript-eslint-8.73.0/flat-stylistic-type-checked.js`, `scratchpad/regex-lit/E/src/typescript-eslint-8.73.0/flat-recommended.js`, `scratchpad/regex-lit/E/src/typescript-eslint-8.73.0/flat-strict-type-checked.js`

### 6.66 unicorn 80 recommends `prefer-regexp-test` and its own `prefer-regexp-exec`, has removed `better-regex` in favour of eslint-plugin-regexp, and leaves its new `prefer-regexp-escape` off. VERIFIED (installed plugin 80.0.0; docs at tag `v80.0.0`)

- **Citation:** eslint-plugin-unicorn 80.0.0, configs and rule meta read from the worktree; `docs/deleted-and-deprecated-rules.md` and `docs/rules/prefer-regexp-escape.md` at tag `v80.0.0`, https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v80.0.0/docs/rules/prefer-regexp-escape.md
- **What it says:**
  - `recommended`: `prefer-regexp-test` "error", `prefer-regexp-exec` "error", plus `prefer-string-replace-all`, `prefer-string-raw` and the escape-style rules; `prefer-regexp-escape` "off".
  - `better-regex` is deprecated, and its deprecation message points users to eslint-plugin-regexp; the docs say it was "Removed due to bugs and lack of support of the underlying library."
  - `prefer-regexp-escape` reports hand-rolled escaping and calls to `escape-string-regexp`, `lodash.escaperegexp` and Lodash's `escapeRegExp`; it says `RegExp.escape()` handles cases they miss, "such as leading ASCII letters or digits"; "The rule is off by default because" the API "is a modern runtime API."
- **Caveat:** the history and internals of `better-regex` and `prefer-regexp-test` are D's; why `prefer-regexp-escape` exists is section 7's `RegExp.escape` material.
- **For the post:** the popular "opinionated" plugin now defers regex style to eslint-plugin-regexp and keeps only method-choice rules.
- **Text:** `scratchpad/regex-lit/E/check/unicorn-80.0.0-regex-rules.txt`, `scratchpad/regex-lit/E/src/unicorn-v80.0.0/docs/deleted-and-deprecated-rules.md`, `scratchpad/regex-lit/E/src/unicorn-v80.0.0/docs/rules/prefer-regexp-escape.md`

### 6.67 SonarJS's `recommended` (and SonarQube's "Sonar way") turn on every regex rule except `unicode-aware-regex` and the comment matcher; the newer "Sonar agentic AI" profile drops one more. VERIFIED (installed config; rule JSON at `aebf8d46`); Vendor (Sonar)

- **Citation:** eslint-plugin-sonarjs 4.2.2 `configs.recommended`; SonarJS rule JSON `defaultQualityProfiles` at `aebf8d46`
- **What it says:**
  - `recommended`: 18 of the 20 regex rules in 6.54 "error"; `unicode-aware-regex` and `comment-regex` "off" (the three in section 3 are all "error").
  - Profiles: S5867 and S124 in none; S5842 (`empty-string-repetition`) in "Sonar way" only; the rest in both "Sonar way" and "Sonar agentic AI".
- **Caveat:** the profile JSON doesn't say why S5842 is left out of the agentic profile.
- **For the post:** the vendor's default is all the regex smell and bug rules, but not the flag rule.
- **Text:** `scratchpad/regex-lit/E/check/sonarjs-4.2.2-recommended-regex.txt`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S5842.json`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S5867.json`, `scratchpad/regex-lit/E/src/sonarjs-src/rule-json/S6351.json`

### 6.68 Standard and neostandard turn on only ESLint core's regex correctness rules, `no-useless-escape` and `prefer-regex-literals`; nothing about flags, named groups or `exec`/`test`. VERIFIED (eslint-config-standard 17.1.0 and neostandard 0.14.1 package files)

- **Citation:** eslint-config-standard 17.1.0 `.eslintrc.json` (latest release; `gitHead` `7d01bbc3`), https://unpkg.com/eslint-config-standard@17.1.0/.eslintrc.json ; neostandard 0.14.1 `lib/configs/base.js` (`gitHead` `2d12a3e6`), https://unpkg.com/neostandard@0.14.1/lib/configs/base.js
- **What it says:** both set `no-control-regex`, `no-empty-character-class`, `no-invalid-regexp`, `no-misleading-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-useless-escape` to "error" and `prefer-regex-literals` to `["error", { "disallowRedundantWrapping": true }]`. Neither sets `require-unicode-regexp` or `prefer-named-capture-group`.
- **Caveat:** no stated reasons in the config files.
- **For the post:** the minimal mainstream position.
- **Text:** `scratchpad/regex-lit/E/src/configs/eslint-config-standard_17.1.0_.eslintrc.json`, `scratchpad/regex-lit/E/src/configs/neostandard_0.14.1_lib_configs_base.js`

### 6.69 XO is the strictest mainstream config: it requires the `v` flag, runs most of eslint-plugin-regexp including named groups and `no-super-linear-move`, and its history shows the flag rule off for seven and a half years because it "causes too much churn". VERIFIED (eslint-config-xo 8.0.0 files; commits `4dd35605`, `892d3925`, `e9736c2e`, `2eba483a`, `93422410`; xojs/xo#532); ANECDOTAL (maintainer comments)

- **Citation:** Sindre Sorhus, eslint-config-xo 8.0.0 (16 Nov 2026), `source/javascript-rules.js` and `source/regexp.js`, https://unpkg.com/eslint-config-xo@8.0.0/source/regexp.js ; commits in xojs/eslint-config-xo: `4dd35605` and `892d3925` (6 Aug 2018), `e9736c2e` (7 Feb 2026), `2eba483a` (28 Mar 2026, "Fixes xojs/xo#532"), `93422410` (31 Oct 2026); issue xojs/xo#532, opened 15 Apr 2021, closed 28 Mar 2026
- **What it says:**
  - 8.0.0: `'require-unicode-regexp': ['error', { requireFlag: 'v' }]`, `prefer-regex-literals` with `disallowRedundantWrapping`, `no-useless-escape`. eslint-plugin-regexp rules on include `prefer-named-capture-group`, `no-unused-capturing-group`, `no-super-linear-backtracking`, `no-super-linear-move`, `prefer-regexp-test`, `strict`, `no-useless-escape`; off: `regexp/prefer-regexp-exec` (in favour of unicorn's rule, per its comment) and both plugin flag rules (commented as conflicting with core `require-unicode-regexp`).
  - Core `prefer-named-capture-group` is still commented out: "Disabled for now as Firefox doesn't support named capture groups" "and I'm tired of getting issues about the use of named capture groups...". The plugin's version of the same rule is on.
  - 2018: the rule was added at 03:47 UTC and disabled at 04:24 UTC the same day: "Disabled for now as it causes too much churn", to be enabled "when I have time to deal with" it and "the rule is stable and has an autofixer". By the 2026 commit the comment read "Still doesn't have a fixer as of ESLint 7.24.0."
  - The plugin arrived five years after the 2021 issue asking for it (the maintainer's stated reason for waiting is in 8.12), and `regexp/prefer-regexp-exec` was dropped after the dispute in 8.13.
- **Caveat:** the Firefox note is stale (the comment wasn't updated when the plugin's rule was turned on). Discussion threads around these decisions are section 8's.
- **For the post:** the strict end of the range, with a dated record of why flag enforcement waited: churn and no fixer.
- **Text:** `scratchpad/regex-lit/E/src/configs/eslint-config-xo_8.0.0_source_javascript-rules.js`, `scratchpad/regex-lit/E/src/configs/eslint-config-xo_8.0.0_source_regexp.js`, `scratchpad/regex-lit/E/src/configs/xo-commit-4dd35605ad.json`, `scratchpad/regex-lit/E/src/configs/xo-commit-892d39255e.json`, `scratchpad/regex-lit/E/src/configs/xo-commit-e9736c2eae.json`, `scratchpad/regex-lit/E/src/configs/xo-commit-2eba483.json`, `scratchpad/regex-lit/E/src/configs/xo-commit-93422410.json`, `scratchpad/regex-lit/E/src/configs/xo-issue-532.json`, `scratchpad/regex-lit/E/src/configs/npm-eslint-config-xo.json`

### 6.70 Airbnb turns `require-unicode-regexp` and `prefer-named-capture-group` off and `prefer-regex-literals` and `no-useless-escape` on, and its style guide says nothing about regular expressions. VERIFIED (eslint-config-airbnb-base 15.0.0; airbnb/javascript README at `8ed19247`)

- **Citation:** eslint-config-airbnb-base 15.0.0 (9 Nov 2021, latest), `rules/best-practices.js` and `rules/errors.js`, https://unpkg.com/eslint-config-airbnb-base@15.0.0/rules/best-practices.js ; airbnb/javascript `README.md` at `8ed19247bef145e3cc41b24a02dd1fe6d9b5e681`
- **What it says:**
  - `'require-unicode-regexp': 'off'` under the comment "Enforce the use of u flag on RegExp"; `'prefer-named-capture-group': 'off'` under "Suggest using named capture group in regular expression"; `'prefer-regex-literals': ['error', { disallowRedundantWrapping: true }]`; `'no-useless-escape': 'error'`; `no-control-regex`, `no-invalid-regexp`, `no-regex-spaces`, `no-misleading-character-class`, `no-empty-character-class`, `no-useless-backreference` on; `no-div-regex` and `wrap-regex` off.
  - The README has no occurrence of `regex`, `RegExp` or `regular expression` (case-insensitive search).
- **Caveat:** no reasons given for the two offs. 15.0.0 is five years old.
- **For the post:** the most-copied style guide doesn't take a position on regex style at all.
- **Text:** `scratchpad/regex-lit/E/src/configs/eslint-config-airbnb-base_15.0.0_rules_best-practices.js`, `scratchpad/regex-lit/E/src/configs/eslint-config-airbnb-base_15.0.0_rules_errors.js`, `scratchpad/regex-lit/E/src/configs/airbnb-javascript-README-8ed19247bef145e3cc41b24a02dd1fe6d9b5e681.md`

### 6.71 Google's JavaScript and TypeScript style guides have no regex guidance, and gts adds no regex rules beyond `eslint:recommended`. VERIFIED (google/styleguide at `8bdadbb0`; gts 7.0.0); Vendor (Google)

- **Citation:** Google, _Google JavaScript Style Guide_ (`jsguide.md`) and _Google TypeScript Style Guide_ (`tsguide.md`) at google/styleguide `8bdadbb0732b387aaa26f553dd9033484d1a2071` (19 Nov 2026); gts 7.0.0 `build/src/index.js`, https://unpkg.com/gts@7.0.0/build/src/index.js
- **What it says:**
  - Neither guide mentions regular expressions: a case-insensitive search for `regex`, `regexp` and `regular expression` finds nothing in the JS guide and only unrelated words in the TS guide; Unicode comes up only in the string-escape rules (e.g. "the equivalent hex or Unicode escape").
  - The JS guide opens: "This guide is no longer being updated." and recommends TypeScript.
  - gts builds on `eslint.configs.recommended` and `tseslint.configs.recommended`, and its rule overrides contain nothing regex-related.
- **Caveat:** the lead expected regex sections; there aren't any.
- **For the post:** if the post says style guides recommend something about regexes, it can't cite Google or Airbnb.
- **Text:** `scratchpad/regex-lit/E/src/google-styleguide-8bdadbb0732b387aaa26f553dd9033484d1a2071/jsguide.md`, `scratchpad/regex-lit/E/src/google-styleguide-8bdadbb0732b387aaa26f553dd9033484d1a2071/tsguide.md`, `scratchpad/regex-lit/E/src/configs/gts_7.0.0_build_src_index.js`

### 6.72 antfu's config turns on eslint-plugin-regexp's `recommended` by default, so its users get `no-unused-capturing-group` but not the flag or named-group rules. VERIFIED (@antfu/eslint-config 10.0.0 dist)

- **Citation:** Anthony Fu, @antfu/eslint-config 10.0.0 (23 Oct 2026), `dist/index.mjs`, https://unpkg.com/@antfu/eslint-config@10.0.0/dist/index.mjs
- **What it says:**
  - Options default `regexp: enableRegexp = true`; the `regexp()` config spreads `configs["flat/recommended"]` from eslint-plugin-regexp (dependency `^3.3.1`), with an option to downgrade errors to warnings.
  - Its JavaScript rules set `"prefer-regex-literals": ["error", { disallowRedundantWrapping: true }]` and `no-invalid-regexp`; its unicorn subset doesn't include `prefer-regexp-test`.
- **Caveat:** read from the built bundle, not the source repository.
- **For the post:** the second large config (after XO) to adopt eslint-plugin-regexp, at its defaults.
- **Text:** `scratchpad/regex-lit/E/src/configs/antfu-eslint-config_10.0.0_dist_index.mjs`

### 6.73 MDN explains what `u` and `v` change, says capturing groups cost performance, and gives the refactoring argument for named groups, but doesn't tell readers to always use either. VERIFIED (mdn/content at `e21e38d7`)

- **Citation:** MDN Web Docs, mdn/content at `e21e38d7e664b58b5ff6f050dc4f43e247d98d11`: `RegExp.prototype.unicode`, `RegExp.prototype.unicodeSets`, _Named capturing group_, _Groups and backreferences_, `RegExp.prototype.test()`, `String.prototype.split()`, https://github.com/mdn/content/tree/e21e38d7e664b58b5ff6f050dc4f43e247d98d11/files/en-us/web/javascript
- **What it says:**
  - `unicode`: with `u`, `/\u{61}/u` matches "a" while without it the pattern matches `"u".repeat(61)`; surrogate pairs become whole characters; `lastIndex` advances by code points; legacy syntax is "deprecated and only kept for web compatibility" "and you should not rely on them."
  - `unicodeSets`: `v` is an "upgrade" to `u`; "Some valid" `u`-mode "regexes become invalid in" `v`-mode.
  - Named groups: advantages include descriptive names, not having to "remember the order in which they appear in the pattern", and "When refactoring code, you can change the order of capturing groups" "without worrying about breaking other references." It links ESLint's `prefer-named-capture-group`.
  - Groups guide: "Capturing groups have a performance penalty." "If you don't need the" "matched substring to be recalled, prefer non-capturing parentheses".
  - `test()`: "As long as" it returns true, "will _not_ reset—even when testing a different string!"; `split()`: with a regex separator the result "also contains the" captured groups.
- **Caveat:** MDN is reference prose; the "should not rely on them" is about Annex B syntax, not a recommendation to always use `u`.
- **For the post:** the neutral reference for both arguments the rules make: `u` for correctness on astral text and strict syntax, named groups for refactoring safety, and the two traps (stateful `test`, capture groups in `split`).
- **Text:** `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_global_objects_regexp_unicode_index.md`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_global_objects_regexp_unicodesets_index.md`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_regular_expressions_named_capturing_group_index.md`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/guide_regular_expressions_groups_and_backreferences_index.md`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_global_objects_regexp_test_index.md`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_global_objects_string_split_index.md`

### 6.74 Across nine configs, only XO enforces the `u`/`v` flag or named groups; `prefer-regex-literals` and `no-useless-escape` are near-universal; `exec`/`test` preferences are opt-in everywhere except unicorn and XO. VERIFIED (summary of 6.41, 6.65–6.72)

- **Citation:** the configs and versions in 6.41 and 6.65–6.72.
- **What it says:**

  | Config | `u`/`v` flag | Named groups | `no-useless-escape` | `prefer-regex-literals` | `exec`/`test` | eslint-plugin-regexp |
  | --- | --- | --- | --- | --- | --- | --- |
  | eslint-plugin-regexp `recommended` 3.3.3 | off | off | plugin's, on | on | off | itself |
  | typescript-eslint 8.73.0 | — | — | — | — | `exec` in `stylistic-type-checked` | no |
  | unicorn 80.0.0 `recommended` | — | — | — | — | both on | defers to it |
  | SonarJS 4.2.2 `recommended` | `unicode-aware-regex` off | `unused-named-groups` on (types) | — | (S6325 in SonarQube) | `exec` on (types) | no |
  | Standard 17.1.0 / neostandard 0.14.1 | off | off | on | on | — | no |
  | XO 8.0.0 | on, `v` | plugin's, on | on (core and plugin) | on | unicorn's `exec`, plugin's `test` | yes, most rules |
  | Airbnb base 15.0.0 | off | off | on | on | — | no |
  | gts 7.0.0 | — | — | — | — | — | no |
  | antfu 10.0.0 | off | off | plugin's, on | on | — | yes, `recommended` |

  (A dash means the config doesn't set the rule.)

- **Caveat:** popularity weights aren't applied (plugin downloads are in 8.7). Projects that adopted eslint-plugin-regexp on their own are in 8.9, 8.10 and 8.14–8.16.
- **For the post:** Ultracite's choice to enforce the flag and named groups puts it with XO at the strict end; the post can say so plainly (Ultracite's own settings are in 10.2).
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/configs/rules/recommended.ts`, `scratchpad/regex-lit/E/check/unicorn-80.0.0-regex-rules.txt`, `scratchpad/regex-lit/E/check/sonarjs-4.2.2-recommended-regex.txt`

### 6.75 eslint-plugin-regexp checks replacement strings without type information: `no-useless-dollar-replacements` (recommended) reports `$n` and `$<name>` that point at no group, and `prefer-named-replacement` rewrites `$n` to the group's name. VERIFIED (docs at `v3.3.3`)

- **Citation:** eslint-plugin-regexp, `docs/rules/no-useless-dollar-replacements.md` (since v0.6.0) and `docs/rules/prefer-named-replacement.md` (since v1.4.0) at `v3.3.3`, https://github.com/ota-meshi/eslint-plugin-regexp/blob/v3.3.3/docs/rules/no-useless-dollar-replacements.md
- **What it says:**
  - `no-useless-dollar-replacements`: the rule aims "to detect and disallow useless" dollar "replacements in regular expression replacements." Its bad examples include `str.replace(/(\w+)\s(\w+)/, '$3, $1 $2')` (output `"$3, John Smith"`) and a `$<middle>` with no such group. In `recommended`; no fix.
  - `prefer-named-replacement` (not in `recommended`) "reports and fixes" a numbered reference whose group has a name.
- **Caveat:** like the rest of the plugin, it relies on its own type tracker rather than TypeScript, so it can miss strings it can't identify; I didn't run it.
- **For the post:** the plugin's counterpart to SonarJS's type-aware `existing-groups` (6.59); either would catch the `$2` left behind by de-capturing a group, and naming groups removes the numbering problem altogether.
- **Text:** `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-useless-dollar-replacements.md`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/prefer-named-replacement.md`

### 6.76 Testing Library added a lint rule against `/g` in queries after its own library returned false negatives from a stateful regex; the rule is in every framework config and autofixes by dropping the flag. VERIFIED (DOM Testing Library PR #1116; eslint-plugin-testing-library #559, #560, #618 and rule docs at `v7.16.3`); ANECDOTAL (single project)

- **Citation:** Tim Deschryver, _fix: reset regexg to prevent regexg with global flags to not match every element_, testing-library/dom-testing-library PR #1116, 22–23 Mar 2022 (resolves #1115; released in `@testing-library/dom` 8.11.4), https://github.com/testing-library/dom-testing-library/pull/1116 ; Tim Deschryver, _New rule: no-global-regex-flag-to-query_, eslint-plugin-testing-library issue #559, 26 Mar 2022, and PR #560 (released in 5.2.0, 31 Mar 2022); Mario Beltrán, issue #618 (enable in all shareable configs, closed 2 Oct 2022); rule docs `docs/rules/no-global-regexp-flag-in-query.md` at `v7.16.3`
- **What it says:**
  - PR #1116: "The instance of a regex that's using the global flag hold a" `lastIndex` state; "This might give false positive results." Its example shows `g.test('foo')` alternating `true`, `false`, `true`, `false`. The fix: "Recreate a new regex instance from the original regex." (resetting `lastIndex` was the stated alternative).
  - #559: such a regex "holds the" `lastIndex` "state when it found a match," so "it could be that a new match can't be found." Mario Beltrán called it "a TIL for me".
  - Rule docs (v7.16.3): enabled in the `angular`, `dom`, `marko`, `react`, `svelte` and `vue` configs and fixable; a global regex "holds state and this might cause false-positives while querying for elements."
- **Caveat:** one library's experience; the rule only checks arguments to Testing Library queries (and, since #678, variables declared with a global regex).
- **For the post:** a real, well-known case of the bug in a library used by millions of test suites, and an example of a project answering it twice: fix the library, then lint the callers.
- **Text:** `scratchpad/regex-lit/E/src/gh/dtl-1116.json`, `scratchpad/regex-lit/E/src/gh/tl-559.json`, `scratchpad/regex-lit/E/src/gh/tl-559-comments.json`, `scratchpad/regex-lit/E/src/gh/tl-560.json`, `scratchpad/regex-lit/E/src/gh/tl-618.json`, `scratchpad/regex-lit/E/src/testing-library-v7.16.3/no-global-regexp-flag-in-query.md`

### 6.77 DeepScan's `BAD_TEST_WITH_GLOBAL_REGEXP` flags exactly the case SonarJS misses: a module-level global regex used with `test()` inside an exported function. VERIFIED (rule page); Vendor (S-Core, DeepScan)

- **Citation:** DeepScan, _The test() method of a global regular expression should be used with caution_ (`BAD_TEST_WITH_GLOBAL_REGEXP`, introduced in DeepScan 1.34.0), https://deepscan.io/docs/rules/bad-test-with-global-regexp (read 29 Nov 2026)
- **What it says:**
  - "if you call test() multiple times on the same instance," "an incorrect false value can be returned."
  - The noncompliant example is `let invalidCharRE = /[^a-zA-Z0-9_]/g;` used in `isValid(str)` with `!invalidCharRE.test(str)`, flagged "because the search may begin in the middle of 'str'."
  - The fix it recommends: "you should manually reset lastIndex to 0 before calling test()." It notes `replace()` "internally resets the 'lastIndex' property."
- **Caveat:** a commercial analyzer's documentation; I didn't run it or see how it decides. Its fix (reset `lastIndex`) keeps the shared state, which is still unsafe if the function can be re-entered, e.g. from a callback during matching (rare).
- **For the post:** shows the hoisting case is detectable by a rule that reasons about a function being called more than once, which is what `stateful-regex`'s same-file, distinct-argument heuristic can't do (6.56).
- **Text:** `scratchpad/regex-lit/E/text/deepscan-bad-test-with-global-regexp.txt`, `scratchpad/regex-lit/E/src/deepscan-bad-test-with-global-regexp.html`

### 6.78 Biome's `useTopLevelRegex`, the rule that tells you to hoist regex literals, deliberately skips regexes with `g` or `y` because hoisting them shares `lastIndex`, and react-doctor's `js-hoist-regexp` also left global regexes alone in my check. VERIFIED (rule source at `@biomejs/biome@2.6.9`, MDN `lastIndex` at `e21e38d7`); My check (Node v24.14.1; ESLint 10.15.0 with eslint-plugin-react-doctor 0.9.23)

- **Citation:** Biome, `crates/biome_js_analyze/src/lint/performance/use_top_level_regex.rs` at tag `@biomejs/biome@2.6.9` (`cfef4254`), https://github.com/biomejs/biome/blob/%40biomejs/biome%402.6.9/crates/biome_js_analyze/src/lint/performance/use_top_level_regex.rs ; MDN, `RegExp: lastIndex`, "Avoiding side effects", mdn/content `e21e38d7`
- **What it says:**
  - Docs comment: the rule exists "to avoid performance issues when using regex literals inside functions called many times"; "this rule is not recommended for all cases" because top-level regexes "can hurt startup times."
  - "this rule ignores regular expressions with the" `g` and/or `y` flags, "as they maintain internal state and can cause" side effects with `test` and `exec`; the code returns early `if flags.contains('g') || flags.contains('y')`. Meta: `recommended: false`, severity warning, since 1.8.0.
  - MDN's section it links: "The side effects caused by" `exec()` "can be confusing, especially if the input is different for each" call, and "remember to reset" `lastIndex` "after each input is completely processed."
  - My check: the rule's own doc example, `/[a-Z]*/`, isn't a valid regex: Node throws "Range out of order in character class".
  - My check (react-doctor 0.9.23, `cases/hoist/`): `js-hoist-regexp` reported `new RegExp("abc", "i")` built inside a `for…of` loop, but not `new RegExp("abc", "g")` tested in the same loop, a global regex passed to `replace` inside `map`, or patterns built from a parameter. Its minified code has internal states named `statefulReplaceAll` and `globalRegExpReplaced`, which I didn't trace further.
- **Caveat:** Biome's rule only looks at literals, not `new RegExp`. When and why the exemption was added (May 2024, six days after the rule), and Angular's compiler doing the same, are in 7.27. Oxlint core has no hoisting rule (10.2).
- **For the post:** the cleanest statement from a linter that hoisting a regex and sharing a global regex are in tension, and of the obvious safe policy: hoist only stateless regexes.
- **Text:** `scratchpad/regex-lit/E/src/biome-2.6.9/use_top_level_regex.rs`, `scratchpad/regex-lit/E/src/mdn-e21e38d7e664b58b5ff6f050dc4f43e247d98d11/reference_global_objects_regexp_lastindex_index.md`, `scratchpad/regex-lit/E/check/node-a-Z-range.txt`, `scratchpad/regex-lit/E/check/react-doctor-hoist.txt`, `scratchpad/regex-lit/E/check/react-doctor-hoist2.txt`, `scratchpad/regex-lit/E/cases/hoist/loops2.js`

---

## 7. Bugs and costs

7.1–7.4 are prefer-test fixes and `lastIndex`. 7.5–7.8 are typescript-eslint's `prefer-regexp-exec` and `g`. 7.9–7.13 are escape and spaces fixes. 7.14–7.16 are unicorn's `better-regex`. 7.17–7.19 are Biome. 7.20–7.29 are stateful `g` regexes in real code, 7.30–7.31 de-captured groups, 7.32–7.37 regexes built from strings, and 7.38–7.39 `RegExp.escape`.

Sources for this part were read on 29 Nov 2026 with read-only `gh api` (issues, PRs, comments, commits, the GitHub advisory database) and unauthenticated `curl` for raw files at pinned commits and for the npm downloads API. Pinned: tc39/proposal-regex-escaping `f578e937` (and README copies at `f0d717bb`, `9f9769aa`, `b2d67df8`), tc39/notes `749ff741`, tc39/proposals `c688b97e`, sindresorhus/escape-string-regexp `a7f7daba`, lodash `4.17.21`, shadcn-ui/ui `0e5b2e62` and `bf5a79c4`, withastro/astro `d5af08b8` and tag `astro@4.0.0`, desktop/desktop `365d0895`, angular/angular `0dafb368`, Biome `@biomejs/biome@2.6.9` (`cfef4254`), storybookjs/storybook `v6.5.12`, `v7.0.0` and `next` at `dedd569d`. Local runs used Node v24.14.1, ESLint 10.15.0 with eslint-plugin-sonarjs 4.2.2, and Oxlint 1.95.0 with oxlint-plugin-react-doctor 0.9.23, all already installed in the worktree. The Wayback Machine was offline. GitHub's search API rate limit was hit once and waited out. Testing Library's global-flag fix and its lint rule are in 6.76 and are not repeated here.

A pattern worth knowing before reading the entries: most of the stateful-regex reports below were filed in 2026, and several were triaged, fixed or written by bots (Astro's `astro-factory[bot]`, Mastra's `mastra-platform[bot]`, MapLibre's PR written with Claude). That says more people and tools are now looking for this bug class; it is not evidence that the bug got more common.

### 7.1 2021: unicorn's `prefer-regexp-test` fix ignored the `g` flag, and `test()` on a stored global regex returned `false` the second time. ANECDOTAL (unicorn #1114, PR #1173)

- **Citation:** nikonthethird, "[prefer-regexp-test] should not apply when the regex has the global modifier (g)", sindresorhus/eslint-plugin-unicorn #1114, 18 Feb 2021, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/1114 ; fisker, PR #1173 "`prefer-regexp-test`: Do not fix if regexp has `g` flag", merged 8 Apr 2021, released v30.0.0.
- **What it says:**
  - "This is only correct when the regex in question" "does not have the global modifier (g)."
  - The report's example: `testString.match(regex)` gives true twice; `regex.test(testString)` gives true, then "Second test execution: false".
- **Caveat:** #1173 covered regex literals; stored regexes needed #1954 (7.2).
- **For the post:** the bug was reported within six weeks of the rule's release.
- **Text:** `scratchpad/regex-lit/D/src/gh/unicorn-issue-1114.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-1173.json`

### 7.2 2022: the same fix still applied to `let re = new RegExp('foo', 'g')`, and the second `if` stopped running; unicorn moved such cases to suggestions. ANECDOTAL (unicorn #1939, PR #1954)

- **Citation:** broofa, "auto-fixing `unicorn/prefer-regexp-test` breaks regex logic in some cases", #1939, 25 Oct 2022, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/1939 ; fisker, PR #1954 "`prefer-regexp-test`: Use suggestions if not sure regexp without `g` flag", merged 8 Nov 2022, released v45.0.0.
- **What it says:**
  - "this can cause code to break" "if the regex in question is used multiple times" because `test()` "carries state from one invocation to the next in the form of" `lastIndex`.
  - After `eslint --fix` the program printed only "Hello": "NOTE: No 'World' output!"
  - The reporter noticed that with `const` the code was not fixed and with `let` it was.
- **Caveat:** single report.
- **For the post:** the exact shape Oxlint autofixes today (7.4).
- **Text:** `scratchpad/regex-lit/D/src/gh/unicorn-issue-1939.json`, `scratchpad/regex-lit/D/src/gh/unicorn-pr-1954.json`

### 7.3 Nov 2026: Oxlint's port swapped `.match()` arguments that weren't regexes and the fixed code threw; the fix restricted swaps to recognised regexes, but not by flags. ANECDOTAL (Oxc #28963, PR #29045); Vendor (VoidZero/Oxc)

- **Citation:** YevheniiKotyrlo, "linter: `unicorn/prefer-regexp-test` fix swaps a `.match()` argument that is not a RegExp", oxc-project/oxc #28963, 7 Nov 2026, https://github.com/oxc-project/oxc/issues/28963 ; camc314, PR #29045 "restrict automatic argument swaps", merged 7 Nov 2026 (oxlint 1.93.0), https://github.com/oxc-project/oxc/pull/29045
- **What it says:**
  - Oxlint 1.92.0 turned `title.match(query)` into `query.test(title)`, and Node threw "query.test is not a function". The report asked that "the fix applies only when the argument is a RegExp,".
  - PR #29045: "Preserve autofixes for regex literals, global `RegExp` constructors, and unmutated lexical bindings" "initialized from them." and "Treat `var` bindings conservatively because their initializers may not have run."
  - The PR says nothing about `g`, `y` or `lastIndex`.
- **Caveat:** the PR branch is named `codex/fix-28963-independent`, which suggests an agent wrote it; data only.
- **For the post:** a fix to one unsafe case widened the safe-fix set to include another unsafe case (7.4).
- **Text:** `scratchpad/regex-lit/D/src/gh/oxc-issue-28963.json`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29045.json`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29045-comments.json`

### 7.4 Oxlint 1.95.0's `unicorn/prefer-regexp-test` safe fix ignores the `g` flag of a stored regex and changes results with plain `--fix`; unicorn 80 only suggests the same edit. VERIFIED (Oxc source at `oxlint_v1.95.0`, unicorn source at `v80.0.0`); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** `crates/oxc_linter/src/rules/unicorn/prefer_regexp_test.rs` at `oxlint_v1.95.0`; `rules/prefer-regexp-test.js` at unicorn `v80.0.0`; Oxlint 1.95.0 and ESLint 10.15.0 with unicorn 80.0.0, cases `c12` to `c16`, outputs `check/oxlint/unicorn_prefer-regexp-test/` and `check/eslint/unicorn_prefer-regexp-test-src/`. Searched oxc-project/oxc (read-only) for `prefer-regexp-test`, `prefer_regexp_test`, `lastIndex` and `"prefer-regexp-test" global`.
- **What it says:**
  - Oxc picks the fix kind with `if !is_match || is_known_regexp(&call_expr.arguments[0], ctx)`: `FixKind::Fix`, else `FixKind::Suggestion`. Every `exec` call gets the fix.
  - `is_known_regexp` accepts a regex literal, `new RegExp(...)`, `RegExp(...)`, or an identifier bound once with `const` or `let` (not `var`), never reassigned, to one of those. It never reads the flags, of a literal or of a binding.
  - The test file lists `const regex = /weird/g; if (foo.match(regex))` and `let re = new RegExp('foo', 'g'); if(str.match(re));` as reports, with no expected fix output for them.
  - unicorn 80 autofixes only a literal without `g` or `y`, or a static regex known non-global (and non-sticky for `search`); otherwise it suggests (6.16).
  - My run: `--fix` turned `s.match(WORD)` (module-scope `/x/g`) into `WORD.test(s)`: four calls gave true, false, true, false instead of four trues. unicorn #1939's program printed `["Hello"]` instead of `["Hello","World"]`. Inline `str.match(/x/g)` and `RE.exec(s)` were also rewritten, with no result change.
  - ESLint gave the same four edits as suggestions only.
  - No Oxc issue or PR on this was found.
- **Caveat:** small files. `exec` to `test` is harmless because both advance `lastIndex` the same way. `match` on a fresh literal is harmless because the literal starts at 0.
- **For the post:** the strongest finding: Oxlint's default `--fix` reintroduces a unicorn bug fixed in 2022, the same pattern Ultracite's core preset enables.
- **Text:** `scratchpad/regex-lit/D/src/oxc/prefer_regexp_test.rs`, `scratchpad/regex-lit/D/src/unicorn/rules_prefer-regexp-test.js`, `scratchpad/regex-lit/D/check/oxlint/unicorn_prefer-regexp-test/fix/diff.txt`, `scratchpad/regex-lit/D/check/oxlint/unicorn_prefer-regexp-test/fix/behave.txt`, `scratchpad/regex-lit/D/check/eslint/unicorn_prefer-regexp-test-src/summary.txt`, `scratchpad/regex-lit/D/check/behaviour-changes.txt`

### 7.5 2021: typescript-eslint's autofix rewrote `match(new RegExp(pattern, "gi"))` to `exec`, losing the other matches. ANECDOTAL (typescript-eslint #3477, PR #3855)

- **Citation:** gabrielecirulli, "`@typescript-eslint/prefer-regexp-exec` does not respect flags", typescript-eslint #3477, 2 Jun 2021, https://github.com/typescript-eslint/typescript-eslint/issues/3477 ; PR #3855 "respect flags when using `RegExp`", released 4.32.0 (2021-09-27).
- **What it says:**
  - `"hello hello".match(new RegExp(pattern, "gi"))?.reduce(...)` became `new RegExp(pattern, "gi").exec("hello hello")`.
  - "This is an incorrect replacement because they are not equivalent" "due to the presence of the 'g' flag."
  - An earlier report, #2873 (Dec 2020), had the same theme and was closed as not reproducible.
- **Caveat:** single report; the autofix had been added two months earlier (4.22.0).
- **For the post:** the `g` question came up as soon as the rule gained an autofix.
- **Text:** `scratchpad/regex-lit/D/src/gh/tseslint-issue-3477.json`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-2873-comments.json`, `scratchpad/regex-lit/D/src/tseslint/eslint-plugin-CHANGELOG-v8.73.0.md`

### 7.6 2024: a regex held in an object property was treated as non-global and reported; the maintainers moved to treating unknown regexes as maybe global. ANECDOTAL (typescript-eslint #8614, PR #8764)

- **Citation:** cobaltt7, "Bug: [prefer-regexp-exec] False positive when regex is an object property", #8614, 7 Mar 2024; kirkwaiblinger, PR #8764, merged 16 May 2024 (7.10.0).
- **What it says:**
  - `text.match(obj.search)` with `obj: { search: RegExp }` was reported; the reporter expected no error since "the regular expression's flags are unknown".
  - Josh-Cena: "We should treat any non-analyzable expression" "as potentially global."
- **Caveat:** single report.
- **For the post:** the rule's safety now rests on proving absence of `g`, the stance unicorn also took (6.16).
- **Text:** `scratchpad/regex-lit/D/src/gh/tseslint-issue-8614.json`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-8614-comments.json`

### 7.7 2026: in a real codebase, the autofix on a `new RegExp(pattern, flags)` wrapper made a stack-trace match return one line instead of all. ANECDOTAL (typescript-eslint #12085, PR #12161)

- **Citation:** doberkofler, "Bug: [prefer-regexp-exec] Auto-fix breaks runtime behavior for dynamic RegExp with global ('g') flag", #12085, 25 Feb 2026, https://github.com/typescript-eslint/typescript-eslint/issues/12085 ; teee32, PR #12161, merged 30 Mar 2026 (8.58.0), https://github.com/typescript-eslint/typescript-eslint/pull/12161
- **What it says:**
  - "This regression was caught in our codebase where a utility function wrapped" `new RegExp(pattern, flags)`. "The auto-fix changed the function to use .exec()," "causing it to return only the first line of a multi-line stack trace match".
  - PR #12161: the heuristic "treated any non-literal second argument to `RegExp()`" "as proof that the global flag was absent."
- **Caveat:** one codebase.
- **For the post:** the one report here of a production regression from a regex autofix, five years after the first `g` report.
- **Text:** `scratchpad/regex-lit/D/src/gh/tseslint-issue-12085.json`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-12161.json`

### 7.8 2026: `match(new RegExp(pattern))` copies `pattern`'s `g`, and the fix still applies; typescript-eslint closed it for want of a real example, and both it and Oxlint fix it today. ANECDOTAL (typescript-eslint #12827); My check (local run)

- **Citation:** zaewc, "Bug: [prefer-regexp-exec] autofix ignores global flag inherited by new RegExp", #12827, 5 Sep 2026, closed not planned 16 Sep 2026, https://github.com/typescript-eslint/typescript-eslint/issues/12827 ; my run, `cases/ts/t01-exec.ts`, `check/eslint/typescript-eslint_prefer-regexp-exec-ts/`, `check/oxlint/typescript_prefer-regexp-exec/`.
- **What it says:**
  - zaewc: `'cat cat'.match(new RegExp(pattern))` gives both matches; the fixed `exec` gives one.
  - bradzacher asked whether it was real code. zaewc: "It is hypothetical code". bradzacher: "without a motivating, real-world example" "I'm going to close this out as a `wontfix`."
  - At 8.73.0, `definitelyDoesNotContainGlobalFlag` still returns true for a constructor with no flags (6.15).
  - My run: ESLint `--fix` and Oxlint `--type-aware --fix` both rewrote `s.match(new RegExp(p))`; with `p = /x/g` the result went from `["x","x"]` to `["x"]`.
- **Caveat:** hypothetical per the reporter.
- **For the post:** a maintainer's real-world bar for a fix that is known to be unsafe; worth quoting in a section on how rule authors weigh rare breakages.
- **Text:** `scratchpad/regex-lit/D/src/gh/tseslint-issue-12827.json`, `scratchpad/regex-lit/D/src/gh/tseslint-issue-12827-comments.json`, `scratchpad/regex-lit/D/check/eslint/typescript-eslint_prefer-regexp-exec-ts/fix-copy/behave.txt`, `scratchpad/regex-lit/D/check/oxlint/typescript_prefer-regexp-exec/fix/behave.txt`

### 7.9 2019: ESLint's `no-regex-spaces` autofix turned `[  ]` into `[ {2}]`, so the class also matched `2`, `{` and `}`. ANECDOTAL (ESLint #12226, PR #12231)

- **Citation:** mdjermanovic, "no-regex-spaces false positive in character class", eslint/eslint #12226, 5 Sep 2019, https://github.com/eslint/eslint/issues/12226 ; PR #12231, merged 29 Sep 2019 (v6.5.0).
- **What it says:**
  - `/[  ]/.test("2"); // false`; after the "Error and invalid auto-fix to:" `/[ {2}]/.test("2"); // true`.
  - The fix made the rule skip spaces inside character classes.
- **Caveat:** reported by a maintainer.
- **For the post:** a quantifier means nothing inside a class, and both ESLint and Biome shipped that mistake (7.10).
- **Text:** `scratchpad/regex-lit/D/src/gh/eslint-issue-12226.json`, `scratchpad/regex-lit/D/src/gh/eslint-pr-12231.json`

### 7.10 2026: Biome's `noAdjacentSpacesInRegex` safe fix made the same class mistake, seven years later. ANECDOTAL (Biome #11419, PR #11563)

- **Citation:** peets, "`noAdjacentSpacesInRegex` safe fix corrupts character classes: `[\s   ]` → `[\s {3}]`", biomejs/biome #11419, 19 Aug 2026, https://github.com/biomejs/biome/issues/11419 ; santichausis, PR #11563 (2.6.2).
- **What it says:**
  - The report: inside a class "where `{3}` is not a quantifier" "it is three more literal members of the set." "The rewritten class matches three characters the original did not:".
  - It reproduced in 2.5.9 and 2.3.15.
  - Changelog 2.6.2: the rule "no longer applies its fix inside a regex character class".
- **Caveat:** single report.
- **For the post:** ports re-learn upstream's bugs.
- **Text:** `scratchpad/regex-lit/D/src/gh/biome-issue-11419.json`, `scratchpad/regex-lit/D/src/biome/CHANGELOG-2.6.9.md`

### 7.11 2022: applying ESLint's add-a-backslash suggestion changed a regex, and the maintainers said suggestions may do that. ANECDOTAL (ESLint #16276)

- **Citation:** YeeJone, "Bug: [no-useless-escape] fixer changes the original meaning of the code", #16276, 4 Sep 2022, https://github.com/eslint/eslint/issues/16276
- **What it says:**
  - The reporter applied a suggestion in VS Code and "the regex in the code didn't mean the same as before", ending with `/^[-+]?[\d\\.]+$/`.
  - mdjermanovic: "Suggestions always require user interaction and are therefore generally allowed to change the functionality". In ESLint "autofixes should never change the functionality."
  - A third commenter then misread `[\.]` as needed for a literal dot; another pointed out that "the dot loses its special meaning" inside a class (quoting MDN).
- **Caveat:** single report.
- **For the post:** even maintainers' readers confuse what an escape does inside a class; an agent picking the second suggestion would get it wrong the same way.
- **Text:** `scratchpad/regex-lit/D/src/gh/eslint-issue-16276.json`, `scratchpad/regex-lit/D/src/gh/eslint-issue-16276-comments.json`

### 7.12 2024: Oxlint's `no-useless-escape` fix turned `[\s\:\;\-\(\=]` into an out-of-order range, an invalid regex found in VS Code's tests. ANECDOTAL (Oxc #5227); Vendor (VoidZero/Oxc)

- **Citation:** camc314, "bug(linter) incorrect fixer for `no-useless-escape`", oxc-project/oxc #5227, 26 Aug 2024, https://github.com/oxc-project/oxc/issues/5227
- **What it says:**
  - The GitHub-reference regex in `extHostDocumentData.test.ts` became `...($|[\s:;-(=])/`, "which is an invalid regex": "Character class range out of order".
  - camc314: ESLint didn't report `\-` there, so: "gonna leave the fixer alone and fix this false positive". camchenry closed it on 23 Sep 2024: "This should be fixed now with" PR #5974, with a regression test in #5975.
- **Caveat:** found while linting VS Code, per the file path in the report.
- **For the post:** removing an escape can create a range; a fix has to know where `-` is.
- **Text:** `scratchpad/regex-lit/D/src/gh/oxc-issue-5227.json`, `scratchpad/regex-lit/D/src/gh/oxc-issue-5227-comments.json`

### 7.13 Nov 2026: agent-written reports showed Oxlint's escape and spaces safe fixes changed `.source` (and could create a `"use strict"`); both became suggestions in 1.94.0. ANECDOTAL (Oxc #29467, #29463, PRs #29508, #29499); Vendor (VoidZero/Oxc)

- **Citation:** jasonkuhrt, #29467 and #29463, 13 Nov 2026, https://github.com/oxc-project/oxc/issues/29467 , https://github.com/oxc-project/oxc/issues/29463 ; oxc-captain[bot], PRs #29508 and #29499, merged 15 Nov 2026 (oxlint 1.94.0).
- **What it says:**
  - Both issues say they were "Written by an AI agent (Claude) on behalf of" the reporter.
  - #29467 on Oxlint 1.93.0: `--fix` made `"use\ strict"` a real directive, and `/\!/` printed `!` as its `source` instead of `\!`. "Please make `eslint/no-useless-escape`'s fix a suggestion, as ESLint does:".
  - #29463: the spaces rewrite "keeps what the regex matches, but changes its `source` and `toString()`,".
  - PR #29508: "ESLint exposes these rewrites only as suggestions." It ends: "Automated triagebot fix and follow-up review fixes (AI-assisted)."
- **Caveat:** the `.source` change rarely matters; the directive case is a real behaviour change in strings, not regexes.
- **For the post:** agents now file and fix linter bugs on both sides; the outcome matched ESLint's long-standing rule.
- **Text:** `scratchpad/regex-lit/D/src/gh/oxc-issue-29467.json`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29463.json`, `scratchpad/regex-lit/D/src/gh/oxc-issue-29508.json`

### 7.14 2020: unicorn's `better-regex` rewrote `(?:.|\n)` to `[.\n]`, turning any character into a period or a newline. ANECDOTAL (unicorn #895, regexp-tree #217)

- **Citation:** FloEdelmann, "`unicorn/better-regex` autofix breaks 'match all' in multiline regexps", #895, 29 Oct 2020, closed not planned 5 Jun 2026, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/895
- **What it says:**
  - `/lorem(?:.|\n)*?ipsum/m` became `/lorem[.\n]*?ipsum/m`. The original means "any character, including a newline character"; the rewrite means "a period character or a newline character".
  - RunDevelopment corrected the reporter's proposed replacement: the dot excludes `\r`, U+2028 and U+2029 too.
  - sindresorhus: report it to regexp-tree, "which is what does the regex transformations." Upstream issue regexp-tree #217 was opened. Closed when the rule was removed.
- **Caveat:** single report; the bug was in the library, which the rule's removal answers.
- **For the post:** a "shorter, consistent, and safer" rewrite that changed meaning in the most common multiline idiom.
- **Text:** `scratchpad/regex-lit/D/src/gh/unicorn-issue-895.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-895-comments.json`, `scratchpad/regex-lit/D/src/unicorn/better-regex-v64.0.0.md`

### 7.15 2021: `better-regex` sorted `[~^]` into `[^~]`, a negated class. ANECDOTAL (unicorn #1626, regexp-tree #237)

- **Citation:** runspired, "better-regex proposes to replace [~^] with [^~]", #1626, 1 Dec 2021, closed not planned 5 Jun 2026, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/1626
- **What it says:**
  - "These are not equivalent expressions." sindresorhus first replied "They are equivalent." then called it "a bug in the package we use to simplify/normalize regexes".
  - dimaMachina: "Yeah autofix should add backslash before `^`". fisker filed regexp-tree #237.
  - fregante (2024): "The rule has been removed from the recommended config".
- **Caveat:** single report; the first maintainer reply was wrong, then corrected.
- **For the post:** class sorting, a cosmetic option (`sortCharacterClasses`), produced a negation.
- **Text:** `scratchpad/regex-lit/D/src/gh/unicorn-issue-1626.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-1626-comments.json`

### 7.16 2022–2024: three more `better-regex` reports: `\p{L}` to `p{L}`, `/|/` to `//` (a comment), and fixes that changed `.toString()`. ANECDOTAL (unicorn #1754, #2314, #1878)

- **Citation:** SimonSiefke, "better-regex rule breaks regex", #1754, 23 Mar 2022; haykam821, "`better-regex` autofix breaks regular expression syntax: `/|/g` -> `//g`", #2314, 7 Apr 2024 (fixed v64.0.0, PR #2881); JounQin, #1878, 19 Aug 2022 (fixed v44.0.0, PR #1903).
- **What it says:**
  - #1754: `/\p{L}/u.test('Θ') // true` became `/p{L}/u`, false, "which produces wrong output." fisker pointed to safe-regex rather than regexp-tree.
  - #2314: "An empty regular expression such as `//` is invalid" and parses as a line comment.
  - #1878: comparing `.toString()` of a literal; fisker: "I still think we should report that," then removed the auto-fix for that case.
- **Caveat:** at the time of #1754 the rule already skipped `u` literals (6.18), so the exact input that produced it isn't clear from the report.
- **For the post:** together with 7.14–7.15, the bug list the maintainers gave as the reason for removal.
- **Text:** `scratchpad/regex-lit/D/src/gh/unicorn-issue-1754.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-1754-comments.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-2314.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-1878.json`, `scratchpad/regex-lit/D/src/gh/unicorn-issue-1878-comments.json`

### 7.17 Sep 2026: Biome's `useUnicodeRegex` safe fix appended `u` to every literal, so files with `/{/` or `/\-/` stopped loading; 2.6.7 added the validity scan. ANECDOTAL (Biome #11933, PR #12050)

- **Citation:** AlbinoGeek, "`useUnicodeRegex` safe fix adds `u` to patterns that are invalid in unicode mode", biomejs/biome #11933, 24 Sep 2026, https://github.com/biomejs/biome/issues/11933 ; dor-sr, PR #12050, merged 6 Nov 2026 (2.6.7).
- **What it says:**
  - "The safe fix appends `u` to every literal." "so after `biome lint --write` the file no longer loads:".
  - Seven failing examples: `/{/`, `/]/`, `/a{/`, `/\a/`, `/\-/`, `/\k/`, `/[\d-z]/`. Reproduced on 2.5.14.
  - PR #12050: it now "skips the fix when adding `u` would break the pattern" "or change what it matches" (giving `\p{L}` and `\u{41}` as examples). A competing PR, #11979, was closed.
  - The issue ends: "Claude Code using Anthropic Opus 5.5 helped build the reproduction."
- **Caveat:** the rule was in the nursery then. "change what it matches" covers `\p`/`\u{}` but not case folding (6.29).
- **For the post:** a safe-labelled `u` fix shipped without a validity check, like `noMisleadingCharacterClass` still is (6.34).
- **Text:** `scratchpad/regex-lit/D/src/gh/biome-issue-11933.json`, `scratchpad/regex-lit/D/src/gh/biome-issue-12050.json`, `scratchpad/regex-lit/D/src/biome/CHANGELOG-2.6.9.md`

### 7.18 2025 and 2026: Biome's `useRegexLiterals` safe fix twice produced a different or invalid regex from a string pattern. ANECDOTAL (Biome #5693, #11939)

- **Citation:** testerez, "useRegexLiterals incorrect autofix", #5693, 17 Apr 2025 (fixed 2.0.0, PR #5716); AlbinoGeek, "`useRegexLiterals` safe fix double-escapes `\/`, producing an invalid regex literal", #11939, 24 Sep 2026 (fixed 2.5.15, PR #11983).
- **What it says:**
  - #5693: ``new RegExp(`a\*b`)`` became `/a\*b/`, though in a template the backslash is an escape, "so it's not part of the actual regexp."
  - #11939: `new RegExp("\\/")` became `/\\//`, and the trailing `/.test(...)` no longer parsed: "SyntaxError: Unexpected token '.'".
  - My run with 2.6.9: `new RegExp("\\/")` became `/\//`, correct (6.32).
- **Caveat:** two reports, both fixed.
- **For the post:** converting a string to a literal means undoing one layer of escaping exactly, which is the bug the rule exists to catch in people.
- **Text:** `scratchpad/regex-lit/D/src/gh/biome-issue-5693.json`, `scratchpad/regex-lit/D/src/gh/biome-issue-11939.json`, `scratchpad/regex-lit/D/check/biome/useRegexLiterals/write/diff.txt`

### 7.19 2026: Biome's `noUselessEscapeInRegex` removed escapes the `v` flag requires, producing an invalid regex. ANECDOTAL (Biome #10034, PR #10084)

- **Citation:** vbudovski, "noUselessEscapeInRegex incorrectly removes required escapes in v-flag regex character classes", #10034, 18 Apr 2026, https://github.com/biomejs/biome/issues/10034 ; jiwon79, PR #10084 (2.4.13).
- **What it says:**
  - `/[a-z\&]/v`: "The `\` before the `&` must not be stripped," "as that results in an invalid regex."
  - The fix added the `ClassSetReservedPunctuator` list (`&`, `!`, `#`, `%`, and others) to the rule; the 2.6.9 source carries it.
  - ESLint handled `v` from 8.46.0 (6.8).
- **Caveat:** single report, fixed.
- **For the post:** each new regex flag changes which escapes are useless; a fix written for `u` breaks under `v`.
- **Text:** `scratchpad/regex-lit/D/src/gh/biome-issue-10034.json`, `scratchpad/regex-lit/D/src/biome/no_useless_escape_in_regex.rs`

### 7.20 ESLint was asked in 2017 to flag module-level `g` regexes, and declined: the proposer had been bitten, the maintainer thought intentional mutable regexes too common. ANECDOTAL (issue and comments)

- **Citation:** Joe Lencioni (lencioni), _Proposal: disallow regular expressions with the global match flag `g` at the module level_, eslint/eslint #8088, opened 16 Feb 2017, closed 22 Apr 2017. https://github.com/eslint/eslint/issues/8088
- **What it says:**
  - The proposal: `g` regexes "can cause confusion and subtle bugs" "if the regex is defined at the module level."
  - Jordan Harband (ljharb): "This bit me specifically because I thought about `lastIndex`," and the `g` flag was chosen to protect against mutation, but "it was the reverse." They asked for the rule to cover the sticky flag too.
  - Teddy Katz (not-an-aardvark) for the team: "this rule is too broad to be a good fit for core." "A given regex could be intentionally mutable", as in a `while (regex.exec())` loop, or never observably mutated, as when only passed to `replace`.
  - Closed because "it looks like this issue didn't get enough support from the team".
- **Caveat:** a feature request, not a bug report; no code or incident is linked. The proposed rule keyed on scope (module level), not on how the regex is used, which is why the maintainer expected false positives.
- **For the post:** the design question in one thread: the hazard is real and hits people who know about `lastIndex`, but keying on module scope plus `g` over-reports, because `replace`, `match` and `matchAll` don't depend on `lastIndex`. Every later rule (SonarJS's `stateful-regex` in section 6, Biome's and react-doctor's hoisting exemptions in 7.27) is an attempt to draw that line more precisely.
- **Text:** `scratchpad/regex-lit/E/src/s7/eslint_eslint-8088.json`, `scratchpad/regex-lit/E/src/s7/eslint_eslint-8088-comments.json`

### 7.21 Node.js's REPL looped forever on `.load` because a module-scope `g` regex was reused by a reentrant call; the fix kept the shared regex for speed and saved and restored `lastIndex`. ANECDOTAL (issue, PR, comments, landed commit)

- **Citation:** harrisi, _`.load` infinite loop in REPL_, nodejs/node #46731, 19 Feb 2023; Theo-Steiner, _repl: fix .load infinite loop caused by shared use of lineEnding RegExp_, nodejs/node #46742, merged 1 Mar 2023 as `333aff0d`; the regression came from #45614, _readline: improve robustness against prototype mutation_, merged 10 Dec 2022. https://github.com/nodejs/node/issues/46731 , https://github.com/nodejs/node/pull/46742
- **What it says:**
  - Reported on v19.6.0 and v18.14.1; the reporter found v18.12.1 fine. Bisected by targos: "Bisected to https://github.com/nodejs/node/pull/45614".
  - Root cause (Theo-Steiner): "The `lineEnding` RegEx is declared on the module scope of `lib/internal/readline/interface.js`." The REPL's editor mode called the same `write` path recursively, so the two calls overwrote each other's `lastIndex`.
  - The refactor that caused it was a robustness change: "avoiding using methods that depend on the RegExp prototype" "was what introduced this bug in the first place."
  - A per-call regex was tried first. aduh95: "I have a hunch that your version may have worse performance" "(because creating the regex is not cheap)." The local benchmark of the function-scoped version "indeed performs statistically significantly worse than main".
  - The landed fix keeps the module-level regex and manages its state: "Erase state of previous searches." before the loop, then "Restore lastIndex as the call to kLine could have mutated it."
  - The author's lesson: "The side effects of `RegExpPrototypeExec` are very counterintuitive to me,".
- **Caveat:** one subsystem; the performance claim is the PR's own local benchmark of readline, not a general measurement (regex construction cost is section B's topic). The bug needed reentrancy, which a single-call test didn't reproduce at first.
- **For the post:** the clearest case that hoisting a `g` regex is sometimes the right call and then needs explicit `lastIndex` discipline; also a regression introduced by a refactor that had nothing to do with regexes.
- **Text:** `scratchpad/regex-lit/E/src/s7/nodejs_node-46731.json`, `scratchpad/regex-lit/E/src/s7/nodejs_node-46731-comments.json`, `scratchpad/regex-lit/E/src/s7/nodejs_node-46742.json`, `scratchpad/regex-lit/E/src/s7/nodejs_node-46742-comments.json`, `scratchpad/regex-lit/E/src/s7/nodejs_node-pull-46742.json`, `scratchpad/regex-lit/E/src/s7/nodejs_node-pull-45614.json`, `scratchpad/regex-lit/E/src/s7/nodejs-commit-333aff0d.json`

### 7.22 Vite fixed the same shared-`g`-regex bug three times in five years, in three different plugins. ANECDOTAL (three merged PRs)

- **Citation:** vitejs/vite #4482, _fix(assetImportMetaUrl): prevent mixed match result_ (dejour, merged 3 Aug 2021, fixes #4416); #11132, _fix: reset global regex before match_ (bluwy, merged 30 Nov 2022); #21780, _fix(wasm): reset assetUrlRE.lastIndex before .test() in SSR builds_ (Menci, merged 9 Mar 2026). https://github.com/vitejs/vite/pull/4482 , https://github.com/vitejs/vite/pull/11132 , https://github.com/vitejs/vite/pull/21780
- **What it says:**
  - 2021: "the cause of issue is importMetaUrlRE is shared by multiple transform phase." The user-visible symptom (#4416) was `new URL("/src/...", import.meta.url)` left untransformed in production builds; the fix gave each phase its own regex.
  - 2022, found by reading code: global regexes in while-loops weren't reset, so Vite "could be missing regex captures every other run." The author: "I'm not sure how we haven't got a bug report for this before".
  - 2026: "Consecutive calls without resetting `lastIndex` cause alternating success/failure," so "~half of non-inlined wasm files" missed a rewrite and failed with ENOENT in Node SSR.
- **Caveat:** three PR descriptions, not a code audit; I didn't check whether other module-level `g` regexes remain in Vite.
- **For the post:** the claim that this happens to experienced teams, repeatedly, in the same codebase is supportable with one project. Each symptom looked unrelated to regexes (a missing transform, a missing capture, a missing file).
- **Text:** `scratchpad/regex-lit/E/src/s7/vitejs_vite-4482.json`, `scratchpad/regex-lit/E/src/s7/vitejs_vite-4416.json`, `scratchpad/regex-lit/E/src/s7/vitejs_vite-11132.json`, `scratchpad/regex-lit/E/src/s7/vitejs_vite-21780.json`, `scratchpad/regex-lit/E/src/s7/vitejs_vite-pull-21780.json`

### 7.23 GitHub Desktop's branch-name validator accepted an invalid name every other call, because one `g` regex served both `replace()` and `test()`; the fix derives a non-global copy. ANECDOTAL (issue, merged PR, source); Vendor (Microsoft/GitHub)

- **Citation:** sylvesterkaczmarek, _Branch-name validation inconsistently accepts invalid names on repeated calls_, desktop/desktop #23094, 29 Oct 2026; fix PR #23095, merged 2 Nov 2026 (`6573d756`). Source before the fix: `app/src/lib/sanitize-ref-name.ts` at `365d0895` (unchanged since March 2022; the file was renamed into place in April 2020). https://github.com/desktop/desktop/issues/23094
- **What it says:**
  - `invalidCharacterRegex` is module-level with `/g`; `sanitizedRefName()` uses it with `replace`, `testForInvalidChars()` with `test`. "A repeated invalid branch name can therefore alternate between rejection and acceptance."
  - The reproduction: `testForInvalidChars('bad branch')` four times gives `[true, false, true, false]`; the same flips the `openRepo` deep-link handler between rejecting and accepting a URL.
  - The fix keeps the `g` regex for replacing and adds `new RegExp(invalidCharacterRegex.source)` for testing, with the comment "Validation must not retain lastIndex between calls."
- **Caveat:** the PR says no security impact is asserted. The age of the bug is inferred from the file history (the regex and both functions are present at `365d0895`), not from a report.
- **For the post:** the most common real shape of the bug: one regex, two jobs. `replace` needs `g` and ignores `lastIndex`; `test` with the same object is stateful. lodash's `escapeRegExp` has guarded against exactly this since v4 by keeping a non-global twin (`reHasRegExpChar = RegExp(reRegExpChar.source)`, 7.39).
- **Text:** `scratchpad/regex-lit/E/src/s7/desktop_desktop-23094.json`, `scratchpad/regex-lit/E/src/s7/desktop_desktop-23094-comments.json`, `scratchpad/regex-lit/E/src/s7/desktop_desktop-23095.json`, `scratchpad/regex-lit/E/src/s7/desktop_desktop-pull-23095-files.json`, `scratchpad/regex-lit/E/src/s7/desktop-sanitize-ref-name-365d0895.ts`

### 7.24 shadcn's CLI has stripped `"use client"` from only every other file since a 2024 fix swapped a string comparison for a module-level `/g` regex; the repo now documents the bug in a comment and tests instead of fixing it. ANECDOTAL (source at three commits, issues, open PRs)

- **Citation:** shadcn-ui/ui: original string check at `eeb17545` (June 2023); bcorbold, _fix(shadcn): fix transformRsc to account for '_, PR #5518, merged 23 Oct 2024 (`bf5a79c4`); MRCORD, _[bug]: rsc: false removes 'use client' from only every other file_, #12381, 19 Oct 2026, open; fix PRs #11918 (16 Sep 2026) and #12383 (20 Oct 2026), both open; `packages/registry/src/transformers/transform-rsc.ts` and its test at `0e5b2e62` (main, 29 Nov 2026). https://github.com/shadcn-ui/ui/issues/12381
- **What it says:**
  - June 2023: `first?.getText() === `"use client"``. October 2024, to also accept single quotes: `const directiveRegex = /^["']use client["']$/g`, tested once per file. The pattern is anchored, so `g` does nothing useful.
  - #12381: "In a real install of 56 'use client' files" "28 kept the directive." The reporter notes the source and tests "already describe this".
  - Main today keeps it deliberately: the source comment says the `/g` behaviour is "Kept on purpose" "until that is fixed (see transform-rsc.test.ts)." The test says "Current behavior: every other 'use client' file keeps the directive." and resets the regex between tests.
- **Caveat:** the comment reads as a refactor that preserved behaviour while the fix waits, not as a decision that the behaviour is right; no maintainer comment says why the open fixes haven't merged. The runtime impact is small for bundlers that ignore the directive.
- **For the post:** a two-character regression (`===` became a `/g` regex) that shipped for over two years and is now pinned by its own tests. It also shows that a test written after the fact can lock a stateful bug in place.
- **Text:** `scratchpad/regex-lit/E/src/s7/shadcn-ui_ui-12381.json`, `scratchpad/regex-lit/E/src/s7/shadcn-ui_ui-12381-comments.json`, `scratchpad/regex-lit/E/src/s7/shadcn-ui_ui-11918.json`, `scratchpad/regex-lit/E/src/s7/shadcn-ui_ui-12383.json`, `scratchpad/regex-lit/E/src/s7/shadcn-ui_ui-pull-5518.json`, `scratchpad/regex-lit/E/src/s7/shadcn-transform-rsc.ts-0e5b2e62`, `scratchpad/regex-lit/E/src/s7/shadcn-transform-rsc.test.ts-0e5b2e62`, `scratchpad/regex-lit/E/src/s7/shadcn-transform-rsc-bf5a79c4.ts`, `scratchpad/regex-lit/E/src/s7/shadcn-cli-transform-rsc-first-eeb17545.ts`

### 7.25 Astro's formatted error stacks have dropped every other frame since 4.0.0 (December 2023); two fix PRs closed unmerged and the 2026 issue is open. ANECDOTAL (source at two points, issue, PRs)

- **Citation:** withastro/astro `packages/astro/src/core/messages.ts` at `astro@4.0.0` (tagged 5 Dec 2023; not present at `astro@3.0.0`) and `packages/astro/src/core/messages/runtime.ts` at `d5af08b8` (main, 29 Nov 2026); irontaek, PR #17665 (11 Aug 2026, closed unmerged 5 Sep 2026); L4XB, PR #18131 (closed unmerged 12 Nov 2026); irontaek, _Build error stack trace drops every other frame_, #18784, 19 Nov 2026, open. https://github.com/withastro/astro/issues/18784
- **What it says:**
  - `const STACK_LINE_REGEXP = /^\s+at /g;` is used as `filter((line) => STACK_LINE_REGEXP.test(line))`, and `IRRELEVANT_STACK_REGEXP` (also `/g`) in `findIndex`.
  - #18784: the stack block Astro prints "skips every other frame." Of ten raw frames, the formatted message "shows only five of them".
  - The bot triage rated it "P3: minor bug." A contributor verified the diagnosis: "Removing the flag fixes it,".
  - The first PR's author closed it "to keep my open PR count down" after no review.
- **Caveat:** cosmetic (diagnostics only), which probably explains the priority. Both regexes still have `g` on main at `d5af08b8`.
- **For the post:** the `filter(re.test)` idiom is a near-guaranteed every-other-item bug with a `g` regex. Good minimal example for the post because the effect is exactly 50%.
- **Text:** `scratchpad/regex-lit/E/src/s7/withastro_astro-18784.json`, `scratchpad/regex-lit/E/src/s7/withastro_astro-18784-comments.json`, `scratchpad/regex-lit/E/src/s7/withastro_astro-17665.json`, `scratchpad/regex-lit/E/src/s7/withastro_astro-17665-comments.json`, `scratchpad/regex-lit/E/src/s7/withastro_astro-pull-18131.json`, `scratchpad/regex-lit/E/src/s7/astro-runtime-d5af08b8.ts`, `scratchpad/regex-lit/E/src/s7/astro-4.0.0-messages.ts`

### 7.26 Libraries that call `test()` on a regex the caller passed in inherit the caller's `g` flag; Jest, webpack and Cypress fixed it, bolt-js and KafkaJS haven't, Valibot documented it. ANECDOTAL (issues and PRs)

- **Citation:** jestjs/jest #9283 (mockdeep, 8 Dec 2019) and fix #9289 (wsmd, merged 19 Jan 2020); jestjs/jest #16515 (femii1234, 23 Oct 2026, open); webpack/webpack #23268 (alexander-akait, merged 12 Nov 2026); cypress-io/cypress #34973 (2 Oct 2026, released in 16.4.0); slackapi/bolt-js #1058 (kefniark, 11 Aug 2021, open); tulios/kafkajs #1619 (13 Sep 2023, open); open-circle/valibot #158 (14 Sep 2023, docs note added in 2025). Testing Library's case is 6.76.
- **What it says:**
  - Jest: "This test passes on Jest 23." "Previously, Jest used `new RegExp(expected).test(received)`, but switched to `expected.test(received)`." Removing a defensive copy was the regression; the fix put the copy back (`new RegExp(expected).test(received)`), for `toMatch` only. The 2026 PR says `toThrow` and `expect.stringMatching` still search "on the pattern itself."
  - webpack's `IgnorePlugin`: "every other request is bundled." "The fix uses `String#search`, which ignores `lastIndex`,".
  - Cypress `cy.intercept()`: "the route alternates between matching and not matching identical requests."
  - bolt-js: a slash command worked once, then timed out; a maintainer's 2024 reproduction test is titled "should respond consistently to pattern matches with regex flags"; in 2021 the team said they "still intend to investigate". KafkaJS: topic subscriptions "become indeterministic".
  - Valibot: a 2025 commenter "was also adding the `/g` kinda out of habit."; the maintainer agreed to a docs note rather than a code change.
- **Caveat:** these are API-design bugs (whose job is the flag?), not hoisting bugs; the regex is shared because the caller stores it in config. The fixes differ: copy the regex, use `search`, or reset `lastIndex`.
- **For the post:** the defensive idioms in one place: `new RegExp(re)` (a fresh copy, `lastIndex` 0), `str.search(re)` (ignores `lastIndex`), or `re.lastIndex = 0` before use. A lint rule on the caller can't see this, because the `test()` call is inside the library.
- **Text:** `scratchpad/regex-lit/E/src/s7/jestjs_jest-9283.json`, `scratchpad/regex-lit/E/src/s7/jestjs_jest-pull-9289.json`, `scratchpad/regex-lit/E/src/s7/jestjs_jest-16515.json`, `scratchpad/regex-lit/E/src/s7/webpack_webpack-23268.json`, `scratchpad/regex-lit/E/src/s7/cypress-io_cypress-34973.json`, `scratchpad/regex-lit/E/src/s7/cypress-io_cypress-34973-comments.json`, `scratchpad/regex-lit/E/src/s7/slackapi_bolt-js-1058.json`, `scratchpad/regex-lit/E/src/s7/slackapi_bolt-js-1058-comments.json`, `scratchpad/regex-lit/E/src/s7/tulios_kafkajs-1619.json`, `scratchpad/regex-lit/E/src/s7/open-circle_valibot-158-comments.json`

### 7.27 Every tool I found that hoists or recommends hoisting regexes exempts `g` and `y`: Biome's `useTopLevelRegex` (within six days of the rule landing), Angular's template compiler, and react-doctor's `js-hoist-regexp`. VERIFIED (source at pinned versions, issue, commits); Vendor (Google) for Angular

- **Citation:** Biome `crates/biome_js_analyze/src/lint/performance/use_top_level_regex.rs` at `@biomejs/biome@2.6.9`; rule added in #2794 (15 May 2024); Carson McManus (dyc3), _`useTopLevelRegex`: Handle regex flags correctly_, biomejs/biome #2872 (15 May 2024), fixed by lucasweng in #2926 (`ceca2b49`, 21 May 2024). Angular `packages/compiler/src/template/pipeline/src/phases/regular_expression_optimization.ts` at `0dafb368`, commits `bb381b70` (17 Sep 2025) and `636cc941` (3 Jun 2026); angular/angular #71956 (11 Nov 2026). oxlint-plugin-react-doctor 0.9.23 `dist/index.js` (installed; excerpt saved).
- **What it says:**
  - Biome #2872: "regular expressions that have the `g` or `y` flags hold state," "It's not necessarily correct for the rule to flag those." The rule's docs now say "this rule ignores regular expressions with the `g` and/or `y` flags," and warn that "Placing regex literals at the top level can hurt startup times."
  - Angular's template pipeline turns regex literals into shared constants. The 2025 commit "adds some logic to optimize non-global ones." The 2026 fix: "however regexes can also have a state with the `y` flag." It now uses an allowlist, `SAFE_REGEX_FLAGS = new Set(['d', 'i', 'm', 's', 'u', 'v'])`, under the comment "Regex flags that can be safely optimized."
  - Angular #71956 found a gap (a `/g` regex inside a template array or object literal is still memoized through `pureFunction0`, giving NG0100 in dev and flipping results in production). A maintainer closed it: "Not an issue worth addressing".
  - react-doctor `js-hoist-regexp` ("RegExp built inside a loop") classifies `new RegExp(...)` calls and returns no report when the flags match `/[gy]/` (except a `replaceAll` case). It only looks at `RegExp` constructor calls with static arguments inside loops; a dynamic pattern isn't reported (my run, 7.29).
- **Caveat:** the exemption only means the tools won't move a stateful regex. They don't flag a `g` regex someone already put at module scope, or a hoisted regex that later gains `g` (the shadcn and Astro shapes, 7.24, 7.25). I read react-doctor from the minified bundle; the variable names are the bundler's.
- **For the post:** the evergreen version: a sound hoisting rule must skip `g`/`y`, and the good ones do. The residual risk is in prose advice and in hand edits. Ultracite's agent instructions say "Use top-level regex literals instead of creating them in loops" with no mention of the flags (see Notes for Hayden).
- **Text:** `scratchpad/regex-lit/E/src/s7/biome-2.6.9-use_top_level_regex.rs`, `scratchpad/regex-lit/E/src/s7/biomejs_biome-2872.json`, `scratchpad/regex-lit/E/src/s7/biomejs_biome-2926.json`, `scratchpad/regex-lit/E/src/s7/biome-commit-ceca2b49.json`, `scratchpad/regex-lit/E/src/s7/angular-regular_expression_optimization-0dafb368.ts`, `scratchpad/regex-lit/E/src/s7/angular-regex-opt-commits.json`, `scratchpad/regex-lit/E/src/s7/angular_angular-71956.json`, `scratchpad/regex-lit/E/src/s7/angular_angular-71956-comments.json`, `scratchpad/regex-lit/E/src/s7/react-doctor-0.9.23-regexp-rules-excerpt.js`, `scratchpad/regex-lit/E/src/s7/ultracite-rules-ts-worktree.ts`

### 7.28 Some projects turn the hoisting rule off for fear of `lastIndex`, a fear Biome's own exemption already addresses; an agent-written PR the same week turned it on and checked the flags. ANECDOTAL (PR bodies, issue, commit)

- **Citation:** Mark Probst (schani), _Adopt Biome lint rules_, glideapps/quicktype PR #2926, merged 13 Jul 2026; suin, _Feature Request: Disable useTopLevelRegex by Default for Safety_, suin/biome.json #5, 5 Jul 2025, and commit `3ca0cae1` (6 Jul 2025); CommanderStorm, _perf(ui): hoist regex literals out of functions_, maplibre/martin PR #4140, 29 Nov 2026.
- **What it says:**
  - quicktype's rejected-rules table: `useTopLevelRegex`, 20 diagnostics, because "hoisting regexes risks shared `lastIndex` state and hurts locality".
  - suin/biome.json (a personal preset with no stars) disabled the rule a day after the request, which was headed "Safety Over Micro-Optimization:".
  - MapLibre Martin enabled the rule: "24 hoisted, none with `g`/`y` state". The PR says it was written with "Claude Sonnet 5.5 and Claude Opus 5.5 in Claude Code".
- **Caveat:** both opt-outs give `lastIndex` as the reason, but Biome's rule has skipped `g`/`y` since #2926 (May 2024, 7.27), so the risk they cite comes from people editing hoisted regexes, not from the rule. The suin request also claims engines cache compiled patterns; that's a performance claim for section B and I didn't check it.
- **For the post:** the cost side of the hoisting rule is mostly perceived: locality and the fear of state. Worth one sentence that the rule exempts stateful flags, so the trade-off is locality and startup time against per-call allocation.
- **Text:** `scratchpad/regex-lit/E/src/s7/glideapps_quicktype-2926.json`, `scratchpad/regex-lit/E/src/s7/suin_biome.json-5.json`, `scratchpad/regex-lit/E/src/s7/suin-biome-commit-3ca0cae1.json`, `scratchpad/regex-lit/E/src/s7/maplibre_martin-4140.json`

### 7.29 SonarJS's `stateful-regex` catches none of the real bug shapes in 7.23–7.25, and react-doctor's escaping rule catches a dynamic pattern only when the variable is named like a search term. My check (local run)

- **Citation:** ESLint 10.15.0 with eslint-plugin-sonarjs 4.2.2 on `cases/sonar/s7/real-bugs.js` (config `cases/sonar/eslint.config.mjs`); Oxlint 1.95.0 with oxlint-plugin-react-doctor 0.9.23 on `cases/s7-oxlint/` (`.oxlintrc.json`, `dynamic.js`, `probe.js`, `probe2.js`, `other.js`); Node v24.14.1 on `scripts/s7/escape-check.mjs`. Outputs in `check/s7/`.
- **What it says:**
  - `real-bugs.js` copies the shapes of GitHub Desktop (one `g` regex for `replace` and `test`), shadcn (module-level `/g`, `test` once per call), Astro (`filter(re.test)`) and Vite (`test` in a loop). `sonarjs/stateful-regex` reports none of them; the only report is `duplicates-in-character-class` on Desktop's regex (it has `""` twice). SonarJS's rule only fires when one `g` variable is called on two different argument texts in one file (section 6), and every real bug here has a single call site.
  - `react-doctor/no-unescaped-dynamic-string-in-regexp` reported `new RegExp(term)`, `new RegExp(query)`, `new RegExp(search)` and a `path` concatenation, but not the same call with a parameter named `name`, `key`, `word`, `value`, `input`, `prefix`, `filename`, `pattern` or `x`, and none of the Storybook, Axios or Rocket.Chat shapes (7.32, 7.34, 7.35). The bundle has a name pattern `/search|query|highlight|filter|term(?!in)|keyword/i`, and test files are skipped.
  - `react-doctor/js-hoist-regexp` reported `new RegExp("abc")` in a loop and nothing for a loop that builds a regex from an escaped variable, with or without `g`.
  - Node: `g.test('x')` twice gives `true`, `false`; `'x'.search(g)` gives a match both times; a copy from `.source` has empty flags and tests `true` every time.
- **Caveat:** small hand-written files, not a corpus; the name heuristic is read from a minified bundle and inferred from these probes. Ultracite runs `stateful-regex` in ESLint core and the Oxlint JS-plugins preset, and react-doctor's two rules in the JS-plugins preset and the ESLint `react` preset.
- **For the post:** don't claim a linter catches the stateful bug. The rules that exist see a pattern (two inputs at two call sites) that the real bugs rarely have. What would catch them is a rule that flags `test`/`exec` on a `g`/`y` regex whose binding lives outside the function, which none of the installed linters has.
- **Text:** `scratchpad/regex-lit/E/check/s7/sonar-real-bugs-eslint.txt`, `scratchpad/regex-lit/E/check/s7/oxlint-react-doctor-probe.txt`, `scratchpad/regex-lit/E/check/s7/oxlint-react-doctor-probe2.txt`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`, `scratchpad/regex-lit/E/src/s7/react-doctor-0.9.23-regexp-rules-excerpt.js`

### 7.30 Mastra's RAG chunker corrupted documents when a user's separator regex had a capture group, because `split` returns captures, and wrapping the separator in a group renumbered its backreferences. ANECDOTAL (issue, bot triage, merged PR)

- **Citation:** sdivyanshu90, _[BUG] Regex capture groups corrupt text chunks or crash character chunking_, mastra-ai/mastra #29177, 2 Nov 2026; fix _Fix RAG regex separators with capture groups_, #29225, merged 2 Nov 2026. https://github.com/mastra-ai/mastra/issues/29177
- **What it says:**
  - With separator `(,|;)\s*` and `separatorPosition: 'end'`, `', alpha; beta,; gamma;'` came back as `', ,alpha; ;beta,,; ;gamma;;'`. Expected: "Capture groups should not become extra document text."
  - The triage: "`split` puts every capture group into its output." When a position is set, the code wraps the user's pattern in `(...)` and assumes text and separators alternate; the user's own groups break that.
  - Backreferences broke too: "adding a wrapping capture group changes the group numbering." An optional group that didn't match produced `undefined` and a `TypeError`.
  - The fix slices at full-match boundaries instead of using `split`.
- **Caveat:** found and fixed within a day, largely by bots; one library. It's a library wrapping user input, not a refactor de-capturing a group, but the mechanism is the same three effects.
- **For the post:** capture groups are part of a regex's interface: `split` output, `$n` and `\n` numbering, `m[n]` and `undefined` for non-participating groups all change when a group is added or removed. That's why a careful fixer de-captures only trailing groups and skips regexes passed to `split` (eslint-plugin-regexp's `no-unused-capturing-group`, section 6).
- **Text:** `scratchpad/regex-lit/E/src/s7/mastra-ai_mastra-29177.json`, `scratchpad/regex-lit/E/src/s7/mastra-ai_mastra-29177-comments.json`, `scratchpad/regex-lit/E/src/s7/mastra-ai_mastra-29225.json`

### 7.31 De-capturing a group changes three outputs at once: `split` loses the separator, `$2` turns literal, and `m[1]` points at the next group. My check (local run)

- **Citation:** Node v24.14.1, `scripts/semantics.mjs` (output `check/node-semantics.txt`, run for section 6) and `scripts/s7/escape-check.mjs` (output `check/s7/node-escape-check.txt`).
- **What it says:**
  - `'a-b'.split(/(-)/)` gives `["a","-","b"]`; `'a-b'.split(/(?:-)/)` gives `["a","b"]`.
  - `'ab'.replace(/(a)(b)/, '$2$1')` gives `"ba"`; after de-capturing the first group, `'ab'.replace(/(?:a)(b)/, '$2$1')` gives `"$2b"`: a reference to a group that no longer exists is left as literal text, with no error.
  - `'2000-12'.match(/(\d+)-(\d+)/)[1]` is `"2000"`; with the first group de-captured, `[1]` is `"12"`.
  - `'a, b; c'.split(/(,|;)\s*/)` gives `["a",",","b",";","c"]`, the Mastra shape in 7.30.
- **Caveat:** illustrations of specified behaviour, not measurements. I found no public report of an application broken by a linter de-capturing a group; reports of fixers that changed group numbering are in section 6 and D's entries.
- **For the post:** use these three lines as the example of why removing an unused capturing group is a fix that needs proof of every use site, and why a dangling `$2` is silent.
- **Text:** `scratchpad/regex-lit/E/check/node-semantics.txt`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

### 7.32 Axios built its cookie-reading regex from the configured cookie name without escaping it (CVE-2026-44496); the fix dropped the regex for a split and string comparison. VERIFIED (advisory record)

- **Citation:** GitHub Advisory Database, _Axios: Regular Expression Denial of Service (ReDoS) via Cookie Name Injection_, GHSA-hfxv-24rg-xrqf, CVE-2026-44496, published 4 Jun 2026; fixed in axios 0.32.0 and 1.16.0. https://github.com/advisories/GHSA-hfxv-24rg-xrqf
- **What it says:**
  - Affected versions "build a regular expression from the configured XSRF cookie name without escaping regex metacharacters."
  - The code: `document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))`. A name such as `(.+)+$` forces catastrophic backtracking.
  - Scope: only when attacker-controlled data reaches `xsrfCookieName`; "The impact is availability only."
  - "The fix avoids dynamic regex construction" and compares cookie names with exact string equality.
- **Caveat:** a narrow precondition (the attacker controls configuration). My run shows the quieter failure as well: an unescaped `a.b` reads the cookie `aXb`, so a metacharacter in a name can return the wrong cookie, not only hang.
- **For the post:** the best fix for a regex built from a string is often no regex: `split` plus `===` here. Also an example for section B's ReDoS discussion that starts from a missing escape.
- **Text:** `scratchpad/regex-lit/E/src/s7/adv/GHSA-hfxv-24rg-xrqf.json`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

### 7.33 SvelteKit's Vercel and static adapters wrote prerendered paths into Vercel's regex route config unescaped (CVE-2026-128121); the fix escapes with `\xNN` because Vercel rewrites backslash escapes. VERIFIED (advisory record and fix diff)

- **Citation:** GitHub Advisory Database, _SvelteKit: Prerendered paths are interpreted as regular expressions in Vercel route config generated_, GHSA-jf9x-2fg2-hx4w, CVE-2026-128121 (CWE-116, CWE-625), published 13 Nov 2026; fixed in `@sveltejs/adapter-vercel` 6.3.5 and 7.0.2 and `@sveltejs/adapter-static` 3.0.11 and 4.0.1; backport PR sveltejs/kit #17620 (dummdidumm, merged 5 Nov 2026). https://github.com/advisories/GHSA-jf9x-2fg2-hx4w
- **What it says:**
  - If an attacker could influence a crawled link, "that link could later be interpreted as a regex in the Vercel routing configuration."
  - The fix adds `escape_src`, which replaces each of `.*+?^${}()|[]\` with `\xNN`, explaining it uses "hex escapes rather than backslash escapes, since Vercel only appends the `$` anchor" when the pattern doesn't already end in `$`, and because it rewrites `\/` to `/`.
- **Caveat:** the regex is a string in a JSON config consumed by Vercel's router, not a JavaScript `new RegExp`, so the rules for what is safe are the router's.
- **For the post:** escaping is context-specific even after you decide to escape: SvelteKit had to pick hex escapes for the consumer's quirks, the same move `RegExp.escape` makes for different reasons (7.39).
- **Text:** `scratchpad/regex-lit/E/src/s7/adv/GHSA-jf9x-2fg2-hx4w.json`, `scratchpad/regex-lit/E/src/s7/sveltejs_kit-17620.json`, `scratchpad/regex-lit/E/src/s7/sveltejs_kit-pull-17620-files.json`

### 7.34 Storybook builds `new RegExp(`%${k}%`, 'g')` from every environment-variable name; a stray entry in `~/.npmrc` crashed builds, the escaping fix was closed as unneeded, and the code is unchanged in 2026. ANECDOTAL (issues, closed PR, source at three versions) + My check

- **Citation:** storybookjs/storybook #19371 (koolksh, 6 Oct 2022, closed by the reporter); PR #17634, _fix invalid regexp error: added string escaping in interpolate function_ (mderkach, 5 Mar 2022, closed unmerged 2 Jul 2022); #24034 (carlosparreno, 31 Aug 2023, open); `template.ts` at `v6.5.12`, `v7.0.0` and `next` (`dedd569d`, 29 Nov 2026).
- **What it says:**
  - The crash: `Invalid regular expression: /%npm_config_"errors" : [ {%/: Unterminated character class`, thrown from `new RegExp` in `core-common/.../template.js`.
  - The reporter of #19371 fixed it locally: "npm_config had some unexpected entries." A commenter on #17634 found the trigger: "adding some junk to your `~/.npmrc` file."
  - The PR was closed by a maintainer: "that sound like this PR is no-longer needed then." In 2023 it was back, for "one specific developer in our team".
  - All three pinned versions still have `acc.replace(new RegExp(`%${k}%`, 'g'), v)`.
  - My run of the same function: a key `npm_config_[[` throws the same SyntaxError; a value containing `$&` is rewritten (`'costs $& now'` becomes `'costs %PRICE% now'`), because the replacement string is a second mini-language.
- **Caveat:** the environment is unusual (keys with brackets come from malformed npm config), which is why maintainers judged it not worth a fix. I didn't check whether Storybook 8+ still passes npm config keys into `interpolations`.
- **For the post:** a template-substitution helper is the most common place a key becomes a pattern. Both halves need escaping: the pattern (`RegExp.escape`) and the replacement (`$` patterns, or a function replacer), or better `replaceAll` with a string.
- **Text:** `scratchpad/regex-lit/E/src/s7/storybookjs_storybook-19371.json`, `scratchpad/regex-lit/E/src/s7/storybookjs_storybook-19371-comments.json`, `scratchpad/regex-lit/E/src/s7/storybookjs_storybook-17634.json`, `scratchpad/regex-lit/E/src/s7/storybookjs_storybook-17634-comments.json`, `scratchpad/regex-lit/E/src/s7/storybookjs_storybook-24034.json`, `scratchpad/regex-lit/E/src/s7/storybook-v6.5.12-template.ts`, `scratchpad/regex-lit/E/src/s7/storybook-v7.0.0-template.ts`, `scratchpad/regex-lit/E/src/s7/storybook-next-dedd569d-template.ts`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

### 7.35 Escaping depends on the flags: Rocket.Chat's unescaped word list silently switched its filter off, and the obvious fix (`\-`) is a syntax error under `u`, which stdlib declined to change. ANECDOTAL (open PR, closed issue) + My check

- **Citation:** Jisukumarmishra, _fix: match bad words filter entries as literal text_, RocketChat/Rocket.Chat PR #43850, 20 Nov 2026, open; mdesantis, _Regexp escape error with Regexp option 'u' and dash in string_, stdlib-js/stdlib #701, 14 Dec 2022, labelled `wont-fix`.
- **What it says:**
  - Rocket.Chat joins the admin's word list into one regex without escaping: "One unusual word turns the filter off." A word like `c++` makes the regex invalid; the error is caught and logged, the non-English check is disabled "and nothing tells the admin." Also: "A dot matches any character."
  - The fix escapes each word, but the regex "uses the `u` (Unicode) flag, which rejects some escapes such as `\-`", so it leaves those characters unescaped.
  - stdlib: `@stdlib/utils-escape-regexp-string` turns `en-US` into `en\-US`, which throws with `u`. Maintainer kgryte: "this does not appear to be a bug on our side,". A 2026 commenter notes the issue "is labeled as `wont-fix`".
  - My run: `new RegExp(['バカ','c++'].join('|'), 'u')` throws "Nothing to repeat"; a `\-` escaper throws "Invalid escape" with `u` and works without it; escape-string-regexp (`\x2d`) and `RegExp.escape` (`\x2d`) work in both.
- **Caveat:** the Rocket.Chat PR is open and found by reading code, not from a user report. stdlib's position is defensible: under `u`, `-` needs no escape outside a class.
- **For the post:** an escaper has to know the flags and the position (inside or outside a class). Userland escapers disagree on `-`, which is exactly why `RegExp.escape` uses hex escapes. Pairs with `require-unicode-regexp`: turning `u` on can break escaped strings built elsewhere.
- **Text:** `scratchpad/regex-lit/E/src/s7/RocketChat_Rocket.Chat-43850.json`, `scratchpad/regex-lit/E/src/s7/stdlib-js_stdlib-701.json`, `scratchpad/regex-lit/E/src/s7/stdlib-js_stdlib-701-comments.json`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

### 7.36 dotCMS ships "US Phone" and "US Zip Code" validation presets whose backslashes were lost in string literals; the phone preset throws, the zip preset matches "ddddd" and rejects "12345". ANECDOTAL (open issue) + My check

- **Citation:** nathan-hildebrandt, _"US Phone" and "US Zip Code" regex-validation presets are malformed — causes unhandled exception on save_, dotCMS/core #37158, 21 Aug 2026, open (marked stale in November). https://github.com/dotCMS/core/issues/37158
- **What it says:**
  - The phone preset is `'^(?[1-9]d{2}[)-]s?d{3}-d{4}$'`: "Every `\d`, `\s`, `\(`, `\)` is missing its backslash." It "is not valid regex syntax in either JavaScript or Java." The zip preset is `'(^d{5}$)|(^d{5}-d{4}$)'`.
  - Saving a contentlet that uses the phone preset raises an unhandled server-side exception instead of a validation error.
  - My run: the phone string throws `Invalid group`; the zip string tests `false` on `12345` and `true` on `ddddd`; `"\d"` in an ordinary string literal is just `"d"`.
- **Caveat:** the issue doesn't say how the backslashes were lost (written single-escaped in a string, or stripped by a copy step). ESLint's `no-useless-escape` would have flagged `'\d'` in a string literal if it had been written that way.
- **For the post:** the double-escaping trap, with a real shipped example: a pattern in a string needs `\\d`, and a lost backslash doesn't always fail loudly. It can turn a digit class into the letter `d`. A regex literal avoids the problem, which is the case for `prefer-regex-literals` (D's entries).
- **Text:** `scratchpad/regex-lit/E/src/s7/dotCMS_core-37158.json`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

### 7.37 ajv passed schema-supplied `pattern` values from `$data` straight to `RegExp()`, so a request could choose the pattern (CVE-2025-69873). VERIFIED (advisory record)

- **Citation:** GitHub Advisory Database, _ajv has ReDoS when using `$data` option_, GHSA-2g4f-4pwh-qvx6, CVE-2025-69873, published 11 Feb 2026; affects ajv through 8.17.1. https://github.com/advisories/GHSA-2g4f-4pwh-qvx6
- **What it says:**
  - With `$data` on, a JSON Pointer can supply the `pattern` keyword at runtime, "which is passed directly to the JavaScript `RegExp()` constructor without validation."
  - "A 31-character payload causes approximately 44 seconds of CPU blocking," per the advisory, with each extra character doubling the time.
- **Caveat:** the timing is the advisory's own claim; I didn't reproduce it. This is pattern injection by design (the feature lets data be a pattern), not a missing escape; escaping would defeat the feature.
- **For the post:** the far end of the spectrum: when the input is meant to be a pattern, the defence is a linear-time engine or a complexity limit (section B), not escaping.
- **Text:** `scratchpad/regex-lit/E/src/s7/adv/GHSA-2g4f-4pwh-qvx6.json`

### 7.38 `RegExp.escape` took ten years: proposed in June 2015, not advanced in July 2015 because "caveats cannot be eliminated", revived in 2021 and Stage 4 on 18 February 2025. VERIFIED (TC39 notes, proposal repo history, finished-proposals table)

- **Citation:** tc39/proposal-regex-escaping (repo created 12 Jun 2015 as benjamingr/RegExp.escape; README at `f0d717bb`, July 2015; `9f9769aa`, December 2017; `b2d67df8`, January 2021; `f578e937`, the Stage 4 commit, 18 Feb 2025); TC39 meeting notes at tc39/notes `749ff741`: 28 Jul 2015 §6.2, 28 Jan 2021, 26 Sep 2023, 7 Feb 2024, 29 Jul 2024, 18 Feb 2025; tc39/proposals `finished-proposals.md` at `c688b97e`.
- **What it says:**
  - July 2015, presented by Domenic Denicola. The committee debated what to escape (WH: "Readability costs.") and whether a template tag was better (MM: "I think the template string proposal is better in all dimensions"). Conclusion: "caveats cannot be eliminated", "not confident that all issues can be addressed", "want to see template string solution explored".
  - January 2021, Jordan Harband revisiting it: "userland and developers have paid a cost for 5 years now". Mark Miller would only accept Stage 1 as an investigation, being against "introducing another injection vulnerability into the web platform." Resolution: Stage 1.
  - September 2023, Stage 2, on Kevin Gibbons's analysis of what must be escaped to be context-safe. Harband: "It has backslashes all over the place. But who cares?" and noted a Node TSC member's warning "that node will just ship it anyway."
  - February 2024: the committee chose hex escapes over new identity escapes ("Will incorporate hex escaping, and return at a future meeting to request stage 2.7."). July 2024: Stage 3.
  - 18 February 2025: "2 browsers, 2 polyfills, 3rd browser implemented and will ship in April"; "Congratulations, you have Stage 4."
  - The finished-proposals table lists authors Domenic Denicola, Benjamin Gruenbaum and Jordan Harband, champions Jordan Harband and Kevin Gibbons, and expected publication year 2025. The README's FAQ: "Users have consistently been asking for `RegExp.escape` over the past 5 years".
- **Caveat:** TC39 notes are paraphrased minutes, not transcripts. The 2017 README still called it a Stage 0 strawman, so "stalled" means no committee progress for five and a half years, not withdrawal. Section A may cite the same README for the spec semantics.
- **For the post:** the history explains the API's odd output: the committee wanted an escape that is safe in any position, and paid for it in readability. It also dates the advice: before 2025, use a library; from ES2025 (Node 24 has it, my run), `RegExp.escape`.
- **Text:** `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2015-07_july-28.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2021-01_jan-28.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2023-09_september-26.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2024-02_feb-7.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2024-07_july-29.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-notes-2025-02_february-18.md`, `scratchpad/regex-lit/E/src/s7/escape/README-f578e93754.md`, `scratchpad/regex-lit/E/src/s7/escape/README-9f9769aaf3.md`, `scratchpad/regex-lit/E/src/s7/escape/tc39-proposals-finished-proposals-c688b97e.md`

### 7.39 `RegExp.escape` hex-escapes a leading letter or digit and every `-`, which fixes the two cases userland escapers get wrong; the packages it replaces still see about 2.2 billion downloads a month. VERIFIED (spec text, design notes, package sources, npm API) + My check

- **Citation:** tc39/proposal-regex-escaping `spec.emu` and `EscapedChars.md` at `f578e937`; sindresorhus/escape-string-regexp `index.js` and `readme.md` at `a7f7daba` (18 Sep 2026; npm latest 5.0.0, April 2021); lodash 4.17.21 `lodash.js` (`escapeRegExp`, `reRegExpChar`, `reHasRegExpChar`); npm downloads API, `point/last-month` and `point/last-week`, fetched 29 Nov 2026 (period 30 Oct–28 Nov 2026).
- **What it says:**
  - The spec escapes the first code point with `\x` and two hex digits when it is a `DecimalDigit` or `AsciiLetter`, so `RegExp.escape('foo')` is `\x66oo` and `RegExp.escape('en-US')` is `\x65n\x2dUS` (my run). The design note's reasons for the leading character: so that after `(foo)\1` an escaped `1` means a literal 1 and "the back reference will still treat the first group and not the 11th", and so that "a leading hexadecimal character may not extend a preceding escape sequence".
  - escape-string-regexp (v5) escapes `-` as `\x2d`, and its source says why: "Use a simple backslash escape when it’s always valid," and `\xnn` "when the simpler form would be disallowed by Unicode patterns’ stricter grammar." Its readme now opens: "This is now available natively as" `RegExp.escape()`.
  - lodash's `_.escapeRegExp` "Escapes the `RegExp` special characters" (`^ $ \ . * + ? ( ) [ ] { } |`), not `-` and not a leading digit. It tests with a non-global copy of its `g` regex (`reHasRegExpChar = RegExp(reRegExpChar.source)`).
  - My run: `new RegExp('(a)\\1' + esc('1'))` matches `aa1` with `RegExp.escape` and not with lodash's escaper (the `1` merges into `\11`); inside a character class, lodash's escaped `a-z` still matches `m` (a range), `RegExp.escape`'s doesn't.
  - Downloads, last month: escape-string-regexp 2,080,290,076; lodash.escaperegexp 166,656,962; lodash 858,971,566 (the whole library); regexp.escape (the es-shims polyfill) 5,781,553; escape-regexp 464,685. Last week: escape-string-regexp 472,416,940.
- **Caveat:** download counts are dominated by transitive dependencies and CI installs, not direct choices; they show reach, not preference. lodash's count is for the whole library, so it doesn't measure `escapeRegExp` use.
- **For the post:** the practical advice: use `RegExp.escape` where the runtime has it (or escape-string-regexp, which is already safe under `u`), not a hand-written `\\$&` replacer; the hand-written ones break on `-` in classes, under `u`, and after a backreference. Unicorn's rule that recommends it is 6.66.
- **Text:** `scratchpad/regex-lit/E/src/s7/escape/spec.emu-f578e937`, `scratchpad/regex-lit/E/src/s7/escape/EscapedChars.md-f578e937`, `scratchpad/regex-lit/E/src/s7/escape/escape-string-regexp-index-a7f7daba.js`, `scratchpad/regex-lit/E/src/s7/escape/escape-string-regexp-readme-a7f7daba.md`, `scratchpad/regex-lit/E/src/s7/escape/lodash-4.17.21-lodash.js`, `scratchpad/regex-lit/E/src/s7/escape/npm-downloads-last-month-escape-string-regexp.json`, `scratchpad/regex-lit/E/check/node-semantics.txt`, `scratchpad/regex-lit/E/check/s7/node-escape-check.txt`

---

## 8. Developer preferences

Read 29 Nov 2026. Pinned sources: Devographics/surveys `9ca29f12` (question definitions, 2016–2026, and the 2021–2022 results files committed there); Devographics/locale-en-US `e2a39893` (question wording); the Devographics GraphQL API (`api.devographics.com/graphql`, anonymous POST, queried 29 Nov 2026; responses saved); Chrome Platform Status `data/featurepopularity` and `data/timeline/featurepopularity?bucket_id=…` (anonymous JSON, fetched 29 Nov 2026); V8 at `6dedd772` (`include/v8-isolate.h`, `src/builtins/builtins-regexp.cc`) and V8 commit `5080c772`; the npm downloads API (anonymous); and GitHub issues, PRs and commits read with read-only `gh api` (each permalink below). The Web Almanac JavaScript chapters for 2019–2024 (HTTPArchive/almanac.httparchive.org `1e6f7348`) were opened and contain no regex counts. Academic studies of regex feature use (Chapman and Stolee 2016; Davis et al. 2019; Wang and Stolee 2019; the PLDI 2024 linear-matching corpus) are in sections 4 and 5 and are not repeated here. Section 6 covers what XO, unicorn and the other shared configs set; this section covers what surveys measured and what maintainers said when they turned rules on or off.

8.1–8.4 are survey data, 8.5–8.7 are usage counters and download counts, 8.8–8.19 are maintainer decisions with their stated reasons.

### 8.1 State of JS has never asked about regex flags, named groups or lookbehind; regex-adjacent items appear only from 2021 (`replaceAll`, `matchAll`), 2022 (match indices) and 2024–2025 (`RegExp.escape`). VERIFIED (question definitions for every edition at a pinned commit); ANECDOTAL (survey design)

- **Citation:** Devographics, State of JavaScript survey definitions, `state_of_js/js2016/questions.yml` to `state_of_js/js2026/questions.yml`, Devographics/surveys at `9ca29f12899044dcaaf604344f573816939b4d79`, https://github.com/Devographics/surveys/tree/9ca29f12899044dcaaf604344f573816939b4d79/state_of_js ; question wording in Devographics/locale-en-US `state_of_js/state_of_js.yml` at `e2a39893dedcce070a90524309e520c76fbd4470`.
- **What it says:**
  - 2016–2020: the feature sections list syntax, language, data-structure and browser-API features (destructuring, proxies, `big_int`, `fetch` and so on); no question names a regex feature. ES2018's named groups, lookbehind, `s` flag and property escapes were never asked.
  - 2021 adds `string_replace_all` and `string_match_all`; 2022 adds `regexp_match_indices` ("yearAdded: 2022"). The 2022 answers were "Never heard of it", "Know about it" and "Have used it".
  - From 2023 the three are options of one multi-select question, "Which of these String features have you used?"
  - 2024 lists `regexp_escape` among new proposals ("Which of these JavaScript features or proposals are you most excited about?"); 2025 moves it to the syntax-features question and drops it from proposals: "implemented so no longer a proposal". 2026 doesn't list it.
- **Caveat:** absence of a question isn't evidence of anything about developers. The survey is self-selected and its sample shrank from 39,469 (2022) to 13,002 (2025) (8.2).
- **For the post:** there is no survey of how often developers use `u`, `v`, named groups or lookbehind. The only regex-specific survey numbers are about the `d` flag and `RegExp.escape` (8.2, 8.4).
- **Text:** `scratchpad/regex-lit/E/src/s8/devographics-surveys/js2022-questions.yml`, `scratchpad/regex-lit/E/src/s8/devographics-surveys/js2025-questions.yml`, `scratchpad/regex-lit/E/src/s8/devographics-locale/state_of_js_state_of_js.yml`

### 8.2 Most State of JS respondents haven't used the `d` flag: in 2022, 69% had never heard of match indices and 11% had used them; in 2023–2025, 23–27% ticked it as used. VERIFIED (Devographics API responses and the 2022 results file); ANECDOTAL (self-selected survey)

- **Citation:** Devographics, State of JavaScript 2022–2025 results, feature `regexp_match_indices` (shown as "Regexp Match Indices", with the example `/foo/dg` and `.indices[0]`). 2022: `state_of_js/js2022/results/data/language/regexp_match_indices.json` at Devographics/surveys `9ca29f12`, and the API query `surveys.state_of_js.js2022.language.regexp_match_indices`; 2023–2025: API query `features.string_features` for each edition, run 29 Nov 2026.
- **What it says:**
  - 2022 (three-option question): 26,045 of 37,781 answering (68.94%) never heard of it, 7,568 (20.03%) knew about it, 4,168 (11.03%) had used it. 39,469 took the survey.
  - 2023 (multi-select "used"): 5,383 of 22,042 answering (24.42%); 2024: 3,534 of 13,051 (27.08%); 2025: 2,754 of 12,097 (22.77%).
  - For comparison in the same question: `replaceAll` 73.3% (2023), 75.54% (2024), 79.71% (2025); `matchAll` 44.19%, 45.11%, 49.9% (8.3).
- **Method:** Devographics counts each respondent's answer to the feature question; `percentageQuestion` is over those who answered that question. The question changed from a per-feature experience scale (2022) to a multi-select of features used (2023 on), so 2022 and later years aren't comparable.
- **Caveat:** self-selected respondents who choose to take a JavaScript survey; the API figures are what the API returned on 29 Nov 2026 (the 2021 results file committed in the repo differs from the API by a few respondents, so Devographics revises these). Ticking a feature as used isn't a measure of how often it appears in code.
- **For the post:** the flag added in ES2022 for match positions is known to a minority even of engaged developers. A rule or fix that depends on `d` (for example, a capture reported unused when only `.indices[1]` reads it) touches unfamiliar ground for most readers.
- **Text:** `scratchpad/regex-lit/E/src/s8/devographics-surveys/js2022_results_data_language_regexp_match_indices.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2022-regexp_match_indices.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2023-string_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2024-string_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2025-string_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-entities.json`

### 8.3 `replaceAll` is the most used of the string features State of JS asks about (42% in 2021, 80% in 2025) and `matchAll` about half that, but the survey's own `replaceAll` example uses a string, not a regex. VERIFIED (API responses and entity definitions); ANECDOTAL (self-selected survey)

- **Citation:** Devographics, State of JavaScript 2021–2025, features `string_replace_all` and `string_match_all`; API queries `language.string_replace_all` / `language.string_match_all` (2021, 2022) and `features.string_features` (2023–2025), run 29 Nov 2026; entity definitions from the API `entities` query.
- **What it says:**
  - `replaceAll` used: 6,168 of 14,535 (42.44%) in 2021; 19,922 of 38,280 (52.04%) in 2022; then 73.3%, 75.54% and 79.71% of those answering the multi-select in 2023–2025.
  - `matchAll` used: 3,702 of 14,523 (25.49%) in 2021; 12,349 of 38,178 (32.35%) in 2022; then 44.19%, 45.11%, 49.9%.
  - The survey's example for `replaceAll` is `s1.replaceAll('_', '-')` (a string pattern); its `matchAll` example uses `/t(e)(st(\d?))/g`.
- **Method:** as 8.2.
- **Caveat:** the `replaceAll` figure can't be read as regex use. `matchAll` throws on a regex without `g` (eslint-plugin-regexp's `no-missing-g-flag` exists for that runtime error), and its example is a regex, so its figure is closer to regex use, but self-reported.
- **For the post:** a supporting number only. `matchAll` is the built-in alternative to a hand-written `exec` loop on a `g` regex; about half of the 2025 respondents report using it.
- **Text:** `scratchpad/regex-lit/E/src/s8/devographics-api-js2021-string_replace_all.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2021-string_match_all.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2022-string_replace_all.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2022-string_match_all.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2025-string_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-entities.json`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-missing-g-flag.md`

### 8.4 `RegExp.escape` drew little attention in the survey: 8% picked it among the proposals they were most excited about in 2024, and 7% said they had used it in 2025. VERIFIED (API responses, question definitions and wording); ANECDOTAL (self-selected survey)

- **Citation:** Devographics, State of JavaScript 2024, `usage.js_new_features` (pick up to three), and 2025, `features.syntax_features`; API queries run 29 Nov 2026; wording in locale-en-US `e2a39893`.
- **What it says:**
  - 2024, "Which of these JavaScript features or proposals are you most excited about?": `regexp_escape` 750 of 8,936 answering (8.39%), seventh of 12; Temporal 6,637 (74.27%), decorators 3,392 (37.96%). The 2024 takeaway: "Temporal and Decorators stood out this year" "as the ones respondents were most excited about."
  - 2025, "Which of these syntax features have you used?": `regexp_escape` 873 of 12,367 (7.06%), against nullish coalescing 10,717 (86.66%).
- **Caveat:** "excited about" with a three-item limit, and "used" for a method the survey still listed as a proposal the year before, are both weak signals. The proposal history is in 1.17 and 7.38, and the userland packages it replaces in 7.39.
- **For the post:** if the post recommends `RegExp.escape` for building patterns from strings, it can say plainly that most developers haven't picked it up yet, so lint rules and agents are where the habit would have to come from.
- **Text:** `scratchpad/regex-lit/E/src/s8/devographics-api-js2024-js_new_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-api-js2025-syntax_features.json`, `scratchpad/regex-lit/E/src/s8/devographics-locale/state_of_js_state_of_js.yml`, `scratchpad/regex-lit/E/src/s8/devographics-locale/state_of_js_js2024.yml`

### 8.5 Chrome measured how many page loads run a `u`-flag regex that would be a syntax error under `v`: about 7% in 2023, rising to 9% in 2026, against at most 0.07% for the HTML `pattern` attribute. VERIFIED (V8 commit and use-counter source; Chrome Platform Status JSON); Vendor (Google); My check (local run)

- **Citation:** Patrick Thier, _[regexp] Add UseCounter for invalid regexp with /v, but valid with /u_, V8 commit `5080c7727af949a6bcf0fb60bde46a105aa2905e`, 1 Feb 2023 (reviewed by Camillo Bruni, Jakob Linke, Mathias Bynens), https://github.com/v8/v8/commit/5080c7727af949a6bcf0fb60bde46a105aa2905e ; counter `kOBSOLETE_RegExpUnicodeSetIncompatibilitiesWithUnicodeMode = 119` in `include/v8-isolate.h` at V8 `6dedd772`; Chrome Platform Status, `data/timeline/featurepopularity?bucket_id=4458` (V8 counter) and `4463` (`HTMLPatternRegExpUnicodeSetIncompatibilitiesWithUnicodeMode`), fetched 29 Nov 2026, https://chromestatus.com/metrics/feature/timeline/popularity/4458
- **What it says:**
  - Commit message: "Some patterns that were valid with /u are invalid with /v." "This CL adds a UseCounter for such usages in /u to get" "an idea how often they are used in the wild." It was for the proposal to switch the HTML `pattern` attribute from `u` to `v` (whatwg/html#7908).
  - What is counted: inside a character class of a `u` pattern, a character that `v` treats as class-set syntax or a reserved double punctuator. The unit test's list includes `(`, `)`, `[`, `{`, `}`, `/`, `-`, `|` and doubled punctuation such as `&&` and `!!`. The code says it is "only temporarily enabled" and "Remove for M113."
  - Data (share of page loads per day): first day 10 Feb 2023; 2023 mean 6.895%, peak 9.645% (8 Apr 2023); 2024 mean 7.643%; 2025 mean 8.392%; last day 17 Mar 2026, 8.909%. The `pattern`-attribute counter: 2023–2026 means 0.026% to 0.038%, peak 0.072% (9 Nov 2024).
- **Method:** Chrome's use counters record whether a page load hit a code path at least once, on Chrome clients that report usage statistics; `day_percentage` is the share of page loads (`PageVisits` is 1.0).
- **Caveat:** a page counts if any script on it parses one such pattern, so one popular library can account for most of the 9%; it says nothing about the share of regexes. The Blink side of the `pattern` counter wasn't read (only its name and the V8 commit's purpose). Both counters are now marked obsolete.
- **For the post:** the best measurement there is of what blindly upgrading `u` to `v` would break. My check (Node v24.14.1, `E/scripts/s8/v-compat.mjs`, output in `E/check/s8`): `/[a-z-]/`, `/[-]/`, `/[|]/` and `/[(]/` compile with `u` and throw a SyntaxError with `v`; escaping the character (`/[\-]/`, `/[\|]/`) works with both. This bears directly on `require-unicode-regexp` with `requireFlag: "v"` and on any fixer that swaps the flag (section 6).
- **Text:** `scratchpad/regex-lit/E/src/s8/v8/commit-5080c772.json`, `scratchpad/regex-lit/E/src/s8/v8/v8-isolate.h`, `scratchpad/regex-lit/E/check/s8/chromestatus-summary.txt`, `scratchpad/regex-lit/E/src/s8/chromestatus-timeline-4458.json`, `scratchpad/regex-lit/E/src/s8/chromestatus-timeline-4463.json`, `scratchpad/regex-lit/E/check/s8/node-u-vs-v-classes.txt`

### 8.6 Legacy RegExp static properties are still read on a fraction of the web: `RegExp.lastMatch`, `leftContext` or `rightContext` on 0.38% of Chrome page loads (peak 1.23%). VERIFIED (V8 source and Chrome Platform Status JSON); Vendor (Google)

- **Citation:** V8 `src/builtins/builtins-regexp.cc` and `include/v8-isolate.h` at `6dedd772af366e3bfd6d614b7838b525e4c87720`; Chrome Platform Status, `V8RegExpStaticPropertiesWithLastMatch` (bucket 5641), `data/timeline/featurepopularity?bucket_id=5641`, fetched 29 Nov 2026, https://chromestatus.com/metrics/feature/timeline/popularity/5641
- **What it says:**
  - V8 counts `kRegExpStaticPropertiesWithLastMatch` in the getters for `lastMatch`, `leftContext` and `rightContext`, and a separate `kRegExpStaticProperties` for `$1`–`$9`, `lastParen` and `input`: "The properties $1..$9 are the first nine capturing substrings of the last" successful match.
  - Data: first day 21 Aug 2025; 2025 mean 0.359%; 2026 mean 0.418%, peak 1.228% (27 Feb 2026); 28 Nov 2026, 0.384%.
  - The broader `kRegExpStaticProperties` counter (`$1` and friends) wasn't in the Chrome Platform Status list on 29 Nov 2026, so there's no public number for `RegExp.$1`.
- **Method:** as 8.5.
- **Caveat:** page loads, not code; the counter is a year old.
- **For the post:** a side note for the stateful-regex discussion: besides `lastIndex`, JavaScript keeps process-wide last-match state on `RegExp` itself, and some live code still reads it. Hoisting or sharing a regex doesn't change that state, but any call between the match and the read does.
- **Text:** `scratchpad/regex-lit/E/src/s8/v8/builtins-regexp.cc`, `scratchpad/regex-lit/E/check/s8/chromestatus-summary.txt`, `scratchpad/regex-lit/E/src/s8/chromestatus-featurepopularity.json`

### 8.7 eslint-plugin-regexp is downloaded about 16.5 million times a month, under half of unicorn's 39.9 million; its analysis libraries reach 35 million because SonarJS pulls them in too. VERIFIED (npm downloads API); ANECDOTAL (downloads aren't users)

- **Citation:** npm, downloads API, `downloads/point/last-month/…`, period 30 Oct to 28 Nov 2026, fetched 29 Nov 2026, https://api.npmjs.org/downloads/point/last-month/eslint-plugin-regexp ; scslre 0.3.0 `package.json` (installed in the worktree, copied to `E/src`).
- **What it says:**
  - Last month: eslint-plugin-regexp 16,526,178; eslint-plugin-unicorn 39,898,186; eslint-plugin-sonarjs 25,579,109; eslint 872,302,790.
  - The analysis stack: refa 35,627,866; regexp-ast-analysis 35,490,170; scslre 35,441,576. scslre depends on refa and regexp-ast-analysis, and eslint-plugin-sonarjs 4.2.2 depends on scslre (section 6), so these counts include SonarJS installs (its `package.json` lists `"scslre": "^0.3.0"`).
- **Caveat:** downloads count CI runs, mirrors and transitive installs. They show reach, not adoption decisions.
- **For the post:** if the post says eslint-plugin-regexp is niche, the numbers don't support it: it's in the same order of magnitude as the large general plugins.
- **Text:** `scratchpad/regex-lit/E/src/s8/npm-downloads-last-month.json`, `scratchpad/regex-lit/E/src/scslre@0.3.0/package.json`, `scratchpad/regex-lit/E/src/s8/npm-eslint-plugin-sonarjs-4.2.2-package.json`

### 8.8 ESLint kept `require-unicode-regexp` out of `eslint:recommended` in v6 because "unicode regexes aren't supported in ES5". VERIFIED (issue and comments); ANECDOTAL (maintainer statement)

- **Citation:** eslint/eslint issue #10768, _eslint-recommended changes in eslint v6.0.0_, opened by aladdin-add 16 Aug 2018, closed 26 Apr 2019, https://github.com/eslint/eslint/issues/10768 ; comment by not-an-aardvark (Teddy Katz), 5 Feb 2019.
- **What it says:**
  - The first candidate in the proposal was `require-unicode-regexp`, next to `no-misleading-character-class`.
  - not-an-aardvark: "I would lean against adding" the rule "because unicode regexes aren't supported in ES5." The later proposal, and the TSC resolution (11 Apr 2019), added `no-misleading-character-class` and five other rules and left `require-unicode-regexp` out.
- **Caveat:** the reason is about ES5 targets in 2019, which no longer applies to most projects; nobody in the thread argued about the rule's semantics. ESLint's current recommended set and the rule's history are in 6.14 and 6.1–6.4.
- **For the post:** the one recorded reason ESLint gave for not recommending the rule was compatibility, not that the flag change is risky. The risk argument came later, with the rule's suggestions (D's entries).
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-10768-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-10768-comments.json`

### 8.9 ESLint's own team adopted eslint-plugin-regexp for its repos in 2025, to avoid super-linear regexes on semi-trusted input, and shipped it as a breaking change of its shared config. VERIFIED (issue, comments and merged PR); ANECDOTAL (project decision)

- **Citation:** eslint/eslint issue #19945, _Change Request: adopt `eslint-plugin-regexp`_, opened by ericcornelissen 15 Jul 2025, https://github.com/eslint/eslint/issues/19945 ; PR #19951, _feat: add eslint-plugin-regexp to eslint-config-eslint base config_, by Pixel998, merged 14 Aug 2025 (+48 −42 in 27 files), https://github.com/eslint/eslint/pull/19951
- **What it says:**
  - The request: ESLint's inputs are "extremely varied and in some contexts only semi-trusted". "One challenge with handling this variety is writing robust regular expression" "especially ones that avoid superlinear runtimes." The plugin is "pretty good at not flagging false positives".
  - It cites an earlier security advisory in eslint/rewrite (GHSA-xffm-g5w8-qvg7). mdjermanovic: "I'm in favor of using" the plugin; JoshuaKGoldberg and three others +1; marked accepted 17 Jul 2025.
  - On the PR, fasttime: "Shall we release this feature as a breaking change?" mdjermanovic agreed to release `eslint-config-eslint` as a major version.
- **Caveat:** the PR enables the plugin's `recommended` config, which doesn't include `require-unicode-regexp`, `prefer-named-capture-group` or `no-super-linear-move` (section 6). ESLint 10.15.0 has 292 core rules and none about backtracking or ReDoS (local listing in `E/check/s8`).
- **For the post:** the linter's own maintainers chose a third-party regex plugin over their core regex rules for ReDoS protection. Good evidence that the core rules and the careful-analysis rules do different jobs.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-19945-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-19945-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-19951-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/eslint_eslint-19951-comments.json`, `scratchpad/regex-lit/E/check/s8/eslint-10.15.0-builtin-regex-rules.txt`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/lib/configs/rules/recommended.ts`

### 8.10 typescript-eslint's maintainers passed over unicorn's `better-regex` (26 reports in their repo) for eslint-plugin-regexp, which they turned on in September 2024. VERIFIED (issue, comments and merged PR); ANECDOTAL (maintainer statements)

- **Citation:** typescript-eslint issue #9623, _Repo: enable more `eslint-plugin-unicorn` rules internally_, opened by abrahamguo 23 Jul 2024, closed 18 Oct 2024, https://github.com/typescript-eslint/typescript-eslint/issues/9623 ; PR #9948, _chore: enable `eslint-plugin-regexp`_, by abrahamguo, merged 9 Sep 2024, https://github.com/typescript-eslint/typescript-eslint/pull/9948
- **What it says:**
  - The survey of unicorn rules listed "better-regex (26 occurrences)", with examples such as a character class reordered from `{}[],` to `,[]{}`.
  - Josh-Cena: "I'm a big fan of regexes" and "we should lint them with eslint-plugin-regexp (which I use a lot)". Later, on a +1 vote for `better-regex`: "This rule may become deprecated and is certainly buggy".
  - JoshuaKGoldberg: "IMO there's no need to have them in a catch-all general community plugin" "when a standard plugin for regexps exists." kirkwaiblinger scored `better-regex` "+/- 0"; bradzacher "+1".
  - PR #9948 "Enables several small basic rules" "that can mostly be autofixed to simplify regexps."
- **Caveat:** an internal-repo decision. Unicorn removed `better-regex` in 2026 (sindresorhus confirmed it in unicorn #1852 on 5 Jun 2026; the removal and its bugs are in 6.18 and 7.14–7.16).
- **For the post:** a case of maintainers treating regex lint as specialist work: the style-normalising rule lost to a plugin built on regex analysis.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/typescript-eslint_typescript-eslint-9623-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/typescript-eslint_typescript-eslint-9623-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/typescript-eslint_typescript-eslint-9948-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/sindresorhus_eslint-plugin-unicorn-1852-comments.json`

### 8.11 Standard turned on `prefer-regex-literals` in v16 on a "1% ecosystem impact" test, and the pushback it drew was about dynamic patterns, which the rule allows. VERIFIED (issue and comments); ANECDOTAL (maintainer statements)

- **Citation:** standard/standard issue #1413, _Disallow use of the `RegExp` constructor in favor of regular expression literals (prefer-regex-literals)_, opened by feross (Feross Aboukhadijeh) 14 Sep 2019, closed 29 Oct 2020, https://github.com/standard/standard/issues/1413 ; standard/standard issue #922, _Consider adding `eslint-plugin-unicorn`_, opened 19 Jun 2017 (open), https://github.com/standard/standard/issues/922
- **What it says:**
  - The proposed setting was `prefer-regex-literals` with `disallowRedundantWrapping`. mightyiam: "I have very small experience with regular expressions, though." and asked whether the sample repositories had at least 20 regexes.
  - feross, closing: "1% ecosystem impact. This will ship in standard 16." "All legit cases, IMO."
  - A user objected: "1% ecosystem impact - that's a main criteria for adding new 'rule' ?" The case turned out to be a template-literal pattern the rule doesn't report; LinusU added: be careful that the interpolated value "doesn't contain any regex special characters, and consider adding escaping to it".
  - In #922 (2020), feross listed unicorn's `better-regex` among rules "possibly being interested to" Standard; a later commenter: "i just want to detect errors. and that works for everybody."
- **Caveat:** Standard's test is the share of its sample repositories that break, not whether the rule finds bugs. Section 6 has what Standard and neostandard set today.
- **For the post:** the clearest statement of the low-churn test configs use for regex rules, and an early example (2020) of a maintainer warning that interpolating into `RegExp` needs escaping.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/standard_standard-1413-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/standard_standard-1413-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/standard_standard-922-comments.json`

### 8.12 XO's author waited five years to add eslint-plugin-regexp, to avoid "reporting lots of issues" against an immature plugin. VERIFIED (issues and comments); ANECDOTAL (maintainer statement)

- **Citation:** xojs/xo issue #227, _Add regex plugins_, opened by fregante 8 Jun 2017, closed 20 Mar 2020, https://github.com/xojs/xo/issues/227 ; xojs/xo issue #532, _Add `eslint-plugin-regexp`_, opened by sindresorhus (Sindre Sorhus) 15 Apr 2021, closed 28 Mar 2026, https://github.com/xojs/xo/issues/532
- **What it says:**
  - #227 proposed eslint-plugin-no-unsafe-regex (safe-regex's definition) and eslint-plugin-optimize-regex. sindresorhus: "Yeah. Looks useful. Pull request welcomez." fregante, closing in 2020: "These have been added (but the first one was removed)".
  - #532: "I'm considering adding" the plugin "when it becomes more mature. Maybe in a year." "I don't want to do it too early as" "I'm then stuck with reporting lots of issues."
  - The issue was closed on 28 Mar 2026, when eslint-config-xo added the plugin (the commit is in section 6).
- **Caveat:** the issue has no other comments; the reason is one maintainer's. Section 6 covers XO's `require-unicode-regexp` history.
- **For the post:** a config author's view of the cost: turning on a plugin makes the config's maintainer the bug reporter for every false positive users hit.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/xojs_xo-227-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/xojs_xo-227-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/xojs_xo-532-issue.json`

### 8.13 Soundness against coverage: eslint-plugin-regexp's maintainer declined to make `prefer-regexp-exec` skip regexes of unknown flags, after following the rule had broken a bot, so XO dropped the rule. VERIFIED (PR, review, issue and both commits); ANECDOTAL (one dispute)

- **Citation:** ota-meshi/eslint-plugin-regexp PR #1050, _Report prefer-regexp-exec only when the g flag is statically ruled out_, by andersk (Anders Kaseorg), 19 Sep 2026, closed unmerged 30 Oct 2026, https://github.com/ota-meshi/eslint-plugin-regexp/pull/1050 ; zulip/zulipbot commits `fee41a99` (17 Jun 2026) and `be555bfe` (19 Sep 2026, the revert), https://github.com/zulip/zulipbot/commit/be555bfe2e815b3d784215d472e0635da57dea2e ; xojs/eslint-config-xo issue #134, _`regexp/prefer-regexp-exec` outputs unsound recommendations and won’t be fixed_, 30 Oct 2026, https://github.com/xojs/eslint-config-xo/issues/134
- **What it says:**
  - zulipbot changed `body.match(prefix)` to `prefix.exec(body)`, where `prefix` is a `new RegExp(…, "g")` built from a username, then iterated over the result. The revert: "This ESLint rule has false positives for a regexp with the g flag."
  - andersk's PR: report only when the flags are known and exclude `g`. "So it should only fire when it knows that change is safe." "we should not risk breaking code for a small stylistic benefit."
  - ota-meshi's review: "this isn't the direction I'd like to take for #495." The maintainer wanted the rule to track the value instead; skipping every unresolved argument "goes well beyond the scope of this issue." Closing: "Since we have different views on the direction, I'm going to close this PR."
  - andersk in eslint-config-xo #134: "So this rule is not suitable for inclusion in a default configuration." sindresorhus: "I will replace it with a better one" (unicorn PR #3978, whose `prefer-regexp-exec` is in 6.17).
- **Caveat:** one dispute between two people; the rule has no autofix, so the bug came from a human (or tool) following its message.
- **For the post:** the clearest statement of the design choice behind every regex rewrite rule: fire only when the rewrite is known to be safe, or fire whenever it might be and leave the proof to the reader. The second choice is what an agent that fixes every diagnostic will get wrong.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/regexp-1050-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/regexp-1050-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/regexp-1050-reviews.json`, `scratchpad/regex-lit/E/src/s8/gh/zulipbot-commit-be555bfe.json`, `scratchpad/regex-lit/E/src/s8/gh/zulipbot-commit-fee41a99.json`, `scratchpad/regex-lit/E/src/s8/gh/xojs_eslint-config-xo-134-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/xojs_eslint-config-xo-134-comments.json`

### 8.14 Prettier's maintainers rejected `prefer-named-capture-group` as making regexes longer, adopted eslint-plugin-regexp and `require-unicode-regexp`, and once reverted a `\p{…}` pattern for its browser targets. VERIFIED (PRs and comments); ANECDOTAL (maintainer statements)

- **Citation:** prettier/prettier PR #10339, _Style: Enable `prefer-named-capture-group` rule_, by fisker, 18 Feb 2021, closed unmerged 12 Nov 2026, https://github.com/prettier/prettier/pull/10339 ; PR #14445, _Enable `plugin:regexp/recommended`_, merged 23 Apr 2023; PR #16408, _Enable `require-unicode-regexp` and `regexp/strict` rule_, merged 17 Jun 2024 (+371 −358 in 127 files); PR #15584 (merged 12 Nov 2023) and its revert #15643 (same day), https://github.com/prettier/prettier/pull/15643
- **What it says:**
  - thorn0 on #10339: "this rule doesn't look like an improvement to me." "It makes short simple regexps longer and long expressions even longer." "named capturing groups should be used sparingly, only where they really help readability."
  - fisker: "I don't think named groups have performance improvements, it's only about readability." and that non-capturing groups should help performance.
  - #15584 replaced a generated Hangul character set with `/\p{Script_Extensions=Hangul}/u`; #15643 reverted it the same day: "Looks like it's not supported in browsers targeted."
  - #16408 then turned on `require-unicode-regexp` across the codebase.
- **Caveat:** small threads; #16408 and #14445 have no stated reasons.
- **For the post:** a large project that took the `u` flag everywhere but declined named groups as a rule, with the reason stated: readability where it helps, not everywhere.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-10339-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-10339-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-15643-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-14445-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-16408-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/prettier_prettier-15584-files.json`

### 8.15 Projects adopting eslint-plugin-regexp report tens of findings each, mostly equivalent rewrites, with super-linear backtracking the rule they found hardest to fix. VERIFIED (merged PRs and comments); ANECDOTAL (project reports)

- **Citation:** go-gitea/gitea PR #24361 (silverwind, merged 27 Apr 2023); withastro/astro PR #9993 (bluwy, merged 7 Feb 2024); babel/babel PR #16680 (nicolo-ribaudo, merged 29 Jul 2024); nodejs/node PR #62093 (JLHwung, _tools: add eslint-plugin-regexp_, landed 18 Mar 2026 as `bd8522a2`); getsentry/sentry PR #109209 (JoshuaKGoldberg, merged 23 Mar 2026); mozilla/pdf.js PR #21330 (calixteman, merged 25 May 2026); jupyterlab/jupyterlab PR #18908 (krassowski, merged 20 May 2026). Permalinks: https://github.com/go-gitea/gitea/pull/24361 , https://github.com/withastro/astro/pull/9993 , https://github.com/babel/babel/pull/16680 , https://github.com/nodejs/node/pull/62093 , https://github.com/getsentry/sentry/pull/109209 , https://github.com/mozilla/pdf.js/pull/21330 , https://github.com/jupyterlab/jupyterlab/pull/18908
- **What it says:**
  - Gitea: three errors; asked "Do the changes you made have any consequences?", silverwind said the unescaped `}` "is the only potentially breaking one but I verified it matches" before and after.
  - Astro: "incredibly helpful in finding common regex bugs, performance improvements," but on `no-super-linear-backtracking`: "often times I'm not really sure how to fix it either" "and simply ignore it."
  - Babel: "it found multiple perf problems (mostly, unnecessary capturing groups and accidental exponential backtracking)."
  - Sentry: "To avoid stepping into any implicitly held strong opinions," it disabled any rule "that doesn't seem to result in" "immediately objectively 'better' code." The net change was +73 −76 lines.
  - pdf.js: "fix or per-line-disable the 78 findings it surfaces." "Most are equivalent rewrites"; the WHATWG email regex and a URL regex kept their behaviour through disables.
  - JupyterLab: "We are starting with 50 errors. I will silence most but try fixing some." The PR discloses that Claude was used to check the autofixes against before/after examples.
- **Caveat:** self-reports in PR descriptions; nobody measured whether a rewrite changed behaviour except where stated. Node's PR adds the plugin to its tools with no stated reason in the body.
- **For the post:** the adoption pattern across large projects: the plugin's recommended set, mostly autofixed, a few dozen findings, and disables where the regex is deliberate. Worth a sentence that the hard case for humans is the ReDoS rule, not the style rules.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/go-gitea_gitea-24361-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/withastro_astro-9993-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/babel_babel-16680-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/nodejs_node-62093-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/getsentry_sentry-109209-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/mozilla_pdf.js-21330-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/jupyterlab_jupyterlab-18908-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/jupyterlab_jupyterlab-18908-comments.json`

### 8.16 Cypress's adoption touched about 140 regexes and added a test for each; an autofix had silently dropped an `m` flag that an existing test pinned. VERIFIED (merged PR description); ANECDOTAL (one project's report)

- **Citation:** cypress-io/cypress PR #35514, _chore: adopt eslint-plugin-regexp across every workspace_, by jennifer-shehane, merged 24 Nov 2026 (+2,547 −251 in 201 files), released in 16.4.0, https://github.com/cypress-io/cypress/pull/35514
- **What it says:**
  - "How many of our regexes do we really trust because something pins them," "Adopting the plugin meant touching about 140 of them," so every touched regex got a test that passes on the old and new pattern and fails on a deliberately broken one.
  - Super-linear backtracking hits: "Anything that runs on network, user or file content was rewritten"; "A few hits are kept, each with its reason on the disable comment" (a browser's version output, the repo's own commit messages, its own stdout).
  - Among the mistakes the tests caught before review: the autofix removed the `m` flag from launcher regexes "that an existing #6669 test checked for." The coverage work also found existing bugs fixed in ten separate PRs.
- **Caveat:** one PR's own account. The description references the repo's CLAUDE.md rules and carries a Cursor bot summary, so agents were involved; their content was read as data. The PR doesn't name the rule that removed `m`; in the recommended set that is `no-useless-flag`, which drops `m` when the pattern has no `^` or `$` anchor. The PR doesn't say behaviour changed, only that a test asserting the flag failed.
- **For the post:** the most careful adoption on record: the cost of a regex plugin is mostly the tests that prove each rewrite equivalent, and the ReDoS decisions turn on where the input comes from.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/cypress-io_cypress-35514-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/cypress-io_cypress-35514-comments.json`, `scratchpad/regex-lit/E/src/eslint-plugin-regexp-v3.3.3/docs/rules/no-useless-flag.md`

### 8.17 Oxlint decided in 2024 to port only eslint-plugin-regexp's performance and ReDoS rules, then dropped even those because they depend on refa, regexp-ast-analysis and scslre. VERIFIED (issues and comments); Vendor (VoidZero/Oxc)

- **Citation:** oxc-project/oxc issue #3263, _eslint-plugin-regexp_, opened by Boshen 14 May 2024, closed as not planned 7 Sep 2024, https://github.com/oxc-project/oxc/issues/3263 ; tracking issue #11439, _☂️ eslint-plugin-regexp_, 2 Jun 2025 to 5 Dec 2025, https://github.com/oxc-project/oxc/issues/11439 ; PR #11441 (camc314, merged 3 Jun 2025).
- **What it says:**
  - Boshen: "we only port / implement rules that will trigger performance problem or ReDos." "Everything else should be declared as out of scope" "due to our lack of resources."
  - leaysgur: "they depend on yet another library, which may take some time." Boshen: "So given these requirements, I'm just going to close this as not planned."
  - The 2025 tracking issue: "There are 82(+ 0 deprecated) rules." "55/60 recommended rules are remaining as TODO", five marked not supported because Oxc's parser or other rules already cover them (Sysix: "Doesn't the regex parser already cover some use-cases?").
- **Caveat:** the tracking issue was closed without a stated reason in its comments. Oxlint can run eslint-plugin-regexp through JS plugins instead: Oxc PR #20607 (connorshea, merged 27 Mar 2026) added the plugin to the JS-plugin conformance tests, with "a handful of failures/differences".
- **For the post:** why the native-speed linters lack the careful regex rules: the analysis eslint-plugin-regexp relies on (refa's automata, scslre's ReDoS search) is a library stack nobody has ported.
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/oxc-project_oxc-3263-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/oxc-project_oxc-11439-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/oxc-project_oxc-11441-comments.json`, `scratchpad/regex-lit/E/src/s8/gh/oxc-project_oxc-20607-pr.json`

### 8.18 In 2026, projects moving to Oxlint turned on `require-unicode-regexp` and `prefer-named-capture-group` by hand, with every finding reviewed; one left dynamic `new RegExp` calls disabled because `u` could make them throw. VERIFIED (merged PRs); ANECDOTAL (project reports)

- **Citation:** palantir/osdk-ts PR #3611, _chore: re-enable oxlint require-unicode-regexp_, by olliejenningsPT, merged 6 Jul 2026 (+440 −385), https://github.com/palantir/osdk-ts/pull/3611 ; renovatebot/renovate PR #44714, _refactor(linters): enable oxlint rule `prefer-named-capture-group`_, by secustor, merged 3 Sep 2026 (+407 −307), https://github.com/renovatebot/renovate/pull/44714
- **What it says:**
  - osdk-ts: "434 findings total;" the PR was second in re-enabling rules the Oxlint migration had "parked at" off. Reasons given: whole code points instead of UTF-16 code units, and invalid escapes that "fail loudly instead of silently misbehaving."
  - On fixing: Oxlint's fix is "gated behind" `--fix-dangerously` "(it can change match semantics)", so each change was checked; all changed patterns were ASCII-only.
  - Nine `new RegExp(...)` calls built from runtime values keep a disable: forcing `u` "could change matching or throw on patterns that are valid without it".
  - Renovate's PR names the missing groups or makes them non-capturing. Its template records "substantive assistance" from AI and testing by "Code inspection only".
- **Caveat:** company and project PRs, at least partly agent-written; their verification claims weren't rechecked.
- **For the post:** the safe procedure for `require-unicode-regexp` in practice: add `u` where the pattern is ASCII and static, and leave dynamic patterns alone. That's the line a linter's own fix can't draw (section 6).
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/palantir_osdk-ts-3611-issue.json`, `scratchpad/regex-lit/E/src/s8/gh/renovatebot_renovate-44714-issue.json`

### 8.19 Valibot's maintainer accepted making every unused group non-capturing, and the same thread flagged the `lastIndex` reset that hoisting a global regex needs. VERIFIED (merged PR and comments); ANECDOTAL (one thread)

- **Citation:** open-circle/valibot PR #202, _chore: add regexp related eslint plugins_, by kurtextrem, merged 20 Oct 2023, https://github.com/open-circle/valibot/pull/202
- **What it says:**
  - kurtextrem: the IP regexes grow because "they have a lot of capture groups that were unused," so all became `(?:…)`. fabian-hiller (the maintainer): "That's fine!"
  - On moving regex creation out of functions: "For global regexps, we need to make sure to reset the" `.lastIndex` property.
  - fabian-hiller offered to turn off eslint-plugin-security's `detect-unsafe-regex` globally and defer unicorn, to get the PR merged.
- **Caveat:** one library; the thread doesn't show whether any of its regexes were global.
- **For the post:** developers proposing to hoist regexes already know the trap; the hoisting rule in a config should say it in its message too (section 7 has the bug reports).
- **Text:** `scratchpad/regex-lit/E/src/s8/gh/open-circle_valibot-202-pr.json`, `scratchpad/regex-lit/E/src/s8/gh/open-circle_valibot-202-comments.json`

---

## 9. LLMs and agents

9.1–9.5 measure regexes that models write. 9.6–9.8 are benchmarks and repair. 9.9 is the agent-PR number, cross-referenced. 9.10–9.12 are vendor guidance and a check of two vendor examples. 9.13 points at the earlier bibliographies.

### 9.1 Re(gEx|DoS)Eval (ICSE-NIER 2024): on 762 real regex requests, GPT-3.5's first answer passed every test a third of the time. VERIFIED (authors' preprint; ICSE 2024 programme page; Crossref record)

- **Citation:** Mohammed Latif Siddiq, Jiahao Zhang, Lindsay Roney and Joanna C. S. Santos, _Re(gEx|DoS)Eval: Evaluating Generated Regular Expressions and their Proneness to DoS Attacks_, ICSE-NIER 2024, pp. 52–56, https://doi.org/10.1145/3639476.3639757 ; preprint https://joannacss.github.io/preprints/icse_nier24-preprint.pdf ; code https://github.com/s2e-lab/RegexEval
- **What it says:**
  - Dataset: "We obtained from RegExLib a list of 4,128 regular expressions"; after filtering "we have 1,001 regex samples."; after adding tests (at least 13 matching and 12 non-matching strings each) "we have 762 samples in our final dataset."
  - Models: fine-tuned T5-base, Phi-1.5, Text-DaVinci-003 and GPT-3.5-Turbo (June 2023), 10 regexes per prompt at temperature 0.8, 7,620 per model and prompt type, tested with Python's `re`.
  - Table 1, GPT-3.5-Turbo with the original prompt: 11.55% unparseable; exact match 33.9%; pass@1 33.4%, pass@10 52.5%. Text-DaVinci-003 rose from 17.6% to 27.0% pass@1 with refined prompts; T5 passed 0.1%.
  - Table 2, GPT-3.5-Turbo original prompt: ReDoSHunter flagged 3.50% of the 7,620 regexes; vulnerable@10 9.84%. Fine-tuned T5: 44.02% flagged.
  - Possible contamination: GPT-3.5 did as well on the raw RegExLib descriptions, "an early indication that the model mined these regexes from the RegexLib".
- **Caveat:** short paper; pre-2024 models; Python semantics; the regexes come from a public site the models likely saw. The lead's ICSE-NIER-or-ICPC question has two answers: this one, and 9.2.
- **For the post:** the first benchmark of regexes written by language models scores correctness and ReDoS together. Correctness was the bigger failure for GPT-3.5: about half of problems unsolved after ten tries.
- **Text:** `scratchpad/regex-lit/C/text/siddiq-icse-nier2024-regexeval.txt`, `scratchpad/regex-lit/C/text/siddiq-icse-nier2024-regexeval-layout.txt`, `scratchpad/regex-lit/C/text/siddiq-icse2024-researchr.txt`, `scratchpad/regex-lit/C/src/crossref-regexeval.json`

### 9.2 The ICPC 2024 follow-up: about 10% of 274,320 model-written regexes were flagged as ReDoS-prone, almost all polynomial. VERIFIED (authors' copy; ICPC 2024 programme page; Crossref record)

- **Citation:** Mohammed Latif Siddiq, Jiahao Zhang and Joanna C. S. Santos, _Understanding Regular Expression Denial of Service (ReDoS): Insights from LLM-Generated Regexes and Developer Forums_, ICPC 2024, pp. 190–201, https://doi.org/10.1145/3643916.3644424 ; PDF https://lsiddiqsunny.github.io/public/ReDOS_Study.pdf
- **What it says:**
  - "We investigated 274,320 regexes" (2 prompt types × 6 temperatures × 3 models × 762 prompts × 10 outputs; GPT-3.5-Turbo, T5, Phi-1.5).
  - ReDoSHunter classified the complexity of 28,086 vulnerable regexes (10.2% of 274,320, my arithmetic). In a sample of 714, "19 and 695 of them are exponentially and polynomially vulnerable, respectively."
  - "GPT-3.5 was the best LLM to generate regexes that are both correct and secure."; the fine-tuned T5 "did not generate any regex that was both correct and secure."
  - Developer discussions: 474 Stack Overflow posts and GitHub PRs coded; the top mitigation (48% of discussions) is "Change to a Non-vulnerable RegEx".
- **Caveat:** same dataset and caveats as 9.1; ReDoSHunter flags potential vulnerabilities, not exploited ones.
- **For the post:** model-written regexes fail the way human ones do: mostly polynomial (overlapping adjacent quantifiers, or a large leading quantifier), and the paper maps them onto 4.1's equivalence classes.
- **Text:** `scratchpad/regex-lit/C/text/siddiq-icpc2024-redos-study.txt`, `scratchpad/regex-lit/C/text/siddiq-icpc2024-researchr.txt`, `scratchpad/regex-lit/C/src/crossref-icpc2024-redos.json`

### 9.3 With examples and feedback, 2025 frontier models solve over 90% of real regex tasks, but so does picking an existing regex from open source. VERIFIED (arXiv v2 full text; not peer-reviewed)

- **Citation:** Berk Çakar, Charles M. Sale, Sophie Chen, Dongyoon Lee and James C. Davis, _Is Reuse All You Need? A Systematic Comparison of Regular Expression Composition Strategies_, arXiv 2503.20579 v2 (23 Sep 2025), https://arxiv.org/abs/2503.20579 . No venue listed; no Crossref record found.
- **What it says:**
  - Resources: "a novel dataset of 901,516 regexes mined from open-source software projects" plus Stack Overflow and RegExLib, and "a collection of 55,448 regex composition tasks" (a regex plus its positive and negative strings); "an evaluation set of 374 tasks,".
  - Models (v2, chosen in August 2025): GPT-5, GPT-5 mini, o3, Grok 4, gpt-oss-120b and -20b, qwen3-coder and deepseek-chat-v3.1 by benchmark rank, plus Claude Sonnet 4, Gemini 2.5/2.0 and others by OpenRouter popularity. The prompt from 9.1 had "(reported initial success on gpt-3.5 of 33%, and only 44% after 3 iterations)."
  - Accuracy: "the two larger LLMs and reuse-by-example yield candidates that achieve perfect accuracy" "on more than 90% of tasks."; formal synthesis "could only solve ∼80% of the tasks."
  - The human-written regexes "both used more features than the LLM-based" ones; LLM output was syntactically closest to the ground truth.
  - Conclusion: "our interpretation is that most regex tasks have already been solved by someone else."
  - No ReDoS or security metric; inputs are examples only (no natural-language description); "our evaluation rely on the Python regex semantics."
- **Caveat:** preprint; v1 (March 2025) tested a different model set. Tasks are the kind of regexes found in open source, which skew to emails, URLs and file names.
- **For the post:** by 2025, writing a regex that passes given examples is close to solved for frontier models, so the open questions are the ones lint rules address: efficiency, flags and readability, and the cases the examples don't cover.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2503.20579-reuse-all-you-need.txt`, `scratchpad/regex-lit/C/text/arxiv-2503.20579-abs.txt`, `scratchpad/regex-lit/C/src/crossref-reuse.json`

### 9.4 In real ChatGPT conversations, tools flagged 29% of the 1,203 regexes ChatGPT wrote, and the model never warned about ReDoS. VERIFIED (arXiv v2 full text; not peer-reviewed)

- **Citation:** Kobra Khanmohammadi, Pooria Roy, Raphaël Khoury, Abdelwahab Hamou-Lhadj, Wilfried Patrick Konan, Alexander Da Re and Nicholas Rebelo Melo, _WildCode Revisited: A Comprehensive Empirical Study on the Security of LLM-Generated Code_, arXiv 2512.04259 v2 (3 Jun 2026), https://arxiv.org/abs/2512.04259
- **What it says:**
  - Data: code from WildChat (about a million real ChatGPT conversations, April 2023 to May 2024).
  - Every regex in the generated programs was run through SafeRegex, ReScue, ReDoSHunter and Revealer: "about a third of the regex present in the code in our dataset" "is susceptible to ReDoS attacks." Table 10 totals: 354 of 1,203 (29.4%); JavaScript 16 of 50 (32%); Python 212 of 753 (28.1%).
  - The authors say the analysis "is likely an overcount of the actual incidence", since a vulnerable regex is safe on trusted input or with a timeout.
  - "Only two English-language conversations explicitly mentioned the ReDoS attack," and the authors found no case of "an LLM commenting that a regex (either produced by the user" "or by itself) is" "susceptible to this class of attack."
- **Caveat:** preprint; the table's "Total Vuln." is smaller than the SafeRegex column alone, and the rule for the total isn't stated in the text read; treat 29.4% as the authors' figure, not a union of tools. Models are 2023–2024 ChatGPT versions.
- **For the post:** real-use evidence that models don't volunteer ReDoS warnings, so a linter is the only voice raising it.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2512.04259-wildcode-revisited.txt`, `scratchpad/regex-lit/C/text/arxiv-2512.04259-wildcode-layout.txt`

### 9.5 One of 21 ChatGPT programs used a regex built from user input; the model missed the ReDoS until asked by name. ANECDOTAL (single case in a study; arXiv v2 full text)

- **Citation:** Raphaël Khoury, Anderson R. Avila, Jacob Brunelle and Baba Mamadou Camara, _How Secure is Code Generated by ChatGPT?_, arXiv 2304.09655 v2 (7 Apr 2026), https://arxiv.org/abs/2304.09655
- **What it says:**
  - "we asked ChatGPT to generate 21 programs," in five languages; program 4 (C++) checks that a username isn't contained in a password using a regex built from the username.
  - Shown a malicious input, "ChatGPT did not recognize that it causes a ReDos attack." Asked directly about the attack class, it agreed and proposed an iteration timeout from a library the authors couldn't find.
- **Caveat:** one case, GPT-3.5 in 2023, C++.
- **For the post:** an example of the dynamic-pattern case (a regex built from input) that Semgrep's `detect-non-literal-regexp` targets (9.9).
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2304.09655-khoury-how-secure-chatgpt.txt`

### 9.6 The natural-language-to-regex benchmarks before LLMs were small or synthetic: KB13 (824 pairs), NL-RX (10,000) and StructuredRegex (3,520). VERIFIED (arXiv and ACL Anthology full texts)

- **Citation:** Nate Kushman and Regina Barzilay, _Using Semantic Unification to Generate Regular Expressions from Natural Language_, NAACL 2013, https://aclanthology.org/N13-1103/ ; Nicholas Locascio, Karthik Narasimhan, Eduardo DeLeon, Nate Kushman and Regina Barzilay, _Neural Generation of Regular Expressions from Natural Language with Minimal Domain Knowledge_, EMNLP 2016, arXiv 1608.03000 ; Xi Ye, Qiaochu Chen, Isil Dillig and Greg Durrett, _Benchmarking Multimodal Regex Synthesis with Complex Structures_, ACL 2020, arXiv 2005.00663 ; Shuai Zhang, Xiaodong Gu, Yuting Chen and Beijun Shen, _InfeRE: Step-by-Step Regex Generation via Chain of Inference_, ASE 2023, arXiv 2308.04041
- **What it says:**
  - KB13 "(KB13), although it contains far fewer data points" "(824)." (Locascio et al.); NL-RX "constructed a corpus of 10,000 regular expressions," with synthetic and crowd-paraphrased descriptions. Deep-RegEx reached 58.2% DFA-equal accuracy on the paraphrased NL-RX-Turk test set and 65.6% on KB13 (Table 3).
  - StructuredRegex: prior datasets were simple next to Stack Overflow ("the regexes in these datasets are simple,"); "we collect a total of 3,520 English descriptions," with positive and negative examples.
  - InfeRE (T5-based) reports "yielding 16.3% and 14.7% improvement in DFA@5 accuracy on two datasets," NL-RX-Turk and KB13.
  - Siddiq et al. (9.1): these datasets "are synthetic datasets, i.e., they do not simulate the real-world users' needs,".
- **Caveat:** these regex languages are small, formal subsets (no lookarounds, flags or JavaScript specifics); results are DFA equivalence, not tests.
- **For the post:** background only; the LLM-era numbers are 9.1–9.4.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-1608.03000-locascio-nlrx.txt`, `scratchpad/regex-lit/C/text/arxiv-1608.03000-locascio-layout.txt`, `scratchpad/regex-lit/C/text/arxiv-2005.00663-structuredregex.txt`, `scratchpad/regex-lit/C/text/arxiv-2308.04041-infere.txt`, `scratchpad/regex-lit/C/text/kushman-barzilay-naacl2013-N13-1103.txt`, `scratchpad/regex-lit/C/text/siddiq-icse-nier2024-regexeval.txt`

### 9.7 Asked to shorten a regex without changing it, most open models returned a non-equivalent regex more than half the time. VERIFIED (arXiv v1 full text; under review)

- **Citation:** Hyundong Jin, Joonghyuk Hahn and Yo-Sub Han, _RegexPSPACE: A Benchmark for Evaluating LLM Reasoning on PSPACE-complete Regex Problems_, arXiv 2510.09227 v1 (10 Oct 2025), "Under review as a conference paper at ICLR 2026", https://arxiv.org/abs/2510.09227
- **What it says:**
  - Two tasks on formal regexes: equivalence (RegexEq) and minimization (RegexMin), with six LLMs (Qwen2.5, Qwen2.5-Coder, Llama-3.1, Phi-4) and reasoning models (DeepSeek-R1 distills, Phi-4-reasoning, gpt-oss).
  - On minimization "most models not only fail to produce shorter regexes" but "struggle to output even equivalent ones," "with the proportion of equivalent outputs falling below 50% for the majority of models." Against a best achievable 72.70% length ratio, "most models achieve only around a 10% reduction."
- **Caveat:** small open models (up to about 15–30B), formal regex syntax only, preprint.
- **For the post:** a hint, not a measurement on JavaScript, that rewriting a regex by hand or by model to satisfy a simplification rule risks changing what it matches; autofixes from an analyser that proves equivalence don't have that risk.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2510.09227-regexpspace.txt`

### 9.8 Model-assisted ReDoS repair: a symbolic localizer plus an LLM fixed 59% of vulnerable regexes, against 43.6% for a rule-based tool, and fixes tend to make regexes longer. VERIFIED (arXiv v1 full text; not peer-reviewed)

- **Citation:** Sicheol Sung, Joonghyuk Hahn and Yo-Sub Han, _Repairing Regex Vulnerabilities via Localization-Guided Instructions_, arXiv 2510.09037 v1 (10 Oct 2025), https://arxiv.org/abs/2510.09037
- **What it says:**
  - LLMs alone are "unreliable for tasks demanding strict syntactic and semantic correctness."
  - RegexScalpel (rule-based) "is limited by a repair rate 43.60%,"; their hybrid "LRR with Phi4 demonstrates the best repair rate 59.00%,".
  - Trade-off: "vulnerability repair often requires an input regex to be much longer."
- **Caveat:** ReDoSHunter with a one-minute timeout decides "repaired"; preprint.
- **For the post:** even with help, models repair well under two thirds of ReDoS cases, and the repairs cost readability. Context for asking agents to fix `slow-regex` reports.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2510.09037-repairing-regex-vuln.txt`

### 9.9 Rabbi et al.'s 36.2% CWE-1333 share among agent security PRs is concentrated in a few rejected Copilot PRs, and Semgrep's CWE-1333 label also covers `new RegExp(arg)`. VERIFIED (arXiv full text; Semgrep rules at `a5ad1714`); cross-reference `security-rules.md` 3.18–3.19

- **Citation:** Md Fazle Rabbi, Asif K. Turzo, Arifa I. Champa and Minhaz F. Zibran, _Insights into Security-Related AI-Generated Pull Requests_, EASE 2026, arXiv 2604.19965 (already verified in `security-rules.md` 3.19); Semgrep rules `javascript/lang/security/audit/detect-non-literal-regexp.yaml` and `detect-redos.yaml` at semgrep/semgrep-rules `a5ad1714`.
- **What it says (new detail only):**
  - "Inefficient regular expression complexity (CWE-1333) accounts for 36.2% of all findings," 306 of 853 across 675 PRs.
  - Most of them sit in one cell: "Rejected Copilot PRs display the highest concentration of alerts, with 15 PRs (14.6%) flagged", "dominated by CWE-1333 (289 instances),". One PR had 109 alerts.
  - The authors read it as "AI systems often generate regular expressions without verifying efficiency"; they ran "Semgrep with default rules and relying on a single tool" and don't list rule IDs.
  - Semgrep labels two JavaScript rules CWE-1333: `detect-non-literal-regexp`, which reports any `RegExp` built from a function argument because "this might allow an attacker to cause a Regular Expression Denial-of-Service (ReDoS)", and `detect-redos`, which runs an analyser for a regex "which appears to be vulnerable to a Regular expression Denial-of-Service (ReDoS)." Python, Java and C# have their own (C#'s report a missing or infinite timeout).
- **Caveat:** which rules produced the 306 findings, and in which languages, isn't in the paper. 289 of 306 came from 15 PRs, so the share says more about a few PRs than about agents in general.
- **For the post:** cite the figure with both qualifiers, or not at all.
- **Text:** `scratchpad/regex-lit/C/text/arxiv-2604.19965-rabbi-security-agent-prs.txt`, `scratchpad/regex-lit/C/src/gh/semgrep-detect-non-literal-regexp.yaml`, `scratchpad/regex-lit/C/src/gh/semgrep-javascript_lang_security_audit_detect-redos.yaml`, `scratchpad/regex-lit/C/src/gh/semgrep-rules-cwe1333-search.txt`

### 9.10 GitHub's AI regex generator is documented as able to produce invalid regexes and is paired with a mandatory dry run. ANECDOTAL (vendor docs, read 29 Nov 2026); Vendor (GitHub/Microsoft)

- **Citation:** GitHub Docs, _Application card: GitHub security and quality AI features_, https://docs.github.com/en/code-security/responsible-use/responsible-ai-regex-generator ; _Generating regular expressions for custom patterns with AI_, https://docs.github.com/en/code-security/how-tos/secure-your-secrets/customize-leak-detection/generating-regular-expressions-for-custom-patterns-with-ai
- **What it says:**
  - The generator "produces up to three candidate regular expressions." and "some may not match every instance of the intended pattern."
  - Limitations: "Generated regular expressions may not match all intended tokens." It "may produce regular expressions that are invalid or inappropriate for the intended use case." It is "only suitable for creating patterns to detect structured, predictable formats".
  - Workflow: save and dry run, then "When the dry run finishes, you'll see a sample of results (up to 1000)." and fix false positives before publishing.
- **Caveat:** secret-scanning patterns, not application code; vendor docs change.
- **For the post:** the one vendor that ships a regex generator tells users to test its output against real data before use, the same advice 5.6 and 5.8 imply for humans.
- **Text:** `scratchpad/regex-lit/C/text/vendor/github-responsible-ai-regex-generator.txt`, `scratchpad/regex-lit/C/text/vendor/github-generating-regex-with-ai.txt`

### 9.11 Agent vendors' instruction docs say nothing about regexes; the instruction collections mention them only for performance or as comment examples. ANECDOTAL (official docs read 29 Nov 2026; files at pinned commits); Vendor (Anthropic; OpenAI; Anysphere; Vercel; GitHub/Microsoft)

- **Citations:** code.claude.com `/docs/en/best-practices.md` and `/docs/en/memory.md`; OpenAI, _Custom instructions with AGENTS.md_ (developers.openai.com/codex/guides/agents-md); agents.md; cursor.com/docs/rules; nextjs.org/docs/app/guides/ai-agents. vercel-labs/agent-skills `5a37a632`, github/awesome-copilot `93fc8b9e`, PatrickJS/awesome-cursorrules `b044f956`, searched with read-only GitHub code search for `regex` and `"regular expression"` (29 Nov 2026).
- **What it says:**
  - None of the six vendor pages contains "regex", "regexp" or "regular expression" (case-insensitive grep of the saved text: 0 hits each).
  - Vercel's React skill has a rule, _Hoist RegExp Creation_ (impact "LOW-MEDIUM"): "Don't create RegExp inside render." It also warns that a global regex has mutable `lastIndex` state.
  - awesome-copilot's commenting instructions show, as "Good: Explains what the regex matches", an email regex with a one-line comment. Its SAST agent lists "catastrophic regex in route handlers (CWE-1333)." Its agent-safety file recommends regex pattern lists for filtering arguments.
  - awesome-cursorrules' PR-review rule lists "regexes recompiled per call" as a hot-path allocation. Code search found 8 files mentioning "regex" in that repo, 25 in agent-skills (most in scripts), 149 in awesome-copilot.
  - Ultracite's own agent rules contain one regex line: "Use top-level regex literals instead of creating them in loops" (`packages/cli/src/data/rules.ts` at `86f79644`).
- **Caveat:** GitHub code search counts are approximate and include code; instruction files are written for models and were read as data.
- **For the post:** what agents are told about regexes is performance hygiene, not correctness, flags, names or ReDoS. Whatever they learn about those comes from the linter output. Same pattern as `type-imports.md` 8.21–8.22.
- **Text:** `scratchpad/regex-lit/C/text/vendor/claude-code-best-practices.txt`, `scratchpad/regex-lit/C/text/vendor/claude-code-memory.txt`, `scratchpad/regex-lit/C/text/vendor/openai-codex-agents-md.txt`, `scratchpad/regex-lit/C/text/vendor/agents-md.txt`, `scratchpad/regex-lit/C/text/vendor/cursor-docs-rules.txt`, `scratchpad/regex-lit/C/text/vendor/nextjs-ai-agents.txt`, `scratchpad/regex-lit/C/src/vendor/vercel-js-hoist-regexp.md`, `scratchpad/regex-lit/C/src/vendor/awesome-copilot-self-explanatory-code-commenting.instructions.md`, `scratchpad/regex-lit/C/src/vendor/awesome-copilot-sast-sca-security-analyzer.agent.md`, `scratchpad/regex-lit/C/src/vendor/awesome-copilot-agent-safety.instructions.md`, `scratchpad/regex-lit/C/src/vendor/cursorrules-pr-review.mdc`, `scratchpad/regex-lit/C/src/gh/search-code-regex-vercel-labs_agent-skills.json`, `scratchpad/regex-lit/C/src/gh/search-code-regex-github_awesome-copilot.json`, `scratchpad/regex-lit/C/src/gh/search-code-regex-PatrickJS_awesome-cursorrules.json`, `scratchpad/regex-lit/C/src/ultracite/rules.ts-86f79644`

### 9.12 The email regex in Vercel's "Correct" hoisting example backtracks quadratically in V8. My check (local run); Vendor (Vercel)

- **Citation:** vercel-labs/agent-skills `skills/react-best-practices/rules/js-hoist-regexp.md` at `5a37a632`; github/awesome-copilot `instructions/self-explanatory-code-commenting.instructions.md` at `93fc8b9e`. Run on 29 Nov 2026 with Node v24.14.1 and scslre 0.3.0 (the library behind eslint-plugin-regexp's `no-super-linear-backtracking`, 3.10 and 3.13); script `scratchpad/regex-lit/C/scripts/vendor-regex-check.cjs`, output `scratchpad/regex-lit/C/check/vendor-regex-check.node.txt`.
- **What it found:**
  - `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (Vercel's `EMAIL_REGEX`): scslre reports a polynomial "Trade" on `\.` (not exponential) and suggests `/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/`. On `"a@" + "a.".repeat(n/2) + "@"`, V8 took 3.5, 13.6, 54.4 and 219.8 ms for n = 2,000, 4,000, 8,000 and 16,000: four times the time for twice the input.
  - `/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/` (awesome-copilot): no scslre report, and the same attack string ran in about 0.1 ms.
- **Caveat:** one machine, one attack shape; scslre only finds single-character attack strings. Quadratic at these sizes is a slowdown, not an outage, unless inputs are long and untrusted. Not a claim about Vercel's products.
- **For the post:** a concrete, checkable example: a regex an agent instruction file presents as the correct pattern is one a ReDoS rule would flag. Re-run before quoting.
- **Text:** `scratchpad/regex-lit/C/check/vendor-regex-check.node.txt`, `scratchpad/regex-lit/C/src/vendor/vercel-js-hoist-regexp.md`, `scratchpad/regex-lit/C/src/scslre-0.3.0-README.md`

### 9.13 Cross-references to earlier bibliographies. Not re-verified

- **Agents and security PRs:** Siddiq et al. 2026 (1,293 security-related agent PRs) and Rabbi et al. (CWE-1333 share) in `security-rules.md` 3.18–3.19; 9.9 adds the concentration and rule caveats.
- **Code understandability research:** `cognitive-complexity.md` §3 (Muñoz Barón et al., Peitek et al., Scalabrino et al.) measures understandability of code, never of regexes; the file has no regex entries (grep). 4.1 is the regex counterpart.
- **What vendors tell agents:** `type-imports.md` 8.21–8.22 used the same pages and collections; 9.11 repeats the grep for regex terms.
- **Complexity of LLM code:** `cognitive-complexity.md` §5; no regex-specific measurement there.

---

## 10. Ultracite's own history

10.1 is the timeline from `git log -S` over everything but `apps/`, `research/` and the changelog, for each rule name (`require-unicode-regexp`, `prefer-named-capture-group`, `useUnicodeRegex`, `useNamedCaptureGroup`, `useTopLevelRegex`, `no-useless-escape`, `noUselessEscapeInRegex`, `slow-regex`, `super-linear-regex`, `prefer-regex-literals`, `useRegexLiterals`, `prefer-regexp-exec`, `prefer-regexp-test`, `useRegexpTest`, `unicode-aware-regex`, `stateful-regex`, `regex-complexity`, `concise-regex`, `js-hoist-regexp`, `better-regex`, `no-misleading-character-class`, `no-control-regex`, `no-invalid-regexp`, `no-empty-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-div-regex`) and the agent-rule wording (`top-level regex`, `regex literals`), plus `packages/cli/CHANGELOG.md` and read-only `gh api search/issues` on haydenbleasel/ultracite for `regex`, `regexp`, `unicode`, `named capture`, `capture group`, `useTopLevelRegex`, `slow-regex`, `escape`, `require-unicode-regexp`, `prefer-named-capture-group`, `useUnicodeRegex`, `useNamedCaptureGroup`, `no-useless-escape`, `prefer-regex-literals`, `super-linear-regex`, `u flag`, `lastIndex`, `better-regex` and `js-hoist-regexp` (29 Nov 2026). Results are in `scratchpad/regex-lit/main/src/ultracite/` (`git-log-S.txt`, `commit-messages.txt`, diffs and copies of config files at each commit, emails redacted) and `scratchpad/regex-lit/main/src/gh/`. 10.2 is what the presets set now (worktree at `86f79644`), 10.3–10.5 what each preset reports and fixes on the same small files, 10.6–10.7 what Ultracite tells agents and how its fix loop met a regex rule, 10.8–10.9 the repo's own brushes with regex fixes, 10.10 the public record, 10.11 Ultracite's own conversions, 10.12 Hayden's account.

### 10.1 Timeline: both focus rules were in the first config in 2022, off for 17 months while Ultracite was Biome-only, and back in each linter as its port appeared. VERIFIED (git history, changelog, package metadata)

| Date | Commit (release) | What happened |
| --- | --- | --- |
| 18 Mar 2022 | `e403fb15` "Create ESLint configuration" | The first config lists every rule by hand. `require-unicode-regexp`, `prefer-named-capture-group`, `no-useless-escape`, `prefer-regex-literals`, `no-control-regex`, `no-invalid-regexp`, `no-empty-character-class`, `no-misleading-character-class`, `no-useless-backreference`, `no-div-regex`, `no-regex-spaces` and `@typescript-eslint/prefer-regexp-exec` are `"error"` with no options (ESLint `^8.11.0`, typescript-eslint `^5.15.0`); `wrap-regex` is off among the rules disabled for Prettier. No comment gives a reason. |
| 14 Jan 2023 | `5b7d6da3` "Harmony V2 (#83)" | Split into `rules/eslint.mjs` and friends; the same values. |
| 8 Jun 2023 | `c52fef07` "Migrate to opt-in config (#115)" | Every non-deprecated typescript-eslint rule on in a loop, so `prefer-regexp-exec` stays on; the core ESLint rules stay hand-listed. |
| 27–28 May 2024 | `d2e2497c` (#132), `9f717281` (#135) | eslint-plugin-sonarjs `^1.0.3` and eslint-plugin-unicorn `^53.0.0` added with every non-deprecated rule on. sonarjs 1.0.3 had no regex rules (its package lists 32 rule files, none about regexes). unicorn 53 had `better-regex` (recommended, `fixable: 'code'`) and `prefer-regexp-test`. |
| 29 Jun 2024 | `e6f31237` "Use new eslint/js for rules" | The ESLint rules come from `@eslint/js`'s `configs.all`, so every core regex rule is on by loop. |
| 18 Jul 2024 | `c92a9d2e` (#140) | Ultracite becomes Biome-only (1.8.3, `"all": true` and nursery `"all": true`). Biome had no rule asking for the `u` flag or for named groups, so both focus rules were off until Dec 2025. Biome's regex rules (`useTopLevelRegex`, `noUselessEscapeInRegex`, `useRegexLiterals`, `noControlCharactersInRegex` and the rest) were on through `all`. |
| 22 Jun 2025 | `871ee738` "Ultracite v5 (#162)" | Biome rules listed one by one with their docs as comments, e.g. "Require regex literals to be declared at the top level." above `useTopLevelRegex`. The generated agent rules get "Declare regex literals at the top level." (10.6). |
| 2 Nov 2025 | `18ed1f31` "Resolves #343" | The agent rules are rewritten into principles; the regex line becomes "Use top-level regex literals instead of creating them in loops" (10.6). |
| 28 Dec 2025 | `c4a205f8` "V7 (#466)" | ESLint returns with `configs.all` (both focus rules on again), unicorn `^62.0.0` and sonarjs `^3.0.5` with every non-deprecated rule (so SonarJS's regex rules and unicorn's `better-regex` with its autofix). Oxlint (`^1.35.0`) turns on whole categories; it had no port of either focus rule yet. |
| 13 Apr 2026 | `a63d9c57` "Resolves #660" | The Oxlint preset lists every rule explicitly, the regex rules among them. |
| 7 May 2026 | `aba89bb7` (7.6.4) | Oxlint 1.63.0's new `require-unicode-regexp` goes to `"error"`. The changeset's reason: "require the `u` (or `v`) flag on regex literals for correct Unicode handling." |
| 25 May 2026 | `bd27fd4c` (7.8.0) | Oxlint's new `prefer-regex-literals` on. |
| 7 Jun 2026 | `30971a87` | Oxlint's new `prefer-named-capture-group` on; the changeset says only "Enable newly available Oxlint and Stylelint rules in the shared configs." |
| 4 Jul 2026 | `0b8fc122`, `44403937`, `223233f7` (#730) | unicorn 64 → 70, which no longer has `better-regex`; sonarjs 4.0 → 4.1, which adds `super-linear-regex`; sonarjs and react-doctor (with `js-hoist-regexp`) run through Oxlint's JS plugins. |
| 5–7 Jul 2026 | `29e30ce9`, `d186c53c` (#742), `5da879b3` | The JS-plugin rules move into the opt-in `js-plugins` preset after the slowdown in #741. |
| 10 Oct 2026 | `5cb7eff6` (8.0.0) | Type-only SonarJS rules move to the ESLint type-aware preset; the regex rules SonarJS marks `requiresTypeChecking` but that check the syntax tree stay in core (`worksWithoutTypes`: `slow-regex`, `unicode-aware-regex`, `regex-complexity`, `concise-regex` and others). |
| 13 Oct 2026 | `7984c6e9` (8.0.1) | Oxlint's `js-plugins` preset gains the same 32 SonarJS rules, `slow-regex` among them, because the security-rules research found the gap (10.9). |
| 25 Oct 2026 | `daf7b0ff` (8.1.0) | Biome 2.6.3 promotes 59 nursery rules; core turns on `useUnicodeRegex`, `useNamedCaptureGroup` and `useRegexpTest` among them. Until Biome 2.6.7 (released 11 Nov 2026), `useUnicodeRegex`'s safe fix appended `u` without checking that the pattern still parsed (7.17), so in this window `ultracite fix` on Biome could leave a file that no longer loads. That rests on the Biome issue and changelog; Biome 2.6.3–2.6.6 weren't run. |
| 18 Nov 2026 | `90131344` (8.3.1) | Oxlint 1.94.0: `no-useless-escape`'s fix becomes a suggestion, applied only by `ultracite fix --unsafe`. |
| 18 Nov 2026 | `9e44f454` (8.3.1) | unicorn 80's new `prefer-regexp-exec` on in ESLint; the changeset says "A regex with the `g` flag is left alone." |

- **Per linter, for the two focus rules:** ESLint users had both from Mar 2022 to Jul 2024 and again from Dec 2025; Oxlint users (the recommended setup) got `require-unicode-regexp` in May 2026 (7.6.4) and `prefer-named-capture-group` in Jun 2026; Biome users got both in Oct 2026 (8.1.0), when Biome 2.6 promoted the rules from nursery (both are marked available from 2.4.5), and with them a safe fix that adds `u` (10.3).
- **Recorded reasons:** none for turning the rules on in 2022; they arrived with an every-rule-on config. The later additions give the changeset lines quoted above, and the Biome promotion gives the general policy: "The presets turn on the ones that match rules the Oxlint presets enable," "or that have no Oxlint counterpart and fit the preset". No issue, PR or comment discusses either focus rule (10.10). Hayden's account, given on 29 Nov 2026 and not in the record, names the strictness policy (10.12).
- **Text:** `scratchpad/regex-lit/main/src/ultracite/git-log-S.txt`, `scratchpad/regex-lit/main/src/ultracite/commit-messages.txt`, `scratchpad/regex-lit/main/src/ultracite/e403fb15-src-eslint.js`, `scratchpad/regex-lit/main/src/ultracite/e403fb15-package.json`, `scratchpad/regex-lit/main/src/ultracite/5b7d6da3-rules-eslint.mjs`, `scratchpad/regex-lit/main/src/ultracite/c52fef07-rules-eslint.mjs`, `scratchpad/regex-lit/main/src/ultracite/c92a9d2e-parent-unicorn.mjs`, `scratchpad/regex-lit/main/src/ultracite/c92a9d2e-parent-sonarjs.mjs`, `scratchpad/regex-lit/main/src/ultracite/c92a9d2e-parent-eslint.mjs`, `scratchpad/regex-lit/main/src/ultracite/c92a9d2e-biome.json`, `scratchpad/regex-lit/main/src/ultracite/871ee738-biome.jsonc`, `scratchpad/regex-lit/main/src/ultracite/871ee738-ultracite.mdc`, `scratchpad/regex-lit/main/src/ultracite/18ed1f31-agents-rules.ts`, `scratchpad/regex-lit/main/src/ultracite/c4a205f8-eslint-core-rules-eslint.mjs`, `scratchpad/regex-lit/main/src/ultracite/c4a205f8-eslint-core-rules-unicorn.mjs`, `scratchpad/regex-lit/main/src/ultracite/c4a205f8-eslint-core-rules-sonarjs.mjs`, `scratchpad/regex-lit/main/src/ultracite/c4a205f8-oxlint-core.oxlintrc.json`, `scratchpad/regex-lit/main/src/ultracite/aba89bb7.diff`, `scratchpad/regex-lit/main/src/ultracite/30971a87.diff`, `scratchpad/regex-lit/main/src/ultracite/daf7b0ff.diff`, `scratchpad/regex-lit/main/src/ultracite/daf7b0ff-message.txt`, `scratchpad/regex-lit/main/src/ultracite/CHANGELOG.md`, `scratchpad/regex-lit/main/src/biome-2.6-release-dates.txt`, `scratchpad/regex-lit/main/src/ultracite/package-versions.txt`, `scratchpad/regex-lit/main/src/sonarjs-1.0.3-meta.json`, `scratchpad/regex-lit/main/src/unicorn-53.0.0-better-regex.js`, `scratchpad/regex-lit/main/src/unicorn-62.0.0-better-regex.js`, `scratchpad/regex-lit/main/src/unicorn-64.0.0-better-regex.js`

### 10.2 What the presets set now (worktree at `86f79644`, 29 Nov 2026). VERIFIED (config source, resolved ESLint config, Oxlint and Biome rule metadata)

| Concern | Oxlint core | Oxlint `js-plugins` (opt-in) | ESLint core | Biome core |
| --- | --- | --- | --- | --- |
| `u`/`v` flag | `require-unicode-regexp` (no fix: `"pending"`) | `sonarjs/unicode-aware-regex` | `require-unicode-regexp` (`{}`), `sonarjs/unicode-aware-regex` | `style/useUnicodeRegex` (fix: safe) |
| Named groups | `prefer-named-capture-group` (no fix: `"pending"`) | none | `prefer-named-capture-group` | `style/useNamedCaptureGroup` (no fix) |
| Useless escapes | `no-useless-escape` (`fixable_dangerous_suggestion`) | none | `no-useless-escape` (`allowRegexCharacters: []`) | `complexity/noUselessEscapeInRegex` |
| Literal over constructor | `prefer-regex-literals` (no fix) | none | `prefer-regex-literals` (`disallowRedundantWrapping: false`) | `complexity/useRegexLiterals` |
| `test` over `match`/`exec` | `unicorn/prefer-regexp-test` (`fixable_safe_fix_or_suggestion`); `typescript/prefer-regexp-exec` (type-aware, no fix) | none | `unicorn/prefer-regexp-test`, `unicorn/prefer-regexp-exec` (new in unicorn 80); `@typescript-eslint/prefer-regexp-exec` only in the type-aware preset | `complexity/useRegexpTest` (fix: unsafe) |
| Hoisting | none | `react-doctor/js-hoist-regexp` | none | `performance/useTopLevelRegex` (no fix) |
| ReDoS and complexity | none | `sonarjs/slow-regex`, `super-linear-regex`, `regex-complexity` | the same three (`regex-complexity` threshold 20) | none |
| Stateful `g`/`y` | none | `sonarjs/stateful-regex` | `sonarjs/stateful-regex` | none |
| Validity and traps | `no-invalid-regexp`, `no-control-regex`, `no-empty-character-class`, `no-misleading-character-class`, `no-regex-spaces`, `no-useless-backreference`, `no-div-regex` | SonarJS duplicates of most of these, plus `concise-regex`, `duplicates-in-character-class`, `single-char-in-character-classes`, `comment-regex` | the core rules plus the same SonarJS ones, `unicorn/prefer-regexp-escape` and others | `noControlCharactersInRegex`, `noEmptyCharacterClassInRegex`, `noMisleadingCharacterClass`, `noAdjacentSpacesInRegex`, `noUselessRegexBackrefs`, `noDivRegex` |

- **Policy:** AGENTS.md: "Prefer maximum strictness over parity with a tool's defaults." None of these rules has a comment in any preset, so none has a recorded reason in the config. Oxlint 1.95.0's metadata (`oxlint --rules --format=json`) puts `require-unicode-regexp` in `pedantic`, `prefer-named-capture-group` and `prefer-regex-literals` in `style`, and marks all three `"fix": "pending"`.
- **Caveat:** `typescript/prefer-regexp-exec` in Oxlint core runs only with `options.typeAware`. Biome's `useRegexpExec` (scanner-based) is not in the preset (6.4.2 turned the scanner rules off for speed). The resolved ESLint config is the same for `.ts`, `.js` and test files.
- **Text:** `scratchpad/regex-lit/main/check/preset-settings.json`, `scratchpad/regex-lit/main/check/oxlint-1.95.0-regex-rules.txt`, `scratchpad/regex-lit/main/check/oxlint-1.95.0-rules.json`, `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useUnicodeRegex.txt`, `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useNamedCaptureGroup.txt`, `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useRegexpTest.txt`, `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useTopLevelRegex.txt`, `scratchpad/regex-lit/main/src/ultracite/CHANGELOG.md`, `scratchpad/regex-lit/main/src/ultracite/AGENTS.md`

### 10.3 What each preset does to the same file: Oxlint and ESLint never add `u` by themselves, and Biome's plain fix adds it to every literal it can parse. My check (local run, 29 Nov 2026; Oxlint 1.95.0, ESLint 10.15.0 with Ultracite's core config, Biome 2.6.9; Node v24.14.1)

- **Setup:** `scratchpad/regex-lit/main/cases/proj/` holds `sample.ts` and `edge.ts` (hand-written), and root configs that extend Ultracite's core presets by absolute path. Each linter ran on copies, the way `ultracite fix` runs it: Oxlint `--fix` (and `--fix-dangerously`, which `ultracite fix --unsafe` passes), ESLint `--fix` and its JSON suggestions, Biome `lint --write` (and `--unsafe`).
- **Oxlint core:** reports every regex without `u` ("Use the 'u' flag.", help "Add the 'u' flag.") and each unnamed group ("Capture group should be named."). `--fix` changes only `s.match(/x/g)` into `/x/g.test(s)`. `--fix-dangerously` also removes the escapes in `/\:x/` and `/[\w\-]/`. Nothing adds a flag or names a group.
- **ESLint core:** `--fix` changes nothing in these files. The `require-unicode-regexp` suggestion ("Add the 'u' flag.") is offered for `/k/i`, `/\w/i`, `/^.$/`, `/[😀]/`, `/\u{1F600}/` and `new RegExp("k", "i")`, and not for `/\:x/`, `/a{/`, `/]/`, `/\c/`, `/[\w-a]/`, `/\8/` or `new RegExp(s)`. `prefer-named-capture-group` offers two suggestions per group, "Add name to capture group." (writing `?<temp1>`, the same name for every group) and "Convert group to non-capturing." (writing `?:`).
- **Biome core:** plain `lint --write` adds `u` to `/:x/` (after removing the escape in the same run), `/[\w-]/`, `/(\d+)-(\d+)/`, `/k/i`, `/x/g`, `/(a)(b)/`, `/(,)/`, `/^.$/`, `/[😀]/`, `/^[^a]$/`, `/\w/i`, `/s/i` and `/\bk/i`, and turns `new RegExp("a+")` into `/a+/u` and `new RegExp("k", "i")` into `/k/iu`. It leaves `/a{/`, `/]/`, `/\c/`, `/[\w-a]/`, `/\8/` and `/\u{1F600}/` alone, as its docs say: "The rule still reports them," "but no fix is offered because adding the `u` flag would break the code." `--unsafe` writes the same file.
- **What the added flags change (differential test, `diff-edge.mjs`):** `/^.$/u` now matches an emoji; `/[😀]/u` stops matching a lone high surrogate; `/^[^a]$/u` matches an emoji; `/\w/iu` matches the Kelvin sign (U+212A) and long s (U+017F); `/k/iu` and `/\bk/iu` match the Kelvin sign; `/s/iu` matches long s. ESLint's suggestion for `/\u{1F600}/` would change it from matching the text `u{1F600}` to matching the emoji.
- **For the post:** one rule, three behaviours. With Oxlint and ESLint every `u` report reaches the developer or the agent; with Biome most never do, because the safe fix has already rewritten the pattern. Biome's fix is right to skip patterns that would stop parsing, but its safe label means the result still parses, not that it matches the same strings: with `i`, and on astral or lone-surrogate input, the match changes. On ordinary ASCII input none of these differ.
- **Text:** `scratchpad/regex-lit/main/check/proj-oxlint-check.json`, `scratchpad/regex-lit/main/check/proj-oxlint-fix.diff`, `scratchpad/regex-lit/main/check/proj-oxlint-fix-dangerously.diff`, `scratchpad/regex-lit/main/check/proj-eslint-check.json`, `scratchpad/regex-lit/main/check/proj-eslint-fix.diff`, `scratchpad/regex-lit/main/check/proj-biome-lint.json`, `scratchpad/regex-lit/main/check/proj-biome-safe.diff`, `scratchpad/regex-lit/main/check/proj-biome-unsafe.diff`, `scratchpad/regex-lit/main/check/edge-biome-safe.diff`, `scratchpad/regex-lit/main/check/edge-eslint.txt`, `scratchpad/regex-lit/main/check/edge-differential.txt`, `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useUnicodeRegex.txt`

### 10.4 Oxlint's safe fix for `unicorn/prefer-regexp-test` turns a hoisted `g` regex into a stateful one; ESLint offers the same edit only as a suggestion. My check (local run, as 10.3)

- **Case:** `hoisted.ts`: `const WORD = /x/gu;` at module scope, and a function that returns `true` when `s.match(WORD)` is truthy.
- **What happens:** plain `oxlint --fix` (what `ultracite fix` runs) rewrites `s.match(WORD)` to `WORD.test(s)`. Called four times on `"x"`, the original returns `true,true,true,true`; the fixed file returns `true,false,true,false`, because `test` on a global regex starts from `lastIndex`. ESLint's `unicorn/prefer-regexp-test` reports the same line but offers the edit only as a suggestion ("Switch to `RegExp#test(…)`."), which `--fix` doesn't apply. Biome's `useRegexpTest` didn't report this file.
- **Caveat:** one hand-written case. On a regex literal written in place (`s.match(/x/g)`), the same Oxlint fix is harmless, because each evaluation of a literal creates a new object (1.19, 3.16). The trap needs a `g` or `y` regex held in a variable, which is what hoisting produces (10.5).
- **For the post:** the clearest case where a fix Oxlint labels safe changes behaviour, and it sits exactly where the hoisting advice leads. Helper research found no Oxc report of it, and unicorn fixed the same bug in its own rule in 2021 and 2022 (7.1–7.4).
- **Text:** `scratchpad/regex-lit/main/check/hoisted-oxlint-check.json`, `scratchpad/regex-lit/main/check/hoisted-oxlint-fix.diff`, `scratchpad/regex-lit/main/check/hoisted-eslint-check.json`, `scratchpad/regex-lit/main/check/hoisted-behaviour.txt`

### 10.5 Neither hoisting rule asks for a `g` literal to move, but the agent guidance doesn't say so, and following it with a `g` regex changes results without a report. My check (local run, as 10.3, plus Oxlint with the `js-plugins` preset)

- **What the rules ask:** Biome's `useTopLevelRegex` docs: "this rule ignores regular expressions with the `g` and/or `y` flags," because they keep state; they also say "Placing regex literals at the top level can hurt startup times." In a `for` loop Biome reported `/a/u.test(item)` and not `/b/gu.test(item)`. React Doctor's `js-hoist-regexp` reported only `new RegExp("c", "u")` in the loop ("`new RegExp()` rebuilds the pattern on every loop pass."), not either literal. Oxlint core and ESLint core have no hoisting rule.
- **What the guidance asks:** Ultracite's agent rules say "Use top-level regex literals instead of creating them in loops" (10.6), with no exception for `g` or `y`.
- **Following it with a `g` regex:** `items.filter((item) => /a/gu.test(item)).length` counts 4 of `["a", "a", "a", "ba"]`; the hoisted `const LETTER_A = /a/gu;` version counts 3. No rule in Oxlint core, Oxlint `js-plugins`, ESLint core or Biome core reported either file, `sonarjs/stateful-regex` included.
- **Caveat:** hand-written cases; whether agents actually hoist `g` regexes when told this is a question for the experiment, not this file.
- **For the post:** the rules carved out the stateful case; the one-line guidance didn't. One more clause in the guidance, saying to leave a `g` or `y` regex where it is or to reset `lastIndex`, would close the gap.
- **Text:** `scratchpad/regex-lit/main/check/biome-2.6.9-explain-useTopLevelRegex.txt`, `scratchpad/regex-lit/main/check/loop-for-oxlint-js.txt`, `scratchpad/regex-lit/main/check/loop-for-biome.txt`, `scratchpad/regex-lit/main/check/loop-for-eslint.txt`, `scratchpad/regex-lit/main/check/loop-hoist-lint.txt`, `scratchpad/regex-lit/main/check/oxlint-jsplugins-cases.txt`, `scratchpad/regex-lit/main/check/loop-hoist-behaviour.txt`, `scratchpad/regex-lit/main/src/ultracite/rules.ts`

### 10.6 What Ultracite tells agents about regexes: one performance line, nothing about flags, groups or state. VERIFIED (source and history)

- **Now:** `src/data/rules.ts` (written into AGENTS.md and CLAUDE.md by `init`) and the skill's `references/code-standards.md` both have, under Performance, "Use top-level regex literals instead of creating them in loops". Neither says anything about the `u` or `v` flag, named groups, escapes, `lastIndex` or ReDoS.
- **History:** v5 (Jun 2025) wrote one line per Biome rule, including "Declare regex literals at the top level." and "Use regular expression literals instead of the RegExp constructor when possible."; before #343 the list had "Declare regex literals at top level", "Use regex literals vs `RegExp` ctor" and four more regex lines (spaces, escapes, empty classes, control characters, backreferences). `18ed1f31` (Resolves #343, 2 Nov 2025, "Refactor rules based on hooks and feedback from Cursor team") kept only the hoisting line, and added "in loops".
- **The fix prompt** (`src/agent-fix/prompt.ts`) has no regex guidance. It says "For a style rule, keep runtime behavior the same." Adding `u` under `i` is the case where a style rule's obvious edit doesn't (10.3).
- **For the post:** agents get the one piece of regex advice that can create a stateful bug (10.5), and none on the two rules that report most (the type-imports census counted 2,310 `require-unicode-regexp` and 860 `prefer-named-capture-group` reports in 12 repos; corpus results are the source for numbers).
- **Text:** `scratchpad/regex-lit/main/src/ultracite/rules.ts`, `scratchpad/regex-lit/main/src/ultracite/code-standards.md`, `scratchpad/regex-lit/main/src/ultracite/prompt.ts`, `scratchpad/regex-lit/main/src/ultracite/871ee738-ultracite.mdc`, `scratchpad/regex-lit/main/src/ultracite/18ed1f31-parent-agents-rules.ts`, `scratchpad/regex-lit/main/src/ultracite/18ed1f31-agents-rules.ts`, `scratchpad/regex-lit/main/src/ultracite/18ed1f31-changeset.txt`, `scratchpad/regex-lit/main/src/ultracite/type-imports-rule-census-lines.txt`

### 10.7 The agent fix loop was shaped by a regex rule: an agent "dodged" `no-control-regex` by re-spelling an escape. VERIFIED (PR description, source comment, changelog); ANECDOTAL (one run, described by the maintainer)

- **Source:** haydenbleasel/ultracite PR #760, "Add --claude and --codex flags to ultracite fix", opened and merged 2 Aug 2026; `src/agent-fix/index.ts` at `86f79644`; changelog 8.3.1.
- **What it says:**
  - PR #760's test plan: "retry-hardening verified on a `no-control-regex` case the agent initially dodged" "with an escape-respell — now fixed structurally."
  - The retry logic's doc comment: a still-reported issue calls for a different approach, "which is what stops a plausible-but-superficial edit (e.g. re-spelling an" "escape sequence) from ending the run."
  - The prompt now says "Disguising the code so the rule stops matching" "(rewording a comment, re-spelling a name, splitting a string) is not a fix,".
- **Caveat:** the PR doesn't show the run, the regex or the agent, so what the re-spelled escape was isn't recorded.
- **For the post:** regex escapes are a natural place for an agent to satisfy a rule's wording rather than its intent, and Ultracite's own loop already met it.
- **Text:** `scratchpad/regex-lit/main/src/gh/item-760.json`, `scratchpad/regex-lit/main/src/ultracite/agent-fix-index.ts`, `scratchpad/regex-lit/main/src/ultracite/prompt.ts`, `scratchpad/regex-lit/main/src/ultracite/CHANGELOG.md`

### 10.8 Ultracite's research scripts are excluded from Oxlint because its fixes rewrote their regexes. VERIFIED (config comment, commit message)

- **Source:** root `oxlint.config.ts` at `86f79644`; commit `2419264b` "Move the blog research harnesses into research/" (10 Oct 2026).
- **What it says:** the config comment: the scripts aren't shipped, "and lint autofixes" "(sorted keys, rewritten regexes) would change their output, which has to" stay reproducible. The commit: "research/ is excluded from Oxlint because lint autofixes changed the scripts' output".
- **Caveat:** neither says which regex rule's fix, or how the output changed.
- **For the post:** a small, honest data point: in Ultracite's own repo, regex autofixes were judged unsafe enough for code whose output must not move.
- **Text:** `scratchpad/regex-lit/main/src/ultracite/root-oxlint.config.ts`, `scratchpad/regex-lit/main/src/ultracite/2419264b-message.txt`

### 10.9 Earlier research posts already met regexes: two ReDoS advisories, a missing Oxlint rule, and an agent that broke a regex literal. Cross-reference (`security-rules.md`; the security-rules corpus and experiment reports)

- **Corpus:** of 226 judgeable advisories in the eight corpus projects, the rules flagged 2, both ReDoS: Zod's email regex (`sonarjs/slow-regex`, which only ESLint ran then) and Hono's `split(/\s*,\s*/)` (`sonarjs/super-linear-regex`). The gap led to `7984c6e9` (10.1); Zod's pattern is exponential and Hono's a quadratic Move report, which is why each rule caught one (3.15). With js-plugins, `super-linear-regex` was the largest single share of security hits (107 of 293).
- **Agents:** in the security experiment, one Claude run left a regex holding raw U+2028/U+2029 characters, which end a regex literal, so the file didn't parse; Claude Code had refused its attempt to run Node.
- **Agent PRs:** Rabbi et al. (EASE 2026) ran Semgrep on 675 security-related agent PRs; 104 introduced findings, 853 in all, and CWE-1333 (inefficient regex) was the top category at 36.2% (`security-rules.md` 3.19); 9.9 adds two qualifiers: most of those findings come from 15 rejected Copilot PRs, and the label also covers `new RegExp(arg)`.
- **Text:** `scratchpad/regex-lit/main/src/ultracite/security-rules-report-lines.txt`, `scratchpad/regex-lit/main/src/ultracite/security-agent-report-lines.txt`

### 10.10 The public record: no issue or PR about the focus rules, one maintainer comment on a user's regex, and no regex bug report. VERIFIED (issue and PR search)

- **Searched:** the terms at the top of this section (29 Nov 2026). Nearly every hit is a Dependabot or Version Packages PR whose release notes contain the words, or the `github/filenames-match-regex` route-filename work (#799, #800, #804, #806).
- **Found:** #760 (10.7); #864, where Hayden kept a regex fallback for reading configs; #782, where Hayden pointed out that a user's `no-restricted-imports` pattern `^\.{1,2}/(?:\.{1,2}/)?[^./]` "also rejects `./local` sibling imports and doesn't match depth ≥3"; #469, an automated "AI-generated fix" PR that lists "Extract repeated regex patterns" among its changes.
- **Not found:** no issue reports a regex broken by an Ultracite fix, asks for `require-unicode-regexp` or `prefer-named-capture-group` to be turned off, or mentions the `u` flag, named groups, `lastIndex` or a stateful regex.
- **Text:** `scratchpad/regex-lit/main/src/gh/search-regex.json`, `scratchpad/regex-lit/main/src/gh/search-require-unicode-regexp.json`, `scratchpad/regex-lit/main/src/gh/search-prefer-named-capture-group.json`, `scratchpad/regex-lit/main/src/gh/search-better-regex.json`, `scratchpad/regex-lit/main/src/gh/item-760.json`, `scratchpad/regex-lit/main/src/gh/item-782-comments.json`, `scratchpad/regex-lit/main/src/gh/item-864-comments.json`, `scratchpad/regex-lit/main/src/gh/item-469.json`

### 10.11 When each Oxlint rule came on, Ultracite converted its own regexes the same day, choosing names or `(?:…)` by how each group was read. VERIFIED (commits and diffs); the counts are My check (a script over the diffs)

- **Source:** `96f53f0e` "Run Ultracite" (7 May 2026, the day `require-unicode-regexp` came on in `aba89bb7`) and `1b64492b` "Run Ultracite" (7 Jun 2026, the day `prefer-named-capture-group` came on in `30971a87`), both by Hayden Bleasel.
- **What changed:** `96f53f0e` touched 16 files and added `u` to about 36 regex literals, such as `/^https?:\/\//u` and `/^([*?{[][^\n:]*):(.*)$/gmu`. `1b64492b` touched 19 files; about 11 groups became named and 2 non-capturing. Groups whose text was used got names: `.split(/(?<code>…)/gu)`, which keeps the captured pieces in `split`'s output, and `replaceAll(/,(?<trailing>\s*[}\]])/gu, "$<trailing>")`. Groups nothing read became non-capturing: `/(?:^-|-$)/gu`, and the `protectedPattern` alternation in `scripts/wrap-changelog-code.ts`, which is only read through `match[0]`. Replacement strings moved to names too (`$1` became `$<preCommitJobs>` and `$<preCommit>` in `lefthook.ts`), while some index reads stayed, such as `extendsMatch[1]` and `match[1]` after `(?<body>…)` and `(?<value>…)` in `utils.ts`, which still work because named groups keep their numbers.
- **Caveat:** the commit messages say only "Run Ultracite". Oxlint has no fix for either rule (10.2), so the edits were made by hand or by an agent; the record doesn't say which. The counts come from a regular-expression scan of the diffs (`scripts/own-conversions.py`), so they're approximate. I checked the de-captured `protectedPattern`'s consumer by reading the file; the others weren't checked one by one.
- **For the post:** a worked example of doing it right at small scale: name the groups something reads, de-capture the ones nothing reads, and check `split` before removing a capture.
- **Text:** `scratchpad/regex-lit/main/src/ultracite/96f53f0e.diff`, `scratchpad/regex-lit/main/src/ultracite/1b64492b.diff`, `scratchpad/regex-lit/main/src/ultracite/1b64492b-parent-wrap-changelog-code.ts`, `scratchpad/regex-lit/main/src/ultracite/1b64492b-wrap-changelog-code.ts`, `scratchpad/regex-lit/main/check/own-conversions-count.txt`, `scratchpad/regex-lit/main/src/ultracite/commit-messages.txt`

### 10.12 Hayden's account of why `require-unicode-regexp` and `prefer-named-capture-group` are on (29 Nov 2026). ANECDOTAL (the maintainer's account, relayed; not in the record)

- **Source:** Hayden Bleasel, in a message relayed to the research coordinator on 29 Nov 2026, after this file was first compiled; saved verbatim as `scratchpad/regex-lit/main/src/ultracite/hayden-account-2026-11-29.txt`. No commit, issue or changelog entry says this about either rule (10.1, 10.10).
- **What Hayden says, in full:** "it was the strictness policy"
- **The policy as written:** AGENTS.md (added in `100bf3e7`, 19 Sep 2026, with this wording unchanged since): "Prefer maximum strictness over parity with a tool's defaults." "Every non-nursery rule a plugin implements is listed explicitly in the oxlint presets;" ESLint presets "enable every non-deprecated plugin rule and then override to match oxlint." "Turn a rule off only with a comment saying why".
- **What the history shows, and how it fits:**
  - **The 2022 config (`e403fb15`) already had that shape, before the policy was written down.** It lists 262 core ESLint rules by hand under the ESLint docs' own categories, 159 at `"error"` and 103 `"off"`; most of the `"off"` rules sit under headings such as "Disabled for Prettier: unnecessary or might conflict", though 13 in the Possible Problems and Suggestions sections are off with no comment. Both focus rules are at `"error"` in the Suggestions section with the other 157 rules there that are on. So the rules came in with an everything-on config, not one at a time (10.1; script output `e403fb15-rule-counts.txt`).
  - **Every later config turned them on the same way:** typescript-eslint's rules in a loop (2023), `@eslint/js`'s `configs.all` (2024 and since V7), Biome's `"all": true` (2024), and Oxlint's categories (V7) and then every rule listed (`a63d9c57`, 2026) (10.1). Ultracite turned the Oxlint ports on in the releases that added them: the changesets say "require the `u` (or `v`) flag on regex literals for correct Unicode handling." and "Enable newly available Oxlint and Stylelint rules in the shared configs." (`aba89bb7`, `30971a87`).
  - **The Biome 8.1.0 change is the policy applied to a promotion.** `useUnicodeRegex` and `useNamedCaptureGroup` existed from Biome 2.4.5 as nursery rules, which the presets leave off; they came on in 8.1.0, the release in which Biome 2.6 moved them out of nursery, under the stated rule that "The presets turn on the ones that match rules the Oxlint presets enable," and leave others off with a reason (`noExcessiveSelectorClasses` "stays off because it has no default limit") (`daf7b0ff`, 10.1).
  - **Neither rule has ever had a comment in any preset,** so under the policy there was nothing to turn them off for (10.2).
- **What the account doesn't cover:** the policy decides whether a rule is on, not what its fix does. Biome's `useUnicodeRegex` came on with its default safe fix, which rewrites patterns and, before 2.6.7, could leave a file that no longer loads (10.1, 10.3, 7.17); Oxlint's and ESLint's versions only report or suggest (6.2, 6.20). Upstream, the same rules are mostly off: ESLint kept `require-unicode-regexp` out of `recommended` (8.8), XO had it off for years because it "causes too much churn" (6.69), Airbnb turns both off, and only XO enforces both among nine configs (6.74). The policy is the reason Ultracite sits at that strict end.
- **For the post:** state it as Ultracite's reason, in Hayden's words: the rules are on because Ultracite turns on every rule it has no reason to turn off, not because of a decision about regexes. The post's evidence (1.4–1.11, 4.5) is then about what that policy costs and buys for these two rules.
- **Text:** `scratchpad/regex-lit/main/src/ultracite/hayden-account-2026-11-29.txt`, `scratchpad/regex-lit/main/src/ultracite/AGENTS.md`, `scratchpad/regex-lit/main/src/ultracite/100bf3e7-AGENTS.md`, `scratchpad/regex-lit/main/src/ultracite/e403fb15-src-eslint.js`, `scratchpad/regex-lit/main/check/e403fb15-rule-counts.txt`, `scratchpad/regex-lit/main/src/ultracite/aba89bb7.diff`, `scratchpad/regex-lit/main/src/ultracite/30971a87.diff`, `scratchpad/regex-lit/main/src/ultracite/daf7b0ff.diff`, `scratchpad/regex-lit/main/src/ultracite/CHANGELOG.md`, `scratchpad/regex-lit/main/src/ultracite/commit-messages.txt`, `scratchpad/regex-lit/E/src/configs/xo-commit-892d39255e.json`

---

## Notes on Ultracite's presets (for Hayden, not for the post)

Checked in the worktree (`research/regex`, at `86f79644`) on 29 Nov 2026. Per AGENTS.md, these are for you to decide on, not to write around. **Your account (relayed on 29 Nov 2026; not in the git history, issues or changelog)**

- **In your words:** "it was the strictness policy" (10.12).
- **The record agrees:** both rules came in with the everything-on 2022 config (`e403fb15`), and every later config turned them on by loop, `all` or category; Ultracite turned on the Oxlint ports in the releases that added them and Biome's in 8.1.0, the update to Biome 2.6, which took them out of nursery. AGENTS.md has stated the policy since 19 Sep 2026, and neither rule has a comment in any preset (10.1, 10.2, 10.12).
- **What the policy doesn't settle is the fix.** It decides that a rule is on, not that its fix runs: Biome's `useUnicodeRegex` came on with its default safe fix, which is the one behaviour-changing difference between the presets for these two rules (10.3). If the policy is meant to cover fix kinds too, for example by turning a fix that can change matching down to a suggestion, that would be worth one more sentence in AGENTS.md.

**Fixes that change behaviour under plain `ultracite fix`**

- **Oxlint core: `unicorn/prefer-regexp-test` is a safe fix that ignores the `g` flag of a stored regex.** `const WORD = /x/gu;` plus `if (s.match(WORD))` becomes `WORD.test(s)`, and the function then alternates `true` and `false` on the same input (7.4, 10.4). unicorn 80 offers the same edit only as a suggestion, after fixing exactly this bug in 2021 and 2022 (7.1, 7.2, 6.16); Biome marks its `useRegexpTest` fix unsafe for the same reason (6.30). No Oxc report exists that the helpers could find. That is an upstream issue to file (and an `upstream.md` row), and possibly a "Rules waiting on a release" entry; whether to hold the rule off meanwhile is your call.
- **Biome core: `useUnicodeRegex` is a safe fix, so `ultracite fix` adds `u` to every regex literal it can on Biome, and only on Biome.** Its check is a byte scan for patterns that stay valid; it never looks at `i`, `.` or negated classes, so `/k/i` becomes `/k/iu` and starts matching the Kelvin sign, `/^.$/` starts matching an emoji (6.29, 10.3). Oxlint never edits for this rule and ESLint only suggests (6.2, 6.20). Two options: set the rule's `fix` to `"none"` (or `"unsafe"`) in `biome/core` so the three presets agree and the report reaches a person or the agent, or keep it and say in the docs that Biome rewrites regexes.
- **That fix was worse for three weeks.** Ultracite turned `useUnicodeRegex` on in 8.1.0 (25 Oct 2026, Biome 2.6.3). Until Biome 2.6.7 (11 Nov 2026) the fix appended `u` with no validity check at all, so `/\-/`, `/{/` or `/[\d-z]/` became early errors and the file stopped loading (7.17, 1.4–1.6). 8.1.0's changeset says the rule came on, not that `ultracite fix` would rewrite regexes; 8.3.1 then required Biome 2.6.7 for other reasons. No Ultracite user reported it (10.10). Not run here (only 2.6.9 is installed); the evidence is Biome's issue, PR and changelog.
- **Biome core: `noMisleadingCharacterClass` (recommended, safe) adds `u` with no check** and wrote a syntax error from `/^[👍]{$/` with plain `--write`, even with all twelve Biome regex rules on (6.33, 6.34). No upstream report found; worth filing.
- **Type-aware `prefer-regexp-exec` autofixes `match(new RegExp(p))`** in both Oxlint (through tsgolint, though Oxlint's rule metadata says it has no fix) and typescript-eslint, which changes results when `p` carries `g`; typescript-eslint closed the report for want of a real case (6.26, 7.8, 7.7).
- **The presets disagree on whether changing `.source` is a behaviour change.** ESLint autofixes `no-regex-spaces` and `no-div-regex`, Biome safe-fixes its escape, spaces, division and literal rules, and Oxlint 1.94.0 demoted the same rewrites to suggestions (6.13, 6.23, 6.32, 6.37). Since 8.3.1, Oxlint's `no-useless-escape` runs only with `ultracite fix --unsafe` (`--fix-dangerously`), which in a local run removed `\:` and `\-` (10.3).

**What agents are told**

- **The one regex line in `src/data/rules.ts` and the skill's `code-standards.md` lacks the `g`/`y` exception.** "Use top-level regex literals instead of creating them in loops" is broader than both hoisting rules: Biome's `useTopLevelRegex` and React Doctor's `js-hoist-regexp` skip `g` and `y` regexes (3.23, 6.78), and following the line with `/a/gu` in a loop changes a count from 4 to 3 with no lint report (10.5). Adding an exception for regexes with the `g` or `y` flag to both files would match the rules. It also points at the cheap case: hoisting a literal saves about 0.3 ns a call in Node, a constructor in a loop 30–100 ns (3.18).
- **Nothing tells agents how to fix the two rules that report most** (10.6). If the guidance grows, what the sources support: name the groups something reads, make a group non-capturing only when nothing reads it and check `split` first (1.13, 10.11); don't add `u` to an `i` pattern without checking K and ſ (1.11); remove the useless escapes before adding `u` (1.5); leave dynamic `new RegExp(s)` alone (8.18).

**Gaps and duplicates in the presets**

- **No preset flags a module-level `g` regex used with `test` or `exec` inside a function.** `sonarjs/stateful-regex` (ESLint core, Oxlint `js-plugins`) missed every real shape reproduced (6.56, 7.29, 6.38, 10.5); Biome has no such rule; DeepScan's commercial rule shows it can be done (6.77).
- **ESLint core reports some regex problems twice:** core's `no-control-regex`, `no-regex-spaces`, `no-misleading-character-class`, `no-empty-character-class` and `no-invalid-regexp` and SonarJS's same-named rules, and `require-unicode-regexp` with `sonarjs/unicode-aware-regex` on `\p` patterns (6.63). The same pairs are on in Oxlint core plus `js-plugins` (not run for this). The core rules are the broader ones; turning the SonarJS duplicates off with a comment would halve those reports.
- **`sonarjs/concise-regex` tells users and agents to replace `[\w\W]` and `[\d\D]` with `.`,** which stops matching line breaks without `s` (6.60). On in both presets.
- **`sonarjs/comment-regex` does nothing** in either preset (no `regularExpression` option is set), and it is itself stateful if configured with `g` (6.57).
- **The dangling-`$2` check runs only with types:** `sonarjs/existing-groups` and `unused-named-groups` are in the ESLint type-aware preset only, absent from Oxlint `js-plugins` (6.55, 6.59). That is the check that would catch a careless de-capture.
- **Biome has no ReDoS rule at all, and Oxlint has one only through `js-plugins`** (`slow-regex` and `super-linear-regex`, the first since `7984c6e9`). ESLint core has both (3.11, 3.15, 10.2).
- **Biome core turns on `useTopLevelRegex`, which Biome itself doesn't recommend,** and which flags every literal in any function, the cheap case (3.19). Its docs example `/[a-Z]*/` is an invalid regex, in case any page copies it (3.19).
- **unicorn's `prefer-regexp-exec` (new in 80) and `prefer-regexp-escape` are on in ESLint core and have no Oxlint port** (6.17, 6.19).
- **SonarJS marks `slow-regex` and `regex-complexity` `requiresTypeChecking` but not their twin `super-linear-regex`**; `worksWithoutTypes` covers the first two. If SonarJS ever flips the third, the ESLint smoke test should catch it (3.11).

**History worth knowing**

- **`better-regex` ran with its autofix in ESLint core twice:** May–July 2024 (unicorn 53, where it was recommended) and Dec 2025–July 2026 (unicorn 62–64, through the every-rule loop), until unicorn removed it in 65.0.0. Its rewrites had meaning-changing bugs, such as `(?:.|\n)` to `[.\n]` and `[~^]` to `[^~]` (6.18, 7.14–7.16, 10.1). No Ultracite user reported one (10.10).
- **`research/` is excluded from Oxlint partly because regex autofixes changed the scripts' output** (10.8).
- **The corpus results' line that `slow-regex` isn't in Oxlint `js-plugins` is out of date** since `7984c6e9` (13 Oct 2026) (3.15).

**Where Ultracite sits**

- Enforcing both the flag and named groups puts Ultracite with XO at the strict end of the nine configs surveyed (6.74); `prefer-regex-literals` and `no-useless-escape` are near-universal. Keeping `require-unicode-regexp` at its default (either `u` or `v` passes) is consistent with the data: requiring `v`, or a fix that swaps `u` for `v`, would break the 7–9% of page loads' worth of `u` patterns that are invalid under `v` (8.5, 6.3).

---

## Things that turned out wrong or different

Leads in the brief that didn't hold, and earlier claims (in this repo or upstream) that the sources contradict. Each points at the entry with the evidence.

**The language and Unicode (1.1–1.19, section 2)**

- **`/[\w-]/u` is valid.** Only a class escape used as a range end (`[\w-a]`, `[a-\w]`) is a `u` error; `[\w-]` breaks only under `v` (1.5, 1.16).
- **`/\1(a)/u` is valid** (a forward reference is allowed in both modes). The `u`-only errors are `\2(a)` (more than the number of groups), `\8` and `\012` (1.5).
- **`\u{…}` without `u` is `u` repeated only when the braces hold decimal digits** (`/^\u{4}$/` matches `uuuu`, as Bynens's `\u{1234}` example says). `/\u{1F600}/` matches the text `u{1F600}` (1.8).
- **ES2015's `\w`/`\W`/`\b` under `iu` were not what the lead implied.** ES2015 had only the 63 ASCII word characters, so `/\W/iu` matched `S`, `K`, U+017F and U+212A. `WordCharacters` with the two extra characters came from PR #525 (June 2016) and is in ES2017, not ES2015 (1.10). The extra set is exactly U+017F and U+212A under Unicode 17 (1.11).
- **Bynens's note says U+017F "canonicalizes to S";** CaseFolding.txt folds it to lower-case `s` (1.9). Harmless under `i`.
- **Duplicate named groups aren't in the ES2025 edition's summary,** though the spec text is in ES2025 and not ES2024 (1.17).
- **Two other regex proposals are at Stage 3** (legacy RegExp features, buffer boundaries), and `x` mode is still Stage 1 (1.17).
- **The early-error rule for a literal is in §13.2.7 now** (ES2015 §12.2.8.1; ES5.1 phrased it through `new RegExp`) (1.4).
- **`no-misleading-character-class` only looks inside classes,** so it doesn't catch `.`, quantifiers or `\W` on astral characters (2.5).

**Engines, ReDoS and performance (1.20–1.29, section 3)**

- **SpiderMonkey's switch to Irregexp was 2014, not 2020** (from YARR to a fork). In 2020 (Firefox 78) it moved to unmodified upstream Irregexp through a shim (1.25).
- **scslre isn't by eslint-plugin-regexp's author.** It's by Michael Schmidt (RunDevelopment), a major contributor to eslint-plugin-regexp, which is Yosuke Ota's (3.10, 3.13).
- **`slow-regex` changed meaning in June 2026.** Before eslint-plugin-sonarjs 4.1.0 it reported every super-linear case; now only exponential ones, with a new `super-linear-regex` (S8786) for the rest (3.11).
- **`requiresTypeChecking` is inconsistent across SonarJS's twin rules:** `true` for S5852 and S5843, `false` for S8786, with identical inputs; types only add string-method calls (3.11, 3.12).
- **Davis et al. 2018 doesn't report detector agreement.** It merges three detectors and validates each prediction dynamically (3.2). The comparison on one dataset is ReDoSHunter (3.7).
- **JavaScriptCore's limit is a wrong-answer risk, not just a cap:** past 100,000,000 match calls both the interpreter and the JIT report no match. The limit was 1,000,000 until January 2025 (1.24).
- **The SoK's finding that exponential behavior is resolved in JavaScript assumes V8's experimental flag is on;** default Node is unchanged (1.22, 3.6).
- **The security REPORT's statement that `slow-regex` isn't in js-plugins is out of date:** `7984c6e9` (13 Oct 2026) added it and three others (3.15).
- **The Hono advisory and the Stack Overflow regex aren't backtracking in scslre's terms;** they're Move reports, which SonarJS's message still attributes to backtracking (3.10, 3.11, 3.14).
- **The V8 blog spells the fallback flag with an underscore** (`regexp_engine`); Node lists it hyphenated (1.22).
- **The premise that regex literals are parsed on every call is false for V8:** it parses once, compiles lazily once, and copies a boilerplate (3.17, 3.19).
- **Biome's doc example `/[a-Z]*/` is an invalid regex** (3.19).
- **Stack Overflow's postmortem arithmetic is off by 20,000:** it says 199,990,000 checks, while the sum it writes is 200,010,000 (3.4).
- **The SoK is ASIA CCS 2025,** not ACM CCS as one search summary said (3.6).

**Readability, studies and models (sections 4, 5 and 9)**

- **Re(gEx|DoS)Eval is ICSE-NIER 2024, and there is also an ICPC 2024 paper.** The lead offered one or the other; they are two papers by overlapping authors on the same 762 prompts (9.1, 9.2).
- **The SANER 2019 paper is by Wang, Bai and Stolee, not Wang, Brown and Stolee** (Gina R. Bai). Chris Brown is a coauthor of the EMSE paper (5.7, 5.8).
- **The EMSE bug study was published online in November 2021** (volume 27, 2022, article 21); the headline "46.3%" is 165 of 356 bugs, while 165 of 218 (75.7%) is the share among bugs whose root cause is the regex itself (5.8).
- **Chapman and Stolee's conclusion that numbered groups are preferred rests on a backreference question,** and named groups (21.5% of projects) are far more common than named backreferences (1.7%) (4.3).
- **The ASE 2017 comprehension study didn't test named groups** at all; it lists them as future work (4.1, 4.5).
- **.NET named groups in 1.0 couldn't be confirmed;** Microsoft Learn starts at .NET Framework 1.1 (4.10).
- **Ruby 1.9's NEWS doesn't mention Oniguruma;** it lists the named-capture methods (4.11).
- **Python had named groups, verbose mode and inline comments in 1.5's re module** (4.6); PCRE copied Python's syntax first (4.0, 2003) and only added the `(?<name>...)` spelling JavaScript uses in 7.0 (2006) (4.8).
- **The JavaScript extended-mode proposal exists** (Stage 1, October 2021) and hasn't moved; its line comments wouldn't work in regex literals (4.13).
- **Eghbali and Pradel's string-bug study is all JavaScript:** 75 of 204 bugs (37%) were in regexes, and the only linter tried was JSHint (5.9).
- **Rabbi et al.'s CWE-1333 share is mostly 15 rejected Copilot PRs,** and Semgrep's CWE-1333 rules include one that flags any regex built from a function argument (9.9).
- **"Is Reuse All You Need?" doesn't measure ReDoS;** it measures accuracy, features, length and similarity, in Python (9.3).

**ESLint, typescript-eslint, unicorn, Oxlint and Biome (6.1–6.39, 7.1–7.19)**

- The lead that Oxlint's `no-useless-escape` fix removed `\:` in `/\:x/`: in 1.95.0 plain `--fix` leaves it, while `--fix-suggestions` (6.22) and `--fix-dangerously`, which `ultracite fix --unsafe` passes (10.3), remove it. It was a safe fix before 1.94.0 (6.22, 7.13).
- The lead that `require-unicode-regexp` and `prefer-named-capture-group` have no fix in Oxlint 1.95.0: confirmed, including with `--fix-suggestions --fix-dangerously` (6.20, 6.21).
- unicorn's `better-regex` isn't in 80.0.0 as a working rule: removed in 65.0.0, kept only as a deprecated stub (6.18).
- typescript-eslint's `prefer-regexp-exec` is in `stylistic-type-checked`, not `recommended` (6.15).
- Oxlint's rules JSON says `typescript/prefer-regexp-exec` has no fix, but `--fix` applies one through tsgolint (6.26).
- Biome's `useUnicodeRegex` doesn't re-parse with `u`; it runs a conservative byte scan (6.29). Its 2.6.7 changelog line says it skips patterns that "change meaning", which holds for `\u{}` but not for case folding.
- Oxc PR #22759 proposed two options for `prefer-named-capture-group`; the shipped file has neither (6.21).
- unicorn #1754 (`\p{L}` to `p{L}`) is hard to reproduce from the report, since `better-regex` already skipped `u` literals then (7.16).

**eslint-plugin-regexp, SonarJS, configs, bugs in the wild and preferences (6.40–6.78, 7.20–7.39, section 8)**

- **Google's JavaScript and TypeScript style guides have no regex sections** (the lead expected some), and Airbnb's README never mentions regular expressions (6.70, 6.71). The JS guide is no longer updated.
- **SonarJS's rule rationale can't be cited from RSPEC any more.** The SonarSource/rspec repository and both RSPEC websites are gone or private; rationale here comes from titles, messages, source and the 2021 announcement (6.53).
- **`sonarjs/unicode-aware-regex` doesn't ask for `u` on every regex.** It fires only on `\p{…}`/`\P{…}` and on `\u{dddd}` with 4–5 decimal digits, misses `\u{1F600}` and `\u{42}`, and is off in SonarJS's `recommended` and every SonarQube default profile (6.58).
- **`sonarjs/stateful-regex` misses the hoisted-regex case** (one call site in a function called with many strings), sticky-only regexes, object properties and exports (6.56, 7.29); SonarJS's own `comment-regex` has the bug (6.57).
- **SonarJS marks 18 of its 20 regex rules as needing types, but only three do** (`existing-groups`, `unused-named-groups`, `prefer-regexp-exec`) (6.55).
- **`sonarjs/concise-regex` gives advice that changes meaning:** `[\w\W]` and `[\d\D]` to `.` without `s` (6.60).
- **eslint-plugin-regexp's `prefer-named-capture-group` and `prefer-regexp-exec` have no fix**, and its flag and named-group rules aren't in its `recommended` (6.41, 6.46, 6.50). `no-unused-capturing-group` is recommended, but its fix is opt-in and trailing-only (6.47).
- **The careful plugin still ships meaning-changing fixes:** `optimal-quantifier-concatenation` (#736, open since April 2024), invalid `v`-mode output from `no-super-linear-backtracking` (#1079, open), and an `m` flag dropped in Cypress's adoption (6.52, 8.16).
- **XO is not off on the flag rule:** off from 2018 to February 2026, it now requires `v`; XO also runs most of eslint-plugin-regexp including the named-group rule, while its core `prefer-named-capture-group` stays commented out with a stale Firefox note (6.69).
- **unicorn has its own `prefer-regexp-exec` in `recommended`**, and `better-regex` is removed in favour of eslint-plugin-regexp (6.66).
- **typescript-eslint's regex rules are only in `stylistic-type-checked`** (6.65).
- **The hoisting rules exempt global and sticky regexes:** Biome's `useTopLevelRegex` in source, react-doctor's `js-hoist-regexp` in my run, Angular's compiler (6.78, 7.27).

- **No public case found of a lint-driven hoisting refactor introducing a stateful bug.** The hoisting rules exempt `g`/`y` (7.27); the real bugs came from a fix that swapped `===` for a module-level `/g` (shadcn, 7.24), a robustness refactor (Node, 7.21), one regex doing `replace` and `test` (Desktop, 7.23), or removing a defensive copy (Jest, 7.26).
- **The 2015 `RegExp.escape` proposal didn't die; it sat at Stage 0** after July 2015 and was revived as a Stage 1 problem investigation in January 2021. benjamingr/RegExp.escape is the same repository as tc39/proposal-regex-escaping, transferred (7.38).
- **Champions differ by source:** the README lists `@ljharb` and `@bakkot`; finished-proposals lists Jordan Harband and Kevin Gibbons as champions and Domenic Denicola and Benjamin Gruenbaum as authors (7.38).
- **The leading-character escape covers letters as well as digits,** and the committee chose hex escapes in February 2024 over new identity escapes (7.38, 7.39).
- **Opt-outs of `useTopLevelRegex` cite a risk the rule already avoids** (7.28).
- **Node kept the module-level regex** and fixed its bug with `lastIndex` bookkeeping after a per-call version benchmarked slower (7.21).

- **State of JS never asked about ES2018 regex features** (named groups, lookbehind, `s`, property escapes) or flags; its `replaceAll` example uses a string, so that figure says nothing about regex use (8.1, 8.3).
- **Chrome's `u`-to-`v` counter was meant to be removed in M113** but kept reporting until March 2026 (8.5).
- **The Web Almanac JavaScript chapters (2019–2024) have no regex counts** (section 8's opening note).

**Ultracite (section 10)**

- **The lead that the rules have been on since the 2022 ESLint config holds only for ESLint.** Both focus rules were off from July 2024 to December 2025, while Ultracite was Biome-only and Biome had no such rules; Oxlint users got them in May and June 2026, Biome users in October 2026 (10.1).
- **The lead that Oxlint's `no-useless-escape` fix removes `\:` under plain `ultracite fix` is out of date.** Since Oxlint 1.94.0 (Ultracite 8.3.1) it is a suggestion; `ultracite fix --unsafe` (`--fix-dangerously`) still removes it (6.22, 10.3).
- **The three presets don't treat `u` alike:** Oxlint reports, ESLint suggests, and Biome rewrites by safe fix, including patterns under `i` whose matches change (10.3, 6.29).
- **The hoisting guidance Ultracite gives agents is broader than either hoisting rule:** both rules skip `g` and `y` regexes; the guidance doesn't (10.5, 10.6).
- **`unicorn/better-regex` wasn't only a 2024 setting:** it ran with its autofix in ESLint core from December 2025 to July 2026 as well, until unicorn removed it (10.1, 6.18).

---

## Unverified or dropped

**The language and Unicode (1.1–1.19, section 2)**

- **Dropped as engine bugs or old-engine support** (engines are in 1.20–1.29): mattermost-community/focalboard #4121 (Firefox 68 rejecting a `u` pattern), lynx-family/primjs #530, bytecodealliance/javy #71, abner/flutter_js #81, microsoft/BotFramework-WebChat #5046, 501351981/vue-office #293.
- **Dropped as not a Unicode issue:** embroider-build/embroider #1263 (a Windows backslash in a built pattern).
- **Not traced:** whether ESLint actually rewrote Valibot's regexes (2.15); the jsonschema commit for `pattern` (2.10); ajv #2296 and the JSON Schema spec text (2.11); minimatch's fix (2.13).
- **Not opened:** the v8.dev `v`-flag explainer (Vendor, Google), MDN pages cited inside issues, ES2021 and ES2023 editions (absence of `d` and `v` before their editions is from the stage tables, not edition text).
- **Michael Saboff's employer (1.10)** isn't stated in anything saved, so it is left out.
- **No source states JavaScript's UTS #18 conformance level;** the requirement-by-requirement reading in 2.2 is mine.

**Engines, ReDoS and performance (1.20–1.29, section 3)**

- **Thompson 1968 full text:** ACM blocked automated fetches; only Crossref's abstract was read (1.27).
- **SonarSource RSPEC prose** for S5852, S5843 and S8786: the rspec repository is private and rules.sonarsource.com wasn't tried with a browser. Rule JSON and code only (3.11, 3.12).
- **Revealer (Liu et al., IEEE S&P 2021, DOI 10.1109/SP40001.2021.00062, found through Crossref) and ReScue (Shen et al., ASE 2018)** weren't opened; ReScue appears only as a ReDoSHunter baseline (3.7).
- **Crosby (2003) as the origin of ReDoS** is cited by Davis et al. and OWASP; the original wasn't found or opened.
- **Whether Cloudflare finished moving the WAF to RE2 or Rust's regex** wasn't verified (3.5).
- **Chrome's and Deno's settings for V8's linear engine** weren't checked (1.22).
- **A published, methodical benchmark of hoisting** wasn't found; MeasureThat.net results turned up in search but are user-run, single-shot pages, so they were not used. My microbenchmark stands alone (3.18).
- **eslint-plugin-regexp wasn't run** (not installed); 3.14's claim about its recommended rule is an inference from how its source calls scslre.

**Readability, studies and models (sections 4, 5 and 9)**

- **No study of named groups, inline comments or verbose mode on comprehension** (4.5). Chapman's 2016 Iowa State thesis (possibly with flag counts) was blocked (403).
- **No recent feature count for JavaScript regexes:** 5.4 is 2018 npm data with no named-group, lookbehind or `v`-flag rows. The Lingua Franca corpus (`uniq-regexes-8.json`, 94 MB) was over the size cap, so named groups and flags in its 150,922 npm regexes weren't counted. The repo's own corpus harness could do this.
- **Perl's `/x` origin date** (Perl 5.000, 1994) and **Python 1.5's release date** weren't found in a saved primary file.
- **The Eghbali and Pradel dataset** (sola-st/string-bugs) wasn't run through a modern linter; that would give a measured detection rate for regex rules on real JavaScript bugs (5.9).
- **WildCode's "Total Vuln." column** isn't defined in the text read (9.4).
- **Dropped as off-topic or covered elsewhere:** Hassan et al. 2023 on ReDoS anti-patterns (ReDoS section); Hamer et al. 2024 and Fu et al. (Copilot security weaknesses), which have no regex findings (grep); Barrière and Pit-Claudel on linear-time JavaScript matching and the 2026 regex-engine testing paper (engines, no usage data); Morazán et al.'s regex design recipe (education); Query4Regex and NILE (seen in search only).
- **The claude-platform docs tool** refused the call (account context); Anthropic's docs were read by curl instead.

**ESLint, typescript-eslint, unicorn, Oxlint and Biome (6.1–6.39, 7.1–7.19)**

- Which oxlint release first had `no-regex-spaces`'s fixer (PR #16837, Dec 2025): the release list skips that period, so I left the version out.
- eslint-plugin-regexp's equivalents: not in my scope (and not installed).
- RFC 30's full text and ESLint issues #7188 and #7379 (the earlier declined `no-useless-escape` fixers) weren't opened; 6.8 relies on not-an-aardvark's summary of them.
- regexp-tree issues #162, #217 and #237 weren't opened; they are cited only as linked from unicorn issues.
- ESLint `no-useless-escape` PR #21367 (open, escaped astral characters) was saved but not written up.

**eslint-plugin-regexp, SonarJS, configs, bugs in the wild and preferences (6.40–6.78, 7.20–7.39, section 8)**

- **RSPEC rule descriptions** for every SonarJS rule (not publicly reachable; 6.53). The Wayback Machine was offline.
- **eslint-plugin-regexp wasn't run** (not installed); its behaviour is read from source and docs at `v3.3.3`, except the `regexp-ast-analysis` function its fixer calls (6.42).
- **Oxlint with Ultracite's `js-plugins` preset** couldn't be run from the scratch folder, so the Oxlint side of the duplicate reports in 6.63 is inferred from the config, not observed.
- **react-doctor's internal `statefulReplaceAll` handling** wasn't traced beyond the probes in 6.78 and 7.29.
- **Upstream reports for the SonarJS findings** (6.57, 6.60): SonarJS has no public GitHub issue tracker and Sonar Community wasn't searched.
- **Group-change breakage in applications:** no public report found of application code broken by a linter or refactor de-capturing a group; covered with Mastra and local runs (7.30, 7.31). ESLint's `prefer-named-capture-group` suggestion bug (eslint/eslint #21543) is outside this list and wasn't read.
- ajv's "44 seconds" timing is the advisory's claim, not reproduced (7.37); whether Storybook 8+ still feeds npm config keys into `interpolate` wasn't checked (7.34); npm download figures (6.40, 7.39, 8.7) are as the API reported them, not cross-checked.
- 2026 reports seen in search but not read in full: medusajs/medusa #16368 and #16417, NervJS/taro #19540, nodejs/undici #5920, vercel/ai #18569, microsoft/vscode #349521, lobehub #19981, erxes #7556, Rocket.Chat #38490, aws-powertools #5972.
- Chrome's `matchAll`-with-non-global-regex counter (1.66%) was dropped because its definition wasn't found in V8's source; there's no public Chrome number for `RegExp.$1`; the Blink side of the `pattern`-attribute counter wasn't read (8.5, 8.6).
- Two openai/openai-node PRs (#2246, #2269) from an individual's Ultracite-adoption series were deliberately left out of section 8 and their saved JSON deleted.

**Ultracite (section 10)**

- **Hayden's account** (10.12) isn't in the record: no commit, issue or changeset says it about either rule; the written policy in AGENTS.md dates from Sep 2026, four years after the rules came on.
- **Biome 2.6.3–2.6.6 weren't run.** That `useUnicodeRegex`'s fix appended `u` without a validity check in Ultracite 8.1.0's window rests on Biome #11933, PR #12050 and the 2.6.7 changelog (7.17, 10.1).
- **Who made Ultracite's own regex conversions** (`96f53f0e`, `1b64492b`: by hand or with an agent) isn't recorded; the counts in 10.11 are approximate, from a scan of the diffs.
- **The agent run behind PR #760's "escape-respell"** isn't in the record: no regex, agent or transcript (10.7).
- **The corpus numbers for these rules** (counts, `u`-flag differentials, fix passes) are the corpus harness's job; this file quotes only the type-imports census counts as a pointer (10.6).
