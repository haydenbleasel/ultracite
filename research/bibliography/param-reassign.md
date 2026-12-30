# Reassigning parameters: literature and source notes

Compiled 2026-12-29 for the Ultracite research post on giving function parameters a new value, and on changing the objects they point at. The focus rules: ESLint's and Oxlint's `no-param-reassign` with its `props` option, and Biome's `noParameterAssign` with `propertyAssignment`. Around them: what a parameter is in other languages, where the advice came from, what style guides say, whether it was ever slow, what TypeScript's `readonly` promises, the research on reading code whose variables change, incidents, the APIs that change what they're given on purpose, what models and agents do, the wider rule against reassigning any variable, and how the rule got into Ultracite.

**Two things to keep apart.** `p = 1` gives the parameter a new value. The caller never sees it, and the reader of the function does. `p.x = 1` and `p.push(1)` change the object the caller passed, and the caller does see it. The default reports only the first. Every entry says which one its source is about.

**How to read the tags**

- **VERIFIED**: the primary source (the PDF, the official docs, the tool's source code, the release notes, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is one person's or one project's account, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks claims by a company that sells or owns a product in this space, where that interest bears on the claim.
- **My check** marks results of running the tools here, or a count made for this file, with the date.
- **Negative finding** marks a search that found nothing. The entry lists what was searched.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it's given as consecutive quoted segments. Titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages, PDFs and source files were found with web search and read-only `gh` searches, and read from copies saved with unauthenticated `curl` (`scratchpad/pr-lit/scripts/fetch.sh`, with a 10 MB limit and a generic User-Agent) or read-only `gh api`. Quotes were copied from the saved text, not from a summary. The Text line of each entry names the saved files. The work was split between three helpers and a coordinator: A wrote sections 1, 2 and 5, B sections 7 and 10, C sections 8 and 9, and the coordinator sections 3, 4, 6, 11 and 12 and the lists. The first person in an entry is whoever wrote that section.

- **Versions and local runs.** Ultracite at `3fdf0b07` (8.4.x). Oxlint 1.99.0, ESLint 10.17.0, Biome 2.6.12, Bun 1.5.0 and Node 24.14.1, all already installed, on one Mac.
- **Blocked or partial.** ACM, IEEE, Wiley and the Stack Exchange sites turn away automated requests. Author copies, arXiv, Wayback captures or the Stack Exchange API were used, and the entry says so. Some papers were read as abstracts only, and Semantic Scholar refused every request. The full list is under _Unverified or dropped_.
- **SonarSource.** No SonarJS rule was run or read, and no config that loads it. Where its public rule pages are cited, it's as an ordinary web source.
- **Links.** All 296 unique URLs in this file were requested on 29 December 2026 (`scratchpad/pr-lit/main/check/url-status.tsv`), and 267 answered 200 or 206. 25 are DOIs whose publishers turn away automated clients. The doi.org handle API confirms each is registered, and the title Crossref gives for each was compared with the one cited (`scratchpad/pr-lit/main/check/doi-confirm.txt`). The last four are Stack Exchange pages that were read through its API (2.4, 2.5, 3.8).
- **GitHub numbers.** All 106 issues and pull requests named here were looked up with `gh api`, and every title given beside one matches the real title.
- **How the rules were followed.** `gh` was read-only, and nothing was filed or commented on. No package registry was contacted, nothing was installed, and no code from a clone was run. Crossref and OpenAlex were queried with no contact details or key. Unpaywall and browser automation weren't used.
- **Text in sources aimed at AI agents.** None was followed. One saved GitHub search ended with text styled as a system reminder, telling the reader to run a rate-limit check and sleep. `gh` prints hints that suggest a command for watching a pull request. Some saved pull requests carry comments from review bots with prompts for agents.
- **Quote check.** Run on this file on 29 December 2026 with `scratchpad/pr-lit/scripts/quotecheck.py`, which searches only the saved source texts, never the drafts. All 394 quoted spans are in a file their entry names. None is missing and none is over 14 words. The checker ignores differences in curly quotes, Markdown marks and PDF line-break hyphens, and doesn't check text in code formatting.

**Hayden's reason.** Hayden said why the rule is on, on 29 December 2026, while this file was being written. It was relayed in the brief: the reader, for any variable. 11.1 has the exact words. Section 7 and section 12 were widened because of it.

**About the items tagged My check.** They're illustrations on small hand-written files. The corpus and agent measurements for this post are separate, in `research/corpus/results/param-reassign/` and the agent experiment, and nothing here depends on them. Take rates from there.

---

## Most useful for the post

**Is code harder to follow when a parameter, or any variable, gets a new value?**

1. **Readers think a new value for a parameter reaches the caller.** About half of 162 participants got a short Python program wrong when its functions did nothing but give a parameter a new value, and more than a third of 66 upper-level computer science students missed the same point before and after a course (7.6, 7.7). It's the clearest evidence there is, and it joins the two halves: people read the harmless change as the harmful one.
2. **Reusing a variable for something else is one of the original atoms of confusion, and the example is a parameter.** In C, 47% were right with it and 60% without. In JavaScript, 23 of 70 were right either way, and Java showed no significant difference (7.2, 7.3, 7.4). Quote all three or none.
3. **Overwrites go with slower reading, not with more mistakes.** ρ = 0.50 with time, across 55 snippets. The number of variables goes with time more, at 0.64, which counts against giving every step a new name (7.1).
4. **The mechanism, in plain terms.** A value that's set once can be looked up again. One that changes has to be worked out again (7.5). David Arno puts the same thing as one developer's experience, and it's the nearest match to Hayden's reason (2.5).
5. **JavaScript developers agree with Hayden.** 73% of 1,484 said reusing variables makes code harder to maintain (7.11). That's opinion, not a test of reading.
6. **Nobody has tested this rule**, `const` or single assignment on readers, as far as the searches show (7.15). No linter's docs, language guide or style guide opened for this file cites a study either (2.11, 12.2).
7. **`let value = input` clears the report and keeps the problem.** Checked in all three linters: two reports on the parameter, none on the copy (12.5). Fowler's own 1999 fix copies the parameter into `result` and reassigns that three times (2.2). What the copy buys is that the parameter's name goes on meaning what was passed in.
8. **The better version of the advice is one job for each variable**, not one assignment. Fowler's later refactoring says so, and lets running totals through (2.3). It fits the research on what variables are for (7.12).
9. **The wider rule exists, in plugins for functional style.** Compilers rename variables so that each is assigned once, because that's easier to analyse (12.1). `functional/no-let` bans a reassigned local. `prefer-const` only reports a `let` that never changes, and no request was found for the opposite (12.3, 12.4). LiteLLM wrote its own version for the code agents write (10.10).
10. **The other side has good arguments.** K&R call reusing a parameter an asset that means fewer variables to follow (2.14). Niko Matsakis wanted Rust to drop `mut` on locals (2.15). And a copy leaves a stale second name in scope: farin made that case to ESLint in 2015 and was turned down (3.7, 2.16).
11. **A new value does break things, mostly by going nowhere.** TheCombine's reducer had `return defaultState` turned into `state = defaultState`, and the reset did nothing for two and a half years. A method called `swapRenderers` swapped only its own parameters for nearly five. The default rule reports both (8.10, 8.12). The other kind is the one the reader's argument predicts, where later code wanted the original value. Searching for it in JavaScript found nothing, and reading the corpus found two, in Vite and Next.js (8.17). Python and Go have some too (8.14, 8.15), and `const` and `let` block the accidental form.

**What about the caller's object?**

12. **Two rules were asked for, 21 minutes apart, and they were always two questions.** New values became the default. Changes to the object became `props`, seven months later (3.1, 3.5).
13. **Fowler had no problem with changing the object.** The 1999 text objects only to pointing the variable somewhere else (2.1). Kotlin's docs show the same line in two lines of code (2.7), and nearly every other linter found draws it in the same place (2.10).
14. **`props` came from a real bug, and its correct fix breaks the default.** Sindre Sorhus gave the case: a function wrote a default into the caller's options. The fix shown there is `options = objectAssign({}, options)` (3.5).
15. **Stopping reassignment doesn't protect the object.** In an experiment, 7 of 10 people relying on Java's `final` still changed the data they meant to protect (7.24). TypeScript's `readonly` helps with arrays and leaves a hole for objects (6.3, 6.4).
16. **Even with `props` on, the rule misses most ways to do it.** `push`, `sort`, `Object.assign` and an alias all pass. ESLint has turned down closing two of those, and the top Stack Overflow answer recommends the alias (3.8, 3.9).
17. **Astro's bug passes the default rule and its fix fails it.** `values.class += …` added a class to the caller's object on every render, from 2022 to 2026. The fix is one line, `values = { ...values }`, and the default reports it (8.1). A `const` copy would have passed.
18. **On snippets cut from nine object bugs, the default reports none, and property checks report at least part of six.** `push`, `sort`, `Object.assign` and an alias are what's left. The projects are ones readers use: Supabase, Hono, Zod, Axios and Vite (8.18, 8.2 to 8.7).
19. **Plenty of good code changes what it's given.** Express puts the user on the request, and Redux Toolkit tells you to change `state` and warns against assigning to it, which is exactly where the default draws the line (9.1, 9.5). MDN says to copy a `reduce` accumulator, then says to change it, because copying is quadratic (9.8).

**How the rule got here**

20. **ESLint turned it on for itself for the reader**, and its maintainers have said the same in other threads (3.2, 3.3). The `arguments` reason on the docs page is true only outside strict mode (1.4).
21. **The speed argument was narrow and is long over.** It needed sloppy mode, `arguments` in the body and a reassigned parameter at once, and it ended with Node 8.3 in 2017 (5.1, 5.3). Airbnb's guide still carries it, and the maintainer it came from has said it may no longer be true (4.3).
22. **Airbnb turned `props` on and has spent a decade adding exceptions.** The list of exempt names went from 8 to 11, and the complaints are about reducers, requests and refs (4.2, 4.4, 4.5).
23. **Biome doesn't report a destructured parameter that's given a new value.** Oxlint and ESLint do. No report of it was found (3.11). Biome also stopped recommending the rule in version 2 (3.13).

**Agents**

24. **Benchmarks can't see a changed argument.** Neither HumanEval nor EvalPlus checks the input after the call. In a count of GPT-4's published answers, 7 of 163 change the caller's list and 15 reassign a parameter (10.3, 10.4, 10.5).
25. **Much of the public advice to agents on this is Ultracite's own old text.** Most public instruction files with the words `reassign function parameters` also name Ultracite, which wrote that line into projects for four months in 2025. Don't count them as independent support (10.12, 11.6).

## 1. What a parameter is

### 1.1 In Fortran, giving a parameter a new value could change a constant in the caller. VERIFIED

- **Citation:** ANSI X3J3/90.4, _FORTRAN 77 standard_, §15.9.3.2, https://wg5-fortran.org/ARCHIVE/Fortran77.html ; Microsoft, _PRB: Passing Constants to Subroutines in FORTRAN_ (Q35871), last reviewed 11 December 1995, https://techshelps.github.io/MSDN/KB/Source/fortran/q35871.htm ; comp.compilers 23-07-006, 15 July 2023, https://compilers.iecc.com/comparch/article/23-07-006
- **What it says:**
  - The standard says that when the caller passes a constant, the parameter "must not be redefined within the subprogram." When the caller passes a variable, it "may be defined or redefined within the subprogram."
  - Microsoft's article gives the reason: "FORTRAN passes by reference". Its example passes the literal `1.0` and adds to it. The program prints `1.000000`, then `2.000000` for the same literal, or crashes.
  - Thomas Koenig on comp.compilers: "I actually got bitten by that while using a mainframe". The moderator adds that Fortran II had constant arguments "you could change by mistake."
- **For the post:** Good opening fact. Here the variable and the caller's value were one thing, so assigning to a parameter really was a change to the caller. JavaScript doesn't work this way. The popular version, where 4 becomes 5, wasn't found in any source. The values found are 1.0 becoming 2.0, and 1 becoming 1024 in an Intel forum thread from 2007.
- **Text:** `scratchpad/pr-lit/A/text/f77ref.txt`, `scratchpad/pr-lit/A/text/mskb.txt`, `scratchpad/pr-lit/A/text/iecc.txt`, `scratchpad/pr-lit/A/text/intel-const.txt`

### 1.2 Later languages made the author choose: a local copy, the caller's variable, or a constant. VERIFIED

- **Citation:** _Revised Report on the Algorithmic Language ALGOL 60_, §4.7.3, https://www.masswerk.at/algol60/report.htm ; ISO 7185 _Pascal_, 6.6.3 (standardpascal.org, archived 2 May 2021) ; _Ada 83 Reference Manual_, 6.2, http://archive.adaic.com/standards/83lrm/html/lrm-06-02.html
- **What it says:**
  - ALGOL 60 call by value assigns the values "to variables local to this fictitious block". Call by name replaces the parameter with "the corresponding actual parameter".
  - A Pascal `var` parameter "shall denote the referenced variable during the activation."
  - An Ada `in` parameter: "The formal parameter is a constant and permits only reading".
- **For the post:** Ada 83 is an early language where assigning to an ordinary parameter is an error. These rules are about the variable. An Ada `in` parameter that holds an access value (a pointer) can still reach a changeable object, though the passage saved here doesn't say so.
- **Text:** `scratchpad/pr-lit/A/text/algol60.txt`, `scratchpad/pr-lit/A/text/pascal-p.txt`, `scratchpad/pr-lit/A/text/ada83-6.txt`

### 1.3 CLU named what JavaScript does: the variable is the callee's own, the object is shared. VERIFIED

- **Citation:** Liskov, Snyder, Atkinson and Schaffert, _Abstraction Mechanisms in CLU_, CACM 20(8), August 1977, https://doi.org/10.1145/359763.359789 ; Liskov et al., _CLU Reference Manual_, MIT/LCS/TR-225, 1979, §3.2, https://dspace.mit.edu/handle/1721.1/149509 ; Liskov, _A History of CLU_
- **What it says:**
  - 1977 paper: a called procedure "has no access to the variables of its caller." It may change mutable "argument objects (e.g. records)", and the caller sees that.
  - The 1979 manual names the technique call by sharing, because the "argument objects are shared between the caller and the called routine".
  - Liskov's history says that ruling out shared variables "seems to make it easier to reason about programs." On shared mutable objects making reasoning harder, Liskov writes: "This has not been our experience in using CLU."
- **For the post:** This is the exact model for `p = 1` against `p.x = 1`. It's also an early, credible voice saying that changing a shared object is fine. The 1977 paper describes the idea but doesn't use the term, so cite the 1979 manual for the name. The manual's text is OCR, and the word "by" in the name is garbled there.
- **Text:** `scratchpad/pr-lit/A/text/clu77.txt`, `scratchpad/pr-lit/A/text/clumanual.txt`, `scratchpad/pr-lit/A/text/cluhist.txt`

### 1.4 `p = 1` changes `arguments[0]` only in a sloppy function with a plain parameter list. VERIFIED

- **Citation:** ECMA-262, 10.2.11 and 10.4.4, https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html ; ECMA-262 5.1, 10.6, https://262.ecma-international.org/5.1/
- **What it says:** All of these have to be true for the link to exist:
  - the function is not strict (modules and class bodies always are);
  - it doesn't have "a rest parameter," a default value or a destructured parameter;
  - the argument was actually passed, since only passed indexes are linked.
  - Otherwise `arguments` is "simply a copy of the arguments passed to the function".
- **My check (2026-12-29, Node 24.14.1):** `a = 2; return arguments[0]`, called with 1, returned 2 in a sloppy function and `undefined` when nothing was passed. It returned 1 in a strict function, an ES module, a class method, and with a default, rest or destructured parameter. `a.x = 2` in a strict function was still visible through `arguments[0].x`.
- **For the post:** ESLint's documented reason about `arguments` is true only for old-style code. It says nothing about the object, which is shared in every mode.
- **Text:** `scratchpad/pr-lit/A/text/fdi.txt`, `scratchpad/pr-lit/A/text/es5.txt`

### 1.5 Strict mode ended the link to make the language saner, and TC39 disagreed about whether it caused bugs. VERIFIED

- **Citation:** Lars Hansen, _ES4 draft: strict mode_, es-discuss, April 2008, https://esdiscuss.org/topic/es4-draft-strict-mode ; Ecma/TC39/2008/107, minutes of 18 December 2008, https://archives.ecma-international.org/2008/TC39/tc39-2008-107.pdf ; _Bait taken: Arguments about arguments_, es-discuss, January 2009, https://esdiscuss.org/topic/bait-taken-arguments-about-arguments ; Ecma/TC39/2009/008, minutes of 28 to 29 January 2009
- **What it says:**
  - The December minutes: "this is so that the language is more sane". They record objections from Brendan Eich and Maciej Stachowiak (the minutes give first names only).
  - Mark S. Miller called the link "more of a source of buggy behavior than a feature used" on purpose. Brendan Eich answered: "Parameter aliasing is not a source of bugs in my experience."
  - January 2009: agreed that "in strict mode there is no joining of arguments objects to local variables."
  - The thread on Hansen's ES4 draft also records an idea the draft didn't adopt: in a strict function where `arguments` is visible, "the formals should be made read-only". The saved text runs the draft and replies together, so don't name who suggested it.
- **For the post:** Read-only parameters came up for one narrow case and weren't adopted. Strict mode removed the surprise without banning the assignment. Don't say the committee agreed the link caused bugs.
- **Text:** `scratchpad/pr-lit/A/text/esd-es4strict.txt`, `scratchpad/pr-lit/A/text/tc39-2008-107.txt`, `scratchpad/pr-lit/A/text/esd-bait.txt`, `scratchpad/pr-lit/A/text/tc39-2009-008.txt`

## 2. The refactoring, and what other languages do

### 2.1 Fowler's 1999 refactoring objects to the variable and says changing the object is fine. VERIFIED

- **Citation:** Martin Fowler, _Refactoring_, 1st edition, 1999, _Remove Assignments to Parameters_, p. 131. Read in SourceMaking's reproduction, archived 24 December 2012, http://web.archive.org/web/20121224065858/http://sourcemaking.com/refactoring/remove-assignments-to-parameters . Page number and summary confirmed by Fowler's own catalogue (archived 2013).
- **What it says:**
  - On the object: "I have no problems with doing something to the object that was passed in". Then: "I do that all the time."
  - On the variable: "I just object to changing foo to refer to another object entirely".
  - The code comments: `foo.modifyInSomeWay(); // that's OK` and `foo = anotherObject; // trouble and despair will follow you`.
  - First reason: "lack of clarity and to confusion between pass by value and pass by reference".
  - Second reason, inside the body: "It is much clearer if you use only the parameter to represent" what was passed in, "because that is a consistent usage."
  - On `final`: "I always treat my parameters as final", though Fowler rarely marks them.
- **For the post:** The best single source. It draws the same line as `no-param-reassign` at its default, and half of its reason is Hayden's: the reader. The book itself wasn't opened, so credit the text to the reproduction or check it against a copy before quoting at length.
- **Text:** `scratchpad/pr-lit/A/text/sm12.txt`, `scratchpad/pr-lit/A/text/sm13.txt`, `scratchpad/pr-lit/A/text/fowler-wb2.txt`, `scratchpad/pr-lit/A/text/se207764.txt`

### 2.2 Fowler's own fix copies the parameter and reassigns the copy three times. VERIFIED

- **Citation:** as 2.1, _Mechanics_ and _Example_
- **What it says:** The mechanics are "Create a temporary variable for the parameter." and "Change the assignment to assign to the temporary variable." The example:

```java
// before
if (inputVal > 50) inputVal -= 2;
if (quantity > 100) inputVal -= 1;
if (yearToDate > 10000) inputVal -= 4;
return inputVal;

// after
int result = inputVal;
if (inputVal > 50) result -= 2;
if (quantity > 100) result -= 1;
if (yearToDate > 10000) result -= 4;
return result;
```

- **For the post:** The original refactoring moves the reassignment and doesn't remove it. The method has as many assignments as before, plus one. What the reader gains is that `inputVal` always means what was passed in, and the changing value has an honest name. That's the fair answer to the `let value = p` gap. A copy called `value` or `p2` gets much less.
- **Text:** `scratchpad/pr-lit/A/text/sm12.txt`

### 2.3 The 2018 edition folds it into Split Variable: one job for each variable. VERIFIED for the change, UNVERIFIED for the book's wording

- **Citation:** Martin Fowler, _Changes for the 2nd Edition of Refactoring_, https://martinfowler.com/articles/refactoring-2nd-changes.html ; _Split Variable_, https://refactoring.com/catalog/splitVariable.html ; 1st edition _Split Temporary Variable_ in SourceMaking's reproduction, archived 24 December 2012 ; kaiosilveira/split-variable-refactoring, 2024, https://github.com/kaiosilveira/split-variable-refactoring
- **What it says:**
  - Fowler's table marks _Remove Assignments to Parameters_ (p. 131) as replaced by _Split Variable_. The new page lists it as an alias. Its example turns one reused `temp` into `const perimeter` and `const area`.
  - The 1999 _Split Temporary Variable_ has the general argument. A variable set more than once is a sign of "more than one responsibility within the method." And: "Using a temp for two different things is very confusing for the reader."
  - It exempts loop variables and collecting variables. For `i = i + …` it says "so don’t split it."
  - Kaio Silveira's worked repository says the 2018 book has a second example, about a parameter. Its end state is `let result = inputValue; if (inputValue > 50) result = result - 2; …`, so the copy is still reassigned.
- **For the post:** The principle is one job for each variable, not one assignment. That covers any variable, as Hayden's reason does, but it lets a running total be reassigned. The 2018 book wasn't opened. The parameter example rests on a reader's repository, so say so or check the book.
- **Text:** `scratchpad/pr-lit/A/text/fowler-changes.txt`, `scratchpad/pr-lit/A/text/fowler-split.txt`, `scratchpad/pr-lit/A/text/fowler-splitwb.txt`, `scratchpad/pr-lit/A/text/kaio.txt`

### 2.4 The objection: a rule against assigning to parameters is met by copying and reassigning the copy. Negative finding, with two near misses. VERIFIED

- **Citation:** Swift Evolution SE-0003, https://github.com/swiftlang/swift-evolution/blob/main/proposals/0003-remove-var-parameters.md ; Software Engineering Stack Exchange 441454, _Reassign parameter to local variable_, 5 October 2022, https://softwareengineering.stackexchange.com/questions/441454
- **What it says:**
  - Nobody was found saying outright that the copy keeps the reassignment and only quiets the rule.
  - SE-0003 comes closest. Its migration is `var i = i`, and it warns that shadowing "is not necessarily an ideal fix and may indicate an" anti-pattern.
  - Barmar asks whether `let variable = parameter;` is "just some cargo-cult practice that some programming teachers pass on". The question is about copies in general, many of them never reassigned. No answer mentions a lint rule.
  - On ESLint's own tracker, the alias trick was raised about objects (3.8), and in 2015 farin argued the other way: a second name leaves the unsafe value in scope (3.7).
- **Searches:** web search for the criticism with `no-param-reassign`; Stack Exchange (`reassign parameter`, and title `parameter` with body `reassign`); Hacker News comments (`no-param-reassign`, `"reassigning parameters"`, `"assign to parameters"`).
- **For the post:** The gap looks like the post's own point. Say it plainly and don't credit it to anyone. A short search can't prove that nobody has said it.
- **Text:** `scratchpad/pr-lit/A/text/se0003.txt`, `scratchpad/pr-lit/A/text/se-reassign.txt`, `scratchpad/pr-lit/A/text/se441454.txt`, `scratchpad/pr-lit/A/text/hn1.txt`

### 2.5 The closest match to Hayden's reason: a value that changes has to be held in the reader's head. ANECDOTAL

- **Citation:** David Arno, answer 369451 to _Is there a reason to not modify values of parameters passed by value?_, Software Engineering Stack Exchange, 16 April 2018, score 21 (top answer), https://softwareengineering.stackexchange.com/a/369451
- **What it says:**
  - Arno treats parameters and local variables alike: "both should be treated as immutable by default."
  - "it makes the code easier to 'execute in my head'"
  - With variables that keep changing, "I now have to remember the current state of those variables".
  - The second reason is names. `r = r * r; r = Math.Pi * r;` becomes `rSquared` and `area`.
  - PMah, on the same question in 2024, says the problem in `radius = radius * radius` is that "the name `radius` no longer makes sense."
  - The question's author takes the other side: parameters are "nothing more than local variables initialized by the syntax of calling the method".
- **For the post:** The clearest statement of the reason that covers any variable. It's one developer's experience and says so. It isn't evidence.
- **Text:** `scratchpad/pr-lit/main/text/se-369449.txt`, `scratchpad/pr-lit/A/text/se369449a.txt`, `scratchpad/pr-lit/A/text/se369449.txt`

### 2.6 Rust, Swift, Kotlin and Scala make the unchanging variable the default, mostly for the reader. VERIFIED

- **Citation:** _The Rust Programming Language_, ch. 3.1, https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html ; _The Swift Programming Language_, _The Basics_ and _Functions_, https://github.com/swiftlang/swift-book ; Kotlin _Coding conventions_, _Immutability_, https://kotlinlang.org/docs/coding-conventions.html ; _Scala 3 Book_, https://docs.scala-lang.org/scala3/book/taste-vars-data-types.html
- **What it says:**
  - **Rust** gives the most reasoning. When a value won't change, "you don’t have to keep track of it yourself." The code is "easier to reason through." And `mut` "conveys intent to future readers of the code". It also leaves room: the choice "depends on what you think is clearest in that particular situation." In Rust, `mut` on a binding also governs changing the object through it.
  - **Swift:** when a stored value won't change, "always declare it as a constant with the `let` keyword." On parameters: "Function parameters are constants by default."
  - **Kotlin:** use `val` for locals and properties "if they are not modified after initialization."
  - **Scala:** "You should always create a variable with val, unless there’s a reason" to need a mutable one.
- **For the post:** Good support for the wider idea. Be exact about its strength. All four tell you to mark a variable that doesn't change, and none forbids one that does. For locals they make reassignment visible. Only for parameters do Kotlin and Swift forbid it. `val`, and `let` holding a class instance, still allow a change to the object.
- **Text:** `scratchpad/pr-lit/A/text/rust-var.txt`, `scratchpad/pr-lit/A/text/swift-basics.txt`, `scratchpad/pr-lit/A/text/swift-func.txt`, `scratchpad/pr-lit/A/text/kot-effective.txt`, `scratchpad/pr-lit/A/text/scala-vars.txt`

### 2.7 Kotlin had changeable parameters and removed them in 2013, because people read them as pass by reference. VERIFIED

- **Citation:** Andrey Breslav, _Kotlin M5.1_, JetBrains blog, 27 February 2013, https://blog.jetbrains.com/kotlin/2013/02/kotlin-m5-1/ ; Kotlin docs, _Functions_, https://kotlinlang.org/docs/functions.html
- **What it says:**
  - "The main reason is that this was confusing: people tend to think" it passes by reference, "which we do not support".
  - The other reason: "mutating parameters is no good style".
  - Today's docs: "Function parameters are read-only inside the function body (implicitly declared as val)". Their example allows `counter.value = 0` and rejects `counter = Counter(0)`.
- **For the post:** A language made this rule a compile error and drew the same line as the lint rule. The docs' example is the shortest illustration of the two halves found anywhere. The release is M5.1, not M5.
- **Text:** `scratchpad/pr-lit/A/text/kotlin-m51.txt`, `scratchpad/pr-lit/A/text/kot-docs.txt`

### 2.8 Swift 3 removed `var` parameters for the same reason, and admitted they were handy. VERIFIED

- **Citation:** Ashley Garland, SE-0003, _Removing `var` from Function Parameters_, implemented in Swift 3.0 ; Chris Lattner, decision note, 29 January 2016, https://forums.swift.org/t/se-0003-removing-var-from-function-parameters-and-pattern-matching/1230
- **What it says:**
  - The proposal says `var` was "optimizing for a line of code at the cost of confusion with `inout`".
  - "`var` is often confused with `inout` in function parameters."
  - Lattner calls it "convenient sugar that defines away some minor boilerplate (the shadowing copy)", and an "implementation detail being foisted on the interface".
- **For the post:** Swift's reason is confusion about what the caller sees, not a body that's hard to follow. Swift expected the copy, so it didn't claim to reduce reassignment.
- **Text:** `scratchpad/pr-lit/A/text/se0003.txt`, `scratchpad/pr-lit/A/text/swift3.txt`

### 2.9 Standard Smalltalk forbids it, and debugging was the reason one implementer gives. VERIFIED

- **Citation:** NCITS J20 draft standard, revision 1.9, December 1997, §3.4.1 ; Eliot Miranda, pharo-dev, 20 March 2014
- **What it says:**
  - The draft: "The bindings of argument names are constant bindings." Objects they hold "remain subject to possible modification".
  - Miranda: "It was a decision of the language designers to forbid assignment to arguments", made "to allow debugging." My gloss, not Miranda's words: a stopped method still shows what it was called with.
- **For the post:** This explains why the brief's lead about Beck finds nothing. A search of a draft of _Smalltalk Best Practice Patterns_ for "assign" found no advice on parameters, and Smalltalk already forbids it. Don't cite Beck for this. Miranda points to the Smalltalk-80 blue book, which wasn't opened.
- **Text:** `scratchpad/pr-lit/A/text/ansi-st.txt`, `scratchpad/pr-lit/A/text/pharo1.txt`, `scratchpad/pr-lit/A/text/pharo2.txt`, `scratchpad/pr-lit/A/text/beck-sbpp.txt`

### 2.10 Every linter found watches the variable, not the object, and nearly all leave the rule off by default. VERIFIED

- **Citation:** in the table; all read 29 December 2026
- **What it says:**

| Tool and rule | Variable | Object | On by default? |
| --- | --- | --- | --- |
| Checkstyle `ParameterAssignment` | yes | no | No: in neither `sun_checks` nor `google_checks` |
| Checkstyle `FinalParameters` | yes, by requiring `final` | no | In `sun_checks`, not `google_checks` |
| PMD `AvoidReassigningParameters` | yes | no | No: commented out in the quickstart ruleset |
| Error Prone `Var` | yes, and locals | no | No: in `DISABLED_CHECKS`, though its page shows a severity of `WARNING` |
| IntelliJ `AssignmentToMethodParameter` | yes | not shown | No: `enabledByDefault="false"` |
| Eclipse JDT `parameterAssignment` | yes | no | No: `ignore` |
| Dart `parameter_assignments` | yes | no | No: in neither `lints` nor `flutter_lints` |
| Go revive `modifies-parameter` | yes | only `slices.Delete` and `slices.DeleteFunc` | No |
| Go staticcheck `SA4009` | only when the value was never read | no | Yes |
| RuboCop `Lint/ShadowedArgument` | only when the value was never read | no | Yes |
| cppcheck's MISRA C 17.8 check | yes | no | No: it's in an addon |

- **For the post:** ESLint's default matches the field. `props: true` is the unusual part, since no equivalent was found elsewhere. The field also treats the rule as a style choice. Apart from Checkstyle's Sun preset, the two on by default are the ones that catch a likely bug (see 2.12). The IntelliJ page says "modification" too, but its source wasn't found, so don't claim what that covers.
- **Text:** `scratchpad/pr-lit/A/text/cs-pa.txt`, `scratchpad/pr-lit/A/text/cs-sun.txt`, `scratchpad/pr-lit/A/text/cs-google.txt`, `scratchpad/pr-lit/A/text/pmd-quick.txt`, `scratchpad/pr-lit/A/text/pmd-src.txt`, `scratchpad/pr-lit/A/text/ep-src.txt`, `scratchpad/pr-lit/A/text/ijinsp.txt`, `scratchpad/pr-lit/A/text/intellij-xml.txt`, `scratchpad/pr-lit/A/text/eclipse.txt`, `scratchpad/pr-lit/A/text/dart-core.txt`, `scratchpad/pr-lit/A/text/flutter-lints.txt`, `scratchpad/pr-lit/A/text/revive-src.txt`, `scratchpad/pr-lit/A/text/revive-toml.txt`, `scratchpad/pr-lit/A/text/staticcheck.txt`, `scratchpad/pr-lit/A/text/rubocop.txt`, `scratchpad/pr-lit/A/text/cppcheck.txt`

### 2.11 The reasons these tools give are about the reader, and none cites a study. VERIFIED (Datadog and SonarSource: Vendor)

- **Citation:** PMD, https://docs.pmd-code.org/latest/pmd_rules_java_bestpractices.html ; Checkstyle, https://checkstyle.org/checks/misc/finalparameters.html and https://checkstyle.org/checks/coding/parameterassignment.html ; Error Prone `Var` ; revive, _RULES_DESCRIPTIONS.md_ ; C# guideline AV1568, https://github.com/dennisdoomen/CSharpGuidelines (5.6.0) ; Dart, https://dart.dev/tools/linter-rules/parameter_assignments ; SonarSource RSPEC-1226, public web page, archived 6 October 2022 ; refactoring.guru ; Datadog Java rule
- **What it says:**
  - **PMD** has the fullest reason: it "can make the code more difficult to understand", because code is "read with the assumption that parameter values don’t change". So an assignment breaks "the principle of least astonishment". Its fix "allows you to assign a new name".
  - **Checkstyle:** changing a parameter "can be confusing and should be avoided." Also "often considered poor programming practice."
  - **Error Prone:** "accidentally modifying a reference is a potential source of bugs." This covers locals too.
  - **revive:** "A function that modifies its parameters can be hard to understand."
  - **C# AV1568:** "the name usually does not reflect the purpose of the temporary variable."
  - **Dart:** "arbitrarily reassigning parameters is usually a mistake."
  - **SonarSource:** "it reduces code readability because developers won't be able" to tell the original value from a temporary one.
  - **refactoring.guru:** several values in one parameter make it hard to know what it holds "at any particular point in time."
  - **Datadog** sets a size: "acceptable to reassign parameters in small functions, smaller than 20 lines."
- **For the post:** Three reasons repeat: readers assume a parameter still holds what was passed, the name stops fitting, and beginners expect the caller to see it. The first two are Hayden's. All are assertions, so none can support a claim that the rule helps. Copying to a well-named variable answers the first two and leaves a changing local.
- **Text:** `scratchpad/pr-lit/A/text/pmd-bp.txt`, `scratchpad/pr-lit/A/text/cs-fp.txt`, `scratchpad/pr-lit/A/text/cs-pa.txt`, `scratchpad/pr-lit/A/text/ep-var.txt`, `scratchpad/pr-lit/A/text/revive.txt`, `scratchpad/pr-lit/A/text/av1568.txt`, `scratchpad/pr-lit/A/text/dart-pa.txt`, `scratchpad/pr-lit/A/text/sonar-wb.txt`, `scratchpad/pr-lit/A/text/guru.txt`, `scratchpad/pr-lit/A/text/dd-java.txt`

### 2.12 The versions that are on by default report only a parameter overwritten before it was read. VERIFIED

- **Citation:** RuboCop, _Lint/ShadowedArgument_, https://docs.rubocop.org/rubocop/1.82/cops_lint.html ; Staticcheck, _SA4009_, https://staticcheck.dev/docs/checks/
- **What it says:**
  - RuboCop's message is `Argument %<argument>s was shadowed by a local variable before it was used.` It allows `foo = foo + 42`, because the original value was read.
  - Staticcheck: "A function argument is overwritten before its first use".
- **For the post:** A useful contrast. If the caller's value is thrown away unread, something is probably wrong. If it's trimmed or given a default, that's style. Both rules are about the variable.
- **Text:** `scratchpad/pr-lit/A/text/rubocop.txt`, `scratchpad/pr-lit/A/text/rubocop-src.txt`, `scratchpad/pr-lit/A/text/staticcheck.txt`

### 2.13 Python has no such rule in Ruff or Pylint, and its best-known parameter fix is a reassignment. VERIFIED

- **Citation:** Ruff B006, https://docs.astral.sh/ruff/rules/mutable-parameter-default/ ; Ruff PLR1704 ; wemake-services/wemake-python-styleguide#2128, opened 31 July 2021, https://github.com/wemake-services/wemake-python-styleguide/issues/2128 ; [python/mypy#5522](https://github.com/python/mypy/issues/5522) and [#11076](https://github.com/python/mypy/issues/11076) ; [matrix-org/synapse#10439](https://github.com/matrix-org/synapse/issues/10439)
- **What it says:**
  - B006 is about the object. A list used as a default is shared, so "those modifications will persist across calls". The suggested fix is `if some_list is None: some_list = []`, which gives the parameter a new value.
  - PLR1704 reports a parameter reused by `for`, `with` or `except`, not a plain `p = 1`.
  - MadLittleMods asked wemake for a copy of ESLint's rule after a bug in Synapse. In the simplified case, a loop reuses the parameter `context`, and later code reads the wrong one. The reason given is Hayden's: the name "masks the original argument passed in."
  - sobolevn liked the idea but raised the `None` default. The issue closed in January 2022, and no such rule is in the current source.
  - On the mypy side, Ivan Levkivskyi had left `Final` off parameters: "I didn't see many bugs related to shadowing an argument in function bodies". #11076, which asks for it, is still open.
- **For the post:** By the reporter's account, Synapse is a real bug that a rule like ESLint's default would have reported. It was a loop reusing a name, so PLR1704's narrow version is close to it. The `None` default shows the two halves pulling apart: reassigning the variable is what protects the shared object. The brief's `PLW` lead is wrong, since that rule is about loop names.
- **Text:** `scratchpad/pr-lit/A/text/ruff-b006.txt`, `scratchpad/pr-lit/A/text/ruff-rules.txt`, `scratchpad/pr-lit/A/text/wemake2128.txt`, `scratchpad/pr-lit/A/text/wps-rules.txt`, `scratchpad/pr-lit/A/text/mypy5522.txt`, `scratchpad/pr-lit/A/text/mypy11076.txt`, `scratchpad/pr-lit/A/text/synapse10439.txt`

### 2.14 The opposite view, from C: reusing a parameter makes a program shorter. VERIFIED (text read in an unofficial copy)

- **Citation:** Kernighan and Ritchie, _The C Programming Language_, §1.8. Read at https://robr-01.github.io/C-Programming-Language/book/Chapter1/1-8.html
- **What it says:**
  - "Call by value is an asset, however, not a liability."
  - It leads to "more compact programs with fewer extraneous variables", because parameters are "conveniently initialized local variables in the called routine."
  - The example counts the parameter down: `for (p = 1; n > 0; --n)`. This is safe because "Whatever is done to n inside power has no effect" on the caller.
- **For the post:** The strongest source on the other side, and it's a readability claim too: fewer names to follow. It's about the variable only. The same section warns that arrays are different, because the function can change the caller's elements. Check a printed copy before quoting.
- **Text:** `scratchpad/pr-lit/A/text/knr18.txt`

### 2.15 A Rust designer wanted to drop `mut` on locals, and said not knowing had never been a stumbling block. VERIFIED

- **Citation:** Niko Matsakis, _Focusing on ownership_, 13 May 2014, https://smallcultfollowing.com/babysteps/blog/2014/05/13/focusing-on-ownership/
- **What it says:**
  - "I would like to remove the distinction between immutable and mutable locals".
  - It grants the value of `mut`: "when I’m reading the code, I know which variables may be reassigned."
  - But after years of reading C++, "I’ve never noticed this as a major stumbling block." The same goes for Java, JavaScript, Python and Ruby.
  - On safety: "Rust programs would be equally sound if you just declared all bindings as mut."
- **For the post:** The best counterweight to 2.6, from inside Rust. A local's reassignment is easy for a compiler to see, and a local change can't surprise other code. Sharing plus change is what causes trouble, and that's the object half. Rust kept `mut`.
- **Text:** `scratchpad/pr-lit/A/text/niko.txt`

### 2.16 C#, C++ and Java writers turned down marking every parameter, because the marks are noise. VERIFIED (blog posts: ANECDOTAL)

- **Citation:** dotnet/csharplang#188, closed as not planned 3 October 2024, https://github.com/dotnet/csharplang/issues/188 ; [dotnet/csharplang#8478](https://github.com/dotnet/csharplang/issues/8478) ; _C++ Core Guidelines_, Con.1, ES.25 and ES.26, https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines ; Heinz M. Kabutz, _Final Parameters and Local Variables_, JavaSpecialists 207, 27 December 2012, https://www.javaspecialists.eu/archive/Issue207-Final-Parameters-and-Local-Variables.html ; _final is Needless Noise, Change my Mind_, https://twentylemon.github.io/thoughts/java-final.html
- **What it says:**
  - **C#** won't add `readonly` locals: "we do not feel that the noise from adding `readonly` as a local modifier" is worth it. Parameters were split off to #8478, where part of the team saw "an attractive nuisance more than a helpful addition." No decision is recorded there.
  - **C++** wants `const` on locals that don't change, and exempts parameters: "don't enforce this rule for function parameters." Its reason is that they're "rarely mutated". ES.26 says "Don't use a variable for two unrelated purposes", for "Readability and safety."
  - **Kabutz** says `final` everywhere "just clutters it with unnecessary text", but adds: "Similarly, I try to not change local variables."
  - **twentylemon** goes further and defends `input = input.toLowerCase()`. A second name "allows you to misuse input instead of inputLower".
- **For the post:** Most of this objects to the keyword, not the habit. A lint rule needs no keyword, so that objection doesn't reach it. The last one does reach it: a copy leaves two values in scope, and the stale one can be used by mistake. That's the best argument against the rule for a cleaned-up input.
- **Text:** `scratchpad/pr-lit/A/text/csl188.txt`, `scratchpad/pr-lit/A/text/csl8478.txt`, `scratchpad/pr-lit/A/text/cpp-core.txt`, `scratchpad/pr-lit/A/text/kabutz.txt`, `scratchpad/pr-lit/A/text/twentylemon.txt`

## 3. The rule in each linter

### 3.1 ESLint's rule was asked for as two rules, 21 minutes apart: one for giving a parameter a new value, one for changing its object. The first shipped in March 2015, and the second became an option four months later. VERIFIED

- **Citations:** eslint/eslint#1599, _Rule suggestion: Don't reassign function parameters_, lxanders, 22 December 2014, https://github.com/eslint/eslint/issues/1599 . eslint/eslint#1600, _Rule suggestion: Avoid modifying object references_, lxanders, same day, https://github.com/eslint/eslint/issues/1600 . eslint/eslint#2036, _New: no-param-reassign rule (fixes #1599)_, burnnat, merged 18 March 2015, https://github.com/eslint/eslint/pull/2036 . eslint/eslint#3078, _Update: `props` option of `no-param-reassign` (fixes #1600)_, mysticatea, merged 23 July 2015, https://github.com/eslint/eslint/pull/3078
- **What it says:**
  - lxanders on the first: reusing parameters "feels often like a code smell for me". They asked for a rule that is "turned off by default".
  - Nicholas C. Zakas, ESLint's creator, in the thread: "I sometimes reassign to named parameters but never to `arguments`".
  - The rule shipped in v0.18.0 (28 March 2015), and `props` in v1.0.0-rc-2 (23 July 2015). `props` is off by default and the rule isn't in `recommended`.
- **For the post:** the two halves were separate requests from the start, by one person. Putting both in one rule, with one half off, was a way to ship it. That's why the rule's name covers only the half it reports.
- **Text:** `scratchpad/pr-lit/main/text/es-1599.txt`, `scratchpad/pr-lit/main/text/es-1600.txt`, `scratchpad/pr-lit/main/text/es-2036.txt`, `scratchpad/pr-lit/main/text/es-3078.txt`, `scratchpad/pr-lit/main/text/eslint-cl.txt`, `scratchpad/pr-lit/main/text/es-doc.txt`

### 3.2 When ESLint turned the rule on for its own code, the reason was the reader. A maintainer agreed with the rule and said they always end up with exceptions. VERIFIED

- **Citation:** eslint/eslint#10065, _Chore: enable no-param-reassign on ESLint codebase_, not-an-aardvark (Teddy Katz), merged 8 March 2018, https://github.com/eslint/eslint/pull/10065
- **What it says:**
  - Katz: reassigning "generally makes code harder to read", because "it's not possible to skip over a part of a function" and assume "the parameter names still refer to the same objects".
  - A second reason: after the assignment, the JSDoc comment on the parameter is wrong for the new value.
  - Ilya Volodin: "I ended up creating a bunch of exceptions, which is annoying". In review they called it a good rule that they always enable.
- **For the post:** the best primary statement of Hayden's reason by somebody who maintains the rule. It's an argument, not a measurement. The point about skipping is testable, and section 7 has the nearest tests.
- **Text:** `scratchpad/pr-lit/main/text/es-10065.txt`

### 3.3 ESLint's maintainers say the rule is about style and confusion, not the `arguments` object. The docs still open with `arguments`. VERIFIED

- **Citations:** eslint/eslint#8283, _no-param-reassign reports error on destructured argument assignment which would not mutate the arguments object_, hoistedvar, 18 March 2017, https://github.com/eslint/eslint/issues/8283 . eslint/eslint#15692, _Rule Change: no-param-reassign shouldn't stress over reassigning to destructured paramaters_, cha0s, 10 March 2022, https://github.com/eslint/eslint/issues/15692 . ESLint docs, _no-param-reassign_, https://eslint.org/docs/latest/rules/no-param-reassign . eslint/eslint#17484, _Change Request: no-param-reassign doc page mention strict mode_, stephen-hardy, 21 August 2023, https://github.com/eslint/eslint/issues/17484
- **What it says:**
  - Katz, 2017: the main purpose "is to avoid reassignment because it can cause confusion for developers". Variables in the parameter list should be treated "as if they were declared with `const`".
  - Milos Djermanovic, 2022: "Since `arguments` are rarely used in ES6+, this rule is mostly stylistic."
  - The docs open by saying a new value "will also mutate the `arguments` object when not in `strict` mode". The strict-mode part was added after #17484. Under _When Not To Use It_, the rule "is not necessary to protect against arguments object mutation in ESM modules".
  - The docs also say assignment to a parameter "is unintended and indicative of a mistake or programmer error", often. They cite nothing for how often.
- **For the post:** both issues ask why a destructured parameter is reported when it can't touch `arguments`. The answer both times is that the rule means the names. Biome leaves that case out (3.11).
- **Text:** `scratchpad/pr-lit/main/text/es-8283.txt`, `scratchpad/pr-lit/main/text/es-15692.txt`, `scratchpad/pr-lit/main/text/es-doc.txt`, `scratchpad/pr-lit/main/text/es-17484.txt`

### 3.4 The docs' only further reading is a blog post from April 2011 about one surprise: writing to a named parameter also wrote to `arguments[0]`. VERIFIED

- **Citations:** Patrick Bacon, _JavaScript: Don't Reassign Your Function Arguments_, Atomic Object, 10 April 2011, https://spin.atomicobject.com/2011/04/10/javascript-don-t-reassign-your-function-arguments/ . JSLint, `jslint.js` of 17 December 2012, https://github.com/douglascrockford/JSLint/blob/1423318a469ba9598c46bd91524d16975534110c/jslint.js . JSHint, `src/messages.js`, https://github.com/jshint/jshint/blob/main/src/messages.js
- **What it says:**
  - Bacon set a default for a function that took two or three arguments. Setting the last parameter also changed `arguments[0]`. The advice is general: it's "not a good idea to reassign the parameter variables inside a function", and in JavaScript "a really bad idea".
  - JSLint's build of December 2012 had `Do not mutate parameter '{a}' when using 'arguments'.` It reported a new value for a parameter only in a function that also used `arguments`. The build of 21 December 2011 has no such message.
  - JSHint has no option for new values. Its `W143` warns about assigning to properties of a mapped `arguments` object.
- **For the post:** JSLint reported the case that can bite and nothing else. ESLint, two years later, reports every new value. The hazard needs sloppy mode, so no ES module has it (see section 1).
- **Text:** `scratchpad/pr-lit/main/text/atomic.txt`, `scratchpad/pr-lit/main/text/jslint-2012a.txt`, `scratchpad/pr-lit/main/text/jslint-2011a.txt`, `scratchpad/pr-lit/main/text/jshint-msg.txt`

### 3.5 The case for `props` was a real, repeated bug: a module that changed its caller's options. The fix its author called correct gives the parameter a new value, so the default rule reports it. VERIFIED

- **Citation:** Sindre Sorhus, quoted by Nicholas C. Zakas in eslint/eslint#1600, 18 June 2015, https://github.com/eslint/eslint/issues/1600#issuecomment-113007156
- **What it says:**
  - The bug is setting a default on the caller's object: "we're now suddenly modifying the user supplied object". It's "an easy mistake to make" and leads to bugs that are "really hard to track down". Sorhus had seen it "in countless of modules and code".
  - The solution given is `options = objectAssign({}, options);` and then `options.foo = …`. That's a new value for the parameter.
  - gyandeeps pointed out that the copy is shallow. Zakas answered: "don't worry about anything that needs path analysis".
- **My check (29 December 2026):** Oxlint 1.99.0 reports `p = { ...p };` at the default. With `props` on it also reports the `p.x = 1` after it, though by then `p` is the function's own copy.
- **For the post:** the clearest example of the two halves pulling against each other. The safe repair for the caller is a violation for the reader, unless the copy gets its own name.
- **Text:** `scratchpad/pr-lit/main/text/es-1600.txt`, `scratchpad/pr-lit/main/text/alias.txt`, `scratchpad/pr-lit/main/text/run-alias.txt`

### 3.6 People have asked for the second half alone, because a new value is harmless to the caller. ESLint said the rule would need another name, and closed it twice. VERIFIED

- **Citations:** eslint/eslint#3814, _Rule Suggestion: PropsOnly option for no-param-reassign_, jonathanrdelgado, 16 September 2015, https://github.com/eslint/eslint/issues/3814 . eslint/eslint#9859, _Allow to have mutation protection without reasignment one in no-param-reassign rule_, klis87, 19 January 2018, https://github.com/eslint/eslint/issues/9859 . airbnb/javascript#2485, _Ignore property modifications on params named "state"_, openjck, 21 October 2021, open, https://github.com/airbnb/javascript/issues/2485
- **What it says:**
  - Volodin in #3814: "we would need to rename this rule".
  - klis87: "reasigning is 100% safe as this doesn't mutate function param", while changing its properties "causes a side effect". Closed for want of consensus.
  - Jordan Harband, who maintains Airbnb's config, wanted the reverse for Redux state: "If there was a way to prevent reassignment but allow mutation". For one name that's what the exempt list does, and it's what the default does for every name.
- **For the post:** the strongest statement of the opposite view. It's right about the caller and doesn't mention the reader. No linter here can report only the change to the object.
- **Text:** `scratchpad/pr-lit/main/text/es-3814.txt`, `scratchpad/pr-lit/main/text/es-9859.txt`, `scratchpad/pr-lit/main/text/abn-2485.txt`

### 3.7 ESLint has turned down every request to exempt a new value: at the top of a function, for primitives, for defaults, by name. VERIFIED

- **Citations:** eslint/eslint#3652, _Proposal: add 'allowOnTop' option to no-param-reassign rule_, farin, 4 September 2015, https://github.com/eslint/eslint/issues/3652 . eslint/eslint#13935, _primitives should not trigger the no-param-reassign error_, skyleguy, 17 December 2020, https://github.com/eslint/eslint/issues/13935 . eslint/eslint#14189, _Option to allow reassigning default parameters when no-param-reassign is set_, zviwex, 9 March 2021, https://github.com/eslint/eslint/issues/14189 . eslint/eslint#15628, _Rule Change: no-param-reassign, option to ignore reassignment at the top of the function_, iliubinskii, 21 February 2022, https://github.com/eslint/eslint/issues/15628 . eslint/eslint#16367, _Rule Change: There should be a way to specify ignores for no-param-reassign_, DamienCassou, 30 September 2022, https://github.com/eslint/eslint/issues/16367
- **What it says:**
  - farin wanted `data = _.clone(data)` as the first line, on purpose: "I want to hide original variable to prevent unwanted access to unsafe origin."
  - Harband, in that thread in 2017: "Reassignment isn't bad because it has side effects"; it's bad because "you should just make a new variable, for clarity".
  - Zakas in 2022: "we actually aren't making any further updates to rules that enforce stylistic preferences".
  - DamienCassou counted 423 reports in one codebase. 168 were a parameter called `my` and 183 one called `spec`, both given a default on the first line. They called the other 72 "real problems".
- **For the post:** farin's point is the best argument for reusing the name. With a second name, the unsafe value stays in scope. The 423 are one team's count, and 83% of them (351, my sum) were defaults at the top of a function, the form a reader is least likely to miss.
- **Text:** `scratchpad/pr-lit/main/text/es-3652.txt`, `scratchpad/pr-lit/main/text/es-13935.txt`, `scratchpad/pr-lit/main/text/es-14189.txt`, `scratchpad/pr-lit/main/text/es-15628.txt`, `scratchpad/pr-lit/main/text/es-16367.txt`

### 3.8 A copy under another name silences `props`. In 2016 a maintainer said they'd never seen anybody do that. A year later it was the top answer on Stack Overflow. VERIFIED (threads and answers); ANECDOTAL as a measure of how often

- **Citations:** eslint/eslint#5306, _What is the purpose of props:true in no-param-reassign?_, EvanCarroll, 16 February 2016, https://github.com/eslint/eslint/issues/5306 . airbnb/javascript#626, _no-param-reassign with props_, trshafer, 16 December 2015, https://github.com/airbnb/javascript/issues/626 . Stack Overflow, _How to avoid no-param-reassign when setting a property on a DOM object_, Lukas, 25 February 2016, https://stackoverflow.com/questions/35637770 , and Useless Code's answer of 22 February 2017, https://stackoverflow.com/a/42399879 . eslint/eslint#10454, _detect param aliasing with no-param-reassign { "props": true }_, graingert, 7 June 2018, https://github.com/eslint/eslint/issues/10454
- **What it says:**
  - EvanCarroll predicted people would write `let options = argsOptions;` and change that. Of the option: "you're just obstructing it to silence the linter".
  - Harband: "I would never expect (nor have I ever seen) someone bypass this linter rule" that way, short of doing it on purpose. The purpose, Harband said, is to stop people "from _unknowingly_ doing bad things".
  - The Stack Overflow question had 259,129 views on 29 December 2026. Its top answer, with 175 votes against 163 for the accepted one, is `var theElement = el; theElement.expando = {};`. The answerer says they'd turn `props` off instead. Two more of the 12 answers use a copy under another name or `Object.defineProperty`, and one uses lodash's `assignIn`.
  - ESLint was asked to follow the alias. Volodin: "it's not possible to do fully, and very hard to do correctly". Closed.
- **For the post:** the alias changes the caller's object exactly as before and the report goes away. It's documented advice, so an agent will have seen it. This is about the object. The matching trick for a new value is `let value = param` (12.5).
- **Text:** `scratchpad/pr-lit/main/text/es-5306.txt`, `scratchpad/pr-lit/main/text/abn-626.txt`, `scratchpad/pr-lit/main/text/se-35637770.txt`, `scratchpad/pr-lit/main/text/es-10454.txt`

### 3.9 `Object.assign(param, …)` has been reported as a gap twice, in 2016 and 2023, and left open on purpose. The second reporter had just used it to get round the rule. VERIFIED

- **Citations:** eslint/eslint#7570, _no-param-reassign with {"props": true} should catch uses of Object.assign_, dmose, 9 November 2016, https://github.com/eslint/eslint/issues/7570 . eslint/eslint#16915, _Rule Change: no-param-reassign to catch reassignment via Object.assign()_, adamni21, 21 February 2023, closed as not planned, https://github.com/eslint/eslint/issues/16915
- **What it says:**
  - Katz was for it in 2016, with an example of their own: `return Object.assign(arg, {ok: true}); // oops, accidentally mutated foo.`
  - adamni21, 2023: "I just caught myself working around the linter".
  - Djermanovic: "we cannot entirely prevent modifying objects". Zakas closed it.
- **For the post:** even with `props` on, the rule sees assignment syntax and nothing else. `Object.assign`, `push`, `sort`, `splice`, `set` and an alias all pass in all three linters (measured for this topic, and see 12.5). An editor or agent that swaps `p.x = 1` for `Object.assign(p, { x: 1 })` has silenced the report and changed nothing.
- **Text:** `scratchpad/pr-lit/main/text/es-7570.txt`, `scratchpad/pr-lit/main/text/es-16915.txt`

### 3.10 Two loose ends in ESLint in late 2026: an exempt list that does nothing without `props`, and a false report with `props` on that is fixed but not released. VERIFIED

- **Citations:** eslint/eslint#20830, _Rule Change: Require `props: true` for `no-param-reassign` options_, xbinaryx, 2 May 2026, open, https://github.com/eslint/eslint/issues/20830 . eslint/eslint#21658, _Bug: `no-param-reassign` false positive when parameter is a destructuring default value_, hoanle0126, 9 December 2026, https://github.com/eslint/eslint/issues/21658 . eslint/eslint#21671, _fix: ignore destructuring defaults in no-param-reassign_, hoanle0126, merged 15 December 2026, https://github.com/eslint/eslint/pull/21671
- **What it says:**
  - A config that sets `ignorePropertyModificationsFor` and forgets `props: true` is accepted and does nothing.
  - `({ a = p } = q)` was reported as a change to `p`, which it only reads. The latest release on 29 December 2026 was v10.17.0, of 11 December, so the fix isn't out.
- **For the post:** too small for the text. Keep it for checking any count made with `props` on in ESLint. Oxlint doesn't report the second case.
- **Text:** `scratchpad/pr-lit/main/text/es-20830.txt`, `scratchpad/pr-lit/main/text/es-21658.txt`, `scratchpad/pr-lit/main/text/es-21671.txt`, `scratchpad/pr-lit/main/text/es-releases.txt`

### 3.11 Biome's rule comes from Rome, March 2023, and has never looked at destructured parameters. The cause is in its source, and I found no report of it. VERIFIED (source, tests); Negative finding (tracker)

- **Citations:** rome/tools#4264, _feat(rome_js_analyze): `noParameterAssign`_, Conaclos, merged 7 March 2023, https://github.com/rome/tools/pull/4264 . Biome, `crates/biome_js_analyze/src/lint/style/no_parameter_assign.rs`, https://github.com/biomejs/biome/blob/main/crates/biome_js_analyze/src/lint/style/no_parameter_assign.rs . Biome's test files, https://github.com/biomejs/biome/tree/main/crates/biome_js_analyze/tests/specs/style/noParameterAssign . biomejs/biome#5409, _noParameterAssign doesnt catch single parameter case without parens_, pbarbiero, 21 March 2025, https://github.com/biomejs/biome/issues/5409
- **What it says:**
  - The rule looks up the declaration behind the name and goes on only for a plain parameter, a rest parameter, an unparenthesised arrow parameter or a TypeScript parameter property. The names inside `{ a }` or `[a]` are another kind of node.
  - Rome's PR says the tests were taken from ESLint's. ESLint's file at the time had `function foo({bar}) { bar = 13; }` and `function foo([, {bar}]) { bar = 13; }` among its failing cases. Neither is in Rome's list, and neither is in Biome's failing or passing cases today. The PR doesn't mention leaving them out.
  - A neighbouring gap, `a => { a = 1 }` without parentheses, was reported in March 2025 and fixed within two weeks.
- **Negative finding (29 December 2026):** about 20 phrasings searched across Biome's and Rome's issues and pull requests (`noParameterAssign` with `destructured`, `destructuring`, `object pattern`, `binding pattern`, `props`, `false negative` and so on), every title with the rule's name read, and Biome's discussions searched. Nothing reports the destructured case.
- **For the post:** `function Card({ title }) { title = title.trim(); }` is how React code reassigns a parameter, and one linter of the three doesn't see it. ESLint had the same gap for assignment through a pattern, and mysticatea reported it four months after the rule shipped (eslint/eslint#3029).
- **Text:** `scratchpad/pr-lit/main/text/rome-4264.txt`, `scratchpad/pr-lit/main/text/rome-4264-files.txt`, `scratchpad/pr-lit/main/text/es-tests-8.35.txt`, `scratchpad/pr-lit/main/text/biome-src.txt`, `scratchpad/pr-lit/main/text/bio-spec-invalid.jsonc.txt`, `scratchpad/pr-lit/main/text/bio-spec-valid.jsonc.txt`, `scratchpad/pr-lit/main/text/bio-5409.txt`, `scratchpad/pr-lit/main/text/es-3029.txt`, `scratchpad/pr-lit/main/text/bio-search-destructured.txt`, `scratchpad/pr-lit/main/text/bio-discussions.txt`

### 3.12 Biome's maintainers first said changing the object is another rule's job, then added it as an option in 2025. The option covers plain assignment to a property, and they said so. VERIFIED

- **Citations:** biomejs/biome#1577, _lint/style/noParameterAssign should cover all or more cases_, bc-m, 16 January 2024, https://github.com/biomejs/biome/issues/1577 (now discussion 1579, https://github.com/biomejs/biome/discussions/1579 ). biomejs/biome#5205, _noParameterAssign does not work when assigning to value in array_, harrismcc, 25 February 2025, https://github.com/biomejs/biome/issues/5205 . biomejs/biome#6212, _feat(biome_js_analyze): adds a new propertyAssignment option to the noParameterAssign rule._, vladimir-ivanov, merged 9 June 2025, https://github.com/biomejs/biome/pull/6212
- **What it says:**
  - arendjr, 2024: the reported cases aren't new values, "they're mutations of the parameter". They doubted a rule could do it, since Biome "wouldn't know which methods are mutating and which aren't".
  - arendjr, 2025: "A full `noParameterMutation` forbidding any kind of mutation is infeasible". Conaclos: the option "will not report all kinds of mutation", "only assignments to the properties of the parameters".
  - Measured for this topic, `deny` also misses `p.x++`, `delete p.x`, a property as a destructuring or `for…of` target, and anything behind a cast. ESLint and Oxlint report all of those with `props` on.
- **For the post:** the maintainers of all three tools draw the same line, and say why: without types, a linter can't tell `push` from `slice`.
- **Text:** `scratchpad/pr-lit/main/text/bio-1577.txt`, `scratchpad/pr-lit/main/text/bio-disc-threads.txt`, `scratchpad/pr-lit/main/text/bio-5205.txt`, `scratchpad/pr-lit/main/text/bio-6212.txt`

### 3.13 Biome stopped recommending the rule in version 2, along with other style rules. Its message appeals to what developers expect. VERIFIED

- **Citations:** Biome changelog, 2.0.0, https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md . Biome docs, _noParameterAssign_, https://biomejs.dev/linter/rules/no-parameter-assign/
- **What it says:**
  - The 2.0 notes list `style/noParameterAssign` under "the following style rules are no longer recommended".
  - The advice on a new value: "Developers usually expect function parameters to be readonly." Then: "use a local variable instead". On a property: "Function callers usually don't expect the parameters they pass in to be modified."
  - The page still says "modifying parameters will also mutate the arguments object", with no mention of strict mode.
- **For the post:** the two messages name two different people, the developer reading the function and the caller. That's the post's split in the tool's own words. Neither says _expect_ on what evidence. Oxlint's help is close: `Consider using a different variable to avoid unintended side effects on the parameter.`
- **Text:** `scratchpad/pr-lit/main/text/bio-changelog.txt`, `scratchpad/pr-lit/main/text/biome-rule.txt`, `scratchpad/pr-lit/main/text/oxc-src.txt`

### 3.14 Oxlint's port arrived in October 2025 and missed rest parameters for a year. No difference from ESLint is open now, apart from ESLint's own unreleased fix. VERIFIED; Negative finding (tracker)

- **Citations:** oxc-project/oxc#14341, _feat(linter): add eslint/no-param-reassign rule_, matthewdavi, merged 6 October 2025, https://github.com/oxc-project/oxc/pull/14341 . oxc-project/oxc#27746, _linter: 20 more rules that differ from ESLint and eslint-plugin-unicorn_, briksdaal, 15 October 2026, https://github.com/oxc-project/oxc/issues/27746 . oxc-project/oxc#27765, _fix(linter/eslint/no-param-reassign): report rest parameter writes_, camc314, merged the same day, https://github.com/oxc-project/oxc/pull/27765
- **What it says:** it shipped in Oxlint 1.20.0, in the `restriction` category, off by default. briksdaal compared the two linters over open-source code and found `...children` reassigned in postcss and in color-convert, unreported.
- **For the post:** the port is close enough that one description covers both. On the 40 samples run for this topic, the two agree on every case at the default.
- **Text:** `scratchpad/pr-lit/main/text/oxc-14341.txt`, `scratchpad/pr-lit/main/text/oxc-27746.txt`, `scratchpad/pr-lit/main/text/oxc-27765.txt`, `scratchpad/pr-lit/main/text/search-other-trackers.txt`

### 3.15 TSLint had the rule too, from 2017, for the same reason: a parameter can't be declared `const`. Its maintainer refused the `props` half and pointed at `readonly` types. VERIFIED

- **Citations:** palantir/tslint#3045, _new rule no-parameter-reassignment_, ajafff, merged 14 August 2017, https://github.com/palantir/tslint/pull/3045 . palantir/tslint#3224, _Add option to disallow modifying properties of parameters_, eriktim, 14 September 2017, closed, https://github.com/palantir/tslint/pull/3224
- **What it says:** ajafff: the purpose "is to prevent reassigning parameters, because you cannot declare them as `const`". On the other half: "you should prefer compile errors over lint errors", and "Collections can still be modified through their methods".
- **For the post:** the neatest one-line account of what the default is for: `const` for the one kind of binding that can't have it. Section 6 covers how far `readonly` gets.
- **Text:** `scratchpad/pr-lit/main/text/tsl-3045.txt`, `scratchpad/pr-lit/main/text/tsl-3224.txt`

### 3.16 The rules that do report `push` on something passed in are narrower or need types: React's and Vue's rules for props, and `functional/immutable-data`. VERIFIED

- **Citations:** React docs, _immutability_, https://react.dev/reference/eslint-plugin-react-hooks/lints/immutability . eslint-plugin-vue, _vue/no-mutating-props_, https://eslint.vuejs.org/rules/no-mutating-props.html . eslint-plugin-functional, _immutable-data_, https://github.com/eslint-functional/eslint-plugin-functional/blob/main/docs/rules/immutable-data.md . biomejs/biome#6157, _feat(biome_js_analyze): noReactPropAssign_, vladimir-ivanov, merged 31 May 2025, https://github.com/biomejs/biome/pull/6157 . eslint-plugin-unicorn, _no-array-sort_, https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-array-sort.md
- **What it says:**
  - React: "A component's props and state are immutable snapshots". The examples of wrong code include `push` and `sort`.
  - Vue's rule matches nine array methods by name, `push`, `sort` and `splice` among them, and reports `this.list.push(0)` on a prop. It's in the plugin's essential preset.
  - `functional/immutable-data` reports `arr.push(3)` and `Object.assign(obj, …)`. It needs type information, and has an option, `treatParametersAsConst`, for exactly this split.
  - Unicorn's `no-array-sort` has `allowExpressionStatement` on by default, so `array.sort();` alone on a line, the form that is only ever a change in place, isn't reported.
- **For the post:** where a framework says props are read-only, a rule can name the methods. For parameters in general nobody has shipped one without types.
- **Text:** `scratchpad/pr-lit/main/text/react-immut.txt`, `scratchpad/pr-lit/main/text/vue-nmp.txt`, `scratchpad/pr-lit/main/text/vue-utils.txt`, `scratchpad/pr-lit/main/text/func-immut.txt`, `scratchpad/pr-lit/main/text/bio-6157.txt`, `scratchpad/pr-lit/main/text/uni-sort.txt`

### 3.17 A new value for a parameter can have a cost a reader can't see. Recent versions of Oxc's React Compiler skip a component when an inner function reassigns a parameter that a closure reads, and a `const` copy brings it back. VERIFIED

- **Citation:** oxc-project/oxc#32251, _react-compiler: component silently skipped when a nested function reassigns a parameter that a closure only reads_, acusti, 25 December 2026, open, https://github.com/oxc-project/oxc/issues/32251
- **What it says:** the trigger is `name = name.trim()` in a function inside a component, where a closure also reads `name`. The compiler gives `Nested mutable parameter capture` as its reason and leaves the component as written. Version 0.158.0 and Babel's 1.0.0 compile it, and 0.162.0 to 0.164.0 don't. "If I copy the parameter into a `const`", the reporter says, "it compiles again".
- **For the post:** one compiler's bug, and it may be fixed by the time anybody reads this. As an example it's good: a tool had trouble with exactly what the rule reports, and the rule's fix cured it.
- **Text:** `scratchpad/pr-lit/main/text/oxc-32251.txt`

## 4. Style guides

### 4.1 Airbnb's guide has two rules here and one lint rule for both. Changing an object is about the caller, and a new value is about `arguments` and V8. VERIFIED

- **Citation:** Airbnb JavaScript Style Guide, 7.12 and 7.13, https://github.com/airbnb/javascript#functions--mutate-params
- **What it says:**
  - 7.12, _Never mutate parameters_: changing objects passed in "can cause unwanted variable side effects in the original caller".
  - 7.13, _Never reassign parameters_: it "can lead to unexpected behavior, especially when accessing the `arguments` object", and "can also cause optimization issues, especially in V8".
  - Both link to `no-param-reassign`. The good example for 7.13 is `const b = a || 1;`, a copy that never changes again.
  - 7.7, on default parameters, has the two mixed up: beside `opts = opts || {};`, which changes nothing the caller has, the comment says "We shouldn’t mutate function arguments."
- **For the post:** the most copied JavaScript guide gives a new value two reasons, and neither is the reader. The first needs sloppy mode and the second is out of date (4.3, section 5). For the reader, its text is one section earlier, on `const` (12.2).
- **Text:** `scratchpad/pr-lit/main/text/airbnb-readme.txt`

### 4.2 Airbnb turned the rule on in September 2015 and `props` on that December. The second change took a day, and the maintainer hadn't known the option existed. VERIFIED

- **Citations:** airbnb/javascript commit daea8a638f, Jimmy Jia, 25 September 2015, https://github.com/airbnb/javascript/commit/daea8a638f . airbnb/javascript#626, _no-param-reassign with props_, trshafer, 16 December 2015, https://github.com/airbnb/javascript/issues/626 . airbnb/javascript#627, _update best-practices config to prevent parameter object manipulation_, trshafer, merged 17 December 2015, https://github.com/airbnb/javascript/pull/627
- **What it says:** Jordan Harband: "absolutely this should be turned on", and "I wasn't aware that was even an option". Thomas Shafer's pull request set `props: true` and wrote section 7.12.
- **For the post:** `props: true` reached many projects through this config, on one short exchange. Ultracite's 2022 ESLint config had the rule without the option (11.1).
- **Text:** `scratchpad/pr-lit/main/text/abn-daea8a638f.txt`, `scratchpad/pr-lit/main/text/abn-626.txt`, `scratchpad/pr-lit/main/text/abn-627.txt`, `scratchpad/pr-lit/main/text/abn-2589c67b0c.txt`

### 4.3 The guide's V8 sentence was written on 29 December 2015, in a change prompted by the maintainer's comment that day. Asked for a source in 2020, they said it may no longer be true. It's still there. VERIFIED

- **Citations:** airbnb/javascript#641, _Thoughts on "Never mutate parameters"_, AlicanC, 29 December 2015, https://github.com/airbnb/javascript/issues/641 . airbnb/javascript#643, _Make reassigning a separate rule._, AlicanC, merged the same day, https://github.com/airbnb/javascript/pull/643 , commit https://github.com/airbnb/javascript/commit/6d9a787ae2b238aadd9f44b093d3d5970fc9a1a7
- **What it says:**
  - Alican Çubukçuoğlu pointed out that a new value isn't mutation. Harband: "Reassigning parameters deoptimizes in many engines, specifically v8", and "it's a horrible idea to do it". They added that new variables make code "much clearer" than reusing old ones.
  - Çubukçuoğlu split 7.13 out hours later, with the V8 sentence.
  - In July 2020 a reader asked where the claim came from. Harband linked Petka Antonov's _Optimization killers_ and said "although that may no longer be true in TurboFan".
- **For the post:** the origin of the performance reason, in one thread. The page it cites limits the problem to functions that also use `arguments` in sloppy mode, which 7.13 leaves out. Section 5 has the engine's side. Harband's other reason, clarity, is the one that has lasted, and it didn't make it into 7.13.
- **Text:** `scratchpad/pr-lit/main/text/abn-641.txt`, `scratchpad/pr-lit/main/text/abn-643.txt`, `scratchpad/pr-lit/main/text/abn-6d9a787ae2.txt`

### 4.4 With `props` on, the exempt list had to follow. Airbnb's has grown from eight names to eleven, all of them for frameworks and `reduce`. VERIFIED

- **Citations:** airbnb/javascript#1217, _Why assignment to property of function parameter is bad style._, zhaoxiongfei, 21 December 2016, https://github.com/airbnb/javascript/issues/1217 . airbnb/javascript#1325, _Use no-param-reassign's ignorePropertyModificationsFor option_, christianbundy, merged 16 March 2017, https://github.com/airbnb/javascript/pull/1325 . Current list, `best-practices.js`, https://github.com/airbnb/javascript/blob/master/packages/eslint-config-airbnb-base/rules/best-practices.js
- **What it says:**
  - The first request was Express: `req.user = Guest;`. Harband: `props: true` should be on "everywhere, _except_ where a framework requires it". Christian Bundy then wrote the option for ESLint itself (eslint/eslint#8087) and used it here.
  - 2017: `acc`, `e`, `ctx`, `req`, `request`, `res`, `response`, `$scope`. Added since: `accumulator` (2018), `staticContext` (2019) and `context` (2020).
  - Turned down or still open: Immer's `draft`, `opts` and `err`, Redux and Vuex `state`, and AVA's `t`. On Immer, Harband was "not yet convinced that immer's pattern of encouraging mutation" is a good one.
- **For the post:** the list matches names, not types. A parameter called `res` is exempt whatever it holds, and one called `response2` isn't. Each name marks an API that works by changing what it's given, which is section 9's subject.
- **Text:** `scratchpad/pr-lit/main/text/abn-1217.txt`, `scratchpad/pr-lit/main/text/abn-1325.txt`, `scratchpad/pr-lit/main/text/airbnb-best.txt`, `scratchpad/pr-lit/main/text/airbnb-base-hist.txt`, `scratchpad/pr-lit/main/text/abn-1917.txt`, `scratchpad/pr-lit/main/text/abn-1812.txt`, `scratchpad/pr-lit/main/text/es-8087.txt`

### 4.5 The `reduce` accumulator was the loudest complaint. The advice was to copy it on every step, which is safe and slow, and the workaround people posted still changed it. VERIFIED (thread); ANECDOTAL (the timing)

- **Citations:** airbnb/javascript#719, _no-param-reassign with props, again_, molily, 8 February 2016, https://github.com/airbnb/javascript/issues/719 . airbnb/javascript#1342, _What is the recommended way to deal with no-param-reassign in reducers?_, callumlocke, 21 March 2017, https://github.com/airbnb/javascript/issues/1342
- **What it says:**
  - molily: the option "mostly produces false positives in my codebases".
  - Harband: "creating new copies on each iteration is not actually a performance issue in practice". masaeedu answered with a benchmark showing "a couple orders of magnitude".
  - callumlocke: "it feels wrong to write slower code" only because of "a limitation in the linter".
  - One suggestion in #719 was `Object.assign(accumulator, …)`. A reader pointed out that it mutates its target. It clears the report.
- **For the post:** the accumulator is the plain case where changing a parameter reaches nobody: the function made the object itself. Airbnb gave in on the name a year later. Ultracite's presets have it squeezed from both sides if `props` ever goes on, since `no-accumulating-spread` reports the copy.
- **Text:** `scratchpad/pr-lit/main/text/abn-719.txt`, `scratchpad/pr-lit/main/text/abn-1342.txt`

### 4.6 One developer credits the rule with a real catch: a loop that built a new list by changing the objects in the old one. ANECDOTAL

- **Citation:** ashwani-pandey, comment on airbnb/javascript#719, 19 January 2021, https://github.com/airbnb/javascript/issues/719#issuecomment-763007227
- **What it says:** they set and deleted properties on each `member` while filling `newMembers`, and were about to disable the rule. The result was right, but it "modifies the original array too", in a method with a chain of promises where someone "can try an operation on the original array". They rewrote it with `map` and a spread.
- **For the post:** a good before and after, and it's `props` doing the work. The default says nothing about that code. No harm had come of it yet, so it's a catch in time, not an incident.
- **Text:** `scratchpad/pr-lit/main/text/abn-719.txt`

### 4.7 In Airbnb's own thread on what people override, the rule comes up in 9 of 151 comments or fewer. VERIFIED (My count)

- **Citation:** airbnb/javascript#1089, _What rules do the community tend to override?_, ljharb, opened 25 September 2016, open, https://github.com/airbnb/javascript/issues/1089
- **My count (29 December 2026):** nine lines name `no-param-reassign`, in 151 comments. The reasons given are Koa and Express, `reduce`, object mappers and sessions, and naming.
- **What it says:** one config comment reads "We love param reassignment. Naming is hard." Another person finds a new value fine for primitives, "which is the majority use case for me".
- **For the post:** the people who turn it off do it for `props`, mostly. The joke about naming is the honest cost of the default: every new value needs a new name.
- **Text:** `scratchpad/pr-lit/main/text/abn-1089.txt`

### 4.8 Google, Standard, XO and Idiomatic say nothing about parameters. VERIFIED (each read in full); Negative finding

- **Citations:** Google JavaScript Style Guide, https://google.github.io/styleguide/jsguide.html . Google TypeScript Style Guide, https://google.github.io/styleguide/tsguide.html . eslint-config-standard, https://github.com/standard/eslint-config-standard . eslint-config-xo, https://github.com/xojs/eslint-config-xo . Idiomatic.js, https://github.com/rwaldron/idiomatic.js
- **Negative finding (29 December 2026):** no section and no setting for giving a parameter a new value or changing its object. Searched for `reassign`, `mutat` and `param`, in the text or the rule list.
- **What it says:** both Google guides ask for `const` for locals "by default, unless a variable needs to be reassigned", and leave parameters out. Standard has `prefer-const` and not `no-param-reassign`. XO has neither in its base config.
- **For the post:** the rule isn't consensus. It's in guides that descend from Airbnb's and off nearly everywhere else.
- **Text:** `scratchpad/pr-lit/main/text/google-js.txt`, `scratchpad/pr-lit/main/text/google-ts.txt`, `scratchpad/pr-lit/main/text/standard-cfg.txt`, `scratchpad/pr-lit/main/text/xo-cfg.txt`, `scratchpad/pr-lit/main/text/idiomatic.txt`

## 5. Is the performance claim true?

### 5.1 The slowdown needed three things at once: sloppy mode, `arguments` in the body, and a reassigned parameter. VERIFIED

- **Citation:** Petka Antonov and others, _Optimization killers_, bluebird wiki, created 12 November 2013, last edited 31 May 2018, https://github.com/petkaantonov/bluebird/wiki/Optimization-killers ; vhf/v8-bailout-reasons, https://github.com/vhf/v8-bailout-reasons
- **What it says:**
  - Section 3.1: "Reassigning a defined parameter while also mentioning arguments in the body", and then "(in sloppy mode only)."
  - Its example is `function defaultArgsReassign(a, b) { if (arguments.length < 2) b = 5; }`.
  - One workaround is strict mode. Elsewhere the page itself uses `if (b === void 0) b = 5;`.
  - The page now opens with "All this is wrong in TurboFan. (Node 8+)".
  - The second list agrees: it happens only "while also mentioning `arguments` in the function."
- **For the post:** The claim was true in a narrow case. A plain `p = 1` was never on this list, and neither was `p.x = 1`. Copies from December 2014 and December 2015 have the same condition.
- **Text:** `scratchpad/pr-lit/A/text/petka.txt`, `scratchpad/pr-lit/A/text/petka-hist.txt`, `scratchpad/pr-lit/A/text/petka-wb14.txt`, `scratchpad/pr-lit/A/text/petka-wb15.txt`, `scratchpad/pr-lit/A/text/vhf.txt`

### 5.2 V8's old source has the check, and it lets a plain reassignment through. VERIFIED

- **Citation:** V8 5.8.283.38, `src/crankshaft/hydrogen.cc` and `src/bailout-reason.h`, https://github.com/v8/v8/tree/5.8.283.38
- **What it says:**
  - The comment: "Bail out if we try to mutate a parameter value in a function using" the arguments object.
  - The reason string is `Assignment to parameter in arguments object`.
  - It runs only when the function has an `arguments` object and the parameter is stored in a context. For an ordinary parameter, the compiler binds the new value and carries on.
- **For the post:** First-hand confirmation of 5.1. Bailing out meant the function wasn't optimised, not that it was wrong. My reading, not tested: a strict function that used `arguments` and had a reassigned parameter captured by a closure would have bailed out too.
- **Text:** `scratchpad/pr-lit/A/text/v8-hydrogen58.txt`, `scratchpad/pr-lit/A/text/v8-bailout58.txt`

### 5.3 It ended with Chrome 59 and Node 8.3 in 2017. VERIFIED

- **Citation:** V8 team, _Launching Ignition and TurboFan_, 15 May 2017, https://v8.dev/blog/launching-ignition-and-turbofan ; V8 commit c751e79ec382, 26 June 2017 ; Node.js release index, https://nodejs.org/dist/index.json
- **What it says:**
  - The new compilers are "used universally and exclusively for JavaScript execution in V8 v5.9", which is Chrome 59.
  - The commit is titled "[crankshaft] Remove Crankshaft."
  - Node 8.0 to 8.2.1 shipped V8 5.8. Node 8.3.0, on 8 August 2017, shipped V8 6.0. Node 6 kept V8 5.1 until its last release in April 2019.
- **For the post:** Say Node 8.3, not Node 8. The wiki's banner rounds it. Anything that still gives this as a reason is describing engines that are long out of support.
- **Text:** `scratchpad/pr-lit/A/text/v8-59.txt`, `scratchpad/pr-lit/A/text/v8-remove.txt`, `scratchpad/pr-lit/A/text/nodedist.txt`

### 5.4 What V8's engineers wrote about was `arguments`, not reassigning parameters. VERIFIED

- **Citation:** Benedikt Meurer, _V8: Behind the Scenes (February Edition)_, 1 March 2017, https://benediktmeurer.de/2017/03/01/v8-behind-the-scenes-february-edition/ ; Vyacheslav Egorov, _Crankshaft vs arguments object_, 2 November 2015
- **What it says:**
  - Meurer, on `arguments` in Crankshaft: "Performance differences of 100x weren't uncommon in the past."
  - Egorov explains why the compiler had to avoid creating the `arguments` object.
  - Neither measures a reassigned parameter.
- **For the post:** The 100x figure must not be attached to `no-param-reassign`. No benchmark of parameter reassignment was found from anyone at V8.
- **Text:** `scratchpad/pr-lit/A/text/tale.txt`, `scratchpad/pr-lit/A/text/mrale.txt`

### 5.5 Today the leftover cost comes from sloppy `arguments`, whether or not anything is reassigned. VERIFIED

- **Citation:** V8 `src/ast/scopes.cc`, `AllocateParameterLocals`, in the V8 that Node 24.14.1 ships
- **What it says:** "If the arguments object aliases formal parameters," V8 stores every parameter in a context and treats each as possibly assigned. It doesn't look at whether any is.
- **My check (2026-12-29, Node 24.14.1, V8 13.6.233.17):** TurboFan optimised all four test functions. The number of context operations in the bytecode is the difference:

| Function                            | Optimised | Context operations |
| ----------------------------------- | --------- | ------------------ |
| Sloppy, `arguments`, reassigned     | yes       | 6                  |
| Sloppy, `arguments`, not reassigned | yes       | 5                  |
| Strict, `arguments`, reassigned     | yes       | 0                  |
| Plain reassignment, no `arguments`  | yes       | 0                  |

- **For the post:** The performance reason is out of date, and the fix for what's left is strict mode or a rest parameter. These are bytecode counts from tiny functions, not timings.
- **Text:** `scratchpad/pr-lit/A/text/v8-scopes24.txt`

## 6. What TypeScript can and can't promise

### 6.1 TypeScript has treated an unassigned parameter as `const` since 2016. Give it a new value anywhere and the compiler trusts it less inside callbacks. VERIFIED

- **Citations:** microsoft/TypeScript#10357, _Implicit const parameters_, ahejlsberg, merged 16 August 2016, https://github.com/microsoft/TypeScript/pull/10357 . TypeScript 2.0 release notes, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-0.html
- **What it says:** a parameter "is implicitly considered `const` when there are no assignments" to it anywhere in the function or the functions inside it. A check such as `if (typeof x === "string")` then still counts inside a callback. One assignment used to be enough to lose that.
- **For the post:** a second reader with the same difficulty: the type checker couldn't skip over the code either. It's the only place where the default rule's advice changed what a tool could prove.
- **Text:** `scratchpad/pr-lit/main/text/ts-10357.txt`, `scratchpad/pr-lit/main/text/ts20.txt`

### 6.2 TypeScript 5.4 gave most of that back in 2024. A closure made after the last assignment keeps the narrowed type. Its own example reassigns a parameter. VERIFIED

- **Citations:** microsoft/TypeScript#56908, _Preserve type refinements in closures created past last assignment_, ahejlsberg, merged 9 January 2024, https://github.com/microsoft/TypeScript/pull/56908 . TypeScript 5.4 release notes, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-4.html
- **What it says:**
  - The release note's code is `url = new URL(url);` on a parameter typed `string | URL`, then a callback that uses `url.searchParams`. It used to be an error.
  - It doesn't work "if the variable is assigned anywhere in a nested function", or in hoisted function declarations.
- **For the post:** the type-checking argument for the rule is much weaker than it was before 5.4, so don't rest on it. Normalising a parameter on the first line now type-checks in callbacks.
- **Text:** `scratchpad/pr-lit/main/text/ts-56908.txt`, `scratchpad/pr-lit/main/text/ts54.txt`

### 6.3 `readonly` on a parameter stops the function from writing through it, at compile time and one level deep. VERIFIED

- **Citations:** TypeScript Handbook, _Object Types_, https://www.typescriptlang.org/docs/handbook/2/objects.html . MDN, _Object.freeze()_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze . TypeScript 3.4 release notes, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-4.html
- **What it says:**
  - A `readonly` property "won’t change any behavior at runtime". The modifier "doesn’t necessarily imply that a value is totally immutable".
  - `readonly string[]` has no `push`, so a function that takes one can't change the array without a cast, and "we can pass any array into that function" without "worrying that it will change its contents".
  - `Object.freeze` works at run time and is shallow too. MDN gives a recursive version. `as const` marks a literal's properties `readonly` all the way down, but it's for values you write out, not for parameters.
- **For the post:** for arrays this does what no linter setting does: `p.push(1)` and `p.sort()` are compile errors. It's the most useful thing to recommend for the second question.
- **Text:** `scratchpad/pr-lit/main/text/ts-objects.txt`, `scratchpad/pr-lit/main/text/mdn-freeze.txt`, `scratchpad/pr-lit/main/text/ts34.txt`

### 6.4 For objects `readonly` has a hole: a read-only object can be passed where a writable one is expected. TypeScript's author wrote the switch to close it, and it was closed unmerged in March 2026. VERIFIED

- **Citations:** microsoft/TypeScript#13347, _Interface with readonly property is assignable to interface with mutable property_, danielearwicker, 7 January 2017, open, https://github.com/microsoft/TypeScript/issues/13347 . microsoft/TypeScript#58296, _New `--enforceReadonly` compiler option to enforce read-only semantics in type relations_, ahejlsberg, 23 April 2024, closed 24 March 2026, https://github.com/microsoft/TypeScript/pull/58296 . microsoft/TypeScript#6532, _Readonly properties and index signatures_, ahejlsberg, merged 27 January 2016, https://github.com/microsoft/TypeScript/pull/6532
- **What it says:**
  - The handbook says so itself: TypeScript "doesn’t factor in whether properties on two types are readonly" when it compares them, so they "can also change via aliasing". Arrays are the exception: a `readonly string[]` can't be passed as `string[]`.
  - Anders Hejlsberg on making it strict for everybody: it "would be a significant breaking change", hence a flag.
  - The team closed the pull request in a clean-up after 6.0, saying changes to the type system "should wait until after 7.0".
- **For the post:** a `Readonly<User>` parameter protects the caller from this function's own assignments and from nothing it calls. Say that next to the recommendation in 6.3.
- **Text:** `scratchpad/pr-lit/main/text/ts-13347.txt`, `scratchpad/pr-lit/main/text/ts-58296.txt`, `scratchpad/pr-lit/main/text/ts-6532.txt`, `scratchpad/pr-lit/main/text/ts-objects.txt`

### 6.5 typescript-eslint has the rule that would ask for it everywhere, and its own docs warn how strict it is. Third-party types are the usual complaint. VERIFIED

- **Citations:** typescript-eslint docs, _prefer-readonly-parameter-types_, https://typescript-eslint.io/rules/prefer-readonly-parameter-types . typescript-eslint/typescript-eslint#2079, _[prefer-readonly-parameter-types] inferred types from third party code make rule painful_, osdiab, 23 May 2020, https://github.com/typescript-eslint/typescript-eslint/issues/2079 . typescript-eslint/typescript-eslint#4436, _feat(eslint-plugin): [prefer-readonly-parameter-types] added an optional type allowlist_, marekdedic, merged 20 March 2023, https://github.com/typescript-eslint/typescript-eslint/pull/4436 . typescript-eslint/typescript-eslint#9260, _docs(eslint-plugin): [prefer-readonly-parameter-types] mention limitations_, JoshuaKGoldberg, merged 5 June 2024, https://github.com/typescript-eslint/typescript-eslint/pull/9260
- **What it says:**
  - The rule's reason: "Mutating function arguments can lead to confusing, hard to debug behavior."
  - The docs: it's "very strict on what it considers mutable". Every property has to be read-only, all the way down, and types such as `HTMLElement` can't easily be.
  - osdiab: "it errors like crazy". marekdedic added an allowlist of types in March 2023, nearly three years after that issue.
  - It was in the plugin's recommended set for a time and was taken out.
- **For the post:** the type-level version of `props: true` exists and nearly nobody can keep it on. An Ultracite user said the same, and Ultracite turned it off (11.5).
- **Text:** `scratchpad/pr-lit/main/text/tse-prpt.txt`, `scratchpad/pr-lit/main/text/tse-prpt-src.txt`, `scratchpad/pr-lit/main/text/tse-2079.txt`, `scratchpad/pr-lit/main/text/tse-4436.txt`, `scratchpad/pr-lit/main/text/tse-9260.txt`

### 6.6 JavaScript has no way to write a `const` parameter. TypeScript's team floated one in 2016 and got most of the benefit without syntax. A proposal for the language is at an early stage. VERIFIED

- **Citations:** microsoft/TypeScript#9998, _Trade-offs in Control Flow Analysis_, RyanCavanaugh, 28 July 2016, open, https://github.com/microsoft/TypeScript/issues/9998 . eslint/eslint#19152, _docs: add TC39 proposal to `no-param-reassign`'s `further_reading`_, Rudxain, 19 November 2024, closed, https://github.com/eslint/eslint/pull/19152
- **What it says:** Ryan Cavanaugh called a `const` modifier on parameters "a low-hanging piece of fruit" and gave `function fn(const x: string | number)` as the example. #10357 came three weeks later and inferred it. Rudxain tried to add a link to a proposal for `const` function arguments to the ESLint docs, and it wasn't merged.
- **For the post:** this is why a lint rule exists at all. With `const x` in the parameter list, `no-const-assign` would do the work. Section 2 has the languages that made parameters read-only.
- **Text:** `scratchpad/pr-lit/main/text/ts-9998.txt`, `scratchpad/pr-lit/main/text/ts-10357.txt`, `scratchpad/pr-lit/main/text/es-19152.txt`

## 7. Research: reading code whose variables change, and changing shared objects

This section comes in two parts. 7.1 to 7.15 are about reading: is code harder to follow when a variable gets a new value? 7.16 to 7.25 are about defects, usage, mutation and aliasing. Each readability entry has a line that says whether it tests that exact claim or something nearby.

**Where the readability evidence stands.** It leans towards Hayden's reason, and it is thin. No experiment found compares a reassigned parameter with the same function using a new name, at realistic size, in JavaScript or TypeScript. The closest controlled comparisons use snippets of a few lines, and they disagree: worse in C (7.2), no difference in JavaScript (7.3), no significant difference in Java (7.4). Correlational work links overwritten variables to slower reading (7.1), and a small experiment found a program that reassigns its parameters took about three times as long to trace, with other changes mixed in (7.5). The clearest result is about a misreading: asked what a program with a reassigned parameter does, many people answer as if the new value reached the caller (7.6, 7.7).

### 7.1 Snippets that overwrite variables more often took longer to understand, but people got them right about as often. Snippets with more variables took longer still. VERIFIED

- **Citation:** Moritz Schaefer, _Relating Data-Flow Metrics to Human Code Comprehension_, bachelor's thesis, Saarland University (advisors Sebastian Böhm and Anna-Maria Maurer; reviewers Sven Apel and Andreas Zeller), 30 April 2026, https://www.se.cs.uni-saarland.de/theses/MoritzSchaeferBA.pdf
- **Tests the exact claim?** Close. It counts overwrites of any variable, not only parameters, and it correlates; it doesn't compare two versions of the same code.
- **What it says:**
  - Overwrites and response time: Spearman's ρ = 0.50, marked highly significant. Number of variables and response time: 0.64. Lines of code and response time: 0.55. (Figure 4.3, an image; I read the numbers off the rendered page.)
  - Overwrites and correctness: 0.13, not significant. "task correctness shows almost no significant relationships with structural metrics" (its text).
  - The three counts move together: overwrites correlate 0.76 with the number of variables and 0.64 with lines of code.
  - The compact model of response time, without recursive snippets, kept lines of code, number of variables and cyclomatic complexity. It dropped overwrites.
- **Method:** a reanalysis of two existing controlled studies from the same group (Peitek et al. 2022; Bergum et al. 2026), 56 participants and 55 snippets, 12 of them recursive. A student thesis, not peer reviewed.
- **For the post:** the only study found that counts overwrites and relates them to reading time, and it supports the reader argument. It can't separate overwriting from length. It also cuts the other way: a new name for each step adds a variable, and variable count tracked time more closely than overwrites did.
- **Text:** `scratchpad/pr-lit/B/text/schaefer.txt`, `scratchpad/pr-lit/B/text/schaefer.layout.txt`; page image `scratchpad/pr-lit/B/raw/schaefer-p35-35.png`

### 7.2 Reusing a variable for a second purpose is one of the original atoms of confusion in C, the example is a reassigned parameter, and the effect is small. VERIFIED

- **Citation:** Dan Gopstein, Jake Iannacone, Yu Yan, Lois DeLong, Yanyan Zhuang, Martin K.-C. Yeh, Justin Cappos, _Understanding Misunderstandings in Source Code_, ESEC/FSE 2017, pp. 129–139, https://doi.org/10.1145/3106237.3106264 ; data page https://atomsofconfusion.com/data.html . `nested-ternaries.md` 6.1 and 6.2 cover the study itself.
- **Tests the exact claim?** Yes, for a variable given a new value of a different kind, in a toy program. Not for the common `value = value.trim()` shape, where the meaning stays close.
- **What it says:**
  - The atom is called Repurposed Variables. "When a variable is used in different roles in a program," "its current meaning can be difficult to follow."
  - The confusing example assigns to `main`'s own parameter: `argc = 7;`. The clear one declares `int V1 = 7;`.
  - It was one of the 15 atoms accepted. Effect size φ = 0.22, p = 6.66e-03, level with omitted curly braces and the smallest of the accepted effects on the data page.
  - Paired answers: both versions right 54, only the confusing one right 15, only the clear one right 33, neither right 44. By my sums, 69 of 146 (47%) were right with the reused variable and 87 of 146 (60%) without it.
- **Method:** 73 participants, "predominantly students", with at least three months of C or C++, hand-evaluated tiny programs. Accuracy was measured, not time.
- **For the post:** the best controlled evidence for the reader argument, and it happens to be about a parameter. Give the size with it, and the two replications that didn't find it (7.3, 7.4).
- **Text:** `scratchpad/pr-lit/B/text/gopstein17.txt`, `scratchpad/pr-lit/B/text/gop-data.txt`

### 7.3 In JavaScript, the same atom made no difference at all: 23 of 70 people were right with the reused variable and 23 of 70 without it. VERIFIED

- **Citation:** Adriano Torres, Caio Oliveira, Márcio Okimoto, Diego Marcílio, Pedro Queiroga, Fernando Castor, Rodrigo Bonifácio, Edna Dias Canedo, Márcio Ribeiro, Eduardo Monteiro, _An Investigation of confusing code patterns in JavaScript_, Journal of Systems and Software 203, 111731, 2023, https://doi.org/10.1016/j.jss.2023.111731 ; read from https://dspace.library.uu.nl/handle/1874/431585 . `func-style.md` 5.20 and `nested-ternaries.md` 6.5 cover the study itself; neither gives this number.
- **Tests the exact claim?** Yes, for a local variable that also changes type. The listed pair is `let n = 1; n = "OK";` against `let n = 1; let s = "OK";`.
- **What it says:** Table 5 gives Repurposed Variables 23 correct with the atom, 23 without, a difference of 0. Table 6: McNemar p = 1.0000, odds ratio 1.00. It is named among the patterns where "there was not a statistically significant difference". Eight of the 24 candidates were accepted as atoms in JavaScript, and this isn't one.
- **Method:** repeated measures with 70 participants, each predicting the output of 48 snippets. Median programming experience four years, median JavaScript experience one year. Fewer than a third were right on either version of this pair, so the snippets were hard for some other reason, and a small effect could be hidden.
- **For the post:** the most relevant null result there is, in the post's own language. It has to be in the post if 7.2 is.
- **Text:** `scratchpad/pr-lit/B/text/torres.txt`, `scratchpad/pr-lit/B/text/torres.layout.txt`

### 7.4 In Java, readers did no worse with the reused variable, though nearly half called it the more confusing version. VERIFIED

- **Citation:** Chris Langhout, Maurício Aniche, _Atoms of Confusion in Java_, ICPC 2021, pp. 25–35, https://doi.org/10.1109/ICPC52881.2021.00012 ; read at https://arxiv.org/abs/2103.05424 . See `nested-ternaries.md` 6.4 for the study.
- **Tests the exact claim?** Nearby. The Java pair is a loop index used in the wrong place, and the two versions don't mean the same thing.
- **What it says:**
  - With the atom, 13 answers right and 12 wrong. Without it, 14 right and 18 wrong. Odds ratio 0.72, 95% interval 0.25 to 2.05: no significant effect, and the direction is the reverse of the expected one.
  - The authors point out the flaw themselves: it is "the only atom where programs with and without it differ in semantics".
  - Asked which version was more confusing, "47.6% of participants" picked the one with the atom.
- **Method:** 132 computer science students, mostly in their first year; each saw a random subset of snippets.
- **For the post:** a second replication without the effect, though a weak test. The gap between what people said and how they did is worth a clause: code can feel harder without being read worse.
- **Text:** `scratchpad/pr-lit/B/text/langhout.txt`

### 7.5 Tracing a function that changes its own parameters took about three times as long as an equivalent one that doesn't, and the authors blame looking values up again. VERIFIED

- **Citation:** Masahide Nakamura, Akito Monden, Tomoaki Itoh, Ken-ichi Matsumoto, Yuichiro Kanzaki, Hirotsugu Satoh, _Queue-based cost evaluation of mental simulation process in program comprehension_, 9th International Software Metrics Symposium (METRICS 2003), https://doi.org/10.1109/METRIC.2003.1232480 ; read at https://naist.repo.nii.ac.jp/records/5161
- **Tests the exact claim?** Nearby, and nearer than its title suggests. The reassigned variables are parameters, but the slow version was also scrambled in other ways.
- **What it says:**
  - Two Java versions of one task, finding an extreme value in a 3D array. Mean time to trace correctly: 1,213 seconds for A1 and 3,542 for A2, with 1 and 3 failed attempts on average.
  - A2 is the shorter one (40 lines against 73) and scores lower on nesting, McCabe and Halstead.
  - The reason they give: "N, M and L are constant variables in A1", and in A2 they aren't. When a reader forgets a value that never changes, they can jump back to where it was set. When it changes, they have to redo the steps.
  - The other two pairs went the same way: 1,294 against 2,955 seconds, and 896 against 1,689.
  - Their estimated cost of going back to changing variables correlated with mean time across the six programs at 0.768 to 0.854, depending on how it was counted, assuming a memory of three values.
- **My reading of their listing (29 December 2026):** `N` and `M` are parameters of `func`, and A2 runs `N--`, `M--` and `M++` on them. `L` is never changed in A2, so the sentence above is wrong about `L`.
- **Method:** 8 people in the first round and 12 in the second, six programs, four people for each. By hand on paper, writing down the program state at each update. A2 came from an obfuscation technique that also reorders the loops, so reassignment isn't isolated.
- **For the post:** it gives the mechanism in plain terms: a value set once can be looked up, one that changes has to be worked out again. Use it for that. Don't quote three times as the cost of reassigning a parameter.
- **Text:** `scratchpad/pr-lit/B/text/nakamura.txt`, `scratchpad/pr-lit/B/text/nakamura.layout.txt`

### 7.6 About half of 162 participants got a small program wrong in which functions reassign their parameter, and the tempting answer is the one where the caller sees it. VERIFIED

- **Citation:** Michael Hansen, Robert L. Goldstone, Andrew Lumsdaine, _What Makes Code Hard to Understand?_, arXiv:1304.5257, April 2013, https://arxiv.org/abs/1304.5257
- **Tests the exact claim?** Yes for what a reader believes a new value for a parameter does. It doesn't compare with a version that avoids reassignment.
- **What it says:**
  - The program defines `def add_1(num): num = num + 1` and a `twice` like it, calls them four times on `added = 4`, and prints `added`. Neither returns anything, so the answer is 4. The tempting answer is 22.
  - "around half of the participants still answered incorrectly", and more Python experience helped (odds ratio 0.71 for answering 22).
  - Giving the parameter the same name as the caller's variable pointed to more mistakes, but the evidence was "marginally significant" (p = 0.09) and "not conclusive".
  - The authors' reading: people "strongly expected" the functions "to do what their names implied".
- **Method:** 162 people, 130 of them from Mechanical Turk, average 2.0 years of Python; each saw one of the two versions. The exact share is not in the text, nor is the share who answered 22 rather than something else.
- **For the post:** the strongest link between the two halves of the question. The rule's default bans the assignment that never reaches the caller, and this suggests many readers think it does. The functions are useless as written, so part of the error is trusting the name.
- **Text:** `scratchpad/pr-lit/B/text/hansen13.txt`

### 7.7 Third- and fourth-year computer science students get it wrong too: over a third missed the same question before and after being taught it. VERIFIED

- **Citations:** Kathi Fisler, Shriram Krishnamurthi, Preston Tunnell Wilson, _Assessing and Teaching Scope, Mutation, and Aliasing in Upper-Level Undergraduates_, SIGCSE 2017, https://cs.brown.edu/~sk/Publications/Papers/Published/fkt-teach-scope-mut/ ; Preston Tunnell Wilson, Shriram Krishnamurthi, Kathi Fisler, _Student Understanding of Aliasing and Procedure Calls_, SPLASH-E 2017, https://world.cs.brown.edu/~sk/Publications/Papers/Published/tfk-stu-underst-alias-proc-calls/paper.pdf
- **Tests the exact claim?** Yes for what readers believe about both halves. It isn't a readability comparison.
- **What they say:**
  - First study, 66 students. The question with the worst result at the end asked "whether assignments to parameter names were visible in the calling context (Java)". On it, "over a third got this question wrong both pre and post", and only a third were right both times.
  - In that study, passing an object and changing it through the parameter was one of only three questions that at least 80% got right both times. So they knew the half the caller sees, and missed the half it doesn't.
  - Second study, 32 students in a languages course. Question 1 is `toReset = new Employee("Betty", 30);` inside the method. In the first quiz 10 of 32 were wrong (my sum of the table), and 9 of those 10 chose the answer where the caller's object is replaced. Question 2 reassigns the parameter and then changes a field through it: again 10 of 32 wrong. At the end 6 and 7 were still or newly wrong.
- **Method:** multiple-choice quizzes in university courses; most students had years of Java.
- **For the post:** with 7.6, this is the best evidence that a reassigned parameter misleads readers, and it is about correctness, not taste. Students, not working developers.
- **Text:** `scratchpad/pr-lit/B/text/brown-scope.txt`, `scratchpad/pr-lit/B/text/brown-alias.txt`

### 7.8 People tracing code can hold about seven variables and their values, and most slips come from mixing up two variables. VERIFIED

- **Citation:** Will Crichton, Maneesh Agrawala, Pat Hanrahan, _The Role of Working Memory in Program Tracing_, CHI 2021, https://arxiv.org/abs/2101.06305
- **Tests the exact claim?** No. In the straight-line experiment "Each line assigns a new variable", so nothing is ever reassigned.
- **What it says:**
  - "A person can hold about 7 variable/value pairs in working memory" is one of its six findings. The spread was wide: 5 of 15 people averaged 9 or better.
  - In the second experiment (14 people counted) there were 53 errors of recalling another variable's value and 48 of arithmetic.
  - Its authors warn that the numbers are for integers, and that a list would be harder to hold.
- **Method:** four small online experiments, 12 to 15 people counted in each, no notes allowed.
- **For the post:** background for why tracking values is work. Don't cite it as evidence against reassignment. A program that only ever adds new names was already enough to overload people, so it argues for fewer live values, not for one style.
- **Text:** `scratchpad/pr-lit/B/text/crichton.txt`

### 7.9 In a brain-imaging study, more data flow went with slower, less correct answers, and the advice was to have fewer variables as well as less data flow. VERIFIED

- **Citation:** Norman Peitek, Sven Apel, Chris Parnin, André Brechmann, Janet Siegmund, _Program Comprehension and Code Complexity Metrics: An fMRI Study_, ICSE 2021, pp. 524–536, https://doi.org/10.1109/ICSE43902.2021.00056 ; read at https://www.se.cs.uni-saarland.de/publications/docs/PAP+21.pdf . `cognitive-complexity.md` 3.4 has the study; this entry adds the data-flow part.
- **Tests the exact claim?** Nearby. DepDegree (7.10) counts which earlier assignments each use depends on, so overwriting raises it, but so does much else.
- **What it says:**
  - DepDegree's correlation (Kendall's τ) with correctness was −0.41 and with response time 0.26. McCabe's were −0.09 and 0.06.
  - Data flow and brain activity: "small to medium-strength correlations".
  - The advice is to "minimize the number of variables, branching depth, and amount of data flow".
- **Method:** 19 students, 16 short Java snippets, in a scanner.
- **For the post:** supports following values as a cost separate from branching. The advice pulls in two directions for this rule: a new `const` for each step means less overwriting and more variables. The later reanalysis (7.1) found no meaningful link for DepDegree itself.
- **Text:** `scratchpad/pr-lit/B/text/peitek21.txt`

### 7.10 A data-flow metric built on the idea that overwriting a variable makes code harder has only modest support from people and some from defects. VERIFIED (two papers in full; Katzmarski and Koschke metadata + abstract)

- **Citations:** Dirk Beyer, Ashgan Fararooy, _A Simple and Effective Measure for Complex Low-Level Dependencies_, ICPC 2010, https://www.sosy-lab.org/research/pub/2010-ICPC.A_Simple_and_Effective_Measure_for_Complex_Low-Level_Dependencies.pdf ; Bernhard Katzmarski, Rainer Koschke, _Program complexity metrics and programmer opinions_, ICPC 2012, pp. 17–26, https://doi.org/10.1109/ICPC.2012.6240486 ; Adam Roman, Rafał Brożek, Jarosław Hryszko, _Predictive Power of Two Data Flow Metrics in Software Defect Prediction_, 2023, https://www.scitepress.org/Papers/2023/118422/118422.pdf
- **Tests the exact claim?** Nearby. The 2010 paper argues it with examples; the other two test the metric.
- **What they say:**
  - Beyer and Fararooy's first example is two versions of `swap(int a, int b)`. Both assign to the parameters. The one that also does arithmetic on them scores 6, the one with a `temp` scores 3, and lines of code and cyclomatic complexity can't tell them apart.
  - Their last example has a `result` variable that is updated through the function and returned at the end. It "requires the reader to track the outcome of the various comparisons", and the last value of `result`, "all the way to the end of the function."
  - Katzmarski and Koschke: data-flow metrics "seem to better match the viewpoint of programmers than control-flow metrics", but are "only loosely correlated".
  - Roman et al.: on nine projects from a public bug dataset, defect models that use data-flow metrics "perform better than models that do not".
- **Method:** the first has no participants. Katzmarski and Koschke's abstract doesn't say how many programmers gave opinions.
- **For the post:** the `result` example is the plain-English version of the argument, and it is a `let`, which the rule doesn't report.
- **Text:** `scratchpad/pr-lit/B/text/beyer-depdegree.txt`, `scratchpad/pr-lit/B/text/abs-10.1109_icpc.2012.6240486.txt`, `scratchpad/pr-lit/B/text/depdefects.txt`

### 7.11 In a survey of 1,484 JavaScript developers, 73% said reusing a variable makes code harder to maintain, and they ranked it second of 12 smells. VERIFIED

- **Citation:** Amir Saboury, _On the Fault-Proneness of JavaScript Code Smells_, master's thesis, Polytechnique Montréal, 2016, https://publications.polymtl.ca/2445/ (read from a Wayback capture of 6 July 2024); published as Amir Saboury, Pooya Musavi, Foutse Khomh, Giuliano Antoniol, _An Empirical Study of Code Smells in JavaScript Projects_, SANER 2017, pp. 294–305, https://doi.org/10.1109/SANER.2017.7884630 . Other smells from it are in `nested-ternaries.md` 7.9 and `loose-equality.md` 6.14.
- **Tests the exact claim?** It measures opinion, about the exact thing. The thesis's bad example is a reassigned parameter: `function parse(url) { url = url.split('/'); …`
- **What it says:**
  - "73% indicated that re-using variables makes the code harder to maintain".
  - 86% preferred `const` to `var` and not reusing a variable in the same scope. One question, two habits.
  - Average rating 6.5 out of 10 for harm, after nested callbacks at 8.1.
  - Developers with over two years of JavaScript: 75% called it hazardous. Under two years: 63%.
  - It was not unanimous: "51% of server-side developers were strictly against re-using variables", and 39% of front-end developers agreed it is dangerous.
- **Method:** an open online survey posted to Hacker News and EchoJS in 2016, so self-selected, and it called the practice a code smell in the question.
- **For the post:** Hayden's view is the majority view among JavaScript developers who answered. It says nothing about whether they read such code worse. For the fault side see 7.16.
- **Text:** `scratchpad/pr-lit/B/text/saboury.txt`

### 7.12 Programmers think about variables by how their values change over time, and naming those patterns helps beginners. VERIFIED (one report in full; the rest metadata + abstract)

- **Citations:** Jorma Sajaniemi, Marja Kuittinen, _An Experiment on Using Roles of Variables in Teaching Introductory Programming_, Computer Science Education 15(1), pp. 59–82, 2005, https://doi.org/10.1080/08993400500056563 ; Jorma Sajaniemi, Raquel Navarro Prieto, _An Investigation into Professional Programmers' Mental Representations of Variables_, IWPC 2005, pp. 55–64, https://doi.org/10.1109/WPC.2005.8 ; Mordechai Ben-Ari, Jorma Sajaniemi, _Roles of Variables From the Perspective of Computer Science Educators_, University of Joensuu report A-2003-6, https://cs.uef.fi/pub/Reports/A-2003-6.pdf
- **Tests the exact claim?** No, but it is the theory behind 7.2.
- **What they say:**
  - A role is a stereotyped use: a fixed value, a stepper, a most-recent holder and so on. "only ten roles are needed to cover 99% of all variables in novice-level programs". The 2003 report says nine.
  - Professionals sorting variables from programs they had studied most often used two criteria, how the variable behaves and how it is used.
  - Beginners taught with roles did better at processing program information than those taught the traditional way, in the abstract's telling.
  - 51 computer science teachers assigned roles with 85% accuracy after a short tutorial.
- **Method:** a classroom experiment with three groups; card sorting and interviews; a survey. Group sizes aren't in the abstracts.
- **For the post:** most roles other than the fixed value involve new values, so roles don't say reassignment is bad. They say a reader copes when a variable keeps one job. That fits `total += x` being easy and `url` turning into an array being hard. It's an interpretation, not a finding.
- **Text:** `scratchpad/pr-lit/B/text/abs-10.1080_08993400500056563.txt`, `scratchpad/pr-lit/B/text/abs-10.1109_wpc.2005.8.txt`, `scratchpad/pr-lit/B/text/saj-report.txt`

### 7.13 Hiding an assignment inside an expression with `++` or `--` hurts comprehension; that is about where the change is written, not whether there is one. VERIFIED (metadata + abstract)

- **Citation:** José Javier Dolado, Mark Harman, Mari Carmen Otero, Lin Hu, _An empirical investigation of the influence of a type of side effects on program comprehension_, IEEE TSE 29(7), pp. 665–670, 2003, https://doi.org/10.1109/TSE.2003.1214329
- **Tests the exact claim?** Nearby. Both versions change the variable; one does it as a side effect of an expression.
- **What it says:** fragments of C with increment and decrement operators, each with a version free of side effects. The operators "significantly reduce performance in comprehension-related tasks".
- **Method:** crossover design, measuring correct answers and time. The abstract gives no participant count, and no open copy was found.
- **For the post:** easy to misquote. Its title says side effects, but it is about `x = y++`, not functions that change their arguments, and not reassignment as such. Gopstein et al. found the same operators confusing in C, and Torres et al. (7.3) accepted pre-increment as an atom in JavaScript.
- **Text:** `scratchpad/pr-lit/B/text/abs-10.1109_tse.2003.1214329.txt`, `scratchpad/pr-lit/B/text/torres.layout.txt`

### 7.14 Parameter names carry more meaning for readers than local names, and a new name for a step helps only if it is a good one. VERIFIED (metadata + abstract for Avidan and Feitelson; Cates et al. by cross-reference)

- **Citations:** Eran Avidan, Dror G. Feitelson, _Effects of Variable Names on Comprehension: An Empirical Study_, ICPC 2017, pp. 55–65, https://doi.org/10.1109/ICPC.2017.27 ; Roee Cates, Nadav Yunik, Dror G. Feitelson, _Does Code Structure Affect Comprehension? On Using and Naming Intermediate Variables_, ICPC 2021 (`length-limits.md` 4.51).
- **Tests the exact claim?** No. It bears on the usual fix.
- **What they say:**
  - Avidan and Feitelson: "parameter names are more significant for comprehension than local variables". In 3 of 6 methods, though, original and meaningless names did equally well, "due to poor and even misleading variable names".
  - Cates et al., 113 participants: splitting an expression into named steps made a significant difference for one of six functions, and the benefit depends on good names.
- **Method:** the first had 9 professional developers and 6 methods.
- **For the post:** two inferences, both mine. A parameter's name is what the reader relies on, so letting it come to mean something else costs more than it would for a local. And fixing a report with `const url2 = …` or `_url` is likely to help nobody; `const segments = …` might.
- **Text:** `scratchpad/pr-lit/B/text/abs-10.1109_icpc.2017.27.txt`

### 7.15 No experiment was found on `final`, `const` or single assignment and comprehension, on reassigned parameters at realistic size, or on this lint rule. Negative finding

- **Searched on 29 December 2026:** OpenAlex, arXiv and web searches for: controlled experiments on readability with `final`, `const` or immutable locals; single-assignment style and readability; variables reused for different purposes and comprehension; mutable against immutable data and developer performance; eye tracking and reassignment or variable tracing; live variables or variable lifetime and comprehension; how often Java locals or parameters are effectively final; `val` and `var` use in Kotlin; `mut` use in Rust. Semantic Scholar answered every request with HTTP 429, so it wasn't searched.
- **What came closest:** 7.1 to 7.7. Also Takao Nakagawa et al. (ICSE Companion 2014, https://doi.org/10.1145/2591062.2591098), where 8 of 10 people had high cerebral blood flow on strongly obfuscated programs, and Yoshiharu Ikutani and Hidetake Uwano (2014, https://doi.org/10.2991/ijndc.2014.2.4.7), who found more brain activity on a task that "requires memorizing variables". Neither isolates reassignment, going by the abstracts.
- **Readability models:** the ones in `length-limits.md` 4.61 to 4.63 and `nested-ternaries.md` 6.17 were read for those files; I didn't reopen them to look for an assignment count.
- **For the post:** say that the reader argument rests on small and mixed evidence, and that nobody seems to have tested the rule itself.
- **Text:** `scratchpad/pr-lit/B/api/o5.txt`, `scratchpad/pr-lit/B/api/o6.txt`, `scratchpad/pr-lit/B/api/o7.txt`, `scratchpad/pr-lit/B/api/a4.txt`, `scratchpad/pr-lit/B/api/a5.txt`, `scratchpad/pr-lit/B/text/abs-10.2991_ijndc.2014.2.4.7.txt`

### 7.16 Two studies of JavaScript projects link files that reuse variables to more faults, but the numbers are correlations and don't single out parameters. VERIFIED

- **Citations:** Saboury 2016 (7.11); Kevin Pacifico, Giammaria Giordano, Valeria Pontillo, Massimiliano Di Penta, Damian A. Tamburri, Fabio Palomba, _Déjà Vu: A Replication Study on Code Smells and Faults in JavaScript Projects_, preprint, https://fpalomba.github.io/pdf/Conferencs/C106.pdf . The second replicates David Johannes, Foutse Khomh, Giuliano Antoniol, _A large-scale empirical study of code smells in JavaScript projects_, Software Quality Journal, 2019, https://doi.org/10.1007/s11219-019-09442-9 , whose full text I couldn't open.
- **About which half:** a new value for a variable, parameters included. Not mutation.
- **What they say:**
  - Saboury: a file with the smell had a higher fault hazard in three of five projects. Hazard ratios: express 1.488 (p 0.007), grunt 1.514 (p 0.039), request 3.277. It isn't among the listed smells for bower or less.
  - Pacifico et al.: 97,636 commits in 50 projects. The definition is "Reassigning a variable with a value of a different type or purpose". It had the highest risk rate, 34.60%, and was one of the most common and longest-lived smells.
- **What limits it:** faults are found from commit messages and blame. In Saboury the smell is a yes or no for the whole file. In Pacifico et al. the 34.60% is given both as their own rate and as the earlier study's result, and the table's column is headed as prevalence, so don't quote it as an increase in risk. Association with file size and history can't be ruled out.
- **For the post:** the only defect evidence found on reassignment in JavaScript. One careful sentence: files that reuse variables had more bug fixes, in some projects. Not that the rule prevents bugs.
- **Text:** `scratchpad/pr-lit/B/text/saboury.txt`, `scratchpad/pr-lit/B/text/saboury.layout.txt`, `scratchpad/pr-lit/B/text/pacifico.txt`

### 7.17 Reused variables are rare in C and rarer in Java, and GCC's bug fixes removed them 1.26 times as often as other commits did. VERIFIED

- **Citations:** Dan Gopstein, Hongwei Henry Zhou, Phyllis Frankl, Justin Cappos, _Prevalence of Confusing Code in Software Projects: Atoms of Confusion in the Wild_, MSR 2018, pp. 281–291, https://doi.org/10.1145/3196398.3196432 ; Wendell Mendes, Oton Pinheiro, Emanuele Santos, Lincoln Rocha, Windson Viana, _Dazed and Confused: Studying the Prevalence of Atoms of Confusion in Long-Lived Java Libraries_, ICSME 2022, pp. 106–116, https://doi.org/10.1109/ICSME55016.2022.00018 . Both are in `nested-ternaries.md` 6.9 and 7.1 for ternaries.
- **About which half:** a new value for a variable.
- **What they say:**
  - C and C++, 14 projects: 0.00029 per syntax-tree node, where omitted braces are at 0.006. In GCC the removal ratio of 1.26 is marked significant.
  - Java, 27 libraries: "just 18 occurrences", in 3 of the libraries, among 11,404 atoms.
- **What limits it:** finding a change of purpose needs judgement, so both used narrow rules. The Java tool "covers only two of the three cases". Neither count is how often variables are reassigned.
- **For the post:** how often a variable changes purpose is not how often it is reassigned, and no published figure was found for the second. The post's own corpus run will be the first number for parameters in TypeScript that I know of.
- **Text:** `scratchpad/pr-lit/B/text/gopstein18.txt`, `scratchpad/pr-lit/B/text/gopstein18.layout.txt`, `scratchpad/pr-lit/B/text/mendes.txt`

### 7.18 Among projects that use an ESLint preset, `no-param-reassign` was the fifth most often switched off: 411 of 6,413 (6.4%). VERIFIED

- **Citation:** Kristín Fjóla Tómasdóttir, Maurício Aniche, Arie van Deursen, _The Adoption of JavaScript Linters in Practice: A Case Study on ESLint_, IEEE TSE 46(8), 2020, https://doi.org/10.1109/TSE.2018.2871058 . Also used in `func-style.md` 7.3 and `length-limits.md` 4.69.
- **About which half:** the rule as shipped. The table doesn't separate the `props` option, which the Airbnb preset turns on.
- **What it says:** 6,413 of the 9,548 projects analysed used a preset. The most often disabled rules were `no-console` (1,216 projects, 19.0%), `no-underscore-dangle` (646), `comma-dangle` (479), `func-names` (430) and `no-param-reassign` (411, 6.4%).
- **Method:** ESLint configs of JavaScript projects on GitHub, read as text.
- **For the post:** a rule people run into and turn off. The paper gives no reason for this one, and since most presets that enable it are Airbnb's, many of the 411 may have been objecting to `props`. That is a guess.
- **Text:** `scratchpad/pr-lit/B/text/tomasdottir.txt`, `scratchpad/pr-lit/B/text/tomasdottir.layout.txt`

### 7.19 JavaScript projects use copying more than they did, with no measured link to fewer bug fixes, and `const` would swamp the count. VERIFIED

- **Citation:** Fernando Alves, Delano Oliveira, Fernanda Madeiral, Fernando Castor, _On the Bug-proneness of Structures Inspired by Functional Programming in JavaScript Projects_, arXiv:2206.08849, 17 June 2022, https://arxiv.org/abs/2206.08849
- **About which half:** avoiding changes to objects (`Object.freeze`, spread, `Object.assign({}, x)`, `slice()`), not reassignment.
- **What it says:**
  - 91 repositories, 22,326,070 lines. Immutability structures: 172,462 lines, 0.77%, and their use grew by more than 255% over the years studied.
  - For most functional structures, removal was less common in bug-fixing commits. The null hypothesis was rejected for all "excepting immutability".
  - `const` was left out. The authors point to MDN's view that it isn't an immutability structure, since "such as variable may be assigned an object or array, which is mutable" (typo theirs). Counting it would have made it the most common structure.
- **Method:** pattern matching on commits; bug fixes found by keywords.
- **For the post:** a no-difference result for copying in JavaScript. It also states the split between binding and object that the post is about.
- **Text:** `scratchpad/pr-lit/B/text/figueroa-fpjs.txt`

### 7.20 The Geneva Convention on aliasing (1992) wanted a method to be able to say it won't change its argument; it isn't about reassigning one. VERIFIED

- **Citation:** John Hogg, Doug Lea, Alan Wills, Dennis de Champeaux, Richard Holt, _The Geneva Convention on the Treatment of Object Aliasing_, OOPS Messenger 3(2), 1992, https://doi.org/10.1145/130943.130947 ; read at https://gee.cs.oswego.edu/dl/aliasing/aliasing.html (dated August 1991)
- **About which half:** a change to the object. Aliasing is two names for one object.
- **What it says:**
  - "aliases can result in mysterious bugs as variables change their values", apparently by themselves.
  - The example is a parameter: `mult(left, right, result)` works "until the day some unsuspecting programmer writes" `mult(a, b, a)`.
  - Marking a parameter `const` "advertises that the argument is not modified". They wanted a second mark for an object the method doesn't keep.
  - Four treatments: detection, advertisement, prevention and control.
- **For the post:** the classic source for the half the default doesn't mention. It is an argument, with no data.
- **Text:** `scratchpad/pr-lit/B/text/hogg-geneva.txt`

### 7.21 Research on immutability treats the two halves as different things and says they get confused. VERIFIED

- **Citations:** Alex Potanin, Johan Östlund, Yoav Zibin, Michael D. Ernst, _Immutability_, in _Aliasing in Object-Oriented Programming_, LNCS 7850, 2013, https://doi.org/10.1007/978-3-642-36946-9_9 ; read at https://homes.cs.washington.edu/~mernst/pubs/immutability-aliasing-2013-lncs7850.pdf . Matthew S. Tschantz, Michael D. Ernst, _Javari: Adding Reference Immutability to Java_, OOPSLA 2005, https://doi.org/10.1145/1094811.1094828 , is one of the systems it surveys.
- **What it says:**
  - "Assignment of fields/variables (Section 2.3) is not a mutation of the referred-to object" "but is sometimes confused with it."
  - It separates three guarantees: a variable that can't be reassigned, a read-only reference (this name can't change the object, another might), and an immutable object.
  - "If a method does not mutate one of its formal parameters," it can be marked read-only. A pure method is a stronger promise again.
- **For the post:** a citable definition for the split. In its terms, `no-param-reassign` at the default is the first guarantee, and TypeScript's `readonly` types are close to the second.
- **Text:** `scratchpad/pr-lit/B/text/potanin.txt`, `scratchpad/pr-lit/B/text/javari.txt`

### 7.22 In four Java programs, 4,212 of 8,994 inspected object parameters (47%) couldn't be used to change the object. VERIFIED

- **Citation:** Shay Artzi, Adam Kieżun, Jaime Quinonez, Michael D. Ernst, _Parameter reference immutability: formal definition, inference tool, and comparison_, Automated Software Engineering 16, pp. 145–192, 2009, https://doi.org/10.1007/s10515-008-0043-7
- **About which half:** a change to the object, through any alias and any call. A new value for the parameter isn't counted.
- **What it says:**
  - Figure 14: 15,033 parameters in all; 11,852 not of a primitive or known immutable type; 8,994 of those classified by hand; 4,212 immutable. The rest, 4,782 or 53% by my subtraction, may be used to change something.
  - It varies a lot: `jolden` 277 of 470, `tinysql` 200 of 206, `htmlparser` 56 of 82, `ejc` 3,679 of 7,936.
- **Method:** manual classification. The paper's definition counts the receiver, `this`, as a parameter, so methods that change their own object are probably in the total. One program, the Eclipse compiler, makes up 88% of the inspected parameters, so the total is mostly about it.
- **For the post:** the only direct count of mutated parameters found, and in Java from the 2000s. It shows changing an argument is ordinary in object-oriented code, which would make a rule against it noisy. Don't carry the percentage over to TypeScript.
- **Text:** `scratchpad/pr-lit/B/text/artzi.txt`; page image `scratchpad/pr-lit/B/raw/artzi-p32-32.png`

### 7.23 About four in ten Java methods change nothing outside themselves, and C++ developers mark nearly half their methods `const`. VERIFIED

- **Citations:** Wei Huang, Ana Milanova, Werner Dietl, Michael D. Ernst, _ReIm & ReImInfer: Checking and Inference of Reference Immutability and Method Purity_, OOPSLA 2012, https://doi.org/10.1145/2384616.2384680 ; Alexandru Sălcianu, Martin Rinard, _Purity and Side Effect Analysis for Java Programs_, VMCAI 2005, https://doi.org/10.1007/978-3-540-30579-8_14 ; Jon Eyolfson, Patrick Lam, _How C++ Developers Use Immutability Declarations: An Empirical Study_, ICSE 2019, https://doi.org/10.1109/ICSE.2019.00050
- **About which half:** changes to objects. A pure method may still reassign its own parameters.
- **What they say:**
  - ReImInfer, 13 Java programs: pure methods from 31% (`jdbm`, 139 of 446) to 69% (`java.lang`, 1,128 of 1,642). My sum of the table: 11,268 of 27,086, 42%.
  - Sălcianu and Rinard, 10 small benchmarks: 31% to 89% of user methods.
  - Eyolfson and Lam, 7 C++ projects: "developers const-annotate 46% of methods", and at least 51% could be. They misquote ReIm's range as 41% to 69%, which is its share of read-only references.
- **JavaScript:** nothing comparable. Jens Nicolay, Quentin Stiévenart, Wolfgang De Meuter, Coen De Roover, _Purity analysis for JavaScript through abstract interpretation_ (JSEP 2017, https://doi.org/10.1002/smr.1889) ran on 10 small benchmarks and gives no rate for real code.
- **For the post:** background only. One clause at most.
- **Text:** `scratchpad/pr-lit/B/text/reim.txt`, `scratchpad/pr-lit/B/text/reim.layout.txt`, `scratchpad/pr-lit/B/text/salcianu.layout.txt`, `scratchpad/pr-lit/B/text/eyolfson-icse19.txt`, `scratchpad/pr-lit/B/text/nicolay-smr17.txt`

### 7.24 Eight experienced engineers blamed state that changed when it shouldn't have, and stopping reassignment alone didn't prevent it in an experiment. VERIFIED

- **Citations:** Michael Coblenz, Joshua Sunshine, Jonathan Aldrich, Brad Myers, Sam Weber, Forrest Shull, _Exploring Language Support for Immutability_, ICSE 2016, https://doi.org/10.1145/2884781.2884798 ; Michael Coblenz, Whitney Nelson, Jonathan Aldrich, Brad Myers, Joshua Sunshine, _Glacier: Transitive Class Immutability for Java_, ICSE 2017, https://doi.org/10.1109/ICSE.2017.52
- **About which half:** changes to objects, and what Java's `final` (no reassignment) does and doesn't stop.
- **What they say:**
  - Interviews with 8 engineers, average 15 years' experience. Asked about bugs from state changing when it shouldn't, one said "most of them!". The paper's summary: "Incorrect state change is a frequent cause of bugs."
  - A pilot participant with over a year of Java, on hearing that `final` covers assignment but not the object: "no one ever highlighted that key thing".
  - Glacier, 20 Java programmers, 10 with each tool. All 10 using `final` failed to make two classes immutable, even with written advice. On a later task, "Seven of the final users incorrectly modified the HashBucket's internal data structures", against none with the checker that also covers the contents.
  - Only 3 of 10 `final` users finished that task correctly, against 7 of 7 Glacier users who completed it. Three more Glacier users gave up or ran out of time.
- **Method:** a convenience sample of interviews; a lab study, mostly with graduate students, on tasks built around immutability.
- **For the post:** the closest thing to an experiment on the caller's half. A ban on reassignment is not a ban on mutation, and people who rely on it get caught. Their `final` is on fields, not parameters.
- **Text:** `scratchpad/pr-lit/B/text/coblenz16.txt`, `scratchpad/pr-lit/B/text/glacier.txt`

### 7.25 Studies that sort JavaScript and TypeScript bugs have no category for mutation, aliasing or reassignment. VERIFIED for the taxonomies; Negative finding for a rate

- **Citations:** Péter Gyimesi, Béla Vancsics, Andrea Stocco, Davood Mazinanian, Árpád Beszédes, Rudolf Ferenc, Ali Mesbah, _BugsJS: a benchmark and taxonomy of JavaScript bugs_, STVR 31(4), online October 2020, https://doi.org/10.1002/stvr.1751 ; TianYi Tang, Saba Alimadadi, Nick Sumner, _From Logic to Toolchains: An Empirical Study of Bugs in the TypeScript Ecosystem_, MSR 2026, https://arxiv.org/abs/2601.21186 ; Frolin Ocariza, Kartik Bajaj, Karthik Pattabiraman, Ali Mesbah, _An Empirical Study of Client-Side JavaScript Bugs_, ESEM 2013, 317 reports. For Hanam et al.'s patterns see `loose-equality.md` 6.6 and `func-style.md` 6.8.
- **What they say:**
  - BugsJS, 453 bugs: 45% incomplete feature, 48% incorrect feature, 6% generic, 1% perfective. Mutation, side effects and aliasing appear nowhere in the categories.
  - TypeScript, 633 reports in 16 repositories: tooling and configuration 27.8%, API misuse 14.5%, down to error handling 0.8%. None for mutation.
  - Ocariza et al. have a category called Incorrect Method Parameter. It means passing a wrong value to a native method, not reassigning a parameter. Easy to misread.
- **Also searched:** the share of React or Redux bugs caused by mutating state, and bug studies on aliasing in JavaScript or Python. Nothing with a sample. A monitoring vendor's post that puts a percentage on Redux apps shows no data and shouldn't be cited.
- **For the post:** nobody has published which of the two causes more bugs in JavaScript. A missing category isn't evidence of no bugs: these taxonomies sort by symptom or feature, so such a bug would land under incorrect feature.
- **Text:** `scratchpad/pr-lit/B/text/gyimesi-stvr.txt`, `scratchpad/pr-lit/B/text/ts-bugs-full.txt`, `scratchpad/pr-lit/B/text/ocariza-esem.txt`

## 8. Incidents

How to read this section. **Object** means the function changed the thing its parameter points at (`p.x = 1`, `p.push(1)`), so the caller saw it. **New value** means the function gave the parameter itself another value (`p = 1`), which the caller never sees. Each entry says what `no-param-reassign` would have reported **at its default** (what Ultracite ships), **with property checks on** (`props: true`, or `propertyAssignment: "deny"` in Biome), or **in no setting**. The verdicts were run, not guessed: 8.18 has the table.

The two groups fail in different ways. Object bugs pass state from one call to the next: a second render, a second request, a second merge. New-value bugs come in three kinds: the author expected the caller to see the assignment (8.10 to 8.13), a loop variable or a local took the parameter's name (8.14), and code that ran again read the overwritten parameter (8.15).

**The object changed (8.1 to 8.9)**

### 8.1 Astro added a class to the caller's object on every render, and the fix is a line the default rule reports. VERIFIED

- **Citation:** withastro/astro#18628, _Spreading an object onto an element with scoped styles mutates the object, so its `class` grows on every render_, decrek, 5 November 2026, https://github.com/withastro/astro/issues/18628. Fix: withastro/astro#18629, merged 11 November 2026, https://github.com/withastro/astro/pull/18629. Origin: withastro/astro#3384, merged 24 May 2022, https://github.com/withastro/astro/pull/3384
- **What it says:**
  - `spreadAttributes(values, …)` wrote the component's scoped class into the object being spread, with `values.class += …`, `values['class:list'] = …` or `values.class = …`.
  - For a constant imported from another module, the class was "appended again on every render".
  - decrek saw it in production on Cloudflare Workers and bunny.net, "where the `class` attribute grows per warm instance".
  - `{...Astro.props}` was safe, "because the props are a new object on every render".
  - The triage comment says of the 2022 code: "That code hasn't changed since." From the merge of #3384 to the fix is about four and a half years (my arithmetic).
  - The fix adds one line before the same three writes: `values = { ...values };`
- **Rule:** Object. The bug: silent at the default, reported with property checks on. The fix: **reported at the default**, because it gives the parameter a new value. With property checks on, the fixed code is still reported, since `values.class = …` is still there (8.18).
- **For the post:** the clearest single case for the gap between the rule and the bug. The default rule passes the bug and rejects this repair. It can't show that the rule is wrong about readability, and a `const copy = { ...values }` repairs it without a report.
- **Text:** `scratchpad/pr-lit/C/text/astro18628.txt`, `scratchpad/pr-lit/C/text/astro18629.txt`, `scratchpad/pr-lit/C/text/astro18629.diff.txt`

### 8.2 Supabase's client changed shared presence records while building an event, so people who had left stayed online. VERIFIED

- **Citation:** supabase/supabase-js#2565, _Presence: payload building mutates shared metas (deletes phx_ref), leaves never match, departed members stay online forever_, sarahanjou, 27 July 2026, https://github.com/supabase/supabase-js/issues/2565. Fix: supabase/supabase-js#2566, 7ttp, merged the same day, https://github.com/supabase/supabase-js/pull/2566
- **What it says:**
  - A `.map((presence) => …)` callback set `presence['presence_ref']`, then ran `delete presence['phx_ref']`, on the live records. Later code needed `phx_ref` to match a departure.
  - "the member stays online forever for other clients"
  - It depended on the order messages arrived: "we saw roughly 1 failure in 4". With the reporter's patch, "15/15 runs green vs ~25% failures before".
  - The report dates it to the Phoenix adapter refactor. That is supabase/supabase-js#2119, merged 16 March 2026, so about four months.
- **Rule:** Object, through a callback's parameter. Silent at the default. With property checks on, ESLint and Oxlint report the assignment and the `delete`; Biome reports the assignment only.
- **For the post:** `.map()` looks like it makes new things, and here it changed the old ones. An intermittent bug that a user had to trace.
- **Text:** `scratchpad/pr-lit/C/text/sbjs2565.txt`, `scratchpad/pr-lit/C/text/sbjs2566.txt`, `scratchpad/pr-lit/C/text/sbjs2566.diff.txt`

### 8.3 Hono changed its caller's options twice: once with `delete`, once with `push`. VERIFIED

- **Citation:** honojs/hono#3970, _defaultAppOptions not applying for the second app instance_, dev-a-loper, 2 March 2025, https://github.com/honojs/hono/issues/3970 ; fix honojs/hono#3975, _fix(hono-base): prevent options object mutation_, yusukebe, merged 4 March 2025, https://github.com/honojs/hono/pull/3975. honojs/hono#4759, _fix(jwt): prevent memory leak by avoiding mutation of options object_, EdamAme-x, merged 26 February 2026, https://github.com/honojs/hono/pull/4759
- **What it says:**
  - The constructor read `options.strict`, then ran `delete options.strict`. With one options object shared by a factory, the first app was right and "the second Hono instance does not include `strict:false` option in it".
  - The JWKS check ran `options.keys.push(...data.keys)`, or `options.keys = data.keys` when there were none, so keys piled up on the shared options. The pull request says the code "mutates the keys in the options object, which causes a memory leak".
  - A reviewer, usualoma, agreed that "changing the value of the `options` passed as an argument is a bug".
- **Rule:** Object, both. Silent at the default. `delete` is reported with property checks on by ESLint and Oxlint, not Biome. The `push` is reported **in no setting**; only the `options.keys = …` branch beside it is, with property checks on.
- **For the post:** the shared-options bug in a popular framework, and proof that turning property checks on would still miss the half that grew.
- **Text:** `scratchpad/pr-lit/C/text/hono3970.txt`, `scratchpad/pr-lit/C/text/hono3975.diff.txt`, `scratchpad/pr-lit/C/text/hono4759.txt`, `scratchpad/pr-lit/C/text/hono4759.diff.txt`

### 8.4 Zod wrote into the context object it was given, so a later decode ran backwards. VERIFIED

- **Citation:** colinhacks/zod#5466, _Mutation of ctx param is unintuitive_, aaroncowie, 20 November 2025, https://github.com/colinhacks/zod/issues/5466. Fix: colinhacks/zod#5632, _fix: preserve context immutability in parse functions_, bgk614, opened 14 January 2026, merged 29 April 2026, https://github.com/colinhacks/zod/pull/5632
- **What it says:**
  - `encode` ran `Object.assign(_ctx, { direction: "backward" as const })` on the caller's object. Reusing it, the reporter found it "was causing a later decode call to run in reverse".
  - colinhacks, Zod's author, on why it was written that way: "The object.assign approach benchmarked faster at some point". They couldn't reproduce that, and found the spread "a lot faster (30ish%) when an options object is actually specified".
  - "Landed in Zod 4.4"
- **Rule:** Object. Reported **in no setting**: none of the three linters sees `Object.assign(p, …)`.
- **For the post:** mutation chosen for speed, with the speed gone by the time somebody checked. The 30% is colinhacks's own figure, with no benchmark shown.
- **Text:** `scratchpad/pr-lit/C/text/zod5466.txt`, `scratchpad/pr-lit/C/text/zod5632.txt`, `scratchpad/pr-lit/C/text/zod5632.diff.txt`

### 8.5 Axios wrote the full URL back into the config, so a retry added the base URL twice. VERIFIED

- **Citation:** axios/axios#1628, _Interceptor-(Request/Response/Error)-Config-Object: Base Url is included in url._, LukasOchmann, 25 June 2018, https://github.com/axios/axios/issues/1628. Fix: axios/axios#2391, _Do not modify config.url when using a relative baseURL (resolves #1628)_, multicolaure, merged 5 September 2019, https://github.com/axios/axios/pull/2391
- **What it says:**
  - `dispatchRequest(config)` ran `config.url = combineURLs(config.baseURL, config.url)`. An interceptor that retried with the same config "will prepend `baseURL` second time".
  - A commenter called it "a pretty major blocker for using axios-retry". The same symptom was reported to axios-retry on 5 July 2017 as _Infinite recursion in baseURL_ (softonic/axios-retry#16).
  - The fix commit says the request "can safely be retried after it failed" with the same config.
  - It took over 14 months from issue to merge (my arithmetic). The releases API dates 0.19.1, the first release with it, to 7 January 2020.
- **Rule:** Object. Silent at the default, reported with property checks on.
- **For the post:** the old, well-known case, and one where the retry is what exposes it. Compare 8.15, where a retry exposes an overwritten parameter.
- **Text:** `scratchpad/pr-lit/C/text/axios1628.txt`, `scratchpad/pr-lit/C/text/axiosPR2391.txt`, `scratchpad/pr-lit/C/text/axc-aece92f0.txt`, `scratchpad/pr-lit/C/text/axiosretry16.txt`

### 8.6 Vite's `mergeConfig` changed the defaults it was merging, through an alias no setting follows. VERIFIED

- **Citation:** vitejs/vite#23575, _mergeConfig mutates server.hmr defaults and leaks values across merges_, januththedev, 24 September 2026, https://github.com/vitejs/vite/issues/23575. Fix: vitejs/vite#23576, merged 8 October 2026, https://github.com/vitejs/vite/pull/23576
- **What it says:**
  - A helper did `const hmrProxy = hmrConfig || {}`, then `Object.defineProperty(hmrProxy, …)`. The proxy was the caller's own `server.hmr` object.
  - The result: "causing values from one merge to leak into later independent merges". In the example, a port from the first merge turns up in the second.
  - The fix is `const hmrProxy = { ...hmrConfig }`.
- **Rule:** Object. Reported **in no setting**, for two reasons: the write goes through another name, and it uses `Object.defineProperty`.
- **For the post:** a function whose name promises a merge, and whose first argument is usually shared defaults. No user harm is described in the report.
- **Text:** `scratchpad/pr-lit/C/text/vite23575.txt`, `scratchpad/pr-lit/C/text/vite23576.txt`, `scratchpad/pr-lit/C/text/vite23576.diff.txt`

### 8.7 Supabase Studio sorted cached lists in place in six components, and `readonly` types are how the team is stopping it. VERIFIED

- **Citation:** supabase/supabase#54673, _refactor(studio): make Studio safe for readonly API data_, alaister, merged 18 December 2026, https://github.com/supabase/supabase/pull/54673 ; supabase/supabase#54674, _chore(api-types): generate readonly API types with Effect codegen_, alaister, merged the same day, https://github.com/supabase/supabase/pull/54674. Still open on 29 December 2026: supabase/supabase#53877, adityajai119, 23 November 2026, https://github.com/supabase/supabase/issues/53877, and supabase/supabase#50880, benjaminkincses, 24 September 2026, https://github.com/supabase/supabase/pull/50880
- **What it says:**
  - Six named components "sorted React Query data in place". They now copy first, "so opening one view doesn't reorder the list for other consumers".
  - The next pull request made the API types "deeply readonly (`readonly` properties, `ReadonlyArray`)".
  - A bot's review summary says the evidence "does not demonstrate a production failure", so #54673 is prevention.
  - #53877 does describe harm. Opening the Code tab runs `file.name = …` on cached files, and Download as ZIP then "can corrupt directory paths in the downloaded ZIP archive or silently drop files".
  - #50880: `getTableRowsSql` "sorted table.columns in place", and the table is shared through a query cache.
- **Rule:** Object. `.sort()` is reported **in no setting**. `file.name = …` in the callback is reported with property checks on.
- **For the post:** the type system catches what this rule can't. A `readonly` array has no `.sort()`, so the compiler rejects the line wherever it is.
- **Text:** `scratchpad/pr-lit/C/text/sb54673.txt`, `scratchpad/pr-lit/C/text/sb54673.diff.txt`, `scratchpad/pr-lit/C/text/sb54674.txt`, `scratchpad/pr-lit/C/text/sb53877.txt`, `scratchpad/pr-lit/C/text/sb53878.diff.txt`, `scratchpad/pr-lit/C/text/sb50880.txt`

### 8.8 When the object is frozen, the same mistake throws, sometimes inside a library you didn't write. VERIFIED

- **Citation:** reduxjs/redux-toolkit#1437, _Uncaught TypeError: Cannot assign to read only property '0' of object '[object Array]'_, kaushik1979, 23 August 2021, https://github.com/reduxjs/redux-toolkit/issues/1437. withastro/astro#17793, _Zod .readonly() schemas fail during Content Layer image reference processing_, EldarAgalarov, 22 August 2026, https://github.com/withastro/astro/issues/17793
- **What it says:**
  - A chart was given an array from a Redux store. markerikson: "Highcharts is trying to sort the incoming array, and mutate it in place." And: "Immer specifically freezes state to catch accidental mutations like that."
  - In Astro, Zod's `.readonly()` froze the parsed data, and Astro then failed with "Cannot assign to read only property 'hero' of object". The issue was closed without a fix: matthewp wasn't sure "if making the schema immutable is actually desirable".
- **Rule:** Object. The rule only checks your own source, so neither would be reported in the project that hit the error.
- **For the post:** freezing turns a silent change into an error at the line that did it. It's a stronger check than the lint rule, and it covers dependencies.
- **Text:** `scratchpad/pr-lit/C/text/rtk1437.txt`, `scratchpad/pr-lit/C/text/astro17793.txt`

### 8.9 GitHub logged everybody out in March 2021 because one request hash was reused for every request. VERIFIED

- **Citation:** GitHub, _How we found and fixed a rare race condition in our session handling_, The GitHub Blog, March 2021, https://github.blog/engineering/how-we-found-and-fixed-a-rare-race-condition-in-our-session-handling/. For C: PostgreSQL commit 9b6fb9fb, Tom Lane, 4 November 2018, https://github.com/postgres/postgres/commit/9b6fb9fbb48dda828dcca47adc418632ddb36202
- **What it says:**
  - The Ruby server, Unicorn, "allocates one single Ruby Hash that is then cleared" between requests. A background thread still held it from an earlier request and read the next person's session.
  - On 8 March 2021 GitHub "logged all users out of GitHub.com due to a rare security vulnerability".
  - The upstream change was to make "new requests allocate their own environment hashes".
  - PostgreSQL has its own word for the plain version of the mistake: "Fix ExecuteCallStmt to not scribble on the passed-in parse tree."
- **Rule:** Object, but not a function changing its argument: the owner of the hash changed it after handing it out. A lint rule about parameters wouldn't see it in any language.
- **For the post:** the largest public consequence found of sharing one changeable object. Use it for the stakes only, and say it's Ruby and a race between threads.
- **Text:** `scratchpad/pr-lit/C/text/gh-session.txt`, `scratchpad/pr-lit/C/text/c-pg9b6.txt`

**The parameter got a new value (8.10 to 8.17)**

### 8.10 A port to Redux Toolkit turned `return defaultState` into `state = defaultState`, and the reset did nothing for two and a half years. VERIFIED

- **Citation:** sillsdev/TheCombine#4278, _Fix bugs caught by DeepWiki_, imnasnainaec, merged 8 May 2026, https://github.com/sillsdev/TheCombine/pull/4278 ; report sillsdev/TheCombine#4277, 7 May 2026, https://github.com/sillsdev/TheCombine/issues/4277. Origin: sillsdev/TheCombine#2704, _Port MergeDups goal to use redux-toolkit_, jmgrady, merged 6 November 2023, https://github.com/sillsdev/TheCombine/pull/2704
- **What it says:**
  - The hand-written reducer had `return defaultState;` for an empty payload. The port replaced it with `state = defaultState;`. Another reducer in the same slice still says `return defaultState;`.
  - DeepWiki, an AI tool asked to look for bugs in the repo, found it: "reassigning the `state` parameter directly does NOT work." And: "This is a real bug".
  - The fix is `return defaultState;` again. From port to fix is two and a half years (my arithmetic).
- **Rule:** New value. **Reported at the default** by all three linters.
- **For the post:** TypeScript, a named project, a real mistake, and the rule on by default points at the exact line. No user report was found, so don't claim harm. Redux Toolkit's docs warn about this mistake (9.1).
- **Text:** `scratchpad/pr-lit/C/text/combine4277.txt`, `scratchpad/pr-lit/C/text/combine4278.txt`, `scratchpad/pr-lit/C/text/combine4278.diff.txt`, `scratchpad/pr-lit/C/text/combine-before-port.txt`, `scratchpad/pr-lit/C/text/combine-after-port.txt`

### 8.11 A command-line tool's menu items stayed unavailable until a restart, because a function gave its parameter the new list. ANECDOTAL

- **Citation:** nsdeschenes/addon-manager-cli#56, _fix: Menu options not updating after first addon load_, nsdeschenes, merged 18 February 2026, https://github.com/nsdeschenes/addon-manager-cli/pull/56. Origin: commit ebba1bee, 23 January 2026, https://github.com/nsdeschenes/addon-manager-cli/commit/ebba1beed9140e85bd791ad08f6f19bf466ba658
- **What it says:**
  - `loadAddons(addons, …)` first did `addons.push(…)`, which the caller saw. The later commit built `newAddons` and ended with `addons = newAddons;`, which the caller didn't.
  - The fix returns the array "instead of reassigning the local parameter, which had no effect on the module-level state".
  - Two menu items now work "immediately after loading", without a restart.
- **Rule:** New value. **Reported at the default** by all three.
- **For the post:** the bug a user could see, in TypeScript, in the smallest form: `push` worked, `=` didn't. The default rule reports the broken line and is silent about the `push` that worked. A small personal project, so use it as an example and not as evidence of frequency.
- **Text:** `scratchpad/pr-lit/C/text/addonmgr56.txt`, `scratchpad/pr-lit/C/text/addonmgr56.diff.txt`, `scratchpad/pr-lit/C/text/addonmgr-origin.txt`

### 8.12 A public method called `swapRenderers` swapped only its own two parameters, for nearly five years. VERIFIED

- **Citation:** HSF/phoenix#811, _fix(renderer-manager): make swapRenderers() actually swap renderers (#808)_, GaneshPatil7517, merged 7 March 2026, https://github.com/HSF/phoenix/pull/811 ; report HSF/phoenix#808, 25 February 2026, https://github.com/HSF/phoenix/issues/808
- **What it says:**
  - The whole body was `const temp = rendererA; rendererA = rendererB; rendererB = temp;`
  - "The method silently did nothing."
  - The same body is in commit 2e163718 of 17 April 2021, the oldest version of the file at this path (my check, 29 December 2026).
- **Rule:** New value. **Reported at the default**, twice, by all three.
- **For the post:** the textbook pass-by-reference mistake in a real TypeScript library, an event display for particle physics. A GitHub code search found no caller in the repo outside its test, which is probably why it lasted. So nobody is known to have been hurt.
- **Text:** `scratchpad/pr-lit/C/text/phoenix811.txt`, `scratchpad/pr-lit/C/text/phoenix811.diff.txt`, `scratchpad/pr-lit/C/text/phoenix808.txt`, `scratchpad/pr-lit/C/text/phoenix-2021.txt`

### 8.13 The same lost assignment turns up in Go, and Node's docs warn about it for `exports`. VERIFIED for the reports; kubeedge isn't confirmed by a maintainer

- **Citation:** kubeedge/kubeedge#6945, shellyco-code, 1 July 2026, open, https://github.com/kubeedge/kubeedge/issues/6945. YakDriver/smarterr#74, YakDriver, 17 September 2026, closed as completed, https://github.com/YakDriver/smarterr/issues/74. Node.js, _Modules: CommonJS modules_, `exports` shortcut, https://nodejs.org/api/modules.html. CodeQL, query help for assignments to `exports`, https://codeql.github.com/codeql-query-help/javascript/js-node-assignment-to-exports-variable/
- **What it says:**
  - kubeedge: a function meant to patch the caller's object ends with `originalObj = updatedResource`. "As a result, pod patches are silently discarded".
  - smarterr: recovery code assigned to the `diags` parameter, which "has no effect on what actually gets returned", so errors were lost after a panic.
  - Node: if a new value is assigned to `exports`, "it is no longer bound to module.exports". CodeQL: "A common mistake is to assign it to the exports variable instead".
- **Rule:** New value. The Go functions' JavaScript equivalents would be reported at the default. `exports = …` is reported **in no setting**: `exports` is a parameter of a wrapper Node adds, which isn't in the source the linter reads.
- **For the post:** the mistake isn't about one language. `exports` is the version most JavaScript developers have met.
- **Text:** `scratchpad/pr-lit/C/text/kubeedge6945.txt`, `scratchpad/pr-lit/C/text/smarterr74.txt`, `scratchpad/pr-lit/C/text/node-modules.txt`, `scratchpad/pr-lit/C/text/codeql-exports.txt`

### 8.14 In Python, a loop variable or a local with the parameter's name overwrites it, and that has caused real bugs. JavaScript's `const` and `let` stop most of these. VERIFIED (the JavaScript half: My check, 29 December 2026)

- **Citation:** natefleming/dao-ai commit 66042041, _fix(vector_search): don't shadow `name` param with column-loop var_, natefleming, 9 July 2026, https://github.com/natefleming/dao-ai/commit/66042041e005831fdfea90700d19f47b670e4e73. HenriquesLab/VLab4Mic#157, _Fix random_orientations argument ignored by set_sweep_parameters_, brunomsaraiva, merged 9 November 2026, https://github.com/HenriquesLab/VLab4Mic/pull/157. cat-imaging/LION#335, AnderBiguri, merged 9 November 2026, https://github.com/cat-imaging/LION/pull/335. jasonpjacobs/strongarm-agent-sim#1, jasonpjacobs, merged 17 November 2026, https://github.com/jasonpjacobs/strongarm-agent-sim/pull/1
- **What it says:**
  - dao-ai: three `for name in …` loops overwrote the `name` parameter, so each search tool took the name of the last database column, "silently mis-labelling every ai_search tool". A trace showed `[TOOL] description` where the config said `product_vector_search_tool`.
  - VLab4Mic: a local "overwrote the argument before the argument was read". One figure's control ran "with particles left flat instead of randomly oriented", and those results "need the uniform-orientation conditions re-run".
  - LION: the first line was `dataset = "2DeteCT"`, and the next tested `if dataset != "2DeteCT"`, "so the check never failed".
  - strongarm-agent-sim: a check command reassigned its `model` parameter, "so `doctor --ai` reported the PDK path as the model".
  - In JavaScript, `for (const name of xs)` leaves the parameter alone, and `const name = 1` or `let name = 1` in the function's body is a syntax error. `for (name of xs)`, `for (var name of xs)` and `var name = 1` do overwrite it (Node 24.14.1).
- **Rule:** New value. The JavaScript equivalent, `for (name of xs)`, is **reported at the default** by all three. `for (const name of xs)` isn't, and doesn't need to be.
- **For the post:** these are the bugs the reader's argument predicts: later code wanted the original and got something else, in a report, a trace or a figure. They also help explain why the search in JavaScript came up short (8.17): the language already blocks the accidental form. What's left there is overwriting on purpose, which is what Next.js and Vite did.
- **Text:** `scratchpad/pr-lit/C/text/c-daoai.txt`, `scratchpad/pr-lit/C/text/vlab157.txt`, `scratchpad/pr-lit/C/text/vlab157.diff.txt`, `scratchpad/pr-lit/C/text/lion335.txt`, `scratchpad/pr-lit/C/text/lion335.diff.txt`, `scratchpad/pr-lit/C/text/strongarm1.txt`

### 8.15 A retry, a parallel lane or a loop can read a parameter that an earlier pass overwrote. VERIFIED (none is JavaScript)

- **Citation:** crackoff/dondeturno#4, _Fix deadlocks behind 500s on invites and concurrent requests_, crackoff, merged 9 December 2026, https://github.com/crackoff/dondeturno/pull/4 (Go). SciML/DiffEqGPU.jl#553, _Fix EnsembleGPUArray CPU time leak with per-trajectory tspan_, ChrisRackauckas-Claude, merged 28 September 2026, https://github.com/SciML/DiffEqGPU.jl/pull/553 (Julia). open-mpi/ompi-release commit 4de4cfe3, _Don't overwrite the function argument._, George Bosilca, 19 May 2016, https://github.com/open-mpi/ompi-release/commit/4de4cfe331165e84305d91ebecac37635473270b (C)
- **What it says:**
  - dondeturno: `UpdateStudent` overwrote its `id` inside a transaction closure; "with retries, a second attempt would load the wrong row". The fix comments: "the closure may run again: never overwrite id itself". The pull request doesn't report it happening.
  - DiffEqGPU.jl: numerical kernels reassigned the time argument `t`. On the CPU "that mutated value leaked across lanes in a workgroup", which gave wrong solutions. The author's probe went from 4 of 16 cases passing to 16 of 16. An agent account wrote the pull request and ChrisRackauckas merged it.
  - Open MPI: a loop reused the parameter `app` as its cursor and could leave "the main argument to an inconsistent value".
- **Rule:** New value. dondeturno's shape in JavaScript, `id = m.newId` inside a retried callback, is **reported at the default** by all three. The Julia bug needs a runtime that shares one argument between lanes, which JavaScript has no version of.
- **For the post:** the strongest argument that giving a parameter a new value can break behavior and not only slow a reader down: a closure captures the variable, so running it twice isn't the same as running it once.
- **Text:** `scratchpad/pr-lit/C/text/dondeturno4.txt`, `scratchpad/pr-lit/C/text/dondeturno4.diff.txt`, `scratchpad/pr-lit/C/text/diffeqgpu553.txt`, `scratchpad/pr-lit/C/text/diffeqgpu553.diff.txt`, `scratchpad/pr-lit/C/text/c-ompi.txt`

### 8.16 Rollup 4.16 broke production sites by assuming a parameter kept its value. The code was right and the tool was wrong. VERIFIED

- **Citation:** remix-run/react-router#11480, _[Bug]: Cloudflare Pages - Outlet not working._, NeikiDev, 21 April 2024, https://github.com/remix-run/react-router/issues/11480. Fix: rollup/rollup#5482, _fix: function parameter reassigned update_, liuly0322, merged 22 April 2024, https://github.com/rollup/rollup/pull/5482. Origin: rollup/rollup#5443, merged 21 April 2024, https://github.com/rollup/rollup/pull/5443
- **What it says:**
  - A new optimization tracked the values parameters are called with. It missed a parameter being given another value in some cases. The test added with the fix is `if (array === null) { array = []; }`.
  - React Router's nested routes disappeared from production builds. "There went my entire morning." Another commenter: "we broke the production".
  - The report came the day the optimization was merged, and 4.16.2 fixed it the next day.
  - cpojer: "Definitely a compiler bug, not a React Router bug."
- **Rule:** New value, but the rule had nothing to report. A comment in the thread shows React Router's source using default parameters, and the assignment appearing only in the built output.
- **For the post:** leave it out, or use it in one line: reassigned parameters are harder for tools to follow too. It isn't a bug in anybody's use of parameters.
- **Also:** AlexJSully/Small-Dev-Talk#114 (16 November 2026, https://github.com/AlexJSully/Small-Dev-Talk/pull/114) blames a reassigned parameter for a `SyntaxError` in a minified script. The automated reviewer asked for a reproducer and none is shown, so don't use it.
- **Text:** `scratchpad/pr-lit/C/text/rr11480.txt`, `scratchpad/pr-lit/C/text/rollup5482.txt`, `scratchpad/pr-lit/C/text/rollup5482.diff.txt`, `scratchpad/pr-lit/C/text/rollup5443.txt`, `scratchpad/pr-lit/C/text/smalldev114.txt`

### 8.17 Later JavaScript code that wanted the original value: two found in the corpus, none by searching. 29 December 2026

- **Found by the corpus work,** after the searches below had come up empty. Neither pull request uses the word parameter in its title, which is why the searches missed them. Details and links are in `research/corpus/results/param-reassign/REPORT.md`, sections 3.6 and 3.10.
  - **Next.js,** https://github.com/vercel/next.js/pull/85019, merged 18 October 2025. A static export fetches `url` with `.txt` added to its path, and the function put that address in its `url` parameter. Later lines used `url` as the page's own address, so the address bar showed `.txt`. The fix keeps `const originalUrl = url`. It took 232 days.
  - **Vite,** https://github.com/vitejs/vite/pull/24156, open on 29 December 2026. `id = publicFile` replaces an import's id with a file path, which has lost the `?inline` that `shouldInline` looks for about twenty lines later. In the code since November 2024.

- **Near cases (a reassigned local variable, not a parameter):**
  - Linux commit ab05613a, Jianpeng Ma, 6 November 2012, https://github.com/torvalds/linux/commit/ab05613a0646dcc11049692d54bae76ca9ffa910. A retry loop kept the values of its first pass; the fix resets them after the `retry:` label. The title says parameters, but `lo` and `rv` are locals, so `no-param-reassign` has nothing to do with it. "So fix is suitable for 3.0.y thru 3.6.y."
  - Raymond Chen, _Stating the obvious about debugging an invalid parameter error when freeing memory_, The Old New Thing, 2 June 2025, https://devblogs.microsoft.com/oldnewthing/20250602-00/?p=111236. Code walks a pointer forward, then frees the moved pointer. "One solution is simply never to modify the received pointer at all."
  - mary-ext/social-app-fork commit d6c5abf5, Mary, 26 June 2026, https://github.com/mary-ext/social-app-fork/commit/d6c5abf5d3817b45be87a4643e70e0f0bbedd6f2 (TypeScript, and a real parameter). A fetch callback reassigned the hook's `q`, and another callback was "relying on that side effect". It worked. It shows how such code gets coupled, not a bug.
- **What the searches didn't find:** a public JavaScript or TypeScript bug where later code, a closure, a retry or an error message read an overwritten parameter when it wanted the original. The three JavaScript bugs that were found (8.10 to 8.12) are all the other kind: the assignment went nowhere.
- **Searches:** GitHub issues, pull requests and commits for reassigning, reassigned, overwrote, overwriting, clobbered or shadowed with parameter or argument, with and without a JavaScript or TypeScript filter; the same with closure, retry, no effect and error message; `no-param-reassign` with real bug, actual bug, caught a bug, latent bug and subtle bug; `noParameterAssign` with real bug; `state = initialState` with reset. Repo-limited: Node.js, TypeScript, VS Code, React, webpack, jQuery, Lodash, async and Axios. Web searches for the rule saving somebody from a bug, for sloppy-mode `arguments` breakage and for postmortems.
- **Limits:** GitHub's search matches loosely and rate limits cut some runs short. A bug like this is often fixed without the word parameter, so an empty search isn't proof, and the two above show it. Most hits are from 2026, probably because agents now write long descriptions of small bugs.
- **For the post:** say what was found and what wasn't. The object side has famous projects and hurt users. The new-value side in JavaScript has three lost assignments in smaller projects, with one visible symptom between them, and the two overwritten originals in Next.js and Vite.
- **Text:** `scratchpad/pr-lit/C/text/linux-md.txt`, `scratchpad/pr-lit/C/text/chen-free.txt`, `scratchpad/pr-lit/C/text/c-bsky.txt`

### 8.18 Run on code from these bugs, the default rule reports none of the nine object snippets and four of the five new-value ones. My check, 29 December 2026

- **Method:** each bug's line cut down to a snippet in the same form, then `no-param-reassign` in ESLint 10.17.0 and Oxlint 1.99.0 and `noParameterAssign` in Biome 2.6.12, at the default and with property checks on. These are my reductions, not the original files.

| Snippet | Default | Property checks on |
| --- | --- | --- |
| 8.1 Astro, `values.class += …` | none | all three |
| 8.2 Supabase, `presence[…] = …` and `delete` | none | all three; Biome misses the `delete` |
| 8.3 Hono, `delete options.strict` | none | ESLint, Oxlint |
| 8.3 Hono, `options.keys.push(…)` beside `options.keys = …` | none | the assignment only |
| 8.4 Zod, `Object.assign(_ctx, …)` | none | none |
| 8.5 Axios, `config.url = …` | none | all three |
| 8.6 Vite, `Object.defineProperty` on an alias | none | none |
| 8.7 Studio, `usageMeta.project_allocations.sort(…)` | none | none |
| 8.7 Studio, `file.name = …` in a callback | none | all three |
| **8.1 Astro's fix, `values = { ...values }`** | **all three** | all three |
| 8.10 `state = defaultState` (run as `draft = …`) | all three | all three |
| 8.12 `rendererA = rendererB` | all three | all three |
| 8.13 `exports = …` | none | none |
| 8.14 `for (name of xs)` | all three | all three |
| 8.15 `id = m.newId` in a retried closure | all three | all three |

- **Also seen:** Biome with property checks on reports one assignment more than once when the right side reads the same parameter. `config.url = c(config.baseURL, config.url)` gives three identical reports. ESLint and Oxlint give one.
- **For the post:** nine object snippets, none reported at the default, six with at least one report once property checks are on, three never. These bugs were picked by hand, so they show what the rule can see and not how often.
- **Text:** `scratchpad/pr-lit/C/text/check-rules.txt`, `scratchpad/pr-lit/C/text/check-snippets.txt`

## 9. APIs that change what they're given, on purpose

### 9.1 Redux Toolkit and Immer say to change the object and warn that assigning to the parameter does nothing. VERIFIED

- **Citation:** Redux Toolkit docs, _Writing Reducers with Immer_, https://redux-toolkit.js.org/usage/immer-reducers (redirects to redux.js.org), read 29 December 2026. Immer docs, _Pitfalls_, https://immerjs.github.io/immer/pitfalls, and _Returning new data from producers_, https://immerjs.github.io/immer/return
- **What it says:**
  - Redux Toolkit: "A common mistake is to try assigning state = someValue directly." The assignment "only points the local state variable to a different reference".
  - Immer: "Never reassign the draft argument". A comment in its example says of `draft = {…}`: "In fact, this just doesn't do anything at all".
  - Immer also warns that an object that came from outside the state isn't a draft, so changing it "affects the original todo".
- **For the post:** here the default rule and the docs agree exactly. `state.x = 1` is right and isn't reported; `state = …` is a mistake and is. 8.10 is that mistake in a real project.
- **Text:** `scratchpad/pr-lit/C/text/rtk-immer.txt`, `scratchpad/pr-lit/C/text/immer-pitfalls.txt`, `scratchpad/pr-lit/C/text/immer-return.txt`

### 9.2 Redux Toolkit's docs name the rule, and their fix is the setting that is already the default. VERIFIED

- **Citation:** Redux Toolkit docs, _Writing Reducers with Immer_, section _Linting State Mutations_, https://redux-toolkit.js.org/usage/immer-reducers, read 29 December 2026
- **What it says:**
  - `no-param-reassign` "may also warn about mutations to nested fields". For reducers that "is not helpful".
  - The suggested override, for `src/**/*.slice.ts`, is `'no-param-reassign': ['error', { props: false }]`.
  - The text says this makes the rule "ignore mutations and assignment to a parameter named state". The second half is wrong: with `props: false`, `state = …` is still reported (8.18). That is what you want, given 9.1.
- **For the post:** the advice is for configs that turn property checks on. With Ultracite's default nobody needs it. The setting has no list of names; that is a different option.
- **Text:** `scratchpad/pr-lit/C/text/rtk-immer.txt`

### 9.3 `sort` changes the array it's called on, and the copying versions were added for tuples and frozen arrays. VERIFIED

- **Citation:** MDN, _Array.prototype.sort()_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort. TC39, _Change Array by copy_, https://github.com/tc39/proposal-change-array-by-copy, both read 29 December 2026
- **What it says:**
  - `sort` works "in place and returns the reference to the same array". Because it returns the array, `const sorted = xs.sort()` reads like a copy.
  - The proposal that added `toSorted`, `toReversed`, `toSpliced` and `with` gives its motivation as the Tuple type from another proposal. It adds that the style "can be beneficial to users dealing with frozen arrays for instance".
  - It doesn't say the methods are there to prevent accidental changes.
- **For the post:** `toSorted()` is the fix for 8.7, but don't write that it was added to stop bugs like that.
- **Text:** `scratchpad/pr-lit/C/text/mdn-sort.txt`, `scratchpad/pr-lit/C/text/cabc-readme.txt`

### 9.4 The platform's own functions change their arguments, and MDN explains both halves in two sentences. VERIFIED

- **Citation:** MDN, _Object.assign()_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign ; _Crypto: getRandomValues() method_, https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues ; _Functions_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions ; all read 29 December 2026
- **What it says:**
  - `Object.assign(target, source)` writes into `target` and returns it. `getRandomValues` fills the array it gets: "typedArray is modified in-place, and no copy is made."
  - "if a function reassigns a parameter, the value won't change outside the function"
  - "if the object's properties are mutated, the change will impact the outside"
  - DOM and canvas code is the same: a function that sets `textContent` or `fillStyle` on what it's given exists to change it.
- **For the post:** the second and third quotes are the best plain statement of the difference, from a source every reader trusts.
- **Text:** `scratchpad/pr-lit/C/text/mdn-assign.txt`, `scratchpad/pr-lit/C/text/mdn-random.txt`, `scratchpad/pr-lit/C/text/mdn-structured.txt`, `scratchpad/pr-lit/C/text/mdn-textcontent.txt`, `scratchpad/pr-lit/C/text/mdn-canvas.txt`

### 9.5 Express, Passport and Koa pass data along by adding to the request. Hono and tRPC built other ways. VERIFIED

- **Citation:** Express, _Writing middleware_, https://expressjs.com/en/guide/writing-middleware.html. Passport docs, https://www.passportjs.org/concepts/authentication/middleware/. Koa, _Context_, https://github.com/koajs/koa/blob/master/docs/api/context.md. Hono, _Context_, https://hono.dev/docs/api/context. tRPC, _Middlewares_, https://trpc.io/docs/server/middlewares. All read 29 December 2026
- **What it says:**
  - Express lists as something middleware can do: "Make changes to the request and the response objects." Its example sets `req.requestTime`.
  - Passport: "the req.user property is set to the authenticated user".
  - Koa's `ctx.state` is "The recommended namespace for passing information through middleware".
  - Hono uses methods, `c.set()` and `c.get()`, with values kept "only within the same request".
  - tRPC takes the new values as an argument to `opts.next()`, and what you pass "is merged into the existing context".
- **For the post:** with property checks on, `req.user = user` is reported in ordinary Express middleware. A config that turns them on needs a list of exempt names, or this style has to go. tRPC shows the pattern can be done without a visible change.
- **Text:** `scratchpad/pr-lit/C/text/express-mw.txt`, `scratchpad/pr-lit/C/text/passport.txt`, `scratchpad/pr-lit/C/text/koa-ctx.txt`, `scratchpad/pr-lit/C/text/hono-ctx.txt`, `scratchpad/pr-lit/C/text/trpc-mw.txt`

### 9.6 Vite prefers a returned object to a changed one; Next.js expects you to change the config and return it. VERIFIED

- **Citation:** Vite, _Plugin API_, https://vite.dev/guide/api-plugin. Next.js, _Custom Webpack Config_, https://nextjs.org/docs/app/api-reference/config/next-config-js/webpack. Both read 29 December 2026
- **What it says:**
  - Vite's `config` hook may return a partial config, marked "(recommended)", or "directly mutate the config". Its comment on the second: "use only when merging doesn't work".
  - `configResolved` is there to "read and store the final resolved config".
  - Next.js's example ends "Important: return the modified config".
  - webpack's own config functions take `env` and `argv` and return a config, so there is no config argument to change.
- **For the post:** Vite's docs are a good model for the advice: allow changing the argument, say when, and make returning the first choice.
- **Text:** `scratchpad/pr-lit/C/text/vite-plugin.txt`, `scratchpad/pr-lit/C/text/next-webpack.txt`, `scratchpad/pr-lit/C/text/webpack-types.txt`

### 9.7 React and Vue forbid changing props, and React says changing your own local objects is fine. VERIFIED

- **Citation:** React, _Components and Hooks must be pure_, https://react.dev/reference/rules/components-and-hooks-must-be-pure. Vue, _Props_, https://vuejs.org/guide/components/props.html. Both read 29 December 2026
- **What it says:**
  - React on props and state: "Never mutate them directly." On hooks: "never mutate hook arguments directly".
  - React also says "local mutation is absolutely fine".
  - Vue warns in the console on `props.foo = 'bar'`, and stops there: a nested object can still be changed, because preventing it is "unreasonably expensive".
- **For the post:** the framework's rule is about who owns the object, which is a better line than whether the name is a parameter. `react/immutability` checks it in components, where `no-param-reassign` at its default is silent. See `react-effects.md` for the React rules already covered.
- **Text:** `scratchpad/pr-lit/C/text/react-props-imm.txt`, `scratchpad/pr-lit/C/text/vue-props.txt`

### 9.8 MDN tells you not to change a `reduce` accumulator, then tells you to, because copying is quadratic. VERIFIED

- **Citation:** MDN, _Array.prototype.reduce()_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce, read 29 December 2026
- **What it says:**
  - The general advice: "you should use spreading or other copying methods where possible".
  - Further down, on counting names with a spread: "This code has worst-case O(N^2) performance, where N is the length of names."
  - And then: "A better alternative is to mutate the allNames object on each iteration." After that, a `for` loop is "much clearer".
- **For the post:** the accumulator is a parameter that is safe to change, since the caller made it for this. With property checks on, `acc[key] = …` is reported and `{ ...acc, [key]: … }` isn't, which pushes people to the slow version. At the default, neither is.
- **Text:** `scratchpad/pr-lit/C/text/mdn-reduce.txt`

## 10. Agents and models

`cognitive-complexity.md`, `swallowed-errors.md` and `test-assertions.md` cover agents gaming checks in general, so nothing on that is repeated here.

### 10.1 No study was found on whether models follow code worse when variables are reassigned; the nearest shows accuracy falling as straight-line updates pile up. VERIFIED for the paper; Negative finding for the question

- **Citation:** Emanuele La Malfa et al., _Code Simulation Challenges for Large Language Models_, arXiv:2401.09074, 2024, https://arxiv.org/abs/2401.09074
- **What it says:**
  - One benchmark is nothing but reassignment: 10 to 50 instructions such as `a0 -= a2` over "a fixed number of variables (e.g., 5)". The model gives one variable's value at the end.
  - GPT-4 and Llama 3 70B were reliable on mixed instructions, GPT-3.5 less so, and the other three "cannot simulate even short snippets". On single-type code, even the better models did worse at 30 instructions.
- **Method:** three runs of 30 synthetic programs for each setting. Accuracy is in charts; the text gives few numbers. Length and number of reassignments grow together, so the paper can't tell them apart, and it has no version with new names.
- **Searched on 29 December 2026:** arXiv, OpenAlex and the web for models and reassigned, reused or overwritten variables, static single assignment, state tracking and variable binding. Two papers that rewrite programs without changing their meaning (Spiess et al., arXiv:2604.16320; the EMPICA study, arXiv:2407.03611) don't include splitting a reused variable.
- **For the post:** an open question that the post could name. Don't say models have the same trouble as people.
- **Text:** `scratchpad/pr-lit/B/text/lamalfa24.txt`, `scratchpad/pr-lit/B/text/robust26.txt`, `scratchpad/pr-lit/B/text/empica.txt`, `scratchpad/pr-lit/B/api/a4.txt`, `scratchpad/pr-lit/B/api/a5.txt`, `scratchpad/pr-lit/B/api/a6.txt`

### 10.2 Models do carry information about what a variable is for and what it is bound to, but these studies don't test reassignment either. VERIFIED

- **Citations:** Célian Vasson, Daniil Ognev, Kentaro Inui, Benjamin Heinzerling, _Do LMs Know What Variables Do? Interpreting Code Representations via Variable Roles_, arXiv:2610.24118, 16 October 2026, https://arxiv.org/abs/2610.24118 ; Yiwei Wu, Atticus Geiger, Raphaël Millière, _How Do Transformers Learn Variable Binding in Symbolic Programs?_, ICML 2025, https://arxiv.org/abs/2505.20896
- **What they say:**
  - Vasson et al. use Sajaniemi's roles (7.12) on 126,926 files in five languages. The role can be read from a model's internal state better than from the tested word-level baselines, with "modest losses after neutral target renaming".
  - Wu et al. trained a 37.8M-parameter model from scratch on 17-line programs of assignments. It went from 12% to 56% to 99% accuracy at following a chain of names.
- **For the post:** optional. The first is a neat link back to 7.12. Neither says a model reads reassigned code worse.
- **Text:** `scratchpad/pr-lit/B/text/lm-roles.txt`, `scratchpad/pr-lit/B/text/wu-html.txt`

### 10.3 EvalPlus copies the inputs for its own reference solution, but not for the model's, and never checks whether an input was changed. VERIFIED

- **Citation:** evalplus/evalplus at `26d6d00bb1fd0fa37f39c99d5290da67891d1c5e` (2 October 2025), `evalplus/gen/util/__init__.py` and `evalplus/eval/__init__.py`, https://github.com/evalplus/evalplus/blob/26d6d00bb1fd0fa37f39c99d5290da67891d1c5e/evalplus/eval/__init__.py ; paper: Jiawei Liu, Chunqiu Steven Xia, Yuyao Wang, Lingming Zhang, _Is Your Code Generated by ChatGPT Really Correct?_, NeurIPS 2023, https://arxiv.org/abs/2305.01210
- **About which half:** a change to the object the caller passed in.
- **What it says:**
  - Reference solution, in `trusted_exec`: `inp = deepcopy(inp)`, then `fn(*inp)`.
  - Model's solution: `out = fn(*inp)`, no copy. Only `out` is compared with the expected output, and nothing looks at `inp` afterwards.
  - One oracle uses the inputs again after the call: `assert abs(_poly(*inp, out)) <= atol`. A solution to that task that changed its input would be judged against the changed one.
  - The paper has no text on solutions that change their input, and a search of the repository's issues found none.
- **For the post:** the brief expected EvalPlus to report solutions that modify their input. It doesn't. A model can sort the caller's list and pass every test.
- **Text:** `scratchpad/pr-lit/B/text/ep-evalplus_eval___init___py.txt`, `scratchpad/pr-lit/B/text/ep-evalplus_gen_util___init___py.txt`, `scratchpad/pr-lit/B/text/evalplus.txt`

### 10.4 None of HumanEval's 164 tests checks that the input was left alone, though two copy it first to protect themselves. VERIFIED; the counts are My check

- **Citation:** openai/human-eval at `b9453e8f1865df0a0057a1383767caa400acfbcf`, https://github.com/openai/human-eval ; paper: Mark Chen et al., _Evaluating Large Language Models Trained on Code_, https://arxiv.org/abs/2107.03374
- **What it says:** the harness runs the prompt, the completion and the test together. The paper doesn't discuss changed inputs. The tests for tasks 32 and 50 call `candidate(copy.deepcopy(…))`, because they use the value again.
- **My check (29 December 2026):** I parsed the 164 tests. Six pass a named variable to the solution (32, 38, 44, 50, 53, 151), so only those could notice a change. The rest pass literals. I found no assertion that an input is unchanged.
- **For the post:** the benchmark models have been measured on for years can't see the half of the problem the caller cares about.
- **Text:** `scratchpad/pr-lit/B/text/humaneval-tasks.txt`, `scratchpad/pr-lit/B/text/he-exec.txt`, `scratchpad/pr-lit/B/text/humaneval.txt`

### 10.5 In published GPT-4 answers to HumanEval, 7 of 163 change the caller's list and 15 reassign a parameter; the human-written answers do it 3 and 15 times. My check, 29 December 2026

- **Source:** EvalPlus's published samples, release v0.1.0, temperature 0, for GPT-4 and ChatGPT, https://github.com/evalplus/evalplus/releases/tag/v0.1.0 ; reference solutions from HumanEval (10.4).
- **What I counted:** a static parse of each task's main function. Nothing was run.

  | Solutions | Parsed | Reassign a parameter | Change the object passed in |
  | --- | --- | --- | --- |
  | HumanEval reference | 164 | 15 | 3 (tasks 70, 120, 149) |
  | ChatGPT | 161 | 13 | 2 (70, 120) |
  | GPT-4 | 163 | 15 | 7 (20, 33, 37, 40, 47, 70, 120) |

- **An example:** GPT-4's `median(l)` starts with `l.sort()`, so asking for a median reorders the caller's list. For `sort_third`, the reference copies the list first; GPT-4 writes into it.
- **What limits it:** one answer for each task, from 2023 models, in Python. It counts direct changes through the parameter's name, so it misses aliases and calls to other functions. Seven against three is too few to call a difference.
- **For the post:** both halves turn up in model-written code, at 9% and 4% of GPT-4's answers here, and the benchmark passes either. Use it as an illustration; the post's own agent runs are the real evidence.
- **Text:** `scratchpad/pr-lit/B/check/py_params.py`, `scratchpad/pr-lit/B/check/py_params.txt`, `scratchpad/pr-lit/B/text/gpt4/`

### 10.6 LiveCodeBench doesn't look either, and CRUXEval filters side effects out. VERIFIED

- **Citations:** LiveCodeBench/LiveCodeBench at `28fef95ea8c9f7a547c8329f2cd3d32b92c1fa24` (16 July 2025), `lcb_runner/evaluation/testing_util.py`, https://github.com/LiveCodeBench/LiveCodeBench ; Alex Gu et al., _CRUXEval: A Benchmark for Code Reasoning, Understanding and Execution_, https://arxiv.org/abs/2401.03065
- **What they say:**
  - LiveCodeBench: `prediction = method(*gt_inp)`, then only `prediction` is compared. On a wrong answer the report prints `gt_inp`, which the solution may have changed by then.
  - CRUXEval, on choosing functions: they "cannot have side effects such as input, builtins". That is about reading input and the like. The text doesn't say whether changing an argument counts.
- **Negative finding:** no benchmark was found whose tests assert that an argument is unchanged. The search was limited: these two, HumanEval, EvalPlus, and the text of the BigCodeBench paper (arXiv:2406.15877).
- **For the post:** supports one sentence with 10.3 and 10.4.
- **Text:** `scratchpad/pr-lit/B/text/lcb.txt`, `scratchpad/pr-lit/B/text/cruxeval.txt`

### 10.7 In ChatGPT's Java, reassigning a parameter was the second most common style issue: 176 of 2,033 programs. VERIFIED

- **Citation:** Yue Liu et al., _Refining ChatGPT-Generated Code: Characterizing and Mitigating Code Quality Issues_, TOSEM, https://arxiv.org/abs/2307.12596
- **About which half:** a new value for the parameter. PMD's `AvoidReassigningParameters` is the Java cousin of this rule.
- **What it says:** Table 6 lists `MultipleVariableDeclarations` in 334 programs, then `AvoidReassigningParameters` in 176. That is 8.7% of 2,033, by my division. ChatGPT could fix 20% to 60% of the quality issues when asked; the paper doesn't split that by rule.
- **Method:** one ChatGPT answer for each of 2,033 LeetCode tasks, checked with PMD and Checkstyle. Competitive-programming answers reassign parameters freely, whoever writes them, and there is no human baseline.
- **For the post:** the one published count of this habit in model-written code.
- **Text:** `scratchpad/pr-lit/B/text/l-2307.12596.txt`, `scratchpad/pr-lit/B/text/l-2307.12596.layout.txt`

### 10.8 In Scala, Haskell and OCaml, most of GPT-5's answers used constructs the authors count as imperative, mutable variables among them. VERIFIED

- **Citation:** Lang et al., _Perish or Flourish? A Holistic Evaluation of Large Language Models for Code Generation in Functional Programming_, arXiv:2601.02060, 5 January 2026, https://arxiv.org/abs/2601.02060
- **About which half:** neither on its own. Mutable variables and collections are counted with constructs that change nothing.
- **What it says:** 721 tasks in Haskell, OCaml and Scala. GPT-5's code contained imperative patterns in 94% (Scala), 88% (Haskell) and 80% (OCaml) of answers. GPT-4o's figures were 88%, 63% and 42%, and GPT-3.5's 94%, 53% and 57%. The authors add that GPT "often produces code that mutates arrays or lists directly".
- **Method:** keyword matching. In Scala it looks for `var`, mutable collections and loops; in OCaml, mutable references and assignments; in Haskell, hand-written `let` bindings and long `if` chains, which mutate nothing.
- **For the post:** weak. The Scala and OCaml figures suggest models reach for mutable variables where the language discourages them. Not a rate of mutated arguments or reassigned parameters, and not JavaScript. Leave it out unless the post needs it.
- **Text:** `scratchpad/pr-lit/B/text/fpeval.txt`

### 10.9 Studies that sort errors in model-written code don't list changed arguments as a type. Negative finding

- **What was read:** the saved full text of 17 papers on errors, hallucinations, quality or refactoring in model-written code (arXiv 2406.08731, 2407.06153, 2403.08937, 2404.00971, 2411.01414, 2508.21634, 2510.03029, 2508.14727, 2409.20550, 2405.00253, 2504.04372, 2510.03178, 2403.16437, 2403.07974, 2406.15877, 2511.04824, 2507.05269), searched for side effects, in-place changes, aliases, mutable, reassign and deep copies. None has a category for a solution that changes its input. The words were searched for; the papers weren't all read through.
- **On refactoring:** Bo Liu et al. (arXiv:2411.04444) found 22 of 313 refactorings suggested by GPT-4 and Gemini unsafe. The example is a lost null check, not mutation.
- **On aliasing:** Roy et al., CodeSense (arXiv:2506.00750), ask models whether two C pointers alias. Models "predict pointer aliasing better than branch execution", and the authors leave "object aliasing detection for Python and Java" to future work.
- **On lint reports:** no study was found of how models answer a report about a parameter.
- **For the post:** the agent experiment covers ground nobody has published on, as far as these searches show.
- **Text:** `scratchpad/pr-lit/B/text/l-2411.04444.txt`, `scratchpad/pr-lit/B/text/l-2506.00750.txt`, `scratchpad/pr-lit/B/api/a6.txt`

### 10.10 LiteLLM wrote its own lint for the code its agents write, and it reports both halves, with a separate message for each. VERIFIED

- **Citation:** BerriAI/litellm (66,384 stars), `AGENTS.md` at `e48563ea0d8f3558379717995476afaba1820c60` (28 December 2026) and `litellm/scripts/check_type_discipline.py`, https://github.com/BerriAI/litellm/blob/e48563ea0d8f3558379717995476afaba1820c60/AGENTS.md
- **About which half:** both, kept apart. Python.
- **What it says:**
  - `AGENTS.md`: "No mutation. Don't reassign variables, global or local." and "Never rebind or mutate function parameters (LIT011)." There is a way out: `# rebind-ok: <reason>`.
  - The checker's reason for each: "Re-binding silently detaches the name from what the caller passed", and "in-place stores rewrite the caller's object at a distance".
  - Its limit: a method call such as `param.append(x)` "is out of reach without type information". That is the same gap the JavaScript rules have.
  - A companion rule, LIT010, wants every local declared `Final`, so moving the value to a reassigned local is reported too.
- **When:** the line has been in `AGENTS.md` since 19 September 2026, when `CLAUDE.md` was merged into it.
- **For the post:** the best real example of a team going further than this rule because of agents. It closes the escape to a `let` that `no-param-reassign` leaves open, and it takes a rule for all variables to do that.
- **Text:** `scratchpad/pr-lit/B/text/ultra2.txt`, `scratchpad/pr-lit/B/text/lit-check.txt`

### 10.11 Some well-known repositories tell agents not to reassign parameters, and Zod tells them they may. VERIFIED

- **Citations:**
  - graphile/crystal (12,937 stars), `AGENTS.md` at `036442e66eca76c0a0eeb7c5d905adf0913925fc`: "Do not reassign function parameters; use a local variable instead." Added 17 November 2026. https://github.com/graphile/crystal/blob/036442e66eca76c0a0eeb7c5d905adf0913925fc/AGENTS.md
  - foxglove/foxglove-sdk (332 stars), `AGENTS.md` at `70ac03243154e8e89bcd40a9f23a503c0209ff5b`: "Do not reassign parameters". There since the first version, 25 February 2026. https://github.com/foxglove/foxglove-sdk/blob/70ac03243154e8e89bcd40a9f23a503c0209ff5b/AGENTS.md
  - colinhacks/zod (44,760 stars), `AGENTS.md` at `03e2223d5bdf5c0ff97d2eeb59ce9aa608d10c4a`: "Performance is critical - parameter reassignment is allowed for optimization". Added 18 November 2025. https://github.com/colinhacks/zod/blob/03e2223d5bdf5c0ff97d2eeb59ce9aa608d10c4a/AGENTS.md
- **About which half:** a new value for the parameter, all three.
- **What stands out:** none of the three gives readability as the reason. Graphile's line sits in a list about allocation and V8 object shapes. Its instruction to use a local doesn't say whether the local may be reassigned. Foxglove files it under security and safety. Zod gives speed as the reason to allow it, with no measurement beside it.
- **For the post:** three projects, three framings. Star counts are from 29 December 2026.
- **Text:** `scratchpad/pr-lit/B/text/ultra1.txt`, `scratchpad/pr-lit/B/text/ultra9.txt`, `scratchpad/pr-lit/B/text/zod-ag.txt`

### 10.12 Most public instruction files with the words `reassign function parameters` also name Ultracite, whose old rules text had that line. My check, 29 December 2026

- **Source:** GitHub code search through `gh api`, and this repository's history. GitHub's totals are estimates and leave out forks and large files.
- **What I found:**
  - The rules block Ultracite wrote for agents had the line `Don't reassign function parameters.` from v5 (`871ee738`, 22 June 2025) until `ff83b527` (20 October 2025) shortened it.
  - Files with the phrase, and how many of those also name Ultracite: `AGENTS.md` 88, of which 74; `CLAUDE.md` 143, of which 136; `copilot-instructions.md` 352, of which 339; `.cursor/rules` 299, of which 282. My sum: 831 of 882, 94%. Many projects have several of these files, so that isn't 882 projects. The counts are rough: for the phrase in any file, GitHub reports 594, fewer than these four added up, with 357 of them naming Ultracite.
  - Mentions of the rule by name are far fewer: `no-param-reassign` is in 43 `AGENTS.md`, 42 `CLAUDE.md` and 6 `copilot-instructions.md` files.
  - The other half is asked for much more: the phrase `never mutate` is in about 7,392 `AGENTS.md` and 5,496 `CLAUDE.md` files. Many of those are about databases, remotes or state, not arguments.
- **For the post:** if it says that many projects tell agents not to reassign parameters, it has to say most of them are quoting Ultracite. Today's block no longer states rules at all.
- **Text:** `scratchpad/pr-lit/B/api/codesearch.txt`

### 10.13 The most-starred set of agent rules found makes not mutating objects its first and critical rule, and doesn't mention reassignment. VERIFIED

- **Citations:** affaan-m/ECC, formerly everything-claude-code (331,855 stars), `rules/common/coding-style.md` at `676f3f3daf5b33ec2ca3cc2c08ac74bb60851c67`, https://github.com/affaan-m/ECC/blob/676f3f3daf5b33ec2ca3cc2c08ac74bb60851c67/rules/common/coding-style.md ; vercel-labs/agent-skills (36,530 stars), `skills/react-best-practices/rules/js-tosorted-immutable.md` at `7f05869a30b8e65c7e1d6f4b23588206b63bed7d` (Vendor), https://github.com/vercel-labs/agent-skills
- **About which half:** a change to the object.
- **What they say:**
  - ECC: "ALWAYS create new objects, NEVER mutate existing ones", under a heading marked critical. The reason: "Immutable data prevents hidden side effects, makes debugging easier, and enables safe concurrency." In this file since 5 February 2026.
  - Vercel: `.sort()` "mutates the array in place, which can cause bugs with React state and props". The bad example sorts a `users` prop. The advice is `.toSorted()`.
- **For the post:** guidance written for agents cares about the half the default rule doesn't report. Neither gives evidence. Always copying has a cost, which the first file doesn't mention.
- **Text:** `scratchpad/pr-lit/B/text/ultra4.txt`, `scratchpad/pr-lit/B/text/ultra5.txt`

### 10.14 The vendors' own prompts and docs that could be read say nothing about either half; Google's project file for Gemini CLI did until January 2026. VERIFIED; Vendor; Negative finding for the rest

- **What was read on 29 December 2026, with no mention of reassigning, mutating or immutability:**
  - openai/codex at `cfbdbdcc4a6308425c91e70d30fca332f1bdd530`: the default base instructions, the GPT-5.2 and GPT-5.2-Codex prompts, the models-manager prompt and the review rubric.
  - Claude Code's best-practices and memory pages, https://code.claude.com/docs/en/best-practices ; OpenAI's `AGENTS.md` page for Codex; GitHub's pages on Copilot custom instructions; Cursor's rules page, which now redirects to docs.grok.com. The only hit was about skills with side effects.
- **Gemini CLI:** the project's own `GEMINI.md`, for agents working on that repository, said "Never mutate state directly: Always generate code that updates state immutably." and praised array methods because "Most array operators return new arrays". The same paragraph lists `.sort()` among the methods for working "in an immutable and declarative way", which is wrong: `.sort()` changes the array. The section was gone by `67d69084e996` (20 January 2026). https://github.com/google-gemini/gemini-cli/blob/c78f2574a2e9/GEMINI.md
- **What wasn't checked:** prompts that aren't published, Claude Code's and Cursor's included. Leaked copies exist and weren't used.
- **For the post:** don't claim that agents are told by their makers to avoid mutation. The `.sort()` slip is a good small example of how easily the two get mixed up, even in guidance.
- **Text:** `scratchpad/pr-lit/B/text/cx1.txt`, `scratchpad/pr-lit/B/text/cx2.txt`, `scratchpad/pr-lit/B/text/cx3.txt`, `scratchpad/pr-lit/B/text/cx4.txt`, `scratchpad/pr-lit/B/text/cx5.txt`, `scratchpad/pr-lit/B/text/cc-best.txt`, `scratchpad/pr-lit/B/text/cc-mem.txt`, `scratchpad/pr-lit/B/text/codex-doc.txt`, `scratchpad/pr-lit/B/text/cop-instr.txt`, `scratchpad/pr-lit/B/text/cop-ex.txt`, `scratchpad/pr-lit/B/text/cursor-rules.txt`, `scratchpad/pr-lit/B/text/gem-old.txt`

## 11. Ultracite's own history

### 11.1 The rule has been on since the first ESLint config in March 2022, at its default, with no reason recorded at the time. Hayden gave one on 29 December 2026: the reader. VERIFIED (git log); Hayden's account

- **Citation:** haydenbleasel/ultracite commit e403fb15, _Create ESLint configuration_, 18 March 2022, https://github.com/haydenbleasel/ultracite/commit/e403fb15
- **What it says:**
  - `"no-param-reassign": "error"` is one line among several hundred, with no comment. The commit has no message body.
  - Searched for a reason in the git log, the changelog, and Ultracite's issues and pull requests (`no-param-reassign`, `noParameterAssign`, `reassign`, `mutate`, `mutation`). None is recorded.
  - Hayden, relayed on 29 December 2026: "strictness + reassigning params or any variable is just" "dirty", and it "makes parsing function logic much harder".
- **For the post:** use Hayden's words for the reason. Two things follow. It's about the reader, so the default isn't a half-measure for it. And it covers any variable, which the rule doesn't (section 12).
- **Text:** `scratchpad/pr-lit/main/text/ul-commits.txt`, `scratchpad/pr-lit/main/text/ul-gitlog.txt`, `scratchpad/pr-lit/main/text/ul-search.txt`, `scratchpad/pr-lit/main/text/hayden-answer.txt`

### 11.2 It carried on through every change of linter, mostly by turning everything on at once. VERIFIED (git log)

- **Citations:** haydenbleasel/ultracite commits c92a9d2e (18 July 2024), 871ee738 (22 June 2025), c4a205f8 (28 December 2025), 43166b14 (13 March 2026) and a63d9c57 (13 April 2026), https://github.com/haydenbleasel/ultracite/commits/main
- **What it says:**
  - **July 2024**, the move to Biome: the config had `"all": true` until version 5, so `noParameterAssign` was on without being named.
  - **June 2025**, version 5: the first Biome config to name it, with the comment "Disallow reassigning function parameters."
  - **December 2025**, version 7: ESLint came back with every core rule on (`plugin.configs.all.rules`) and a list of exceptions. This rule isn't one.
  - **March 2026**, Oxlint: whole categories on, `restriction` among them. In April a63d9c57 replaced the categories with every rule by name, this one included.
- **For the post:** the rule was never argued over, in or out. That's the honest version of its history here.
- **Text:** `scratchpad/pr-lit/main/text/ul-gitlog.txt`, `scratchpad/pr-lit/main/text/ul-commits.txt`, `scratchpad/pr-lit/main/text/ul-v5.txt`

### 11.3 The `props` half has never been on, in any linter, in any version. VERIFIED (git log)

- **Citation:** `packages/cli/config` at 3fdf0b07 (8.4.x), https://github.com/haydenbleasel/ultracite/tree/main/packages/cli/config
- **What it says:** `git log -S` over the packages finds no commit with `ignorePropertyModificationsFor` or `propertyAssignment`. The React presets do have a narrower check: `react/immutability` in Oxlint and `noReactPropAssignments` in Biome, both for props and state.
- **For the post:** facts to keep straight, not text for the post, which shouldn't list presets. If it recommends `props`, it's recommending something Ultracite doesn't do.
- **Text:** `scratchpad/pr-lit/main/text/ul-gitlog.txt`

### 11.4 No user has ever opened an issue about it. VERIFIED (search); Negative finding

- **Negative finding (29 December 2026):** GitHub's issue search over haydenbleasel/ultracite. `no-param-reassign` finds #139 (a pasted debug log) and #857 (a release), and `noParameterAssign` finds #606 (a pasted config). `reassign` finds nothing else, and `mutate` and `mutation` find only unrelated threads. The changelog mentions the rule once, for Oxlint 1.89.0: it "reports writes to rest parameters".
- **For the post:** either nobody minds or nobody says. It fits a rule at its default. The complaints on other projects' trackers are nearly all about `props` (4.4, 4.5).
- **Text:** `scratchpad/pr-lit/main/text/ul-search.txt`, `scratchpad/pr-lit/main/text/ul-changelog.txt`

### 11.5 The type-level version was on in the Oxlint preset for four days in April 2026, and went off when a user said nobody could keep it on. VERIFIED

- **Citation:** haydenbleasel/ultracite#676, _[RFC] Oxlint: prefer-readonly-parameter-types_, grundmanise, 16 April 2026, https://github.com/haydenbleasel/ultracite/issues/676
- **What it says:** the rule went into the Oxlint core preset on 16 April 2026, in a batch of rules new to Oxlint (commit f5066243), and was turned off on 20 April (2fbded98). grundmanise called it "a nice rule, but it’s hardly enforceable in real codebases", because library types are almost never read-only inside. Hayden, four days later: "Good call, I went back and forth on this one a lot."
- **For the post:** a recorded decision about the second question. The rule that would protect the caller's object was tried and given up for noise.
- **Text:** `scratchpad/pr-lit/main/text/ul-676.txt`

### 11.6 For four months in 2025, Ultracite told agents not to reassign parameters. What it tells them now covers `const` and `let` only. VERIFIED

- **Citations:** `skills/ultracite/references/code-standards.md`, https://github.com/haydenbleasel/ultracite/blob/main/skills/ultracite/references/code-standards.md . `packages/cli/src/data/rules.ts`, https://github.com/haydenbleasel/ultracite/blob/main/packages/cli/src/data/rules.ts . `packages/cli/src/agent-fix/prompt.ts`, https://github.com/haydenbleasel/ultracite/blob/main/packages/cli/src/agent-fix/prompt.ts
- **Then:** version 5 (871ee738, 22 June 2025) wrote a long list of rules into the project's agent files, with "Don't reassign function parameters." among them. It was shortened to "reassigning fn params" in October (ff83b527) and cut on 2 November 2025 (18ed1f31). Copies of it are still in many public repositories (10.12).
- **Now:** one line in the skill's standards: "Use `const` by default, `let` only when reassignment is needed, never `var`". Nothing in that file, in the block `init` writes or in the fix prompt has the word _parameter_ beside a new value, or `mutat`. The block does say "Fix the code, not the report."
- **For the post:** an agent fixing this report gets the linter's message and nothing more. The `const` line, if it's read, points away from `let value = param`.
- **Text:** `scratchpad/pr-lit/main/text/ul-standards.txt`, `scratchpad/pr-lit/main/text/ul-rules.txt`, `scratchpad/pr-lit/main/text/ul-old-rules.txt`

## 12. The wider rule: never give any variable a new value

### 12.1 Compilers rename variables so that each one is assigned once, because it makes the program easier to analyse. GCC, LLVM, HotSpot and V8 all do it. VERIFIED

- **Citations:** Andrew W. Appel, _SSA is Functional Programming_, ACM SIGPLAN Notices 33(4), April 1998, pp. 17–20, https://doi.org/10.1145/278283.278285 (author's copy, https://www.cs.princeton.edu/~appel/papers/ssafun.pdf ). Ron Cytron, Jeanne Ferrante, Barry K. Rosen, Mark N. Wegman and F. Kenneth Zadeck, _Efficiently Computing Static Single Assignment Form and the Control Dependence Graph_, ACM TOPLAS 13(4), October 1991, pp. 451–490, https://doi.org/10.1145/115372.115320 . _Static Single Assignment Book_, draft of 8 June 2018, https://pfalcon.github.io/ssabook/latest/book-full.pdf
- **What it says:**
  - Appel: "each variable in the program has only one definition". One gain is splitting a name the programmer used "for several unrelated purposes in the same procedure".
  - The book: with one definition, "a variable’s value is independent of its position in the program". Without it, "variable values depend on their context". It names `final` in Java and `const` in C# as ways to ask for the same thing in source code.
  - It lists GCC, LLVM, HotSpot and "the V8 JavaScript engine" among the compilers that work this way.
  - There's a price. Where two branches meet, single assignment needs a special step to pick a value. Appel's paper is about how that step is a function's parameter in disguise.
- **For the post:** a precise statement of what's gained: you don't need to know where you are to know what a name means. It's about compilers. Whether people read the same way is section 7's question. The price is real for people too: one value from two branches wants a ternary or a function where a `let` would do.
- **Text:** `scratchpad/pr-lit/main/text/appel.txt`, `scratchpad/pr-lit/main/text/cytron.txt`, `scratchpad/pr-lit/main/text/ssa-book.txt`

### 12.2 In JavaScript the wider rule is already half the consensus: use `const` unless you must reassign. The reasons given are the reader's, and no source is cited for them. VERIFIED

- **Citations:** ESLint docs, _prefer-const_, https://eslint.org/docs/latest/rules/prefer-const . Airbnb JavaScript Style Guide, 2.1, https://github.com/airbnb/javascript#references--prefer-const . Jordan Harband, comments on eslint/eslint#3652, https://github.com/eslint/eslint/issues/3652 , and on airbnb/javascript#641, https://github.com/airbnb/javascript/issues/641
- **What it says:**
  - ESLint: `const` tells readers "this variable is never reassigned," and that's "reducing cognitive load and improving maintainability".
  - Airbnb: it stops you giving a reference a new value, "which can lead to bugs and difficult to comprehend code".
  - Harband: giving variables a new value "can make code harder to follow".
- **For the post:** Hayden's reason in the words of the tools. The claim about cognitive load is stated as a fact, and the page gives no evidence.
- **Text:** `scratchpad/pr-lit/main/text/es-preferconst.txt`, `scratchpad/pr-lit/main/text/airbnb-readme.txt`, `scratchpad/pr-lit/main/text/es-3652.txt`, `scratchpad/pr-lit/main/text/abn-641.txt`

### 12.3 `prefer-const` only reports a `let` that never changes. It marks the ones that do, and I found no request on ESLint, Biome or Oxlint for a rule that reports those. VERIFIED (docs); Negative finding

- **Citations:** ESLint docs, _prefer-const_, https://eslint.org/docs/latest/rules/prefer-const . eslint/eslint#6152, _Change `prefer-const` to permit the author to use `let` in the case of declaring an object that is then mutated._, gausie, 13 May 2016, https://github.com/eslint/eslint/issues/6152 . eslint/eslint#9651, _Update: added option to enforce immutables for prefer-const_, cmswalker, 22 November 2017, closed, https://github.com/eslint/eslint/pull/9651 . eslint/eslint#10442, _A new rule proposal to make const variable values immutable_, nirvik-d, 4 June 2018, https://github.com/eslint/eslint/issues/10442
- **What it says:**
  - The rule is for variables "declared using the `let` keyword, but never reassigned after the initial assignment". So `let` in a codebase that uses it means _this one changes_.
  - What people did ask for was the other half, objects held in a `const`. ESLint turned it down three times. Volodin on #9651: it "might give false hope of security to users". On #10442, platinumazure said it could give people "an incorrect understanding of how `const` actually works in JavaScript".
- **Negative finding (29 December 2026):** titles and bodies searched on the three trackers for `no-let`, `noLet`, `disallow let`, `reassign`, `single assignment`, `never reassign` and `immutable`. Unicorn has one narrow relative, on reassigning a module's variable from inside a function (sindresorhus/eslint-plugin-unicorn#1092, _Rule proposal: Forbid reassign top level variable in functions_).
- **For the post:** the pair to explain. `prefer-const` cleans up the labels, and nothing complains about what's left under `let`. Search on GitHub is rough, so say no request was found, not that there was none.
- **Text:** `scratchpad/pr-lit/main/text/es-preferconst.txt`, `scratchpad/pr-lit/main/text/es-6152.txt`, `scratchpad/pr-lit/main/text/es-9651.txt`, `scratchpad/pr-lit/main/text/es-10442.txt`, `scratchpad/pr-lit/main/text/search-nolet.txt`, `scratchpad/pr-lit/main/text/search-nolet2.txt`, `scratchpad/pr-lit/main/text/uni-1092.txt`

### 12.4 The rule exists in functional-programming plugins as `no-let`. Each one bans the keyword, and each came with ways out for loops or for locals. VERIFIED

- **Citations:** eslint-plugin-functional, _no-let_, https://github.com/eslint-functional/eslint-plugin-functional/blob/main/docs/rules/no-let.md . eslint-plugin-fp, _no-let_, https://github.com/jfmengels/eslint-plugin-fp/blob/master/docs/rules/no-let.md . tslint-immutable README, https://github.com/jonaskello/tslint-immutable
- **What it says:**
  - `functional/no-let`: "In functional programming variables should not be mutable". It's in the plugin's recommended set. Its options are `allowInForLoopInit`, on in that set, and `allowInFunctions`, which leaves only module-level `let`.
  - eslint-plugin-fp: "part of the answer is to not allow your variables to be reassigned".
  - tslint-immutable said there's "no reason to use `let` in a Redux/React application", and had an `ignore-local` option.
- **For the post:** they're the honest version of _never reassign any variable_, and the exceptions show where it hurts: counters, and values that build up inside one function. All three sit in packages about functional style, not in a general linter. None reports a parameter, so a project would need both rules.
- **Text:** `scratchpad/pr-lit/main/text/func-nolet.txt`, `scratchpad/pr-lit/main/text/fp-nolet.txt`, `scratchpad/pr-lit/main/text/tslimm.txt`

### 12.5 `let value = input` followed by two reassignments gets no report from Oxlint, Biome or Ultracite's ESLint preset. The same code on the parameter gets two. VERIFIED (My check, 29 December 2026)

- **What was run:** one file with five functions: a parameter reassigned twice, the same with a `let` copy, the same with two `const`s, an object changed through an alias, and `Object.assign` on a parameter. Oxlint 1.99.0 with every category on for its core, TypeScript, Unicorn, Oxc, import, promise, Node and JSDoc rules. Oxlint with Ultracite's core preset. ESLint 10.17.0 with Ultracite's core preset, no type information. Biome 2.6.12 with every rule group on.
- **Result:**
  - Every run reports the parameter version twice, on the two assignments.
  - No run reports the `let` version, the alias or the `Object.assign`. With every Oxlint category on, the only other reports are about exports and `one-var`, and those are on other lines.
  - One narrow exception exists. If the copy is overwritten before it's read (`let p = input; p = "x";`), ESLint's `no-useless-assignment` reports the wasted value.
- **For the post:** this is the gap Hayden's reason opens. For the reader the `let` version is the same function with one more line. The linters' own advice allows it: Biome says to "use a local variable instead", and Oxlint says `Consider using a different variable`. How often people and agents take that way out is for the corpus and the experiment to measure.
- **Text:** `scratchpad/pr-lit/main/text/run-let-sample.txt`, `scratchpad/pr-lit/main/text/run-let.txt`, `scratchpad/pr-lit/main/text/run-dead.txt`, `scratchpad/pr-lit/main/text/biome-rule.txt`

### 12.6 The best short account of the argument in JavaScript is Dan Abramov's. It says a new value causes bugs in three cases, and that a parameter is one of them. ANECDOTAL

- **Citation:** Dan Abramov, _On let vs const_, overreacted, 22 December 2019, https://overreacted.io/on-let-vs-const/
- **What it says:**
  - For: in a longer function "it can be easy to miss when a variable is reassigned", which may cause bugs. In a closure, `const` "gives you confidence" that the value is the one you saw.
  - Against: most new values do no harm. The three cases that do are a very large scope, a variable used in a nested function, and "when the value is a parameter", because it's "unexpected that it would be equal to something other than what was passed".
  - Against, too: a `const`-first codebase pushes people to write one long expression where an `if` would be clearer.
  - Abramov's conclusion is "I don’t care", and to use the codebase's convention.
- **For the post:** the case for a rule on parameters that stops short of every variable, from somebody with no stake in it. A parameter's name already says what it is: what the caller passed. It's an opinion, and it says so.
- **Text:** `scratchpad/pr-lit/main/text/justlet.txt`

### 12.7 The other side: one plugin requires `let`, and one well-known post argues that `const` everywhere hides which values matter. ANECDOTAL

- **Citations:** eslint-plugin-prefer-let README, The Frontside, https://github.com/thefrontside/javascript/tree/v3/packages/eslint-plugin-prefer-let . jamiebuilds, a post whose title swears about `const` and `let`, https://jamie.build/const
- **What it says:**
  - prefer-let allows `const` only at the top of a module. It says `let` reads better, and that preventing new values "is better accomplished as a linting rule".
  - jamiebuilds asks whether a `const` was meant to say "we should never change the answer", or whether "we just happen to never change it". Compilers gain nothing from `const` either, they say, because it's "really really easy" to see whether a name is ever assigned again.
- **For the post:** a fair objection to `const` as a signal: a rule applies it to everything, so it stops meaning a decision. It isn't an objection to avoiding new values. The plugin agrees that a linter should catch those.
- **Text:** `scratchpad/pr-lit/main/text/prefer-let.txt`, `scratchpad/pr-lit/main/text/abramov2.txt`

### 12.8 A language with single assignment gets its own bug: numbered names. Elixir's creator lets a name be bound again for that reason. VERIFIED (an interested party)

- **Citations:** José Valim, _Comparing Elixir and Erlang variables_, Dashbit, https://dashbit.co/blog/comparing-elixir-and-erlang-variables (first published in January 2016 by Plataformatec, http://blog.plataformatec.com.br/2016/01/comparing-elixir-and-erlang-variables/ ). Erlang reference manual, _Expressions_, https://www.erlang.org/doc/system/expressions.html
- **What it says:**
  - Erlang: "a variable can only be bound once".
  - A pipeline then becomes `FooBar0`, `FooBar1`, `FooBar2`. Add a step in the middle and every later number has to change. Miss one and the code uses the stale value, with no warning.
  - Valim's advice either way: a team is "much better off by giving explicit names instead of versioned ones".
- **For the post:** the strongest argument against the strict rule from a language that had it. It predicts what a bad fix looks like: `value2`, `newValue`, `_value`. In JavaScript the stale name is the parameter itself, still in scope. Worth counting in the agents' edits.
- **Text:** `scratchpad/pr-lit/main/text/elixir-vars.txt`, `scratchpad/pr-lit/main/text/elixir-vars2.txt`, `scratchpad/pr-lit/main/text/erl-ref.txt`

### 12.9 Two respected voices from C++ ask for the same habit, with running values left out. ANECDOTAL (Carmack); VERIFIED (the guidelines)

- **Citations:** John Carmack, _In-depth: Functional programming in C++_, Gamasutra, 2012, https://web.archive.org/web/20201231134012/https://gamasutra.com/view/news/169296/Indepth_Functional_programming_in_C.php . C++ Core Guidelines, ES.25 and ES.26, https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#es26-dont-use-a-variable-for-two-unrelated-purposes
- **What it says:** Carmack suggests "throwing const in front of practically every non-iterator variable you use", and speaks of `const` as a way "to enforce single assignment". The guidelines say not to use a variable "for two unrelated purposes", and give the reason in three words: "Readability and safety." The bad example is one loop counter used for two loops.
- **For the post:** both leave the counter alone, as Fowler's one job for each variable does (2.3). A rule that treats `total += x` like `name = name.trim()` goes further than they do.
- **Text:** `scratchpad/pr-lit/main/text/carmack-fp.txt`, `scratchpad/pr-lit/main/text/cpp-core.txt`

## Notes on Ultracite's presets (for Hayden, not for the post)

Read at `3fdf0b07` (8.4.x). Nothing in `packages/` was changed for this file.

1. **Biome doesn't report a reassigned destructured parameter, and it looks unreported.** `function Card({ title }) { title = title.trim(); }` is clean in Biome and an error in Oxlint and ESLint, so Biome users of Ultracite get less from the same setting. The cause is one match in `no_parameter_assign.rs` that leaves out names inside a pattern (3.11). ESLint's own test cases for it were left out when Rome ported the rule. It would make a small issue for Biome. Nothing was filed.
2. **Your reason covers any variable, and nothing Ultracite ships reports a reassigned `let`.** I ran all three. `let value = input; value = value.trim();` is clean everywhere (12.5). `prefer-const` only reports a `let` that never changes. The rule that would close it is `functional/no-let` (12.4), and even that plugin's recommended set lets loop counters through. This is a fact for the post, not a suggestion to turn it on.
3. **`props` has never been on in any of the presets, and nobody has asked for it** (11.3, 11.4). If you ever want it, it needs a list of exempt names on Oxlint and ESLint, as Airbnb found (4.4). Biome has no such list, and its `deny` misses many forms the other two report (3.12). `no-accumulating-spread` already reports the copy people write to avoid it in `reduce`.
4. **None of the settings protect the caller from `push`, `sort`, `Object.assign` or an alias.** For arrays, a `readonly` parameter type does (6.3). `prefer-readonly-parameter-types` would ask for it everywhere, and you turned that off in April 2026 for good reason (11.5).
5. **Biome's docs page still gives `arguments` as the reason, with no mention of strict mode** (3.13). ESLint corrected its own page in 2023. A one-line docs pull request, if you want one.
6. **The agent standards mention `const` and `let` and never parameters** (11.6). They did in 2025, and that old line is now in several hundred public repositories, so the post can't use those as outside support (10.12). A line belongs there only if the experiment shows agents taking the `let` copy or a numbered name.
7. **An ESLint fix is on its way** for a false report with `props` on (3.10). It doesn't touch the default, so the presets need nothing.

## Things that turned out wrong or different

**About the rule**

- **The default isn't watching the wrong half.** The brief's first framing was that the default reports the harmless change and is silent on the harmful one. That's true for the caller. Hayden's reason, ESLint's maintainers and Fowler are all talking about the reader, and for the reader the default reports the right thing (2.1, 3.2, 3.3, 11.1).
- **It isn't a rule against changing what's passed in.** The name, the docs' second paragraph and Airbnb's guide all blur the two. Both halves were asked for on the same day as separate rules (3.1), and Airbnb's own guide mislabels one as the other (4.1).
- **The Airbnb guide's V8 reason** was written in a day from one comment, and the person who made it has since said it may not be true (4.3). The page it cites limits it to sloppy functions that use `arguments` (section 5).
- **The guides aren't unanimous.** Google, Standard, XO and Idiomatic have no such rule (4.8), and Biome stopped recommending it in version 2 (3.13).
- **TypeScript's narrowing** is no longer much of an argument for the rule. Version 5.4 handles a parameter reassigned before the closure is made (6.2).
- **`--enforceReadonly` isn't coming soon.** The pull request was closed in March 2026 (6.4).
- **Sorhus's correct fix breaks the rule.** The best-known argument for `props` ends with `options = objectAssign({}, options)` (3.5).
- **There is no study behind the reader's reason in any of the places that give it.** No linter page, guide or language document read for this file cites one (2.11, 12.2).

**In the brief, or in the leads that came with it**

- **Beck** isn't a source for this. Smalltalk forbids the assignment already (2.9).
- **Kotlin** removed changeable parameters in M5.1, not M5 (2.7).
- **Ruff's `PLW`** lead is about loop names, not parameters. B006 is about a shared default object, and the fix it suggests gives the parameter a new value (2.13).
- **Fortran's changed constant** is real. The version where 4 becomes 5 wasn't found in any source (1.1).
- **The term _call by sharing_** is in the 1979 CLU manual, not the 1977 paper (1.3).
- **The slowdown ended with Node 8.3**, not Node 8 (5.3). The 100x figure is about `arguments`, not about this (5.4).
- **EvalPlus** doesn't report solutions that change their input. It copies the inputs for its own reference solution and never looks at the others (10.3).
- **Dolado et al.** (2003) is about `++` and `--` inside expressions, though the title says side effects (7.13).
- **The JavaScript smell studies** count any reused variable. None is about parameters or this rule (7.16).
- **The 2018 edition of Fowler** doesn't drop the copy. As a reader reproduced it, the parameter example still reassigns `result` (2.3).
- **Bugs from a new value do exist in JavaScript.** Three were found, all assignments the author expected the caller to see (8.10 to 8.12).
- **The proposal behind `toSorted`** gives tuples and frozen arrays as its reasons, not preventing accidental changes (9.3).
- **Redux Toolkit's docs** say `props: false` ignores assignment to `state`. It doesn't, and that's a good thing (9.2).
- **A Linux commit** titled as if it reassigned parameters resets two locals (8.17).
- **The Rollup 4.16 breakage** was a bug in the bundler. The source had no reassigned parameter (8.16).

**Numbers to handle with care**

- 1,213 seconds against 3,542 (7.5). The slow version was scrambled in other ways as well.
- 34.60% (7.16). The paper uses it for two different things.
- 47% of parameters never used to change an object (7.22). It's Java from the 2000s, and one program makes up 88% of the sample.
- 6.4% of projects switching the rule off (7.18). The paper gives no reasons. Many may have had it from Airbnb's preset, with `props` on, but that's a guess.
- 831 of 882 instruction files (10.12). GitHub's estimates, which don't add up with each other.
- 7 of 163 against 3 of 164 (10.5). Too few to call a difference.
- 176 of 2,033 (10.7). Contest-style Java, with no human baseline.
- None of nine, six of nine and four of five (8.18). Snippets picked by hand from known bugs. They show what the rule can see, not how often.
- 1 in 4 runs failing (8.2), and 30% faster (8.4). Each is one person's figure.

## Unverified or dropped

- **Fowler's books weren't opened.** The 1999 text comes from SourceMaking's reproduction in the Wayback Machine, and the 2018 parameter example from a reader's repository. Check a copy before quoting either at length (2.1, 2.3).
- **K&R** was read in an unofficial online copy (2.14).
- **Paywalled or not opened:** MISRA C rule 17.8 (only cppcheck's version was read), _Effective Java_, _Clean Code_, and §7.5 of _Code Complete_, where the page read shows only the heading. Don't cite any of them for this.
- **Abstract only:** Dolado et al. (2003), Katzmarski and Koschke (2012), Avidan and Feitelson (2017), Sajaniemi's journal and workshop papers, Nakagawa et al. (2014), and Ikutani and Uwano (2014).
- **Full text not obtained:** Johannes, Khomh and Antoniol (2019), known here only through its replication (7.16).
- **Semantic Scholar** answered every request with HTTP 429, so it wasn't searched.
- **Whether C# will get read-only parameters** is open. csharplang#8478 records no decision (2.16).
- **That Le, _Variable-as-Box vs Variable-as-Name_** (Zenodo, 2026) is one author's literature review, not peer reviewed. Not used.
- **Unkel and Lam's** figures on fields that are written once were seen only as quoted by others. Left out.
- **How often anyone copies the parameter into a `let` to quiet this rule.** No source counts it. The corpus and the experiment have to.
- **Whether models follow code worse when variables change.** No study was found (10.1).
- **Harm from three of the bugs.** No user report was found for Vite (8.6), TheCombine (8.10) or `swapRenderers` (8.12). kubeedge's report is open, with no maintainer's answer (8.13).
- **Solid.** The props pages tried on its docs site returned 404, so it has no entry.
- **No strong case** was found in VS Code, tRPC, Excalidraw, Radix or shadcn/ui.
- **Left out for repeating others:** Astro #18891 and #17693, Redux Toolkit #5701, express-limiter #39, and four small Python fixes. `qurl-integrations` #1704 has a fix the default would report, but was closed without merging.
