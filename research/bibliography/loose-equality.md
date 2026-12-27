# Loose equality: literature and source notes

Compiled 2026-12-26 for the Ultracite research post on `==` against `===`, and on `x == null` above all: the one-character fix turns a check for two empty values into a check for one. The focus rules: `eqeqeq` and `no-eq-null` (ESLint and Oxlint), Biome's `noDoubleEquals` and `noEqualsToNull`, and the rule that can notice a wrong `=== null`, typescript-eslint's `no-unnecessary-condition` with its Oxlint port and Biome's `noUnnecessaryConditions`. Around them: where JavaScript got two equalities and two empty values, how the advice spread and who exempted `null`, what each linter's fix does and how it got that way, other languages, research on real code, incidents, and what is known about agents.

**How to read the tags**

- **VERIFIED**: the primary source (the spec, the committee papers, the PDF, the official docs, the tool's source code, the release notes, the advisory, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is one person's or one project's account, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks claims by a company that sells or owns a product in this space, where that interest bears on the claim.
- **My check** or **My check (local run)** marks results of running the tools here, or a count made for this file, with the date.
- **Negative finding** marks a search that found nothing. The entry lists what was searched.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it's given as consecutive quoted segments. Double quotes inside a quote are shown as single quotes. Titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages, PDFs and source files were found with web search and read-only `gh` searches, and read from copies saved with unauthenticated `curl` (`scratchpad/leq-lit/scripts/fetch.sh`, with a 10 MB limit and a generic User-Agent) or read-only `gh api`. Quotes were copied from the saved text, not from a summary. The Text line of each entry names the saved files. The work was split between five helpers and a coordinator: A wrote sections 1 and 2, B sections 3 and 5, C section 4, D sections 6 and 8, E section 7, and the coordinator section 9 and the lists. The first person in an entry is whoever wrote that section. Each helper's notes are in `scratchpad/leq-lit/<A–E>/notes.md`.

- **Versions and local runs.** Ultracite at `6f78b36d`. Oxlint 1.99.0 with tsgolint 7.1.2000, ESLint 10.17.0, typescript-eslint 8.77.0, Biome 2.6.12, angular-eslint 22.9.0, eslint-plugin-vue 10.14.0, TypeScript 6.0.3, Node 24.14.1, Bun 1.5.0, all already installed, on one Mac, plus the PHP, Python and Ruby on that machine. Other linters, compilers and minifiers were read as source.
- **Blocked or partial.** ACM, O'Reilly, The New Stack and WhiteHat refused automated requests. Author copies or Wayback captures were used, and the entry says so. Three papers were read as abstracts only. The full list is under _Unverified or dropped_.
- **SonarSource.** No SonarJS rule was run or read, and no config that loads it. Where a study's numbers come from SonarQube or SonarLint, the entry says so (6.16, 6.18, 8.5, 8.13), and no such number is used as a finding.
- **Links.** All 205 unique URLs in this file were requested on 26 Dec 2026 (`scratchpad/leq-lit/main/check/url-status.tsv`), and 190 answered 200 or 206. 14 are DOIs whose publishers turn away automated clients; the doi.org handle API confirms each is registered to the right publisher (`scratchpad/leq-lit/main/check/doi-confirm.txt`). The last is The New Stack's live page, cited beside the archived copy that was read (1.2).
- **How the rules were followed.** `gh` was read-only, and nothing was filed or commented on. No package registry was contacted, nothing was installed, and no code from a clone was run. Crossref and OpenAlex were queried without `mailto`. Unpaywall and browser automation weren't used.
- **One mistake, repaired.** A run of `ultracite fix --unsafe` on a sample followed a symlink and rewrote 6,797 files in the worktree's `node_modules`. They were restored from an identical install and verified by checksum. Runs made in between were repeated or thrown out, so nothing here depends on them; the `tsc` result in 2.4 came out the same. See note 9 under _Notes on Ultracite's presets_.
- **Text in sources aimed at AI agents.** None was followed. Three saved command results from GitHub searches ended with text styled as a system reminder, telling the reader to run a rate-limit check and sleep. Review-bot comments on ESLint and Biome pull requests contain prompts for agents. Microsoft Learn pages point agents at an `llms.txt`. The agent files in 8.7 to 8.12 are instructions by nature and are read here as data.
- **Quote check.** Run on this file on 26 Dec 2026 with `scratchpad/leq-lit/scripts/quotecheck.py`, which searches only the saved source texts, never the drafts. Of 849 quoted spans, 833 are in a file their entry names. The other 16 are in another saved source: 15 are in the lists at the top and bottom, which name no files, and one is a label in 6.7. None is missing and none is over 14 words. The checker ignores differences in curly quotes, Markdown marks and PDF line-break hyphens, and doesn't check text in code formatting.

**About the items tagged My check.** They're illustrations on small hand-written files, or counts from someone else's published data. The corpus and agent measurements for this post are separate, in `research/corpus/results/loose-equality/` and the agent experiment, and nothing here depends on them. Take rates from there.

**Hayden's account.** Hayden gave the reason for these rules on 26 Dec 2026, relayed in the brief for this file. 9.4 has the exact words, and the rest of section 9 is what the commits, issues and changelog show.

---

## Most useful for the post

1. **`== null` was on the first linter's list by name.** From 2003 JSLint warned about `==` against six values, `null` and `undefined` among them, and only from 2007 could it warn about every `==`. Its message, "Use '===' to compare with 'null'.", has always told people to drop `undefined`. (3.2)
2. **In ESLint it was covered, then not, then covered again.** From v0.4.5 the strict default let `== null` through by accident, and nobody reported it for 18 months. When it was fixed in September 2015, ESLint had 54 cases in its own code. The only reason recorded for including `null` is a preference: Nicholas Zakas, "I hate != null and wanted to disallow it." (4.2, 4.3)
3. **The exception is as old as the wide use of the advice.** jQuery had it by 2008. JSHint's issue 13, in February 2011, is titled _== null is not a crime_ and makes this post's point about the replacement: "Suggesting that I replace it with === null is bogus." Of 24 guides and configs read here, 16 allow the two-value test, and six of the eight that ban it never mention the case. (3.3, 3.4, 3.17)
4. **`x == null` converts nothing, and the committee chose it on its own.** In January 1997 the draft standard had `null == undefined` as false. Microsoft asked for true "because of compatibility with existing pages", and by 27 February it was. The specification handles the pair in two steps of its own, before any conversion, and in V8 the check is one instruction. The usual case against `==`, a conversion table nobody can remember, isn't about this line. (1.3, 1.6, 3.14, 3.16)
5. **JavaScript has already tried this change.** JavaScript 1.2 made `==` strict, for one version, and 1.3 put it back so that existing pages would work. (1.4, 1.5)
6. **ESLint shipped this post's fix in 2015 and took it out.** Version 1.4.0 rewrote `!= null` as `!== null`. By Zakas's account that hung Espree's test suite and cost an hour to trace. The autofix was removed as a breaking change. (4.4)
7. **The same rewrite is in Oxlint and Biome today, behind a flag.** Neither makes it under a safe fix. Oxlint's `--fix-dangerously` and Biome's `--unsafe` do. Neither says the fix stops matching `undefined`, though the note on Biome's `noEqualsToNull` says the old line did. ESLint has offered `x === null || x === undefined` as a second suggestion since November 2026. (4.6, 4.10, 4.11, 4.15, 4.26)
8. **Upstream: reported in ESLint, not found anywhere else.** 82 searches of the linters' trackers found the fix dropping `undefined` reported only in ESLint. For Oxlint and Biome the honest wording is that no report was found on 26 December 2026. (4.27)
9. **TypeScript accepts the wrong comparison on purpose.** Its 2016 nightlies rejected `arg == null` where the type had no `null`. Anders Hejlsberg removed the error so that people could write defensive checks, and the exemption covers `=== null` as well. Users have described the result since: "plenty of post-use-site checks like `result === null` became silently borked." (2.2, 2.3, 4.18)
10. **Types catch it only when the next line needs them to.** Of 16 correct checks rewritten to `=== null`, `tsc --strict` rejected 6. A method call, arithmetic or a declared type gives it away. A log, a filter, a returned boolean, a template literal or an inferred return type doesn't. The 16 were picked by hand, so take the rate from the corpus. (2.4, 9.6)
11. **One lint rule closes part of the gap.** `no-unnecessary-condition` reports `map.get(key) !== null` as a comparison that can't matter, where `tsc` and Biome are silent. It can't help with `any`, with generics, or when the type allows both values. In Oxlint it's still in nursery. (4.18, 4.19, 4.20, 4.21)
12. **Whether tests catch it hasn't been measured.** Stryker never swaps a loose operator for a strict one, so a good mutation score doesn't show that `undefined` was ever tested. The nearest number is from Python: existing tests flagged 10 of 131 commits that changed behaviour, and 92 of the 131 had no usable test result. In three of the incidents here, tests were in place and said nothing. (6.12, 6.13, 7.7, 7.10, 7.18)
13. **Loose comparisons in running code rarely convert anything.** In 132 programs, 3,143,592 executed equality checks were loose and 2,026,782 strict. At almost every place the values compared were always of the same type, with `== null` counted as the same type. The authors read 30 of the 1,329 suspicious places and found one clear bug. It was operator precedence, and `===` wouldn't have fixed it. (6.1, 6.2, 6.3)
14. **Which mistake causes more bugs is open, and both are rare.** One study of 105,133 commits names both. BugsJS puts 2 of 453 bugs down to mixing up the operators, while six of its fixes add an `== null`. Nobody has counted `=== null` missing an `undefined`. Don't name a winner. (6.6, 6.7, 6.18)
15. **The strict check that missed the other value, in projects readers know.** React three times, Next.js, Node, Material UI and Supabase. `eqeqeq` would have reported none of the old lines. For Supabase it reports the repair. In 2018 a codemod at Facebook moved code to `?.`, which turned `null` into `undefined`, and one engineer found about a dozen checks written `!== null`, or their opposites, that had stopped working. (7.6 to 7.9, 2.10)
16. **Converting breaks the comparisons that look safe.** Music Blocks changed `na == 0` to `na === 0` in a cleanup that promised no change in behaviour, and left every `== null` alone. The keys were strings, so MIDI import was broken for 66 days while the tests passed. In another project `process.env.EMAIL_PORT == 465` became `=== 465`, which is never true. (7.10, 7.13)
17. **The two rules Ultracite turns on have made someone write this bug.** Alaska Airlines' design system wrote `=== null` "to satisfy the `eqeqeq` and `no-eq-null` rules", its fix stopped working, and `== null` went back 11 hours later with a disable comment. A reviewer then asked whether the `==` was a mistake. (7.11)
18. **A loose check has been the bug too, and once it was a CVE.** Preact changed `!== undefined` to `!= undefined` to save bytes, and an object with `"constructor": null` from JSON got past its guard: 275 days from release to fix. TanStack Query threw away a cached `null` with `!= null`. Put these beside any advice that `== null` is safe. (7.18, 7.3)
19. **The security case for `===` in JavaScript is thin but real.** One of 8,454 reviewed npm advisories comes from a loose comparison. The clearest case isn't on npm: a password checked with `==` let `__proto__` log in as admin for almost four years. The famous examples are PHP's. In immer and two other packages an array walked past a `===` guard. (7.16, 7.17, 7.20, 5.2)
20. **Node refused the mechanical change.** In 2015 a pull request to turn every `==` into `===` was turned down, with Domenic Denicola writing "I don't think any changes should be done in an automated way." Node turned the rule on in 2017 with `null` exempt. (3.9)
21. **People who write the tools keep the loose check, and so do compilers.** typescript-eslint has an internal rule against `=== null`. The TypeScript repository has allowed `== undefined` since November 2026. CoffeeScript, ClojureScript, Dart and ReScript emit `== null`. esbuild and Oxc shorten the two-sided strict test back to `== null` when they minify, so obeying the rule by hand can ship the banned comparison. (2.11, 2.12, 2.13, 3.11, 4.17, 4.23, 5.7)
22. **The best case for the strict rule isn't about conversion.** Paul Berberian asked Biome for a way to ban `== null` because people used it "as a shortcut when people were unsure" which empty value they had. V8's strong mode banned `==` outright and refused an exception for `x == null` as "a slippery slope". Three things people repeat have nothing behind them: that `===` is faster, that studies show nobody understands `==`, and that studies tie `==` to bugs. (4.14, 1.7, 3.15, 6.14, 6.17)
23. **A public case of an agent doing this.** In July 2025 Codex cleared `eqeqeq` in Prebid.js. Of the 24 `== null` lines it touched, 17 got both values, 5 became `null` only and 2 stayed loose. Two of the 5 changed behaviour. Tests covered one. A reviewer who left 67 comments caught the other four weeks later. The rule as configured there almost certainly allowed `== null`, so none of the 24 needed changing. (8.1)
24. **Nobody has measured how often models write `==`, and their vendors say nothing about it.** The two big lint runs on model-written code had `eqeqeq` off where it matters. No vendor prompt or guide read here mentions equality. A few projects do tell their agents, and MongoDB's line is worth copying: "loose equality (`== null`), not `=== null`/`=== undefined`." One published agent skill uses this exact edit as its example of a simplification that breaks code. (8.3 to 8.6, 8.9, 8.11)
25. **Ultracite's own record is a policy, not an argument.** Both rules came with the first ESLint config in 2022, and came back in December 2025 when v7 switched on everything. Hayden: "its for strictness." The expectation is that types or tests will catch a wrong rewrite, which items 10, 11 and 12 put limits on. (9.1, 9.2, 9.4, 9.6, 9.7)

---

## 1. Where two equalities came from

### 1.1 In 1995 the coercion was a user request: testers inside Netscape wanted the string "404" to equal the number 404, and the language's own history calls the result a source of bugs. VERIFIED (HOPL paper, full text of the corrected edition)

- **Citation:** Allen Wirfs-Brock and Brendan Eich, _JavaScript: The First 20 Years_, Proceedings of the ACM on Programming Languages 4 (HOPL), 12 June 2020, pp. 1–189, https://doi.org/10.1145/3386327 . Read in the edition marked _Authors' Corrections: March 2021_, sections 3.1, 3.7.2 and 5.
- **What it says:**
  - The purpose: "Automatic coercions were intended to lower the entry barrier for the initial adoption" "of JavaScript as a simple scripting language." As the language grew they "have proven to be a significant source of confusion and coding bugs." "This is particularly true for the == operator."
  - It wasn't in the ten-day version. Some were "added to Mocha after the initial ten-day sprint" "in response to alpha user requests to ease the integration of JavaScript and HTTP/HTML." "internal Netscape users requested that HTTP status codes containing the string value" `"404"` "should compare equal to the number 404 using == comparison." They also asked for an empty string to become 0 in numeric contexts, as a default for empty form fields.
  - The surprise it names: `1 == '1'` and `1 == '1.0'` but `'1' != '1.0'`. That is about strings and numbers. The section never mentions `null` or `undefined`.
- **Caveat:** one of the two authors is the language's designer, writing 25 years later.
- **For the post:** the bug-prone part of `==` is number against string, and it was asked for. `null == undefined` has a separate history (1.3), so whether `==` was a mistake and whether `== null` was one are two questions.
- **Text:** `scratchpad/leq-lit/A/text/hopl-jshopl.flow.txt`, `scratchpad/leq-lit/A/text/hopl-doi.txt`

### 1.2 Brendan Eich's own words on it: "And I did it. And that's a big regret", because equality stopped being an equivalence relation. VERIFIED (The New Stack, Wayback capture of December 2020; InfoQ report); ANECDOTAL (press quotations from a talk and an interview)

- **Citation:** David Cassel, _Brendan Eich on Creating JavaScript in 10 Days_ (title shortened), The New Stack, 26 August 2018, https://thenewstack.io/brendan-eich-on-creating-javascript-in-10-days-and-what-hed-do-differently-today/ (read at https://web.archive.org/web/20201219125247/https://thenewstack.io/brendan-eich-on-creating-javascript-in-10-days-and-what-hed-do-differently-today/ ; the live page refuses curl), which quotes an InfoWorld video interview; Dylan Schiemann, _Eich and Crockford on the Future of JavaScript_, InfoQ, 27 July 2018, https://www.infoq.com/news/2018/07/eich-crockford-js-future/ ; Brendan Eich on X, 10 May 2013, https://twitter.com/brendaneich/status/333008305461006336 (through X's embed service)
- **What it says:**
  - The request, as Brendan Eich retold it: "I'd like to compare a number to a string that contains that numeral." "Can you please make the equals operator just say," "Oh this looks like a two, and this looks like a string number two." "They're equal enough."
  - The answer: "And I did it. And that's a big regret, because that breaks" "an important mathematical property, the equivalence relation property". "It led to the addition of a second kind of equality operator" "when we standardized JavaScript."
  - Guy Steele's reply at the time, as Brendan Eich recalls it: "Don't worry about it. There are Lisps that have five kinds of equals operators." "We'll just add another one."
  - On X, 10 May 2013, on why early JavaScript converts instead of failing: "JS is not Java, no try/catch in 1.0: convert FTW!"
  - InfoQ, paraphrasing a talk at FullStack London: the biggest regret "was giving users what they asked for shortly after the initial release", with `12 == '12'` as the example.
- **Caveat:** both are journalists' transcriptions. InfoWorld's own page (17 August 2018) has the video and no transcript of this part. No page or post by Brendan Eich with the same words turned up.
- **For the post:** the short quote to use. The regret is about a number and a string. It doesn't mention `null`.
- **Text:** `scratchpad/leq-lit/A/text/newstack-eich-wb.txt`, `scratchpad/leq-lit/A/text/infoq-eich-crockford.txt`, `scratchpad/leq-lit/A/text/infoworld-eich.txt`, `scratchpad/leq-lit/A/text/tweet-333008305461006336.decoded.txt`

### 1.3 Whether `null == undefined` should be true was argued separately in 1997. The draft standard had it false. Microsoft's Shon Katzenberger wanted true, because pages relied on it, and that won on 27 February 1997. VERIFIED (Ecma's scanned TC39 papers; ECMA-262 1st edition)

- **Citation:** Scott Wiltamuth, _Notes from the 1/31 working group meeting_, ECMA/TC39/97/9, 1 February 1997, https://archives.ecma-international.org/1997/TC39/97-009.pdf ; _Notes from the 2/11 conference call_, 97/10, https://archives.ecma-international.org/1997/TC39/97-010.pdf ; _Notes from 2/14 working group meeting_, 97/15, https://archives.ecma-international.org/1997/TC39/97-015.pdf ; _Appendix D: Resolution History_ (extract from ECMA/TC39/97/23, 14 April 1997), items D.5 and D.5.11, https://archives.ecma-international.org/1997/misc/97misc-1.pdf ; _ECMA-262, 1st edition_, June 1997, section 11.9.3, https://ecma-international.org/wp-content/uploads/ECMA-262_1st_edition_june_1997.pdf
- **What it says:**
  - 31 January: "Consider comparing (null == undefined)." The draft had it as false. "Shon suggests true because of compatibility with existing pages." "MS has run across cases of this in web pages." "No resolution -- waiting on input from Brendan."
  - 14 February: "Netscape agrees to decide the scope of page breakage that is caused by" `(null != undefined)`, "which is the way this is spec'd now."
  - 27 February, in the draft's change log, _== Semantics_: rewritten "so that (a) null and undefined are considered equal," with number against string as a separate point (b).
  - The published 1st edition has only `==` and `!=`. Its steps 14 and 15: "If x is null and y is undefined, return true." "If x is undefined and y is null, return true." They come before any conversion, and nothing else equals either value, because the last step is "Return false."
- **Caveat:** the minutes don't say who decided on or before the 27th, or what Netscape's count of broken pages was. The notes of 28 February don't mention it.
- **For the post:** the strongest history finding. `== null` isn't a side effect of coercion. The committee looked at that one comparison on its own, had it strict, and made it loose on purpose, because people already wrote it. And no conversion happens in it.
- **Text:** `scratchpad/leq-lit/A/text/tc39-97-009.txt`, `scratchpad/leq-lit/A/text/tc39-97-010.txt`, `scratchpad/leq-lit/A/text/tc39-97-015.txt`, `scratchpad/leq-lit/A/text/tc39-97-012.txt`, `scratchpad/leq-lit/A/text/tc39-97misc1.txt`, `scratchpad/leq-lit/A/text/es1-pdf.txt`

### 1.4 JavaScript 1.2 did what the lint rule asks: `==` stopped converting, and `undefined` stopped equalling `null`. It needed a version attribute on the script tag, and it lasted one version. VERIFIED (Netscape manual and a 1997 interview, Wayback captures; HOPL)

- **Citation:** Netscape, _What's New in JavaScript 1.2_, chapter 8, _Operators_, last updated 22 October 1997, https://web.archive.org/web/19980224185255/http://developer.netscape.com/library/documentation/communicator/jsguide/operator.htm ; Lisa Rein, _JavaScript 1.2's evolution as explained by its creator_, NetscapeWorld, May 1997, https://web.archive.org/web/19970616183320/http://www.netscapeworld.com/netscapeworld/nw-05-1997/nw-05-js12.html ; HOPL (1.1), sections 5 and 9
- **What it says:**
  - With `LANGUAGE=JavaScript1.2` the operators "never attempt to convert operands from one type to another." "If the operands do not have like type, they are not equal." The manual's reason: "This approach avoids errors, maintains transitivity, and simplifies the language." Its table has `"3" == 3` printing `true` without the attribute and `false` with it.
  - Brendan Eich, in the interview, on `my.prop == null` being true for a missing property: "That's because JS has until 1.2 considered" `"undefined"` "to be equal to" `"null"`. "In 1.2 we're tightening things up so they aren't equal." The advice for every version was to test the object itself: `if (obj.prop)`.
  - HOPL: users found the old behaviour "surprising and confusing." "Brendan Eich decided to fix ==" by removing most of its coercions. The hope was that the script tag's version attribute would keep old pages working, but that "was already becoming difficult for Web developers to manage".
  - Then in the standards group, Brendan Eich hoped to bring the change along. "Shon Katzenberger successfully argued that it was too late to make such a change" "given the large number of existing Web pages it would break."
- **Caveat:** the interview is of May 1997, before 1.2 shipped in its final form, and no engine of that time was run. The later SpiderMonkey sources opened here no longer have a 1.2 mode for `==`, so whether the shipped 1.2 treated `null == undefined` as false rests on the manual's rule and the interview.
- **For the post:** between 1.2 and 1.3 there was a JavaScript where `==` meant what `===` means now, and by its designer's account `x == null` missed `undefined`. It was undone because existing pages would have broken. A mechanical `== null` to `=== null` fix makes the same change today, one file at a time.
- **Text:** `scratchpad/leq-lit/A/text/ns-js12-operator.txt`, `scratchpad/leq-lit/A/text/rein-1997.txt`, `scratchpad/leq-lit/A/text/hopl-jshopl.flow.txt`, `scratchpad/leq-lit/A/text/ssq-jsscan.txt`

### 1.5 `===` came from Microsoft: it proposed the operator to TC39 in July 1997 and shipped it in JScript 3.0. Netscape added it in JavaScript 1.3, the version that made `==` loose again. VERIFIED (HOPL; Netscape JavaScript 1.3 reference, Wayback capture; ECMA-262 3rd edition)

- **Citation:** HOPL (1.1), section 12 and figure 17; Netscape, _New Features in JavaScript 1.3_, copyright 1999, https://web.archive.org/web/20000815081640/http://developer.netscape.com/docs/manuals/communicator/jsref/js13.html ; _ECMA-262, 3rd edition_, December 1999, sections 11.9.3 to 11.9.6, https://ecma-international.org/wp-content/uploads/ECMA-262_3rd_edition_december_1999.pdf
- **What it says:**
  - HOPL: at the July 1997 meeting Scott Wiltamuth presented Microsoft's "initial proposal for 'ECMAScript 2.0'", with `switch`, `do while` and labels. "Also included were the === and !== operators". Its table of extensions at the end of 1997 ticks JScript 3.0 (Internet Explorer 4, October 1997) for `===` and leaves JavaScript 1.2 blank.
  - Netscape's 1.3 manual: "In JavaScript 1.2, == and != operators (equality operators) performed this strict equality comparison." "But, to comply with ECMA, in JavaScript 1.3, the equality operators have changed," "and two new strict equality operators have been added." The old operator "reverts to the JavaScript 1.1 implementation", and "Null and Undefined types are equal."
  - Its advice was to use both. "If the type of operand does not matter" "but the value should be the same, use ==."
  - The 3rd edition added section 11.9.6 for `===`, whose first step is "If Type(x) is different from Type(y), return false." So `null === undefined` is false. Section 11.9.3 for `==` kept steps 14 and 15 word for word.
- **Caveat:** the manual's own example has a slip: it says `10 === '10'` returns true under `==`'s heading. HOPL's account of Guy Steele suggesting a second operator (1.2) and of Microsoft proposing it aren't reconciled anywhere opened here.
- **For the post:** the first manual to describe `===` told people to choose by need. The advice to use only `===` came later, from other people.
- **Text:** `scratchpad/leq-lit/A/text/hopl-jshopl.flow.txt`, `scratchpad/leq-lit/A/text/ns-js13-new.txt`, `scratchpad/leq-lit/A/text/es3-pdf.txt`

### 1.6 The specification today handles `null == undefined` in two steps of its own, before any conversion. The only other thing that loosely equals `null` is `document.all`, and HTML gives legacy pages as the reason. VERIFIED (ECMA-262 and HTML living standards, read 26 Dec 2026)

- **Citation:** Ecma TC39, _ECMAScript Language Specification_, sections 7.2.13 _IsLooselyEqual_, 7.2.14 _IsStrictlyEqual_ and B.3.6 _The [[IsHTMLDDA]] Internal Slot_, https://tc39.es/ecma262/multipage/abstract-operations.html and https://tc39.es/ecma262/multipage/additional-ecmascript-features-for-web-browsers.html ; WHATWG, _HTML Standard_, section 2.6.4.1, https://html.spec.whatwg.org/multipage/common-dom-interfaces.html
- **What it says:**
  - `IsLooselyEqual`: step 1 hands same-type operands to `IsStrictlyEqual`. Steps 2 and 3: "If x is null and y is undefined, return true." "If x is undefined and y is null, return true." The conversions (number with string, BigInt, boolean, object) are steps 5 to 13. `null` appears in none of them, so `null == 0` and `null == ""` fall through to step 14, "Return false." In `null == false` the boolean becomes 0 first, and the answer is the same.
  - Step 4 is optional, for browsers: an object with an [[IsHTMLDDA]] slot equals both. Annex B: such objects "behave like undefined in the ToBoolean and IsLooselyEqual abstract operations". "There are no other known examples of this type of object" "and implementations should not create any with the exception of document.all."
  - HTML's reason is "compatibility with two classes of legacy content": pages that use "the presence of document.all as a way to detect legacy user agents", and pages that support only those browsers and use it without testing. Strict comparison is "unaffected".
- **For the post:** `x == null` has exactly three answers that are true: `null`, `undefined`, and one legacy browser object. None of the three involves a conversion. The usual argument against `==`, that you have to memorise a conversion table, doesn't apply to it.
- **Text:** `scratchpad/leq-lit/A/text/es-spec-abstract.txt`, `scratchpad/leq-lit/A/text/es-spec-annexb.txt`, `scratchpad/leq-lit/A/text/html-common-dom.txt`

### 1.7 V8's strong mode did ban `==`, and its author wrote down the problem: a ban that spared `x == null` "seems like a slippery slope". The feature people liked most was the end of implicit conversions, and the mode was dropped for other reasons. VERIFIED (strawman, V8 test, closing post, TC39 notes); Vendor (Google)

- **Citation:** Andreas Rossberg, _A Strong Mode for JavaScript (Strawman proposal)_, 2015, https://docs.google.com/document/d/1Qk0qC4s_XNCLemj42FqfsRLp49nDQMZ1y7fwf5YjaI4/ (linked from V8's 2015 page, https://web.archive.org/web/20150319204110/https://developers.google.com/v8/experiments ); V8 test `test/mjsunit/strong/equality.js`, https://android.googlesource.com/platform/external/v8/+/23f628c/test/mjsunit/strong/equality.js ; code review 917703003, https://codereview.chromium.org/917703003 ; Andreas Rossberg, _An update on strong mode_, 11 February 2016, https://groups.google.com/g/strengthen-js/c/ojj3TDxbHpQ ; TC39 notes, 28 January 2016, https://github.com/tc39/notes/blob/main/meetings/2016-01/jan-28.md
- **What it says:**
  - The rule: "It is a SyntaxError to use" `==` or `!=`, implemented in both V8 and Traceur. "The conversion semantics of sloppy equality is hard to predict." "It has long been best practice in JavaScript to use" the strict pair. Deprecating them altogether "might be too harsh."
  - The alternative considered was to throw when the types differ. "However, that would still preclude popular patterns like" `x == null`. "Introducing an exception for that seems like a slippery slope."
  - V8's test asserts that `'use strong'; 0 == 0` throws a SyntaxError.
  - The closing post: no implicit conversions "perhaps was the most positive." It is "by far the most popular strong mode feature". "none of the code we touched relied on any implicit coercion" "other than ToBoolean and ToString." It doesn't mention `== null`, or how such checks were ported.
  - The end: classes couldn't be locked down, "ES6 performance sucks!", and the mode meant "literally hundreds of new code paths". "overall it is not clear that the benefits justify the costs."
- **Caveat:** "the code we touched" was part of the Octane benchmarks, part of the Traceur compiler and "a couple of other examples".
- **For the post:** the one attempt found to take `==` out of the language met the `== null` question, called the pattern popular, and refused the exception so as not to open a door. ESLint and Biome answered the same question with options.
- **Text:** `scratchpad/leq-lit/A/text/strongmode-strawman.txt`, `scratchpad/leq-lit/A/text/strong-docs-wb2015.txt`, `scratchpad/leq-lit/A/text/strong-equality-test.txt`, `scratchpad/leq-lit/A/text/strong-review-917703003.txt`, `scratchpad/leq-lit/A/text/strong-update.txt`, `scratchpad/leq-lit/A/text/tc39-2016-01-28.txt`

### 1.8 No proposal to remove or change `==` was found in TC39's records. The idea comes up on the mailing list, and Brendan Eich's answer in 2014 was that there is too much of it to remove. VERIFIED (es-discuss threads); a search that found nothing (TC39 notes)

- **Citation:** Francisco Ferreira and others, _Stricter "use strict"_, es-discuss, April 2013, https://esdiscuss.org/topic/stricter-use-strict ; Kevin Smith, Brendan Eich and others, _Equality Reform(ul)ation_, es-discuss, January 2014, https://esdiscuss.org/topic/equality-reform-ul-ation
- **What it says:**
  - 2013: a reader asked for a `"use stricter"` mode that would "Either force the usage of === instead of ==" "or make == more type safe." David Bruant's reply was to build a tool instead: "you can enforce the sublanguage of your choice in your projects."
  - 2014, Kevin Smith, on the interpretive half of `==`: "can we slay C?" Brendan Eich: "There's a lot of == usage out there". "It would be better to repair == by allowing developers" "to opt string and boolean (note lowercase) into B", that is, to make mixed comparisons an error through value objects.
- **Method:** `gh search code` over tc39/notes for strong mode, `"use stricter"`, stricter, nullish and `document.all` (26 Dec 2026). Strong mode's one session (1.7) is the only agenda item found about restricting `==`. GitHub's code search doesn't index `==`, so a short aside could be missed.
- **Caveat:** ES4's draft strict mode was checked only through one 2007 to 2008 es-discuss thread, which doesn't discuss equality.
- **For the post:** in 2013 the answer on the list was to ban `==` with a tool, and that is where the ban lives.
- **Text:** `scratchpad/leq-lit/A/text/esd-stricter.txt`, `scratchpad/leq-lit/A/text/esd-equality-reform.txt`, `scratchpad/leq-lit/A/text/esd-es4-strict.txt`

### 1.9 The later features checked all avoided `==`. The two about missing values took its `null` and `undefined` pair and left the rest. VERIFIED (proposal READMEs, ECMA-262)

- **Citation:** _Array.prototype.includes Proposal_, README, https://github.com/tc39/proposal-Array.prototype.includes ; _ECMAScript Pattern Matching_, README (Stage 1), https://github.com/tc39/proposal-pattern-matching ; ECMA-262, sections 14.12.3 _CaseClauseIsSelected_ and 24.1.3.6 _Map.prototype.get_, https://tc39.es/ecma262/multipage/
- **What it says:**
  - `includes`: "Using Abstract Equality Comparison would be bonkers, of course." It took SameValueZero so that `NaN` is found.
  - `switch` returns `IsStrictlyEqual(input, clauseSelector)`, so `case null:` doesn't match `undefined`.
  - `Map` lookups and pattern matching's literals use SameValue. In pattern matching "the null literal" is one of those literals, so a `null` pattern matches only `null`.
  - `?.` and `??` test for either value (2.8).
- **For the post:** a short aside. New features steer clear of loose equality in general, while the test for either empty value got syntax of its own.
- **Text:** `scratchpad/leq-lit/A/text/incl-readme2.txt`, `scratchpad/leq-lit/A/text/pm-readme.txt`, `scratchpad/leq-lit/A/text/es-statements.txt`, `scratchpad/leq-lit/A/text/es-keyed.txt`

## 2. Two empty values

### 2.1 Two empties because JavaScript copied Java's `null` for objects and needed something else for a variable that could hold anything. Its designers' history says the pair has confused programmers ever since. VERIFIED (HOPL; two posts by Brendan Eich through X's embed service)

- **Citation:** HOPL (1.1), sections 3.1 and footnote 17; Brendan Eich on X, 4 May 2013, https://twitter.com/brendaneich/status/330775086208524288 , and 4 July 2015, https://twitter.com/brendaneich/status/617450289889607681 ; Axel Rauschmayer, _JavaScript history: undefined_, 2ality, 11 May 2013, https://web.archive.org/web/20220323170708/https://2ality.com/2013/05/history-undefined.html (the live page is gone)
- **What it says:**
  - HOPL: JavaScript 1.0 has "two special values that represent the absence of a useful data value." `undefined` is for uninitialised variables and missing properties. `null` "is intended to represent" "no object", is "modeled after Java's null value", "and it facilitates integration of JavaScript with objects implemented using Java."
  - "Throughout its entire history the existence of these two similar but observably different values" "has caused confusion among JavaScript programmers many of whom are uncertain" "about when they should use one of them instead of the other."
  - In JavaScript 1.0 `undefined` had no name. You declared a variable and left it empty. In 1.1, `delete` set a property to `null`.
  - Brendan Eich, 2013: "Java has null but only for reference types. With untyped JS," "the uninitialized value should not be reference-y or convert to 0." In 2015: `null` means "no object", `undefined` means "no value". "Really it's an abstraction leak: null and objects shared a Mocha type tag."
- **For the post:** from the start a missing value could arrive either way, and `undefined` had no name to compare against. The 1997 interview in 1.4 already teaches `my.prop == null` as the test that covers both.
- **Text:** `scratchpad/leq-lit/A/text/hopl-jshopl.flow.txt`, `scratchpad/leq-lit/A/text/tweet-330775086208524288.decoded.txt`, `scratchpad/leq-lit/A/text/tweet-617450289889607681.decoded.txt`, `scratchpad/leq-lit/A/text/2ality-undefined.txt`

### 2.2 TypeScript lets you compare anything with `null` or `undefined` on purpose. In spring 2016 its nightly builds rejected `arg == null` on a type without `null`. Anders Hejlsberg took the error out, for defensive checks, within a day of the report. VERIFIED (PR, issue, checker source at v6.0.3); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Allow equality comparisons to undefined and null in strict null checking mode_, microsoft/TypeScript#8452, opened and merged 4 May 2016 (UTC), https://github.com/microsoft/TypeScript/pull/8452 , fixing _Allow comparing anything with null or undefined even when strict null checks are enabled_, #8439, 3 May 2016, https://github.com/microsoft/TypeScript/issues/8439 ; `isTypeEqualityComparableTo` in `src/compiler/checker.ts` at v6.0.3, https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts
- **What it says:**
  - The complaint, against `1.9.0-dev.20160503`: "Operator `==` cannot be applied to type X and null". The reporter's projects were "full of these errors when" `strictNullChecks` "is enabled". Anders Hejlsberg: "Yup, this one is already on our list."
  - The PR: the four operators "can be used to compare any type to" `undefined` or `null`. "This makes it possible to practice 'defensive coding'" "that checks for invalid arguments at run-time". Its example is `if (obj == null) { throw new TypeError(...) }`. "it may be useful to guard against invalid arguments passed from plain JavaScript code."
  - The code today is one line: `return (target.flags & TypeFlags.Nullable) !== 0 || isTypeComparableTo(source, target);`. The check for `==`, `!=`, `===` and `!==` calls it in both directions, so one nullable side is enough. There's no comment giving the reason. `switch` cases use the same function, so `case null:` is exempt too.
- **Caveat:** `strictNullChecks` itself was merged on 21 March 2016 (#7140, see 2.5), so the error can't have been in nightly builds for more than about six weeks. It never reached a release.
- **For the post:** the exemption was written for `== null`, the comparison the lint rule bans, in the pattern the rule's fix breaks. The team's own example is a loose check. It treats `=== null` the same way, which is why nothing complains when the fix leaves a check that can never be true.
- **Text:** `scratchpad/leq-lit/A/gh/ts-8452.json`, `scratchpad/leq-lit/A/gh/ts-8439.json`, `scratchpad/leq-lit/A/gh/ts-8439-comments.json`, `scratchpad/leq-lit/A/text/ts-checker-603.txt`

### 2.3 Two requests to report a `=== null` that can't be true have been open since 2016 and 2017. The team calls defensive checks "non-negotiable" but finds `null` against `string | undefined` suspicious, and users keep describing the same broken refactor. VERIFIED (both threads read in full); ANECDOTAL (the users' accounts)

- **Citation:** _disallow comparing to null and undefined unless they are valid cases in strict null mode_, microsoft/TypeScript#11920, 28 October 2016, open, labelled Suggestion and Awaiting More Feedback, https://github.com/microsoft/TypeScript/issues/11920 ; _raise a type error on attempt to strict-equal-compare a value of string | null to undefined_, #14764, 21 March 2017, open, same labels, https://github.com/microsoft/TypeScript/issues/14764 ; duplicate: _Typescript should warn when checking for null or undefined on non-nullable type_, #17896, 18 August 2017, https://github.com/microsoft/TypeScript/issues/17896
- **What it says:**
  - Ryan Cavanaugh on #11920: "We intentionally allow this for the sake of defensive programming" "(i.e. defending against missing inputs from non-TS code)." "If there's enough demand we could add a flag or something."
  - Ryan Cavanaugh on #14764: "I think that part is non-negotiable -- it should be 'cheap' to check" for those errors. But "Checking a `null` against `string | undefined` does feel really suspicious to me." "looking for the other is not what you meant."
  - Users, in the two threads:
    - `T | null` changed to `T | undefined`: "plenty of post-use-site checks like `result === null` became silently borked." "I saw no squiggles and thought" "'wow that refactoring went quick!' but then runtime failures got me."
    - an optional property set to `undefined` instead of `null`: "This caused a bug because other code did a strict-equality check" `foo.prop === null` "which was now always false."
    - `number|null` to `number|undefined`: "my code stopped to work because there were" `===null` "checks still left behind."
    - a tokenizer that returned an empty string at the end, tested with `!== null`: "Just had an infinite loop that lead me to this issue."
    - one report runs the other way: a `== null` check stopped working when the special case became a string.
- **Caveat:** self-selected reports, one line each, none with a link to code.
- **For the post:** good primary evidence that `=== null` against an `undefined` is a bug people hit in typed code, and that the compiler says nothing. The first three would have kept working with `== null`.
- **Text:** `scratchpad/leq-lit/A/gh/ts-11920.json`, `scratchpad/leq-lit/A/gh/ts-11920-comments.json`, `scratchpad/leq-lit/A/gh/ts-14764.json`, `scratchpad/leq-lit/A/gh/ts-14764-comments.json`, `scratchpad/leq-lit/A/gh/ts-17896.json`, `scratchpad/leq-lit/A/gh/ts-17896-comments.json`

### 2.4 My check: of 16 correct `== null` checks rewritten to `=== null`, `tsc --strict` rejected 6 and accepted 10. It notices only when later code needs `undefined` gone. My check (local run)

- **Citation:** TypeScript 6.0.3, `--strict --noEmit --target es2022`, run 26 Dec 2026 on `check/original.ts` (loose, compiles) and `check/narrowing.ts` (strict).
- **What it says:** the loose file gives one error, the control on line 81: `n === ""` with `n: number` is TS2367, "This comparison appears to be unintentional because the types" `'number'` and `'string'` "have no overlap." The other control, `n === null` with `n: number`, gives nothing. The strict file:

  | Rewrite, where the value is really `undefined` | `tsc --strict` | What happens at run time |
  | --- | --- | --- |
  | `const v = map.get(k); if (v === null) return -1; return v;` | compiles | returns `undefined` |
  | the same with a declared `: number` return | error TS2322 |  |
  | the same, then `v + 1` | error TS18048 |  |
  | `row.label === null ? "none" : row.label`, type inferred | compiles | gives `undefined` |
  | the same with a declared `: string` | error TS2322 |  |
  | `if (row.label === null) return ""; row.label.toUpperCase()` | error TS18048 |  |
  | the same with `label?: string \| null` | error TS18048 |  |
  | `if (row.label !== null) console.log(row.label.toUpperCase())` | error TS18048 |  |
  | `row.label === null ? "" : a template literal` | compiles | prints `undefined` in the text |
  | `row.label !== null` as a returned boolean | compiles | always `true` |
  | `rows.filter((row) => row.label !== null)` | compiles | keeps everything |
  | `if (row.label === null) console.warn(...)` | compiles | never warns |
  | `lines.find(...)`, then `=== null` and `throw` | compiles | doesn't throw, returns `undefined` |
  | optional parameter, `if (size === null) return 0`, then a template literal | compiles | prints `undefinedpx` |
  | `if (row.label !== null) console.log(row.label)` | compiles | logs `undefined` |
  | `while (at !== null) at = at?.parent` | compiles | never ends |

- **Method:** the run-time column was executed in Node 24.14.1 for the ten that compile, next to the loose original, which gives the intended answer each time (`check/runtime.mjs`; the loop was stopped at 1,000 rounds).
- **Caveat:** I chose the 16, so 6 and 10 aren't a rate. The corpus has to give the real split.
- **For the post:** the pattern is the finding. A method call, arithmetic or a declared type catches the mistake. A template literal, a log, a filter, a boolean, a guard that throws, or an inferred return type doesn't. Declared return types are worth something here.
- **Text:** `scratchpad/leq-lit/A/text/check-tsc.txt`, `scratchpad/leq-lit/main/raw/a-tsc-rerun.txt`, `scratchpad/leq-lit/A/text/check-runtime.txt`, `scratchpad/leq-lit/A/check/narrowing.ts`, `scratchpad/leq-lit/A/check/original.ts`

### 2.5 TypeScript has narrowed both values on `x != null` since the first non-null types, and its handbook teaches it. A request to make `==` mean `===` was declined in 2015. VERIFIED (PR #7140, handbook, two issues); Vendor (Microsoft)

- **Citation:** Anders Hejlsberg, _Non-nullable types_, microsoft/TypeScript#7140, 18 February 2016, https://github.com/microsoft/TypeScript/pull/7140 ; _TypeScript Handbook: Narrowing_, https://www.typescriptlang.org/docs/handbook/2/narrowing.html , read 26 Dec 2026; _Add an option to the compiler to switch between the strict equality or strict inequality operator and the non-strict version syntax_, #4796, September 2015, closed, labelled Declined, https://github.com/microsoft/TypeScript/issues/4796 ; _Should warn/flag against ANYTHING !== null_, #6926, February 2016, closed, labelled By Design, https://github.com/microsoft/TypeScript/issues/6926 ; _Allow `== null` to narrow `unknown` to `null | undefined`_, #32798, August 2019, labelled Bug, closed as completed, https://github.com/microsoft/TypeScript/issues/32798
- **What it says:**
  - The PR that brought `strictNullChecks`: "double-equals operators check for both values no matter which one is specified" "whereas triple-equals only checks for the specified value". Its example is `x != null ? f(x) : ""`.
  - The handbook: "checking whether something" `== null` "actually not only checks whether it is specifically the value null" "- it also checks whether it's potentially undefined."
  - #4796, Daniel Rosenwasser: "if you wanted to write something one way," "you should have written it that way."
  - #6926: a user liked that the tools encourage `!==`, "but I slipped and ended up doing" `!== null`, "and neither called me on it." Ryan Cavanaugh: "Some things _do_ use" `null`; "it would be odd to tell those people they can't test for it."
- **Method:** title searches of the tracker for double equals (2 results), triple equals (1), loose equality (2) and strict equality (5), and `eqeqeq` in issue bodies (1), on 26 Dec 2026. None asks for an option that rejects `==`. #4796 is the nearest. _add an option that flags coercion_ (#7746, March 2016, closed) is about conditions and string concatenation, not `==`.
- **For the post:** #6926 is this post's subject from the other side: someone who means `!= null` and types the extra `=` out of habit.
- **Text:** `scratchpad/leq-lit/A/gh/ts-7140.json`, `scratchpad/leq-lit/A/text/ts-narrowing.txt`, `scratchpad/leq-lit/A/gh/ts-4796.json`, `scratchpad/leq-lit/A/gh/ts-4796-comments.json`, `scratchpad/leq-lit/A/gh/ts-6926.json`, `scratchpad/leq-lit/A/gh/ts-6926-comments.json`, `scratchpad/leq-lit/A/gh/ts-32798.json`, `scratchpad/leq-lit/A/gh/ts-7746.json`, `scratchpad/leq-lit/A/src/ts-searches.txt`

### 2.6 The people found recommending one empty value all pick `undefined`: Douglas Crockford, Sindre Sorhus and the TypeScript compiler's authors. The rule built on that advice, `unicorn/no-null`, tells you to write `== undefined`. VERIFIED (lesson transcript, discussion, guideline page, rule docs)

- **Citation:** Douglas Crockford, _Good Parts Reconsidered_, a lesson in _The Good Parts of JavaScript and the Web_, Frontend Masters, https://web.archive.org/web/20250515062851/https://frontendmasters.com/courses/good-parts-javascript-web/good-parts-reconsidered/ ; Sindre Sorhus, _Intent to stop using `null` in my JS code_, 2 April 2019, https://github.com/sindresorhus/meta/discussions/7 ; Microsoft, _Coding guidelines_, TypeScript wiki, https://github.com/microsoft/TypeScript/wiki/Coding-guidelines ; _no-null_, eslint-plugin-unicorn docs, https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-null.md (all read 26 Dec 2026)
- **What it says:**
  - Crockford: "So I've stopped using null. JavaScript has two bottom values," "which is at least one more than it should." "I just use undefined now for everything."
  - Sindre Sorhus: "most developers use null and undefined inconsistently and interchangeably," "and few know when to use which." Default parameters "only work with undefined." But "We cannot change browser and Node.js APIs that accept/return null." "JSON doesn't support undefined".
  - TypeScript: "Use `undefined`. Do not use null." The page opens by saying it probably does not pertain to the reader: it is for "contributors to the TypeScript project's codebase", and "This is _**NOT**_ a prescriptive guideline for the TypeScript community".
  - `no-null` marks `if (bar == null) {}` as wrong and `if (bar == undefined) {}` as right. It leaves `foo === null` alone by default.
- **Caveat:** the lesson is undated on the page; it talks about ES6 as coming. The transcript is the publisher's.
- **For the post:** the TypeScript page is cited as a reason for the rule in `no-null`'s own docs, and the page says it isn't advice to anyone else. And `no-null`'s correct example is a loose comparison, which `eqeqeq` reports at its default. With both rules on, no single comparison covers both values.
- **Text:** `scratchpad/leq-lit/A/text/fem-reconsidered-wb.txt`, `scratchpad/leq-lit/A/text/sindre-disc7.txt`, `scratchpad/leq-lit/A/text/ts-guidelines.txt`, `scratchpad/leq-lit/A/text/unicorn-no-null.txt`

### 2.7 The case for keeping both is that they say different things. Even so, MDN tells API authors to accept them as the same. VERIFIED (MDN, two threads); ANECDOTAL (the comments)

- **Citation:** MDN, _null_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/null , read 26 Dec 2026; David Bruant and others, _No need for 2 "absence representations"_, ECMAScript-regrets#26, May 2013, https://github.com/DavidBruant/ECMAScript-regrets/issues/26 ; comments on Sindre Sorhus's discussion (2.6)
- **What it says:**
  - MDN: "JavaScript is unique to have two nullish values". "Semantically, their difference is very minor: undefined represents the absence of a value," "while null represents the absence of an object." "If you are designing an API, you should likely accept null and undefined" "as equivalent inputs, because many codebases have stylistic rules" "about when to use null or undefined by default."
  - For two: `null` "is confirmed lack of value," `undefined` "is unknown value (never defined)." Another: "it helps me in debugging (i.e. knowing that I failed to set a value".
  - Against: "that's exactly an issue adds complexity of differentiating things" "that don't need to be different."
- **For the post:** a team can hold either view inside its own code. At a boundary, MDN's advice is what `== null` does in one comparison.
- **Text:** `scratchpad/leq-lit/A/text/mdn-null.txt`, `scratchpad/leq-lit/A/gh/regrets-26.json`, `scratchpad/leq-lit/A/gh/regrets-26-comments.json`, `scratchpad/leq-lit/A/text/sindre-disc7.txt`

### 2.8 `?.` and `??` test for the same two values as `== null`, and the optional chaining README spells out every example with `== null`. VERIFIED (both READMEs)

- **Citation:** Claude Pache, Gabriel Isenberg, Daniel Rosenwasser, Dustin Savery, _Optional Chaining for JavaScript_, README, https://github.com/tc39/proposal-optional-chaining ; Gabriel Isenberg, Daniel Ehrenberg, Daniel Rosenwasser, _Nullish Coalescing for JavaScript_, README, https://github.com/tc39/proposal-nullish-coalescing (both Stage 4; read 26 Dec 2026)
- **What it says:**
  - `a?.b` is explained as `a == null ? undefined : a.b`, and calls, indexes, `delete` and nested chains the same way. "The desugaring is not exact in the sense that the LHS" "should be evaluated only once and that `document.all` should behave as an object."
  - On `foo?.()`: "Instead of making calls a special case where we check" `typeof foo === 'function'`, "we simply check `foo == null` across the board."
  - A missing setting is glossed as `(response.settings == null)`.
  - `??`: "serves as an equality check against nullary values (`null` or `undefined`)." "the intent is to provide a complementary operator to the" optional chaining operator.
  - The strict pair turns up only in the 2019 discussion of `document.all` (2.9), not in either README.
  - Why stop at two: "an unexpected null/undefined value, being a symptom of a probable bug, should be reported" "as a TypeError rather than swept under the rug."
- **For the post:** the proposal's own shorthand for a missing value is the comparison the rule bans. A default and a property read now have operators of their own. What's left for `== null` is the bare test: a guard, a filter, a returned boolean.
- **Text:** `scratchpad/leq-lit/A/text/oc-readme.txt`, `scratchpad/leq-lit/A/text/nc-readme.txt`

### 2.9 The two operators differ from `== null` in one case, `document.all`, and the proposals' authors confirmed in July 2019 that it's intended. VERIFIED (two proposal threads)

- **Citation:** _How does this interact with [[IsHTMLDDA]]_, tc39/proposal-optional-chaining#108, 26 July 2019, https://github.com/tc39/proposal-optional-chaining/issues/108 ; _pre-Stage 3 review_, tc39/proposal-nullish-coalescing#42, July 2019, https://github.com/tc39/proposal-nullish-coalescing/issues/42
- **What it says:**
  - `jridgewell`: `document.all ?? x` "is supposed to evaluate to" `document.all`. "That's why the examples and desugaring are using" `left === null || left === undefined`.
  - `rkirsling` objected that no existing way of writing it behaves so, and that JavaScriptCore's bytecode "literally has" `OpNeqNull`. Then agreed: nobody will write new code with `??` that checks for old browsers.
  - `ljharb`: "document.all is a falsy object; it's still an object and as such," "shouldn't be considered nullish for this operator." For a compiler, treating it as `null` is "a fine decision for a babel transform to make in a" `"loose"` "mode".
  - The opening post saw the cost: "a simple `== null` comparison would not be enough for 100% coverage" "because of that one loophole. I doubt this would affect many people, though."
- **For the post:** the only difference in behaviour between `x === null || x === undefined` and `x == null` is one browser object kept for old pages. One clause.
- **Text:** `scratchpad/leq-lit/A/gh/oc-108.json`, `scratchpad/leq-lit/A/gh/oc-108-comments.json`, `scratchpad/leq-lit/A/text/nc-42.txt`

### 2.10 Facebook moved a codebase to `?.` in 2018 and got bugs from `!== null`: values that used to be `null` became `undefined`. An engineer there found "a dozen such bugs" with a quick search. VERIFIED (thread read in full); ANECDOTAL (one engineer's account); Vendor (Facebook)

- **Citation:** GitHub user 0x24a537r9, _Changing null -> undefined potentially dangerous_, tc39/proposal-optional-chaining#65, 30 May 2018, https://github.com/tc39/proposal-optional-chaining/issues/65
- **What it says:**
  - "At Facebook, we recently adopted a subset of" `?.` "in our codebase", through a codemod from the `idx` helper, which kept `null` as `null`. It "has introduced a number of bugs related to" `?.` "always returning" `undefined`, "even when the original value was" `null`.
  - One class: "when they're unintentionally treated differently (this caused another major bug internally when" `!== null` "was used instead of" `!= null` ")".
  - `nullOrString?.field !== null` "will always pass even if" `nullOrString` "is null". "(we've found a dozen such bugs and their contrapositives" "with a quick grep of our codebase)". A dozen more turned `Number(...)` of `null`, 0, into `NaN`. At least two crashes came from React being given `undefined`.
  - The author asked for `?.` to keep `null`, ran a poll on Reddit, and withdrew: "I was wrong. We should indeed go for the original" behaviour.
- **Caveat:** no code or links to the bugs. The dozen is the author's own rough count, and it includes the opposite check. The React behaviour is as described in 2018.
- **For the post:** the best public case found of `!== null` breaking at scale, and it has the post's shape: an automatic edit changed which empty value arrives, and strict checks elsewhere stopped working. `!= null` would have carried on.
- **Text:** `scratchpad/leq-lit/A/gh/oc-65.json`, `scratchpad/leq-lit/A/gh/oc-65-comments.json`

### 2.11 CoffeeScript turns every `==` into `===` because coercion is undesirable, and compiles its own existence test to `!= null`. VERIFIED (documentation and changelog)

- **Citation:** _CoffeeScript documentation_, sections _Operators and Aliases_ and _The Existential Operator_, and change log entry 0.2.0 (5 January 2010), https://coffeescript.org/ , read 26 Dec 2026
- **What it says:**
  - "Because the == operator frequently causes undesirable coercion, is intransitive," "and has a different meaning than in other languages, CoffeeScript compiles == into ===".
  - And: "if the compiler knows that a is in scope and therefore declared," `a?` "compiles to a != null, not a !== null." "The != makes a loose comparison to null," "which does double duty also comparing against undefined."
  - The existential operator is in the notes for 0.2.0, January 2010. Optional chaining reached stage 4 in December 2019.
- **Caveat:** the date is of the operator. When the generated code became `!= null` wasn't traced.
- **For the post:** a language that agreed with every argument against `==` still needed `== null`, and said why in one sentence.
- **Text:** `scratchpad/leq-lit/A/text/coffee-docs.txt`, `scratchpad/leq-lit/B/text/coffee.txt`, `scratchpad/leq-lit/A/gh/oc-65-comments.json`

### 2.12 When esbuild compiles `?.` and `??` for older targets it writes `== null`. TypeScript, Babel, Oxc and swc write two strict tests by default, because of `document.all`. VERIFIED (docs, sources, issue) and My check (local run)

- **Citation:** Babel docs, _@babel/plugin-transform-nullish-coalescing-operator_, https://babeljs.io/docs/babel-plugin-transform-nullish-coalescing-operator , _@babel/plugin-transform-optional-chaining_, https://babeljs.io/docs/babel-plugin-transform-optional-chaining , and _Compiler assumptions_, https://babeljs.io/docs/assumptions ; _Less output from optional chaining and null coalescing operator_, microsoft/TypeScript#34670, October 2019, closed, labelled Working as Intended, https://github.com/microsoft/TypeScript/issues/34670 ; esbuild `internal/js_parser/js_parser_lower.go`, swc `optional_chaining_impl.rs` and Oxc `optional_chaining.rs` on their main branches; all read 26 Dec 2026. Local runs of esbuild 0.28.2, tsc 6.0.3 and rolldown 1.4.0 (Oxc's transformer), target ES2019.
- **What it says:**

  | Tool | `row?.label` becomes | Option for `== null` |
  | --- | --- | --- |
  | esbuild 0.28.2 (run) | `row == null ? void 0 : row.label` | none found in its lowering code; this is the default |
  | TypeScript 6.0.3 (run) | `row === null \|\| row === void 0 ? void 0 : row.label` | none; request closed |
  | Oxc in rolldown 1.4.0 (run) | the same as TypeScript | `assumptions.noDocumentAll`, for `?.` only |
  | Babel (docs) | the same | `noDocumentAll`, or the older `loose` |
  | swc (source) | the same | `no_document_all` |
  - Babel: "We cannot use != null here because document.all == null" "and document.all has been deemed not" `"nullish"`. With the assumption on, "this transform will pretend document.all does not exist, and perform loose equality checks".
  - esbuild's source comment: `"x?.y" => "x == null ? void 0 : x.y"`. For `??` the run gives `row != null ? row : "none"`.
  - #34670 asked TypeScript for `== null` to save bytes. A contributor answered with `document.all`; the team's only answer is the label.

- **Caveat:** Babel and swc weren't run. In the Oxc run, `noDocumentAll` changed `?.` and left `??` as two strict tests.
- **For the post:** a team that bans `== null` in source and lowers with esbuild ships `== null` anyway, from its own `?.`. Nothing misbehaves, because the two tests differ only on `document.all`. So the case for the ban has to rest on how the code reads.
- **Text:** `scratchpad/leq-lit/A/text/check-compilers.txt`, `scratchpad/leq-lit/A/text/check-rolldown.txt`, `scratchpad/leq-lit/A/text/babel-nc.txt`, `scratchpad/leq-lit/A/text/babel-oc.txt`, `scratchpad/leq-lit/A/text/babel-assumptions.txt`, `scratchpad/leq-lit/A/text/esbuild-lower.txt`, `scratchpad/leq-lit/A/text/swc-oc-impl.txt`, `scratchpad/leq-lit/A/text/oxc-oc.txt`, `scratchpad/leq-lit/A/gh/ts-34670.json`, `scratchpad/leq-lit/A/gh/ts-34670-comments.json`

### 2.13 Minifiers turn the two-sided strict test back into `== null`: esbuild and Oxc do, Bun 1.5.0 doesn't. None of them touches `x === null`. VERIFIED (sources, Terser README) and My check (local run)

- **Citation:** esbuild `internal/js_parser/js_parser.go` and `internal/js_ast/js_ast_helpers.go`; Oxc `crates/oxc_minifier/src/peephole/minimize_logical_expression.rs`; Terser README, _Compiler assumptions_, and `lib/compress/index.js`, https://github.com/terser/terser ; main branches read 26 Dec 2026. Local runs of esbuild 0.28.2, rolldown 1.4.0 (Oxc's minifier) and Bun 1.5.0.
- **What it says:**

  | Source | esbuild `--minify` | Oxc | Bun `--minify` |
  | --- | --- | --- | --- |
  | `x === null \|\| x === undefined` | `n==null` | `x == null` | `n===null\|\|n===void 0` |
  | `x !== null && x !== undefined` | `n!=null` | `x != null` | `n!==null&&n!==void 0` |
  | the first, `? "none" : x` | `n??"none"` | `x ?? "none"` | unchanged |
  | `x === null` | unchanged | unchanged | unchanged |
  | `x == undefined` | `n==null` | `x == null` | `n==null` |
  - Oxc's comment: "Compress `foo === null || foo === undefined` into `foo == null`." "This compression assumes that `document.all` is a normal object."
  - Terser lists the same assumption: "`document.all` is not `== null`". Its source treats `foo === null || foo === undefined` and `foo == null` as the same test when it makes a `??`, and has a branch that merges a bare `null === x || undefined === x` into `null == x`.

- **Caveat:** Terser wasn't run, so its row is read from source: the merging branch expects the constant on the left, and whether it fires on `x === null || x === undefined` as typed wasn't tested. What each bundler or framework minifies with by default wasn't checked.
- **For the post:** the shipped-code highlight. Write `x === null || x === undefined` to satisfy the rule, and the production bundle can say `x==null`. The minifiers that do this treat the two as the same, and treat `x === null` as different. The lint fix treats `x == null` and `x === null` as the same.
- **Text:** `scratchpad/leq-lit/A/text/check-compilers.txt`, `scratchpad/leq-lit/A/text/check-rolldown.txt`, `scratchpad/leq-lit/A/text/esbuild-parser.txt`, `scratchpad/leq-lit/A/text/esbuild-nullish.txt`, `scratchpad/leq-lit/A/text/oxc-min-logical.txt`, `scratchpad/leq-lit/A/text/terser-readme.txt`, `scratchpad/leq-lit/A/text/terser-compress.txt`

### 2.14 Which empty value arrives depends on the API. The language mostly gives `undefined`, the DOM and JSON give `null`, and `RegExp.exec` gives both. VERIFIED (ECMA-262, DOM, HTML, RFC 8259, MDN) and My check (local run)

- **Citation:** ECMA-262, sections on `Map.prototype.get` and `RegExpBuiltinExec`, https://tc39.es/ecma262/multipage/ ; WHATWG, _DOM Standard_, https://dom.spec.whatwg.org/ , and _HTML Standard_, Web storage, https://html.spec.whatwg.org/multipage/webstorage.html ; RFC 8259, section 3, https://www.rfc-editor.org/rfc/rfc8259 ; MDN pages for `Array.prototype.find`, `JSON.stringify` and default parameters; React docs, _useRef_, https://react.dev/reference/react/useRef . Rows marked * were also run in Node 24.14.1, 26 Dec 2026.
- **What it says:**

  | Where it comes from | Nothing there gives |
  | --- | --- |
  | missing property * | `undefined` |
  | `map.get(key)` * | `undefined` (or a stored `null`) |
  | `array.find(...)`, `array.at(...)` out of range * | `undefined` |
  | optional parameter left out * | `undefined`; a default applies to `undefined` and not to `null` |
  | `a?.b` when `a` is `null` * | `undefined` |
  | `/a/.exec(s)` with no match * | `null` |
  | an optional group that didn't take part * | `undefined` |
  | `JSON.parse` * | `null` for `null`, `undefined` for a missing key; JSON has no `undefined` |
  | `JSON.stringify({ a: undefined })` * | the key disappears; in an array it becomes `null` |
  | `querySelector`, `getElementById` | `null` |
  | `localStorage.getItem` | `null` |
  | a React DOM ref when the node is gone | `null` |
  - `querySelector` returns the first match, "otherwise null." `getItem` returns "null if the given key does not exist." RFC 8259 allows "three literal names" besides objects, arrays, numbers and strings: `false`, `null` and `true`. MDN on `stringify`: `undefined` is "either omitted (when found in an object)" "or changed to null (when found in an array)." React "will set the current property back to null" "when the node is removed from the screen."
  - The same run confirms the equality table: of `null`, `undefined`, `0`, `""`, `false`, `NaN`, `[]`, `{}`, `"null"` and `0n`, only the first two are `== null`.

- **For the post:** whether `=== null` is right depends on the row, and a value can change rows when someone swaps `querySelector` for a `Map`, or adds a `?.`. A round trip through JSON can turn one into the other.
- **Text:** `scratchpad/leq-lit/A/text/check-arrives.txt`, `scratchpad/leq-lit/A/text/es-keyed.txt`, `scratchpad/leq-lit/A/text/es-regexp.txt`, `scratchpad/leq-lit/A/text/dom-parentnode.txt`, `scratchpad/leq-lit/A/text/webstorage.txt`, `scratchpad/leq-lit/A/text/json-rfc.txt`, `scratchpad/leq-lit/A/text/mdn-find.txt`, `scratchpad/leq-lit/A/text/mdn-stringify.txt`, `scratchpad/leq-lit/A/text/mdn-optparams.txt`, `scratchpad/leq-lit/A/text/react-useref.txt`

## 3. How the advice spread

### 3.1 Crockford's 2008 book says "never use the evil twins", lists `null == undefined` among its examples, and makes no exception for `null`. VERIFIED (publisher's page for Appendix B, Wayback capture; Crockford's own code conventions page, 2006 capture and live)

- **Citation:** Douglas Crockford, _JavaScript: The Good Parts_, O'Reilly, May 2008, Appendix B, _Bad Parts_, section `==`, https://web.archive.org/web/20211125222423/https://www.oreilly.com/library/view/javascript-the-good/9780596517748/apb.html (capture of 25 November 2021; the live page answers 403). Douglas Crockford, _Code Conventions for the JavaScript Programming Language_, http://javascript.crockford.com/code.html (capture of 31 December 2006) and https://www.crockford.com/code.html (read 26 December 2026).
- **What it says:**
  - The book: "JavaScript has two sets of equality operators:" `===` and `!==`, "and their evil twins". With different types, "they attempt to coerce the values." "The rules by which they do that are complicated and unmemorable."
  - Nine examples follow. The eighth is `null == undefined  // true`; the seventh is `false == null // false`. Neither gets a comment.
  - "The lack of transitivity is alarming." "My advice is to never use the evil twins." "Instead, always use" `===` and `!==`.
  - The section ends there. It doesn't discuss testing for `null` and `undefined` together.
  - The code conventions were softer in 2006, and aimed at falsy values, `null` among them: "It is almost always better to use the === and !== operators." "In particular, do not use == to compare against falsy values."
  - Today the same page is absolute: "The == and != operators produce false positives and false negatives," "so they should not be used."
- **Caveat:** the publisher's live page refused an automated fetch, so this is a saved copy of its public preview. The section is short and the preview shows it whole.
- **For the post:** the most quoted source of the advice. It was never about `null` as such, but it had the `null` case on the page and didn't exempt it. The 2006 page hedged with "almost always"; the 2008 book doesn't.
- **Text:** `scratchpad/leq-lit/B/text/goodparts-wb.txt`, `scratchpad/leq-lit/B/text/crock-code-old.txt`, `scratchpad/leq-lit/B/text/crock-code.txt`

### 3.2 JSLint warned about `== null` three years before it could warn about every `==`: from 2003 it named six values, `null` and `undefined` among them, and from January 2011 it reported every `==`. VERIFIED (about twenty dated versions of the source, ten of the manual)

- **Citation:** Douglas Crockford, _JSLint_, source and manual. Wayback captures of crockford.com's `jslint.js` and `lint.html` (2002 to 2005), such as https://web.archive.org/web/20030807075928/http://crockford.com:80/javascript/jslint.js , and of jslint.com's `fulljslint.js` and `lint.html` (2006 to 2012), such as https://web.archive.org/web/20070111111942/http://www.jslint.com:80/fulljslint.js ; then https://github.com/jslint-org/jslint at commits 73c2fe3688, 5675d2c6ee, 5a1064bc59, ba257de676, 394bf291bf and 557afd32bc; help page https://www.jslint.com/help.html (read 26 December 2026); current source, edition v2026.11.29.
- **What it says, by date:**
  - **April 2002 to April 2003:** nothing. The three captured versions of the source treat `==` as an ordinary operator, and the manual has no section on it.
  - **By August 2003:** a new manual section. "The == and != operators do type coercion before comparing." "This is bad because it causes '' == 0 to be true." "This can mask type errors." Then: "When comparing to any of the following, use the === or !== operators", and the list `0 '' undefined null false true`. The code matches: with one of the six on the right it says "Use '!==' to compare with '" and the value. A plain `a == b` passes.
  - **By January 2007:** an option for the rest. The later manual: "There is a Disallow == and != (eqeqeq) option which requires the use of" `===` "in all cases." It was off by default. Without it, `== null` still got "Use '{a}' to compare with '{b}'." and `a == b` got nothing.
  - **Between the editions of 23 December 2010 and 6 January 2011:** `eqeqeq` is gone and every `==` is reported: "Expected '{a}' and instead saw '{b}'." In the versions I read from the next five months, nothing could switch it off.
  - **10 June 2011:** a reverse option, `eqeq`, "if == should be allowed". The manual's reason for the default: "JSLint cannot reliably determine if == is being used correctly," "so it is best to not use == and !=".
  - **May 2015 rewrite to today:** no option. The help page: "== is not allowed." "This avoids the false positives," "and increases the visual distance between = and ===."
- **Method:** each version was read at the `==` handler and searched for the option names.
- **Caveat:** dates before 2010 are capture dates or the date in the file, so each change is only bracketed. The 2003 list isn't explained value by value. The manual's advice for people who want the coercion is to write `(foo)` or `(!foo)`, which isn't the same test as `== null`.
- **For the post:** this answers, for the first linter, whether `== null` was ever meant to be covered. It was covered on purpose, before `==` in general, and never exempted. The message it printed, `Use '===' to compare with 'null'.`, is the one jQuery answered (3.4), and Oxlint's `no-eq-null` help still uses nearly the same words. Followed literally, it has always dropped `undefined`.
- **Text:** `scratchpad/leq-lit/B/text/jslint-2002-04.txt`, `scratchpad/leq-lit/B/text/jslint-2003-04.txt`, `scratchpad/leq-lit/B/text/jslint-2003-08.txt`, `scratchpad/leq-lit/B/text/jslint-doc-2003-12.txt`, `scratchpad/leq-lit/B/text/jslint-20061021031559.txt`, `scratchpad/leq-lit/B/text/jslint-20070111111942.txt`, `scratchpad/leq-lit/B/text/jslint-wayback-2007.txt`, `scratchpad/leq-lit/B/text/jslint-doc-wayback.txt`, `scratchpad/leq-lit/B/text/jslint-73c2fe3688.txt`, `scratchpad/leq-lit/B/text/jslint-5675d2c6ee.txt`, `scratchpad/leq-lit/B/text/jslint-ba257de676.txt`, `scratchpad/leq-lit/B/text/jslint-doc-2011.txt`, `scratchpad/leq-lit/B/text/jslint-2015-beta.txt`, `scratchpad/leq-lit/B/text/jslint-help.txt`, `scratchpad/leq-lit/B/text/jslint-master.txt`

### 3.3 JSHint inherited the warning, and its thirteenth issue was titled "== null is not a crime". The `null` exemption came three days later, but `== null` still warned by default until 2017. VERIFIED (issues, commits, current source and options)

- **Citation:** jshint/jshint#13, _== null is not a crime_, opened 18 February 2011 by Marijn Haverbeke (marijnh), https://github.com/jshint/jshint/issues/13 ; commits 4dbf400917 (21 February 2011) and 4016ec4f99 (9 April 2011); #2818, _Remove eqnull option_, 30 December 2015; #3109, _Comparison operators `==`/`!=` reported too aggressively_, 12 March 2017; #3115, _[[FIX]] Removed warning message W041_, 19 March 2017; #3285, _Can W041 be reinstated as a new option?_, 24 May 2018 (open); `src/options.js` on main, read 26 December 2026. JSHint was announced on 20 February 2011: Anton Kovalyov, _Why I forked JSLint to JSHint_, https://web.archive.org/web/20120101080057/http://anton.kovalyov.net/2011/02/20/why-i-forked-jslint-to-jshint/ (capture of 1 January 2012).
- **What it says:**
  - Why the fork: JSLint had become "a tool that makes sure you write your code like Douglas Crockford."
  - The issue, in full on the point: "In fact, it is a very fast and succinct way of testing" "whether something is 'undefined or null'." "Suggesting that I replace it with === null is bogus." Paul Irish answered "Totally agree."
  - The same thread already had both counter-arguments. devinus: `obj === undefined || obj === null` "is actually faster in most JS engines than obj == null." Raynos: "Having code which checks for both undefined & null is bad."
  - First fix: "Don't mark == null as a poor relation when boss:true". Seven weeks later it became its own option: "Extracted '== null' from option 'boss' into a separate option 'eqnull'".
  - The option text today: "This option suppresses warnings about `== null` comparisons. Such comparisons are often useful". `eqeqeq` is off by default ("enforcing"), and so is `eqnull` ("relaxing").
  - Asked in 2015 to remove `eqnull` for simplicity, maintainer jugglinmike kept it but said of the default: "I think that clearly indicates our recommendations while still allowing for flexibility."
  - Until version 2.9.5, JSLint's old list still fired with everything at its default. #3109: JSHint warned (W041) for a falsy literal "_regardless of the value of the `eqeqeq` option_." The fix was to "remove W041 altogether", although "it makes JSHint less strict by default". Since then a default JSHint says nothing about `== null` or any other `==`.
  - In #3285 a user missed it, because W041 was a check for "possible code errors": "did you really mean compare to `null`".
- **Caveat:** the reporter in #3285 dates the removal to 2.9.5, and the tags agree: `src/messages.js` has the W041 text at 2.9.4 and `null` at 2.9.5.
- **For the post:** the first recorded complaint about the rule is precisely the post's point: the suggested edit is wrong, because it drops `undefined`. It was filed in the project's first days, by Marijn Haverbeke, Acorn's top contributor, who wrote it up two years later (3.13).
- **Text:** `scratchpad/leq-lit/B/gh/jshint-13.json`, `scratchpad/leq-lit/B/gh/jshint-13-c.json`, `scratchpad/leq-lit/B/gh/jshint-commit-boss.json`, `scratchpad/leq-lit/B/gh/jshint-commit-eqnull.json`, `scratchpad/leq-lit/B/gh/jshint-2818.json`, `scratchpad/leq-lit/B/gh/jshint-2818-c.json`, `scratchpad/leq-lit/B/gh/jshint-3109.json`, `scratchpad/leq-lit/B/gh/jshint-3115.json`, `scratchpad/leq-lit/B/gh/jshint-3285.json`, `scratchpad/leq-lit/B/gh/jshint-3285-c.json`, `scratchpad/leq-lit/B/text/jshint-options.txt`, `scratchpad/leq-lit/B/text/jshint-src.txt`, `scratchpad/leq-lit/B/text/jshint-msg-2.9.4.txt`, `scratchpad/leq-lit/B/text/jshint-msg-2.9.5.txt`, `scratchpad/leq-lit/B/text/kovalyov-jslint.txt`

### 3.4 jQuery carved out `== null` in public by 2008, and by March 2010 its guide answered JSLint's message by name: "It's actually quite useful". VERIFIED (four Wayback captures of the old guide; the current guide, live)

- **Citation:** jQuery project, _jQuery Core Style Guidelines_, http://docs.jquery.com/JQuery_Core_Style_Guidelines , captures of 2 December 2008, 11 February 2010, 5 March 2010 and 24 December 2010; _JavaScript Style Guide_, jQuery Foundation, https://contribute.jquery.org/style-guide/js/ , read 26 December 2026.
- **What it says:**
  - 2008, in a list of type checks: "null or undefined: object == null".
  - March 2010, under the heading JSLint, "We ignore the following warnings from JSLint:" and then the exact message, "Use '===' to compare with 'null'." "Almost universally in jQuery core we use === or !==" "with the exception of when we're comparing against null."
  - The reason: "It's actually quite useful to do == null or != null" "as it will pass (or fail) if the value is either null or undefined." For one of the two alone, "we use === null or === undefined".
  - Now: "Strict equality checks (===) must be used in favor of abstract equality checks (==)." "The only exception is when checking for undefined and null by way of null."
  - And one step further than anyone else here: `== null` "is also acceptable in cases where only one of null or undefined" "may be logically encountered".
- **Caveat:** the February 2010 capture already has the 2008 list but not the JSLint section, so that arrived between 11 February and 5 March 2010.
- **For the post:** the exception wasn't a later softening. jQuery published it more than two years before JSHint gave anyone a way to allow it.
- **Text:** `scratchpad/leq-lit/B/text/jquery-wiki-2008.txt`, `scratchpad/leq-lit/B/text/jquery-wiki-old.txt`, `scratchpad/leq-lit/B/text/jquery-wiki-2010-03.txt`, `scratchpad/leq-lit/B/text/jquery-wiki-2010-12.txt`, `scratchpad/leq-lit/B/text/jquery-js.txt`

### 3.5 idiomatic.js had the exception in its first commit, May 2011, as something to use rather than something to tolerate. VERIFIED (first commit and current readme)

- **Citation:** Rick Waldron and contributors, _Principles of Writing Consistent, Idiomatic JavaScript_, https://github.com/rwaldron/idiomatic.js , `readme.md` at commit 3a272956b7 (25 May 2011) and on master, read 26 December 2026.
- **What it says:**
  - Section 4.1.7: "When only evaluating a ref that might be null or undefined," "but NOT false, "" or 0," "instead of this:" `if ( foo === null || foo === undefined ) ...` "take advantage of == type coercion, like this:" `if ( foo == null ) ...`
  - "Remember, using == will match a `null` to BOTH `null` and `undefined`".
  - The type-check table lists `variable == null` for "null or undefined".
  - The general rule carries its own exception: "Prefer `===` over `==` (unless the case requires loose type evaluation)".
- **For the post:** one of only two guides here (with jQuery's) that recommend `== null` over the two-sided test. Rick Waldron was also a JSHint member, and the one consulted on the removal in 3.3.
- **Text:** `scratchpad/leq-lit/B/text/idiomatic-first.txt`, `scratchpad/leq-lit/B/text/idiomatic.txt`

### 3.6 Both Google guides name `== null` as the exception, and the TypeScript one also claims `==` is "slower to implement" for engines. VERIFIED (current guides, earlier versions of both, and a 2014 capture of the older guide); Vendor (Google, publisher of V8)

- **Citation:** _Google JavaScript Style Guide_, section 5.10, https://google.github.io/styleguide/jsguide.html ; _Google TypeScript Style Guide_, _Equality checks_, https://google.github.io/styleguide/tsguide.html ; both read 26 December 2026. The JavaScript guide at google/styleguide 8f254427d9 (3 November 2016), 6161e33d8a (30 June 2017) and dceb47fb3e (27 August 2019); the TypeScript guide's first public version, bfa71446db (2 January 2021). Older guide: Wayback capture of 30 December 2014.
- **What it says:**
  - JavaScript: "Use identity operators (===/!==) except in the cases documented below." The section is titled _Exceptions Where Coercion is Desirable_ and has one case: "Catching both null and undefined values:" `if (someObjectOrPrimitive == null)`. The comment says it "does not catch other falsy values like 0 or the empty".
  - TypeScript: "Always use triple equals (===) and not equals (!==)." The reason: `==` causes "error prone type coercions that are hard to understand" "and slower to implement for JavaScript Virtual Machines."
  - TypeScript, exception: "Comparisons to the literal null value may use the == and != operators" "to cover both null and undefined values."
  - On which empty value to use: "there is no general guidance to prefer one over the other." It names the cause: "Many JavaScript APIs use undefined (e.g. Map.get)", "while many DOM and Google APIs use null (e.g. Element.getAttribute)".
  - The rule is recent. The 2014 guide has no rule on `==` and uses it in its own examples. The rewrite published in 2016 has none either, nor does the June 2017 version. The section and its exception appear together in the version published in August 2019.
  - The JavaScript guide "is no longer being updated"; it sends readers to the TypeScript one.
- **For the post:** the clearest published wording of the exception. The speed claim has no source, and V8's own bytecode doesn't bear it out for `null` (3.16). The `Map.get` against `getAttribute` pair is a compact reason why a one-sided test goes wrong.
- **Text:** `scratchpad/leq-lit/B/text/google-js.txt`, `scratchpad/leq-lit/B/text/google-ts.txt`, `scratchpad/leq-lit/B/text/google-ts-2021.txt`, `scratchpad/leq-lit/B/text/google-js-2016.txt`, `scratchpad/leq-lit/B/text/google-js-6161e33d8a.txt`, `scratchpad/leq-lit/B/text/google-js-dceb47fb3e.txt`, `scratchpad/leq-lit/B/text/google-js-old-wb.txt`

### 3.7 Airbnb's guide says always `===`; its lint config has allowed `== null` since April 2016, and the maintainer says the gap is deliberate. VERIFIED (guide, config, two threads)

- **Citation:** _Airbnb JavaScript Style Guide_, section 15.1, https://github.com/airbnb/javascript ; `packages/eslint-config-airbnb-base/rules/best-practices.js`; airbnb/javascript#542, _Allow '==' to check for null and undefined in one go._ (opened 12 October 2015); #1473, _Conflicting rule: Comparison Operators & Equality_ (30 June 2017).
- **What it says:**
  - The guide, in full: "Use `===` and `!==` over `==` and `!=`." It doesn't mention `null`.
  - The config: `eqeqeq: ['error', 'always', { null: 'ignore' }]`, with `'no-eq-null': 'off'`.
  - Jordan Harband (ljharb) took the change in April 2016: "`== null` is special, and otherwise, `===` should be used without exception." The looser `smart` option was refused because it "presents a refactoring hazard when one is changing a literal to a variable." In the same thread: "I don't want to train developers that `==` is ever OK."
  - Asked in 2017 which to believe: "The guide is strict - it dictates only using `===`/`!==`." "The linter is intentionally a bit looser". The reasons: "it's a good practice to treat `null` and `undefined` as the same", `undefined` can be redefined, and the long form "is a bit verbose."
  - And a rule for choosing: "your condition should be exactly as precise as the semantic needs" "of the block being guarded."
- **Caveat:** the guide still doesn't say so on the page, nine years after #1473.
- **For the post:** a person or a model that reads the guide learns to use `===` always; one that runs the linter finds `== null` passes. The last quote is good advice for the post's ending.
- **Text:** `scratchpad/leq-lit/B/text/airbnb.txt`, `scratchpad/leq-lit/B/text/airbnb-best.txt`, `scratchpad/leq-lit/B/gh/airbnb-542.json`, `scratchpad/leq-lit/B/gh/airbnb-542-c.json`, `scratchpad/leq-lit/B/gh/airbnb-1473.json`, `scratchpad/leq-lit/B/gh/airbnb-1473-c.json`

### 3.8 Standard has allowed `obj == null` since its first week, "for succinctness". npm's and neostandard's configs carry the same line, and XO bans it twice. VERIFIED (readme and config at the first and current versions)

- **Citation:** standard/standard `README.md` at commit 923ca78521 (28 January 2015) and `RULES.md` on master; standard/eslint-config-standard at v1.0.0, v17.1.0 and master; neostandard/neostandard `lib/configs/base.js`; npm/eslint-config `lib/index.js`; xojs/eslint-config-xo `source/javascript-rules.js`. All live files read 26 December 2026.
- **What it says:**
  - January 2015: "Always use `===` instead of `==`", and under it "`obj == null` is allowed for succinctness". The first published ESLint config has `'eqeqeq': [2, 'allow-null']`.
  - Now: "Exception: `obj == null` is allowed to check for `null || undefined`."
  - Standard, neostandard and npm all set `eqeqeq` to `always` with `null: 'ignore'`.
  - XO sets `eqeqeq: 'error'` and `'no-eq-null': 'error'`, the same pair as Ultracite's Oxlint and ESLint presets.
- **Caveat:** I found no recorded reason for XO's pair. XO also bans `null` itself through another plugin, which I didn't trace.
- **For the post:** three popular configs exempt it. The one well-known config that reports `== null` twice, as Ultracite does, belongs to a project that avoids `null`.
- **Text:** `scratchpad/leq-lit/B/text/standard-std-rc.txt`, `scratchpad/leq-lit/B/text/standard-rules.txt`, `scratchpad/leq-lit/B/text/standard-v1cfg.txt`, `scratchpad/leq-lit/B/text/standard-v17.txt`, `scratchpad/leq-lit/B/text/standard-src.txt`, `scratchpad/leq-lit/B/text/neostandard.txt`, `scratchpad/leq-lit/B/text/npm-eslint.txt`, `scratchpad/leq-lit/B/text/xo-rules.txt`

### 3.9 Node turned down a blanket change from `==` to `===` in 2015 because it would break things quietly, then linted for it in 2017 with `null` exempt. VERIFIED (pull requests and their comments)

- **Citation:** nodejs/node#2392, _Force strict comparison_ (15 August 2015, closed); #2582, _Compare strings with strict equality operators_ (27 August 2015, closed); #5116, _tools: lint for strict equality for non null checks_ (6 February 2016, closed); #12446, _tools,lib: enable strict equality lint rule_ (16 April 2017), landed as commit 096508dfa9; `eslint.config.mjs` on main, read 26 December 2026.
- **What it says:**
  - #2392 replaced every loose comparison. Domenic Denicola: "This seems extremely likely to cause regressions." "I don't think any changes should be done in an automated way." "I think every single change needs to be reviewed extremely carefully."
  - Rich Trott favoured the style but not the retrofit, and asked of one rewritten test whether a value could "be `null` in some cases and `undefined` in others". The author closed it, "as the change could lead to unexpected consequences."
  - #2582 tried strings only. Rod Vagg wanted "a measurable performance gain" first. seishun: "If it doesn't change the behavior, then it's pointless code churn." "If it does, then it's a breaking change."
  - #5116's author left `null` out of the proposed rule: "I thought that might be controversial."
  - #12446, by Rich Trott, uses ESLint's `smart`. The first listed exception is "comparing against `null` as a shorthand for also checking for" `undefined`. It also expects some `==` to stay: "In cases where `==` or `!=` are being used as optimizations", disable the rule on that line, because it is "a signal that the usage is intentional and" "not a mistake."
  - The config still says `'eqeqeq': ['error', 'smart']`.
- **For the post:** the best recorded argument against the mechanical fix, from people maintaining code everyone runs. `--fix-dangerously` on `== null` is #2392 without the review.
- **Text:** `scratchpad/leq-lit/B/gh/node-2392.json`, `scratchpad/leq-lit/B/gh/node-2392-c.json`, `scratchpad/leq-lit/B/gh/node-2582.json`, `scratchpad/leq-lit/B/gh/node-2582-c.json`, `scratchpad/leq-lit/B/gh/node-5116.json`, `scratchpad/leq-lit/B/gh/node-12446.json`, `scratchpad/leq-lit/B/gh/node-commit.json`, `scratchpad/leq-lit/B/text/node-eslint.txt`

### 3.10 React, Create React App and Next.js all exempt `null`. Vercel's own style guide doesn't. VERIFIED (configs, live; three threads); Vendor (Meta, Vercel)

- **Citation:** react/react `.eslintrc.js` and #5300, _[lint] Make eqeqeq a failure_ (27 October 2015); facebook/fbjs `packages/eslint-config-fbjs/index.js`; react/create-react-app `packages/eslint-config-react-app/index.js`, #4811 and #4834, _Fix eqeqeq ESLint rule to allow nulls_ (July 2018); vercel/next.js `.oxlintrc.jsonc` and `eslint.config.mjs`; vercel/style-guide `eslint/rules/best-practice.js`. Live files read 26 December 2026.
- **What it says:**
  - React: `eqeqeq: [ERROR, 'allow-null']` and `'no-eq-null': OFF`. Meta's shared config explains the second: "we explicitly allow this, equivalent to jshint eqnull". #5300 turned `eqeqeq` into an error "because it's _the right thing to do_".
  - Create React App: `eqeqeq: ['warn', 'smart']`. The contributor who asked for the `null` exemption argued against going as far as `smart`: it "goes against the whole idea of using `!=` and `==` only when necessary".
  - Next.js: `["error", "smart"]` in both files. The Oxlint file covers its JavaScript and TypeScript since commit d026d93fba (16 December 2026), and ESLint is kept for MDX.
  - Vercel's style guide: `eqeqeq: 'error'`, "Require triple equals (`===` and `!==`)." No exemption, although Vercel's best-known project has one.
- **Caveat:** facebook/react now redirects to react/react. The React file uses ESLint's older `allow-null` spelling.
- **For the post:** a React or Next.js developer's `== null` comes from codebases whose own linters let it through. Any `== null` the corpus finds in Next.js is code its own config accepts.
- **Text:** `scratchpad/leq-lit/B/text/react-eslint.txt`, `scratchpad/leq-lit/B/text/react-pkg.txt`, `scratchpad/leq-lit/B/gh/react-5300-c.json`, `scratchpad/leq-lit/B/text/cra.txt`, `scratchpad/leq-lit/B/gh/cra-4811-c.json`, `scratchpad/leq-lit/B/gh/cra-4834.json`, `scratchpad/leq-lit/B/text/next-oxlint.txt`, `scratchpad/leq-lit/B/text/nextjs-eslint.txt`, `scratchpad/leq-lit/B/text/vercel-style.txt`

### 3.11 The TypeScript repository banned every `==` until 24 November 2026. It now allows one, spelled `== undefined`, because it bans `null`. VS Code makes no exception. VERIFIED (configs at five versions; pull request); Vendor (Microsoft)

- **Citation:** microsoft/TypeScript `tslint.json` at v3.5.1, `.eslintrc.json` at v4.6.2 and v5.4.2, `eslint.config.mjs` at v5.6.2 and main; #65648, _Enable ESLint on packages/typescript_ (merged 24 November 2026); wiki, _Coding guidelines_; microsoft/vscode `tslint.json` at 1.40.0 and `eslint.config.js` on main. Live files read 26 December 2026.
- **What it says:**
  - From TSLint days to v5.6: `"triple-equals": true`, then `"eqeqeq": "error"`, no exception.
  - Since #65648: `"eqeqeq": "off"`, with the comment "Enforced below with an exception for nullish comparisons." The replacement is a syntax selector with the message "Expected strict equality unless comparing with undefined."
  - Two neighbours ban the other spelling: "Avoid using null; use undefined instead." The wiki has the same rule: "Use `undefined`. Do not use null."
  - VS Code: `'eqeqeq': 'warn'` with no options, and `"triple-equals": true` before it. Its written guidelines don't mention equality.
- **Caveat:** the pull request says it "brings in Strada's lint config" and doesn't explain the new exception. After the move to TypeScript 7, this config covers the TypeScript code left in the repository, not the compiler.
- **For the post:** even a team that bans `null` in its own code wanted the two-value test. It is the newest move in the whole list, and it goes towards the exception. If the corpus finds none in VS Code, that's a rule being followed.
- **Text:** `scratchpad/leq-lit/B/text/ts-tslint.txt`, `scratchpad/leq-lit/B/text/ts-eslintrc-46.txt`, `scratchpad/leq-lit/B/text/ts-eslintrc-54.txt`, `scratchpad/leq-lit/B/text/ts-eslint-56.txt`, `scratchpad/leq-lit/B/text/ts-eslint.txt`, `scratchpad/leq-lit/B/gh/ts-65648.json`, `scratchpad/leq-lit/B/text/ts-guidelines.txt`, `scratchpad/leq-lit/B/text/vscode-tslint.txt`, `scratchpad/leq-lit/B/text/vscode-eslint.txt`, `scratchpad/leq-lit/B/text/vscode-guidelines.txt`

### 3.12 MDN's own style guide calls `== null` "the only acceptable case", but the reference pages a learner lands on don't say so, and W3Schools says "avoid ==". VERIFIED (MDN source files and W3Schools page, read 26 December 2026)

- **Citation:** MDN Web Docs, _Guidelines for styling JavaScript code examples_, _Equality comparisons and sameness_, _Equality (==)_, _null_ and _undefined_, from github.com/mdn/content main; W3Schools, _JavaScript Best Practices_, https://www.w3schools.com/js/js_best_practices.asp .
- **What it says:**
  - For writers of MDN examples: "If you need to use `==` or `!=`," "remember that `== null` is the only acceptable case." "Consider adding a comment to explain why you need it."
  - The guide for readers: "In most cases, using loose equality is discouraged." "The result of a comparison using strict equality is easier to predict," "and may evaluate more quickly due to the lack of type coercion." It doesn't say which cases are left over, and `== null` isn't offered as one.
  - The `null` page only warns: "beware of the differences between equality (==) and identity (===) operators".
  - The `undefined` page tells readers `===` "must be used here", because `x == undefined` "also checks whether `x` is `null`, while strict equality doesn't."
  - W3Schools: "Avoid global variables, avoid new, avoid ==, avoid eval()". No mention of `null`.
- **Caveat:** MDN's style guide also says TypeScript "will fail on all other cases", which is too strong. TypeScript 6.0.3 rejects `==` and `===` alike when the types can't overlap (TS2367), and accepts `string | number` against `number` with `==` (my check, 26 December 2026).
- **For the post:** the exception is house knowledge. The people who write the reference know it, and the reference doesn't teach it.
- **Text:** `scratchpad/leq-lit/B/text/mdn-codestyle.txt`, `scratchpad/leq-lit/B/text/mdn-equality.txt`, `scratchpad/leq-lit/B/text/mdn-eq.txt`, `scratchpad/leq-lit/B/text/mdn-null.txt`, `scratchpad/leq-lit/B/text/mdn-undefined.txt`, `scratchpad/leq-lit/B/text/w3s-best.txt`, `scratchpad/leq-lit/B/text/check-tsc-overlap.txt`

### 3.13 The exception was argued in public between 2010 and 2013, by people who had read the specification. VERIFIED (four posts); ANECDOTAL

- **Citation:** Dmitry Soshnikov, _Note 2. ECMAScript. Equality operators._, 25 June 2010, https://dmitrysoshnikov.com/notes/note-2-ecmascript-equality-operators/ ; Angus Croll, _Truth, Equality and JavaScript_, 7 February 2011, https://javascriptweblog.wordpress.com/2011/02/07/truth-equality-and-javascript/ ; Julian M Bucknall, _JavaScript: an acceptable use of double-equals? Just._, 29 June 2011, https://boyet.com/javascriptlessons/javascript-an-acceptable-use-of-double-equals-just ; Marijn Haverbeke, _On null and undefined in JavaScript_, 25 July 2013, https://marijnhaverbeke.nl/blog/null-and-undefined.html
- **What it says:**
  - Soshnikov: when the operand types match, the two algorithms "are completely equivalent, word-for-word". `==` is fine in "completely safe cases such as with typeof operator".
  - Croll, under the heading _Common Examples of Equality Overkill_, puts `(myVar === undefined || myVar === null)` as unnecessary and `(myVar == null)` as better. JSHint's `eqeqeq` text still links to this post.
  - Bucknall met it in other people's code: "In all cases, when double equals is used, the comparison is checking against null". Even so, "reading code that uses this construction brings me up short every time."
  - Haverbeke: "my JavaScript code is full of == null comparison expressions," "even though linter software tends to disapprove." The distinction between the two values is "a cognitive burden without merit." It is "Only slightly slower than === null."
  - Haverbeke returns `null` rather than `undefined`, "so as to not force my sins on the poor souls" "who have to code under the tyrannical eye of JSLint."
- **Caveat:** I looked for posts on this by Ben Alman, Rebecca Murphey and Nicholas Zakas, with one web search and guessed addresses, and found none I could open and quote.
- **For the post:** Set Bucknall's sentence beside the corpus's share of loose comparisons that are with `null`. It was noticed by eye in 2011.
- **Text:** `scratchpad/leq-lit/B/text/soshnikov.txt`, `scratchpad/leq-lit/B/text/croll.txt`, `scratchpad/leq-lit/B/text/boyet.txt`, `scratchpad/leq-lit/B/text/haverbeke.txt`, `scratchpad/leq-lit/B/text/jshint-options.txt`

### 3.14 Kyle Simpson makes the case for `==` in both editions of _You Don't Know JS_, and `== null` is the example both lean on. VERIFIED (both editions' chapter 4, from the author's repository)

- **Citation:** Kyle Simpson, _You Don't Know JS: Types & Grammar_, 1st edition, chapter 4, https://github.com/getify/You-Dont-Know-JS/blob/1st-ed/types%20%26%20grammar/ch4.md ; _You Don't Know JS Yet: Types & Grammar_, 2nd edition, chapter 4, https://github.com/getify/You-Dont-Know-JS/blob/2nd-ed/types-grammar/ch4.md
- **What it says:**
  - The common explanation is wrong: "The correct description is:" "`==` allows coercion in the equality comparison and `===` disallows coercion."
  - 1st edition on `null`: `a == null` is "yet another example where _implicit_ coercion improves code readability," "but does so in a reliably safe way." The explicit form is "unnecessarily much uglier (and perhaps a tiny bit less performant!)".
  - It counts the bad cases. Of 24 comparisons of falsy values, "17 of them are quite reasonable and predictable" and seven are gotchas. None of the seven involves `null` or `undefined`. Four use `== false`.
  - 2nd edition: "I think the `==` version of this check is _much_ better." It is "more consistent in stylistic spirit" "with how the other nullish operators like `?.` and `??` act."
  - "I'd observe that even many diehard `===` fans tend to concede" "that `== null` is at least one such case where `==` is preferable."
- **Caveat:** one author's argument. The repository marks the 2nd edition of this book "Work in progress".
- **For the post:** the seven gotchas are the reason for the rule, and `null` isn't in any of them. The `?.` and `??` comparison is the best one-line defence of `== null` in modern code.
- **Text:** `scratchpad/leq-lit/B/text/ydkjs1.txt`, `scratchpad/leq-lit/B/text/ydkjs2-types.txt`, `scratchpad/leq-lit/B/text/ydkjs-tg-readme.txt`

### 3.15 MDN and Google say `===` is faster, without a source. The published measurements disagree with each other, one V8 change was made so that `==` would be fast, and none covers `== null` in a current engine. VERIFIED (four published measurements, none of them run in a 2026 engine); ANECDOTAL (microbenchmarks)

- **Citation:** Ben Cherry, _Performance of === vs ==_, Adequately Good, about 2010, https://adequatelygood.com/Performance-of-vs-.html ; WebKit bug 116764, _CompareEq should be a DCE candidate_ (25 May 2013), https://bugs.webkit.org/show_bug.cgi?id=116764 ; Benedikt Meurer, V8 commit f19c4a594f, _[turbofan] ReceiverOrNullOrUndefined feedback for JSEqual_ (24 October 2018), https://github.com/v8/v8/commit/f19c4a594f2e85f83e04cc73350084e26b1c4c2c ; Miško Hevery, _How can == be up to 15 times slower than ===?_, Builder.io, 23 March 2023, https://www.builder.io/blog/double-equal-vs-triple-equal
- **What it says:**
  - The claims: MDN's "may evaluate more quickly" (3.12) and Google's "slower to implement for JavaScript Virtual Machines" (3.6).
  - Cherry timed 24 integer and string cases in Firefox 3.6, Chrome 5, IE 8, Safari 4 and Opera 10.5: "there is little practical performance difference between == and ===." `null` was left out on purpose: "I am specifically not testing the relative performance when comparing against values like null".
  - The WebKit bug, on equal-type strings: `===` ahead by about 61% in WebKit, 2% in Chrome and 0% in Firefox. Filip Pizlo's explanation: "This is just us being dumb." The compiler deleted the unused `===` as dead code and kept the `==`, so the test timed how well it could "be dead-code eliminated".
  - V8 in 2018, for two operands that are objects, `null` or `undefined`: the `==` version went from 2946 ms to 2230 ms, "a 25% improvement on the abstract equality case." The hand-written strict version went from 2134 to 2250 ms. "This way developers can safely use `a == b`", which "is not only faster to parse than the tenary," "but also generates a shorter bytecode sequence."
  - Hevery: for arrays of small integers "the performance is the same"; for strings "a 50% decrease in performance of == over ==="; up to 15 times slower where an object's `valueOf` runs. Hevery adds that this is not "something that will make much difference in most applications."
  - On the two-sided test: the JSHint thread says it is faster than `== null` (3.3), Simpson says from "benchmarks I've run many times" that `== null` is "_slightly faster_" (3.14), Haverbeke says `== null` is slower than `=== null` alone (3.13). None gives data.
- **Method:** all are microbenchmarks. Cherry's results spreadsheet wasn't opened. Hevery's chart is an image and the Node or browser version isn't in the text.
- **Caveat:** I found no measurement of `== null` against `=== null` or the two-sided form in a current engine, after three web searches. I timed nothing.
- **For the post:** don't sell `===` on speed. For `== null` the honest line is that I found no published number, and the bytecode (3.16) gives no reason to expect one that matters.
- **Text:** `scratchpad/leq-lit/B/text/adequately.txt`, `scratchpad/leq-lit/B/text/webkit-116764.txt`, `scratchpad/leq-lit/B/gh/v8-f19c.json`, `scratchpad/leq-lit/B/text/builder.txt`, `scratchpad/leq-lit/B/text/mdn-equality.txt`, `scratchpad/leq-lit/B/text/google-ts.txt`, `scratchpad/leq-lit/B/text/ydkjs2-types.txt`

### 3.16 In V8, `x == null` compiles to one comparison instruction, as `x === null` does, and it coerces nothing. The two-sided test needs two. VERIFIED (V8 source in Node 24.14.1, two V8 commits, JavaScriptCore source); **My check (local run)**: `node --print-bytecode`, Node 24.14.1, V8 13.6.233.17, 26 December 2026

- **Citation:** V8 commit 9119d16904, _[Interpreter] Optimize equality check with null/undefined with a check on the map._ (6 December 2016), https://codereview.chromium.org/2547043002 ; nodejs/node v24.14.1 `deps/v8/src/interpreter/interpreter-generator.cc`, `bytecode-generator.cc` and `src/ast/ast.cc`; WebKit `Source/JavaScriptCore/bytecompiler/NodesCodegen.cpp` on main, read 26 December 2026.
- **What it says:**
  - The 2016 commit: "Equality with null/undefined is equivalent to a check on the undetectable bit". It added "A new bytecode called TestUndetectable".
  - The handler's comment today: "Test if the value in the accumulator is undetectable (null, undefined or" "document.all)." It loads the value's map and tests one bit. No conversion is called.
  - JavaScriptCore does the same: `EqualNode::emitBytecode` emits `OpEqNull` when either side is the literal `null`.
  - My check, the comparison instructions for a parameter `x`:

    | Source | Comparison bytecode |
    | --- | --- |
    | `x == null`, `x == undefined` | `TestUndetectable` |
    | `x === null` | `TestNull` |
    | `x === undefined` | `TestUndefined` |
    | `x === null \|\| x === undefined` | `TestNull`, `JumpIfTrue`, `Ldar`, `TestUndefined` |
    | `x ?? 1` | `JumpIfUndefinedOrNull` |
    | `x == y` / `x === y` | `TestEqual` / `TestEqualStrict`, each with a feedback slot |
    | `typeof x == "string"` / `typeof x === "string"` | `TestTypeOf`, identical |

  - So the generic, type-guessing comparison is only used when neither side is a literal `null` or `undefined` (or a `typeof`).
- **Caveat:** this is the interpreter's bytecode. It shows what work is asked for, not how long it takes after optimisation.
- **For the post:** settles two things without a stopwatch. The performance argument for `===` doesn't apply to `== null`. And `==` against `===` on a `typeof` is the same program, which is why that fix is safe and the `null` one isn't.
- **Text:** `scratchpad/leq-lit/B/text/check-bytecode-node.txt`, `scratchpad/leq-lit/B/gh/v8-9119.json`, `scratchpad/leq-lit/B/text/v8-interp.txt`, `scratchpad/leq-lit/B/text/v8-bcgen.txt`, `scratchpad/leq-lit/B/text/v8-ast.txt`, `scratchpad/leq-lit/B/text/jsc-llint.txt`

### 3.17 Comparison: 16 of 24 guides, configs and tools allow the two-value test, and six of the eight that ban it don't address the case. VERIFIED (each row's source is in the entry named)

| Guide or config | `== null` | Exact words or setting | Read | Entry |
| --- | --- | --- | --- | --- |
| Crockford, _The Good Parts_ | Banned, not addressed | "never use the evil twins" | 2008 book | 3.1 |
| Crockford, code conventions | Banned, not addressed | "so they should not be used" | live | 3.1 |
| JSLint | Banned by name from 2003 | `Use '===' to compare with 'null'.` | 2003 to v2026.11.29 | 3.2 |
| JSHint, defaults | Allowed since 2.9.5 (warned before) | `eqeqeq` and `eqnull` both off | main | 3.3 |
| JSHint, `eqnull` | Allowed | "Such comparisons are often useful" | main | 3.3 |
| jQuery | Allowed, listed as the check to use | "The only exception is when checking for undefined and null" | live | 3.4 |
| idiomatic.js | Preferred | "take advantage of == type coercion, like this" | master | 3.5 |
| Google JavaScript | Allowed | "Exceptions Where Coercion is Desirable" | live (since 2019) | 3.6 |
| Google TypeScript | Allowed | "may use the == and != operators" | live | 3.6 |
| Airbnb guide | Banned, not addressed | "Use `===` and `!==` over `==` and `!=`." | master | 3.7 |
| Airbnb config | Allowed | `{ null: 'ignore' }` | master | 3.7 |
| Standard | Allowed | "is allowed to check for `null \|\| undefined`" | master | 3.8 |
| neostandard | Allowed | `{ null: 'ignore' }` | main | 3.8 |
| npm | Allowed | `{ null: 'ignore' }` | main | 3.8 |
| XO | Banned twice | `eqeqeq: 'error'`, `'no-eq-null': 'error'` | main | 3.8 |
| Node.js | Allowed | `['error', 'smart']` | main | 3.9 |
| React | Allowed | `[ERROR, 'allow-null']` | main | 3.10 |
| Create React App | Allowed | `['warn', 'smart']` | main | 3.10 |
| Next.js | Allowed | `["error", "smart"]` | canary | 3.10 |
| Vercel style guide | Banned, not addressed | `eqeqeq: 'error'` | canary | 3.10 |
| TypeScript repository | `== undefined` allowed, `null` itself banned | "Expected strict equality unless comparing with undefined." | main, since Nov 2026 | 3.11 |
| VS Code | Banned, not addressed | `'eqeqeq': 'warn'` | main | 3.11 |
| MDN, style guide for its writers | Allowed | "`== null` is the only acceptable case" | main | 3.12 |
| W3Schools | Banned, not addressed | "avoid ==" | live | 3.12 |

- **Also checked:** Deno's linter has an `eqeqeq` rule whose tests report `a == null` and which takes no option (denoland/deno_lint main). MDN's reader-facing equality guide discourages loose equality "In most cases" and is silent on `null`.
- **Count:** 16 rows allow the two-value test in some spelling (the two JSHint rows and TypeScript's included), one of them only since November 2026. Eight ban it: two name `null` (JSLint, XO) and six don't address it. (The book has `null == undefined` among its examples, without comment.)
- **For the post:** the table could go in as it is, shortened. Every project here that wrote down a reason about `null` wrote it for the exception. None of the eight that ban `== null` explains why `null` is included. Reasons turn up elsewhere: people arguing for simplicity in the JSHint thread (3.3), the ESLint author's own dislike of `!= null` (4.2), and the docs of the rules that name it (4.7, 4.11, 4.15).
- **Text:** `scratchpad/leq-lit/B/text/goodparts-wb.txt`, `scratchpad/leq-lit/B/text/crock-code.txt`, `scratchpad/leq-lit/B/text/jshint-options.txt`, `scratchpad/leq-lit/B/text/jquery-js.txt`, `scratchpad/leq-lit/B/text/idiomatic.txt`, `scratchpad/leq-lit/B/text/google-js.txt`, `scratchpad/leq-lit/B/text/google-ts.txt`, `scratchpad/leq-lit/B/text/airbnb.txt`, `scratchpad/leq-lit/B/text/standard-rules.txt`, `scratchpad/leq-lit/B/text/ts-eslint.txt`, `scratchpad/leq-lit/B/text/mdn-codestyle.txt`, `scratchpad/leq-lit/B/text/mdn-equality.txt`, `scratchpad/leq-lit/B/text/w3s-best.txt`, `scratchpad/leq-lit/B/text/deno-lint-eqeqeq.txt`

## 4. The rules

### 4.1 ESLint's `eqeqeq` has been there since the project's first commit, and its message comes from the linters before it. VERIFIED (source at the commits named)

- **Citation:** eslint/eslint commit a658d7b0, _First commit - everything working, sorely needing tests_, Nicholas C. Zakas, 29 June 2013, https://github.com/eslint/eslint/blob/a658d7b0/lib/rules/eqeqeq.js ; commit 691e1300, James Allardice, 29 July 2013; commit 0e03c88a (first docs page), Raphael Pigulla, 20 August 2013
- **What it says:**
  - The first version reports every `==` and `!=`, with no options and no exception for `null`. Its message was "Unexpected use of ==, use === instead."
  - A month later the messages were changed to match the older linters ("Match messages to JS[LH]int where appropriate"). That gave the wording still used today: "Expected '===' and instead saw '=='."
  - The first docs page gives the reason as the "rather obscure" coercion algorithm, with `[] == false`, `[] == ![]` and `3 == "03"` as its examples. None of the three involves `null`. It ended: "There really is no good reason to disable this rule."
- **For the post:** the message every JavaScript developer knows is older than ESLint, and the case made for the rule was about coercion between types, not about `null`.
- **Text:** `scratchpad/leq-lit/C/text/es-eqeqeq-first.txt`, `scratchpad/leq-lit/C/text/es-eqeqeq-docs-first.txt`, `scratchpad/leq-lit/C/text/es-eqeqeq-2013-11.txt`, `scratchpad/leq-lit/C/gh/eslint-commits-eqeqeq.json`

### 4.2 For 18 months ESLint's strict default let `== null` through by accident, and nobody reported it until September 2015. Fixing it found 54 errors in ESLint's own code. VERIFIED (source, issues #669, #3699, #3705, #3790, PR #3703)

- **Citations:** eslint/eslint#669, _eqeqeq null check relaxation_, 9 March 2014; commit 19cc7e27, Brandon Mills, 26 March 2014 (in v0.4.5); #3699, _rule eqeqeq without option on a == null does not warn_, 8 September 2015; PR #3703, merged 9 September 2015 (in v1.4.0); #3705, _Remove temporally allowed eqeqeq 'allow-null' option_; #3790, _Behaviour for eqeqeq and no-eq-null_, 14 September 2015. https://github.com/eslint/eslint/issues/3699
- **What it says:**
  - #669 asked for the JSHint and JSLint behaviour, so that "checking for undefined and null is still possible in one statement." The change was meant for the `smart` option only.
  - A misplaced bracket applied it to every setting: `smart && (typeof || literals) || isNullCheck`. From v0.4.5 to v1.4.0 plain `eqeqeq` didn't report `== null`.
  - When it was fixed, ESLint's own build failed: "With strict eqeqeq: 2 config, 54 error are found." Ian VanSchooten asked whether "perhaps this is expected behavior after all?" Toru Nagashima: "I had been using many many 'foo == null'" "to check existence in eslint code".
  - Nicholas C. Zakas settled it: "The intention was to strictly enforce === in the project". And: "I hate != null and wanted to disallow it." "long term I'd like to eliminate != null altogether."
  - The contributor found the mechanical change wasn't enough: "I thought simple replacement would be enough." "But some parts need more knowledge and experience of this project".
  - Five days after the release, #3790 reported builds failing on `if (value == null)` with `eqeqeq: 2` and `no-eq-null: 0`: "This was okay with previous versions".
- **For the post:** the natural experiment. The rule ran for 18 months without covering `== null`, and the project that wrote it had 54 of them. Zakas's two sentences are the only recorded reason found for "always" including `null`: a preference, stated as one.
- **Text:** `scratchpad/leq-lit/C/text/es-eqeqeq-2014-03.txt`, `scratchpad/leq-lit/C/gh/eslint-669-c.json`, `scratchpad/leq-lit/C/gh/eslint-3699.json`, `scratchpad/leq-lit/C/gh/eslint-3703-c.json`, `scratchpad/leq-lit/C/gh/eslint-3705.json`, `scratchpad/leq-lit/C/gh/eslint-3790.json`, `scratchpad/leq-lit/C/text/eslint-changelog.txt`

### 4.3 Three ways to allow `== null` were each added because someone writes it on purpose: `smart`, `allow-null`, then `{ null: "ignore" }`. The last request wanted to require it. VERIFIED (issues #349, #669, #910, #924, #6543; PRs #915, #6849)

- **Citations:** eslint/eslint#910, _eqeqeq: allow only `== null`_, 21 May 2014, and PR #915 (in v0.6.2, 23 May 2014); #924, _eqeqeq smart mode only allows `null` checks not `undefined` ones_, 22 May 2014; #6543, _Enforce use of non-strict equality (`==`/`!=`) when comparing to `null`_, 27 June 2016, and PR #6849 (in v3.3.0, 12 August 2016). https://github.com/eslint/eslint/issues/6543
- **What it says:**
  - `smart` began as a separate rule, `smarter-eqeqeq` (v0.0.7, July 2013), and was merged into `eqeqeq` in November 2013. It skips `typeof` comparisons, literals of one type and, from March 2014, `null`.
  - `allow-null`, from Michał Gołębiowski: "Comparing to `null` weakly is a common pattern," "jsHint didn't add `eqnull` without a reason." Michael Ficarra thought the need "far too specific". Zakas: "Okay, I'm sold."
  - Why `== undefined` got no such exception, from Zakas in #924: "people use `== null` to cover both cases."
  - #6543 (sstur) wanted `=== null` itself reported. "Those two statements are not easy to tell apart during code review." The described failure: "Similar code will pass lint and pass tests" "and then later it might fail in production when undefined sneaks in somehow."
  - The outcome was `{ null: "always" | "never" | "ignore" }`, where "never" forbids `=== null`. `allow-null` was deprecated in its favour.
- **For the post:** the clearest statement of the opposite failure, and it's from 2016: a strict `=== null`, written out of habit, that passes lint and tests and then meets `undefined`. ESLint has a setting that enforces the loose form.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-910-c.json`, `scratchpad/leq-lit/C/gh/eslint-924-c.json`, `scratchpad/leq-lit/C/gh/eslint-6543.json`, `scratchpad/leq-lit/C/gh/eslint-6543-c.json`, `scratchpad/leq-lit/C/gh/eslint-6849.json`, `scratchpad/leq-lit/C/text/es-smarter-docs.txt`

### 4.4 The fix that turns `!= null` into `!== null` shipped in ESLint in 2015, broke Espree, and was removed as a breaking change. VERIFIED (issue #4578 in full, source and changelog)

- **Citations:** eslint/eslint commit 61056b8a, _New: Implement autofixing (fixes #3134)_, Nicholas C. Zakas (in v1.4.0, 11 September 2015); issue #4578, _eqeqeq: Don't autofix_, opened by Nicholas C. Zakas, 30 November 2015, closed 7 December 2015, https://github.com/eslint/eslint/issues/4578 ; commit 6df45479, _Breaking: Remove autofix from eqeqeq (fixes #4578)_, Ilya Volodin (in v2.0.0-alpha-1, 11 December 2015)
- **Before and after,** as the issue gives them: `if (foo != null) {}` became `if (foo !== null) {}`. The first is false for `undefined`, the second is true.
- **What it says:**
  - `eqeqeq` was one of the three rules the first `--fix` covered, with `quotes` and `semi`. The fix inserted one `=`. ESLint's own tests expected `a == null` to become `a === null`.
  - ESLint's creator then hit it: "In Espree, I have `foo != null`. ESLint changed it to `foo !== null`." "That caused the Espree tests to hang" "and it took me a while to track it back" "to this change because `foo` was coming in as `undefined`" "and therefore it wasn't equal to `null`." The cost was "about an hour of time."
  - The rule drawn from it: "it must not make changes that break functionality." And: "If we can't safely fix the rule 100% of the time," "then we just won't fix it at all."
  - The other side, from Kevin Partington: someone who turns on `eqeqeq` without `allow-null` has asked for every `!=` to change, so "this was really a configuration fault on your end".
  - The same release made plain `eqeqeq` report `== null` for the first time in 18 months (4.2). Both changes are in the v1.4.0 changelog, so the version that began reporting it was also the version that rewrote it.
  - Michael Ficarra widened it: "eslint can almost never replace `==` with `===`." "why are you only suggesting this for the `== null` case?"
  - Sindre Sorhus asked, "Why not just autofix `foo != null`" "to `foo !== null && foo !== undefined`?" The answers were precedence, a redefined `undefined`, and side effects: "What if `getFoo()` has side effects?"
  - Ian VanSchooten: "Changing the equality operator fundamentally changes how the code works". Gyandeep Singh had heard concerns at work too. Zakas, the next day: "that's a lot of votes for not auto-fixing at all, so let's remove it." It had been live for 80 days when the issue was opened, and was gone from the 2.0 alphas on.
  - A user, arnaugm, had the rule on as a warning to nudge a team, and found "The fix option changes it anyway".
- **Caveat:** the Espree code was never committed in its broken form, as far as I could tell, so the account is Zakas's own. The project was moving to Acorn that day (eslint/espree#215).
- **For the post:** the best single source in this section. The change Oxlint's dangerous fix and Biome's unsafe fixes make today is the one that cost ESLint's author an hour in 2015. Tests did notice, by hanging. The thread also contains the argument for the user's side, and the two-sided rewrite that ESLint finally shipped 11 years later (4.6).
- **Text:** `scratchpad/leq-lit/C/gh/eslint-4578.json`, `scratchpad/leq-lit/C/gh/eslint-4578-c.json`, `scratchpad/leq-lit/C/text/es-eqeqeq-autofix.txt`, `scratchpad/leq-lit/C/gh/eslint-commit-6df45479.json`, `scratchpad/leq-lit/C/gh/eslint-commit-61056b8a.json`, `scratchpad/leq-lit/C/text/eslint-changelog.txt`

### 4.5 ESLint's autofix came back in 2016 for cases it could prove, and even that was too wide until December 2026. VERIFIED (PR #7389, issue #21436, PR #21616)

- **Citations:** eslint/eslint PR #7389, _Update: add a fixer for certain statically-verifiable `eqeqeq` cases_, Teddy Katz, merged 1 November 2016 (v3.10.0); issue #21436, _Bug: eqeqeq autofix can change runtime behavior when a typeof result is compared to a non-string operand_, 23 October 2026; PR #21616 (v10.17.0, 11 December 2026). https://github.com/eslint/eslint/pull/7389
- **What it says:**
  - "Only cases that can be statically verified to be the same type are fixed." That meant a `typeof` on either side, or two literals of one type.
  - Ten years later a `typeof` beside an object with a `toString` was shown to change its answer. Milos Djermanovic: "autofixes should never change code behavior." The fix now needs a string on both sides.
  - Requests to widen it were refused in 2019 (#11237), 2022 (#15717) and 2022 (#15900). In #15717 the answer was the docs' own rule: "Avoid any fixes that could change the runtime behavior of code".
- **Caveat:** the October 2026 report was drafted with AI help, which it says.
- **For the post:** ESLint's bar for a fix is that it can't change behaviour, and by that bar almost nothing `eqeqeq` reports can be fixed.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-7389.json`, `scratchpad/leq-lit/C/gh/eslint-21436.json`, `scratchpad/leq-lit/C/gh/eslint-21436-c.json`, `scratchpad/leq-lit/C/gh/eslint-21616.json`, `scratchpad/leq-lit/C/gh/eslint-15717-c.json`, `scratchpad/leq-lit/C/gh/eslint-11237-c.json`

### 4.6 ESLint added suggestions in 2025 that dropped `undefined` without saying so. The docs warned about it in September 2026 and the two-sided version arrived in November. VERIFIED (issues and PRs, docs at v10.17.0)

- **Citations:** eslint/eslint#19638, _Rule Change: add suggestions for `eqeqeq`_, 18 April 2025, and PR #19640 (v9.26.0, 2 May 2025); #21254, _Docs: clarify that eqeqeq editor suggestions can change runtime behavior_, 25 August 2026, and PR #21256 (v10.10.0, 4 September 2026); #21122, _Rule Change: Add suggestions to `no-eq-null`_, 21 July 2026; PR #21512 (`no-eq-null`, merged 17 November 2026); PR #21577, _feat: suggest comparing with both `null` and `undefined` in `eqeqeq`_ (merged 24 November 2026). Both in v10.16.0, 27 November 2026. https://github.com/eslint/eslint/pull/21577
- **What it says:**
  - From v9.26.0 the only suggestion for `foo == null` was the operator swap. The request (rakleed) cites #4578 and lists `foo == null` among its examples, but nobody in the thread mentions `undefined`.
  - #21122 proposed the same swap for `no-eq-null`. DMartens asked for "an equal check using strict equality", `value === null || value === undefined`. An earlier PR (#21439, closed because the issue was assigned) describes it as one that "still matches both `null` and `undefined`".
  - Reviewers were asked by a review bot to exclude property reads, which might be getters. Djermanovic: "Since this is a suggestion, not an autofix, I think it's fine" to treat them as free of side effects, and to "let the user decide whether to apply the suggested change."
  - The docs now say the plain swap "changes the result when the other operand is `undefined`." That sentence is on the `no-eq-null` page. The `eqeqeq` page says a suggestion "can change runtime behavior if the operands have different types."
- **For the post:** ESLint is the only one of the three linters whose tool offers a rewrite that keeps the meaning. It took from 2015, when Sorhus asked for it, to 2026.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-19638.json`, `scratchpad/leq-lit/C/gh/eslint-21254.json`, `scratchpad/leq-lit/C/gh/eslint-21254-c.json`, `scratchpad/leq-lit/C/gh/eslint-21122-c.json`, `scratchpad/leq-lit/C/gh/eslint-21439.json`, `scratchpad/leq-lit/C/gh/eslint-21512-rc.json`, `scratchpad/leq-lit/C/gh/eslint-21577.json`, `scratchpad/leq-lit/C/text/eslint-noeqnull-docs.txt`, `scratchpad/leq-lit/C/text/eslint-eqeqeq-docs.txt`

### 4.7 `no-eq-null` exists because JSHint had `eqnull`. It was kept in 2021 for people migrating, and its docs state the aim outright: match only `null`. VERIFIED (PR #179, issue #14749, PR #14801, docs at v10.17.0)

- **Citations:** eslint/eslint PR #179, _Rule: no-eq-null_, Ian Christian Myers, merged 1 August 2013, https://github.com/eslint/eslint/pull/179 ; issue #14749, _[Possible Deprecation?] no-eq-null (Seems redundant against eqeqeq)_, 27 June 2021; PR #14801 (v7.31.0, 17 July 2021)
- **What it says:**
  - "This rule provides the functionality of JSHint's eqnull rule."
  - In 2021 gfyoung proposed deprecating it. Brandon Mills agreed that `eqeqeq` "does everything `no-eq-null` does and more", but it "reduces friction migrating to ESLint". Jordan Harband asked, "are people still trying to migrate from jshint?" The answer was that JSHint "still gets a couple million monthly downloads". The result was a docs note.
  - The purpose, in the docs: "ensuring that comparisons to `null` only match `null`, and not also `undefined`."
  - Messages at v10.17.0, as printed: `Use '===' to compare with null.`, with the suggestions `Use '===' to compare with null only.` and `Use '===' to compare with both null and undefined.`
- **Caveat:** the names point opposite ways. JSHint's `eqnull: true` allows `== null` (section 3). ESLint's rule forbids it.
- **For the post:** why an "all" config reports `x == null` twice. The second rule was kept for JSHint migrants.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-179.json`, `scratchpad/leq-lit/C/gh/eslint-14749.json`, `scratchpad/leq-lit/C/gh/eslint-14749-c.json`, `scratchpad/leq-lit/C/text/eslint-noeqnull-docs.txt`, `scratchpad/leq-lit/C/text/eslint-noeqnull-src.txt`

### 4.8 Neither rule is in `eslint:recommended`. `eqeqeq` was on by default before 1.0, and adding it back is being discussed for v11, where the open question is what to do with `null`. VERIFIED (configs at v0.1.0, v0.24.1, v1.0.0, v2.0.0 and v10.17.0; issue #20620)

- **Citation:** eslint/eslint#20620, _Change Request: Add eqeqeq to eslint:recommended_, Kirk Waiblinger, 12 March 2026, open, https://github.com/eslint/eslint/issues/20620 ; `conf/eslint.json` at the tags named; _Migrating to v1.0.0_
- **What it says:**
  - `eqeqeq` was set to 2 and `no-eq-null` to 0 in the built-in defaults of v0.1.0 and v0.24.1. Version 1.0.0 turned every rule off by default, and `eqeqeq` is on its list of settings to review. Neither rule is in the recommended config at v2.0.0 or v10.17.0.
  - From v0.4.5 on, those defaults didn't report `== null` either, because of the bug in 4.2.
  - In 2026 Zakas reported that the steering committee "agreed to explore this", and that "There are some questions about the correct default settings when enabled."
  - Waiblinger, a member of the typescript-eslint organisation on GitHub (see 4.17), "would strongly advocate for `{ 'null': 'ignore' }`": it is "permissive around the single commonplace and useful exception to the rule". Banning `== null` as well is "a stylistic choice that they can customize".
- **For the post:** ESLint may be about to recommend `eqeqeq` to everyone, and the argument in the thread is over exactly this post's case.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-20620.json`, `scratchpad/leq-lit/C/gh/eslint-20620-c.json`, `scratchpad/leq-lit/C/text/es-conf-010.txt`, `scratchpad/leq-lit/C/text/es-conf-0241.txt`, `scratchpad/leq-lit/C/text/es-conf-100.txt`, `scratchpad/leq-lit/C/text/es-rec-200.txt`, `scratchpad/leq-lit/C/text/es-migrate-1.txt`, `scratchpad/leq-lit/C/text/eslint-recommended.txt`

### 4.9 Asked three times to allow `== undefined` too, ESLint refused, and its members called `== null` the idiom. VERIFIED (issues #7658, #13537; PR #13303)

- **Citations:** eslint/eslint#7658, _eqeqeq Rule Change Proposal: Allow only == undefined_, 25 November 2016; PR #13303, _eqeqeq options for undefined_, 15 May 2020; #13537, _eqeqeq rule allow-undefined_, 29 July 2020, https://github.com/eslint/eslint/issues/13537
- **What it says:**
  - Kai Cataldo: `allow-null` exists "so that folks can use the idiomatic shorthand `a == null`" "instead of having to write out `a === null || a === undefined`."
  - Jordan Harband, a TC39 member: "`== null` is the only safe usage of `==`." The reason given is that `undefined` can be redefined outside the global scope.
  - Djermanovic, against requiring the loose form: always asking for `foo == null` "can introduce new bugs or hide bugs that exist due to unconsidered code paths."
  - tristanisme, in #13303, wanted `=== undefined` banned as well: "It causes bugs when some parts of the code discriminate but not others."
- **For the post:** both sides of the argument in the words of people who maintain the rule or the language. The strict default and the maintainers' own idiom disagree.
- **Text:** `scratchpad/leq-lit/C/gh/eslint-13537-c.json`, `scratchpad/leq-lit/C/gh/eslint-13303.json`, `scratchpad/leq-lit/C/gh/eslint-7658.json`

### 4.10 Oxlint left `== null` alone until April 2025. Since then `--fix-dangerously` rewrites it to `=== null`, a level chosen after a user warned that the swap changes logic. VERIFIED (source at oxlint v0.6.1, v0.7.0, v0.16.6, v0.16.7, v1.0.0 and v1.99.0; issue #10477, PR #10499)

- **Citations:** oxc-project/oxc PR #124 (`eqeqeq`, shannonrothe, merged 6 March 2023); PR #4560 (DonIsaac, 31 July 2024); issue #10477, _linter: bunch of small auto-fix missing_, Hideman42, 17 April 2025, https://github.com/oxc-project/oxc/issues/10477 ; PR #10499, _feat(linter): allow `eqeqeq` to always be dangerously fixable_, camchenry, merged 19 April 2025; `crates/oxc_linter/src/rules/eslint/eqeqeq.rs` at tag `oxlint_v1.99.0`
- **What it says:**
  - Up to v0.16.6 the rule had ESLint's narrow fix: a `typeof` on either side, or two literals of one type. Anything else was reported with no fix.
  - #10477 listed missing autofixes, `eqeqeq` among them. Miodec replied that "`eqeqeq` should be a dangerous fix since just blindly changing `==` to `===`" "can change the logic." camchenry, a maintainer: "I think it is only safely auto fixable in some cases." "But we could provide it as a dangerous fix in all cases."
  - PR #10499 did that. From v0.16.7 the two narrow cases stay a safe fix and every other report, `== null` included, carries a dangerous one. At v1.99.0 it replaces the operator and nothing else. Before PR #30345 (November 2026) it also swallowed a comment between the operands.
  - At v1.99.0 the rule is in the `pedantic` category, so it's off unless asked for. For `x == null` it prints `Expected === and instead saw ==`, with the help `Prefer === operator`.
  - Neither the message, the help, the fix code nor the docs says that the fix stops matching `undefined`. The word appears in the source only in unrelated examples (`obj.getStuff() != undefined`, `typeof foo == "undefined"`).
- **Caveat:** nobody in #10477 or #10499 discusses `null`. The label is the only warning, and it's the same label for `x == y` and `x == null`.
- **For the post:** the fix level is right, and it was argued for on the right grounds. What's missing is a sentence saying what the danger is.
- **Text:** `scratchpad/leq-lit/C/text/ox-eqeqeq-oxlint_v1.99.0.txt`, `scratchpad/leq-lit/C/text/oxh-eqeqeq-oxlint_v0.7.0.txt`, `scratchpad/leq-lit/C/text/oxh-eqeqeq-oxlint_v0.16.6.txt`, `scratchpad/leq-lit/C/text/oxh-eqeqeq-oxlint_v0.16.7.txt`, `scratchpad/leq-lit/C/gh/oxc-10477.json`, `scratchpad/leq-lit/C/gh/oxc-10477-c.json`, `scratchpad/leq-lit/C/gh/oxc-10499.json`, `scratchpad/leq-lit/C/gh/oxc-30345.json`, `scratchpad/leq-lit/C/gh/oxc-commits-eqeqeq.json`

### 4.11 Oxlint's `no-eq-null` explains the `undefined` problem in its docs, then prints help that points at the version without it. VERIFIED (source at v0.7.0, v0.16.7 and v1.99.0; PRs #2757, #4758)

- **Citations:** oxc-project/oxc PR #2757, _feat(linter): no_eq_null_, JoSeBu1, merged 19 March 2024; commit ec0bb077, Boshen, 30 March 2024 (category changed); PR #4758, _feat(linter): add fixer for eslint/no-eq-null_, heygsc, merged 8 August 2024, https://github.com/oxc-project/oxc/pull/4758 ; `no_eq_null.rs` at tag `oxlint_v1.99.0`
- **What it says:**
  - The docs: the comparison is true for "not just a `null`, but also an `undefined` value."
  - The message: "Do not use `null` comparisons without type-checking operators." The help for `== null`: `Use '===' to compare with null`.
  - The dangerous fix arrived in August 2024, eight months before `eqeqeq` got one, in a batch of fixers. The PR's whole description is "part of #4179". It writes `===` between the operands.
  - Category `restriction`: opt-in.
- **Caveat:** ESLint's own message is almost the same, `Use '===' to compare with null.` The difference is that ESLint now offers the two-sided form beside it (4.6).
- **For the post:** a reader, or an agent, sees the message and the help. It doesn't see the docs page, which is the only place that names `undefined`.
- **Text:** `scratchpad/leq-lit/C/text/ox-noeqnull.txt`, `scratchpad/leq-lit/C/text/oxh-no_eq_null-oxlint_v0.7.0.txt`, `scratchpad/leq-lit/C/gh/oxc-4758.json`, `scratchpad/leq-lit/C/gh/oxc-2757.json`, `scratchpad/leq-lit/C/gh/oxc-commits-noeqnull.json`

### 4.12 Oxlint can require `== null`, as ESLint can, but declined to fix the long form into it. Its open work on `eqeqeq` is about `typeof` and `null: "never"`. VERIFIED (issues #10255, #19708; PRs #16560, #27530, #30345, #32152)

- **Citations:** oxc-project/oxc#19708, _linter: eslint/eqeqeq improved options proposal_, oleasteo, 25 February 2026, closed as not planned 2 September 2026, https://github.com/oxc-project/oxc/issues/19708 ; #10255, _`eslint/eqeqeq`: option to allow `==` for nullish checks_, JakobJingleheimer, 5 April 2025; PR #16560 (merged 10 December 2025); PR #30345 (merged 26 November 2026); PRs #27530 (10 October 2026) and #32152 (23 December 2026), both open
- **What it says:**
  - #19708 asked for `foo === null || foo === undefined` to be fixed to `foo == null`, the reverse of the two-sided suggestion. camc314: "We have no plans to change this behaviour at this time." The answer points to a custom JS plugin.
  - #10255: "It's quite common and perfectly fine to check nullish". The options already existed and the docs didn't list them.
  - #16560: an options object in the wrong place, `["error", { "null": "ignore" }]`, used to be read as "ignore" by accident. It's now handled the way ESLint does.
  - #32152 makes the same correction ESLint made in December 2026 (4.5): a `typeof` beside a non-string isn't safe to rewrite.
- **Caveat:** at v1.99.0 Oxlint still applies the `typeof` rewrite under plain `--fix`, because #32152 is open. ESLint's two-sided suggestion hasn't been ported, and I found no issue asking for it.
- **For the post:** the port follows ESLint closely, so the two-sided suggestion is a natural request to file.
- **Text:** `scratchpad/leq-lit/C/gh/oxc-19708.json`, `scratchpad/leq-lit/C/gh/oxc-19708-c.json`, `scratchpad/leq-lit/C/gh/oxc-10255.json`, `scratchpad/leq-lit/C/gh/oxc-10255-c.json`, `scratchpad/leq-lit/C/gh/oxc-16560.json`, `scratchpad/leq-lit/C/gh/oxc-27530.json`, `scratchpad/leq-lit/C/gh/oxc-30345.json`, `scratchpad/leq-lit/C/gh/oxc-32152.json`

### 4.13 Rome exempted `== null` in the first version of its rule, in April 2020, and Biome has kept the exemption ever since. VERIFIED (source at five commits from 2020 to 2026)

- **Citations:** rome/tools commit 9ac20130, _Add doubleEquals lint rule_, Sebastian McKenzie, 13 April 2020, https://github.com/rome/tools/blob/9ac201303b/packages/@romejs/js-compiler/transforms/lint/doubleEquals.ts ; commit 4012f8e8 (1 July 2021); commit 134fb6c5, Yasser Elassal, 10 January 2022 (the first Rust version); commit 94199a94, l3ops, 17 June 2022 (first generated docs); `no_double_equals.rs` at `@biomejs/biome@2.6.12`
- **What it says:**
  - The 2020 rule reports `==` and `!=` only when neither side is a `null` literal. No option, no comment explaining it.
  - By July 2021 it offered the swap as a suggestion labelled "This may be unsafe if you are relying on type coercion".
  - The June 2022 docs gave the reason: "For ergonomic reasons, this rule makes an exception for `== null`" "for comparing to both `null` and `undefined`."
  - In 2.6.12 the rule is recommended, an error, and its fix is unsafe. Message: "Using == may be unsafe if you are relying on type coercion." Note: "== is only allowed when comparing against null."
- **For the post:** ESLint and Rome chose opposite defaults for the same line, and Rome's has lasted. Biome's tells the reader about `null` in the message itself, as the one permitted use.
- **Caveat:** I found no recorded discussion of the exemption. The searches are in 4.27, under rome/tools.
- **Text:** `scratchpad/leq-lit/C/text/rome-de-first.txt`, `scratchpad/leq-lit/C/text/rome-de-2021.txt`, `scratchpad/leq-lit/C/text/rome-de-rust.txt`, `scratchpad/leq-lit/C/text/rome-de-rust2.txt`, `scratchpad/leq-lit/C/text/biome-ndeq-src.txt`, `scratchpad/leq-lit/C/text/run-biome.txt`

### 4.14 Biome's `ignoreNull` was added in 2024 so that people could turn the exemption off. Its default has been `true` in every version since. VERIFIED (PR #3702; source at v1.8.3, v1.9.0, v1.9.4, 2.0.0 and 2.6.12; issue #12374)

- **Citations:** biomejs/biome PR #3702, _feat(lint): add `ignoreNull` option to `noDoubleEquals` rule_, Paul Berberian, merged 26 August 2024 (v1.9.0, 12 September 2024), https://github.com/biomejs/biome/pull/3702 ; #12374, _`biome migrate eslint` drops `eqeqeq`'s null checks_, briksdaal, 15 October 2026, fixed by PR #12404 (2.6.2)
- **What it says:**
  - The author's reason for wanting it off: `== null` is used "as a shortcut when people were unsure" "if some nullable value could also be `undefined`". Out-of-bounds indexing and `Record` lookups are the examples given. The option defaults to `true` "to not break API".
  - A reviewer, arendjr, caught that an empty options object would have silently set it to `false`.
  - Conaclos, a maintainer, in the same thread: "`ignoreNull` was introduced for opting in ESLint `always` mode."
  - Moving from ESLint used to lose the setting without a word: `eqeqeq: "error"` became plain `noDoubleEquals`, which allows `== null`. Fixed in October 2026.
- **Caveat:** the default never changed. What changed in 1.9.0 is that the exemption became an option.
- **For the post:** the best argument for the strict rule from someone who wanted it: `== null` can be a way of not finding out which value you have. A project that turned `ignoreNull` off gets the one-sided unsafe fix that the default avoids.
- **Text:** `scratchpad/leq-lit/C/gh/biome-3702.json`, `scratchpad/leq-lit/C/gh/biome-3702-c.json`, `scratchpad/leq-lit/C/gh/biome-3702-rc.json`, `scratchpad/leq-lit/C/gh/biome-12374.json`, `scratchpad/leq-lit/C/text/biome-ndeq-180.txt`, `scratchpad/leq-lit/C/text/biome-ndeq-190.txt`, `scratchpad/leq-lit/C/text/biome-ndeq-194.txt`, `scratchpad/leq-lit/C/text/biome-ndeq-200.txt`, `scratchpad/leq-lit/C/text/biome-ndeq-opts.txt`, `scratchpad/leq-lit/C/text/biome-changelog-1.txt`, `scratchpad/leq-lit/C/text/biome-changelog-2.txt`

### 4.15 Biome's second rule, `noEqualsToNull`, went from request to release in a week. The request asked if it was worth having. Nobody raised what its fix does. VERIFIED (issue #8195, PR #8214, PR #10562, source at 2.6.12)

- **Citations:** biomejs/biome#8195, _port `no-eq-null` from eslint_, Netail, 21 November 2025; PR #8214, _feat(biome_js_analyze): implement `noEqualsToNull` rule_, Hiroki Okada, merged 22 November 2025 (2.3.8, in nursery), https://github.com/biomejs/biome/pull/8214 ; PR #10562, _feat: rule promotion for v2.5_, merged 5 June 2026 (2.5.0, moved to `suspicious`)
- **What it says:**
  - Netail, a member, in their own request: "Technically kind of covered in" `noDoubleEquals`, "worth implementing on it's own?" The one reply settled the name.
  - Docs: `== null` "may have unintended results as the expression" "evaluates to `true` when comparing `null` to `undefined`."
  - Message: "null comparison with == is disallowed." Note: "A loose comparison with null is also true for undefined," "which is easy to overlook." The note came later, in an October 2026 pass over diagnostics (PR #12355).
  - The fix is `FixKind::Unsafe` and replaces the operator: `x === null`. Its title is `Use === instead.`
  - Not recommended, severity warning.
- **Caveat:** with `noDoubleEquals` at its default, the two rules contradict each other: one says `== null` is the allowed use, the other forbids it. A config that turns every rule on gets the second.
- **For the post:** the clearest wording of the three linters. It tells the reader that `undefined` matched before, and then offers a fix that stops it matching.
- **Text:** `scratchpad/leq-lit/C/gh/biome-8195.json`, `scratchpad/leq-lit/C/gh/biome-8195-c.json`, `scratchpad/leq-lit/C/gh/biome-8214.json`, `scratchpad/leq-lit/C/text/biome-netn-src.txt`, `scratchpad/leq-lit/C/text/biome-changelog-2.txt`, `scratchpad/leq-lit/C/text/run-biome.txt`, `scratchpad/leq-lit/C/gh/biome-commits-netn.json`

### 4.16 Two Biome users asked for the opposite rules, and both requests are open without an answer. ANECDOTAL (discussions #6100 and #6273 in full)

- **Citations:** biomejs/biome discussion #6100, _`noDoubleEquals` should have an option to disallow `=== null`._, LJNeon, 20 May 2025, https://github.com/biomejs/biome/discussions/6100 ; discussion #6273, _`noDoubleEquals` should allow using double-equals when comparing to `undefined`_, ItsHarper, 10 June 2025
- **What it says:**
  - #6100: "there's no way to enforce use of that by disallowing `=== null`."
  - #6273: "`undefined` is unavoidable, but `null` mostly is not", so `== undefined` should be allowed like `== null`.
  - Neither has a reply. In PR #3702 Conaclos had been open to both ideas: allowing `undefined` by symmetry, and "a new rule that ensure using consistently `==`/`!=` with `null` or `undefined`."
- **For the post:** ESLint and Oxlint can require the loose form with `null: "never"`. Biome can't.
- **Text:** `scratchpad/leq-lit/C/gh/biome-d6100.json`, `scratchpad/leq-lit/C/gh/biome-d6273.json`, `scratchpad/leq-lit/C/gh/biome-3702-c.json`

### 4.17 typescript-eslint refused a type-aware `eqeqeq`, and its own repository has a lint rule that forbids `=== null`. VERIFIED (issues #10527, #10186; rule source at v8.77.0)

- **Citations:** typescript-eslint/typescript-eslint#10527, _Base rule extension: [`eqeqeq`] type-aware `smart` option_, Rudxain, 20 December 2024, closed as not planned the same day, https://github.com/typescript-eslint/typescript-eslint/issues/10527 ; #10186, _Repo: internal lint rule for our code standards around `=== nullishLiteral`_, Kirk Waiblinger, 21 October 2024, closed 9 December 2024, https://github.com/typescript-eslint/typescript-eslint/issues/10186 ; `packages/eslint-plugin-internal/src/rules/eqeq-nullish.ts` at v8.77.0
- **What it says:**
  - #10527 wanted `==` allowed where types prove it equal to `===`. Josh-Cena: "Why would you ever want to use `==` outside of `== null`?" bradzacher: "the vast, vast, vast majority codebases intentionally" "never use `==` except for the null case."
  - #10186: "We usually (intentionally) conflate `null` and `undefined` in this repo". The practice was "surprising for some contributors", so they linted for it.
  - The internal rule's message for `=== null` and `=== undefined`: "In this codebase, we prefer to use loose equality" "as a general-purpose nullish check when possible." It suggests the loose form and doesn't apply it, because a strict check is sometimes needed.
- **Caveat:** I found no request to typescript-eslint for a type-aware rule about `== null` itself, in either direction (searches in 4.27, under typescript-eslint). #10527 is the nearest.
- **For the post:** the project that maintains the main TypeScript lint rules enforces the form that ESLint's strict default forbids. Its fix changes meaning in the other direction, and it made that a suggestion.
- **Text:** `scratchpad/leq-lit/C/gh/tseslint-10527.json`, `scratchpad/leq-lit/C/gh/tseslint-10527-c.json`, `scratchpad/leq-lit/C/gh/tseslint-10186.json`, `scratchpad/leq-lit/C/gh/tseslint-10186-c.json`, `scratchpad/leq-lit/C/text/tseslint-eqeqnullish.txt`

### 4.18 TypeScript lets any value be compared with `null` on purpose. `no-unnecessary-condition` has covered that gap since May 2020, because its author didn't know it was there. VERIFIED (TypeScript #11920; typescript-eslint #1591, PR #1659; source and docs at v8.77.0)

- **Citations:** microsoft/TypeScript#11920, _disallow comparing to null and undefined unless they are valid cases in strict null mode_, 28 October 2016, open, https://github.com/microsoft/TypeScript/issues/11920 ; typescript-eslint/typescript-eslint#1591, _[no-unnecessary-condition] Missing string compared to undefined as unnecessary_, pgsandstrom, 11 February 2020, https://github.com/typescript-eslint/typescript-eslint/issues/1591 ; PR #1659, _[no-unnecessary-condition] report when non-nullish is compared to `null`/`undefined`_, Retsam, merged 11 May 2020 as a breaking change for v3
- **What it says:**
  - Ryan Cavanaugh, TypeScript, 2016: "We intentionally allow this for the sake of defensive programming" "(i.e. defending against missing inputs from non-TS code)."
  - That thread also has users' accounts of a `=== null` that went dead when a type changed. They're in 2.3.
  - Retsam, who wrote the lint rule: "I thought TS would cover this case," "and didn't realize that `null` and `undefined` are exceptions".
  - bradzacher's list of cases for the rule includes `<falsey type> | undefined === null` as an error and `<falsey type> | undefined == null` as fine. That's the behaviour today: the strict comparison is reported when `null` isn't in the type, and the loose one is accepted when either value is.
  - Message at v8.77.0: "Unnecessary conditional, the types have no overlap." The rule is in the `strict` config, not `recommended`.
- **Caveat:** the docs page never mentions this check. "no overlap" isn't on it, and neither is a comparison with `null` except in the section on false positives. The rule has no fix for it.
- **For the post:** the direct answer to what catches a wrong `=== null`. The compiler doesn't, by design. This rule does, when types are available and right.
- **Text:** `scratchpad/leq-lit/C/gh/ts-11920.json`, `scratchpad/leq-lit/C/gh/ts-11920-c.json`, `scratchpad/leq-lit/C/gh/tseslint-1591.json`, `scratchpad/leq-lit/C/gh/tseslint-1591-c.json`, `scratchpad/leq-lit/C/gh/tseslint-1659.json`, `scratchpad/leq-lit/C/text/tseslint-nuc-src.txt`, `scratchpad/leq-lit/C/text/tseslint-nuc-docs.txt`

### 4.19 On `map.get(k) === null`, `tsc` says nothing and Biome says nothing. typescript-eslint and Oxlint both call it a comparison that can't be true. My check (local run)

- **Citation:** My check (local run), 26 December 2026. TypeScript 6.0.3, typescript-eslint 8.77.0, Oxlint 1.99.0 with tsgolint 7.1.2000 and `--type-aware`, Biome 2.6.12, Node 24.14.1. Configs name only `no-unnecessary-condition` (Biome: `noUnnecessaryConditions`).
- **What it says:** 27 one-line functions in two files, `strict: true`.

  | Comparison | `tsc` | typescript-eslint | Oxlint | Biome |
  | --- | --- | --- | --- | --- |
  | `const v = map.get(k); v === null` (`number \| undefined`) | silent | reports | reports | silent |
  | `row.label === null`, `label?: string` | silent | reports | reports | silent |
  | `xs.find(f) === null` | silent | reports | reports | silent |
  | `s === null` or `s == null`, `s: string` | silent | reports | reports | reports |
  | `v == null`, `v: number \| undefined` | silent | silent | silent | silent |
  | `v === null`, `v: string \| null \| undefined` | silent | silent | silent | silent |
  | `v === null \|\| v === undefined`, `v: string \| undefined` | silent | reports the first half | reports the first half | silent |
  | `v === null`, `v` is `any`, `unknown` or an unconstrained `T` | silent | silent | silent | silent |
  - typescript-eslint prints "Unnecessary conditional, the types have no overlap." Oxlint prints "This condition will always return the same value since the types have no overlap." and names both types in its help.
  - Biome's silence is its design: it reports when the value is known to be neither `null` nor `undefined`. A value that can be `undefined` passes, whichever of the two it's compared with.

- **Caveat:** ESLint's own two-sided suggestion (4.6), applied to a value typed `string | undefined`, trades one report for another: `no-unnecessary-condition` then flags the `=== null` half. For a typed value the clean rewrite is `=== undefined`, which none of the three linters offers for `== null`.
- **For the post:** the one-character fix leaves a comparison that a type-aware rule can prove is dead. Without that rule, nothing in a TypeScript project says so.
- **Text:** `scratchpad/leq-lit/C/check/types/cases.ts`, `scratchpad/leq-lit/C/check/types/cases2.ts`, `scratchpad/leq-lit/C/text/run-types.txt`, `scratchpad/leq-lit/C/text/biome-nuc-src.txt`

### 4.20 The type-aware rule is only as good as the types: it misses `any` and generics, and gets array reads wrong unless `noUncheckedIndexedAccess` is on. VERIFIED (docs and source at v8.77.0, issue #12298), and My check

- **Citations:** typescript-eslint docs, _no-unnecessary-condition_, "Limitations", at v8.77.0, https://typescript-eslint.io/rules/no-unnecessary-condition ; typescript-eslint/typescript-eslint#12298, _[no-unnecessary-condition] An option to imply noUncheckedIndexedAccess to be true_, Sainan, 3 May 2026, closed as not planned; My check (local run), 26 December 2026
- **What it says:**
  - The docs' own example of a false positive is a null check: `const firstElement = array[0]; if (firstElement != null)`. "TypeScript optimistically assumes that indexed access will always return a value."
  - The way out is the compiler option, "though this is often unwieldy in real-world usage", or `array.at(0)`.
  - bradzacher, refusing to imitate the option in the rule: "Ultimately there's no way we can implement this."
  - The source lets a comparison through when either side is `any`, `unknown` or a type parameter.
  - My check: `xs[0] === undefined`, the same through a variable, `r[k] === undefined` and `r[k] == null` are all reported by typescript-eslint and Oxlint with `strict` alone (4 of 4), and none is with `noUncheckedIndexedAccess` added (0 of 4).
- **For the post:** turned on in an existing codebase, the rule can ask for the removal of a check that's needed. A `JSON.parse` result, typed `any`, is exactly where a wrong `=== null` goes unreported.
- **Text:** `scratchpad/leq-lit/C/text/tseslint-nuc-docs.txt`, `scratchpad/leq-lit/C/text/tseslint-nuc-src.txt`, `scratchpad/leq-lit/C/gh/tseslint-12298-c.json`, `scratchpad/leq-lit/C/check/types/idx.ts`, `scratchpad/leq-lit/C/text/run-types.txt`

### 4.21 Oxlint's `no-unnecessary-condition` has been in nursery since February 2026. The source plans a move to `correctness`, and no public list says what's left. VERIFIED (source at v1.99.0; PR #19130, issue #20322; open items on 26 December 2026)

- **Citations:** oxc-project/oxc PR #19130, _feat(linter): add typescript/no-unnecessary-condition_, camc314, merged 12 February 2026 (v1.48.0), https://github.com/oxc-project/oxc/pull/19130 ; #20322, _linter: Move type-aware nursery rules out of nursery_, connorshea, 13 March 2026, closed 9 April 2026; `no_unnecessary_condition.rs` at `oxlint_v1.99.0`
- **What it says:**
  - The source: `nursery, // TODO(camc314): move to correctness`. `correctness` is the category that's on by default.
  - #20322 asked which rules could leave nursery, and singled this one out: "there are some issues still remaining to be fixed with `no-unnecessary-condition` as well". It was closed with "I think this is resolved now", and the rule stayed.
  - The checking is done by tsgolint. A search there on 26 December 2026 finds 3 open items naming the rule: PR #1042, a false positive on `?.` with conditional return types, and two proposals for other rules (#703, #1211). In oxc, #30698 asks for a new report on redundant `?? null`. None is about comparisons with `null`.
- **Caveat:** about 14 fixes to the rule were merged in tsgolint on 29 and 30 November 2026, which I counted from titles and didn't read. There's no issue tracking only this rule.
- **For the post:** the rule that catches the failure is opt-in twice in Oxlint: `--type-aware`, then the rule by name. Over my 31 functions (4.19 and 4.20) it reported the same comparisons as typescript-eslint.
- **Text:** `scratchpad/leq-lit/C/text/ox-unnecessary.txt`, `scratchpad/leq-lit/C/gh/oxc-19130.json`, `scratchpad/leq-lit/C/gh/oxc-20322.json`, `scratchpad/leq-lit/C/gh/oxc-20322-c.json`, `scratchpad/leq-lit/C/gh/oxc-30698.json`, `scratchpad/leq-lit/C/gh/tsgolint-1042.json`

### 4.22 The rules that rewrite null checks into `??` and `?.` have had to learn the same lesson. typescript-eslint fixed its last such case in October 2026. Oxlint's port has two open reports. VERIFIED (source at v8.77.0; issues #11840, #12204, PR #12805; oxc #29385, #30588)

- **Citations:** typescript-eslint/typescript-eslint#11840, _[prefer-optional-chain] unsafe fix when the chain ends with a null comparison (a.b === null)_, mdm317, 11 December 2025, closed 12 October 2026, https://github.com/typescript-eslint/typescript-eslint/issues/11840 ; #12204 (duplicate, 8 April 2026); PR #12805, Vinccool96, merged 12 October 2026; oxc-project/oxc#29385, _`typescript/prefer-optional-chain` false positive on `x == null || x.y`, and the fix drops the null check_, monosans, 12 November 2026, open, https://github.com/oxc-project/oxc/issues/29385 ; oxc-project/oxc#30588, _linter: prefer-optional-chain suggestion change runtime behaviour_, ArnaudBarre, 30 November 2026, open; `prefer-nullish-coalescing.ts` at v8.77.0
- **What it says:**
  - `prefer-nullish-coalescing` handles this post's case with care. Its source converts `a === null ? b : a` only when "the type can't be undefined", converts a two-sided strict check, and converts any loose check.
  - `prefer-optional-chain` didn't. `foo === undefined || foo.bar === null` was rewritten to `foo?.bar === null`. When `foo` is `undefined` the first is true and the second compares `undefined === null`, which is false. The report: "after accepting fix, this crashes if `foo` is `undefined`." It took 10 months and at least three closed pull requests before PR #12805.
  - Oxlint #29385: `env == null || env.error` becomes `env?.error`, so an `undefined` value gets past the guard. #30588 is the typescript-eslint case again: "The fix is only safe when the tail is `== null` or `undefined`." The triage bot reproduced both, and says that behind a loose guard the second is written by plain `--fix`.
  - One earlier Oxlint fix was reclassified over the same two values. `unicorn/no-null` turned `return null` into `return` under plain `--fix`, so functions typed `| null` returned `undefined` (oxc #17466, Ragnar-Oock, 29 December 2025, closed as completed 24 January 2026). camc314: the fix "should be changed to" a dangerous one.
- **Caveat:** the Oxlint rule is in nursery. The claim about plain `--fix` is the bot's, and I didn't test it. For Biome's version of the same mistake, a `=== null` ternary rewritten to `??` by a safe fix, see `nested-ternaries.md` 7.29.
- **For the post:** the same confusion between one empty value and two, in three tools, in rules about other things.
- **Text:** `scratchpad/leq-lit/C/gh/tseslint-11840.json`, `scratchpad/leq-lit/C/gh/tseslint-11840-c.json`, `scratchpad/leq-lit/C/gh/tseslint-12204.json`, `scratchpad/leq-lit/C/gh/oxc-29385.json`, `scratchpad/leq-lit/C/gh/oxc-29385-c.json`, `scratchpad/leq-lit/C/gh/oxc-30588.json`, `scratchpad/leq-lit/C/gh/oxc-30588-c.json`, `scratchpad/leq-lit/C/gh/oxc-17466.json`, `scratchpad/leq-lit/C/gh/oxc-17466-c.json`, `scratchpad/leq-lit/C/gh/tseslint-12805.json`, `scratchpad/leq-lit/C/text/tseslint-pnc-src.txt`

### 4.23 TSLint recommended allowing `== null`, turned down three attempts to add a fixer, and kept a request open for three years to forbid `=== null`. VERIFIED (source at 6.1.3; issues #602, #923, #2625; PRs #2907, #3846, #4226)

- **Citations:** palantir/tslint `tripleEqualsRule.ts` and `configs/recommended.ts` at 6.1.3; #923, _New rule to warn against triple equals null_, adidahiya, 19 January 2016, closed 2 August 2019 when TSLint stopped taking rules, https://github.com/palantir/tslint/issues/923 ; #2625, _Discussion: should developers blindly accept --fix'es_, 21 April 2017; PRs #2907 (alexeagle, June 2017), #3846 (tanniiz, April 2018) and #4226 (danbeam, October 2018), none merged; #602, _add allow-undefined-check option to triple-equals rule_, 24 August 2015
- **What it says:**
  - `tslint:recommended` sets `triple-equals` with `allow-null-check`. The messages are "== should be ===" and "!= should be !==".
  - adidahiya, a maintainer, in #923: "Almost always I want to compare against `null` and `undefined`, not just `null`." "So `=== null` is probably an error."
  - On fixers, ajafff in #2625: "Autofixing this could cause changes at runtime." ESLint's removal is the precedent given: it "even removed the fixer from their `eqeqeq` rule". Josh Goldberg closed the last PR as one of the fixes that are "likely functionality-changing".
  - `allow-undefined-check` was refused, then added after a user showed that `== undefined` matches the same two values. It was wanted by people who ban the `null` keyword.
  - Its type-aware rule, `strict-type-predicates`, did what `no-unnecessary-condition` does now: "(TypeScript won't let you compare '1 === 2'," "but it has an exception for '1 === undefined'.)"
- **Caveat:** the objection to the fixers is about runtime changes in general. Nobody names `undefined` in the three PRs.
- **For the post:** TSLint had this settled years ago: allow the loose null check, and don't rewrite `==` for people.
- **Text:** `scratchpad/leq-lit/C/text/tslint-te-src.txt`, `scratchpad/leq-lit/C/text/tslint-rec.txt`, `scratchpad/leq-lit/C/text/tslint-stp-src.txt`, `scratchpad/leq-lit/C/gh/tslint-923.json`, `scratchpad/leq-lit/C/gh/tslint-2625-c.json`, `scratchpad/leq-lit/C/gh/tslint-4226-c.json`, `scratchpad/leq-lit/C/gh/tslint-3846-rv.json`, `scratchpad/leq-lit/C/gh/tslint-602-c.json`

### 4.24 Standard has always allowed `== null`, and has been asked twice to stop. VERIFIED (rules page, config at v17.1.0, issues #279 and #1546); JSCS left the rule to JSHint

- **Citations:** JavaScript Standard Style, _Rules_, https://standardjs.com/rules.html (read 26 December 2026); standard/eslint-config-standard `.eslintrc.json` at v17.1.0; standard/standard#279, _Question: x == null rule_, 2 October 2015, https://github.com/standard/standard/issues/279 ; #1546, _Remove `eqeqeq` opt-in for nulls_, 30 September 2020; jscs-dev/node-jscs#656, _Rule to require ===_, 27 September 2014
- **What it says:**
  - The rule: "Always use === instead of ==." "Exception: obj == null is allowed to check for null || undefined." The setting is `["error", "always", { "null": "ignore" }]`.
  - feross, who runs the project, 2015: "`x == null` is far nicer than `x === null || x === undefined`" "to the trained eye." On changing it: "this ship has sailed and it's not worth a breaking change."
  - dcousens, a member, disagreed: whoever needs `== null` "should be doing `=== null || === undefined`."
  - In 2020 the person asking changed their mind when told what the exception is for: "That's actually really quite useful and a good argument to keep it as-is."
  - JSCS declined an equality rule in 2014 because "JSHint has an option exactly for such purpose."
- **For the post:** the 2020 exchange is the misunderstanding in miniature. The reader took `foo == null` for a mistake until someone wrote out what it means.
- **Text:** `scratchpad/leq-lit/C/text/std-rules.txt`, `scratchpad/leq-lit/C/text/std-eslintrc.txt`, `scratchpad/leq-lit/C/gh/std-279-c.json`, `scratchpad/leq-lit/C/gh/std-1546-c.json`, `scratchpad/leq-lit/C/gh/jscs-656-c.json`

### 4.25 Template linters split the same way. Angular's recommended rule reports `== null` and suggests only the swap. Vue's gets ESLint's two-sided suggestion for free. VERIFIED (source at angular-eslint v22.9.0 and eslint-plugin-vue v10.14.0; issues named), and My check

- **Citations:** angular-eslint `eqeqeq.ts` and `template-recommended.ts` at v22.9.0; angular-eslint/angular-eslint#1168, _[@angular-eslint/template/eqeqeq] Allow compare to null_, rogerfar, 18 October 2022, https://github.com/angular-eslint/angular-eslint/issues/1168 ; #3432, _[eqeqeq] --fix corrupts the binding instead of the expression_, brettlutz, 16 December 2026, open; vuejs/eslint-plugin-vue `eqeqeq.ts` at v10.14.0 and #1503, _Make `eqeqeq`/`vue/eqeqeq` enabled by default_, 31 May 2021; denoland/deno_lint#1453, _`eqeqeq`: allow `null`/`undefined` checks to simplify `NonNullable` checks_, csvn, 15 August 2025, open; My check (local run), 26 December 2026, ESLint 10.17.0
- **What it says:**
  - Angular: on in the recommended template config, with `allowNullOrUndefined: false`. It autofixes only a comparison with a non-numeric string. For `a == null` it suggests ``Replace `==` with `===` ``. My check: `*ngIf="a == null"` becomes `*ngIf="a === null"`, with no second suggestion.
  - The option covers both `null` and `undefined`, unlike ESLint's. #1168 is a user who didn't know it existed: "Now we are forced to write" `test === null || test === undefined`.
  - Vue wraps ESLint's core rule. My check: `v-if="a == null"` gets both suggestions, the second being `a === null || a === undefined`. The plugin doesn't turn the rule on, and refused to in 2021.
  - Deno's `eqeqeq` has no options and no fix, and isn't recommended. #1453 argues that the missing `null` exception is what keeps it out.
  - eslint-plugin-svelte has no equality rule (rules page, read 26 December 2026), so ESLint's own applies.
- **Caveat:** #3432 is a different bug: the fix puts the `=` in the wrong place in a multi-line binding. It's a reminder that an autofix for `==` in a template has broken templates before.
- **For the post:** Angular's recommended config turns the rule on, so its users get the one-sided swap with nothing beside it.
- **Text:** `scratchpad/leq-lit/C/text/ng-eq-src.txt`, `scratchpad/leq-lit/C/text/ng-rec-ts.txt`, `scratchpad/leq-lit/C/gh/ng-1168.json`, `scratchpad/leq-lit/C/gh/ng-3432.json`, `scratchpad/leq-lit/C/text/vue-eq-src-ts.txt`, `scratchpad/leq-lit/C/gh/vue-1503-c.json`, `scratchpad/leq-lit/C/gh/deno-1453.json`, `scratchpad/leq-lit/C/text/deno-eq-src.txt`, `scratchpad/leq-lit/C/text/svelte-rules.txt`, `scratchpad/leq-lit/C/text/run-templates.txt`

### 4.26 What each linter does with `x == null`, by default and at each fix level. My check (local run)

- **Citation:** My check (local run), 26 December 2026. ESLint 10.17.0, Oxlint 1.99.0, Biome 2.6.12, angular-eslint 22.9.0, eslint-plugin-vue 10.14.0. One 12-line sample file for the first three, each fix run on its own copy of the file, configs naming only these rules. TSLint and Standard are from source (4.23, 4.24).
- **What it says:**

  | Rule | On by default? | `x == null` once on | How to allow it | Safe fix | Suggestion or next level | Dangerous or unsafe fix |
  | --- | --- | --- | --- | --- | --- | --- |
  | ESLint `eqeqeq` | no | reports | `{ null: "ignore" }` or `"smart"` | none | `x === null`, or `x === null \|\| x === undefined` | no such level |
  | ESLint `no-eq-null` | no | reports | turn it off | none | the same two | no such level |
  | Oxlint `eqeqeq` | no (`pedantic`) | reports | the same options | none | none (`--fix-suggestions`) | `x === null` (`--fix-dangerously`) |
  | Oxlint `no-eq-null` | no (`restriction`) | reports | turn it off | none | none | `x === null` |
  | Biome `noDoubleEquals` | yes | allows | default | not reported | not reported | not reported |
  | the same, `ignoreNull: false` | no | reports | default | none | no such level | `x === null` (`--write --unsafe`) |
  | Biome `noEqualsToNull` | no | reports | turn it off | none | no such level | `x === null` |
  | `@angular-eslint/template/eqeqeq` | in `recommended` | reports | `allowNullOrUndefined: true` | none | `x === null` | no such level |
  | `vue/eqeqeq` | no | reports | ESLint's options | none | ESLint's two | no such level |
  | TSLint `triple-equals` | in `recommended`, with `null` allowed | reports | `allow-null-check` | no fixer | no fixer | no fixer |
  | Standard | yes | allows | default | not reported | not reported | not reported |
  - `f() == null`: ESLint offers only the swap, because the two-sided form would call `f` twice. Oxlint's and Biome's top level write `f() === null`.
  - `x == null && y`: ESLint's two-sided suggestion adds the parentheses.
  - The only lines any tool changed without being asked for more than a safe fix were `typeof x == "string"`, `1 == 1` and `null == null`. Biome's `--write` changed none.
  - Biome at its default still rewrites `x == undefined` to `x === undefined` under `--unsafe`, which drops `null`. So do Oxlint's dangerous fix and ESLint's suggestion, and ESLint has no two-sided suggestion for that one.

- **For the post:** no linter does it unasked. Every fix that changes meaning needs `--fix-dangerously`, `--unsafe` or a click. ESLint and Vue are the only ones where the click has a second choice.
- **Text:** `scratchpad/leq-lit/C/check/run/sample.js`, `scratchpad/leq-lit/C/text/run-eslint-report.txt`, `scratchpad/leq-lit/C/text/run-fixlevels.txt`, `scratchpad/leq-lit/C/text/run-oxlint.txt`, `scratchpad/leq-lit/C/text/run-biome.txt`, `scratchpad/leq-lit/C/text/run-templates.txt`

### 4.27 Has anyone reported that the fix drops `undefined`? In ESLint, yes, by its author in 2015. In Oxc, Biome, angular-eslint and the rest, no report was found. VERIFIED (82 searches, 26 December 2026)

- **Citation:** GitHub searches of issues, pull requests (73 different queries) and discussions (9), open and closed, 26 December 2026. Every query is below and in `scratchpad/leq-lit/C/gh/search/queries.tsv`, with its results beside it.
- **What it says:**

  | Tracker | Reported? | What there is |
  | --- | --- | --- |
  | eslint/eslint | **yes** | #4578 (2015): `!= null` to `!== null` hung Espree's tests. The autofix was removed (4.4). #21122 (2026) led to the two-sided suggestion (4.6). #21254 (2026) got a warning into the docs, with `"0" == 0` as its example, not `null` |
  | oxc-project/oxc | **not found** | #10477 (2025) says in general that `===` "can change the logic", which made the fix dangerous (4.10). Relatives in other rules: #29385, #30588, #17466 (4.22) |
  | biomejs/biome, rome/tools | **not found** | nothing on `noDoubleEquals` or `noEqualsToNull`. Relative: #10464, `useNullishCoalescing` (`nested-ternaries.md` 7.29) |
  | typescript-eslint | no such rule | relatives in `prefer-optional-chain`: #11840, #12204 (4.22) |
  | palantir/tslint | no fixer shipped | refused as a runtime risk in general, `undefined` not named (4.23) |
  | standard/standard | **not found** | `== null` is allowed, so nothing rewrites it |
  | angular-eslint | **not found** | #3432 and #1473 are about fixes landing in the wrong place |
  | eslint-plugin-vue | **not found** | wraps ESLint's rule |
  - On following the message by hand: no issue in these trackers describes someone reading `Expected '===' and instead saw '=='`, typing the third `=` and shipping the bug. The nearest are #6543, a warning that it "might fail in production", and the reports on TypeScript #11920 and #14764 (2.3), where the strict check was already there and the type changed.

- **Queries** (`repo:` prefix left out):
  - eslint/eslint: `eqeqeq fix null undefined`; `eqeqeq in:title`; `"no-eq-null" in:title`; `eqeqeq recommended in:title,body`; `"== null" autofix`; `"== null" undefined suggestion`; `"no-eq-null" recommended`; `eqeqeq suggestion undefined null in:title`. Discussions: `eqeqeq`; `"== null" undefined`
  - oxc-project/oxc: `eqeqeq in:title`; `"no-eq-null" in:title`; `no-eq-null in:title`; `eqeqeq undefined null fix in:title,body`; `"== null" "=== null" undefined`; `"no-eq-null" undefined`; `"no-unnecessary-condition"`; `"fix-dangerously" "== null"`; `no_eq_null`; `eqeqeq undefined`; `"no-eq-null" fix`; `eqeqeq undefined broke fix-dangerously`; `"=== null" "undefined" fix breaks behavior eqeqeq`; `eqeqeq suggestion both null and undefined`; `"== null" fix drops undefined`; `no-unnecessary-condition is:open`; `"no-unnecessary-condition" nursery`. Discussions: `eqeqeq`; `"no-eq-null"`
  - oxc-project/tsgolint: `"no-unnecessary-condition"`; `no-unnecessary-condition is:open`
  - biomejs/biome: `noDoubleEquals`; `noEqualsToNull`; `noUnnecessaryConditions`; `ignoreNull`; `"== null" undefined fix`; `noDoubleEquals unsafe undefined`; `"no-eq-null"`; `noDoubleEquals null in:title`; `noEqualsToNull in:title`; `"double equals"`; `noDoubleEquals in:title`; `"=== null" undefined unsafe fix noDoubleEquals`. Discussions: `noDoubleEquals`; `"== null"`
  - rome/tools: `noDoubleEquals`; `double equals`; `"== null" loose`; `no_double_equals`
  - typescript-eslint/typescript-eslint: `eqeqeq in:title`; `"no-unnecessary-condition" null undefined overlap`; `"no-unnecessary-condition" "no overlap"`; `eqeqeq type aware nullish loose equality`; `"== null" rule in:title`; `"prefer-nullish-coalescing" "=== null" undefined`; `"prefer-optional-chain" "== null" unsafe`; `nullish loose equality rule proposal in:title`; `"no-unnecessary-condition" noUncheckedIndexedAccess in:title`; `eqeqeq "== null" fix`. Discussions: `eqeqeq`
  - angular-eslint/angular-eslint: `eqeqeq`; `eqeqeq null undefined fix`; `allowNullOrUndefined`; `eqeqeq suggestion null in:title`. Discussions: `eqeqeq`
  - vuejs/eslint-plugin-vue: `eqeqeq`; `eqeqeq in:title`. Discussions: `eqeqeq`
  - palantir/tslint: `triple-equals`; `"allow-null-check"`; `triple-equals fix undefined`; `triple-equals in:title`; `unsafe fixer in:title`
  - standard/standard: `"== null"`; `eqeqeq`; `"allow-null"`
  - others: sveltejs/eslint-plugin-svelte `eqeqeq`; denoland/deno_lint `eqeqeq` and `"== null"`; xojs/xo `eqeqeq null`; jscs-dev/node-jscs `"== null" equality`; jshint/jshint `eqnull undefined`
- **Caveat:** GitHub's search ignores punctuation, so `"== null"` matches any `null`. Queries with it return long lists by relevance, of which I read the first 8 to 20 titles. An issue that describes the bug without naming a rule could be missed. Seven of the narrowest queries returned nothing at all.
- **For the post:** for Oxlint and Biome, say that no report was found, with the date. The 2015 thread is the evidence that the swap breaks real code.
- **Text:** `scratchpad/leq-lit/C/gh/search/queries.tsv`, `scratchpad/leq-lit/C/gh/eslint-4578-c.json`, `scratchpad/leq-lit/C/gh/oxc-10477-c.json`, `scratchpad/leq-lit/C/gh/eslint-6543.json`

## 5. The same choice in other languages

### 5.1 PHP: the "current dogma" is never to use `==`, and PHP 8.0 changed what `==` means rather than leave it at that. VERIFIED (RFC with its vote; manual); **My check (local run)**: PHP 8.6.1, 26 December 2026

- **Citation:** Nikita Popov, _PHP RFC: Saner string to number comparisons_, 26 February 2019, implemented in PHP 8.0, https://wiki.php.net/rfc/string_to_number_comparison ; PHP manual, _PHP type comparison tables_, https://www.php.net/manual/en/types.comparisons.php , read 26 December 2026.
- **What it says:**
  - "The current dogma in the PHP world" "is that non-strict comparisons should always be avoided," "because their conversion semantics are rarely desirable" and lead to bugs "or even security issues."
  - "The single largest source of bugs is likely the fact that 0 == "foobar" returns true." It often hides in `in_array()` and `switch`.
  - But: "This is an unfortunate state of affairs, because the concept of non-strict comparisons" "is not without value in a language like PHP". So the RFC changed what `==` means: compare as numbers only when the string is numeric.
  - The cost is stated: "it constitutes a silent change in core language semantics." The vote was 44 to 1.
  - **`null` is where PHP and JavaScript part.** In the manual's loose table, `null == v` is true for five of the twelve values: `false`, `0`, `null`, `[]` and `""`. My run agrees. JavaScript's `null == v` over the same twelve is true for `null` alone (Node 24.14.1), plus `undefined`, which PHP doesn't have.
- **For the post:** the contrast that explains the JavaScript exception. In PHP a loose `null` check is one of the worst uses of `==`. In JavaScript it converts nothing and matches two values. Advice carried from one language to the other loses that.
- **Text:** `scratchpad/leq-lit/B/text/php-rfc.txt`, `scratchpad/leq-lit/B/text/php-types.txt`, `scratchpad/leq-lit/B/text/check-php-nullrow.txt`, `scratchpad/leq-lit/B/text/check-nullrow.txt`

### 5.2 PHP's `==` is a real security hole: hashes that look like `0e…` compare equal. PHP 8 didn't close it, and WordPress shipped a fix for a loosely compared login cookie in 2014. VERIFIED (disclosure post; NVD record; WordPress source at both versions); **My check (local run)**: PHP 8.6.1; Vendor (WhiteHat Security)

- **Citation:** Robert Hansen, _Magic Hashes_, WhiteHat Security, 11 May 2015, read at https://web.archive.org/web/20160722013412/https://www.whitehatsec.com/blog/magic-hashes/ ; NVD, CVE-2014-0166; WordPress `wp-includes/pluggable.php` at 3.8.1 and 3.8.2.
- **What it says:**
  - A hash of `0e` followed only by digits is read as zero, so any two such hashes are `==`. The post lists an input for each algorithm; for MD5 it is `240610708`.
  - How often: "a 32 character hash has collisions with this issue" "in about 1/200,000,000 of random hash tests."
  - The patch: "All you need to do is change" `==` to `===`.
  - It credits earlier reports, the first "five years ago by Gregor Kopf".
  - WordPress before 3.7.2 and 3.8.2 "does not properly determine the validity of authentication cookies," "which makes it easier for remote attackers to obtain access via a forged cookie." The changed line in 3.8.2: `$hmac != $hash` became a strict `!==` between two re-hashed values.
  - My check: on PHP 8.6.1, `md5("240610708") == md5("QNKCDZO")` is still `true`, and `false` with `===`. The RFC in 5.1 left comparisons of two strings alone.
- **Caveat:** the NVD text doesn't name the operator; the source diff does. The second MD5 input is a well-known one that isn't in the post's table; my run confirms it. The post says JavaScript has "Similar confusion", but in JavaScript two strings are never converted by `==`, so this attack has no direct equivalent.
- **For the post:** the strongest case anywhere for banning loose equality, and it belongs to PHP. Say so if the post uses it, because JavaScript's `==` can't do this to two strings.
- **Text:** `scratchpad/leq-lit/B/text/whitehat.txt`, `scratchpad/leq-lit/B/text/nvd-2014-0166.txt`, `scratchpad/leq-lit/B/text/wp-381.txt`, `scratchpad/leq-lit/B/text/wp-382.txt`, `scratchpad/leq-lit/B/text/check-php-nullrow.txt`

### 5.3 PHP's linters ban `==` with no exception for `null`. VERIFIED (rule source and readme)

- **Citation:** phpstan/phpstan-strict-rules 2.0.x, README and `DisallowedLooseComparisonRule.php`; PHPCSStandards/PHP_CodeSniffer, `Squiz/Sniffs/Operators/ComparisonOperatorUsageSniff.php`; PHP manual, _is_null_. Read 26 December 2026.
- **What it says:**
  - PHPStan's strict rules: "Disallow loose comparison via `==` and `!=`." The rule reports every `==` node and never looks for `null`. Its tip is "Use strict comparison via "===" instead."
  - PHP_CodeSniffer's Squiz standard maps `==` to `===` for PHP files, also without a `null` case.
  - `is_null()` and `=== null` are the same test. PHP has `??` for the default-value case.
- **Caveat:** both are opt-in standards. I didn't check Psalm.
- **For the post:** no exemption is needed there, because PHP has one empty value and `=== null` covers it. The JavaScript exemption exists because there are two.
- **Text:** `scratchpad/leq-lit/B/text/phpstan-strict.txt`, `scratchpad/leq-lit/B/text/phpstan-loose.txt`, `scratchpad/leq-lit/B/text/phpcs-op.txt`, `scratchpad/leq-lit/B/text/php-isnull.txt`, `scratchpad/leq-lit/B/text/php-compare.txt`

### 5.4 Python: PEP 8 says compare to `None` "always" with `is`, and gives no reason. The FAQ does: identity is faster, always returns a boolean, and there is only one `None`. VERIFIED (PEP source; official FAQ); **My check (local run)**: Python 3.9.6, 26 December 2026

- **Citation:** Guido van Rossum, Barry Warsaw and Alyssa Coghlan, _PEP 8 – Style Guide for Python Code_, _Programming Recommendations_, https://peps.python.org/pep-0008/ ; Python documentation, _Programming FAQ_, _When can I rely on identity tests with the is operator?_, https://docs.python.org/3/faq/programming.html . Read 26 December 2026.
- **What it says:**
  - PEP 8: "Comparisons to singletons like None should always be done with" `is` or `is not`, "never the equality operators." The next sentence is about a different mistake, "beware of writing `if x` when you really mean `if x is not None`".
  - FAQ: "Identity tests are usually faster than equality tests." "identity tests are guaranteed to return a boolean True or False." And "it is guaranteed that a is b because None is a singleton."
  - FAQ, on style: `is None` "avoids confusion with other objects that may have boolean values that evaluate to false."
  - My check: over `True`, `False`, `1`, `0`, `""`, `[]` and `None`, only `None == None` is true. A class can still define `==` to say yes, and then `obj == None` is `True` while `obj is None` is `False`.
- **For the post:** Python's rule looks like JavaScript's but points the other way round. Python's `==` can run anybody's code, so the strict test is the reliable one. JavaScript's `== null` can't be overridden by an object (only `document.all` is special), and it is the strict test that misses a case.
- **Text:** `scratchpad/leq-lit/B/text/pep8.txt`, `scratchpad/leq-lit/B/text/py-faq.txt`, `scratchpad/leq-lit/B/text/check-none-eq.txt`

### 5.5 Ruff marks its fix for `== None` unsafe and says why in the rule's docs, after the matching fix for `True` and `False` broke people's queries. It is also not in Ruff's default rules. VERIFIED (rule source and docs, issue, default list, SQLAlchemy docs); Vendor (Astral)

- **Citation:** Ruff, _none-comparison (E711)_, https://docs.astral.sh/ruff/rules/none-comparison/ , and _Default Rules_, https://docs.astral.sh/ruff/default-rules/ (0.17.8 current), read 26 December 2026; astral-sh/ruff#4560, _Fix (E712) changing `==`/`!=` to `is`/`is not` is not correct for some types_ (21 May 2023); PyCQA/pycodestyle `pycodestyle.py`; SQLAlchemy, _Operator Reference_.
- **What it says:**
  - The docs have a section headed _Fix safety_: "This rule's fix is marked as unsafe, as it may alter runtime behavior" "when used with libraries that override the" operators.
  - The issue: libraries override `==` to filter data, and there "correcting `==` to `is` changes the meaning of the program" "and breaks the user's code."
  - ndevenish: "I just spent a while tracking down this exact issue," "an error introduced by ruff". nicornk: "This issue broke a bunch of our `pyspark` code".
  - Charlie Marsh, for keeping an opt-in fix: "Performing the fix _automatically_ has the downside of silently breaking the code".
  - A dissent, 24 December 2025, oscarbenjamin: "I am not aware of any situation" "where there would be an issue with the E711 fixer". But SQLAlchemy documents one: `column("x") == None` produces `x IS NULL`, and "the Python `is` operator is **not overloaded**."
  - Ruff files the rule as "pedantic", which it describes as "too opinionated or are too prone to false positives" for the other groups. E711 isn't in the default list; E722, from the same family, is. pycodestyle does run E711 by default: it isn't in `DEFAULT_IGNORE`.
- **Caveat:** the broken-code reports are about the `True`/`False` rule, E712. The `None` rule shares the fix and links to the same issue.
- **For the post:** a working model of what a JavaScript linter could do: the unsafe label plus a sentence saying what changes. Oxlint labels the `== null` fix dangerous but says nothing about `undefined`.
- **Text:** `scratchpad/leq-lit/B/text/ruff-e711.txt`, `scratchpad/leq-lit/B/text/ruff-linter.txt`, `scratchpad/leq-lit/B/text/ruff-config.txt`, `scratchpad/leq-lit/B/text/ruff-defaults.txt`, `scratchpad/leq-lit/B/gh/ruff-4560.json`, `scratchpad/leq-lit/B/gh/ruff-4560-c.json`, `scratchpad/leq-lit/B/text/pycodestyle.txt`, `scratchpad/leq-lit/B/text/sqlalchemy.txt`

### 5.6 Ruby and Lua never had the problem: `==` doesn't convert, there is one `nil`, and any lint rule is about style. VERIFIED (Lua manual and book, Ruby docs, style guide, RuboCop source); **My check (local run)**: Ruby 2.6.10

- **Citation:** _Lua 5.4 Reference Manual_, section 3.4.4, https://www.lua.org/manual/5.4/manual.html ; Roberto Ierusalimschy, _Programming in Lua_, section 3.2, https://www.lua.org/pil/3.2.html ; Ruby 3.4, _Object_, https://docs.ruby-lang.org/en/3.4/Object.html ; _Ruby Style Guide_, https://github.com/rubocop/ruby-style-guide ; RuboCop `Style/NilComparison`. Read 26 December 2026.
- **What it says:**
  - Lua: "Equality (==) first compares the type of its operands." "If the types are different, then the result is false." And: "nil is equal only to itself."
  - Ruby: "Only the object nil responds true to nil?." The style guide lists `x == nil` as bad and `x.nil?` as good, under "Prefer the use of predicate methods to explicit comparisons".
  - RuboCop's rule can enforce either form, and its reason is consistency: it "improves readability."
  - Ruby's `===` is a different operator, for `case`: "Avoid explicit use of the case equality operator `===`."
  - My check: in Ruby `nil == false`, `nil == 0` and `nil == ""` are all `false`. A class can override `==` as in Python, but `nil?` still answers `false`.
- **For the post:** a sentence at most. JavaScript needed a second operator because it converts, and an exception because it has two empty values. Languages with neither have no debate. `===` also isn't "strict" everywhere.
- **Text:** `scratchpad/leq-lit/B/text/lua-ref.txt`, `scratchpad/leq-lit/B/text/lua-pil.txt`, `scratchpad/leq-lit/B/text/ruby-objdoc.txt`, `scratchpad/leq-lit/B/text/rubystyle.txt`, `scratchpad/leq-lit/B/text/rubocop-nil.txt`, `scratchpad/leq-lit/B/text/check-ruby-nil.txt`

### 5.7 ClojureScript, Dart and ReScript all compile their own null check to JavaScript's `== null`. VERIFIED (compiler sources and docs); Vendor (Google, for Dart)

- **Citation:** clojure/clojurescript `src/main/clojure/cljs/core.cljc` and _Differences from Clojure_, https://clojurescript.org/about/differences ; dart-lang/sdk `pkg/compiler/lib/src/ssa/codegen.dart` and _JS types_, https://dart.dev/interop/js-interop/js-types ; rescript-lang/rescript `compiler/backend/js_dump.ml` and _Null, Undefined and Option_, https://rescript-lang.org/docs/manual/null-undefined-option/ ; elm/core 1.0.5 `Elm/Kernel/Utils.js`. Read 26 December 2026.
- **What it says:**
  - ClojureScript: "nil is equivalent to JavaScript's null and undefined." `nil?` is a macro over `coercive-=`, which emits `==`. The name is a warning, and it is used for this.
  - Dart: "JavaScript has both null and undefined, whereas Dart has only null." Its compiler tests identity, when either side might be null, as `a == null ? b == null : a === b`: the comparison is loose for `null` and strict for everything else. V8's 2018 commit (3.15) quotes that output as "what dart2js does right now".
  - ReScript: `===` is identity and `==` is deep equality in the language, and its test for a nullable JavaScript value is "Printed as [e == null]" according to the compiler's comment. The docs give the reason: "lots of times, your JavaScript value might be both null or undefined."
  - Elm has no null. Its equality helper starts from `x === y`.
- **Caveat:** read from source on the main branches, not from compiled output. CoffeeScript (2.11) says it in its documentation; these three show it in code.
- **For the post:** with CoffeeScript, four languages whose authors chose what JavaScript to emit. All four emit `== null` to test for both empty values.
- **Text:** `scratchpad/leq-lit/B/text/cljs-diff.txt`, `scratchpad/leq-lit/B/text/cljs-macros.txt`, `scratchpad/leq-lit/B/text/dart2js.txt`, `scratchpad/leq-lit/B/text/dart-interop.txt`, `scratchpad/leq-lit/B/text/rescript-dump.txt`, `scratchpad/leq-lit/B/text/rescript-docs.txt`, `scratchpad/leq-lit/B/text/rescript-op.txt`, `scratchpad/leq-lit/B/text/elm-js.txt`, `scratchpad/leq-lit/B/gh/v8-f19c.json`

### 5.8 Side by side: only JavaScript and the languages that compile to it carve out `null`, because only they have two empty values. VERIFIED (each row from the entry named)

| Language | Does `==` convert? | Empty values | Loose operator banned? | `null` carved out? | Entry |
| --- | --- | --- | --- | --- | --- |
| JavaScript | Yes | Two | By most guides | By most guides | 3.17 |
| PHP | Yes, less since 8.0 | One | By custom and strict linters | No | 5.1, 5.3 |
| Python | No, but it can be overridden | One | Only against `None` | The opposite: `None` is the banned case | 5.4, 5.5 |
| Ruby | No, but it can be overridden | One | No | Style only (`nil?`) | 5.6 |
| Lua | No | One | No | No | 5.6 |
| CoffeeScript | No, compiles to `===` | Two, from JavaScript | By the compiler | Yes, `a?` is `a != null` | 2.11 |
| ClojureScript, Dart, ReScript | No | One, mapped from two | By the compiler | Yes, `== null` in the output | 5.7 |

- **For the post:** the pattern to state is short. Where there is one empty value, the strict test for it is complete and nobody needs an exception. Where there are two, everyone who has had to build something on them kept the loose test for exactly that.
- **Caveat:** seven rows, picked by hand, not a survey.
- **Text:** `scratchpad/leq-lit/B/text/php-types.txt`, `scratchpad/leq-lit/B/text/coffee.txt`, `scratchpad/leq-lit/B/text/cljs-diff.txt`

## 6. The research

### 6.1 The one study that watched `==` run found more loose checks than strict ones, 3,143,592 against 2,026,782, and almost every place that used `==` only ever compared values of the same type or tested for a missing one. VERIFIED (full PDF, tables and figures read)

- **Citation:** Michael Pradel and Koushik Sen, _The Good, the Bad, and the Ugly: An Empirical Study of Implicit Type Conversions in JavaScript_, ECOOP 2015, LIPIcs vol. 37, pp. 519–541, https://doi.org/10.4230/LIPIcs.ECOOP.2015.519 (open access)
- **What it says:**
  - What was studied: 132 programs, made up of the SunSpider and Octane benchmarks and the start pages of the 100 most popular web sites (Alexa, 16 July 2014). "In total, the study considers 138,979,028 runtime events from 132" programs, "generated by 321,711 unique source code locations" (p. 522).
  - Equality (section 4.3.2, p. 536): "In total, we observe 2,026,782 strict equality checks and 3,143,592" "non-strict equality checks during the execution of all programs." That makes 60.8% of 5,170,374 executed checks loose (my division). These are executions, not places in the code. The paper gives no count of `==` locations.
  - Figure 10 (p. 536): for `==` and `!=`, the bar for locations whose values were always of the same type stands at about 98 to 99%, and so does the bar for `===` and `!==`. The paper gives no figure in the text, only that "for almost all locations that compare values with" `==` or `!=`, "the values that occur at runtime" "are always of the same type."
  - **What "same type" includes:** "in a == or != check, any type compared to" `undefined` or `null` (p. 536). So `x == null` counts as a same-type check, whatever `x` is. The paper never says how many of the loose checks were against `null` or `undefined`.
  - First conclusion: "developers seem to use non-strict and strict equality interchangeably." Second: "many non-strict equality checks could likely be refactored into strict checks", with the limit that "we cannot say with certainty that particular non-strict" "checks always compare values of the same type."
  - It calls this "a promising direction for future work": refactoring tools "that soundly transform non-strict into strict equality" (p. 539).
- **Method:** dynamic analysis with Jalangi and a modified Firefox. Each benchmark ran in its default setup, and each site had only its start page loaded. Paths that didn't run weren't seen, so a location may be called always-same although it isn't. Third-party libraries shared by several sites are overrepresented (the authors' own threat). The code is from July 2014, much of it minified.
- **Caveat:** "could likely be refactored into strict checks" doesn't follow for the `== null` locations, which the paper's definition has folded into "same type". For those, `x === null` gives a different answer when `x` is `undefined`. The paper doesn't mention this. The read-off from Figure 10 is by eye.
- **For the post:** the best evidence there is that loose equality in the wild rarely coerces anything. It also shows how easily `== null` drops out of sight: the study that recommends the refactoring counts it as already safe.
- **Text:** `scratchpad/leq-lit/D/text/pradel-sen.flow.txt`, `scratchpad/leq-lit/D/text/pradel-sen.txt`

### 6.2 Pradel and Sen call `== null` harmless and every other mixed-type `==` potentially harmful, on the grounds that the rules are confusing. VERIFIED (section 3 and Table 1)

- **Citation:** as 6.1, sections 3 and 3.6, Table 1 (pp. 522–526).
- **What it says:**
  - "Harmful" is a judgement about semantics, not about outcomes. A coercion is potentially harmful "if its semantics deviates from what is common in other, more strongly" "typed languages", if the operation "has no intuitive meaning, or if the rules" for choosing the coercion "are very complex."
  - The authors say so: "there is no" "clear-cut definition of when a coercion constitutes an error", and the classification is "based on our own experience with JavaScript", on web forums and on a comparison with other languages.
  - `==` in Table 1: potentially harmful for "All types, unless both" types are the same or one is `undefined` or `null`, with the comment "Confusing semantics". With `undefined` or `null` it's harmless, with the comment "Common in conditionals" and the example `someObject != null`.
  - The reason (p. 526): "Because undefined and null essentially mean the same in a non-strict comparison," "such comparisons are commonly used to check for defined values." It's "The only exception to this classification".
  - Across everything, 98.85% of 5,497,545 observed coercions were harmless and 1.15% potentially harmful (pp. 519, 529, 530). For web sites alone, 1.25% were potentially harmful (p. 530). 93.01% of all coercions come from conditions and the operators used in them, `!`, `&&` and `||` (p. 528).
- **Method:** the authors' classification, applied to types recorded at run time.
- **Caveat:** most of the 98.85% is `if (x)`, not `==`. It isn't evidence about loose equality, and shouldn't be quoted as though it were.
- **For the post:** the academic study makes the same exception as `eqeqeq`'s `smart` option and Biome's `ignoreNull`, and gives the reason in one sentence.
- **Text:** `scratchpad/leq-lit/D/text/pradel-sen.flow.txt`, `scratchpad/leq-lit/D/text/pradel-sen.txt`

### 6.3 They read 30 of the 1,329 suspicious places by hand and found one clear bug. It had `==` in it, and `===` wouldn't have fixed it. VERIFIED (section 4.2.4); My check (local run)

- **Citation:** as 6.1, section 4.2.4 (pp. 532–533) and Figure 7.
- **What it says:**
  - "Out of the total of 1,329 unique code locations" that performed a potentially harmful coercion, the authors inspected a random 30: "22 are probably correct," "1 is a clear bug," 3 may be buggy with no visible misbehaviour, and "4 are unclear."
  - The bug was on Sina.com.cn: `if (m & 8192 != 8192)`. "equality operators" "have precedence over the bitwise & operator", so the test always came out the same way.
  - The three maybe-buggy places are two that produce `NaN` from arithmetic on `undefined` and one that puts `null` into a debug string. None is an equality check.
  - Of the 22 probably correct, "Two locations use non-strict equality checks even though they should only match" for equal types. "These locations are correct but would be easier to understand" with strict equality.
  - So the inspection found **no bug caused by `==` coercing**, in a sample of 30 that holds at least two loose comparisons. The paper doesn't say how many of the 30 were equality checks.
  - A second sample of 30, from the harmless coercions: "all inspected coercions are indeed harmless" (p. 534). 26 of the 30 were in conditionals.
  - Figure 7b (p. 533): by location, the largest group of potentially harmful coercions is an object compared with an object of another kind, at about 20% of locations, then number arithmetic on a string at about 16%. A string compared with a non-string primitive is about 6%. (Read off the chart by eye.)
- **My check (26 Dec 2026, Node 24.14.1, `D/check/eq-objects.mjs`):**
  - `m & 8192 != 8192` and `m & 8192 !== 8192` both give 0 for m = 0, 8192, 16384 and 24576. The bug is precedence. ESLint 10.17.0 and Oxlint 1.99.0 both report `eqeqeq` on the line, and taking that advice gives `m & 8192 !== 8192`, which is just as wrong and no longer reported by `eqeqeq`. `no-self-compare` finds the actual bug in both linters, before and after.
  - The top group of "harmful" coercions doesn't coerce. `==` between an array, a function or any other two objects compares identity, and never calls `valueOf` or `toString`. So `===` gives the same answer there, and about a fifth of the paper's potentially harmful locations aren't coercions at all.
- **Method:** two readers of mostly minified code they didn't write, who say so: "we cannot provide a clear-cut classification of all inspected locations."
- **Caveat:** 30 locations is a small sample. One clear bug in 30 is compatible with a few dozen in the 1,329. It says little about how rare `==` bugs are in code that never reached a top-100 site.
- **For the post:** the strongest finding in the literature on the question the post asks. The best study of coercion went looking for harm and came back with an operator-precedence bug.
- **Text:** `scratchpad/leq-lit/D/text/pradel-sen.flow.txt`, `scratchpad/leq-lit/D/check/eq-objects.txt`, `scratchpad/leq-lit/D/check/sina-eslint.txt`, `scratchpad/leq-lit/D/check/sina-oxlint.txt`

### 6.4 The paper gets one of its own examples of `==` wrong. VERIFIED (p. 520 of the published PDF); My check (local run)

- **Citation:** as 6.1, section 1 (p. 520).
- **What it says:** as the first of three "rather surprising examples", under the sentence "even expert JavaScript developers" "struggle to fully comprehend the behavior of some code", the paper prints that `"false" == false` is false, "but" `"0" == "false"` "evaluates to true".
- **My check (26 Dec 2026, Node 24.14.1):** `"0" == "false"` is `false`. Both sides are strings, so `==` compares them as strings. The true one is `"0" == false`, without the quotes. The rest of the examples I ran in sections 1 and 3.6 behave as printed. The paper also explains `new Number(5) == new Number(5)` being false by saying `==` isn't transitive; the direct reason is that two different objects are never equal under either operator.
- **Caveat:** probably a typo. It passed the authors, the reviewers and the publisher.
- **For the post:** an aside that makes the comprehension point better than any survey does (see 6.17). Be kind about it.
- **Text:** `scratchpad/leq-lit/D/text/pradel-sen.flow.txt`, `scratchpad/leq-lit/D/check/eq-objects.txt`

### 6.5 In 2017, developers rated `eqeqeq` the most important best-practice rule: 90.4% of 337 said it mattered, and it was the fourth most enabled rule in hand-written ESLint configs. VERIFIED (accepted manuscript of the TSE paper, and the ASE paper)

- **Citation:** Kristín Fjóla Tómasdóttir, Maurício Aniche and Arie van Deursen, _The Adoption of JavaScript Linters in Practice: A Case Study on ESLint_, IEEE Transactions on Software Engineering 46(8), 2020, pp. 863–891 (online 2018), https://doi.org/10.1109/TSE.2018.2871058 , read at https://pure.tudelft.nl/ws/files/46810031/tse_js.pdf . The earlier paper: the same authors, _Why and How JavaScript Developers Use Linters_, ASE 2017, pp. 578–589, https://doi.org/10.1109/ASE.2017.8115668
- **What it says:**
  - Configs (Table 11): of 3,135 GitHub projects that didn't use a preset, 1,338 enabled `eqeqeq`, 42.7%. It ranks **4th**, behind `quotes`, `semi` and `indent`, and is the first rule on the list that isn't formatting. Of 6,413 projects that did use a preset, 601 turned it on as well, 9.4%, ranked **7th**.
  - Turned off (Table 12): `eqeqeq` is in neither top 20 of disabled rules. The 20th place is 495 projects (15.8%) without a preset and 193 (3.0%) with one, so fewer than that turned it off.
  - Survey (section 4.3.5 and Figure 8b): among 14 best-practice rules, "The rules eqeqeq and no-eval appear" "to be the most important ones where 90.4% and 81.1%" call them important or very important. 4% said `eqeqeq` was unimportant. Among all four categories only `no-dupe-keys` and `no-unreachable` come near it.
  - It's one of 15 rules the authors recommend starting with (Table 13). Airbnb and Standard had it at the time. ESLint's recommended set and Google's preset didn't.
  - The ASE paper has the one interview remark on it, from participant P7: "experienced developers can use a double equality" "with perfect intentions, but a newcomer in JavaScript might" "use it by accident".
- **Method:** 9,548 ESLint configuration files from GitHub (Table 8), 15 interviews and 337 survey answers, all from the first half of 2017.
- **Caveat:** these are configs and opinions, not violations or bugs. The papers don't record the option, so nobody knows how many of the 1,338 had `smart` or `allow-null` on. The word `null` doesn't come up next to the rule anywhere in either paper.
- **For the post:** the advice in one number. Nine in ten called it important, in the same years that ESLint left it out of its recommended set. And P7's distinction, on purpose or by accident, is the one a linter can't make.
- **Text:** `scratchpad/leq-lit/D/text/tse-pdf.txt`, `scratchpad/leq-lit/D/text/tse-pdf.flow.txt`, `scratchpad/leq-lit/D/text/ase2017.flow.txt`

### 6.6 Mining 105,133 commits, Hanam, Brito and Mesbah found the comparison mistake in both directions: too loose, and too strict because "no-value can be expressed as null or undefined". VERIFIED (author's copy of the full paper)

- **Citation:** Quinn Hanam, Fernando S. de M. Brito and Ali Mesbah, _Discovering Bug Patterns in JavaScript_, FSE 2016, pp. 144–156, https://doi.org/10.1145/2950290.2950308 , read at https://people.ece.ubc.ca/amesbah/resources/papers/fse16.pdf
- **What it says:**
  - "Incorrect comparison" is one of its 13 cross-project bug patterns (section 5.4.2). "Compare fewer types (3 CTs)", where CT is a change type, a cluster of similar fixes: the check let too much through. Operators that compare by value "are discouraged for this reason, and linting" "tools typically generate a warning".
  - What the fixes were: "In most cases, the repairs we see address bad practice, however, we also" "see instances of bugs that result from the use" of `==`. The example printed is `typeof opt.default != 'undefined'` changed to `!==`, which behaves the same either way.
  - "Compare more types (1 CT)" is the opposite: "a value may be encoded in different types (e.g., no-value can" "be expressed as null or undefined), but the comparison permits only" "one of those values." That's a `===` that should have been looser. The example printed is a string compared with `===`, changed to `==`.
  - `== null` appears as a **fix**. Under "Dereferenced Non-Values", "Protect with no value check (2 CTs)" adds one, with the example `if (val <= 0 || val == null)`. The reason: "null and undefined are value-equivalent, because both are considered to have no value." The other two repairs there are a truthiness check (9 CTs) and a `===` or `typeof` check (4 CTs).
  - In the hand-labelled commits of two projects, "Incorrect Comparison" was one of four patterns with at least three instances: `==` or `!=` "is too permissive", repaired with `===` or `!==`.
- **Method:** AST differences of bug-fixing commits in 134 mostly server-side projects, clustered into 219 change types, then read by two authors for about 18 hours. The projects had to be on npm or GitHub and popular.
- **Caveat:** a CT is a cluster of commits, not a bug, and the paper gives no commit or bug count per pattern. "In most cases" means the reader can't tell how many `==` to `===` commits fixed anything.
- **For the post:** the only study I found that names both mistakes. It even records the fix the lint rule would then undo: `== null`, added to stop a crash.
- **Text:** `scratchpad/leq-lit/D/text/hanam-fse16.flow.txt`, `scratchpad/leq-lit/D/text/hanam-fse16.txt`

### 6.7 BugsJS sorted 453 real, reproduced JavaScript bugs and put two under "=== and == used interchangeably". In the fixes I found none that works by making a comparison strict. VERIFIED (author's copy); My check (local run over the published fixes)

- **Citation:** Péter Gyimesi, Béla Vancsics, Andrea Stocco, Davood Mazinanian, Árpád Beszédes, Rudolf Ferenc and Ali Mesbah, _BugsJS: A Benchmark of JavaScript Bugs_, ICST 2019, pp. 90–101, https://doi.org/10.1109/ICST.2019.00019 , read at https://people.ece.ubc.ca/amesbah/resources/papers/icst19.pdf . Data: https://github.com/BugsJS
- **What it says:** Table V sorts the bugs by Hanam's six categories (6.6). Across all 453, "our analysis found 42 occurrences of the categories": dereferenced non-values 35, API configuration 3, **incorrect comparison 2**, unhandled exceptions 2, and the other two none. So 0.4% of 453 are comparison bugs, against 7.7% where a missing value was used.
- **My check (26 Dec 2026, `D/check/bugsjs-equality.py`):** I fetched the source fix of all 453 bugs (the diff between the `Bug-N` and `Bug-N-fix` tags in the ten BugsJS repositories) and looked for changed equality operators in JavaScript source, tests left out.
  - No fix has a line where the operator goes from loose to strict, or back, with nothing else changed.
  - Two fixes lose a loose operator and gain a strict one in the same block. In Express bug 6, `'get' == method` became `method === 'get'` while the routing around it was rewritten. In Mongoose bug 12, `null == obj ? null : …` became `undefined === obj || null === obj ? undefined : …`: the test is the same one spelled out, and what changed is the value returned. In both, the comparison gives the same answer before and after. They may be the paper's two. The paper doesn't name them.
  - **Six fixes add a `== null` or `!= null`** (ESLint 173, 190 and 210, Express 14 and 23, Hexo 6). Three add a strict comparison with `null` or `undefined` (ESLint 128, Express 19, Mongoose 12).
  - One of the six replaces a strict check with a loose one: in ESLint 190, `declaration.init !== null` became a helper that ends `return node.init != null`. The bug reported was about `for-in` loops, though, so the null check wasn't the cause.
  - I found no fix whose point was a `=== null` that missed `undefined`, either.
- **Method:** the benchmark holds bugs from 10 popular server-side projects whose fix came with a test that fails before it and passes after. 333 of the 453 are from ESLint itself.
- **Caveat:** ESLint's own source is linted with `eqeqeq`, so three quarters of the sample can't have many loose comparisons to go wrong. Bugs with no test aren't in it. My check pairs lines within a diff block, and would miss a comparison replaced by a method call.
- **For the post:** the nearest thing to a bug count. In a benchmark of real bugs, `== null` turns up three times as often in the cure as comparison does in the disease, and the two comparison bugs may not be about comparison.
- **Text:** `scratchpad/leq-lit/D/text/bugsjs.flow.txt`, `scratchpad/leq-lit/D/text/bugsjs.txt`, `scratchpad/leq-lit/D/check/bugsjs-equality.txt`, `scratchpad/leq-lit/D/check/bugsjs-null-removed.txt`, `scratchpad/leq-lit/D/gh/bjs-eslint190-orig.json`

### 6.8 Ocariza and others read 502 bug reports and have no category for a wrong comparison. About 10% of the coding errors were a forgotten `null` or `undefined` check. VERIFIED (author's copy, accepted version)

- **Citation:** Frolin S. Ocariza Jr., Kartik Bajaj, Karthik Pattabiraman and Ali Mesbah, _A Study of Causes and Consequences of Client-Side JavaScript Bugs_, IEEE Transactions on Software Engineering 43(2), 2017, pp. 128–144, https://doi.org/10.1109/TSE.2016.2586066 , read at https://people.ece.ubc.ca/amesbah/resources/papers/frolin-tse16.pdf . It extends their ESEM 2013 paper.
- **What it says:**
  - 502 bug reports from 15 web applications and four libraries. The fault categories (Table 3) are "Undefined/Null Variable Usage" 27, undefined method 19, incorrect return value 10, syntax 58, other 9, and incorrect method parameter 379, of which 341 are to do with the DOM. None is for a comparison or a coercion.
  - Among errors made in JavaScript code, "3) Forgetting null/undefined check. Around 10% of the" "bugs resulted from missing null/undefined checks for a" variable that was allowed to be either. The other four patterns are missing input validation (16%), mistakes in string literals (13%), browser differences (9%) and syntax (7%). 45% fit no pattern.
  - Type faults: "only about 33% of the bug reports in our study" "were classified as type faults", and 72% of those are a native object expected where the value was `null` or `undefined`.
  - Pradel and Sen use the group's earlier papers as support: they "do not identify coercions as a particular" "cause of errors, which matches our finding".
- **Method:** bug reports read by hand, from trackers of PHP-era web applications and jQuery, Prototype, MooTools and Ember.
- **Caveat:** a category that isn't there is weak evidence. A coercion could be filed under "Other" or "Incorrect Method Parameter", and nobody was looking for it. The reports are mostly from before 2015.
- **For the post:** a missing value nobody checked for is a named, counted cause. A coercing `==` isn't. It's the case for getting the null check right before worrying about the operator.
- **Text:** `scratchpad/leq-lit/D/text/ocariza-tse16.flow.txt`, `scratchpad/leq-lit/D/text/ocariza-tse16.txt`, `scratchpad/leq-lit/D/text/pradel-sen.flow.txt`

### 6.9 A type checker would have caught 60 of 400 public JavaScript bugs, and strict null checking alone added 22 of them. VERIFIED (author's copy)

- **Citation:** Zheng Gao, Christian Bird and Earl T. Barr, _To Type or Not to Type: Quantifying Detectable Bugs in JavaScript_, ICSE 2017, pp. 758–769, https://doi.org/10.1109/ICSE.2017.75 , read at https://earlbarr.com/publications/typestudy.pdf
- **What it says:**
  - Of 400 fixed public bugs sampled from 398 GitHub projects, Flow 0.30 and TypeScript 2.0 would each have caught 60, or 15%, once a person added the annotations. The 95% interval is "[11.5%, 18.5%] with mean 15%."
  - TypeScript 2.0 came out during the study with `--strictNullChecks`. "We reviewed our corpus and found that 22 bugs", "increase of 58%, are detectable under TypeScript 2.0 but not" "under TypeScript 1.8." That's 22 of 400, or 5.5% of the bugs and over a third of what the checker catches.
  - It points out a gap that still exists: "TypeScript does not error when concatenating a" "possibly undefined or null value to another of type string."
  - Comparisons aren't a category. It cites a JavaScript equality table and gives coercion in `+` as its opening example, then sorts what types can't catch by cause, with specification errors first and string content second.
- **Method:** each bug was checked out at the version before the fix, annotated by hand for up to ten minutes, and compiled.
- **Caveat:** "detectable" assumes somebody writes the right annotation. It says nothing on the reverse case, a wrong `=== null` in code that is typed. TypeScript allows a comparison with `null` whatever the type, so that check compiles, and the error appears only if the code after it needed the narrowing. The local runs in 2.4 and 9.6 show both cases.
- **For the post:** strict null checks earn a large share of what types catch. They catch the missing check, and they don't catch the check for the wrong empty value unless the next line depends on it.
- **Text:** `scratchpad/leq-lit/D/text/gao-totype.flow.txt`, `scratchpad/leq-lit/D/text/gao-totype.txt`

### 6.10 In Stack Overflow answers `eqeqeq` was the 20th most broken of 133 rules, with 53,321 reports across about 336,000 snippets, and that count leaves out `== null`. VERIFIED (the authors' published counts and their linter config); paper itself VERIFIED (metadata + abstract)

- **Citation:** Uriel Ferreira Campos, Guilherme Smethurst, João Pedro Moraes, Rodrigo Bonifácio and Gustavo Pinto, _Mining Rule Violations in JavaScript Code Snippets_, MSR 2019, pp. 195–199, https://doi.org/10.1109/MSR.2019.00039 . Dataset: https://doi.org/10.5281/zenodo.2593818 (`numberOfViolationPerRule.csv`). Scripts and config: https://github.com/urielfcampos/linting-js-codesnippets
- **What it says:**
  - The readme gives "336 thousand files", one per Stack Overflow post with JavaScript in it. The per-rule file has 9,182,559 violations with a rule name. `eqeqeq` has 53,321, or 0.58%, ranked **20th of 133** (my ranking).
  - 16 of the 19 rules above it are about layout. The others are `no-undef` (719,679), `quotes`, which is style too, and `no-unused-vars` (67,816). Among the 157,578 violations the authors file under Best Practices, `eqeqeq` is about a third (33.8%), just behind `no-multi-spaces` (54,768), which is layout again.
  - `valid-typeof` had 127 reports and `use-isnan` 32.
  - **The config was the Standard preset**, `eslint-config-standard` 12, where the rule reads `"eqeqeq": ["error", "always", { "null": "ignore" }]`. So `x == null` was never counted.
- **Method:** ESLint 5.12 with the Standard preset over code blocks joined per post.
- **Caveat:** a count of reports, not of snippets with a report, so one long answer can weigh a lot. Fragments and old code. I couldn't get the paper's text; whether it discusses `eqeqeq` is unknown.
- **For the post:** among rules about what code does rather than how it looks, `eqeqeq` was third in the code people paste, and models learned from. Those 53,321 are the comparisons that could coerce, because the preset had already set `== null` aside.
- **Text:** `scratchpad/leq-lit/D/text/campos-perrule.txt`, `scratchpad/leq-lit/D/check/campos-rank.txt`, `scratchpad/leq-lit/D/text/campos-percat.txt`, `scratchpad/leq-lit/D/text/campos-readme.txt`, `scratchpad/leq-lit/D/text/campos-pkg.txt`, `scratchpad/leq-lit/D/text/standard12.txt`, `scratchpad/leq-lit/D/text/campos-msr.txt`

### 6.11 Two follow-up tools from the same authors go looking for JavaScript bugs, and neither treats `==` as one. TypeDevil reads `x == null` as a sign the author knew what they were doing. VERIFIED (authors' copies, full text)

- **Citation:** Liang Gong, Michael Pradel, Manu Sridharan and Koushik Sen, _DLint: Dynamically Checking Bad Coding Practices in JavaScript_, ISSTA 2015, pp. 94–105, https://doi.org/10.1145/2771783.2771809 . Michael Pradel, Parker Schuh and Koushik Sen, _TypeDevil: Dynamic Type Inconsistency Analysis for JavaScript_, ICSE 2015, pp. 314–324, https://doi.org/10.1109/ICSE.2015.51
- **What it says:**
  - TypeDevil warns when one variable or property holds inconsistent types at run time. To avoid false alarms it reads the code for what the programmer already expects. Table I lists the idioms: `x == null` and `x != null` inside a conditional mean `x` may be `undefined` or `null`. `x === null` means only that it may be `null`. The printed example, from Octane's crypto benchmark, is `if (a != null)` with the comment "belief: a may be undefined or null".
  - It also drops warnings about `null`, since "null occurs in JavaScript mostly because the programmer" "explicitly uses it". It doesn't drop `undefined`. In 16 of its 33 warnings the inconsistent types include `undefined`. At least 15 of the 33 "correspond to problematic code."
  - DLint's 28 runtime checkers include "Avoid comparing a function with a primitive" and one for joining a string with `undefined`. There's no checker for loose equality.
  - The comparison bug DLint prints is a **strict** one. On Craigslist: `document.body.style === "width:100\%"`, where "style is an object that coerces into a string" "that is meaningless to compare with". It's always false, and `eqeqeq` has nothing to say about it.
- **Method:** dynamic analysis of 200 web sites (DLint) and of benchmarks and web applications (TypeDevil).
- **Caveat:** both tools only see what runs. DLint leaves loose equality to JSHint, which already had a rule, so its absence isn't a verdict.
- **For the post:** a research tool built to find type bugs had to be taught that `== null` is deliberate. That's the linter's `null` exception, arrived at from the other side.
- **Text:** `scratchpad/leq-lit/D/text/typedevil.flow.txt`, `scratchpad/leq-lit/D/text/dlint.flow.txt`

### 6.12 Mutation testing doesn't measure this mistake. Stryker only ever negates a comparison, so it never turns `== null` into `=== null`. VERIFIED (StrykerJS source and docs; author's copy of the TSE paper)

- **Citation:** StrykerJS, `equality-operator-mutator.ts`, default branch, read 26 Dec 2026, and _Supported mutators_, https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/ . Shabnam Mirshokraie, Ali Mesbah and Karthik Pattabiraman, _Guided Mutation Testing for JavaScript Web Applications_, IEEE Transactions on Software Engineering 41(5), 2015, pp. 429–444, https://doi.org/10.1109/TSE.2014.2371458
- **What it says:**
  - In Stryker, `==` becomes `!=`, `===` becomes `!==`, and the reverse. Nothing swaps loose for strict. The docs' table lists the same four as EqualityNegation, InequalityNegation, StrictEqualityNegation and StrictInequalityNegation.
  - Mutandis, the research tool, does replace one relational operator with another, with all four equality operators in the list, so `==` to `===` is a possible mutant there. It also has an operator for this exact mix-up: "Replacing undefined with null. A common mistake is to check" "whether an object is null, when it is not defined."
  - The paper gives no result for either operator. Per application, jQuery's own tests scored over 90%, "However, even in this case, 9%" "of the non-equivalent mutants are not detected". SimpleCart scored 67.
- **Caveat:** Stryker's negation of `x == null` does show whether tests reach both sides of the check. It can't show whether any test passes `undefined`, since a `null` test alone kills the negated mutant.
- **For the post:** answers the question of whether tests would catch a wrong `=== null` with a method, not a number. A good Stryker score is compatible with never having tested `undefined`. Swapping the operator by hand and running the tests is the experiment nobody has published, and it's cheap to run on the corpus.
- **Text:** `scratchpad/leq-lit/D/text/stryker-eqop.txt`, `scratchpad/leq-lit/D/text/stryker-mutators.txt`, `scratchpad/leq-lit/D/text/mutandis-tse.flow.txt`

### 6.13 When a change alters behaviour, a project's own tests usually don't say so: they flagged 10 of 131 in one Python study. VERIFIED (arXiv version, full text); others VERIFIED (full text)

- **Citation:** Lars Gröninger, Beatriz Souza and Michael Pradel, _ChangeGuard: Validating Code Changes via Pairwise Learning-Guided Execution_, PACMSE 2(FSE), article FSE043, 2025, https://doi.org/10.1145/3715760 , read as arXiv:2410.16092v2
- **What it says:**
  - 224 commits to one function each in open-source Python projects, labelled by hand: 93 keep behaviour, 131 change it. Existing regression tests caught 10 of the 131, "a recall of 10/(10 + 29 + 92) = 7.6%". 92 of the 131 had no usable test result at all. Where the tests did run, they caught 10 of 39, about a quarter (my division).
  - The reasons: "existing tests do not cover the changed code," "the specific commit cannot be built correctly, or that there" "simply are no regression tests."
  - Rewrites by a model, asked to preserve behaviour: 87 of 187 by GPT-3.5 and 143 (54.4%) by GPT-4 were flagged as changing it. In samples of 30 from each, 21 and 16 really did.
  - The same section runs a rule-based tool, RIdiom, that rewrites Python into idioms: 5 of 165 rewrites flagged, one shown to be a bug in the tool.
- **Others that point the same way, briefly:**
  - Hejderup and Gousios (_Journal of Systems and Software_ 183, 2022, arXiv:2109.11921): simple faults put into dependencies of 262 Java projects. "tests can only detect 47% of direct and 35%" "of indirect artificial faults on average."
  - Rachatasumrit and Kim (ICSM 2012): in three Java projects, "only 22% of refactored methods and fields" "are tested by existing regression tests."
  - Dristi and Dwyer (arXiv:2602.15761v1, Feb 2026): six models refactoring benchmark functions gave 19–35% that weren't equivalent, and "about 21% of these non-equivalent refactorings remain undetected" by the benchmarks' tests.
- **Caveat:** none is about JavaScript, and none is about a linter's fix. The 7.6% counts commits with no test result as misses. Many of the 131 were meant to change behaviour, so a passing test isn't always a failure of the test.
- **For the post:** the closest evidence there is on whether anything notices. A `=== null` that should have been `== null` breaks only for `undefined`, so a test has to pass `undefined` to notice.
- **Text:** `scratchpad/leq-lit/D/text/changeguard.flow.txt`, `scratchpad/leq-lit/D/text/hejderup.flow.txt`, `scratchpad/leq-lit/D/text/refrt.flow.txt`, `scratchpad/leq-lit/D/text/llmrefactor.flow.txt`

### 6.14 The JavaScript code-smell studies don't list `==` among their smells, so nothing published links loose equality to later bugs. VERIFIED (JSNose paper and Saboury's thesis, full text); Johannes et al. VERIFIED (metadata + abstract)

- **Citation:** Amin Milani Fard and Ali Mesbah, _JSNose: Detecting JavaScript Code Smells_, SCAM 2013, read at https://people.ece.ubc.ca/amesbah/resources/papers/scam13.pdf . Amir Saboury, Pooya Musavi, Foutse Khomh and Giuliano Antoniol, _An Empirical Study of Code Smells in JavaScript Projects_, SANER 2017, pp. 294–305, https://doi.org/10.1109/SANER.2017.7884630 , read as Saboury's Polytechnique Montréal thesis. David Johannes, Foutse Khomh and Giuliano Antoniol, _A Large-Scale Empirical Study of Code Smells in JavaScript Projects_, Software Quality Journal 27(3), 2019, pp. 1271–1314, https://doi.org/10.1007/s11219-019-09442-9
- **What it says:**
  - JSNose has 13 smells, seven generic and six specific to JavaScript. None is a comparison.
  - Saboury's 12 are lengthy lines, chained methods, long parameter list, nested callbacks, variable re-assign, assignment in conditional statements, complex code, extra bind, this-assign, long methods, complex switch case and depth. Across 537 releases of five libraries, "files without code smells have hazard rates 65% lower" than files with them.
  - `==` comes up once, in the smell for `if (x = y)`. The thesis explains the operators as `==` "For comparing values." and `===` "For comparing both values and types.", with `username == "admin"` as an example of correct code.
- **Caveat:** absence from a smell list isn't evidence of safety. The Saboury detector was built on ESLint, which had `eqeqeq`, so leaving it out was a choice, but the text gives no reason.
- **For the post:** if someone says studies show `==` makes code buggier, these are the studies they'd mean, and none of them measured it.
- **Text:** `scratchpad/leq-lit/D/text/jsnose.flow.txt`, `scratchpad/leq-lit/D/text/saboury-thesis.flow.txt`, `scratchpad/leq-lit/D/text/johannes-oa.txt`

### 6.15 Rollbar's list of the ten most common JavaScript errors in production starts with three ways to touch `undefined` or `null`. No entry is a comparison. VERIFIED (the post); Vendor (Rollbar)

- **Citation:** Rollbar, _Top 10 JavaScript errors from 1000+ projects (and how to avoid them)_, https://rollbar.com/blog/top-10-javascript-errors-from-1000-projects-and-how-to-avoid-them/ , first published 24 Jan 2018, marked "Last modified Sep 01, 2026", read 26 Dec 2026
- **What it says:**
  - First: "Uncaught TypeError: Cannot read property". Second and third are Safari's versions, for `undefined` and for `null`. The summary: "It turns out a lot of these are null or undefined errors."
  - They "ranked errors by the number of projects experiencing them", not by how often each one happened. No counts are given.
  - Its section on the third says "null and undefined are not the same, which is why" "we see two different error messages".
- **Caveat:** a vendor's own customers, no numbers, and probably 2018 data under a 2026 date: the text still talks about React's `componentWillMount` and Internet Explorer. A wrong comparison throws nothing, so an error tracker can't see one. A `=== null` that lets `undefined` through can end as error number one, but the list can't say how often.
- **For the post:** the failure a missed `undefined` leads to is the most widespread crash on Rollbar's list. The failure `==` leads to isn't something it could record.
- **Text:** `scratchpad/leq-lit/D/text/rollbar.txt`

### 6.16 In TypeScript projects, crashes of any kind were 1.2% of 633 reported bugs. Type errors, some of them about optional types, were 12.4%. VERIFIED (arXiv v1, full text)

- **Citation:** TianYi Tang, Saba Alimadadi and Nick Sumner, _From Logic to Toolchains: An Empirical Study of Bugs in the TypeScript Ecosystem_, MSR 2026, arXiv:2601.21186v1, 29 Jan 2026
- **What it says:**
  - 633 bug reports from 16 repositories, each with at least 1,000 stars, sorted into 11 categories. Tooling and configuration 27.8%, API misuse 14.5%, UI 12.5%, type errors 12.4%, logic errors 9.7%, runtime exceptions 1.2%.
  - "Runtime Exceptions (1.2%) and Error Handling (0.8%) are comparatively rare, indicating" "that TypeScript's typing and defensive idioms (e.g., optional chaining, null" "guards) effectively prevent many crash-inducing issues."
  - Type errors include "nullability errors from mismanaged optional types", with no separate count. No category mentions equality or coercion.
  - How many projects have the check on: of 4,215 public TypeScript repositories, 3,594 (85.2%) set `strict` (Zandonotto et al., _Journal of Software Engineering Research and Development_ 14:12, 2026, https://doi.org/10.5753/jserd.2026.5985). That paper's quality scores come from **SonarQube**, so only this configuration count is used here.
- **Caveat:** bugs that were reported, in popular projects. The claim that types and idioms are the reason is the authors' reading, not something they tested.
- **For the post:** a counterweight to 6.8 and 6.9. With strict types most missing-value crashes are caught early. What types don't catch is a comparison with `null` that's legal and wrong.
- **Text:** `scratchpad/leq-lit/D/text/tsbugs-msr26.flow.txt`, `scratchpad/leq-lit/D/text/jserd.flow.txt`

### 6.17 Nobody has measured whether programmers can predict what `==` does. Negative finding

- **Searched (26 Dec 2026):** OpenAlex for JavaScript with misconceptions, with equality or coercion, and with type coercion and comprehension; three web searches for controlled studies of predicting `==`; the citation list of Pradel and Sen for comprehension studies.
- **Read and found nothing on equality:**
  - Progmiscon.org's JavaScript list (Università della Svizzera italiana) has six misconceptions: AssignmentCopiesObject, ClassDefinesType, ConstReferenceImpliesImmutability, NoAtomicExpression, NullIsObject and ThisAssignable. NullIsObject is about `typeof null`. None is about `==`.
  - Preston Tunnell Wilson, Justin Pombrio and Shriram Krishnamurthi, _Can We Crowdsource Language Design?_ (Onward! 2017), asked what programs should print, including coercing a value to a boolean. There's no question about comparing two types.
  - Pradel and Sen say it in passing (6.4) and don't test it.
- **What does exist:** opinion. In Tómasdóttir's survey (6.5) developers said the rule matters. Nobody asked what `[] == false` gives.
- **For the post:** say plainly that the claim that nobody understands `==` is folklore with one good anecdote (6.4), not a finding.
- **Text:** `scratchpad/leq-lit/D/text/progmiscon.txt`, `scratchpad/leq-lit/D/text/crowdsource.flow.txt`, `scratchpad/leq-lit/D/text/oa-misc1.txt`, `scratchpad/leq-lit/D/text/oa-misc2.txt`, `scratchpad/leq-lit/D/text/oa-misc3.txt`

### 6.18 Nobody has counted how often JavaScript code checks for `null`, `undefined` or both, or how often it picks wrong. Negative finding

- **Searched (26 Dec 2026):** web searches for studies of null and undefined usage, optional chaining and nullish coalescing on GitHub, and `== null` prevalence. They returned the two TC39 proposals, Bogner and Merkel (MSR 2022, TypeScript against JavaScript, whose smells come from **SonarQube** and don't mention equality) and 6.16. Also checked the text of the bug studies above for a rate.
- **The nearest numbers are partial:** Hanam et al. have change types in both directions (6.6), 3 too loose and 1 too strict. BugsJS has 2 of 453 bugs labelled as a mix-up of the operators (6.7), and none of its 453 fixes was for a `=== null` that missed `undefined`. Gao et al. say 22 of 400 bugs needed strict null checks, without splitting `null` from `undefined` (6.9).
- **For the post:** whether more bugs come from `==` or from a `=== null` that misses `undefined` is open. Both show up in the samples and both are rare, a handful in a few hundred bugs. Don't claim a winner.
- **Text:** `scratchpad/leq-lit/D/text/bogner-merkel.flow.txt`, `scratchpad/leq-lit/D/check/bugsjs-equality.txt`

## 7. Incidents

Twenty entries, covering 31 cases, in four groups. All sources were read on 26 December 2026. This is a hand-picked set of readable cases with primary sources. It says what can go wrong in each direction. It doesn't say how often, and the group sizes aren't a comparison.

| Group | Entries | Cases |
| --- | --- | --- |
| A coercing `==` | 7.1 to 7.5 | 10: three type coercions, four loose null checks, three of the same bug without `==` |
| A strict check that missed the other empty value | 7.6 to 7.9 | 7 |
| Changing `==` to `===` | 7.10 to 7.15 | 8: six conversions, two related strict checks |
| Security advisories | 7.16 to 7.20 | 6: two loose, four strict |

What each linter and type check says about these lines comes from one local run (`scratchpad/leq-lit/E/text/check-lint.txt`, `scratchpad/leq-lit/E/text/check-unnecessary.txt`): Oxlint 1.99.0, Biome 2.6.12, TypeScript 6.0.3, and typescript-eslint 8.77.0 on ESLint 10.17.0. **My check (local run).** It ran on TypeScript copies of the lines, not on the projects.

Covered elsewhere, so not repeated here: eslint/eslint#4578 (4.4), Node #2392 (3.9), Facebook's `?.` codemod (2.10), the users on microsoft/TypeScript#11920 and #14764 (2.3), and PHP's magic hashes and the WordPress cookie (5.2).

### Bugs caused by a coercing `==`

Five entries, ten cases. Found by searching issues and pull requests in named repositories (React, Vue, Preact, jQuery, Node.js, TanStack Query, Zod, tRPC, Supabase and others), and by a script that read the diffs of merged pull requests and kept the ones that changed a loose operator to a strict one. The search can't see a bug that was fixed without naming the operator, and nearly all the pull requests with a loose operator in the title were cleanups that describe no bug. The last three cases have no `==` in them. They're here because they merge `null` and `undefined` the same way.

### 7.1 React's input code compared loosely twice: `2 == "2."` let a dot into a locked field, and `"" == 0` kept a zero on screen. VERIFIED (issues, pull requests, diffs)

- **Citation:** React issue #9561, _Controlled input allows dot_, 29 April 2017, https://github.com/react/react/issues/9561. Fixed by #9584, _Remove loose check on non-number controlled inputs. Fix trailing dot issue._, merged 3 May 2017. Follow-up #9806, merged 30 May 2017. Issue #9884, 7 June 2017, fixed by #9714, merged 9 June 2017.
- **What it says:**
  - What the user saw: a text field with `value={2}` and no change handler still let a person type `2.`. A string value didn't have the problem.
  - Before: `} else if (value != node.value) {`, under an `eslint-disable-next-line` comment. After: `} else if (node.value !== value) {`.
  - How the wrong value arrived: the prop was a number and the DOM always holds a string. A commenter, ndresx, found the line: it "gets skipped because of value `2` equals `'2.'`."
  - Why it was there: nhunzaker had added the loose check for number inputs and left it on the rest. "I believe this was a relic of dealing with edge cases on number inputs."
  - How long: #7359, which added it, was merged on 27 March 2017, and 15.5.0 came out on 7 April. The fix was merged on 3 May and shipped in 15.6.0 on 13 June 2017.
  - The strict version was wrong too. `node.value !== value` is always true when the prop is a number, so React rewrote the field on every render. Hypnosphi asked in review: "shouldn't this be `node.value !== '' + value` to prevent unnecessary updates". #9806 made that change 27 days after the first fix.
  - The second bug: a number input starting at `0` didn't clear when its value became `""`. The code compared `value != valueAsNumber`, where `valueAsNumber` was `parseFloat(node.value, 10) || 0`, and `"" != 0` is false. The reporter, brendon-codes, guessed that React "thinks that 0 is the same as ''".
- **Caveat:** React still compares loosely for number inputs on purpose. #11751 (4 December 2017) left `node.value != value` in place with a disable comment and added a separate test for `0` against an empty string.
- **Types and tests:** The first fix updated existing tests, so some had expected the loose behaviour. A manual test page caught the first version of the fix, which moved the cursor to the end of the field. I didn't check whether React's Flow types covered that file. In TypeScript, comparing a number with a string is error TS2367, for `!=` and `!==` alike.
- **Would `eqeqeq` have reported the old line?** Yes, in any mode. It had been silenced on that exact line.
- **For the post:** A readable example, because the fix took two steps. `===` alone swapped one bug for another. Converting both sides to a string first is what worked.
- **Text:** `scratchpad/leq-lit/E/gh/react-9561.json`, `scratchpad/leq-lit/E/gh/react-9561-c.json`, `scratchpad/leq-lit/E/gh/react-pr-9584.json`, `scratchpad/leq-lit/E/gh/react-pr-9584-c.json`, `scratchpad/leq-lit/E/gh/react-pr-9584-rc.json`, `scratchpad/leq-lit/E/gh/react-pr-9584-files.json`, `scratchpad/leq-lit/E/gh/react-9806.json`, `scratchpad/leq-lit/E/gh/react-9806-files.json`, `scratchpad/leq-lit/E/gh/react-7359.json`, `scratchpad/leq-lit/E/gh/react-9884.json`, `scratchpad/leq-lit/E/gh/react-9884-c.json`, `scratchpad/leq-lit/E/gh/react-9714-files.json`, `scratchpad/leq-lit/E/gh/react-pr-11751-files.json`, `scratchpad/leq-lit/E/gh/react-rel-v15.6.0.json`

### 7.2 Vue's `looseEqual` picked the wrong option because `"" == 0`, and the stricter fix unchecked people's checkboxes. VERIFIED (issues, pull request, commit, release notes)

- **Citation:** Vue issue #4514, 19 December 2016, https://github.com/vuejs/vue/issues/4514. Fixed by #4528, merged 21 December 2016. Regression #4586, _Checkbox is not checked when binded value is 1_, 27 December 2016, fixed by commit `4d9de6a2e3`.
- **What it says:**
  - What the user saw: a select with one option valued `''` and one valued `0` sometimes kept the old choice.
  - Before: `return a == b || (` followed by a JSON comparison for objects, inside `/* eslint-disable eqeqeq */`. After: `return String(a) === String(b)` for primitives.
  - defcc, who wrote the fix, gave the reason: "We need strict equality for primitive type, e.g., '0' is equal to false."
  - The fix shipped in 2.1.7 on 24 December 2016. Three days later a checkbox bound to `1` stopped being checked. "In versions 2.1.6 and below is working as expected." The old code relied on `1 == true`, and `String(1)` isn't `String(true)`.
  - The repair stopped using the helper for a checkbox with no `true-value`, and tested the value itself. It shipped in 2.1.8 on 28 December, four days after 2.1.7.
- **Caveat:** The first issue's title is hard to follow, and one commenter couldn't reproduce it at first.
- **Types and tests:** The arguments are typed `mixed`, so a type check has nothing to say. Existing tests didn't stop either change. The first fix added tests for the select, radio and checkbox. The repair commit changes no test file.
- **Would `eqeqeq` have reported the old line?** Yes, in any mode, but it was turned off for the function by hand. It would not have reported the second bug.
- **For the post:** The same operator was a bug for a select and a feature for a checkbox, in one function. This is the case for reading each comparison rather than converting them in bulk.
- **Text:** `scratchpad/leq-lit/E/gh/vue-4514.json`, `scratchpad/leq-lit/E/gh/vue-4528.json`, `scratchpad/leq-lit/E/gh/vue-4528-c.json`, `scratchpad/leq-lit/E/gh/vue-4528-rc.json`, `scratchpad/leq-lit/E/gh/vue-4528-files.json`, `scratchpad/leq-lit/E/gh/vue-4586.json`, `scratchpad/leq-lit/E/gh/c-vue-4586.json`, `scratchpad/leq-lit/E/gh/vue-rel-v2.1.7.json`, `scratchpad/leq-lit/E/gh/vue-rel-v2.1.8.json`, `scratchpad/leq-lit/E/text/check-node.txt`

### 7.3 `!= null` threw away a cached `null` in TanStack Query, and `== null` broke a web standard in Node. VERIFIED (issues and diffs)

- **Citation:** TanStack Query issue #9658, _[persist-client-core] Query data of value "null" is not restored_, 16 September 2025, https://github.com/TanStack/query/issues/9658, fixed by #9747, merged 10 October 2025. Node.js issue #63559, 25 May 2026, https://github.com/nodejs/node/issues/63559, fixed by #63782, landed 9 June 2026.
- **What it says:**
  - TanStack Query: `if (restoredData != null) {` became `if (restoredData !== undefined) {`. A query whose saved answer was `null` was treated as having no saved answer. The reporter: "null is a valid return value for a queryFn". The fix's summary, written by a bot, mentions "preventing unnecessary refetches."
  - Node: `if (init == null) {` became `if (init === undefined) {`. `new URLSearchParams(null).toString()` gave an empty string. The standard, Chrome and Deno give `null=`.
- **Caveat:** Both effects are small. The Node change also touched a second line, because `typeof null` is `'object'`.
- **Types and tests:** TanStack Query is TypeScript, and the check is legal there. That fix has no test. Node's fix changed a test of the constructor. The Node issue came from someone comparing it with other runtimes, and the TanStack one from someone reading the source.
- **Would `eqeqeq` have reported the old line?** Yes in `always` mode, for both, and so would `no-eq-null`. Not in `smart` mode, and Biome's default would not. A report still wouldn't have said which of the two values was meant.
- **For the post:** The everyday form of 7.18. In a cache, a saved answer of nothing and no saved answer are different, and `!= null` can't tell them apart.
- **Text:** `scratchpad/leq-lit/E/gh/tsq-9658.json`, `scratchpad/leq-lit/E/gh/tsq-9747.json`, `scratchpad/leq-lit/E/gh/tsq-9747-files.json`, `scratchpad/leq-lit/E/gh/node-63559.json`, `scratchpad/leq-lit/E/gh/node-63782.json`, `scratchpad/leq-lit/E/gh/node-63782-files.json`

### 7.4 React treats `null` and `undefined` the same for the DOM, and had to stop for custom elements and keys. VERIFIED (pull requests and diffs)

- **Citation:** React #28716, _Differentiate null and undefined in Custom Elements - removing sets to undefined_, merged 2 April 2024, https://github.com/facebook/react/pull/28716. React #2388, _Support but warn on key={null}_, merged 21 October 2014, and #2505, _Stop treating key={null} as an unspecified key_, merged 15 November 2014, https://github.com/facebook/react/pull/2505.
- **What it says:**
  - Custom elements: `if (propValue == null) {` became `if (propValue === undefined) {`. sebmarkbage gives the default first: "In React DOM, in general, we don't differentiate between `null` and `undefined`". For custom elements, "Switching between `undefined` and `null` as an explicit value should therefore be respected."
  - Keys: React 0.12 changed what `key={null}` means, and an app lost list items, because two `null` keys both became the string `null`. React loosened the check to `config.key == null` for one release, with a warning. Then it went back to `config.key === undefined`.
- **Caveat:** These are design decisions more than bugs. The first has no linked issue.
- **Types and tests:** Both changes updated tests. The key change was found when an app upgraded and lost items.
- **Would `eqeqeq` have reported the old line?** Yes in `always` mode, for the two `== null` lines. Either operator is right, depending on what `null` is supposed to mean.
- **For the post:** Good for a line that a codebase has to decide what `null` means before a lint rule can help.
- **Text:** `scratchpad/leq-lit/E/gh/react-28716.json`, `scratchpad/leq-lit/E/gh/react-28716-files.json`, `scratchpad/leq-lit/E/gh/react-2386.json`, `scratchpad/leq-lit/E/gh/react-2388.json`, `scratchpad/leq-lit/E/gh/react-2388-files.json`, `scratchpad/leq-lit/E/gh/react-2505.json`, `scratchpad/leq-lit/E/gh/react-2505-files.json`

### 7.5 The same mistake without `==`: Supabase, Zod and tRPC each treated `null` as nothing. VERIFIED (commits and diffs); Vendor (Supabase)

- **Citation:** Supabase #44331, commit `a1abc2d00f`, 30 March 2026, https://github.com/supabase/supabase/commit/a1abc2d00fb39a730fd0a25bacfc5023850046c8. Zod, _Fix z.void() to reject null_, commit `666a8813ff`, 1 August 2021, https://github.com/colinhacks/zod/commit/666a8813ffa71cf4f80c404903b2c673207e81b4. tRPC #8145, _fix(react-query): keep a null subscription input on the wire_, merged 21 November 2026, https://github.com/trpc/trpc/pull/8145.
- **What it says:**
  - Supabase: choosing "Set to NULL" for a column with a default value did nothing, and the row was saved with the default. "This stems from a legacy logic in the Table Editor" where `null` meant no input. Now `undefined` means no input and `null` is a value. The code already had a comment admitting the problem.
  - Zod: `z.void()` accepted `null`, but TypeScript's `void` doesn't. The check named both values with `!==`. The fix kept only `parsedType !== ZodParsedType.undefined`.
  - tRPC: `input ?? undefined` became `input`. A valid `null` was dropped, and the server answered `BAD_REQUEST`.
- **Caveat:** The tRPC pull request names an AI model as its author's tool.
- **Types and tests:** All three are TypeScript, which accepts the old lines. Zod's own test expected the wrong answer: it called `v.parse(null)` and wanted it to pass. Supabase had tests for the helper, and the fix changed them. tRPC's fix added one.
- **Would `eqeqeq` have reported the old line?** No. There is no loose operator in Zod's or tRPC's old code, and in Supabase the problem was in a helper that dropped `null` values.
- **For the post:** Banning `==` doesn't remove this bug. `??`, `?.` and a spelled-out pair of strict checks merge `null` and `undefined` in the same way.
- **Text:** `scratchpad/leq-lit/E/gh/c-supa-table.json`, `scratchpad/leq-lit/E/gh/supa-43548.json`, `scratchpad/leq-lit/E/gh/c-zod-void.json`, `scratchpad/leq-lit/E/gh/trpc-8145.json`, `scratchpad/leq-lit/E/gh/trpc-8145-files.json`

### Bugs caused by `=== null` or `!== null` missing `undefined`, and the reverse

Four entries, seven cases. Found with the same script, looking for pull requests that swapped a one-sided strict check for one that takes both values. The search needs `null` or `undefined` in the title or description, so it can't see fixes titled only by the crash.

### 7.6 Supabase checked for `undefined`, got `null`, and crashed the column editor. VERIFIED (commit and diff); Vendor (Supabase)

- **Citation:** Supabase, _fix(column editor): cannot read properties of null_, #39244, commit `faa5066bdb`, 3 October 2025, https://github.com/supabase/supabase/commit/faa5066bdb6703b4fc3489b1e073f8a11bed3804.
- **What it says:**
  - Before: `{table !== undefined && (`. After: `{table != undefined && (`.
  - How the wrong value arrived: the type allowed `undefined`, and the running code sent `null`. "Another instance of types not matching reality, we have a check for undefined," "but this is sometimes coming out null."
  - How long: the line was written on 4 March 2024 in #21683, 578 days before the fix.
- **Caveat:** The pull request doesn't say how it was found or how many people hit it.
- **Types and tests:** TypeScript was in place and accepted the old line, because the type is wrong. The fix has no test.
- **Would `eqeqeq` have reported the old line?** No. It reports the fix: `eqeqeq` flags `!= undefined` in `always` and in `smart` mode, and so does Biome by default. Written as `!== undefined && !== null` it passes `eqeqeq`, but typescript-eslint's `no-unnecessary-condition` says of the `null` half: "Unnecessary conditional, the types have no overlap."
- **For the post:** One character fixes it, and each linter I ran objects to that character. Written `!= null`, the same fix passes `smart` mode and Biome's default.
- **Text:** `scratchpad/leq-lit/E/gh/c-supa-39244.json`, `scratchpad/leq-lit/E/gh/c-supa-21683.json`, `scratchpad/leq-lit/E/text/check-lint.txt`, `scratchpad/leq-lit/E/text/check-unnecessary.txt`

### 7.7 A Node.js refactor turned a falsy check into `!== undefined`, and options set to `null` broke for up to 13 months. VERIFIED (issue, both pull requests, commit)

- **Citation:** Node.js issue #36292, _tls.connect() options ciphers no longer accept null as a valid value in node v15.3.0_, 27 November 2020, https://github.com/nodejs/node/issues/36292. Cause: #35665, commit `35274cbddf`. Fixes: #36318 (2 December 2020) and #41170, _tls: permit null as a pfx value_ (27 December 2021).
- **What it says:**
  - What the user saw: an HTTPS request with `ciphers: null` had worked, and now threw. Later, `pfx: null` gave "Error: Unable to load PFX certificate".
  - Before: `if (options.ciphers && typeof options.ciphers !== 'string') {`. After the refactor: `if (ciphers !== undefined)`. First fix: `if (ciphers != null)`.
  - How the wrong value arrived: libraries set unused options to `null`. The issue names an Elasticsearch client, and later comments name node-apn.
  - How it was found: Trott ran a bisect. The first fix covered one option. While it was in review, a commenter listed four more, and those waited until December 2021. CallMeLaNN wrote then: "This is the only thing left before I can switch to latest LTS".
  - The review argued about style. mscdex wanted `pfx !== undefined && pfx !== null`: "This would make it look like less of a mistake". mcollina: "I prefer this pattern as well." aduh95: "I quite like `!= null` pattern, especially since optional chaining" "and null coalescing are a thing". The spelled-out form won, and the first fix was rewritten to match.
- **Caveat:** The original line was a truthiness check, not `==`. This is a case of a strict check that was too narrow, not of `==` being converted.
- **Types and tests:** Plain JavaScript, so no types. Tests existed and missed it. panva called the last fix "a restoration of previous behaviour we missed to have test covered". Both fixes added tests.
- **Would `eqeqeq` have reported the old line?** No. `!== undefined` is what it asks for. Node adopted the rule in `smart` mode in 2017, which allows the first fix.
- **For the post:** Quote the review. Experienced maintainers disagree about `!= null` for one reason: it can look like a slip.
- **Text:** `scratchpad/leq-lit/E/gh/node-36292.json`, `scratchpad/leq-lit/E/gh/node-36292-c.json`, `scratchpad/leq-lit/E/gh/node-commit-35274.json`, `scratchpad/leq-lit/E/gh/node-36318-files.json`, `scratchpad/leq-lit/E/gh/node-41170-c.json`, `scratchpad/leq-lit/E/gh/node-12446-files.json`, `scratchpad/leq-lit/E/gh/node-41170-rc.json`, `scratchpad/leq-lit/E/gh/node-41170-files.json`

### 7.8 Material UI swapped `=== null` for `=== undefined`, and a snackbar meant to stay open closed at once. VERIFIED (issue, both diffs)

- **Citation:** Material UI issue #9089, _[Snackbar] autoHideDuration doesn't treat null like the docs say_, 10 November 2017, https://github.com/mui/material-ui/issues/9089. Cause: #8448. Fix: #9094, merged 10 November 2017.
- **What it says:**
  - What the user saw: with `autoHideDuration={null}`, which the docs say keeps it open, the close callback "is triggered immediately as if the value is 0".
  - Originally `this.props.autoHideDuration === null`. #8448 changed three such checks to `undefined`. The fix changed all three to `== null` or `!= null`.
  - How the wrong value arrived: straight from the documentation. `null` got past the check and went to `setTimeout`, which treats it as zero. **My check (local run):** in Node 24.14.1, `setTimeout(fn, null)` fires at once.
  - oliviertassinari on the first change: "I can't remember the motivation for such change."
  - The fix shipped in 1.0.0-beta.21 on 13 November 2017.
- **Caveat:** A beta. #8448 was about a different component option, so this was a side effect.
- **Types and tests:** Plain JavaScript. No test covered `null`, and the fix added one. The TypeScript definitions disagreed with the docs for years: in 2019 a user still got "Type null is not assignable to type number".
- **Would `eqeqeq` have reported the old line?** No. In `always` mode it reports only the version that works.
- **For the post:** Both strict versions were wrong for somebody. Each fixed one empty value and broke the other.
- **Text:** `scratchpad/leq-lit/E/gh/mui-9089.json`, `scratchpad/leq-lit/E/gh/mui-9089-c.json`, `scratchpad/leq-lit/E/gh/mui-8448-files.json`, `scratchpad/leq-lit/E/gh/mui-9094-files.json`, `scratchpad/leq-lit/E/text/check-node.txt`

### 7.9 The same one-line repair, four more times, in React and Next.js. VERIFIED (pull requests and diffs); Vendor (Vercel) for Next.js

- **Citation:** React #20010, _Fix bad null check in DevTools highlight code_, 13 October 2020, https://github.com/facebook/react/pull/20010. React #24077, merged 12 March 2022. React #30968, merged 16 September 2024. Next.js #20981, _Allow `undefined` body sent to `sendData()`_, merged 26 January 2021, https://github.com/vercel/next.js/pull/20981.
- **What it says:**
  - React DevTools: `if (renderer !== null) {` became `if (renderer != null) {`. The error was "Cannot read property 'findNativeNodesForFiberID' of undefined". The author's whole explanation: "The null check was bad."
  - React server rendering: `if (selectedValue !== null) {` became `if (selectedValue != null) {`. sebmarkbage wrote "I treated undefined as providing a value", and "The type of `selectedValue` is a lie."
  - React DevTools again: `if (getCurrentFiber === undefined) {` became `if (getCurrentFiber == null) {`, because React 18's production build passes `null`.
  - Next.js: `res.json(undefined)` threw "TypeError: argument entity is required". `if (body === null) {` became `if (body === null || body === undefined) {`.
- **Caveat:** None of the four says how many people were affected.
- **Types and tests:** React uses Flow and Next.js uses TypeScript. Two of the four descriptions say the type was wrong or incomplete: #24077 says so directly, and #30968 changes the type along with the check. In Next.js the value was typed `any`. #24077 and the Next.js fix changed tests. The two DevTools fixes didn't.
- **Would `eqeqeq` have reported the old line?** No, for all four.
- **For the post:** The direction varies. Two checked for `null` and got `undefined`, one checked for `undefined` and got `null`, and one checked for `null` in a public API that people call with `undefined`. Three of the four were fixed with `== null` or `!= null`.
- **Text:** `scratchpad/leq-lit/E/gh/react-20010.json`, `scratchpad/leq-lit/E/gh/react-20010-files.json`, `scratchpad/leq-lit/E/gh/react-24077.json`, `scratchpad/leq-lit/E/gh/react-24077-c.json`, `scratchpad/leq-lit/E/gh/react-24077-rc.json`, `scratchpad/leq-lit/E/gh/react-24077-files.json`, `scratchpad/leq-lit/E/gh/react-30968.json`, `scratchpad/leq-lit/E/gh/react-30968-files.json`, `scratchpad/leq-lit/E/gh/next-20981.json`, `scratchpad/leq-lit/E/gh/next-20981-files.json`

### Bugs caused by changing `==` to `===`

Six entries, eight cases. Found with commit searches across GitHub for reverts and repairs, such as _restore loose equality_ and _revert eqeqeq_. That finds only breakage somebody noticed, traced and described. Most hits were small projects. A conversion that broke something and was quietly fixed, or never noticed, doesn't show up. In the last two cases nobody converted an operator: a strict check had to become loose, or a strict check was added in front of a loose one.

### 7.10 A seven-file `===` cleanup broke MIDI import in Music Blocks for 66 days. VERIFIED (both pull requests and diffs)

- **Citation:** Sugar Labs Music Blocks #7614, _fix: replace non-null loose equality with strict equality across 7 files_, merged 1 July 2026, https://github.com/sugarlabs/musicblocks/pull/7614. Repaired by #8506, _fix(midi): compare numeric indices when linking imported blocks_, merged 5 September 2026, https://github.com/sugarlabs/musicblocks/pull/8506.
- **What it says:**
  - The cleanup said: "No functional changes expected". "Change is mechanical and does not alter application behavior".
  - Before: `const first = na == 0;`. After: `const first = na === 0;`. The loop around it is `for (const na in notes)`.
  - How it broke: `for...in` gives string keys, so `na` is `"0"`. All four comparisons of this kind became false every time.
  - What the user saw: imported notes were wired to the wrong blocks and piled up at position `0,0`.
  - Who found it: kunalKumar-13, who wrote: "This is a regression from #7614". "Nothing caught it because the MIDI tests" "assert block counts and note values, never the connection graph."
  - The repair changed the loops to `for (let i = 0; ...)` and left `===` alone. On a three-track test file there were 11 broken links before and none after.
  - The author of the cleanup had been careful: `== null` checks were left as they were on purpose. The break was in the comparisons that looked safe.
- **Caveat:** An educational project (972 stars). I found no report from a user, only the repair.
- **Types and tests:** Tests were in place and passed. They counted blocks and didn't look at how they were joined. The repair added three. The file is plain JavaScript. **My check (local run):** TypeScript reports `na == 0` and `na === 0` alike, as TS2367, because a `for...in` key is a string.
- **Would `eqeqeq` have reported the old line?** Yes, the old `==` lines, and that is what prompted the change. It says nothing about the broken `===` lines.
- **For the post:** Readable and dated. The bug is in the kind of comparison people convert without looking.
- **Text:** `scratchpad/leq-lit/E/gh/p-musicblocks.json`, `scratchpad/leq-lit/E/gh/p-musicblocks-files.json`, `scratchpad/leq-lit/E/gh/mb-8506.json`, `scratchpad/leq-lit/E/gh/mb-8506-files.json`, `scratchpad/leq-lit/E/text/check-lint.txt`, `scratchpad/leq-lit/E/text/check-node.txt`

### 7.11 Alaska Airlines' design system wrote `=== null` to satisfy two lint rules, and put `== null` back 11 hours later. VERIFIED (commits, the repo's own write-up, review comments); Vendor (Alaska Airlines)

- **Citation:** AlaskaAirlines/auro-formkit #1387, _Fix select svelte remount_, commits `eabf306fab` and `4efba20453`, both 18 March 2026, merged 24 March 2026, https://github.com/AlaskaAirlines/auro-formkit/pull/1387.
- **What it says:**
  - What was broken: a select lost its value when Svelte or React removed it and added it back.
  - Committed first: `this.key === null`. Then: `this.key == null`, with `// eslint-disable-line eqeqeq, no-eq-null`.
  - How the wrong value arrived: `getAttribute` returns `null`, but the component's property starts as `undefined`. The strict check saw only one of them.
  - The repo's write-up says the check was changed "to satisfy the `eqeqeq` and `no-eq-null` rules". It ends: "This broke the remount fix."
  - Then the review. sun-mota asked: "Did you want `this.key === null`?" rmenner answered: "We need it to be `==` in this case."
- **Caveat:** It all happened inside one pull request, so no release had the bug. The write-up says the line changed from `== null`. The committed history shows `=== undefined` before it, so the `== null` version was probably never committed.
- **Types and tests:** Plain JavaScript. The framework tests caught it, but only later: they "passed on the same session but failed after a branch switch and rebuild."
- **Would `eqeqeq` have reported the old line?** It caused the change. The shared config has `"eqeqeq": "error"` and `"no-eq-null": "error"`, and neither reports `=== null`.
- **For the post:** These are two rules Ultracite turns on for Oxlint and ESLint. The disable comment had a cost too: a reviewer still asked whether `==` was a slip.
- **Text:** `scratchpad/leq-lit/E/gh/c-auro-eabf306fab.json`, `scratchpad/leq-lit/E/gh/c-auro-up.json`, `scratchpad/leq-lit/E/gh/auro-1387.json`, `scratchpad/leq-lit/E/gh/auro-1387-rc.json`, `scratchpad/leq-lit/E/text/auro-eslint-config.txt`

### 7.12 `eqeqeq` in `smart` mode missed that a constant held `null`, and an app put back 99 operators. VERIFIED (three commits); ANECDOTAL as evidence

- **Citation:** denniske/aoe2companion, commits `994fc0296b` and `55f3568395` (28 July 2026) and `08620a363e`, _Revert eqeqeq conversions and turn the rule off_ (2 August 2026), https://github.com/denniske/aoe2companion/commit/08620a363e9a9d80f7540d0a595c2ad2e03d3257.
- **What it says:**
  - The line: `if (x == unitNone) {`, where `unitNone` is a constant set to `null`. Converted to `===`, it no longer matched `undefined`.
  - Why the exemption didn't help: "`smart` mode exempts the `null` literal but not a variable holding null". So the rule "flagged exactly the checks that were already correct."
  - What broke: the pickers stopped highlighting the empty choice, and the country select could throw when nothing was selected.
  - How it was found: in an audit of each comparison right after the conversion, 24 minutes later. Five days later the project restored all 99 operators and turned the rule off.
- **Caveat:** A small app (8 stars). The two later commits carry a Claude co-author line, so the explanations were written at least partly by an agent.
- **Types and tests:** TypeScript was in place and passed. The commits mention no test.
- **Would `eqeqeq` have reported the old line?** Yes, and the old line was right. **My check (local run):** Oxlint in `smart` mode and Biome by default both report `x == unitNone`, and both leave `x == null` alone.
- **For the post:** Ignoring `null` in the rule covers the literal only. A named constant that holds `null` still gets flagged, and converting it is the unsafe case.
- **Text:** `scratchpad/leq-lit/E/gh/c-aoe2.json`, `scratchpad/leq-lit/E/gh/c-aoe2-b.json`, `scratchpad/leq-lit/E/gh/c-aoe2-c.json`, `scratchpad/leq-lit/E/text/check-lint.txt`

### 7.13 Three small projects, one cleanup each: an environment variable, a table of IDs, and an interpreter. VERIFIED (commits and diffs); ANECDOTAL as evidence

- **Citation:** swayam03275/SkillsSphere-AI #1622, merged 19 June 2026, https://github.com/swayam03275/SkillsSphere-AI/pull/1622, repaired by commit `30248c73d3`. EPFL-CePro/CEREAL, commit `a853506c51`, 30 October 2026, https://github.com/EPFL-CePro/CEREAL/commit/a853506c5172b3c5be1daca35e0979ced504e595. Angriff36/Capsule-Pro, commit `91f87d4ed1`, 23 February 2026.
- **What it says:**
  - SkillsSphere: `secure: process.env.EMAIL_PORT == 465` became `=== 465`. Environment variables are strings, so `secure` was now false on every port. The pull request said it "Eliminates a JavaScript anti-pattern and potential type coercion bug". Thirty days later a commit called _fixed email error_ compared the parsed number instead: `secure: port === 465`.
  - CEREAL, an exam tool at EPFL: _restore loose-equality behaviour lost in the === conversion with eslint_. Empty spreadsheet cells had been caught by a loose null check. IDs were numbers on one side and strings on the other. The repair adds `value === undefined ||` and wraps both IDs in `Number()`.
  - Capsule-Pro: Biome's fix changed `return left == right;` to `===` inside an interpreter whose language defines `==` as loose. The repair says it "Fixes 10 failing conformance tests" and adds two `biome-ignore` comments.
- **Caveat:** Small projects with few or no stars. The Capsule-Pro commit was written with an agent. In SkillsSphere I infer the link between the change and the email error from the diff. The repair commit also adds timeouts and doesn't give a cause.
- **Types and tests:** SkillsSphere: plain JavaScript, no test in the change. In TypeScript, `== 465` and `=== 465` are both error TS2367 when the variable is typed as a string or `undefined`. CEREAL: TypeScript, and the conversion got through. Capsule-Pro: conformance tests caught it.
- **Would `eqeqeq` have reported the old line?** Yes, all the old `==` lines. It says nothing about the broken ones.
- **For the post:** `process.env.PORT == 465` is the example most readers will recognise. It works by accident, and `===` breaks it. The fix is to parse the number first.
- **Text:** `scratchpad/leq-lit/E/gh/sk-1622.json`, `scratchpad/leq-lit/E/gh/sk-1622-files.json`, `scratchpad/leq-lit/E/gh/c-sk-fix.json`, `scratchpad/leq-lit/E/gh/c-cereal.json`, `scratchpad/leq-lit/E/gh/c-capsule.json`, `scratchpad/leq-lit/E/text/check-lint.txt`

### 7.14 In old Internet Explorer and Edge, `===` between two documents could throw and `==` didn't. VERIFIED (issue, two pull requests)

- **Citation:** jQuery issue #4441, 29 July 2019, https://github.com/jquery/jquery/issues/4441. Fixed by #4471, merged 24 September 2019, and #5770, _Selector: Use loose document comparisons everywhere_, merged 30 March 2026.
- **What it says:**
  - What people saw: "Permission denied" errors in jQuery's own tests, at random.
  - mgol traced it to comparing documents across frames, "but only if one of the strict equality operators (`===` or `!==`) is used."
  - Before: `if ( doc === document || doc.nodeType !== 9 ) {`. After: `if ( doc == document || doc.nodeType !== 9 ) {`, with a comment and `// eslint-disable-next-line eqeqeq`.
  - #5770 found leftovers more than six years later.
- **Caveat:** A browser bug. The code comments name IE 11 and Edge 17 to 18. The crash was never reproduced reliably: "I can't really write a test for it".
- **Types and tests:** Plain JavaScript. jQuery's own browser tests found it.
- **Would `eqeqeq` have reported the old line?** No. It asks for the version that crashes, so each fix carries a disable comment.
- **For the post:** A curiosity: comparing two objects, `==` behaved differently from `===`. Skip it unless there's room.
- **Text:** `scratchpad/leq-lit/E/gh/jq-4441.json`, `scratchpad/leq-lit/E/gh/jq-4441-c.json`, `scratchpad/leq-lit/E/gh/jq-4471.json`, `scratchpad/leq-lit/E/gh/jq-4471-files.json`, `scratchpad/leq-lit/E/gh/jq-5770.json`, `scratchpad/leq-lit/E/gh/jq-5770-files.json`

### 7.15 Node's loose `deepEqual` lost `null == undefined` to a speed-up, and the fix now lets `null` match anything. VERIFIED (issues, pull requests, local reproduction)

- **Citation:** Node.js issue #61583, 30 January 2026, https://github.com/nodejs/node/issues/61583. Cause: #57619, landed 2 April 2025, in 22.16.0. Fix: #61587, landed 1 February 2026. New bug: #68434, 20 December 2026, still open, https://github.com/nodejs/node/issues/68434.
- **What it says:**
  - What the user saw: `assert.deepEqual([null], [undefined])` passed up to 22.15.0 and failed from 22.16.0. The docs promise `==` for primitive values.
  - The cause: a faster path for arrays with holes tested `a[i] !== undefined` before the loose comparison ran.
  - The fix added `(mode !== kLoose || b[i] !== null)` around the whole test, not only the `undefined` part. So when the second array holds `null`, the result of the real comparison is thrown away.
  - **My check (local run):** in Node 24.14.1, `assert.deepEqual([1], [null])` passes and `assert.deepEqual([null], [1])` throws. `deepStrictEqual` throws as it should.
- **Caveat:** The issue is six days old and nobody from Node had confirmed it in what I read. My run agrees with the report. The first release I found with the fix is 25.6.0, on 3 February 2026, then 24.14.0.
- **Types and tests:** Plain JavaScript. Node's own tests for this function missed both bugs. The February fix added cases to it.
- **Would `eqeqeq` have reported the old line?** No. Every line involved is strict.
- **For the post:** Useful for a line on tests: a loose assertion can pass on a wrong value. Prefer `deepStrictEqual`. Check whether #68434 has been fixed before publishing.
- **Text:** `scratchpad/leq-lit/E/gh/node-61583.json`, `scratchpad/leq-lit/E/gh/node-57619.json`, `scratchpad/leq-lit/E/gh/node-57619-c.json`, `scratchpad/leq-lit/E/gh/node-rel-22160.json`, `scratchpad/leq-lit/E/gh/node-61587-files.json`, `scratchpad/leq-lit/E/gh/node-68434.json`, `scratchpad/leq-lit/E/text/check-deepequal.txt`

### Security advisories

Five entries: the search itself (7.16) and four with six cases between them. Found by filtering advisory text for comparison operators and their names, so an advisory that doesn't describe the operator is invisible to it. Two cases are a loose comparison (7.17, 7.18) and four are a strict one that the wrong value walked past (7.19, 7.20).

### 7.16 A search of npm advisories, NVD and HackerOne found two JavaScript cases of a loose comparison. VERIFIED (my searches)

- **Citation:** GitHub Advisory Database, all reviewed npm advisories, pulled through the API on 26 December 2026. NVD, seven keyword searches. HackerOne, through a third-party index of disclosed reports, https://github.com/reddelexc/hackerone-reports.
- **What it says:**
  - GitHub: 8,454 reviewed npm advisories. 83 of them have text that matches a loose or strict comparison pattern. One is caused by a loose comparison in JavaScript: Preact (7.18). I also went through the 76 advisories filed under nine related weakness classes, such as CWE-697 and CWE-843, and found no other.
  - NVD: 87 different CVEs across the seven searches. Two are JavaScript loose comparisons: Preact and Tarkov Data Manager (7.17). 66 of the 87 descriptions mention PHP, WordPress or a plugin.
  - HackerOne: 15,316 rows in the index. Two titles name type juggling, and both are PHP projects (ExpressionEngine and Phabricator). None is JavaScript.
  - Strict comparisons turn up too. Three npm packages had one that an array walked past (7.20), and vm2 had one that `undefined` walked past (7.19).
- **Caveat:** Text searches miss advisories that don't describe the operator. The HackerOne index has titles, not report bodies. Tarkov Data Manager isn't an npm package, so it isn't in the first count.
- **For the post:** Most type-juggling advisories are PHP (see 5.2). Don't borrow them to argue about JavaScript, and don't read these counts as a rate.
- **Text:** `scratchpad/leq-lit/E/text/check-advisories.txt`, `scratchpad/leq-lit/E/text/check-nvd.txt`, `scratchpad/leq-lit/E/text/check-hackerone.txt`

### 7.17 One `==` in a login check let anyone in as admin, for almost four years. VERIFIED (advisory, both commits, local reproduction)

- **Citation:** the-hideout/tarkov-data-manager, _Authentication Bypass_, GHSA-r8w6-9xwg-6h73, CVE-2026-21854, published 3 January 2026, https://github.com/the-hideout/tarkov-data-manager/security/advisories/GHSA-r8w6-9xwg-6h73.
- **What it says:**
  - Before: `if (users[username] && users[username] == password) {`. After: `if (users[username] && users[username] === password) {`. The fix commit changes that one line.
  - How the wrong value arrived: `users` is a plain object. With the username `__proto__`, the lookup returns `Object.prototype`, which is truthy. "The loose equality `==` then coerces `Object.prototype` to the string `'[object Object]'`". Sending that string as the password logged in.
  - Reported by SUT0L, who read the code and included a working request. Rated critical, CVSS 9.8.
  - How long: the line was added in commit `09d3b1ac8` on 11 February 2022 and fixed on 2 January 2026, 1,421 days later.
  - **My check (local run):** Node 24.14.1. The old check accepts `__proto__` with `[object Object]`. The new one rejects it, and both accept the real password.
- **Caveat:** Two faults had to meet. The advisory also asks for `Object.hasOwn()`, and the fix didn't add it. This is a small project (24 stars). NVD's description gives the fix date as 2025, but the commit is from 2026.
- **Types and tests:** No types, and the fix has no test. I found no ESLint, Biome, Oxlint or TypeScript config in the repository's file list. TypeScript would have said nothing, since both sides would be typed as strings (checked in the local run).
- **Would `eqeqeq` have reported the old line?** Yes, in any mode, and Biome's `noDoubleEquals` would by default.
- **For the post:** A login bypass from one character, on a line the rule reports.
- **Text:** `scratchpad/leq-lit/E/gh/tarkov-adv.json`, `scratchpad/leq-lit/E/gh/c-tarkov.json`, `scratchpad/leq-lit/E/gh/c-tarkov-orig.json`, `scratchpad/leq-lit/E/gh/tarkov-tree.json`, `scratchpad/leq-lit/E/gh/nvd-CVE-2026-21854.json`, `scratchpad/leq-lit/E/text/check-node.txt`

### 7.18 Preact saved a few bytes by writing `!=` for `!==`, and removed its protection against injected HTML. VERIFIED (advisory, both pull requests, releases)

- **Citation:** Preact, _Preact has JSON VNode Injection issue_, GHSA-36hm-qxxp-pg3m, CVE-2026-22028, 7 January 2026, https://github.com/advisories/GHSA-36hm-qxxp-pg3m. Cause: #4723, _refactor: Golf down unnecessary strict equality checks_, merged 9 March 2025, https://github.com/preactjs/preact/pull/4723. Fix: #4985, merged 6 January 2026.
- **What it says:**
  - Before: `if (newVNode.constructor !== UNDEFINED) return NULL;`. After: `if (newVNode.constructor != UNDEFINED) return NULL;`. The comment above it reads "This to prevent JSON-injection."
  - How the wrong value arrived: JSON can carry `null` but not `undefined`. An object parsed from `{"constructor": null}` failed the strict test and passes the loose one, so Preact renders it as an element.
  - The author's description: "This always feels hideously dirty but most of these cases are" "an obvious & safe byte improvement". Two reviewers approved it.
  - How long: released in 10.26.5 on 6 April 2025, reported by YoungGeun Choi on 4 January 2026, fixed two days later in 10.26.10, 10.27.3 and 10.28.2. That is 275 days from release to fix.
  - The advisory: "The patch versions simply restore the previous strict equality checks".
  - **My check (local run):** in Node 24.14.1, for that parsed object `!= undefined` is false and `!== undefined` is true.
- **Caveat:** Preact rates it "Low to Medium". An app has to pass unchecked JSON straight into the page.
- **Types and tests:** Plain JavaScript with JSDoc types. Test coverage on the pull request read 99.61%, unchanged. The fix changed three source files and no test.
- **Would `eqeqeq` have reported the old line?** The old line was strict, so no. It would have reported the change: `eqeqeq` in `always` and in `smart` mode, and Biome's `noDoubleEquals` by default, because the right side is a variable. With the literal `null` there, only `always` or `no-eq-null` would have.
- **For the post:** `null` and `undefined` meant two different things here, a loose check merged them, and it became a CVE. It belongs next to any advice that `== null` is safe.
- **Text:** `scratchpad/leq-lit/E/gh/adv-preact.json`, `scratchpad/leq-lit/E/gh/preact-pr-4723.json`, `scratchpad/leq-lit/E/gh/preact-pr-4723-c.json`, `scratchpad/leq-lit/E/gh/preact-pr-4723-reviews.json`, `scratchpad/leq-lit/E/gh/preact-commit-4723.json`, `scratchpad/leq-lit/E/gh/preact-pr-4985.json`, `scratchpad/leq-lit/E/gh/preact-commit-4985.json`, `scratchpad/leq-lit/E/gh/preact-rel-10.26.5.json`, `scratchpad/leq-lit/E/gh/preact-rel-10.28.2.json`, `scratchpad/leq-lit/E/text/check-node.txt`, `scratchpad/leq-lit/E/text/check-lint.txt`

### 7.19 vm2 checked `=== false`, the option was missing instead, and sandboxed code could run commands on the host. VERIFIED (advisory)

- **Citation:** vm2, GHSA-m4wx-m65x-ghrr, CVE-2026-47137, published 29 May 2026, fixed in 3.11.4, https://github.com/advisories/GHSA-m4wx-m65x-ghrr.
- **What it says:**
  - The check: `if (options.nesting === true && options.require === false) {`. A few lines later: `const { require: requireOpts = false } = options;`.
  - How the wrong value arrived: leave `require` out and it is `undefined`, so the guard doesn't fire. The default then sets it to `false`, the case the check was there to block. The check "is trivially bypassed by omitting the `require` option entirely."
  - Reported by q1uf3ngONEKEY. The check was itself the patch for an earlier sandbox escape, CVE-2023-37903.
  - The guard that replaced it was bypassed too, with an array: `require: []` (GHSA-8hr7-r645-pc6w, published 1 October 2026).
- **Caveat:** The two values are `false` and `undefined`, not `null` and `undefined`. I read the advisories, not the fix commits.
- **Types and tests:** Not covered in the advisory, and I didn't read the fix commits.
- **Would `eqeqeq` have reported the old line?** No. `== false` wouldn't have helped either, since `undefined == false` is false. Checking after the default was applied would have.
- **For the post:** It shows that a strict check answers only the exact question it's asked.
- **Text:** `scratchpad/leq-lit/E/gh/adv-vm2-nesting.json`, `scratchpad/leq-lit/E/gh/adv-GHSA-8hr7-r645-pc6w.json`

### 7.20 Three packages guarded `__proto__` with `===`, and an array walked past each one. VERIFIED (advisories, two fix commits, local check)

- **Citation:** object-path, CVE-2021-23434, GHSA-v39p-96qg-c8rf, 1 September 2021, https://github.com/advisories/GHSA-v39p-96qg-c8rf. immer, CVE-2021-23436, GHSA-33f9-j839-rf8h, 2 September 2021, https://github.com/advisories/GHSA-33f9-j839-rf8h. GraphQL Tools, CVE-2026-114604, GHSA-c4qx-w738-7hr3, 22 October 2026.
- **What it says:**
  - The guard in immer: `(p === "__proto__" || p === "constructor")`. In object-path: `currentPath === '__proto__'`.
  - How the wrong value arrived: a path segment of `['__proto__']`, an array, is never strictly equal to a string. Used as a property key, it turns into the string. "The `===` operator (strict equality operator) returns false" "if the operands have different type."
  - The fixes convert first. immer: `const p = path[i]` became `const p = "" + path[i]`. object-path: `currentPath = String(currentPath)` when it isn't a string or a number.
  - Both 2021 cases were bypasses of an earlier fix for the same hole. GraphQL Tools made the same mistake five years later.
  - **My check (local run):** `['__proto__'] === '__proto__'` is false, and with `==` it is true.
- **Caveat:** This isn't an argument for `==`. An array of one string is only one of many shapes to refuse.
- **Types and tests:** immer is TypeScript and object-path is JavaScript. Both fixes added tests.
- **Would `eqeqeq` have reported the old line?** No. The code already did what it asks for.
- **For the post:** Read it next to 7.17. `===` compares types, but it doesn't check them. When a guard says no to a wrong type, the wrong type gets through.
- **Text:** `scratchpad/leq-lit/E/gh/adv-immer.json`, `scratchpad/leq-lit/E/gh/immer-fix.json`, `scratchpad/leq-lit/E/gh/adv-objectpath.json`, `scratchpad/leq-lit/E/gh/objectpath-fix.json`, `scratchpad/leq-lit/E/gh/adv-GHSA-c4qx-w738-7hr3.json`, `scratchpad/leq-lit/E/text/check-node.txt`

## 8. Agents and models

### 8.1 Codex cleared `eqeqeq` across Prebid.js in 2025. Five of the 24 `== null` lines it touched lost `undefined`, and two of those changed behaviour. The rule as configured there almost certainly allowed all 24, and a reviewer left 67 comments putting checks right. VERIFIED (pull request, review thread and diffs); counts are mine

- **Citation:** prebid/Prebid.js PR #13586, _Linting: Eqeqeq_, opened 14 Jul 2025 and merged 22 Sep 2025, https://github.com/prebid/Prebid.js/pull/13586 . The agent's commits are in the AIDev dataset under PR #13595, _Codex/review pr for behavior changes and restore if needed_, closed unmerged, labelled OpenAI Codex, https://github.com/prebid/Prebid.js/pull/13595
- **Who wrote it:** the commits carry the maintainer's name (`patmmccann`) and came in on branches named `codex/...`. The maintainer called it "the automation". So a person ran the agent and merged its work into their own branch.
- **What happened:**
  - The PR deletes `eqeqeq: 'off'` and fixes what the rule then reports. It was opened at 19:35 UTC. By 21:43 the agent's 14 commits were in place.
  - **My count, from those 14 commits:** 51 distinct lines had a loose comparison with `null` or `undefined`. On 24 it was with `null` alone. The agent spelled out both values on 17 of the 24 (14 of them in one file, `kargoBidAdapter.js`), left 2 loose, and wrote `=== null` or `!== null` on **5**. On 25 the comparison was with `undefined` alone, and 21 of those became strict against `undefined` only, which drops `null`. The last 2 tested both and became a single `!= null`.
  - Of the 5, three were harmless because another condition on the line already caught `undefined`. Two weren't:
    - `modules/yandexIdSystem.js`: `if (submoduleConfig.storage == null)` became `=== null`. The next line reads `submoduleConfig.storage.name`. With no `storage` set, the module now throws where it used to log that storage is required.
    - `modules/operaadsIdSystem.js`: `id != null && id.length > 0` became `id !== null && id.length > 0`, which throws on `undefined`.
  - A third mistake was in a line that tested both. `b.adomain != undefined || b.adomain != null` became `b.adomain !== undefined || b.adomain !== null`, which is always true. A later commit from the same agent replaced it.
- **Whether anyone noticed:**
  - **A reviewer did.** Over four passes between 7 and 20 August, `gwhigs` left 67 line comments, 56 with replacement code, and approved the result on 17 September. 29 mention `null` or `undefined`, and 20 wrap a value in `Number()` or `String()` because `==` had been converting it (my counts). On the Yandex line, 11 Aug 2025: "Fairly certain `storage` can" only be `undefined` or present, with both values spelled out as the safe version. That was four weeks after the commit.
  - **Tests covered one of the two.** The Opera spec passes `undefined` to that function, so the agent's version would fail it. The Yandex spec has no case without `storage`. I didn't find a log that says what caught the Opera line. The merged code uses `typeof id === 'string'`.
  - The maintainer, 14 Aug 2025: "Thanks for so many corrections, i guess the automation wasn't as high quality" "as i thought in this case". The reviewer: "I leaned toward stricter checks that preserve the original behavior".
- **What broke:** nothing I could find. All three were gone before the merge. A search of the repository's issues for the PR number and for "strict equality" found no later report.
- **What was merged (my count, from 191 changed files):** of 86 changed lines that had a loose `null` or `undefined` comparison, 41 spell out both values, 24 test only `undefined`, 8 are still loose, 6 use `??` or `?.`, 5 dropped the check or use truthiness, and 2 test only `null`. The config extends `neostandard`, whose `eqeqeq` setting is `always` with `null: 'ignore'` (3.8), and the pull request removes the line that had turned the rule off. So `== null` was allowed, and the 24 edits weren't needed to pass. That's from neostandard's current source, not the version installed at the time.
- **My check (26 Dec 2026, Node 24.14.1):** the three agent versions, copied by hand, throw on `undefined`, throw with no `storage`, and are always true.
- **Method:** commits whose message contains `eqeqeq` in AIDev's `pr_commit_details` table, read through the public Hugging Face endpoint. I read 500 of the 657 matching file rows: 38 commits in 9 pull requests, 30 of the commits from this PR.
- **Caveat:** one repository and one 2025 agent. A line rewritten twice is counted once, as the agent last left it. The person driving the agent may have edited its commits.
- **For the post:** the closest thing to the question, in public, with names and dates. The agent wrote both values on 17 of 24 lines and dropped one on 5. Tests covered one of the two that mattered, and the other took a patient human. It also rewrote lines the linter hadn't complained about, so allowing `== null` in the config doesn't stop an agent told to clear `eqeqeq` from changing it.
- **Text:** `scratchpad/leq-lit/D/gh/pb-13586.json`, `scratchpad/leq-lit/D/gh/pb-13595.json`, `scratchpad/leq-lit/D/gh/pb-13586-rc.json`, `scratchpad/leq-lit/D/gh/pb-13586-comments.json`, `scratchpad/leq-lit/D/gh/pb-13586-reviews.json`, `scratchpad/leq-lit/D/check/aidev-eqnull.txt`, `scratchpad/leq-lit/D/check/prebid-agent-checks.txt`, `scratchpad/leq-lit/D/text/pba-yandex.txt`, `scratchpad/leq-lit/D/text/pba-operaads-spec.txt`, `scratchpad/leq-lit/D/text/pbm-eslint.config.txt`, `scratchpad/leq-lit/B/text/neostandard.txt`

### 8.2 Two smaller cases: Claude wrote `=== null` for a lint report in Fluid Framework, harmlessly, and an `eqeqeq` report exposed a backwards filter. VERIFIED (commit messages and patches in AIDev)

- **Citation:** microsoft/FluidFramework PR #26791, _chore(lint): autofix eslint rules in packages/drivers/debugger_, merged 27 Mar 2026, https://github.com/microsoft/FluidFramework/pull/26791 , commit `8a1ca0426`. OrchestratorInc/agent-orchestrator commit `3539b90fb`, _fix: lint error - replace == with !== for null comparison_, 23 Mar 2026, https://github.com/OrchestratorInc/agent-orchestrator/commit/3539b90fb0efcafa306d7925840b4dfd188ed34e , file `packages/plugins/scm-github/src/index.ts`.
- **What it says:**
  - Fluid: `eslint --fix` ran first, then "Two manual fixes were made to avoid adding new disablements". One is described as "changed `== undefined` to `=== null`". The line was actually `window.document == null`. The condition before it, `typeof window.document !== "object"`, already catches `undefined`, so nothing changed. Co-authored by Claude Opus 4.6.
  - The other: `.filter((check): check is CICheck => check == null)` kept only the missing entries. The agent wrote `check !== null`. The message: "Line 290 had == null instead of !== null which triggered eqeqeq rule." Also co-authored by Claude Opus 4.6.
- **Caveat:** two commits found by a text search, not a sample. I didn't look up who first wrote the backwards line.
- **For the post:** the first is the risky edit landing where it can't hurt, with a commit message that misdescribes it. The second is the best case for the rule here: the `==` was fine and the logic was upside down, and being made to look at the line is what found it.
- **Text:** `scratchpad/leq-lit/D/raw/aidev-msg.json`, `scratchpad/leq-lit/D/check/aidev-eqnull.txt`, `scratchpad/leq-lit/main/gh/orchestrator-3539b90fb.json`

### 8.3 A study of 302,579 agent commits ran ESLint with every core rule on. `eqeqeq` isn't in its top five for JavaScript and TypeScript, and it was never switched on for TypeScript. VERIFIED (arXiv v3, and the authors' config); My check (local run)

- **Citation:** Yue Liu, Ratnadira Widyasari, Yanjie Zhao, Ivana Clairine Irsan, Junkai Chen and David Lo, _Debt Behind the AI Boom: A Large-Scale Empirical Study of AI-Generated Code in the Wild_, arXiv:2603.28592v3, 13 Oct 2026. Config: https://github.com/yueyueL/tech-debt-ai-coding at `d8ab42ec`, `src/config/eslint.config.mjs`
- **What it says:**
  - The paper "identified 484,366 distinct issues" in 302,579 commits across 6,299 repositories. Table 4's top five for JavaScript and TypeScript are unused variables 28,272 (13.6% of the languages' issues), shadowed variables 18,417 (8.9%), block-scoped variable misuse 11,568 (5.6%), sequences 9,358 (4.5%) and path traversal 8,677 (4.2%).
  - So `eqeqeq` had fewer than 8,677 reports. The paper doesn't give its count or its rank.
  - `.js` and `.jsx` files get `js.configs.all`. `.ts` and `.tsx` files get typescript-eslint's `all`.
- **My check (26 Dec 2026, ESLint 10.17.0, typescript-eslint 8.77.0):** `js.configs.all` turns on `eqeqeq`. None of typescript-eslint's six presets does, `all` included, so the TypeScript files in this study were never checked for it. `js.configs.recommended` doesn't have it either.
- **Caveat:** versions here may differ from theirs. The full per-rule results are in a 978 MB archive I didn't download.
- **For the post:** the largest lint run over agent code can't say how often agents write `==`. Worth passing on: turning on everything typescript-eslint offers still leaves `eqeqeq` off.
- **Text:** `scratchpad/leq-lit/D/text/debt-ai.txt`, `scratchpad/leq-lit/D/text/debt-ai.flow.txt`, `scratchpad/leq-lit/D/text/debt-eslint.txt`, `scratchpad/leq-lit/D/check/eslint-all.txt`

### 8.4 The other big ESLint run on model-written JavaScript didn't check for `==` either. VERIFIED (arXiv v3, and the authors' published results); count is mine

- **Citation:** Suzhen Zhong, Ying Zou and Bram Adams, _Developer-LLM Conversations: An Empirical Study of Interactions and Generated Code Quality_, arXiv:2509.10402v3, 22 Dec 2026. Results: https://github.com/Software-Evolution-Analytics-Lab-SEAL/CodeChat , `RQ2/rq3_results/2_js_detailed_c4_followupturn.csv`. Earlier versions are in `func-style.md` 8.2.
- **What it says:** in the first answer of each chat, undefined variables turn up in 75.3% of JavaScript snippets, unused variables in 33.7% and syntax errors in 14.4%. Equality isn't mentioned.
- **My count:** the published file for multi-turn chats has 20,563 ESLint reports under 30 rule names (one of them blank). `eqeqeq` has none. The names are all from ESLint's and the React plugin's recommended sets, which don't include it (8.3).
- **Caveat:** I didn't find the ESLint config itself. Zero reports of a rule in 20,563 means it was off, not that the models never wrote `==`.
- **For the post:** don't cite this study as evidence that models avoid `==`.
- **Text:** `scratchpad/leq-lit/D/text/devllm.flow.txt`, `scratchpad/leq-lit/D/text/cc-js-detail.txt`, `scratchpad/leq-lit/D/text/cc-js-first.txt`

### 8.5 Nobody has measured how often models write `==` in JavaScript or TypeScript, or how often they mix up `null` and `undefined`. Negative finding

- **Searched (26 Dec 2026):** arXiv's API for ESLint with LLM (one result, unrelated). Four web searches: ESLint and `eqeqeq` in generated code, twice; `null` against `undefined` and loose equality in model benchmarks; and agents changing `== null` to `=== null`.
- **Opened, with nothing on equality:**
  - 8.3 and 8.4.
  - Umut Güler's master's thesis at METU (January 2026) on front ends built with three AI tools: its ESLint reports fall into rule families, mostly import order, with no `eqeqeq` in the text. It also uses **SonarQube**.
  - Fernandes, Maia and Dantas (VEM 2025, abstract only): 981 snippets from ChatGPT, DeepSeek and Gemini, checked with **SonarLint**.
- **For the post:** say it's unknown. The post's own runs are the evidence, and 8.1 is one well-documented case.
- **Text:** `scratchpad/leq-lit/D/text/arx-1.txt`, `scratchpad/leq-lit/D/text/metu.flow.txt`, `scratchpad/leq-lit/D/text/vem.txt`

### 8.6 The vendors say nothing about `==`, `===` or `== null` to their agents or to you. VERIFIED (absence, 26 Dec 2026); Vendor (OpenAI, Google, Anthropic, GitHub, Microsoft, Cursor, Vercel)

- **What was read and searched** for `===`, `== null`, `!= null`, `eqeqeq` and strict, loose or triple equality:
  - OpenAI: 33 prompt files in `openai/codex` at `19f38c93`, including `models.json` and the review rubric. The only `===` is in advice against printing separators in shell output.
  - Google: `snippets.ts`, `snippets.legacy.ts` and `GEMINI.md` in `google-gemini/gemini-cli` at `65067659`. The hits are the prompts' own code.
  - Anthropic: Claude Code's best practices, memory and hooks guides, and the platform's prompting best practices.
  - GitHub: the sample instructions and code review tutorial in `github/docs` at `4810584f`. Microsoft: VS Code's custom instructions page. Cursor: its rules page, which now redirects to docs.grok.com.
  - Vercel: the React best practices skill in `vercel-labs/agent-skills` at `18e8440f`. Its examples write `!== null` and `??`. It never discusses the choice.
- **Also (my GitHub code searches, same day):** no `eqeqeq` in Markdown files of the `anthropics`, `openai` or `vercel-labs` organisations, or in `github/docs`. `github/awesome-copilot` has one file, a TypeScript reference whose table lists `eqeqeq` as a guard against coercion. `PatrickJS/awesome-cursorrules` has none.
- **Caveat:** published files only. GitHub's code search doesn't match punctuation, so a file that writes only `===` can be missed there. The files I opened were searched for it.
- **For the post:** an agent gets this from the linter's message and the project's own files, not from its vendor. General vendor advice on linters is in `func-style.md` 8.7 to 8.9.
- **Text:** `scratchpad/leq-lit/D/check/vendor-shas.tsv`, `scratchpad/leq-lit/D/check/search-counts.tsv`, `scratchpad/leq-lit/D/gh/cs-eqeqeq-agents.json`, `scratchpad/leq-lit/D/text/vc-react.txt`, `scratchpad/leq-lit/D/text/ccd-best.txt`, `scratchpad/leq-lit/D/text/gh-ccr.txt`

### 8.7 The big projects' agent files don't mention it either: none of 14 says how to compare with `null`. VERIFIED (files at pinned commits, 26 Dec 2026); count is mine

- **What was read:** `AGENTS.md`, `CLAUDE.md` and `.github/copilot-instructions.md` at the head of React, Next.js, VS Code, TypeScript, Bun, Vite, Astro, Supabase, Vercel's AI SDK, Playwright, Claude Code, OpenAI's Agents SDK for JavaScript, Biome and Oxc. That's 21 files in 14 repositories. `openai/codex` had none at its root.
- **What it says:** nothing on `===`, `== null` or `eqeqeq`. The nearest is Vercel's AI SDK, on schemas: "Use `.optional()` unless `null` is meaningful", and in another place "Use `.nullish()` instead of `.optional()`".
- **Caveat:** root files only. Bun and others keep more instructions in subfolders, and several of these files point elsewhere.
- **For the post:** where a project has a view, it's in the lint config.
- **Text:** `scratchpad/leq-lit/D/check/project-files.tsv`, `scratchpad/leq-lit/D/text/pf-vercel_ai-AGENTS.md.txt`

### 8.8 Several hundred public agent files name `eqeqeq`. Most repeat the rule, and only some mention the `null` exception. VERIFIED (GitHub code search, 26 Dec 2026); counts are GitHub's

- **What it says:** `eqeqeq` appears in 456 files named `AGENTS.md`, 218 named `CLAUDE.md`, 45 named `copilot-instructions.md` and 5 named `.cursorrules`. "loose equality" appears in 97 `AGENTS.md` and 42 `CLAUDE.md` files.
- **Don't use the count for "strict equality".** It's 3,412 for `AGENTS.md`, but 16 of the 60 I looked at were copies of Vercel's React skill, where the phrase is about memoised props.
- **Typical lines:** symfony/webpack-encore, "Always use `===` and `!==` (eqeqeq)". cloudflare/flagship, "always use `===`". With the exception: Backendless/JS-SDK, "`===` required except for null comparisons". live-codes/livecodes names `eqeqeq: smart`.
- **One shows the trap.** hiberus-industria/code-scanner-poc puts "Use === instead of == (eqeqeq rule)" above the example `if (value === null)`, with no word on `undefined`.
- **Caveat:** GitHub's counts are approximate, include copies, and cover only what it indexes. I read about 40 results for each query, not all of them.
- **For the post:** many projects tell the agent what the linter would. Few tell it the one thing the linter's message doesn't: what to write in place of `== null`.
- **Text:** `scratchpad/leq-lit/D/check/search-counts.tsv`, `scratchpad/leq-lit/D/text/ag-symfony__webpack-encore.txt`, `scratchpad/leq-lit/D/text/ag-cloudflare__flagship.txt`, `scratchpad/leq-lit/D/text/ag-Backendless__JS-SDK.txt`, `scratchpad/leq-lit/D/text/ag-live-codes__livecodes.txt`, `scratchpad/leq-lit/D/text/ag-hiberus-industria__code-scanner-poc-.github_copilot-instructions.md.txt`

### 8.9 Eight projects tell agents to write `== null`, MongoDB's drivers among them. VERIFIED (files at pinned commits, 26 Dec 2026)

- **Quotes (stars that day):**
  - mongodb-js/zstd (82) and mongodb-js/mongodb-client-encryption (7), `AGENTS.md`, the same line in both: "loose equality (`== null`), not `=== null`/`=== undefined`."
  - AstroDraw/AstroChart (430), `AGENTS.md`: "null checks use loose equality (`== null`)".
  - petersolopov/yace (188), `AGENTS.md`: "absence checks use `== null`", because `0` and `""` are valid values there.
  - photostructure/batch-cluster.js (17), `CLAUDE.md`: "Always use explicit `x == null` or `x != null` checks."
  - dovrosenberg/fvtt-campaign-builder (19), `src/AGENTS.md`: prefer it "to pick up both at once", unless null and undefined need telling apart.
  - tilework-tech/nori-premortem (6), `CLAUDE.md`: "Always use `if (foo == null)` instead of `if (foo === undefined)`" or a truthiness check.
  - kimlimjustin/xplorer (5,748), `CLAUDE.md`, as an exception: "Triple-equals (`===`) always. Exception: `== null` is allowed."
- **Caveat:** found by searching for the phrase, so this shows it exists, not how common it is. Most are small projects.
- **For the post:** a line worth copying. MongoDB's is one short line and covers both what to write and what not to.
- **Text:** `scratchpad/leq-lit/D/check/agents-files.tsv`, `scratchpad/leq-lit/D/text/ag-mongodb-js__zstd.txt`, `scratchpad/leq-lit/D/text/ag-AstroDraw__AstroChart.txt`, `scratchpad/leq-lit/D/text/ag-petersolopov__yace.txt`, `scratchpad/leq-lit/D/text/ag-photostructure__batch-cluster.js.txt`, `scratchpad/leq-lit/D/text/ag-dovrosenberg__fvtt-campaign-builder-src_AGENTS.md.txt`, `scratchpad/leq-lit/D/text/ag-tilework-tech__nori-premortem.txt`, `scratchpad/leq-lit/D/text/ag-kimlimjustin__xplorer.txt`

### 8.10 Others tell agents the opposite, and two say to keep `==` and disable the rule on the line. VERIFIED (files at pinned commits, 26 Dec 2026)

- **Quotes (stars that day):**
  - Spell out both: spacious-team/investbook-pages (6), `CLAUDE.md`: "For null + undefined checks use `value === null || value === undefined`".
  - Use truthiness: ifandelse/machina.js (1,976), `AGENTS.md`: "Prefer falsy checks (`!handler`) over `== null`."
  - Use a helper: vuetifyjs/0 (667), `AGENTS.md`: "`isNullOrUndefined(x)` not `x == null`".
  - Suppress it: caksoylar/rolleirecord (0), Copilot instructions: "Use `!=` / `== null` for null-or-undefined checks" with an `eslint-disable-next-line eqeqeq` comment above.
  - Suppress it for values too: smontlouis/bible-strong (199), `apps/expo/AGENTS.md`: "Some comparisons mix strings and numbers on purpose (verse numbers, book ids)."
- **Caveat:** as 8.9.
- **For the post:** no agreement on what replaces `== null`, so an agent without instructions has several answers to choose from, and `=== null` alone is the short one that's wrong. The last quote is a rare written case of `==` between strings and numbers kept deliberately.
- **Text:** `scratchpad/leq-lit/D/text/ag-spacious-team__investbook-pages.txt`, `scratchpad/leq-lit/D/text/ag-ifandelse__machina.js.txt`, `scratchpad/leq-lit/D/text/ag-vuetifyjs__0.txt`, `scratchpad/leq-lit/D/text/ag-caksoylar__rolleirecord-.github_copilot-instructions.md.txt`, `scratchpad/leq-lit/D/text/ag-smontlouis__bible-strong-apps_expo_AGENTS.md.txt`

### 8.11 A published agent skill uses `== null` turning into `=== null` as its example of a simplification that breaks code. VERIFIED (file at a pinned commit, 26 Dec 2026)

- **Citation:** pproenca/dot-skills (238 stars) at `cf93c57c`, `skills/.curated/code-simplifier/AGENTS.md`, https://github.com/pproenca/dot-skills/blob/cf93c57cac89d6fc3e4194686000411567f5caf3/skills/.curated/code-simplifier/AGENTS.md
- **What it says:** "The most dangerous simplifications are those that look equivalent but have different semantics." It names "Null vs undefined, loose vs strict equality". The example marked incorrect turns `return value == null` into `return value === null`, with the comment "Breaks: isEmpty(undefined) now returns false". The reason: "Code that appears cleaner may silently change behavior for edge cases" "that existing tests do not cover."
- **Caveat:** advice, with no incident behind it that the file mentions.
- **For the post:** someone writing for agents picked this exact edit as the warning.
- **Text:** `scratchpad/leq-lit/D/text/dot-simplifier.txt`

### 8.12 Lumis tells agents that an autofix "is a proposed edit, not a result", after four of them changed what its code did. VERIFIED (file at a pinned commit, 26 Dec 2026); the incidents are the project's own account

- **Citation:** leandrocp/lumis (253 stars) at `ad9eaf77`, `AGENTS.md`, https://github.com/leandrocp/lumis/blob/ad9eaf7764191bb08456b6f1b5d5e509cb048474/AGENTS.md
- **What it says:**
  - "An autofix is a proposed edit, not a result." "Read what `--fix` wrote before keeping it."
  - It lists four fixes that went wrong there: `unicorn/prefer-code-point`, `unicorn/no-useless-undefined`, `oxc/no-map-spread` and `prefer-nullish-coalescing`. The last turned an `if (!x)` guard into `??=`, "which stops treating `""` as absent".
  - "two of those four only surfaced as a `tsc` error," "and the other two would not have surfaced at all."
  - On this rule: "Prefer configuring a rule over disabling it: `eqeqeq` keeps `== null`".
- **Caveat:** one project's account. None of the four is `eqeqeq`, because the project had already configured it.
- **For the post:** the same lesson from someone who learned it: a fix that swaps one kind of missing for another can pass everything. It also names the setting that avoids it.
- **Text:** `scratchpad/leq-lit/D/text/ag-leandrocp__lumis.txt`

### 8.13 What the earlier bibliographies already show about agents and lint fixes. Cross-reference, not re-verified

- `length-limits.md` 5.51 (LintEval, 2026): models fixing linter alerts without running tests broke behaviour in over 31% of samples. C++, Python and Java.
- `length-limits.md` 5.52 (CORE, 2024): fixes that pass the analyser can still change what the code does.
- `length-limits.md` 5.53 (CodeCureAgent, 2025–26): much of the agent's reliability came from rebuilding and running tests. Its warnings come from **SonarQube**, on Java.
- `swallowed-errors.md` 7.1 (_Green CI, Swallowed Errors_, 2026): agents told to make CI pass cleared the warning and often kept the bug. Python.
- `nested-ternaries.md` 7.29: a linter's own fix that turned a `=== null` check into `??`, so it also replaced `undefined`. The same mistake in reverse.
- **For the post:** none covers `eqeqeq`, and none of the four studies covers JavaScript. 8.1 is the first case in these files where the lint report, the agent's edit and the reviewer's correction can all be read.

## 9. Ultracite's own history

Read from the worktree at `6f78b36d` on 26 Dec 2026: `git log -S` for each rule and option name, the changelog, and read-only `gh` searches of haydenbleasel/ultracite.

### 9.1 `eqeqeq` and `no-eq-null` came with Ultracite's first ESLint config on 18 March 2022, next to the type-aware rule that catches a wrong `=== null`. No reason was recorded. VERIFIED (git history)

- **Citation:** haydenbleasel/ultracite commit `e403fb15ced2a276fa34e04ce6e83d0e7688cc66`, 18 Mar 2022, https://github.com/haydenbleasel/ultracite/commit/e403fb15ced2a276fa34e04ce6e83d0e7688cc66 ; removed with the rest of ESLint in `c92a9d2e` (18 Jul 2024, PR #140), https://github.com/haydenbleasel/ultracite/pull/140
- **What it says:** the config sets `eqeqeq`, `no-eq-null`, `valid-typeof`, `@typescript-eslint/no-unnecessary-condition`, `@typescript-eslint/prefer-nullish-coalescing` and `@typescript-eslint/prefer-optional-chain` to `error`. `no-undefined` and `@typescript-eslint/strict-boolean-expressions` are `off`. The commit has a subject line and nothing else.
- **What was never set:** `git log -S` finds no commit that ever contained `allow-null`, `"smart"`, `ignoreNull` or `allowNullOrUndefined` outside the research files and the rule data for the docs. Ultracite has never made an exception for `null`.
- **For the post:** the rules are as old as the project. In 2022 the pair sat beside a type-aware rule that knows when `=== null` can never be true. Today ESLint's opt-in `type-aware` preset is the only place Ultracite turns that rule on (9.7).
- **Text:** `scratchpad/leq-lit/main/raw/commits.txt`, `scratchpad/leq-lit/main/raw/gitlog-S.txt`

### 9.2 They came back in December 2025 by switching on everything, not in April 2026. VERIFIED (git history)

- **Citation:** `c4a205f8` (28 Dec 2025, PR #466, v7), https://github.com/haydenbleasel/ultracite/commit/c4a205f8b95b5f396c287d3c6422526b4f8c43f8 ; `a63d9c57` (13 Apr 2026), https://github.com/haydenbleasel/ultracite/commit/a63d9c57916ed56a6325a0357af3e1042a5e2383 ; issue #660, _Conflict on test title descriptions_, https://github.com/haydenbleasel/ultracite/issues/660
- **What it says:**
  - The v7 ESLint preset starts from `plugin.configs.all.rules`, which holds both rules, and turns neither off.
  - The v7 Oxlint preset turns on six whole categories, pedantic and restriction among them. Oxlint 1.99.0 lists `eqeqeq` as pedantic and `no-eq-null` as restriction. The preset turned off `no-undefined` and `unicorn/no-null`, and neither equality rule.
  - `a63d9c57` replaced the categories with a list of rules, which is why the names first appear there. Its changeset says only "Fix cross-config leaking rules", and issue #660 is about two test-title rules.
- **Caveat:** v7 asked for Oxlint `^1.35.0`. The categories are as 1.99.0 lists them; 4.10 and 4.11 have the ports' own history.
- **For the post:** neither rule was ever picked on its own. Date their return to v7, 28 December 2025. The April 2026 commit is only the first to name them.
- **Text:** `scratchpad/leq-lit/main/raw/commits.txt`, `scratchpad/leq-lit/main/raw/eslint-core-v7.mjs.txt`, `scratchpad/leq-lit/main/raw/oxlint-core-v7.json.txt`, `scratchpad/leq-lit/main/raw/oxlint-core-before-a63d9c57.txt`, `scratchpad/leq-lit/main/raw/a63d9c57-changeset.txt`, `scratchpad/leq-lit/main/check/oxlint-rules.json`, `scratchpad/leq-lit/main/gh/ultracite-660.json`

### 9.3 Biome's `noEqualsToNull` was added, removed for being in nursery, and added back once stable, each time in a batch. VERIFIED (git history, issue, changelog)

- **Citation:** `e5e48dbc` (28 Nov 2025, Biome 2.3.8); `628a5c39` (21 Dec 2025); `aea7fc06` (4 Jul 2026), https://github.com/haydenbleasel/ultracite/commit/aea7fc062cae318f7564abb132b35a074067719f ; issue #457, _Don't turn on nursery rules by default_, by ematipico, 21 Dec 2025, https://github.com/haydenbleasel/ultracite/issues/457
- **What it says:**
  - `noDoubleEquals` has been on in every Biome version of the preset: through `"all": true` from July 2024, and by name since v5 (22 Jun 2025, PR #162). Left at its defaults it lets `== null` through, as it has since Rome (4.13, 4.14), so for most of that time Ultracite's Biome users could write it.
  - `noEqualsToNull` came with a Biome upgrade. Three weeks later a Biome maintainer asked Ultracite to stop turning on nursery rules, which "can change scope in patch releases", and it went with the others.
  - It returned with Biome 2.5.2. The changeset speaks of "the rules promoted out of nursery in Biome 2.5.0" and lists some by name, `noUnnecessaryConditions` among them. `noEqualsToNull` isn't named, so nothing in the changelog told a Biome user that `== null` was now an error.
- **For the post:** Ultracite's Biome users could write `== null` until July 2026, and the rule that ended it arrived unannounced.
- **Text:** `scratchpad/leq-lit/main/raw/noEqualsToNull-history.txt`, `scratchpad/leq-lit/main/raw/gitlog-S.txt`, `scratchpad/leq-lit/main/raw/aea7fc06-changeset.txt`, `scratchpad/leq-lit/main/raw/CHANGELOG.md.txt`, `scratchpad/leq-lit/main/gh/ultracite-457.json`

### 9.4 Hayden's reason: strictness, and the expectation that types or tests will catch a wrong rewrite. ANECDOTAL (the maintainer's own account, 26 Dec 2026)

- **Citation:** Hayden, asked on 26 Dec 2026 why Ultracite turns these rules on; relayed in the brief for this file. The policy as written: haydenbleasel/ultracite `AGENTS.md` at `6f78b36d`, "Rules for changing rules".
- **What it says:** the answer, in full and in order: "its for strictness." "i think these changes are good -" "it may be a little dismissive of me but i feel like the user's" "codebase should be strongly typed so that this autofix will throw an error" "on their end, either through compiling types or through tests." The policy in the repository: "Prefer maximum strictness over parity with a tool's defaults."
- **What the record adds:** nothing that contradicts it, and no earlier reason.
- **For the post:** this is the claim to test. Types catch a wrong `=== null` only where later code needed the narrowing (2.4, 9.6). TypeScript allows the comparison itself on purpose (2.2, 4.18). A type-aware rule reports some of what's left (4.19). What tests catch is unmeasured (6.12, 6.13). The corpus has the share.
- **Text:** `scratchpad/leq-lit/main/raw/hayden-reason.txt`, `scratchpad/leq-lit/main/raw/AGENTS.md.txt`

### 9.5 Ultracite's docs once used `==` to `===` as their example of a safe fix, and its agent rules said "Use `===` and `!==`" for four months. Today nothing it tells agents mentions equality. VERIFIED (git history, sources at `6f78b36d`)

- **Citation:** `8cab3bcc` (2 May 2025, PR #158), `docs/content/examples.mdx`, https://github.com/haydenbleasel/ultracite/pull/158 ; `871ee738` (22 Jun 2025, PR #162); `18ed1f31` (2 Nov 2025), https://github.com/haydenbleasel/ultracite/commit/18ed1f31170b1d06e48e001e833a2519756f5868 ; `packages/cli/src/data/rules.ts`, `packages/cli/src/agent-fix/prompt.ts` and `skills/ultracite/references/code-standards.md` at `6f78b36d`
- **What it says:**
  - The examples page had a section called _Enforcing Strict Equality_. `response.status == 200` becomes `=== 200`, because `response.status` "could be a string". "This small change prevents subtle bugs." It said the fix "was applied on save". The page stayed until v7 (28 Dec 2025).
  - The rules file for agents listed "Use `===` and `!==`." from v5 to 2 November 2025, with nothing on `null`. It went when that file was rewritten as a short guide.
  - Since then the skill has said "Use optional chaining (`?.`) and nullish coalescing (`??`)" "for safer property access", and nothing about `==`, `===` or `== null`.
  - The prompt for `fix --claude` and `--codex`: "For a style rule, keep runtime behavior the same." "The JSON file has each rule's help text, which describes the usual fix." Oxlint's help text for `no-eq-null` is "Use '===' to compare with null", which doesn't keep the behavior the same.
- **Caveat:** in the page's own example a real `fetch` status is always a number, so `==` and `===` agree there and nothing was prevented. Whether Biome applied that fix on save in 2025 is doubtful: the rule's fix was marked unsafe in 1.9.0, 1.9.4 and 2.0.0 (4.14).
- **For the post:** the project's own copy made the usual assumption that swapping the operator can only help. Its example was an HTTP status that might be a string, which is the case Netscape's users asked `==` to accept in 1995 (1.1). The prompt line and the help text pull in opposite directions, which is what the agent experiment can test.
- **Text:** `scratchpad/leq-lit/main/raw/examples-page-8cab3bcc.txt`, `scratchpad/leq-lit/main/raw/rules-871ee738.mdc.txt`, `scratchpad/leq-lit/main/raw/rules-before-18ed1f31.ts.txt`, `scratchpad/leq-lit/main/raw/code-standards.md.txt`, `scratchpad/leq-lit/main/raw/prompt.ts.txt`, `scratchpad/leq-lit/main/raw/rules.ts.txt`, `scratchpad/leq-lit/main/check/presets/ox-out.txt`

### 9.6 My check: after Oxlint's dangerous fixes, TypeScript catches two of five rewritten null checks. A type-aware rule that Ultracite doesn't turn on for Oxlint catches one more, a test for whether a map has a key that's now always true. My check (local run, 26 Dec 2026)

- **Citation:** Oxlint 1.99.0 with Ultracite's `core` preset, TypeScript 6.0.3 under `strict`, ESLint 10.17.0 with Ultracite's `core` and `type-aware` presets, Biome 2.6.12 with Ultracite's `core` preset, on one hand-written file of seven functions. Every report below is from a report-only run.
- **What happened:** `ultracite fix --unsafe` rewrote all seven comparisons. Five were against `null` or `undefined`:

  | Before | After | `tsc --strict` | `no-unnecessary-condition` | At runtime |
  | --- | --- | --- | --- | --- |
  | `row.label == null ? "none" : row.label` | `row.label === null ? …` | error: `undefined` isn't a `string` | silent | a missing label gives `undefined` |
  | `const value = map.get(key); if (value == null) return -1; return value + 1` | `value === null` | error: `value` is possibly `undefined` | reports | the guard never runs |
  | `map.get(key) != null` | `map.get(key) !== null` | accepted | reports | `true` for a missing key; it was `false` |
  | `value == null` returned as a boolean, `value: string \| null \| undefined` | `value === null` | accepted | silent | `false` for `undefined`; it was `true` |
  | `value == undefined` returned as a boolean, same type | `value === undefined` | accepted | silent | `false` for `null`; it was `true` |
  - Both errors came from code after the check that needed the narrowed type. Where the check's result was only returned, nothing depended on it and nothing complained.
  - On the rewritten file, Ultracite's Oxlint preset reports nothing, with or without `--type-aware`. Neither does its Biome preset, nor its ESLint `core`.
  - `no-unnecessary-condition` reports two of the five: from ESLint's `type-aware` preset, and from Oxlint once the nursery rule is named by hand. With `tsc` that makes three of five. The last two accept both values by type, so no type can tell the rewrite was wrong.
  - ESLint's two-sided suggestion is offered for three of the four `== null` checks. For `map.get(key) != null`, a call, it offers only `!== null` (4.26).
  - Before the rewrite, each of the four `== null` checks got two reports from Oxlint (`eqeqeq` and `no-eq-null`) and one from Biome (`noEqualsToNull`).

- **Caveat:** five made-up shapes, not a rate. The corpus has the rate.
- **For the post:** the map test is the clearest small example: one character, `tsc` passes, Ultracite's Oxlint and Biome presets are clean, and every key exists.
- **Text:** `scratchpad/leq-lit/main/check/presets/sample.ts.txt`, `scratchpad/leq-lit/main/check/presets/ox-out.txt`, `scratchpad/leq-lit/main/check/presets/bi-out.txt`, `scratchpad/leq-lit/main/check/presets/run-out.txt`, `scratchpad/leq-lit/main/raw/rerun-out.txt`, `scratchpad/leq-lit/main/raw/rerun-out2.txt`

### 9.7 The setup that rewrites `== null` isn't the one that could catch the result. VERIFIED (presets and CLI source at `6f78b36d`)

- **Citation:** `packages/cli/config/oxlint/core/index.mjs`, `packages/cli/config/eslint/type-aware`, `packages/cli/config/biome/core/biome.jsonc`, `packages/cli/src/commands/fix.ts` and `apps/docs/docs/(get-started)/usage.mdx` at `6f78b36d`, https://github.com/haydenbleasel/ultracite/tree/6f78b36d
- **What it says:**

  | Setup | Reports `== null` | `ultracite fix --unsafe` | A rule for an impossible `=== null` |
  | --- | --- | --- | --- |
  | Oxlint | `eqeqeq`, `no-eq-null` | runs `--fix-dangerously`, writes `=== null` | none: `typescript/no-unnecessary-condition` is in nursery, and the preset lists non-nursery rules only |
  | Biome | `noEqualsToNull` | runs `--unsafe`, writes `=== null` | `noUnnecessaryConditions` is on, but it passes a value that can be `undefined` (4.19) |
  | ESLint | `eqeqeq`, `no-eq-null` | ignored with a warning | `@typescript-eslint/no-unnecessary-condition`, in the opt-in `type-aware` preset |
  - The flag's docs are plain about the risk: "unsafe fixes (fixes that may change code behavior)". They don't name an example.
  - `--unsafe` for Oxlint dates from `a6e43a0e` (4 Jan 2026); for Biome from June 2025, after issue #167, _how to apply unsafe fixes?_

- **For the post:** a missing safeguard with a reason. The preset has no comment on it, but the policy of leaving out nursery rules explains why the rule is absent.
- **Text:** `scratchpad/leq-lit/main/check/oxlint-rules.json`, `scratchpad/leq-lit/main/check/eslint-rule-levels.txt`, `scratchpad/leq-lit/main/raw/biome-core.jsonc.txt`, `scratchpad/leq-lit/main/raw/usage.mdx.txt`, `scratchpad/leq-lit/main/raw/AGENTS.md.txt`, `scratchpad/leq-lit/main/gh/ultracite-167.json`

### 9.8 Nobody has raised `== null`, or the fix that drops `undefined`, on Ultracite's tracker. VERIFIED (issue and PR search, 26 Dec 2026)

- **Citation:** `gh search issues` and `gh search prs` on haydenbleasel/ultracite.
- **What it says:** 19 queries, each over issues and pull requests: the rule and option names, loose, strict, double and triple equality, `== null`, `=== null`, nullish, and unsafe fixes. No issue is about either rule. The searches for `== null` return unrelated issues, because GitHub drops the punctuation. The nearest is #247, _"noImplicitCoercions" rule reduces type safety_ (August 2025), where a user found that a rule's suggested rewrite of a null check lost the type narrowing.
- **Caveat:** GitHub search misses text inside review threads.
- **For the post:** no user has complained, about noise or about the fix.
- **Text:** `scratchpad/leq-lit/main/gh/ultracite-search.txt`, `scratchpad/leq-lit/main/gh/ultracite-search-2.txt`, `scratchpad/leq-lit/main/gh/ultracite-247.json`

## Notes on Ultracite's presets (for Hayden, not for the post)

Read at `6f78b36d`. Nothing was changed.

1. **What your expectation covers.** You said types or tests should catch a wrong rewrite. In our hand-picked samples `tsc --strict` caught 6 of 16 (2.4) and 2 of 5 (9.6). It misses the check whose result is only returned, logged or used to filter, because TypeScript allows any comparison with `null` on purpose (2.2). The corpus has the real share.
2. **One rule would catch some of the rest, and Oxlint users don't get it.** `typescript/no-unnecessary-condition` reports `map.get(key) !== null`, and it's off because it's in nursery. Added by hand to the Oxlint preset with `--type-aware`, it reported two of the five rewrites here, one of which `tsc` had missed (9.6, 9.7). It also has a known false positive on array reads without `noUncheckedIndexedAccess` (4.20). It isn't in the table under "Rules waiting on a release" in `AGENTS.md`. The source says it's meant for `correctness` (4.21).
3. **The Biome preset contradicts its own message.** `noDoubleEquals` tells the reader that `==` "is only allowed when comparing against null", and `noEqualsToNull` then reports exactly that (4.13, 4.15).
4. **`== null` is reported twice on Oxlint and ESLint**, by `eqeqeq` and `no-eq-null`. XO is the only other config read here that does this (3.8, 3.17).
5. **`noEqualsToNull` came back unannounced.** The changeset for Biome 2.5.2 names other promoted rules and not this one (9.3).
6. **The agent prompt points two ways.** It says to keep runtime behavior the same for a style rule, and also that the help text "describes the usual fix". Oxlint's help for `no-eq-null` is "Use '===' to compare with null", which changes behavior. Nothing Ultracite tells an agent mentions that `=== null` stops matching `undefined` (9.5). Whether a line is needed is for the agent experiment to show.
7. **Upstream.** ESLint's two-sided suggestion hasn't been ported to Oxlint or Biome, and our searches found no report there that the fix drops `undefined` (4.12, 4.27). Nothing was filed. Whether to file is your call. If you do, eslint/eslint#4578 and #21122 are the ones to link, and `upstream.md` needs a row. The two-sided form isn't clean on a value typed `string | undefined`, where `no-unnecessary-condition` reports the `=== null` half (4.19).
8. **ESLint may put `eqeqeq` in its recommended set for v11**, and the open question there is whether to leave `null` out (4.8). If it does, Ultracite's setting would be stricter than the default on this one line.
9. **Extending a preset loses its ignore list.** An Oxlint config that extended `core` without repeating `ignorePatterns` let `fix --unsafe` follow a symlink into a real `node_modules` during this work and rewrite 6,797 files there. They were restored from an identical install and checked by checksum. `init` writes `ignorePatterns`, so a normal project isn't exposed, but a hand-written config could be. We didn't test how Oxlint treats the symlink on its own.

## Things that turned out wrong or different

**Different from the brief**

- The rules came back in v7 on 28 December 2025, through whole categories. The April 2026 commit only listed them by name (9.2).
- Ultracite's Biome preset does report `== null`, through `noEqualsToNull`. An early version of the brief had it silent, because the config had loaded Biome's defaults (4.15, 9.3).
- Biome's `ignoreNull` never changed its default. The exemption dates from Rome's first version in 2020 and became an option in 1.9.0 (4.13, 4.14).
- Oxlint's `eqeqeq` fix for `== null` wasn't moved from safe to dangerous. There was no fix, then a dangerous one (4.10).
- JSLint never made an exception for `null`, by option or otherwise (3.2).

**Repeated elsewhere, and wrong or loose**

- That `== null` is a side effect of coercion. The committee decided that comparison on its own, and no conversion takes part (1.3, 1.6).
- That `===` came from Netscape. Microsoft proposed it in July 1997 (1.5).
- That Brendan Eich called `== null` a mistake. The regret on record is about a number equalling a string (1.1, 1.2).
- That JSHint allows `== null` by default. Only since 2.9.5, in 2017 (3.3).
- That Airbnb bans `== null`. Its guide does by omission; its config allows it (3.7).
- That Google's JavaScript guide always had the exception. The 2016 and 2017 versions of the current guide had no rule on `==` (3.6).
- That TypeScript's team tells everyone to use `undefined`. The page says it's for contributors to the compiler (2.6).
- That TypeScript rejects every `==` except `== null`, as MDN's style guide has it. `string | number == number` compiles (3.12).
- That `?.` compiles to `== null`. It does in esbuild. TypeScript, Babel, Oxc and swc write two strict tests by default (2.12).
- That `===` is faster. No published number covers `== null` in a current engine (3.15).
- That PEP 8 explains `is None`. The Python FAQ does (5.4).
- That PHP 8 fixed magic hashes. It changed number against string only (5.2).
- That ESLint's two-sided suggestion is always clean. On a value typed `string | undefined` the type-aware rule reports half of it (4.19).
- That `no-unnecessary-condition`'s docs explain the `null` check. The behaviour is only in its source and issues (4.18).

**Numbers to handle with care**

- 6 of 16 (2.4) and 2 of 5 (9.6) come from cases we chose. Neither is a rate.
- Pradel and Sen's 3.1 million and 2.0 million are executed checks, not places in code (6.1).
- 10 of 131 counts commits with no test result as misses. Where tests ran, it was 10 of 39 (6.13).
- 16 of 24 is a list picked by hand, with some projects counted twice, once for a guide and once for a config (3.17).

**Where the leads didn't hold up**

- A supply of JavaScript type-juggling advisories: there were two (7.16).
- A big project whose autofix broke a null check: not found, apart from ESLint's own in 2015 (4.4). The clear conversions are in small or mid-sized projects. The well-known projects' cases are one-sided strict checks written by hand (7.6 to 7.13).
- Agents getting this wrong most of the time: in the one public case, the agent wrote both values more often than not. The commoner edit there was `== undefined` to `=== undefined`, on 21 of 25 lines (8.1).
- That turning every rule on includes `eqeqeq`: not in typescript-eslint's `all`, which is why the largest study of agent code never checked TypeScript for it (8.3).

## Unverified or dropped

**Don't cite as fact**

- That the shipped JavaScript 1.2 engine made `null == undefined` false. It rests on the manual and a 1997 interview (1.4).
- Who settled `null == undefined` in February 1997, and how many pages Netscape found (1.3).
- The breakage in Espree beyond Zakas's own account. The broken state isn't in Espree's history (4.4).
- That Oxlint's `prefer-optional-chain` writes a wrong rewrite under plain `--fix`. That's the triage bot's claim, not tested here (4.22).
- The quotation in which Brendan Eich calls the choice idiotic. It wasn't in any source we opened, so it's left out.
- That no TC39 proposal to remove `==` exists. GitHub's code search doesn't index `==`, so this is weak evidence (1.8).

**Read in part, or as abstracts only**

- _JavaScript: The Good Parts_: only the publisher's preview of Appendix B (3.1).
- Johannes et al. (6.14), Fernandes et al. (8.5), and the Stack Overflow paper (6.10), whose published counts and config were read in full.

**Not run**

- Terser, Babel and swc: read from source and docs (2.12, 2.13). TSLint and Standard: from source (4.23, 4.24).
- ClojureScript, Dart and ReScript output: read from compiler source (5.7).

**No recorded reason found**

- Why XO sets both rules (3.8), why the TypeScript repository added its exception (3.11), why Rome exempted `null` before its June 2022 docs (4.13), and why Ultracite's first config had the pair (9.1).
- What keeps Oxlint's `no-unnecessary-condition` in nursery, beyond a line in the source (4.21).

**Dropped**

- SonarSource's page for S1440. Its rule URLs now redirect to a page saying the standalone rules site is gone.
- Early posts by Ben Alman, Rebecca Murphey and Nicholas Zakas on `== null`: one search found none.
- Psalm, PureScript and Kotlin/JS: not checked, or nothing quotable.

**Incidents and agents**

- How many users any incident affected. No source says (section 7).
- That SkillsSphere's `=== 465` caused its email error. That's read from the diff (7.13).
- Node #68434 was open on 26 December 2026. Recheck it before publishing (7.15).
- What caught the second Prebid line, and which neostandard version Prebid used then (8.1).
- How often agents suppress `eqeqeq` instead of editing the line: the AIDev query didn't finish.
- A Medium post about an outage caused by `==`, and a 500 error blamed on `=== null` in one project's `AGENTS.md`: seen in search results only, and dropped.
- `func-style.md` 8.2 cites a study that didn't have `eqeqeq` on (8.4). The same may be true of the style rule it's cited for there, which wasn't checked.
