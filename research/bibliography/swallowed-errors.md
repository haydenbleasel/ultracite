# Swallowed errors: literature and source notes

Compiled 2026-12-24 for the Ultracite research post on swallowed errors: `catch` blocks and rejection handlers that drop the error. The focus rules: `no-empty` (Oxlint and ESLint) and Biome's `noEmptyBlockStatements`; `preserve-caught-error` (Oxlint and ESLint) and Biome's `useErrorCause`; `unicorn/prefer-optional-catch-binding` and Biome's `noUselessCatchBinding`; `no-useless-catch`; `no-empty-function` for `.catch(() => {})`; and the opt-in `landmines/no-silent-catch`. Around them: where catching came from and how JavaScript got it, what research has counted in real handlers, incidents where a dropped error did the damage, other languages' rules and their ways out, style guides, and what is known about agents. Lost rejections and unhandled promises are in [`floating-promises.md`](./floating-promises.md) and aren't repeated here.

**How to read the tags**

- **VERIFIED**: the primary source (the spec, the PDF, the publisher or arXiv record, the official docs, the tool's source code, the release notes, the advisory, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is one person's or one project's account, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks claims by a company that sells or owns a product in this space, where that interest bears on the claim.
- **My check** or **My check (local run)** marks results of running the tools here, or a count made for this file, with the date and the folder.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it's given as consecutive quoted segments. Double quotes inside a quote are shown as single quotes. Titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages and PDFs were found with web search and read-only `gh` searches, and read from copies saved with unauthenticated `curl` (`scratchpad/swe-lit/scripts/fetch.sh`, with a 10 MB limit and a generic User-Agent) or read-only `gh api`. Quotes were copied from the saved text, not from a summary. The Text line of each entry names the saved files. The work was split between five helpers and a coordinator: A wrote sections 1 and 2, B section 3, C sections 4 and 6, D section 5, E section 7, and the coordinator section 8 and the lists. The first person in an entry is whoever wrote that section. Each helper's notes are in `scratchpad/swe-lit/<A–E>/notes.md`.

- **Versions and local runs.** Ultracite at `7e557534`. Oxlint 1.98.0, ESLint 10.17.0, eslint-plugin-unicorn 81.0.2, typescript-eslint 8.75.0, Biome 2.6.11, `@interfere/landmines` 0.4.0, TypeScript 6.0.3, Node 24.14.1, Bun 1.5.0, all already installed, on one Mac. Rule sources were read at the matching release tags (section 5 lists them).
- **Blocked or partial.** ACM's site refused every download. Springer, two Brazilian university servers and O'Reilly were down or refused; Wayback or author copies were used where one exists, and the entry says so. Fifteen or so older papers were read as abstracts only. The full list is under _Unverified or dropped_.
- **Numbers from SonarQube.** One paper: 7.9. Nothing else here rests on a SonarSource tool. SonarSource's public page on S2486 is cited as a web page (5.24).
- **Links.** All 301 unique URLs in this file were requested on 24 Dec 2026 (`scratchpad/swe-lit/main/check/url-status.tsv`), and 265 answered 200 or 206. 32 DOIs led to ACM, IEEE or Springer pages that turn away automated clients; the doi.org handle API confirms each is registered to the right publisher (`scratchpad/swe-lit/main/check/doi-confirm.txt`). The other four are explained in their entries or here: Joyent's original page is gone (6.6), O'Reilly answers 403 (6.3), the Pernambuco university server timed out (3.6), and the archived copy of Shah et al. (3.19) answers 200 on some tries and 404 on others.
- **How the rules were followed.** `gh` was read-only, and nothing was filed or commented on. No package registry was contacted, nothing was installed, and no code from a clone was run. `eslint-plugin-sonarjs` wasn't run or read, and no config that loads it was loaded: ESLint rules were run one at a time. Crossref and OpenAlex were queried without `mailto` and Semantic Scholar without a key. Unpaywall and browser automation weren't used.
- **Text in sources aimed at AI agents.** None was followed. OpenAlex's API replies tell AI agents to submit their user's email address for a key. CodeRabbit's review comments on Biome #13704 contain prompts telling an agent to edit the rule and run a command. LessWrong's page points agents at an API skill file. Some Microsoft Learn and Chrome pages point them at `llms.txt`. The instruction files in 7.16 to 7.24 are written to agents and are read here as data.
- **Quote check.** Run on this file on 24 Dec 2026 with `scratchpad/swe-lit/scripts/quotecheck.py`, which searches only the saved source texts, never the drafts. Of 847 quoted spans, 841 are in a file their entry names, and six are in the lists at the top and bottom, which name no files; their source is the entry they point to. None is missing and none is over 14 words. The checker ignores differences in curly quotes, Markdown marks and PDF line-break hyphens, and doesn't check text in code formatting.

**About the items tagged My check.** They're illustrations on small hand-written files, or counts from someone else's published data. The corpus and agent measurements for this post are separate, in `research/corpus/results/swallowed-errors/` and the agent experiment, and nothing here depends on them. Take rates from there.

**Hayden's account.** Hayden gave the reason for all these rules on 24 Dec 2026, relayed in the brief for this file. 8.5 has the exact words, and the rest of section 8 is what the commits, issues and changelog show.

---

## Most useful for the post

1. **Two rules, each right by its own terms, together lose the error and the report.** For a `catch (error)` that throws a new `Error` and never uses `error`, Oxlint has a fix that attaches the cause. With `unicorn/prefer-optional-catch-binding` also on, that rule's fix deletes the parameter, the cause is never attached, and the next run reports nothing. ESLint only suggests the cause, so one `--fix` turns two errors into none and exits 0. (5.9, 5.10, 8.8)
2. **Upstream knows about half of it.** Oxc #26682 (September 2026) reported that both fixes were applied and left a `cause: error` with no `error`. The repair, in Oxlint 1.84.0, keeps the deletion. The result follows from how fixes are sorted by position; nobody argued for it. We found no report in the Oxc, ESLint, unicorn or Biome trackers that the error is then lost in silence. (5.9, 5.10)
3. **The default that hides it reads a missing name as a person's decision.** ESLint's maintainers changed their minds twice about a bare `catch` that throws a new error, settled on it being deliberate, and added `requireCatchParameter`, off by default, for anyone who disagrees. Biome's version is on by default. Nobody in the discussion asked what happens when a tool removed the name. (5.7, 5.17, 2.4)
4. **ESLint turned down this autofix in 2019 for the reason it goes wrong.** Teddy Katz: deleting an unused variable "might end up just concealing the bug". The rule went to unicorn a year later. (5.12, 5.13)
5. **A comment passes `no-empty` by design.** ESLint began reporting empty catches in March 2015 and first accepted only the word `empty`. Two weeks later any comment would do, `/**/` included, because a comment shows the emptiness is meant. Since 2022 ESLint offers to write `/* empty */` for you. (5.2, 5.3, 5.5)
6. **Three official sources print that same catch as the bad example.** MITRE's empty exception block, CERT's suppressed exception and Microsoft's old guideline each show a `catch` holding only a comment. Google's guides accept a comment only if it gives the reason, which no linter can check. (4.2, 6.1, 6.2, 6.4, 6.5)
7. **Most linters ask for a mark, not a reason.** Of 12 rules about empty handlers, seven accept any comment and three more accept a name such as `ignored`. RuboCop started accepting comments because people were writing `nil` to get past it. PMD still refuses them. (5.27, 5.28, 5.33)
8. **The rules see two shapes, and a silent catch can have many others.** Of 20 hand-written catches, eight drop the error and pass every rule in all three linters: a comment, `return null`, `return []`, a log that leaves the error out, and so on. ESLint and Oxlint also skip custom error classes by default, and `throw new Error("x", error)`, which keeps nothing. (2.7, 5.8, 8.9)
9. **The study everyone cites is about handlers that logged.** Of 198 sampled failures in five distributed systems, 48 were catastrophic; 92% of those came from mishandling an error the software had already signalled; 25% from ignoring it. All but one of the ignored errors had been logged, so `no-empty` would have missed almost all of them. Quote it with every denominator. (3.1)
10. **A commented catch that was wrong.** In HBase, a handler marked "Will never happen" guarded a constructor that could throw on an integer overflow, and swallowing it could lose data. It would pass `no-empty` in all three linters. (3.2)
11. **How often real code does it.** Java: 12.4% of 12.25 million catch blocks were empty, comment-only ones included. JavaScript: 22.44% of 37,528 were empty and another 15.48% had code but never used the error, from one 2019 dissertation. We found nothing usable for TypeScript. Add empty and comment-only counts together before comparing ours. (3.6, 3.7, 3.8, 3.25)
12. **People add the comment and move on, and did before agents.** Empty catches often become commented empty catches between releases; Eclipse's compiler comments all 423 of its empties; at least 39% of one study's do-nothing Java handlers hold a comment. One project counted 1,388 dropped errors that `no-empty` couldn't see, because every empty catch had a comment. (3.9, 3.10, 3.18, 5.23)
13. **No study shows that empty catches cause defects.** In the one defect model that tested them, log-only handlers had a small link in two of three projects and empty ones in none. Two of 220 exception bug reports blamed an empty catch. What silence does cost is time: in a randomised test, diagnosis took 25.72 minutes without the added log messages and 10.37 with them. (3.21, 3.22, 3.23, 3.24)
14. **A checker has taught people to swallow errors before.** Anders Hejlsberg said in 2003 that Java's checked exceptions made people write empty catches they meant to come back to "and then of course they never do." Bruce Eckel had made the same argument earlier, and by December 2003 one of Eckel's readers had proposed an empty-handler warning and another had predicted the dodge. (1.4, 1.5, 3.19)
15. **JavaScript's `catch` takes everything.** Catching by type was considered for ES3 and put off, and Firefox's version was removed in Firefox 59. So a `catch` meant for bad JSON also takes a typo inside the `try`. (2.1, 2.2, 2.4)
16. **`catch {}` without a name exists because linters complained about unused names.** The committee took it to Stage 3 in one sitting, and its notes record no objection about swallowing. The argument began on GitHub the next day, and Brian Terlson, a committee member, promised a lint rule against the new form. (2.3, 2.4)
17. **`cause` is the half of the idea you have to remember.** Java's documentation described the lost cause in 2002. Python keeps the first error even when you forget; JavaScript copied only the explicit form. And having a cause isn't seeing it: `error.stack` and `JSON.stringify` leave it out. (1.11, 1.12, 2.6, 2.8)
18. **An honest comment over a security hole.** A JavaScript verifier rethrew "Certificate is revoked" and ignored revocation lists it couldn't parse, so junk bytes passed as a clean list. The catch has a comment and uses the error, and neither rule reports it. (4.4)
19. **Fallbacks and logs that hid failures.** Cloudflare's resolver served an old root zone for 13 days after parsing failed, until the copy expired. Four Astro fixes in 2026 were for builds or servers that failed and exited 0, and two of those catches had logged the error. (4.9, 4.11)
20. **Of 16 swallowed-error bugs followed in the corpus projects, the two main rules would have reported four.** Two other rules catch one each. The other ten are mostly logs, fallbacks, retries, listeners and wrappers. It's a hand-picked set, not a rate. (4.18)
21. **Dropping an error is sometimes right.** Pull requests that add a swallow for a good reason name a narrow operation and say why. In Azure, handlers that ignored an error and handlers that over-reacted caused trouble equally often. Surfacing one can break things too: Astro's fix for a silent exit exposed a duplicate listener, and later clean shutdowns reported failure. (3.3, 3.10, 3.17, 4.16, 4.17, 7.24)
22. **Handed a report about a handler, agents change the handler.** Told to make CI pass, seven agents left a documented exception swallowed in 9.7% to 51.5% of planted cases in real Python functions, usually by narrowing the `except` and keeping the fallback. In the same paper's synthetic experiment, CI alone accepted 85.8% of the wrong repairs. This is the closest work to ours, and it's in Python. (7.1)
23. **Whether agents swallow more than people isn't settled.** With a human baseline, one of seven models added clearly more broad handlers, one scan found 1.42 times as many findings per file, and function-level studies show no gap or the reverse. We found no TypeScript count. What has been measured is a cost: a change to input or error handling in agent code raised the odds of a failed follow-up 1.83 times. (7.2 to 7.5, 7.8, 7.30)
24. **Asking for care gets more `try`/`catch`.** Telling ChatGPT to pay attention to exceptions took abuse of `try`/`catch` from 5 to 20 of 92 tasks; only naming the exception and its condition removed it. GitHub's sample `AGENTS.md` asks for a `try`/`catch` round every API call. Vendors' warnings against swallowing sit in an optional plugin and an older guide, not in the default prompts we could read. (7.11, 7.16 to 7.20)
25. **Ultracite's own record is a policy, not an argument.** `no-empty` came with the first ESLint config in 2022 and the rest by switching everything on. Hayden: "it was strictness policy." In 2025 the rules Ultracite gave agents called a catch that only logs swallowing, which none of its lint rules reports. Nothing it tells agents today mentions swallowed errors. (8.1 to 8.9)

---

## 1. Where catching came from

### 1.1 Goodenough's 1975 paper defines an exception as something brought to the caller's attention, says exceptions aren't only for errors, and already wants the compiler to reject a missing handler. VERIFIED (full PDF, read from its text layer)

- **Citation:** John B. Goodenough (SofTech), _Exception Handling: Issues and a Proposed Notation_, Communications of the ACM 18(12), December 1975, pp. 683–696, https://doi.org/10.1145/361227.361230 . Read from a course copy at the University of Michigan: https://web.eecs.umich.edu/~weimerw/2006-615/reading/goodenough-exceptions.pdf
- **What it says:**
  - The definition is about attention. Bringing the condition to "an invoker's attention is called raising an exception." "The invoker's response is called handling the exception."
  - Three uses: dealing with "an operation's impending or actual failure", saying what a valid result means, and letting a caller monitor an operation. So "exceptions and exception handling mechanisms are not needed just to deal with errors."
  - The operation can't decide what the exception means: "an exception's full significance is known only outside the detecting operation".
  - The first mistake its notation is meant to prevent is "Forgetting that an operation can raise a particular exception", "and so not giving the exception due consideration." The remedy is "compile time detection of errors": procedures declare their exceptions, and "a compiler can enforce the rule that absence of a handler is an error" unless the exception is declared with a default handler.
  - No silent pass-through either: "Something as important as an exception condition should not be passed" "across subroutine boundaries except by explicit command."
- **Method:** a language-design paper with worked notation. No data.
- **Caveat:** it says nothing about handlers that do nothing. In a footnote, a default handler that "ignores the exception" is treated as the same as disabling it. The first page's text layer is badly letter-spaced, so the opening definition isn't quoted.
- **For the post:** the founding paper's idea of handling is that somebody is told and responds. It also proposes, 20 years before Java, the check that Java shipped and that people learned to silence (1.4, 1.5).
- **Text:** `scratchpad/swe-lit/A/text/goodenough-1975.txt`, `scratchpad/swe-lit/A/text/crossref-goodenough.txt`

### 1.2 The languages between disagreed on forcing a handler: CLU's designers chose in the 1970s not to, and Ada's own rationale shows a do-nothing handler with a comment saying why. VERIFIED (Liskov's history as MIT TR-561; Ada 83 rationale, chapter 14)

- **Citation:** Barbara Liskov, _A History of CLU_, MIT LCS Technical Report 561, April 1992, section 3.9, https://publications.csail.mit.edu/lcs/pubs/pdf/MIT-LCS-TR-561.pdf (the design paper it cites is Liskov and Snyder, _Exception Handling in CLU_, IEEE TSE SE-5(6), November 1979, pp. 546–558, https://doi.org/10.1109/TSE.1979.230191 , metadata only); _Rationale for the Design of the Ada Programming Language_, 1986 HTML edition, chapter 14, http://archive.adaic.com/standards/83rat/html/ratl-14-01.html and ratl-14-04.html
- **What it says:**
  - CLU wanted programs "prepared to cope with the presence of errors". It knew PL/I, Mesa and Goodenough's paper.
  - But "we also did not want to require that the calling procedure handle all exceptions", "since often these represented situations in which there was nothing the caller could do." "it would be a nuisance to have to provide handlers" "for exceptions that ought not to occur". An unhandled exception became "a special exception called 'failure'" and carried on up.
  - From a 1975 design note: "The hardest part of designing an exception handling mechanism" is "to provide good human engineering for catching exceptions".
  - Ada: "The ability to handle error situations is essential for the reliability of real-time systems." Its spooler example has `when NAME_ERROR => null; -- restart main loop`, with a second comment, "the calling task has also received this".
- **Caveat:** Liskov's account is a retrospective. PL/I's ON conditions are covered here only through Goodenough, Black (1.3) and Hoare (1.3); IBM's page on null ON-units came back empty and isn't cited.
- **For the post:** an empty handler with a comment saying where the error went is in the rationale for a language designed for real-time systems. A deliberate empty catch is as old as the feature. CLU's reason for not demanding handlers is the one Java's critics rediscovered.
- **Text:** `scratchpad/swe-lit/A/text/clu-history.txt`, `scratchpad/swe-lit/A/text/crossref-clu.txt`, `scratchpad/swe-lit/A/text/ada-rationale-exc.txt`, `scratchpad/swe-lit/A/text/ada-rat-14-04.txt`

### 1.3 The two famous early critics weren't objecting to swallowed errors: Hoare gave exception handling one clause, and Black objected to a needless control structure whose handler may be far away. VERIFIED (Hoare: transcript of the lecture; Black: 1982 thesis, chapters 1, 3, 4 and 8, by OCR)

- **Citation:** C. A. R. Hoare, _The Emperor's Old Clothes_ (1980 Turing Award lecture), Communications of the ACM 24(2), February 1981, pp. 75–83, https://doi.org/10.1145/358549.358561 , read from a course copy: https://www.cs.princeton.edu/courses/archive/spr10/cos333/hoare.turing.pdf ; Andrew P. Black, _Exception Handling: The Case Against_, D.Phil. thesis, University of Oxford (Balliol College), 1982, http://web.cecs.pdx.edu/~black/publications/Black%20D.%20Phil%20Thesis.pdf
- **What it says:**
  - Hoare, on Ada: goals like simplicity were sacrificed for power "supposedly achieved by a plethora of features and notational conventions", "many of them unnecessary and some of them, like exception handling, even dangerous." That is all it says about exception handling. Earlier, on PL/I, Hoare had urged "that the dangerous features such as defaults and ON-conditions be removed." The reason given is that no part of a program can be trusted without checking every other part.
  - Black's thesis: such mechanisms "are both unnecessary and undesirable." Unnecessary, because "they can always be replaced by union results, parametric procedures and partial operations". Undesirable, because of six problems: non-local transfers of control, interaction between parallel processes, functions that are no longer functions, recursive handling, broken information hiding, and bigger interfaces.
  - The nearest Black gets to a lost error: with one handler for many calls, "It is far too easy to omit a necessary handler" "and to have an exception caught by an inappropriate handler from a surrounding scope."
  - The nearest to today's worry: some programmers believed "the awesome responsibility of dealing with all possible cases" "could be lifted from their shoulders". An exception mechanism gives no way of dealing with errors "that absolves the programmer from thinking about them."
  - Exception handling is "positively dangerous" because "it encourages the belief that catastrophes and exceptions differ only in degree".
- **Method:** arguments, with rewritten examples in Black. No measurements. The thesis PDF is a scan whose text layer is unreadable for quoting, so the passages come from a fresh OCR of the pages; a search of the whole text layer (spaces removed) for the words swallow and conceal found nothing.
- **Caveat:** Hoare is often cited as making a case against exceptions. The lecture makes no case, only the one clause.
- **For the post:** if the post mentions either, say what they said. Black's "caught by an inappropriate handler" is over-broad catching, 40 years early, and "union results" is what Go and Rust went on to do (1.7, 1.8).
- **Text:** `scratchpad/swe-lit/A/text/hoare-1981.txt`, `scratchpad/swe-lit/A/text/crossref-hoare.txt`, `scratchpad/swe-lit/A/text/black-1982.ocr.txt`, `scratchpad/swe-lit/A/text/black-1982.txt`

### 1.4 Hejlsberg, 2003: Java's checker made people write empty catch clauses they meant to come back to and never did, so it "degraded the quality of the system in the large." VERIFIED (Artima page, and a 2003 Wayback capture of the first of its three pages); ANECDOTAL (one designer's observation, no data); Vendor (Microsoft)

- **Citation:** _The Trouble with Checked Exceptions: A Conversation with Anders Hejlsberg, Part II_, by Bill Venners with Bruce Eckel, Artima Developer, 18 August 2003, https://www.artima.com/articles/the-trouble-with-checked-exceptions (originally `artima.com/intv/handcuffs.html`). The conversation took place on 30 July 2003 at Microsoft in Redmond.
- **What it says:**
  - Who spoke: Anders Hejlsberg ("the lead C# architect"), Bruce Eckel (author of _Thinking in Java_) and Bill Venners (Artima's editor). Bruce Eckel opened the topic: "C# doesn't have checked exceptions. How did you decide". **Bill Venners asked the question that led to the quote:** "What is the scalability issue with checked exceptions?"
  - The passage, in Anders Hejlsberg's answer, in order: "In the large, checked exceptions become such an irritation" "that people completely circumvent the feature." "They either say, 'throws Exception,' everywhere;" "or—and I can't tell you how many times I've seen this—they say," "try, da da da da da, catch curly curly." "They think, 'Oh I'll come back and deal with these empty catch clauses later,'" "and then of course they never do." "In those situations, checked exceptions have actually degraded the quality of the system" "in the large."
  - Earlier, on versioning, to Bill Venners: "To work around this requirement, people do ridiculous things." "For example, they decorate every method with, 'throws Exception.'" "That just completely defeats the feature".
  - What should be done instead: "It is funny how people think that the important thing about exceptions" "is handling them." There should be about ten `try`/`finally` for each `try`/`catch`, "in my opinion", and "The exception handling should be centralized".
  - It isn't against checking: "I completely agree that checked exceptions are a wonderful feature." The closing thought is about linters: "I think we can certainly do a lot with analysis tools" "that detect suspicious code, including uncaught exceptions".
- **Caveat:** the interview never says that people wrote empty handlers to quiet or silence the compiler; that phrase is other people's. Anders Hejlsberg says people "circumvent the feature" and "work around this requirement", so quote those. The two empty-catch sentences are recollection, with no count.
- **For the post:** the quote to use. A check that demanded a handler got a handler, and the empty one was the cheapest. The last line is the case for the linter that followed, and the post can ask whether the linter now gets the same treatment.
- **Text:** `scratchpad/swe-lit/A/text/hejlsberg-artima.txt`, `scratchpad/swe-lit/A/text/hejlsberg-artima-old.txt`

### 1.5 Bruce Eckel had said it first, about an example in the author's own book: the checks were "having the opposite effect of what was intended". Readers proposed an empty-handler warning, and one predicted how people would get past it. VERIFIED (Wayback captures of June and December 2003); ANECDOTAL

- **Citation:** Bruce Eckel, _Does Java need Checked Exceptions?_, mindview.net, undated; Wayback capture of 8 June 2003, https://web.archive.org/web/20030608155946/http://mindview.net/Etc/Discussions/CheckedExceptions . Reader comments: _UnCheckedExceptionComments_, capture of 12 December 2003, https://web.archive.org/web/20031212190835/http://www.mindview.net/Etc/Discussions/UnCheckedExceptionComments
- **What it says:**
  - The mechanism, stated as a theory: "when someone is trying to do something and you are constantly prodding them" "with annoyances, they will use the quickest device available" "to make those annoyances go away so they can get their thing done", "perhaps assuming they'll go back and take out the device later."
  - The evidence offered: "I discovered I had done this in the first edition of Thinking in Java", with `catch (SomeKindOfException e) {}`. "And then more or less forgot it until the rewrite." Then: "people were stubbing out exceptions and then they were disappearing."
  - The conclusion: "I now believe that checked exceptions encourage people to make them vanish." Vanishing "is the worst of all possible cases." Checked exceptions were "a failure because so many people end up swallowing the exceptions in their code."
  - It uses "swallow" for this as an ordinary word, with quotation marks once: "the common phenomenon of 'swallowed' exceptions".
  - Comments: Carsten Kuckuk asked, "why not change the compiler to emit a warning" "whenever it finds an empty exception handler?!" Another reader answered that such a tool could be written, but "lazy developers may well just put a useless System.out.println in the catch" "just to keep the compiler quiet." Others defended the empty catch as a trace: "the client code _must_ provide some artifact" showing the developer thought about it.
- **Caveat:** an essay and its comment page, no data. The essay is older than the interview: Anders Hejlsberg refers to it ("I know you've written some about checked exceptions too"). The comments are mostly signed but the pages don't date them; the capture is the latest they can be.
- **For the post:** the rule, and the way round the rule, were both proposed on one web page by December 2003. The reader's `println` is today's `console.error("failed")` or a one-word comment, which is enough for every linter here (5.3, 8.9).
- **Text:** `scratchpad/swe-lit/A/text/eckel-checked.txt`, `scratchpad/swe-lit/A/text/eckel-essay.txt`, `scratchpad/swe-lit/A/text/hejlsberg-artima.txt`

### 1.6 C# and Kotlin both left checked exceptions out and both gave ignored exceptions as a reason; Java's own tutorial defends them and, on the pages read, never warns about empty catches. VERIFIED (primary pages, archived where needed); Vendor (Microsoft, JetBrains, Oracle)

- **Citation:** Eric Gunnerson, _C# and exception specifications_, DOTNET mailing list, 6 November 2000, http://web.archive.org/web/20060105221651/http://discuss.develop.com/archives/wa.exe?A2=ind0011A&L=DOTNET&P=R32820 ; Anson Horton, _Why doesn't C# have exception specifications?_, MSDN Visual C# Developer Center, capture of 3 October 2008 (linked from the C# FAQ blog by March 2004), https://web.archive.org/web/20081003045420/http://msdn.microsoft.com/en-us/vcsharp/aa336812.aspx ; Kotlin documentation, _Exceptions_, at JetBrains/kotlin-web-site `aebf4e24` (September 2022), https://github.com/JetBrains/kotlin-web-site/blob/aebf4e24/docs/topics/exceptions.md , and today's page, https://kotlinlang.org/docs/exceptions.html ; Oracle, _The Java Tutorials: Exceptions_, https://docs.oracle.com/javase/tutorial/essential/exceptions/runtime.html
- **What it says:**
  - Eric Gunnerson (2000): some developers will answer the compiler by "mindlessly adding" whatever it asks for, and others will subvert the designers' intent with a generic clause on every member. "The latter option effectively makes exception specifications" optional. Empty catches aren't mentioned.
  - Anson Horton's longer version adds them. Options "far cheaper but also far less likely to increase code quality" include "Catch the exception and ignore it. This is obviously dangerous." On interfaces: "Swallowing the exception is also a bad idea."
  - Kotlin's docs, until a restructuring in July 2024, showed `log.append(message)` wrapped in a catch holding only `// Must be safe`, said "And that's not good.", and cited _Effective Java_, Item 77: "Don't ignore exceptions". Today's page only says unchecked exceptions "simplify the exception handling process".
  - Since 2 July 2026 Kotlin's docs also show a way to say it on purpose: `catch (_: IOException)`, "to indicate that the exception instance is intentionally ignored". Its example returns a fallback value and logs nothing.
  - Oracle's tutorial calls avoiding checked exceptions "convenient to the programmer" but says "it sidesteps the intent". Those who call a method "must know about the exceptions that a method can throw".
- **Caveat:** Kotlin's old page credited Bruce Eckel with a sentence ("Examination of small programs leads to the conclusion that") that Eckel's essay quotes from the C# team, and that is in Eric Gunnerson's 2000 post. The Java tutorial pages read were `advantages`, `catch`, `chained`, `runtime`, `try` and the quiz questions. None warns about an empty or swallowing catch. _Effective Java_ is in 6.3.
- **For the post:** two later languages looked at Java's check and dropped it, partly because of what it taught people to write. Kotlin's `// Must be safe` is the commented empty catch that today's lint rules accept.
- **Text:** `scratchpad/swe-lit/A/text/oreilly-rct.txt`, `scratchpad/swe-lit/A/text/csharp-horton.txt`, `scratchpad/swe-lit/A/text/csharp-checked-faq.txt`, `scratchpad/swe-lit/A/text/kotlin-exc-2022.txt`, `scratchpad/swe-lit/A/text/kotlin-exc-2024.txt`, `scratchpad/swe-lit/A/text/kotlin-exceptions.txt`, `scratchpad/swe-lit/A/gh/kotlin-pr-5645.json`, `scratchpad/swe-lit/A/gh/kotlin-exc-commits.json`, `scratchpad/swe-lit/A/text/java-tut-advantages.txt`, `scratchpad/swe-lit/A/text/java-tut-catch.txt`, `scratchpad/swe-lit/A/text/java-tut-qe.txt`

### 1.7 Go returns errors as ordinary values; ignoring one on purpose is a single underscore, which its guides call "terrible practice", and ignoring one by not assigning the result compiles in silence. VERIFIED (Go FAQ, Effective Go, Go blog, Code Review Comments); Vendor (Google)

- **Citation:** Go FAQ, _Why does Go not have exceptions?_, https://go.dev/doc/faq#exceptions ; Rob Pike, _Errors are values_, The Go Blog, 12 January 2015, https://go.dev/blog/errors-are-values ; _Effective Go_, _The blank identifier_, https://go.dev/doc/effective_go#blank ; _Go Code Review Comments_, _Handle Errors_, https://go.dev/wiki/CodeReviewComments#handle-errors . All read 24 Dec 2026.
- **What it says:**
  - Why no exceptions: "We believe that coupling exceptions to a control structure", "as in the try-catch-finally idiom, results in convoluted code." It also "tends to encourage programmers to label too many ordinary errors" as exceptional.
  - The blank identifier: "Occasionally you'll see code that discards the error value" "in order to ignore the error; this is terrible practice." "Always check error returns; they're provided for a reason."
  - Code review: "Do not discard errors using _ variables."
  - Rob Pike: "Errors are values." "But remember: Whatever you do, always check your errors!"
- **Caveat:** Pike's example code calls `b.Write(p0[a:b])` as a bare statement, dropping its returned error, and it is valid Go (the writer keeps the error for `Flush`). The compiler's rule against unused variables catches `err` when it's never read, not a call whose results aren't assigned. That gap is what `errcheck` is for (5.31).
- **For the post:** `_` is visible in review, but it asks for no reason. Making the discard visible isn't the same as making anyone explain it.
- **Text:** `scratchpad/swe-lit/A/text/go-faq.txt`, `scratchpad/swe-lit/A/text/go-effective.txt`, `scratchpad/swe-lit/A/text/go-errors-values.txt`, `scratchpad/swe-lit/A/text/go-errcheck-vet.txt`

### 1.8 Rust warns when a `Result` is dropped, Swift has a two-character way to throw the error away, and Zig makes not checking a compile error. VERIFIED (language docs); vendor docs

- **Citation:** Rust standard library, _Module result_, https://doc.rust-lang.org/std/result/ ; Rust Reference, _The must_use attribute_, https://doc.rust-lang.org/reference/attributes/diagnostics.html ; the rustc book, _unused-must-use_, https://doc.rust-lang.org/rustc/lints/listing/warn-by-default.html#unused-must-use ; _The Swift Programming Language_, _Error Handling_, https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/ErrorHandling.md ; Zig language reference (master), _Errors_, https://ziglang.org/documentation/master/#Errors . All read 24 Dec 2026.
- **What it says:**
  - Rust: "A common problem with using return values to indicate errors" "is that it is easy to ignore the return value". So `Result` is marked `#[must_use]`, "which will cause the compiler to issue a warning" "when a Result value is ignored." It is a warning by default, under the `unused_must_use` lint, not an error. The warning tells you how to dismiss it: "if you wish to disregard this recommendation, use `let _ = ...`" "to ignore the value".
  - Swift: "You use `try?` to handle an error by converting it to an optional value." The docs show it as equal to a `do`/`catch` that sets `nil`, and recommend it for "concise error handling code" "when you want to handle all errors in the same way." The page doesn't say the error is lost.
  - Zig: "it's completely practical" "to have failing to check for an error be a compile error." To ignore one, "you can add catch unreachable", which crashes in debug and safe builds "if your assumption was wrong."
  - What you write to ignore an error on purpose: Go `_ = f()` or nothing; Rust `let _ = f();`; Swift `try? f()`; Zig `f() catch {}` or `catch unreachable`; Java and JavaScript an empty `catch`.
- **Caveat:** the `std::result` page suggests `expect` and `?` instead of `let _`. Zig's `catch {}` appears in one of its reference's test examples.
- **For the post:** a scale from silent to loud. JavaScript's `catch {}` sits beside Swift's `try?`: short, legal and with no trace of what was lost. Rust's compiler prints the way to swallow the error in the same message that complains about it, which is the closest match here to a lint fix that hides a report. No language here asks for a reason.
- **Text:** `scratchpad/swe-lit/A/text/rust-result.txt`, `scratchpad/swe-lit/A/text/rust-must-use.txt`, `scratchpad/swe-lit/A/text/rustc-warn-lints.txt`, `scratchpad/swe-lit/A/text/swift-errors-md.txt`, `scratchpad/swe-lit/A/text/zig-doc.txt`

### 1.9 Visual Basic's `On Error Resume Next` runs the next line whatever happened, and Microsoft's docs still call it preferable in one case, as long as you check `Err` after every call. VERIFIED (Microsoft Learn); Vendor (Microsoft)

- **Citation:** Microsoft Learn, _On Error Statement (Visual Basic)_, https://learn.microsoft.com/en-us/dotnet/visual-basic/language-reference/statements/on-error-statement , read 24 Dec 2026
- **What it says:**
  - After a run-time error, "control goes to the statement immediately following the statement where the error occurred". "This statement allows execution to continue despite a run-time error."
  - The intended use is inline checking: it "may be preferable to On Error GoTo" "when handling errors generated during access to other objects", because "Checking Err after each interaction with an object removes ambiguity".
  - The page recommends "that you use structured exception handling in your code whenever possible".
- **Caveat:** the page never mentions ignoring or swallowing an error. The bad name comes from people leaving out the `Err` check; no primary source for that was looked for.
- **For the post:** a whole-procedure swallow, designed for people who'd check afterwards. At most a line.
- **Text:** `scratchpad/swe-lit/A/text/vb-on-error.txt`

### 1.10 Python states the principle ("Errors should never pass silently. Unless explicitly silenced.") and added a named way to silence one, over a core developer's objection that it "might encourage bad style". VERIFIED (PEP 20; `contextlib` docs; CPython issues 60010 and 63465)

- **Citation:** Tim Peters, _PEP 20: The Zen of Python_, created 19 August 2004, https://peps.python.org/pep-0020/ ; Python documentation, `contextlib.suppress`, https://docs.python.org/3/library/contextlib.html#contextlib.suppress (read 24 Dec 2026); Raymond Hettinger, _Add context manager for the "try: ... except: pass" pattern_, bpo-15806, 29 August 2012, https://github.com/python/cpython/issues/60010 ; _Rename contextlib.ignore to contextlib.suppress_, bpo-19266, 15 October 2013, https://github.com/python/cpython/issues/63465
- **What it says:**
  - PEP 20, two consecutive lines: "Errors should never pass silently." "Unless explicitly silenced."
  - The docs on `suppress`: "this context manager should be used only to cover very specific errors" "where silently continuing with program execution" "is known to be the right thing to do." The example is removing a file that may not exist.
  - The request counted the pattern: "In the Python2.7 Lib directory alone, we find 213 examples" of an `except` near a `pass`, by `egrep`.
  - Ezio Melotti was "-1": it "makes the code less explicit" and "it might encourage bad style". Nick Coghlan answered that "a key benefit here is in the priming effect for readers": with `try`, "the reader doesn't know that (A, B, C) exceptions will be ignored" "until the end."
  - It was committed as `ignored` in March 2013 and renamed `suppress` before release.
- **Caveat:** the 213 is a text search with context lines, not a parsed count. `suppress` requires naming the exception types, which a JavaScript `catch` can't.
- **For the post:** the test the post needs: not whether the error is dropped, but whether somebody said so, and which error. Python's version names the error and puts the decision first. Compare the same argument about `catch {}` in 2.3 and 2.4.
- **Text:** `scratchpad/swe-lit/A/text/pep20.txt`, `scratchpad/swe-lit/A/text/py-contextlib.txt`, `scratchpad/swe-lit/A/gh/cpython-15806.json`, `scratchpad/swe-lit/A/gh/cpython-15806-comments.json`, `scratchpad/swe-lit/A/gh/cpython-19266.json`

### 1.11 Java 1.4 (2002) described exactly the bug `preserve-caught-error` reports and gave the reason: the first exception is "generally lost, which greatly complicates debugging." VERIFIED (J2SE 1.4.2 guide, Wayback capture of 6 December 2004); Vendor (Sun)

- **Citation:** Sun Microsystems, _Chained Exception Facility_, J2SE 1.4.2 documentation, copyright 2002, https://web.archive.org/web/20041206133254/http://java.sun.com/j2se/1.4.2/docs/guide/lang/chained-exceptions.html ; today's tutorial page, _Chained Exceptions_, https://docs.oracle.com/javase/tutorial/essential/exceptions/chained.html
- **What it says:**
  - "It is common for Java code to catch one exception and throw another", and the example is `catch(YourException e) { throw new MyException(); }`. "Unfortunately, the information contained in the 'causative exception'" "is generally lost, which greatly complicates debugging."
  - Developers had been building "ad hoc mechanisms" to wrap exceptions. A common API makes it "more likely that programmers will take the trouble to do it."
  - `getCause()`, `initCause(Throwable)` and two constructors were added to `Throwable`, and stack traces changed to "display backtraces for the entire causal chain of exceptions", so programs got the output "with no additional effort on the part of their authors."
- **Caveat:** Java never enforced it. A `catch` that throws a new exception without the cause still compiles.
- **For the post:** the clearest early statement of the lost-cause problem, with the same code shape the lint rule reports, two decades before JavaScript got `cause` (2.6).
- **Text:** `scratchpad/swe-lit/A/text/java14-guide.txt`, `scratchpad/swe-lit/A/text/java-tut-chained.txt`

### 1.12 Python solved the lost cause twice in one proposal: `raise ... from` for a deliberate rethrow, and an automatic `__context__` for the one nobody wrote down. JavaScript copied only the first. VERIFIED (PEP 3134)

- **Citation:** Ka-Ping Yee, _PEP 3134: Exception Chaining and Embedded Tracebacks_, created 12 May 2005, final, Python 3.0, https://peps.python.org/pep-3134/
- **What it says:**
  - The problem: when exception B is raised while A is being handled, "exception B is propagated outward and exception A is lost." "In order to debug the problem, it is useful to know about both exceptions."
  - Two needs: "To handle the unexpected raising of a secondary exception," "the exception must be retained implicitly." "To support intentional translation of an exception," "there must be a way to chain exceptions explicitly."
  - Its first example is a logging handler that itself fails: the caller gets an `IOError` and "The ZeroDivisionError is lost."
  - It names C#'s `InnerException` as the same idea, which "is not set by the VM automatically".
- **Caveat:** it also says "Java and Ruby both discard the original exception" "when another exception occurs in a catch/rescue", which is about the automatic case; Java had had explicit chaining since 1.4 (1.11).
- **For the post:** Python keeps the first error even when the programmer forgets it, so Python's lint rule for this (Pylint's `raise-missing-from`) is about clarity. In JavaScript nothing is kept unless you write `{ cause }`, so forgetting it loses the error. That is why the lint report matters more here.
- **Text:** `scratchpad/swe-lit/A/text/pep3134.txt`

---

## 2. JavaScript's own history

### 2.1 JavaScript got `try`/`catch` in ES3 (1999) with one untyped `catch` that takes everything and a binding you had to write. Catching by type was considered and put off. VERIFIED (ES3 specification; Wirfs-Brock and Eich, the exception-handling pages; Microsoft and Mozilla version pages)

- **Citation:** Ecma International, _ECMA-262, Edition 3_, copy dated 24 March 2000, section 12.14, https://www-archive.mozilla.org/js/language/E262-3.pdf ; Allen Wirfs-Brock and Brendan Eich, _JavaScript: The First 20 Years_, Proceedings of the ACM on Programming Languages 4, HOPL (June 2020), https://doi.org/10.1145/3386327 , read in the authors' corrected version of March 2021, https://www.wirfs-brock.com/allen/jshopl.pdf ; Microsoft, JScript version table (Wayback capture of 7 October 2012), https://web.archive.org/web/20121007112034/http://msdn.microsoft.com/en-us/library/s4esdbwz(v=vs.84).aspx ; MDN, _New in JavaScript 1.4_ (Wayback capture of 1 July 2017)
- **What it says:**
  - The ES3 grammar has one form of `catch`: "catch (Identifier ) Block". The name was mandatory. "When a catch clause catches an exception, its Identifier is bound to that exception."
  - In February 1998 Herman Venter of Microsoft and Waldemar Horwat of Netscape each brought a design, both "loosely modeled after Java's try-catch-finally statement syntax". Microsoft's had a single clause: "Any exception propagated from the try block is unconditionally caught." Netscape's had several clauses with conditions, and passed on anything that didn't match.
  - Several clauses "was finally deferred for future consideration" at the last technical review in September 1999. The history gives the reason: Java picks a clause with a side-effect-free type test, while JavaScript lets you throw any value and would have to run arbitrary expressions.
  - Both browsers' engines had it by then. Microsoft's table lists the `catch` statement as arriving in JScript 5.0, the version in Internet Explorer 5.0. Mozilla's page lists it under JavaScript 1.4, "which was only used for Netscape's server side JavaScript released in 1999".
- **Caveat:** the history is by two participants. I read the pages on exceptions, not the whole paper. The Microsoft table gives versions, not dates.
- **For the post:** the missing piece behind many swallowed errors in JavaScript. A Java or Python handler says which failure it expects. A JavaScript `catch` around `JSON.parse` also catches a typo in the same block, and dropping one drops both (2.4 has the example). That is a design outcome with a date, not an oversight.
- **Text:** `scratchpad/swe-lit/A/text/es3-spec.txt`, `scratchpad/swe-lit/A/text/hopl-jshopl.txt`, `scratchpad/swe-lit/A/text/jscript-versions.txt`, `scratchpad/swe-lit/A/text/mdn-js14.txt`

### 2.2 Firefox did have `catch (e if e instanceof TypeError)` for about 17 years. It was removed in Firefox 59, and one reason given was that ESLint couldn't parse it. VERIFIED (Bugzilla 1228841, MDN)

- **Citation:** Mozilla, Bugzilla bug 1228841, _Remove support for conditional catch expressions_, filed 29 November 2015, fixed 6 December 2017, https://bugzilla.mozilla.org/show_bug.cgi?id=1228841 ; MDN, _Firefox 59 for developers_; MDN, _try...catch_ (Wayback capture, 2017)
- **What it says:**
  - The history paper says "Netscape's [2000] JavaScript 1.5 subsequently included multiple catch clauses" as an extension to ES3.
  - MDN's 2017 page showed the form, `catch (e if e instanceof TypeError)`, with a warning that it was not on a standards track.
  - The bug opened with "there doesn't seem to be a signal from standard folks". Jason Orendorff first answered "I think we should keep this extension."
  - In June 2017 a comment noted that ESLint "doesn't support conditional catch clauses", so nearly all uses in Firefox's own code were gone. In October another asked again: "ESLint can't parse this, so there's definitely a cost." Orendorff: "I agree we should kill this off now."
  - Firefox 59's notes: "Non-standard conditional catch clauses have been removed".
  - The idea is still around. On 24 December 2026 TC39's lists have _Catch Guard_ at Stage 0, marked "Never presented", and _Pattern Matching_ at Stage 1, last in the notes in September 2023.
- **Caveat:** 17 years runs from the 2000 date in the history paper to the removal. I didn't check which browser release first had it.
- **For the post:** a small irony worth a sentence: a linter's parser helped retire the only narrow `catch` JavaScript has shipped. The working replacement is `if (!(error instanceof X)) throw error;`, which is also what the TypeScript team points people to (2.13).
- **Text:** `scratchpad/swe-lit/A/text/bug-1228841.txt`, `scratchpad/swe-lit/A/text/bug-1228841-comments.txt`, `scratchpad/swe-lit/A/text/mdn-ff59.txt`, `scratchpad/swe-lit/A/text/mdn-trycatch-2017.txt`, `scratchpad/swe-lit/A/text/hopl-jshopl.txt`, `scratchpad/swe-lit/A/text/tc39-stage0.txt`, `scratchpad/swe-lit/A/text/tc39-stage1.txt`

### 2.3 Optional catch binding was added to avoid an unused variable. The committee took it to Stage 3 in one sitting, and its notes record no objection about swallowing errors. VERIFIED (proposal repository; both sets of TC39 notes, read in full for this item)

- **Citation:** Michael Ficarra, _Optional Catch Binding_, ES2019, https://github.com/tc39/proposal-optional-catch-binding ; TC39 notes, 27 July 2017, https://github.com/tc39/notes/blob/HEAD/meetings/2017-07/jul-27.md ; TC39 notes, 22 May 2018, https://github.com/tc39/notes/blob/HEAD/meetings/2018-05/may-22.md
- **What it says:**
  - The motivation in the README: "it is a common opinion that variables which are declared or written to but" "never read signify a programming error." Two of its three examples are empty handlers: a feature test, and `JSON.parse` with a fallback, both ending in `catch (unused) {}`. The motivation was added on 12 October 2017, after Stage 3, when someone filed an issue asking for one.
  - **27 July 2017, first presentation, straight to Stage 3.** MM (Mark S. Miller): "What's the purpose?" MF (Michael Ficarra): "Allows you to not introduce a binding."
  - BE (Brendan Eich) asked the only question about design: "Doesn't this confirm the argument that catch without handling the actual thrown value" "as a pattern implies termination-style exception handling in the large is a poor design?" The notes show no answer.
  - CM (Chip Morningstar) objected to the pace, not the feature: "Still uncomfortable with how fast this is moving," "but I'm not going to block it."
  - **22 May 2018, Stage 4.** RW (Rick Waldron) passed on another person's objection, "calling it unnecessary and over-complicating try/catch syntax." WH (Waldemar Horwat): "this seems pointless to me too. But it's harmless." A written comment in the notes argues that `catch ({})` already covers most uses.
  - MB (Mathias Bynens): "The developer community loves this" and "linters complain when there's an unused variable, so people get excited about this."
- **Method note:** I read both items, plus the tables of contents for the September and November 2017 and January and March 2018 meetings, which don't list it. A code search of tc39/notes for `optional catch` gives seven files: these two meetings, and one passing remark from August 2021. A search for swallow and error across the notes gives 17 files. I read every use of swallow in all 17: none is about this proposal, and the only real discussion of swallowed exceptions is about `using` (2.9).
- **Caveat:** the notes are a summary taken live, not a transcript, so an objection could have gone unrecorded. I didn't read the slides.
- **For the post:** the feature that lets a fix delete the caught error exists because linters complained about an unused name. The rule and the syntax grew up together: a lint complaint about `unused` became a grammar change, and a second lint rule now applies it. The worry about swallowing was raised, but not in the room (2.4).
- **Text:** `scratchpad/swe-lit/A/text/ocb-readme.txt`, `scratchpad/swe-lit/A/gh/ocb-commits.json`, `scratchpad/swe-lit/A/text/notes-2017-07-jul-27.txt`, `scratchpad/swe-lit/A/text/notes-2018-05-may-22.txt`, `scratchpad/swe-lit/A/text/finished.txt`, `scratchpad/swe-lit/A/gh/search-notes-ocb.json`, `scratchpad/swe-lit/A/gh/notes-search-swallow.json`

### 2.4 The swallowing argument took place on GitHub, the day after Stage 3. Supporters said a missing name shows intent; critics said it shows that, not why. A TC39 member promised a lint rule against it. VERIFIED (all 58 comments); ANECDOTAL (opinions)

- **Citation:** tc39/proposal-optional-catch-binding issue 2, _Why ?_, opened 28 July 2017 by SiegfriedEhret, https://github.com/tc39/proposal-optional-catch-binding/issues/2
- **What it says:**
  - The opener: "I am pretty scared that allowing this may make devs forget about error handling". Later the same day: "pushing the possibility to hide them as a language feature is dangerous."
  - Jordan Harband (ljharb) made the best case for it. With `catch (e) {}`, "you can't be certain if the original developer _forgot_ to handle the exception," "or if they intended it to be swallowed". So "This proposal makes JS _more_ safe".
  - Kevin Gibbons (bakkot): "omitting the binding makes it more explicit" "that you are intending to discard the error."
  - danny-andrews: with the unused name, "and get a linter error, I will be forced to think twice" "about what I'm doing." The new syntax "absolves you of giving a reason _why_". Gibbons replied: "The spec has never required you to give a reason" "why you are ignoring an error."
  - sonhanguyen: "What needs to be explicit is not that you omit," "but why you do so."
  - danny-andrews also planted a typo to make the point: with `JSON.prase(str)` inside a `try`, a bare `catch` hides the `TypeError`, "it will just silently fail", while a handler that rethrows anything but `SyntaxError` shows it. Gibbons called the typo "a red herring", since "the most trivial of tests will catch that."
  - Brian Terlson (bterlson) guessed that "the total number of improperly swallowed errors won't change", and said the question is "hard" to "answer definitively without data."
  - Terlson again, 26 September 2017: "I promise there will be a lint rule to flag identifier-less catch, fwiw."
- **Caveat:** GitHub comments, not committee positions. Nobody brought data, and I found none since.
- **For the post:** both sides were right about a person typing `catch {}` by choice. Harband's argument depends on that choice. When a fixer removes the name, the missing name proves only that a tool ran. Nobody in the thread considers that case. The rule Terlson promised is the reverse of the well-known one, `unicorn/prefer-optional-catch-binding`, which asks for the identifier-less form. The nearest thing is the `requireCatchParameter` option of ESLint's `preserve-caught-error`, off by default, and it is narrower: on ESLint 10.17.0 it reported `catch { throw new Error("x"); }` and said nothing about `catch { g(); }`.
- **Text:** `scratchpad/swe-lit/A/gh/ocb-issue-2.json`, `scratchpad/swe-lit/A/gh/ocb-issue-2-comments.json`, `scratchpad/swe-lit/A/text/check-eslint-error-arg.txt`

### 2.5 In the same week somebody asked es-discuss for an operator that ignores any exception, and the replies made the case for keeping it inconvenient. VERIFIED (archived thread); ANECDOTAL

- **Citation:** es-discuss, _an operator for ignoring any exceptions_, started by Sheng TIAN, August 2017, https://esdiscuss.org/topic/an-operator-for-ignoring-any-exceptions
- **What it says:**
  - The request was for `try JSON.parse(text)` to return `undefined` on failure, "used when exceptions should always be ignored."
  - kai zhu: "this is also a likely footgun that would get abused by novice programmers".
  - Frederick Stark had inherited "a codebase which silently consumes errors in many places". Today "you have to make the conscious decision to ignore the error." An operator that does it for you "implies to novice programmers that it's an okay thing to do."
  - Siegfried Ehret, who had opened the issue in 2.4, joined to say that optional catch binding was the same subject.
- **Caveat:** a mailing list thread. No proposal came out of it that I could find.
- **For the post:** the clearest statement that a little friction is useful: the extra lines are where the decision gets made. It applies to agents only as a hypothesis, since the extra lines cost them nothing.
- **Text:** `scratchpad/swe-lit/A/text/esdiscuss-ignore.txt`

### 2.6 `cause` (ES2022) was argued for as a debugging feature. It went from Stage 1 to Stage 4 in 13 months, and the committee's support rested on developer tools showing it. VERIFIED (README, notes of all four meetings, V8's post)

- **Citation:** Chengzhong Wu, _Error Cause_, champions Chengzhong Wu and Hemanth HM, https://github.com/tc39/proposal-error-cause ; TC39 notes of 24 September 2020 (Stage 1), 19 November 2020 (Stage 2), 10 March 2021 (Stage 3) and 26 October 2021 (Stage 4); Victor Gomes, _Error causes_, V8, 7 July 2021, https://v8.dev/features/error-cause
- **What it says:**
  - The README's problem: catching an error and throwing one with more context "is a common approach of error handling pattern", but everyone names the link differently, so tools can't show it. Its first example of the old way is putting `err.message` in the new message.
  - V8's post says of hand-made wrappers that "no developer tool is capable of providing helpful diagnosing messages to unexpected exceptions".
  - Stage 1, KG (Kevin Gibbons): "I have used the identical feature in Java and it is there." KG also wanted the console to show "a series of stack traces, like it is in other languages."
  - Stage 2, KG asked for "explicit buy-in from the devtools teams of at least a couple of browsers" because this is "primarily a dev tools feature."
  - Stage 4, SYG (Shu-yu Guo): "Ship it."
- **Caveat:** nobody in the four discussions talks about swallowed or lost errors in those words. The case is diagnosis. The name is misleading too. The Stage 3 item is titled _Error.prototype.cause_, but after issue 13 questioned a default on the prototype it was dropped: `cause` is an own property and exists only when it's given (checked in 2.8).
- **For the post:** the reason to write `{ cause: error }` is that tools can find it. A message with the old text pasted in is the approach this proposal set out to replace. Java had one in 2002 (1.11), and Python 3 has an automatic version as well (1.12).
- **Text:** `scratchpad/swe-lit/A/text/cause-readme.txt`, `scratchpad/swe-lit/A/text/notes-2020-09-sept-24.txt`, `scratchpad/swe-lit/A/text/notes-2020-11-nov-19.txt`, `scratchpad/swe-lit/A/text/notes-2021-03-mar-10.txt`, `scratchpad/swe-lit/A/text/notes-2021-10-oct-26.txt`, `scratchpad/swe-lit/A/text/v8-cause.txt`, `scratchpad/swe-lit/A/gh/cause-issue-13.json`

### 2.7 `cause` sits in an options object because Firefox's `Error` already took extra arguments, and to leave room for more. The price is a quiet mistake: `new Error("x", err)` loses the error, and `preserve-caught-error` doesn't report it in ESLint or Oxlint. VERIFIED (README; Stage 3 notes; issues 11 and 38; run locally)

- **Citation:** TC39 notes, 10 March 2021; tc39/proposal-error-cause issue 11, _Options bag parameter_; issue 38, _Potential footgun with 'cause' property / not accepting Error_, opened 13 September 2021 by fowl2, https://github.com/tc39/proposal-error-cause/issues/38 ; oxc-project/oxc issue #30156, https://github.com/oxc-project/oxc/issues/30156 , and PR #30159, https://github.com/oxc-project/oxc/pull/30159
- **What it says:**
  - Firefox's constructor took a file name and a line number. CZW (Chengzhong Wu) at Stage 3: "we have introduced the option bag", and in this way "we will no longer breaking the existing Firefox error constructor."
  - MM asked whether the only option recognised "at this point is 'cause'." The answer was yes. Unknown keys are ignored.
  - Issue 38: an `Error` is itself an object that may have a `cause`, so passing it as the second argument takes that error's own cause, or nothing, and skips the error. The reporter, coming from C#, expected "this will be an extremely common mistake, and it won't always be immediately obvious". Harband disagreed: "I don't think it will be a common mistake". It was closed without a change.
- **Method:** nobody in the thread has counts. I ran three checks on 24 December 2026. On Node 24.14.1, `new Error("outer", new Error("inner"))` gives an error with no `cause`, and if the inner error has a cause of its own, the outer one gets that. TypeScript 6.0.3 with `strict` rejects `new Error("x", error)` while `error` is `unknown`, but accepts it after `if (error instanceof Error)`, because an `Error` with an optional `cause` fits `ErrorOptions`. ESLint 10.17.0 and Oxlint 1.98.0, with only `preserve-caught-error` on, report `throw new Error("x")` in a `catch` and don't report `throw new Error("x", error)`. ESLint's source shows why: options that aren't an object literal are treated as "too complicated to be analyzed/fixed".
- **Caveat:** so Harband's reason, that the second argument's type is `object` and `Error` "isn't that type", doesn't hold for the current library types. I checked one compiler version.
- **For the post:** worth a short example next to the correct form. It looks like the Java and C# constructors, keeps nothing, and gets past the linter always and the type checker in exactly the careful code that narrows first. It is also an easy way to quieten the rule by accident, so the agent runs should be checked for it. Oxlint probably did report it until 1.96.0 (30 Nov 2026): thernstig's oxc issue #30156 pointed out that options held in a variable were reported even when they had the cause, and PR #30159 made Oxlint skip anything that isn't an object literal, as ESLint does. That it covered this case too is my reading of the change; no older version was run. Searches of the ESLint and Oxc trackers on 24 Dec 2026 found nobody reporting the gap.
- **Text:** `scratchpad/swe-lit/main/gh/oxc-30156.json`, `scratchpad/swe-lit/main/gh/oxc-30159.json`, `scratchpad/swe-lit/main/gh/upstream-search-secondarg.txt`, `scratchpad/swe-lit/A/text/notes-2021-03-mar-10.txt`, `scratchpad/swe-lit/A/gh/cause-issue-11.json`, `scratchpad/swe-lit/A/gh/cause-issue-38.json`, `scratchpad/swe-lit/A/gh/cause-issue-38-comments.json`, `scratchpad/swe-lit/A/text/check-node-cause.txt`, `scratchpad/swe-lit/A/text/check-ts-error-arg.txt`, `scratchpad/swe-lit/A/text/check-oxlint-error-arg.txt`, `scratchpad/swe-lit/A/text/check-eslint-error-arg.txt`, `scratchpad/swe-lit/A/text/eslint-preserve-caught-error-src.txt`, `scratchpad/swe-lit/A/text/cause-readme.txt`

### 2.8 Having a `cause` and seeing it are different things. Node shipped the property in 16.9.0 but printed it only from 17.3.0 and 16.14.0; Chrome's console waited 32 versions. `error.stack` and `JSON.stringify` still leave it out. VERIFIED (release notes, changelogs, bug records, and a local run); Vendor docs

- **Citation:** Node.js 16.9.0 release post, https://nodejs.org/en/blog/release/v16.9.0 ; nodejs/node pull request 41002, _util: always visualize cause property in errors during inspection_ (December 2021), and issue 40859; Node.js documentation, `error.cause`; Sofia Emelianova, _What's new in DevTools, Chrome 125_, 2024, https://developer.chrome.com/blog/new-in-devtools-125 ; DevTools commit `cf229f3b28`, 21 March 2024; Mozilla bugs 1679653, 1712284 and 1711887; WebKit, _New WebKit Features in Safari 15_
- **What it says:**
  - **Node.** Issue 40859, November 2021, on `console.log` of a chain of three: "The output only contains the error message and stack for error three." The fix is in the changelogs for 17.3.0 (17 December 2021) and 16.14.0 (8 February 2022). The docs now say that `util.inspect()` "recursively serializes" `error.cause`.
  - **Chrome.** The property shipped in Chrome 93. The console shows it from Chrome 125, scheduled as stable for 14 May 2024: it "prints each error stack with a" `Caused by:` prefix, "so you can still see the original error." The commit handles causes that are errors or plain strings.
  - **Firefox.** _Implement the Error Cause proposal_ and _Display Error#cause in ErrorRep_ are both fixed for Firefox 91. The tracking bug, _[META] Support Error Cause in DevTools_, was still open when I read it.
  - **Safari.** The Safari 15 notes list `Error.cause` as a JavaScript feature. I found nothing about how Web Inspector shows it, and a search of WebKit's bug tracker returned none.
  - **Run locally, 24 December 2026.** On Node 24.14.1 `console.log(error)` and an uncaught error both print a `[cause]:` section with the first error's own stack. `error.stack`, `String(error)` and `JSON.stringify(error)` don't mention it; the last gives `{}`. Bun 1.5.0 prints both errors.
- **Caveat:** two runtimes on one machine. I didn't test loggers or error trackers, which decide this for most production code.
- **For the post:** advice to add `cause` needs its other half. A logger that writes `error.stack` or serialises the error drops the cause, so the first error is preserved in memory and still missing from the log.
- **Text:** `scratchpad/swe-lit/A/text/node-1690.txt`, `scratchpad/swe-lit/A/gh/node-pr-41002.json`, `scratchpad/swe-lit/A/gh/node-issue-40859.json`, `scratchpad/swe-lit/A/text/node-cl-16.txt`, `scratchpad/swe-lit/A/text/node-cl-17.txt`, `scratchpad/swe-lit/A/text/node-errors.txt`, `scratchpad/swe-lit/A/text/devtools-125.txt`, `scratchpad/swe-lit/A/text/devtools-commit.txt`, `scratchpad/swe-lit/A/text/chrome-125-dates.txt`, `scratchpad/swe-lit/A/text/bug-1679653.txt`, `scratchpad/swe-lit/A/text/bug-1712284.txt`, `scratchpad/swe-lit/A/text/bug-1711887.txt`, `scratchpad/swe-lit/A/text/webkit-safari15.txt`, `scratchpad/swe-lit/A/text/webkit-cause-bugs.txt`, `scratchpad/swe-lit/A/text/v8-cause.txt`, `scratchpad/swe-lit/A/text/check-node-cause.txt`

### 2.9 `using` was designed so that cleanup can't swallow an exception, and `SuppressedError` keeps both errors when cleanup fails too. Until autumn 2026 Node printed neither of them. VERIFIED (README, notes, Node issue and changelogs, run locally)

- **Citation:** Ron Buckton, _Explicit Resource Management_, https://github.com/tc39/proposal-explicit-resource-management ; TC39 notes, 11 July 2023, 12 July 2023 and 19 May 2026; nodejs/node issue 66033 (15 September 2026) and pull request 66159
- **Stage, read 24 December 2026:** finished. TC39's list has it for ES2027, and the notes of 19 May 2026 record that the conditions for Stage 4 were met. The copy of the proposal's README I read still says Stage 3.
- **What it says:**
  - The closest thing to an argument about swallowed errors I found in the notes. In July 2023 RBN (Ron Buckton) contrasted `using` with Python's context managers, where the exit method can "swallow the exception by returning true". RBN's objection: "You can't know whether or an exception actually will exit a statement", because exceptions could end up "being swallowed and control flow continuing." So a JavaScript dispose method never sees the exception and can't stop it.
  - The README on `SuppressedError`: an error during disposal "might suppress an existing exception thrown from the body". Java hangs suppressed exceptions on the main one, but JavaScript can throw any value, "so there is no convenient place to attach a suppressed exception."
  - It isn't `cause`: a `SuppressedError` "isn't 'caused' by the error it suppresses."
  - Node issue 66033 says that `AggregateError.errors` and `Error.cause` had each been "silently swallowed during inspection" before being fixed, and that `SuppressedError` had the same problem. The fix shipped in Node 26.11.0 (7 October 2026) and 24.23.0 (30 November 2026).
- **Method:** on Node 24.14.1, where a body and its cleanup both throw, the uncaught error prints only "An error was suppressed during disposal" and a stack. Neither message appears. Bun 1.5.0 also prints neither. With plain `try`/`finally`, an error thrown in `finally` replaces the first one and leaves no trace of it on either the `cause` or `suppressed` property.
- **Caveat:** I didn't run a Node release with the fix.
- **For the post:** two uses. `finally` is a third way to lose an error, with no empty block and no missing `cause`. And Node's own output has left out nested errors three times, for three different properties, which is a fair point against blaming only careless authors. Python's `suppress` (1.10) relies on the very power `using` left out.
- **Text:** `scratchpad/swe-lit/A/text/prop-erm.txt`, `scratchpad/swe-lit/A/text/finished.txt`, `scratchpad/swe-lit/A/text/notes-2023-07-july-11.txt`, `scratchpad/swe-lit/A/text/notes-2023-07-july-12.txt`, `scratchpad/swe-lit/A/text/notes-2026-05-erm.txt`, `scratchpad/swe-lit/A/gh/node-issue-66033.json`, `scratchpad/swe-lit/A/gh/node-pr-66159.json`, `scratchpad/swe-lit/A/gh/node-suppressed-issues.json`, `scratchpad/swe-lit/A/text/node-2423.txt`, `scratchpad/swe-lit/A/text/check-node-suppressed.txt`, `scratchpad/swe-lit/A/text/check-node-cause.txt`

### 2.10 `Error.isError` is finished (ES2026) and answers whether a caught value is a real error. It says nothing about swallowing. VERIFIED (README, Stage 4 notes, finished list)

- **Citation:** Jordan Harband, _Error.isError_, https://github.com/tc39/proposal-is-error ; TC39 notes, 28 May 2025
- **Stage, read 24 December 2026:** 4, listed for ES2026. JHD (Jordan Harband) asked for Stage 4 on 28 May 2025.
- **What it says:** `instanceof Error` "is unreliable because it will provide a false negative" for an error from another realm, such as an iframe. One use case is central error collection, since "a `throw` statement can throw any exception with an unknown type of data".
- **Caveat:** I checked only that the function exists in Node 24.14.1. The notes name Chrome, Firefox and Safari as shipping it.
- **For the post:** a footnote at most, where the post shows how to narrow a caught value. Skip it otherwise.
- **Text:** `scratchpad/swe-lit/A/text/prop-iserror.txt`, `scratchpad/swe-lit/A/text/notes-2025-05-28.txt`, `scratchpad/swe-lit/A/text/finished.txt`, `scratchpad/swe-lit/A/text/check-node-cause.txt`

### 2.11 The try operator turns a thrown error into a value. Its README admits an ignored result can hide a failure, and a critic says it removes the crash that would have told you. It isn't a TC39 proposal yet. VERIFIED (README now and in August 2024; issue 40; TC39 lists and notes)

- **Citation:** Arthur Fiorette and Arlen Beiler, _ECMAScript Try Operator_, https://github.com/arthurfiorette/proposal-try-operator , first published 12 August 2024 as the _Safe Assignment Operator_, written `?=`; issue 40, _How does this improve upon Promises?_, 4 September 2024; TC39 notes, 29 November 2023, _JSON.tryParse_
- **Stage, read 24 December 2026:** the README says Stage 0, "Actively looking for" a champion. It appears in none of TC39's lists (active, Stage 1, Stage 0, finished, inactive). The old repository address serves the same README. The repository had 2,039 stars.
- **What it says:**
  - `const result = try JSON.parse(input)` gives an object with `ok`, `error` and `value`. The README puts the error before the value on purpose, since with the value first "It's easy to forget to add a second error parameter".
  - Its own list of hazards: "Ignoring a `Result` can hide failures if done carelessly." It also warns that catching at each expression "may also catch programmer mistakes". It says to rethrow or handle "to avoid accidentally swallowing failures."
  - It allows the bare statement `try fs.unlinkSync("temp.txt")` and suggests `void try` as a visible mark, comparing it with `no-floating-promises`.
  - JamesRamm, in issue 40: errors "are 'swallowed' by the assignment operator and returned as a value." If you forget to check, you don't get an uncaught exception warning, so it is "a regression with regards to security in that respect." The replies in the thread don't take up that point.
  - The committee has turned down a narrower relative. In November 2023 `JSON.tryParse` failed to reach Stage 1. MM (Mark S. Miller) called it "solving a nonproblem", because a wrapping function already does it. TC39 lists it as rejected.
- **Caveat:** the README is a moving document by its authors. The star count shows interest, not support in the committee.
- **For the post:** good evidence that the choice doesn't go away with new syntax. With `try`, the unhandled error is an unread value, and you need a lint rule for that, as Go did (1.7). `JSON.parse` with a fallback is the case everyone reaches for, from optional catch binding on, so the post should show a good version of it.
- **Text:** `scratchpad/swe-lit/A/text/prop-try-op.txt`, `scratchpad/swe-lit/A/text/try-op-2024-08.txt`, `scratchpad/swe-lit/A/text/safe-assign.txt`, `scratchpad/swe-lit/A/gh/tryop-repo.json`, `scratchpad/swe-lit/A/gh/tryop-40.json`, `scratchpad/swe-lit/A/gh/tryop-40-comments.json`, `scratchpad/swe-lit/A/text/notes-2023-11-november-29.txt`, `scratchpad/swe-lit/A/text/tc39-inactive.txt`, `scratchpad/swe-lit/A/text/tc39-stage0.txt`, `scratchpad/swe-lit/A/text/tc39-stage1.txt`, `scratchpad/swe-lit/A/text/tc39-readme.txt`

### 2.12 TypeScript made the caught value `unknown`, first by hand in 4.0 and then by default under `strict` in 4.4. The reason given is safety inside the handler, not whether there is one. VERIFIED (release notes, both pull requests); Vendor (Microsoft)

- **Citation:** Microsoft, _TypeScript 4.0_ and _TypeScript 4.4_ release notes, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-0.html and https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-4.html ; microsoft/TypeScript pull requests 39015 (merged 10 June 2020) and 41013 (merged 3 June 2021)
- **What it says:**
  - 4.0: catch variables "have always been typed as `any`." That is a problem "if we're trying to prevent _more_ errors from happening in our error-handling code!" So you may write `catch (e: unknown)`.
  - It suggested a lint rule "to force `catch` variables to have an explicit annotation".
  - 4.4: writing `: unknown` everywhere "was a chore", so `useUnknownInCatchVariables` makes it the default, and `strict` turns it on. An explicit `: any` opts out.
  - TypeScript 2.5 supported `catch {}` before it was in the standard, with `JSON.parse` as the example: "you may not end up using the `SyntaxError` that gets thrown".
- **Caveat:** neither set of notes mentions empty or lossy handlers. `unknown` has no effect on `catch {}`.
- **For the post:** type checking stops at the edge of this subject. TypeScript checks what you do with the error, never that you did something. It may even add a small push the wrong way, since dropping the variable is less work than narrowing it. That is a guess; I found no evidence for or against. For `unknown` itself, see `research/bibliography/type-escape-hatches.md` 2.5 and 2.6.
- **Text:** `scratchpad/swe-lit/A/text/ts-40.txt`, `scratchpad/swe-lit/A/text/ts-44.txt`, `scratchpad/swe-lit/A/text/ts-25.txt`, `scratchpad/swe-lit/A/gh/ts-39013.json`, `scratchpad/swe-lit/A/gh/ts-41013.json`

### 2.13 The TypeScript team declined `throws` and typed `catch` in 2023 because JavaScript libraries don't document what they throw. Swallowed exceptions aren't among the reasons. VERIFIED (issue 13219, closing comment read in full; the other 278 comments searched, not read); Vendor (Microsoft)

- **Citation:** microsoft/TypeScript issue 13219, _Suggestion: `throws` clause and typed catch clause_, opened 29 December 2016 by nitzantomer, closed as not planned on 19 April 2023; Ryan Cavanaugh, closing comment, https://github.com/microsoft/TypeScript/issues/13219#issuecomment-1515037604
- **What it says:**
  - The issue had 1,429 thumbs up and 279 comments when I read it. The verdict: JavaScript's runtime and ecosystem don't "provide a platform on which to build this feature in a way" "that would meet user expectations."
  - Libraries don't say what they throw: "the lodash documentation is 200 pages, of which there is _zero_ description" "of what kinds of exceptions are thrown". There "_isn't_ a culture of strongly-typed exceptions in JS".
  - On checked exceptions: "The common opinion among language designers, including ourselves, is" "that this is largely an anti-feature in most cases."
  - How JavaScript handles failure in practice: two paths, "the happy case, or the 'something went wrong' case". Looking at exactly what went wrong "is quite rare."
  - On Node callbacks: "you can just pretend like `err` doesn't happen" in code that needn't be resilient.
  - The recommended pattern already works: narrow with `instanceof`, and `throw e` in the final `else`.
  - What would change the decision: documented exception hierarchies across libraries, or pattern matching in `catch` from TC39.
- **Method note:** I searched the 279 comments for swallowing, empty catches, ignored errors and silent failure. Four matched and one makes the argument: gcnew, January 2017, said enforced declarations would "become irritating and swallowed fast", since JavaScript has no typed catch.
- **Caveat:** the comment says that besides Java and Swift "no other mainstream programming language has adopted this feature." Swift's `throws` makes callers mark the call but, in its original form, doesn't say which error (1.8), so the two aren't the same feature.
- **For the post:** use it to say why no type checker will do this job in TypeScript, so it falls to a lint rule. Don't cite it as the TypeScript team repeating Hejlsberg's point about empty catches (1.4): the closing comment doesn't make it.
- **Text:** `scratchpad/swe-lit/A/gh/ts-13219.json`, `scratchpad/swe-lit/A/gh/ts-13219-comments.json`

### 2.14 Promises gave JavaScript a second way to lose an error, and the platforms answered it by making silence loud. Covered in the floating promises bibliography. VERIFIED (cross-reference only)

- **Citation:** `research/bibliography/floating-promises.md`, entries 1.5 (browsers), 1.6 (Node.js) and 5.5 (Jake Archibald)
- **What it says:** browsers report an unhandled rejection to the console through an event and carry on. Node warned from 7.0.0 and has ended the process by default since 15.0.0. Entry 5.5 covers the reverse case: promises that are awaited late get reported as unhandled, and a common fix is a `catch` that does nothing.
- **Caveat:** nothing re-verified here. Re-read those entries before quoting them.
- **For the post:** one sentence and a link. The contrast is useful: a rejection with no handler now crashes Node, while a rejection with an empty handler is silent, as it always was. So `.catch(() => {})` turns a crash into nothing. Entry 5.5 is also a legitimate use of a no-op `catch`, worth naming as one.
- **Text:** none saved; see the bibliography.

### 2.15 What I looked for and didn't find in JavaScript's records. VERIFIED (searches listed)

- **No committee objection that optional catch binding would encourage swallowing.** Both meetings read in full for the item; code searches of tc39/notes for `optional catch` (7 files) and for swallow and error (17 files). See 2.3.
- **No measurement of whether it did.** Terlson's question in 2.4 is still open as far as I found. The corpus could answer part of it: the share of `catch` clauses with no binding, and what they do.
- **No recorded reply to Eich's question** in the July 2017 notes.
- **No public account of how Safari's Web Inspector shows `cause`.** WebKit's bug tracker returned nothing for it.
- **No proposal at any stage to make an empty `catch` an error.** I read the titles in TC39's active, Stage 0, Stage 1, finished and inactive lists on 24 December 2026.
- **For the post:** say the worry was never tested, not that it was wrong or right.
- **Text:** `scratchpad/swe-lit/A/gh/search-notes-ocb.json`, `scratchpad/swe-lit/A/gh/notes-search-swallow.json`, `scratchpad/swe-lit/A/text/tc39-readme.txt`, `scratchpad/swe-lit/A/text/tc39-stage0.txt`, `scratchpad/swe-lit/A/text/tc39-stage1.txt`, `scratchpad/swe-lit/A/text/finished.txt`, `scratchpad/swe-lit/A/text/tc39-inactive.txt`

---

## 3. How exceptions are handled in real code

### 3.1 In 48 catastrophic failures of five distributed systems, 92% came from wrong handling of an error the software had already signalled, 35% from mistakes a simple checker can see, and 25% from handlers that ignored the error; in all but one of those the error had been logged. VERIFIED (full PDF, USENIX)

- **Citation:** Ding Yuan, Yu Luo, Xin Zhuang, Guilherme Renna Rodrigues, Xu Zhao, Yongle Zhang, Pranay U. Jain and Michael Stumm, _Simple Testing Can Prevent Most Critical Failures: An Analysis of Production Failures in Distributed Data-Intensive Systems_, OSDI 2014, pp. 249–265. https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan
- **What it says, as a chain (check the denominator at each step):**
  - **198 sampled failures.** Cassandra 40, HBase 41, HDFS 41, MapReduce 38, Redis 38, drawn from 17,216 tickets (Table 1). Four systems are Java and Redis is C.
  - **48 of the 198 (24%) were catastrophic:** the failure "prevents all or a majority of the users from their normal access". By system: 2, 21, 9, 8 and 8.
  - **92% of the 48** "are the result of incorrect handling of non-fatal errors" "explicitly signaled in software." That is 44 failures: "only four were not triggered by incorrect error handling." Among the 150 non-catastrophic failures the share was 25%.
  - **The 92% splits into 35% trivial mistakes and 57% system-specific ones** (Figure 5, all as shares of the 48).
  - **The 35% splits three ways:** 25% ignored the error, 8% aborted the whole cluster on an over-broad catch, and 2% had a "TODO" in the handler. As counts, that is about 12, 4 and 1 of 48 (my arithmetic; the paper gives only percentages).
  - **The 57% splits two ways:** 23% were system-specific but "would be exposed by 100% statement coverage testing on the error handling logic", and 34% were complex bugs.
  - 35% + 23% is the often-quoted **58% of catastrophic failures** that simple testing of error handling code could have caught.
- **What "ignored" means here:** "an error handler that only logs the error is also considered" as ignoring it. And: "At least the developers were careful at logging the errors:" "all the errors were logged except for one case", an unchecked system call return in Redis. So the 25% is a finding about handlers that log and carry on, not about blank `catch` blocks. Figure 7, the HBase data loss, is a `catch (Exception ex)` with one `LOG.error` line; the fix was to retry.
- **Method:** tickets marked Blocker, Critical or Major, dated 2010 or later, where the reporter and assignee differed, then a random sample; two inspectors per failure, 73 failures reproduced by hand. The paper puts the margin of error at 6.9% for the 198.
- **Caveat:** the 6.9% margin applies to 198, not to the 48. The authors say their findings are skewed, because "our study did not expose the many errors" that were caught and handled correctly, so this is not a failure rate for handlers. Servers in Java and C, not JavaScript. The abstract says "Over 30%" would have been prevented by the checker; the paper's section 5.2 says 33%, and only of the four Java systems' catastrophic failures.
- **For the post:** the strongest evidence that dropped errors do real damage. It's also a warning about the rules: `no-empty` would have seen almost none of the 25%, because those handlers logged. Quote the chain with its denominators; the 92% and the 35% are both wrong without the word catastrophic.
- **Text:** `scratchpad/swe-lit/B/text/yuan-osdi14.txt`, `scratchpad/swe-lit/B/text/yuan-osdi14.flow.txt`

### 3.2 Aspirator, a checker with three rules, found 121 bugs and 379 bad practices in 36,745 handler blocks, at 19% false positives; some of what it caught were empty handlers with a comment saying the error could never happen, and at least one of those comments was wrong. VERIFIED (full PDF, USENIX)

- **Citation:** the same paper as 3.1, its sections 5.1–5.3 and Table 9.
- **What it says:**
  - **Three rules:** warn if a catch block "is empty or just contains a log printing statement", if it has a "TODO" or "FIXME" comment, or if a broad catch calls `abort` or `System.exit()`. It leaves alone an empty catch when the code after it is in effect the handler (the `try` ends in `return`, `break` or `continue`). The authors also excluded `FileNotFound` and anything ignored in a shutdown, close or cleanup method.
  - "Not every empty catch block is necessarily a bad practice or bug."
  - **Results on nine systems (Table 9):** 36,745 handler blocks; 121 bugs (101 ignored errors, 4 aborts, 16 TODOs), 379 bad practices (354, 14 and 11), 115 false positives. "19% of the warnings reported by Aspirator are false positives" (115 of 615). A case is a bug only if the authors could show it "could lead to a failure"; the 379 are cases they couldn't settle without domain knowledge.
  - **Developer response:** 171 reported, 143 confirmed or fixed (73 fixed, 70 confirmed), 17 rejected, the rest unanswered. Comments ran from "I really want us to use exceptions properly and never ignore them" to "I fail to see the reason to handle every exception".
  - **On the paper's own failures:** 33% of the catastrophic failures of the four Java systems could have been prevented.
  - **Commented handlers:** in HBase, `catch (IOException e) { // Will never happen }` guarded a constructor that threw on `max < min`, which an integer overflow could cause; "swallowing this exception could have" led to data loss, and the developers fixed it. "We observed many empty error handlers contained similar comments". CloudStack had `/* Why this can happen? Ask God not me. */`.
  - **On themselves:** running Aspirator on Aspirator found "5 empty exception handlers", "put there only so that the code would compile."
- **Method:** static analysis of Java bytecode with a source check for the comments; warnings sorted by hand by the authors.
- **Caveat:** the bug/bad practice split is the authors' judgment. The reported numbers don't quite add up: 171 reports less 87 bad practices leaves 84 bugs reported, but Table 9 has 85 bugs confirmed.
- **For the post:** the clearest case against letting a comment settle it. The "Will never happen" catch would pass `no-empty` in all three linters, and it was a data-loss bug. The exclusions (cleanup, not-found) are also a good list of where ignoring is usually fine.
- **Text:** `scratchpad/swe-lit/B/text/yuan-osdi14.txt`, `scratchpad/swe-lit/B/text/yuan-osdi14.flow.txt`

### 3.3 In Microsoft Azure, 31% of 112 bug-caused incidents were about not detecting or handling a fault; of the handling problems, 35% were handlers that ignored the error report and 35% handlers that over-reacted. VERIFIED (full PDFs); Vendor (Microsoft authors on Azure, first source)

- **Citation:** Haopeng Liu, Shan Lu, Madan Musuvathi and Suman Nath, _What bugs cause production cloud incidents?_, HotOS 2019, pp. 155–162, https://doi.org/10.1145/3317550.3321438 . Read from https://people.cs.uchicago.edu/~shanlu/paper/hotos19_azure.pdf
- **What it says:**
  - 112 incidents, all the high-severity ones with a software-bug cause and a fix over six months of 2018. Fault-related bugs caused 31%.
  - **Three handling problems:** "handler ignores the error report (35 %)", "handler over-reacts and causes incidents (35 %)", and bugs inside the handler (30%).
  - 17% of the fault-related group were silent corruption: wrong data with no error raised at all.
- **Two studies that point the same way:**
  - Haryadi S. Gunawi and others, _What Bugs Live in the Cloud?_, SoCC 2014, https://ucare.cs.uchicago.edu/pdf/socc14-cbs.pdf : of 3,655 "vital" issues in six open-source cloud systems, error handling was 18% of software bugs. Among the ways detection fails, "errors are often ignored (e.g., ignored Java exceptions)", with no count. They think ignoring is partly a choice, because "cloud systems favor availability over correctness".
  - Domenico Cotroneo and others, _How Bad Can a Bug Get?_, 2019, https://arxiv.org/abs/1907.04055 : with bugs injected into OpenStack, 55.8% of the failures didn't stop the operation, and in 31.3% of those the user was never told through an exception. Injected faults, so no measure of real rates.
- **Caveat:** the 35% has no stated count. 31% of 112 is about 35 incidents, so it's a dozen at most (my arithmetic). A widely read summary (https://blog.acolyer.org/2019/06/21/what-bugs-cause-cloud-production-incidents/ ) repeats the shares correctly.
- **For the post:** independent support for Yuan's finding (3.1), five years later and at another company, with a balance the post needs: ignoring an error and over-reacting to one caused trouble equally often.
- **Text:** `scratchpad/swe-lit/B/text/hotos-shan.flow.txt`, `scratchpad/swe-lit/B/text/cbs-socc14.flow.txt`, `scratchpad/swe-lit/B/text/openstack-1907.flow.txt`, `scratchpad/swe-lit/B/text/acolyer-incidents.txt`

### 3.4 In 210 exception bugs from six cloud systems, the commonest cause (87, 41%) was treating different exceptions the same way. VERIFIED (full PDF, author copy)

- **Citation:** Haicheng Chen, Wensheng Dou, Yanyan Jiang and Feng Qin, _Understanding Exception-Related Bugs in Large-Scale Cloud Systems_, ASE 2019, https://doi.org/10.1109/ASE.2019.00040
- **What it says:**
  - Root causes of the 210: over-general reaction 87 (41%), incorrect reaction logic 66 (31%), missing reaction 36 (17%), inaccurate exception 21 (10%).
  - The last group includes exceptions that don't wrap their cause: "developers may lack critical information about the triggering condition" "for diagnosing the failure."
  - Two of its worked examples are the reverse of swallowing: a handler that stopped a running container on a harmless interrupt, and one that aborted a node over a passing network fault, where "A simple retry fixes the eBug".
  - 74% of the bugs affected availability or integrity.
- **Method:** hand analysis of 210 fixed bugs in Cassandra, HBase, HDFS, MapReduce, YARN and ZooKeeper.
- **Caveat:** the paper has no category for swallowed or ignored errors, so it can't be cited for that. Shares other than 41% and 10% are my arithmetic from Table VI.
- **For the post:** the bigger problem is one handler for every error, which no rule in this post sees. Reacting too much is a bug too.
- **Text:** `scratchpad/swe-lit/B/text/chen-ebugs.txt`, `scratchpad/swe-lit/B/text/chen-ebugs.flow.txt`

### 3.5 Before exceptions there were return codes: in Linux 2.6 file systems and storage drivers, 1,153 of 9,022 calls that carry an error code (13%) dropped it, and many drops looked deliberate. VERIFIED (full PDF, USENIX)

- **Citation:** Haryadi S. Gunawi, Cindy Rubio-González, Andrea C. Arpaci-Dusseau, Remzi H. Arpaci-Dusseau and Ben Liblit, _EIO: Error Handling is Occasionally Correct_, FAST 2008, https://www.usenix.org/legacy/event/fast08/tech/full_papers/gunawi/gunawi.pdf
- **What it says:**
  - "out of 9022 error channels, 1153 (or nearly 13%) constitute bad calls": the caller never saved the returned code. Codes saved and then never checked were rare: 5 cases that could fail silently.
  - Writes were worse than reads: 177 of 904 write-type calls (19.6%) dropped the error, against 26 of 603 read calls (4.3%; Table 4, though the text says 29).
  - **Not slips:** about 871 of the 1,153 (76%, my arithmetic) were on functions whose error most callers ignore. "the developers might be aware of these bad calls, but probably just ignore them." If a file system can't recover, "it has the tendency to just ignore the error code."
  - **What the comments said:** ext3, "Error, skip block and hope for the best."; CIFS, "Not much we can do if it fails anyway, ignore rc."; SCSI, "Todo: handle failure."
  - The authors' reading: "even when the developers are aware they are not properly propagating an error," "they do not know how to implement the correct response."
- **Method:** static dataflow analysis of all Linux 2.6 file systems and three storage drivers.
- **Caveat:** C return codes, 2008. "not all bad calls could cause damage"; a function that reports the same error twice makes a false positive, and the paper gives no rate for them.
- **Follow-ups:** Rubio-González, Gunawi, Liblit and the Arpaci-Dusseaus, _Error propagation analysis for file systems_, PLDI 2009, https://doi.org/10.1145/1542476.1542506 , abstract only: a tool reports file-system error codes that vanish before reaching user code or a check. Rubio-González and Liblit, _Expect the Unexpected_, PASTE 2010, full text, https://pages.cs.wisc.edu/~liblit/paste-2010/paste-2010.pdf : the Linux manual pages missed 1,784 error codes that 42 system calls can return across 52 file systems (duplicates removed). That one is about undocumented errors, not dropped ones.
- **For the post:** languages without exceptions swallow errors too, and at about the same rate as empty Java catches (12.4%, 3.8), though the two shares count different things. The comments are the 2008 version of `// ignore`.
- **Text:** `scratchpad/swe-lit/B/text/gunawi-fast08.txt`, `scratchpad/swe-lit/B/text/gunawi-fast08.flow.txt`

### 3.6 In 179 popular JavaScript projects (2019), 22.44% of 37,528 catch blocks were empty, another 15.48% had code but never used the error, and 0.76% did nothing but `console.log`. VERIFIED (full dissertation, Wayback copy)

- **Citation:** Luana Martins dos Santos, _A study of JavaScript error handling_, master's dissertation, Universidade Federal de Pernambuco, 14 Feb 2019 (advisor Fernando Castor). https://repositorio.ufpe.br/handle/123456789/34149 (timed out on 24 Dec 2026; archived at https://web.archive.org/web/20200611174053/https://repositorio.ufpe.br/handle/123456789/34149 ); PDF read from https://web.archive.org/web/20241117190619id_/https://repositorio.ufpe.br/bitstream/123456789/34149/1/DISSERTA%C3%87%C3%83O%20Luana%20Martins%20dos%20Santos.pdf (the live server timed out).
- **What it says:**
  - **Sample:** 192 popular GitHub repositories, 115,586 files and 11,576,639 lines analysed; 179 had at least one handler (81 web-based, 98 standalone). Handlers found: 61,678 callbacks with an error parameter (60.2%), **37,528 `try`/`catch` (36.63%)**, 1,971 promise handlers, 1,230 event handlers and 49 in `async` functions (Table 7).
  - **Catch blocks, by the only thing they do** (Tables 13–17, share of the 37,528): empty 22.44%; code that never uses the error 15.48%; error reassigned 9.67%; returns a literal 7.39%; only a `console.log` 0.76%.
  - Empty by project type: 3,238 of 15,289 (21.17%) web-based, 5,183 of 22,239 (23.31%) standalone.
  - Ignoring the error without being empty: 3,090 of 15,289 (20.21%) web-based and 2,719 of 22,239 (12.23%) standalone. The definition: handlers that "are not empty, do not use any of the error parameters".
  - **Promise handlers:** none was counted as empty, but 19.18% of the 1,971 ignored the error parameter. Callbacks: 8.66%. Event handlers: 20.24%.
  - Across all 102,456 handlers, 51.64% (52,913) had zero or one statement.
  - The author's own note on the rule: ESLint disallows empty blocks, and "To make clear this behaviour is intentionally, the tool recommends to leave a comment."
- **Method:** parsed with Esprima; error callbacks recognised by parameter name (`err`, `error`, `reason` and similar). The strategy percentages count handlers whose whole body is that strategy, so they don't overlap.
- **Caveat:** a master's dissertation; I found no journal or conference version. It never says how a comment-only block was counted. "Empty" is defined as "has no code", and the count is over statements in a syntax tree, so commented blocks are probably in the 22.44% (my inference). Only `.min.js` was excluded, so bundled or vendored files may be in the counts. The abstract and conclusion say 51,200 `try`/`catch` blocks, but Table 7 and the subtotals (15,289 + 22,239) give 37,528: use the table. Logging means `console.log` in the text; if `console.error` and logger calls weren't counted, 0.76% is too low. 2019 code, almost no `async`/`await`.
- **For the post:** the JavaScript baseline. Together, 37.9% of catch blocks never touched the error (my sum). Set it beside our corpus count.
- **Text:** `scratchpad/swe-lit/B/text/santos-wb.txt`, `scratchpad/swe-lit/B/text/santos-page-wb.txt`

### 3.7 The rest of the JavaScript and TypeScript evidence is thin, and the one TypeScript "empty catch" percentage in circulation looks like a tool bug. VERIFIED in parts (tags inside)

- **Compared across languages; VERIFIED (metadata + abstract):** Benjamin Jakobus, Eiji Adachi, Alessandro Garcia and Carlos J. P. de Lucena, _Contrasting exception handling code across languages_, ISSRE 2015, pp. 183–193, https://doi.org/10.1109/ISSRE.2015.7381812 . 50 projects in C++, JavaScript, PHP, Java and C#; over 20,000 blocks. JavaScript is one of the five. "regardless of language, exception handlers remained simplistic". The abstract has no share for any language.
- **Callbacks; VERIFIED (full PDF):** Keheliya Gallaba, Ali Mesbah and Ivan Beschastnikh, _Don't Call Us, We'll Call You_, ESEM 2015, https://doi.org/10.1109/ESEM.2015.7321196 (read from https://zenodo.org/records/3586025 ): 20% of function definitions in 138 JavaScript programs follow the error-first convention, 30% on the server. Nothing checks that the error is read.
- **Bug fixes; VERIFIED (full PDF):** Quinn Hanam, Fernando S. de M. Brito and Ali Mesbah, _Discovering Bug Patterns in JavaScript_, FSE 2016, https://doi.org/10.1145/2950290.2950308 : across 105K commits in 134 server-side projects, three of the recurring fixes are adding a missing `try`, passing on an error a callback dropped, and checking a callback's error, which is "often left unchecked." No fix type removes an empty catch.
- **TypeScript bugs; VERIFIED (full PDF, arXiv):** Tang, Alimadadi and Sumner's 633 bug reports put error handling at 0.8%. Already in `research/bibliography/floating-promises.md`; swallowed errors aren't a separate category.
- **Catalogue only; VERIFIED (metadata + abstract):** Chin-Yun Hsieh and others, _Identification and Refactoring of Exception Handling Code Smells in JavaScript_, Journal of Internet Technology 18(6), 2017, https://doi.org/10.6138/jit.2017.18.6.20160118 . No prevalence.
- **Exception Miner; VERIFIED (metadata + abstract), plus my reading of its code:** Jairo Souza and others, SBES 2024, https://doi.org/10.5753/sbes.2024.3573 . 11 projects; anti-patterns "similar between Python and TypeScript" and "up to four times more frequently" in Java. **Its empty-catch counter counts every catch block.** At commit `172fe699` of https://github.com/RobsonOlv/exception-miner , `count_empty_catch` keeps any block whose node has children, and in tree-sitter the two braces are children. The project's own test expects `catch(err) {}` to pass that check, so a full block passes too. The Java version also captures the parameter, so it counts each block twice.
- **So don't use this one; UNVERIFIED:** a UFPE study by Robson Oliveira Pereira Junior and Leopoldo Teixeira reports, in a search result for its abstract, 56 TypeScript repositories, about 5,000 smells, 59% "empty catch" and 26% "wrapped catch". It used this tool. The server timed out, so I couldn't check whether its version had the bug.
- **What the public results do support (my tally):** in the TypeScript results file the `empty` column sums to 512, which is all the catch blocks the tool saw in eight projects. The `wrapped` column counts blocks that never mention the caught error: 151 of 512 (29%).
- **Searches that found nothing more** (web, 24 Dec 2026): `empirical study exception handling JavaScript try catch empty catch blocks npm Node.js`; `TypeScript exception handling smells empirical study`; `swallowed exceptions` or `ignored exceptions` with JavaScript, TypeScript, 2025 and 2026; `Node.js npm packages error handling empirical study unhandled exceptions callbacks`; `Android hybrid apps React Native exception handling JavaScript empirical study`. OpenAlex: `error handling JavaScript empirical study callbacks try-catch`; `Exception handling anti-patterns TypeScript JavaScript empirical`. No study of unhandled exceptions in npm packages or hybrid apps turned up.
- **For the post:** there's one real measurement of JavaScript catch blocks (3.6), a dissertation from 2019, and none I could verify for TypeScript. Our corpus count would be the first for TypeScript that I know of, with that hedge.
- **Text:** `scratchpad/swe-lit/B/text/abstracts-jakobus-hsieh.txt`, `scratchpad/swe-lit/B/text/gallaba-pdf.flow.txt`, `scratchpad/swe-lit/B/text/hanam-fse16.flow.txt`, `scratchpad/swe-lit/B/text/exceptionminer-sbes24.txt`, `scratchpad/swe-lit/B/text/exminer/miner_py_src_typescript_miner_ts_utils.py`, `scratchpad/swe-lit/B/text/exminer/tests_test_miner_ts.py`, `scratchpad/swe-lit/B/check/exminer-tally.out`

### 3.8 Of 12.25 million Java catch blocks on GitHub, 12.4% were empty, 10% only printed the stack trace, at least 10% only wrote to a log and 5% only returned. VERIFIED (full PDF, Wayback copy)

- **Citation:** Mary Beth Kery, Claire Le Goues and Brad A. Myers, _Examining Programmer Practices for Locally Handling Exceptions_, MSR 2016, pp. 484–487, https://doi.org/10.1145/2901739.2903497 . Read from https://web.archive.org/web/20211019215008id_/https://clairelegoues.com/papers/kery16msr.pdf
- **What it says:**
  - **12.4% (1,515,523 of 12,254,679 catch blocks) "have size 0 so they are literally empty and do nothing."** They "ignore and 'swallow' exceptions".
  - "a full 10% of catch blocks print the stack trace and do nothing else." With a TODO comment, that is the body Eclipse and similar IDEs fill in by default, so programmers may be "simply leaving the default result of autocomplete."
  - "at least 10% of catch blocks only write to a log", a conservative count of methods with "log" in the name.
  - "Another 5% of catch blocks contain only return." Half of the values returned from catch blocks were `false` or `null`.
  - `Exception` was 26% of everything caught.
  - Test classes were left out: another 4 million handlers.
- **Method:** Boa over the GitHub Java dataset, 11,624,617 outermost `try` blocks, bodies counted as syntax-tree statements.
- **Caveat:** Boa's format had dropped "any comments programmers left in the handlers", so **a block holding only a comment counts as empty here**. No forks or quality filter: "large open-source projects down to student homework". The paper says "nearly 8,000,000 Java repositories"; another MSR 2016 paper on the same Boa data counts 274k projects (3.14), so don't quote the repository count.
- **For the post:** the largest sample there is. Empty, print-only and log-only together come to about 32% of catch blocks (my sum of rounded figures; the authors say log and print can overlap).
- **Text:** `scratchpad/swe-lit/B/text/kery-acm-wb.txt`

### 3.9 In 16 Java and C# projects, 11.5% of 11,797 catch blocks were empty and about 10% only logged; and the paper's much-quoted "Destructive Wrapping" figure mostly counts wrapping that keeps the original exception. VERIFIED (arXiv full text, the detector's source, and the published dataset); my check for the re-count

- **Citation:** Guilherme B. de Pádua and Weiyi Shang, _Studying the Prevalence of Exception Handling Anti-Patterns_, ICPC 2017, pp. 328–331, https://doi.org/10.1109/ICPC.2017.1 , https://arxiv.org/abs/1704.00778 . Data and tools: https://guipadua.github.io/icpc2017/ ; detector source `CatchVisitor.java` and `ThrowStatementVisitor.java` in guipadua/JTratch at `af7c232f`, `CatchAnalyzer.cs` in guipadua/NTratch at `6f6e9722`.
- **What it says (Table III, share of each project's catch blocks):**
  - **Empty** ("Catch and Do Nothing"): from 2.55% (Hadoop YARN) to 31.24% (Eclipse JDT Core). Weighted by catch blocks: 11.5% of all 11,797; Java 10.8% of 9,446; C# 14.6% of 2,351 (my arithmetic; the paper gives only per-project shares).
  - **Log or display only** ("Dummy Handler"): weighted 9.6%; Java 7.7%, C# 17.0%.
  - **Catch and Return Null:** weighted 6.1%.
  - **Catch Generic:** median 31.9% of catch blocks; C# median 74.3%, Java 17.6%.
  - **Destructive Wrapping,** "The handler propagates the exception as a new exception": median 22.3%; Java 31.6%, C# 1.8%.
  - The three patterns Yuan et al. blamed for catastrophic failures "are rarely detected": 12 TODO-only handlers in all 16 projects.
- **A comment-only block counts as empty here.** The Java detector tests for zero statements, with the source comment "It counts if only comments on it". The C# one looks for syntax nodes, which comments aren't.
- **My count of commented empties, from the authors' raw data (24 Dec 2026):** of the 1,361 handlers they flag as doing nothing, at least 493 hold a comment. C#: 97 of 344 (28%). Java: at least 396 of 1,017 (39%); the exported Java text is cut short, so that's a floor. So roughly a third or more of "empty" handlers in this sample would pass a rule that accepts a comment.
- **What "Destructive Wrapping" really counts.** The detector flags a handler that throws a new exception _and mentions the caught one in the throw_, so `throw new X("...", e)` is flagged. In the C# data, whose text is complete, 80 of the 87 flagged handlers pass the caught exception object to the new one, and 7 pass only its message or string. The handlers that throw something new and never mention the caught exception are a different group: 390 Java handlers (4.1% of 9,446, 11.3% of those that throw a new exception) and 31 C# ones (1.3% of 2,351).
- **Method:** Eclipse JDT and Roslyn parsers with an exception-flow analysis; seven C# projects and nine Java ones, including four Hadoop modules, chosen by stars and contributors.
- **Caveat:** Table II's total of 9,446 catch blocks is Java only; the dataset has 11,797. My "never mentions" count includes handlers that put the exception into another object first, so it's a rough upper bound on lost causes of that kind, and it misses those that copy only the message.
- **For the post:** don't cite 22% or 32% as the share of handlers that lose the cause. The honest figures from this data are about 4% of Java catch blocks and 1% of C# ones. Use the commented-empty share to show what a comment exemption lets through.
- **Text:** `scratchpad/swe-lit/B/text/depadua-antipatterns-arxiv.txt`, `scratchpad/swe-lit/B/text/jtratch-CatchVisitor.txt`, `scratchpad/swe-lit/B/text/jtratch-ThrowVisitor.txt`, `scratchpad/swe-lit/B/text/ntratch-CatchAnalyzer.txt`, `scratchpad/swe-lit/B/text/icpc2017-page.txt`, `scratchpad/swe-lit/B/check/icpc2017-own-tally.out`

### 3.10 The study that defends the empty catch: every one of 32 Java packages has them, up to 30% of catch blocks in Eclipse's compiler, and all 423 of those carry a comment. VERIFIED (full PDF, Wayback copy of the HAL deposit)

- **Citation:** Martin Monperrus, Maxence Germain de Montauzan, Benoit Cornu, Raphaël Marvie and Romain Rouvoy, _Challenging Analytical Knowledge On Exception-Handling: An Empirical Study of 32 Java Software Packages_, Inria technical report hal-01093908, 2014, https://hal.science/hal-01093908 . Read from https://web.archive.org/web/20210623033245/https://hal.inria.fr/hal-01093908/document
- **What it says:**
  - All 32 packages contain empty catch blocks: Eclipse JDT-core 423 of 1,430 (30%), Tomcat 309 of 2,348 (13%).
  - **Commented empties, counted for what the authors say is the first time:** iText 43 of 118 (36%, my arithmetic); JDT-core 423 of 423 (100%).
  - **Three uses the authors defend:** falling back to a default already set, trying the next of several strategies, and "resilience", where one failed item shouldn't stop the loop. Their Eclipse example's comment is `// ignore`.
  - They'd replace Bloch's advice against ignoring exceptions with "consider using empty catch blocks when" "the global application state is correct".
  - **They quote Bloch (_Effective Java_) as allowing it** when such blocks "contain a comment explaining why it is appropriate to ignore the exception."
  - **Earlier shares they report:** Reimer found between 2% and 26% of catch blocks empty in the JDK and six closed-source applications; Fu and Ryder (ICSE 2007, https://doi.org/10.1109/ICSE.2007.35 ) 5% to 40% per application, over 2,099 catch blocks in five applications. I read neither original.
- **Method:** static measurement plus reading "dozens of empty catch blocks" picked at random. The good uses come from that reading, with no counts of good against bad.
- **Caveat:** technical report, not peer reviewed as far as I can tell. The two totals are the ones the text gives; there's no per-package table of empties.
- **For the post:** the strongest published case for letting a commented empty catch through, which is what `no-empty` does. It also shows the limit: JDT-core documents 100% of its empties, so a comment proves policy, not thought.
- **Text:** `scratchpad/swe-lit/B/text/monperrus-wb.txt`, `scratchpad/swe-lit/B/text/monperrus-wb.flow.txt`

### 3.11 The first field study found the same three habits in Java and .NET in 2007: "logging, user notification and application termination." VERIFIED (metadata + abstract); shares second-hand

- **Citation:** Bruno Cabral and Paulo Marques, _Exception Handling: A Field Study in Java and .NET_, ECOOP 2007, LNCS 4609, pp. 151–175, https://doi.org/10.1007/978-3-540-73589-2_8 . Abstract read from https://web.archive.org/web/20200911190924/https://www.cisuc.uc.pt/publication/show/1496
- **What it says:** 32 applications. "exceptions are not being correctly used as an error recovery mechanism."
- **Second-hand, from Santos (3.6):** 60% to 75% of handlers fall in three groups: empty, log only, or falling back to an alternative or fixed configuration. "Empty" there means no statements.
- **Caveat:** every open copy I tried failed (Springer 503, Academia 403, archive copies missing), so I can't give the empty share on its own. Don't describe the 60% to 75% as empty or logged: it includes fallbacks.
- **For the post:** a one-line origin for the field, no numbers.
- **Text:** `scratchpad/swe-lit/B/text/cabral-cisuc.txt`, `scratchpad/swe-lit/B/text/santos-wb.flow.txt`

### 3.12 A 2016 study of Java on GitHub reports about 20% of catch blocks doing nothing, but the figure reaches me only through a review. VERIFIED (metadata + abstract); the 20% is second-hand

- **Citation:** Suman Nakshatri, Maithri Hegde and Sahithi Thandra, _Analysis of Exception Handling Patterns in Java Projects: An Empirical Study_, MSR 2016, pp. 500–503, https://doi.org/10.1145/2901739.2903499
- **What it says:** "most programmers ignore checked exceptions and leave them unnoticed."
- **Second-hand:** Greg Wilson's review (https://neverworkintheory.org/2016/04/26/java-exception-handling.html ) says logging is the commonest handler, and next come doing "nothing at all (20% of cases)" or converting to an unchecked exception. It also reads "most programmers" as catching `Exception` (78%) or `Throwable` (84%).
- **Caveat:** 20% is well above the 12.4% another team got from the same GitHub data at the same conference (3.8). I can't say why without the paper; the unit may be checked exceptions only, or projects. The ACM page refused the download.
- **For the post:** use Kery's 12.4%. If the 20% is wanted, someone with ACM access has to read the four pages first.
- **Text:** `scratchpad/swe-lit/B/text/nwit-nakshatri.txt`, `scratchpad/swe-lit/B/text/oa-10.1145_2901739.2903499.json`

### 3.13 In 656 Java libraries, catching and ignoring was a common anti-pattern, and 20.71% of 647 bug reports in seven of them were about exception handling. VERIFIED (metadata + abstract)

- **Citation:** Demóstenes Sena, Roberta Coelho, Uirá Kulesza and Rodrigo Bonifácio, _Understanding the Exception Handling Strategies of Java Libraries: An Empirical Study_, MSR 2016, pp. 212–222, https://doi.org/10.1145/2901739.2901757
- **What it says:** "a considerable number of occurrences of exception handling anti-patterns (e.g. Catch and Ignore)". The 20.71% covers every exception strategy problem they list, not ignoring alone.
- **Two neighbours, abstract only, neither with a share of empty handlers:** Rodrigo Bonifácio and others on C++ (SCAM 2015, https://doi.org/10.1109/SCAM.2015.7335398 ): 65 systems and 145 developers, exceptions scarce in several. Haidar Osman and others on Java over time (MSR 2017, https://doi.org/10.1109/MSR.2017.21 ): applications have significantly more error-handling code than libraries.
- **Caveat:** no open copy of any of the three. Ebert's 220 exception-handling bugs (3.21) came with only two blamed on an empty catch, so a high share of exception bugs doesn't mean a high share of swallowing.
- **For the post:** background only.
- **Text:** `scratchpad/swe-lit/B/text/oa-10.1145_2901739.2901757.json`, `scratchpad/swe-lit/B/text/oa-10.1109_scam.2015.7335398.json`, `scratchpad/swe-lit/B/text/oa-10.1109_msr.2017.21.json`

### 3.14 On the same GitHub data, ignoring exceptions was the second most common bad practice, and the most experienced developers did it too. VERIFIED (full PDF); no percentages in the text

- **Citation:** Muhammad Asaduzzaman, Muhammad Ahasanuzzaman, Chanchal K. Roy and Kevin A. Schneider, _How Developers Use Exception Handling in Java?_, MSR 2016 (mining challenge), https://clones.usask.ca/pubfiles/articles/AsaduzzamanMSR2016Challenge.pdf
- **What it says:**
  - Boa's 2015 GitHub set: 274k Java projects, over 20 million unique Java files. Five practices counted, among them an empty `catch` or `finally` and "Not preserving original exception".
  - "using generic exception handler is the most frequent one", then "ignoring exceptions". The counts appear only as bars in Figure 2, on a scale of 100,000s; the paper prints no totals and no share of all catch blocks.
  - Experience didn't help: in most of the practices the expert group had the highest frequency (Figure 4). "expert developers are not concerned using the exception handling mechanism".
  - When a `catch` throws, 76.17% of the thrown expressions create a new exception and 16.89% rethrow a variable (Table 1). The table doesn't say how many of the new ones carried the original.
- **Method:** Boa queries; experience is the weighted number of commits.
- **Caveat:** a four-page challenge paper. Raw frequencies by experience group, not rates, so experts may simply have written more code.
- **For the post:** a minor source. Don't quote a share from it; there isn't one.
- **Text:** `scratchpad/swe-lit/B/text/asaduzzaman-msr16.txt`

### 3.15 Give developers a one-character way to swallow an error and they use it: 569 of 1,344 Swift projects with error handling use `try?`, and 230 have a catch-all with an empty body. VERIFIED (full PDF, author copy)

- **Citation:** Nathan Cassee, Gustavo Pinto, Fernando Castor and Alexander Serebrenik, _How Swift Developers Handle Errors_, MSR 2018, pp. 292–302, https://doi.org/10.1145/3196398.3196428 . Read from https://gustavopinto.org/lost+found/msr2018a.pdf
- **What it says (shares are of projects, not handlers):**
  - 1,344 of 2,733 projects use Swift's error handling at all.
  - **Catch-alls:** 1,025 of the 1,344 have one; 230 of those 1,025 (22%, my arithmetic) have at least one empty; in 26 every catch-all is empty.
  - **Handlers for a specific error:** 108 of the 267 projects that have them (40%, mine) have at least one empty.
  - **`try?` turns any error into `nil`:** 569 of 1,344 projects (42%, mine) use it, and 73 use nothing else, mostly sparingly. The authors say an empty catch-all is better written as `try?`, "which better captures the intent of the code."
  - **When experts skip it:** an interviewee named failed analytics events, a failed third-party service such as ads, and a failed image cache write.
  - In 159 commits by experienced contributors that follow the guidelines, catch-alls "are never empty".
- **Method:** 78,760 Swift files, plus ten interviews and a hand check of 789 commits.
- **Caveat:** no count of individual handlers. The paper doesn't say whether a block holding only a comment counts as empty.
- **For the post:** a language design answer to the same problem: give deliberate discarding its own short, visible syntax. JavaScript's nearest thing is a comment. The interviewee's three cases are the usual honest uses.
- **Text:** `scratchpad/swe-lit/B/text/cassee-a.txt`, `scratchpad/swe-lit/B/text/cassee-a.flow.txt`

### 3.16 Fixing an exception bug in Python tends to add bad handlers: across 942 fixed bugs the anti-patterns rose by 196. VERIFIED (metadata + abstract)

- **Citation:** Jairo Souza, Eric Coelho, João Correia, Rodrigo Lima, Leopoldo Teixeira and Baldoino Fonseca, _Exception handling bugs in Python: An empirical study of root causes, fix patterns, and anti-patterns_, Information and Software Technology, 2026, https://doi.org/10.1016/j.infsof.2026.108264
- **What it says:** 942 confirmed bugs from 550 projects. An unhandled exception was the cause in 50.64%. The commonest repairs include wrapping code in a handler. Many anti-patterns stayed in place, "while fixes still introduced an increase of 196 exception handling anti-patterns occurrences."
- **Method:** the authors' Exception Miner tool plus manual checks. The TypeScript and Java parts of that tool miscount empty blocks (3.7). The Python part uses a separate check for `except: pass`, so the same fault doesn't carry over, but I haven't tested it.
- **Caveat:** abstract only. It doesn't say how many of the 196 swallow the error.
- **Also read:** Hora and Fraser, _Exceptional Behaviors_, 2026, https://arxiv.org/abs/2602.05123 : in 25 Python systems, 21.4% of the methods run by the tests raised an exception. Exceptions are routine there, which is one reason a discard can be deliberate (my inference).
- **Searched, not found:** a study by Zhang and others said to give shares of Python handlers. No title or result matched.
- **For the post:** sits beside Ebert's ten patches that added an empty catch (3.21). A repair can leave worse handling behind, and people did it before agents. This abstract doesn't say the added handlers swallow.
- **Text:** `scratchpad/swe-lit/B/text/oasearch2.txt`, `scratchpad/swe-lit/B/text/oasearch2-full.txt`, `scratchpad/swe-lit/B/text/excbehav-2602-05123.flow.txt`

### 3.17 Most catch blocks don't log, and shouldn't have to: in two Microsoft services 58% and 70% of catch blocks had no logging, and the 70 unlogged ones read by hand each had one of three reasons. VERIFIED (full PDF); Vendor (Microsoft authors on Microsoft code)

- **Citation:** Qiang Fu, Jieming Zhu, Wenlu Hu, Jian-Guang Lou, Rui Ding, Qingwei Lin, Dongmei Zhang and Tao Xie, _Where Do Developers Log? An Empirical Study on Logging Practices in Industry_, ICSE 2014 Companion (SEIP), https://doi.org/10.1145/2591062.2591175
- **What it says:**
  - Logged catch blocks: 3,222 of 7,582 (42%) in System A and 6,410 of 21,656 (30%) in System B, both C# online services.
  - **Why not, in 70 random unlogged catch blocks from System A:** 32 (46%) because "Exceptions are not critical"; 29 (41%) because the block sets a flag, returns a special value or rethrows, so later code decides; 9 (13%) because the program retries or recovers.
  - **Developers answered differently:** of 54 surveyed, 63% ticked that later code decides, 31% that the exception is recoverable and only 13% that it isn't critical, the commonest reason in the code.
- **Caveat:** two systems at one company, picked because their logging was "well tuned and refined". The paper gives no share for empty blocks. Reasons were inferred from code by the authors, sometimes after asking the owner.
- **For the post:** a handler that never logs isn't therefore swallowing. In this sample 38 of 70 pass the error on in some form or recover, and 32 of 70 drop it as unimportant. That split is close to what the post needs to explain about intent.
- **Text:** `scratchpad/swe-lit/B/text/fu-icse14.txt`, `scratchpad/swe-lit/B/text/fu-icse14.flow.txt`

### 3.18 Empty handlers get rarer as projects age, and "often an empty catch is transformed into a empty catch with a comment." VERIFIED (metadata + abstract)

- **Citation:** Ana Filipa Nogueira, José Carlos Bregieiro Ribeiro and Mário Alberto Zenha-Rela, _Trends on empty exception handlers for Java open source libraries_, SANER 2017, pp. 412–416, https://doi.org/10.1109/SANER.2017.7884644
- **What it says:** across several releases of a set of Java programs, "for the majority of the programs, the percentage of empty handlers has decreased" "when comparing the first and last releases." A common step on the way is the comment: the block stays empty and gains an explanation.
- **Second-hand detail:** Ebert, Castor and Serebrenik (_A Reflection on "An Exploratory Study on Exception Handling Bugs in Java Programs"_, SANER 2020, https://aserebre.win.tue.nl/SANER2020Felipe.pdf , read in full) add that the type these blocks catch most is the most general one, `Exception`.
- **Caveat:** abstract only. No percentages, no number of programs, and nothing on what the comments say.
- **For the post:** the only study found that watches the comment being added. It's the exact edit `no-empty` accepts, and it happened in projects by hand years before agents did it. Worth one sentence, marked as abstract-level.
- **Text:** `scratchpad/swe-lit/B/text/oasearch-nogueira.txt`, `scratchpad/swe-lit/B/text/ebert-reflect.flow.txt`

### 3.19 In interviews, junior developers said they skip exception handling until something breaks and catch only because Java makes them; experts said novices "absorb the exception" and throw new ones without the first attached. VERIFIED (full PDF, Wayback copy)

- **Citation:** Hina B. Shah, Carsten Görg and Mary Jean Harrold, _Understanding Exception Handling: Viewpoints of Novices and Experts_, IEEE TSE 36(2), 2010, pp. 150–161, https://doi.org/10.1109/TSE.2010.7 . Read from https://web.archive.org/web/20180722071946/http://citeseerx.ist.psu.edu/viewdoc/download?doi=10.1.1.205.4339&rep=rep1&type=pdf
- **What it says:**
  - **Novices (eight interns, two years' experience on average):** an "ignore-for-now" approach. "Whenever something goes wrong [I] just fix the error, it's not" "worth spending the time." "I care only about the right path."
  - **The compiler as the reason:** "I need to catch exceptions because Java requires me to do it." "I just fulfill the language's requirements." They said they wouldn't use exception handling if the compiler didn't demand it.
  - **Experts (six developers):** novices "tend to hide the exceptions in the logs" "and not tell the user about it", or write one big handler where "they absorb the exception and never implement the code".
  - **The lost cause, described by an expert:** an exception is caught, a new one is thrown, "but then the first one isn't attached to the second one", and "you lose information that makes it more difficult to debug."
  - **When experts skip it on purpose:** unit tests, demos and prototypes, or when "no real users" are involved.
  - One expert on JavaScript: "exception-handling is used very very little in Javascript."
- **Method:** semi-structured one-hour interviews, thematic analysis.
- **Caveat:** 14 people, one company for the novices, 2010 at the latest. Its workshop forerunner is _Why do developers neglect exception handling?_, WEH 2008, https://doi.org/10.1145/1454268.1454277 (not read; no open copy found).
- **For the post:** the human reason, in people's own words, and a 2010 description of what `preserve-caught-error` checks. "I just fulfill the language's requirements" is what an agent does with a lint report.
- **Text:** `scratchpad/swe-lit/B/text/shah-tse-wb.txt`, `scratchpad/swe-lit/B/text/shah-tse-wb.flow.txt`

### 3.20 Some developers' own rule is that you may swallow an error if you say why: the comment exception appears in a survey of 98 Java developers. VERIFIED (full PDF, arXiv v1)

- **Citation:** Hugo Melo, Roberta Coelho and Christoph Treude, _Unveiling Exception Handling Guidelines Adopted by Java Developers_, SANER 2019, https://arxiv.org/abs/1901.08718
- **What it says:**
  - "some developers accepted some bad practices such as exception swallowing" "given that comments were added to mention the reason why this was done."
  - One answer: "Don't ignore them, but if you do add a comment why it's okay."
  - Two of the 98 said they simply swallow. One wrote: "If exceptions do happen, just catch it and continue running the program."
  - On where to catch: "If the layer can respond in a useful way to the exception" "then handle it. Otherwise, pass it up the stack."
- **Method:** interviews with seven developers, then a survey sent to 863 contributors to popular GitHub projects (98 valid answers, 11%).
- **Caveat:** open answers from volunteers. Four participants are listed against swallowing and two for it, which are mentions and not shares.
- **For the post:** the comment exception isn't an ESLint invention. It's folk practice, in Bloch (3.10) and in this survey, and all three ask for a reason, which a linter can't check.
- **Text:** `scratchpad/swe-lit/B/text/melo-1901-08718.txt`, `scratchpad/swe-lit/B/text/melo-1901-08718.flow.txt`

### 3.21 Developers name empty catch blocks as a cause of bugs far more often than bug reports do: 19 of 113 survey answers, but 2 of 220 bug reports; and ten of the fixes added one. VERIFIED (accepted manuscript, full text)

- **Citation:** Felipe Ebert, Fernando Castor and Alexander Serebrenik, _An exploratory study on exception handling bugs in Java programs_, Journal of Systems and Software 106 (2015), pp. 82–101, https://doi.org/10.1016/j.jss.2015.04.066 ; accepted manuscript https://aserebre.win.tue.nl/FFA.pdf
- **What it says:**
  - **Bug reports:** 220 exception handling bugs, 128 of Tomcat's 6,855 reports (1.87%) and 92 of Eclipse JDT's 26,002 (0.35%). Empty catch blocks caused "only 2 among 220", one in each project.
  - **Survey:** 154 developers. Of the 113 who described such a bug they had fixed, 19 (16.81%) named empty catch blocks.
  - One respondent: "'Swallowed' exceptions are the worst problem that I used to find in the systems." An Eclipse committer called their own system's silent swallowing "a teensy bit annoying."
  - **Fixes add them:** "we found ten bugs whose patches use empty catch blocks", including `catch(JavaModelException e) { // ignore }`.
  - **Comments:** "we have seen comments stating that empty catch blocks are used when" developers are sure the exception can't be thrown. But maintenance can break that guarantee, "thus introducing bugs that are hard to detect."
  - **Why the reports may undercount:** with an empty catch, the problems "can only be detected indirectly", there's no stack trace, and "finding the root cause of the problem becomes particularly difficult."
  - Only 27% of respondents said their organization had policies for error handling, and 70% had no specific tests for it.
- **Method:** keyword search of Bugzilla up to 23 Jan 2013, then manual reading; survey of Tomcat, Eclipse and Brazilian developers.
- **Caveat:** two Java projects. The classification follows what the report says, so a swallowed error that nobody traced can't appear. An earlier, shorter version is Ebert and Castor, _A Study on Developers' Perceptions about Exception Handling Bugs_, ICSM 2013 (not read).
- **For the post:** the honest counterweight to 3.1. Two readings fit the gap: people overrate the danger, or swallowed errors hide their own evidence. The study can't say which, and neither can we.
- **Text:** `scratchpad/swe-lit/B/text/ebert-ffa.txt`, `scratchpad/swe-lit/B/text/ebert-ffa.flow.txt`

### 3.22 What silence costs: of 250 real failures in five C programs, 142 (57%) left no log message, and in a controlled test the missing messages accounted for about 15 of 26 minutes of diagnosis. VERIFIED (full PDF, USENIX)

- **Citation:** Ding Yuan, Soyeon Park, Peng Huang, Yang Liu, Michael M. Lee, Xiaoming Tang, Yuanyuan Zhou and Stefan Savage, _Be Conservative: Enhancing Failure Diagnosis with Proactive Logging_, OSDI 2012, pp. 293–306, https://www.usenix.org/system/files/conference/osdi12/osdi12-final-109.pdf
- **What it says:**
  - **Noticed, not recorded:** 142 of 250 failures (57%) had no failure-related message at the default level. In 154 of the 250 (61%), the program itself had caught an early sign of the error; 46 of those 154 (30%, my arithmetic) didn't log it.
  - 41 of the 250 came from incorrect or incomplete error handling, "Unfortunately, most (85%) of them do not have logs."
  - **Field data (an association):** failures with a related message were diagnosed about 2.2 times faster (median time from report to correct patch).
  - **Controlled test (causal, for logs):** 20 programmers fixed five real failures, each failure given to a random half with the added log messages. Mean time was 10.37 minutes with the logs and 25.72 without: "60.7% less time". The two means as printed give 59.7%.
  - Advice: "conservatively log detected errors, regardless of whether there is error-handling" "code to survive or tolerate the errors."
- **Method:** 250 failures sampled from Apache, squid, PostgreSQL, SVN and GNU coreutils, read by hand; then the user study, with a 40-minute cap per failure.
- **Caveat:** C and C++ programs checking return values, not catch blocks. The test varied log messages, not handlers. Only four of the 20 knew the code. One of the five failures (a crash anyone could reproduce) showed no significant gain.
- **For the post:** the only randomised evidence in this section, and the best number for the cost of silence. It argues for recording an error even when you survive it. It says nothing in favour of `// ignore`.
- **Text:** `scratchpad/swe-lit/B/text/errlog-osdi12.txt`, `scratchpad/swe-lit/B/text/errlog-osdi12.flow.txt`

### 3.23 In a model of post-release defects for three projects, the share of log-only handlers had a small positive link in two; empty handlers were not a significant predictor in any. VERIFIED (full PDF); association only

- **Citation:** Guilherme B. de Pádua and Weiyi Shang, _Studying the Relationship between Exception Handling Practices and Post-release Defects_, MSR 2018, pp. 564–575, https://doi.org/10.1145/3196398.3196435 ; https://ece.uwaterloo.ca/~wshang/pubs/MSR2018_GUI.pdf
- **What it says:**
  - Umbraco (C#), Hadoop and Hibernate (Java). Seventeen anti-patterns tested against file-level post-release defects, on top of size, complexity and change metrics.
  - "the majority of the anti-patterns do not provide statistically significant explanatory" power. The four that did (Table 5, with the effect of a 10% rise in the metric on the modelled chance of a defect): Dummy Handler, meaning log or display only (Umbraco +2.9%, Hibernate +0.8%); Generic Catch, grouped with catch count and size (Umbraco +10.5%); Ignoring InterruptedException (Hadoop +1.4%); Log and Throw (Hadoop +0.3%).
  - Catch and Do Nothing and Destructive Wrapping don't appear among the significant metrics of any project.
  - Wrapping looked protective: in Hibernate, files with more exceptions handled by Throw Wrap had fewer defects (−2.9%).
  - "Our study of the relationship between exception handling practice and post-release" defects "cannot claim causal effects."
- **Method:** logistic regression per project on files that contain exception handling; Wald tests; correlated and over-budget metrics removed before fitting.
- **Caveat:** three projects. Because correlated metrics were dropped before the models were fitted, a missing anti-pattern may have been left out rather than tested and found harmless.
- **For the post:** the best defect study there is, and it doesn't say empty catches cause defects. If anything it points at the handler that logs and carries on, which no lint rule here reports.
- **Text:** `scratchpad/swe-lit/B/text/depadua-msr18.txt`, `scratchpad/swe-lit/B/text/depadua-msr18.flow.txt`

### 3.24 The links from exception handling to defects are all associations, and all but one are about having exception code at all, not about swallowing. VERIFIED (mixed; tags inside)

- **Classes that use exceptions; abstract only:** Cristina Marinescu, _Are the classes that use exceptions defect prone?_, 2011, https://doi.org/10.1145/2024445.2024456 : in three Eclipse releases they "are more defect prone than the other classes." The abstract mentions no control for size.
- **Exception code against the rest; abstract only:** Puntitra Sawadpong, _Defect Prediction using Exception Handling Method Call Structures_, dissertation, 2015, https://scholarsjunction.msstate.edu/td/1262 : in every system studied the defect density of exception code "was significantly higher than the defect density of overall source code".
- **Changes; abstract only:** Nélio Cacho and others, _Trading robustness for maintainability_, ICSE 2014, https://doi.org/10.1145/2568225.2568308 : 119 versions of 16 C# programs; "many potential faults were introduced even when improving exception handling".
- **Causes; abstract only:** Eiji Adachi Barbosa and others, SBES 2014, https://doi.org/10.1109/SBES.2014.19 : ten categories of exception faults in two projects, no shares in the abstract.
- **Crashes; full PDF:** Roberta Coelho and others, _Unveiling Exception Handling Bug Hazards in Android_, MSR 2015, https://doi.org/10.1109/MSR.2015.20 (read from https://repository.tudelft.nl/file/File_90a101d5-093b-4590-993d-bc7378574d5d ): 6,005 stack traces from 639 projects; 27.71% start from a `NullPointerException`. A swallowed error leaves no trace to post, so a study like this can't see one.
- **Swallowing itself:** only de Pádua and Shang (3.23). Log-only handlers were weakly linked in two of three projects; empty ones in none.
- **How strong, in one line each:** Marinescu and Sawadpong, association, not about swallowing. De Pádua and Shang, association, small, mixed, and "cannot claim causal effects" by their own account. Yuan (3.1), a causal reading of 48 failures by hand, with no comparison group. Errlog (3.22), a randomised test, but of log messages.
- **For the post:** don't write that empty catches cause bugs, or that studies show it. Write that when a serious failure happened, a mishandled error was usually on the path, and that silence made it slower to diagnose.
- **Text:** `scratchpad/swe-lit/B/text/depadua-msr18.txt`, `scratchpad/swe-lit/B/text/oa-10.1145_2024445.2024456.json`, `scratchpad/swe-lit/B/text/sawadpong-page.txt`, `scratchpad/swe-lit/B/text/oasearch2-full.txt`, `scratchpad/swe-lit/B/text/coelho-tud2.flow.txt`

### 3.25 What the studies count as doing nothing, side by side: between 11% and 22% of catch blocks are empty in the three studies that count them across many projects, and most don't separate the commented ones. VERIFIED (each row as tagged in its own entry)

| Study | Language | Sample | Empty | Has code, ignores the error | Only logs | Only prints | Is a comment-only block counted as empty? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kery et al. 2016 (3.8) | Java | 12,254,679 catch blocks, GitHub | 12.4% | not given | at least 10% | 10% (stack trace) | Yes. The data has no comments |
| de Pádua and Shang 2017 (3.9), my weighted share | Java | 9,446 catch blocks, Java projects of 16 | 10.8% | not given | 7.7% (log or display) | counted in the log column | Yes, by the detector's source |
| Same | C# | 2,351 catch blocks, C# projects of 16 | 14.6% | not given | 17.0% (log or display) | counted in the log column | Yes, by the detector's source |
| Monperrus et al. 2014 (3.10) | Java | JDT-core, 1,430 catch blocks | 30% | not given | not given | not given | Yes, and counted: 423 of 423 commented |
| Same | Java | Tomcat, 2,348 catch blocks | 13% | not given | not given | not given | Yes |
| Santos 2019 (3.6) | JavaScript | 37,528 `try`/`catch`, 179 projects | 22.44% | 15.48% | not given | 0.76% (`console.log`) | Not stated; probably yes |
| Same | JavaScript | 1,971 promise handlers | 0 | 19.18% | not given | not given | Not stated |
| Fu et al. 2014 (3.17) | C# | 29,238 catch blocks, two Microsoft services | not given | not given | 33% log at all, alone or not | not given | Not applicable |
| Nakshatri et al. 2016 (3.12), second-hand | Java | GitHub projects | about 20% | not given | commonest action | not given | Unknown |
| Cassee et al. 2018 (3.15), share of projects | Swift | 1,025 projects with a catch-all | 22% have at least one | not given | not given | not given | Not stated |
| Gunawi et al. 2008 (3.5), dropped return codes | C | 9,022 calls in Linux file systems and drivers | 13% dropped | not given | not given | not given | Not applicable |

- **How to read it against the lint rule:** `no-empty` lets a commented block through. Every row marked yes counts that block as empty. In de Pádua and Shang's data at least 39% of the do-nothing Java handlers and 28% of the C# ones hold a comment (3.9), so the share a linter would report is lower than the share in the table.
- **Which rows to compare with our corpus:** add our empty and comment-only counts together before setting them beside Kery, de Pádua or Santos.
- **Fu's 33%** is my sum of the paper's two systems (9,632 of 29,238).
- **For the post:** about one catch block in eight is a safe thing to say for Java. For JavaScript, a bit over one in five rests on one dissertation. Never rank the languages from this table: samples, years and definitions all differ.
- **Text:** as in each entry.

---

## 4. When a swallowed error did the damage

Two kinds of source here: advisories, standards and postmortems (4.1 to 4.10), then cases from the corpus projects' own trackers (4.11 to 4.17), with a tally in 4.18. The _Rule verdict_ lines say whether `no-empty` or `preserve-caught-error` reports the code as it was before the fix. For the cases marked _linted_, the file was fetched at the pull request's base commit and run through Oxlint 1.98.0 on 24 Dec 2026 (`scratchpad/swe-lit/C/check/cases-oxlint.txt`, origins in `scratchpad/swe-lit/C/check/cases/SOURCES.tsv`). The others were read from the diff.

### 4.1 OWASP gave mishandled errors their own Top 10 category in 2025, and it covers failing open and failing silently. VERIFIED (category page read in full)

- **Citation:** OWASP Foundation, _A10:2025 Mishandling of Exceptional Conditions_, OWASP Top 10:2025, https://top10.owasp.org/2025/A10_2025-Mishandling_of_Exceptional_Conditions/ (read 24 Dec 2026).
- **What it says:** "Mishandling of Exceptional Conditions is a new category for 2025." It "contains 24 CWEs and focuses on improper error handling, logical errors," "failing open", and related cases. It gathers "some CWEs that were previously associated with poor code quality". One of its three failings is an application that "responds poorly or not at all to the situation afterwards". Its advice on catching is to "handle it (which means do something meaningful to solve the problem". Its table gives 24 mapped CWEs, an average incidence rate of 2.95%, a maximum of 20.67%, 769,581 occurrences and 3,416 CVEs.
- **Caveat:** The counts cover all 24 CWEs, including uncaught exceptions, missing parameters and error messages that leak data. They say nothing about how many were swallowed errors. The mapped list includes CWE-390, 391, 396, 636, 754 and 755, but not CWE-1069 (Empty Exception Block).
- **For the post:** Good for one line: security people now treat this as its own class of bug. Don't use the numbers as a rate for swallowed errors.
- **Text:** `scratchpad/swe-lit/C/text/owasp-a10-2025.txt`

### 4.2 MITRE's example of an empty exception block has a comment in it. VERIFIED (five CWE pages read)

- **Citation:** MITRE, _Common Weakness Enumeration_, version 5.1: CWE-390, CWE-391, CWE-636, CWE-755, CWE-1069. https://cwe.mitre.org/data/definitions/1069.html and the same path for the others (read 24 Dec 2026).
- **What it says:**
  - **CWE-1069, Empty Exception Block:** a handler that "does not contain any code, i.e. is empty". Its first bad example is a Java catch whose body is only the comment `// this can never happen`. MITRE's reason: "The program records no evidence indicating the special situation," "potentially frustrating any later attempt to explain the program's behavior."
  - **CWE-390, Detection of Error Condition Without Action:** "The product detects a specific error, but takes no actions to handle the error." One example is also a comment-only catch.
  - **CWE-391, Unchecked Error Condition:** now deprecated "because it used ambiguous terminology". OWASP's 2025 list still maps to it.
  - **CWE-636, Not Failing Securely:** also called Failing Open. A failure makes the product "fall back to a state that is less secure than other options".
  - **CWE-755, Improper Handling of Exceptional Conditions:** the broad parent. MITRE discourages mapping bugs to it.
- **Caveat:** CWE-1069 is a quality entry. MITRE notes that "the use of an empty exception block may only indicate a quality issue".
- **For the post:** The sharpest contrast with the lint rule. `no-empty` lets a catch pass if it holds a comment. MITRE's textbook case of the weakness is exactly that catch.
- **Text:** `scratchpad/swe-lit/C/text/cwe-1069.txt`, `scratchpad/swe-lit/C/text/cwe-390.txt`, `scratchpad/swe-lit/C/text/cwe-391.txt`, `scratchpad/swe-lit/C/text/cwe-636.txt`, `scratchpad/swe-lit/C/text/cwe-755.txt`

### 4.3 npm advisories label the exception nobody caught, not the one somebody dropped. My check (GitHub Advisory Database, 24 Dec 2026)

- **Citation:** GitHub Advisory Database, reviewed advisories for the npm ecosystem, read through `gh api /advisories` on 24 Dec 2026.
- **What it says:** Of 8,454 reviewed npm advisories, 85 carry CWE-248 (Uncaught Exception), 30 carry CWE-754, 26 CWE-755, 12 CWE-636 (three of them duplicates of other advisories), 11 CWE-703, 5 CWE-252 and 1 CWE-391. None carries CWE-390, CWE-394, CWE-396 or CWE-1069.
- **Method:** All 85 pages were saved as id, CVE, severity, date, CWE list and summary. A text search over summary and description (swallow, fail open, catch block and similar) matched 131 advisories. I skimmed those and read in full the ones used in 4.4 to 4.7. Most matches were about a crash from an exception nobody caught.
- **Caveat:** Labels undercount. The dcap-qvl and Mongoose advisories (4.4, 4.5) both involve a swallowed error, and neither is labelled as one. An advisory can carry several CWEs, so the counts overlap.
- **For the post:** The databases can't tell you how often swallowing causes a vulnerability. The three below show how it happens.
- **Text:** `scratchpad/swe-lit/C/check/npm-adv.all.tsv`, `scratchpad/swe-lit/C/check/npm-adv.match.jsonl`

### 4.4 A verifier that ignored unreadable revocation lists accepted the certificates. VERIFIED (advisory and code before the fix read)

- **Citation:** GHSA-2cjj-h43h-m6xj, CVE-2026-102355, _dcap-qvl: Unauthenticated CRL handling in the JavaScript verifier allows DCAP certificate-revocation bypass_, high, 8 Dec 2026, https://github.com/advisories/GHSA-2cjj-h43h-m6xj. Package `@phala/dcap-qvl`, up to 0.5.2, fixed in 0.5.3.
- **What it says:** The package checks Intel attestation quotes. A CRL is the list of revoked certificates. The check threw when it found a revoked certificate, and one `catch` had to tell that error apart from a list it couldn't parse:

  ```js
  } catch (e) {
      if (e.message === 'Certificate is revoked') {
          throw e;
      }
      // Ignore CRL parse errors
  }
  ```

  In the advisory's words, "the `catch` blocks re-throw only the synthetic `'Certificate is revoked'` error" "and ignore all decode failures". The proof of concept replaced the list with eight junk bytes and got "malformed pck_crl ACCEPTED UpToDate". The Rust version of the same library refuses, so the reporter calls it "a JavaScript port gap, not an intended policy choice".

- **Rule verdict:** neither (_linted_). The block isn't empty, it has a comment, and it uses `e`. The same pattern appears twice, in `verify.js` and `utils.js`.
- **Caveat:** The verifier also never checked the list's signature, so an attacker could supply a valid empty list instead. The swallowed error is one of several gaps in the advisory, not the only way in. The reporter rated it medium; GitHub lists it as high.
- **For the post:** The strongest example. The comment is honest, the code looks careful, and a failed check turns into a pass.
- **Text:** `scratchpad/swe-lit/C/gh/adv-GHSA-2cjj-h43h-m6xj.json`, `scratchpad/swe-lit/C/text/dcap-verify-before.txt`, `scratchpad/swe-lit/C/text/dcap-utils-before.txt`

### 4.5 Mongoose returned a caught error as if it were the query's field list, and password hashes came back. VERIFIED (advisory and fix commit read)

- **Citation:** GHSA-xfcm-rmv3-crmq, CVE-2026-142596, _Mongoose: sanitizeProjection can be bypassed to include fields deselected with `select: false`_, high, 4 Dec 2026, https://github.com/advisories/GHSA-xfcm-rmv3-crmq. Affects 8.5.0 up to 8.24.10 and 9.0.0 up to 9.12.2. Fix commit `c369da4` in Automattic/mongoose.
- **What it says:** A projection picks which fields a query returns. `lib/query.js` cast it like this:

  ```js
  try {
    out = this.cast(this.model, selected);
  } catch (err) {
    return err;
  }
  ```

  A bad `$elemMatch` made the cast throw, and the error object went back as the projection. The advisory: "The `$elemMatch` cast error was swallowed" "and the whole projection was dropped". With no projection, the fields marked `select: false` were returned too. The proof of concept got a password hash, a social security number and recovery codes. The fix deletes the `try` and `catch`.

- **Rule verdict:** neither (_linted_). The block has a statement and `err` is used.
- **Caveat:** One of 16 rows in the advisory's table of bypasses. It needs user input to reach the projection.
- **For the post:** Pairs with 4.4. The fix was to stop catching.
- **Text:** `scratchpad/swe-lit/C/gh/adv-GHSA-xfcm-rmv3-crmq.json`, `scratchpad/swe-lit/C/gh/mongoose-c369da4.json`

### 4.6 Two smaller packages failed open and named it that way. VERIFIED (advisories read; code read for the first)

- **Citation:** GHSA-8882-frvv-92w4, CVE-2026-50288, high, 2 Jul 2026, `@asymmetric-effort/specifyjs` before 0.2.136, https://github.com/advisories/GHSA-8882-frvv-92w4. GHSA-32g3-35g9-wc9g, CVE-2026-48036, CWE-755, high, 10 Jun 2026, `@hulumi/drift` before 1.4.0, https://github.com/advisories/GHSA-32g3-35g9-wc9g.
- **What it says:** SpecifyJS has a helper that insists on HTTPS. If `new URL()` threw, the catch returned, "silently allowing the request to proceed without HTTPS validation". The fix: "The catch block now throws an error instead of silently returning." The catch held a coverage-tool comment saying the failure depends on the environment. In `@hulumi/drift`, which looks for changes made outside the deploy tool, the classifier read each adapter's yes or no "and ignored whether the adapter itself succeeded". A failed adapter counted as no change, and the answer was cached for 6 hours: "A single transient failure could mask real console-break-glass mutations". It now fails closed to `Unknown / low`.
- **Rule verdict:** neither for SpecifyJS (_linted_). The fixed version throws a new error without a cause and Oxlint doesn't report that either: the rule skips a `catch {` that binds no error (confirmed on a two-line test, `scratchpad/swe-lit/C/check/param/t.ts`). The drift bug isn't in a catch block.
- **Caveat:** Both are small packages. GitHub's severity for the drift bug is high; its own text says medium.
- **For the post:** Useful if 4.4 and 4.5 need company. The cached "all clear" is a good picture of a swallowed error outliving the failure.
- **Text:** `scratchpad/swe-lit/C/gh/adv-GHSA-8882-frvv-92w4.json`, `scratchpad/swe-lit/C/gh/adv-GHSA-32g3-35g9-wc9g.json`, `scratchpad/swe-lit/C/text/specify-before.txt`, `scratchpad/swe-lit/C/text/specify-after.txt`

### 4.7 An error handed back as a value can be read as a yes: Auth.js in 2026, OpenSSL in 2009. VERIFIED (advisories read; OpenSSL patch read)

- **Citation:** GHSA-8fpg-xm3f-6cx3, CVE-2026-73421, critical, 23 Jul 2026, `next-auth` 5.0.0-beta.0 to beta.31, fixed in beta.32, https://github.com/advisories/GHSA-8fpg-xm3f-6cx3. OpenSSL, _Incorrect checks for malformed signatures_, security advisory of 7 Jan 2009, CVE-2008-5077, https://openssl-library.org/news/secadv/20090107.txt.
- **What it says:** When Auth.js v5 was misconfigured, the `auth` object was "populated with an error object instead of being `null`". The documented check is `!!auth`, and an error object is truthy, so "existence-based auth checks silently stop protecting routes". The server did log the error. In OpenSSL, `EVP_VerifyFinal` "returns 1 for a" "successful verification, 0 for failure, and -1 for an error". Callers tested it as true or false, "allowing a malformed signature" "to be treated as a good signature rather than as an error". Lines in the patch change `if (i)` to `if (i > 0)`.
- **Rule verdict:** neither. No catch block is involved in either.
- **Caveat:** OpenSSL is C and has no exceptions. It's here because the shape is the same seventeen years earlier.
- **For the post:** An error can be logged and still be swallowed, if the next piece of code can't tell it from success.
- **Text:** `scratchpad/swe-lit/C/gh/adv-GHSA-8fpg-xm3f-6cx3.json`, `scratchpad/swe-lit/C/text/openssl-2009.txt`

### 4.8 GitLab's backups failed with an error, and the error went to a mailbox that rejected it. VERIFIED (postmortem read); Vendor (GitLab)

- **Citation:** GitLab, _Postmortem of database outage of January 31_, 10 Feb 2017, https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/.
- **What it says:** After an engineer deleted the wrong database directory, the team looked for the `pg_dump` backups. "The S3 bucket was empty". The job had been running version 9.2 against PostgreSQL 9.6, which errors: "This procedure failed silently because it was using PostgreSQL 9.2". Failures did send email, but the mail was unsigned and refused. "This means we were never aware of the backups failing," "until it was too late." And: "The sender was an automated process with no other means to report any errors." "GitLab.com was down for about 18 hours."
- **Rule verdict:** neither. The error was raised and reported. The channel dropped it.
- **Caveat:** The missing backup didn't cause the outage. It made recovery slower and the data loss worse.
- **For the post:** The best-known case, with a primary source. It widens the point: a log or an alert nobody receives is still a swallowed error.
- **Text:** `scratchpad/swe-lit/C/text/gitlab-pm.txt`

### 4.9 Cloudflare's resolver hid a parse failure behind old data for 13 days, until the data expired. VERIFIED (postmortem read); Vendor (Cloudflare)

- **Citation:** Cloudflare, _1.1.1.1 lookup failures on October 4th, 2023_, https://blog.cloudflare.com/1-1-1-1-lookup-failures-on-october-4th-2023/.
- **What it says:** 1.1.1.1 keeps a copy of the DNS root zone and parses each new version. On 21 September 2023 the zone gained a record type the parser didn't know. "However, as parsing failed the static_zone app never switched to a newer version," "and instead continued using the old version indefinitely". The old copy's signatures expired on 4 October at 07:00 UTC. The share of queries answered with an error peaked at 15%, against a usual 3%, and the incident ended at 11:00. Cloudflare: "It should not have been the case that serving a stale root zone file" "went unnoticed for as long as it did." "If we had been monitoring this better, with the caching that exists," "there would have been no impact." Also: "we did not adequately test what happens when the root zone fails to parse".
- **Rule verdict:** not applicable. It isn't JavaScript, and the code isn't shown.
- **Caveat:** The fallback was a sound design. What was missing was any sign that it was in use.
- **For the post:** The strongest postmortem for this post. A fallback without a signal turns a problem on day one into an outage on day thirteen.
- **Text:** `scratchpad/swe-lit/C/text/cf-1111.txt`

### 4.10 The same bad file crashed one Cloudflare proxy and quietly gave wrong answers in the other. VERIFIED (postmortem and incident report read); Vendor (Cloudflare, Google)

- **Citation:** Cloudflare, _Cloudflare outage on November 18, 2025_, https://blog.cloudflare.com/18-november-2025-outage/. Google Cloud, incident report for 12 June 2025, https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW.
- **What it says:** An oversized bot-detection file reached two generations of Cloudflare's proxy. "Customers deployed on the new FL2 proxy engine, observed HTTP 5xx errors." FL2 crashed on an unchecked result: "called Result::unwrap() on an Err value". "Customers on our old proxy engine, known as FL, did not see errors," "but bot scores were not generated correctly," "resulting in all traffic receiving a bot score of zero". Customers who block bots by score blocked real visitors. Google's outage is the counterweight. A null pointer crashed Service Control because the change "did not have appropriate error handling", and the remedy was to fail open: "Thus, if a corresponding check fails, Service Control can still serve API requests."
- **Caveat:** Neither report uses the word swallowed. Reading the older proxy as the swallowing one is my interpretation. The crash was the visible half of that day's outage, so this doesn't show that crashing is better.
- **For the post:** Keeps the post honest. Carrying on is sometimes right. Google's check is about quota and policy, not signatures, and it says out loud that it fails open.
- **Text:** `scratchpad/swe-lit/C/text/cloudflare-wfp.txt`, `scratchpad/swe-lit/C/text/gcp-june2025.txt`

### 4.11 Four Astro fixes in six months were for builds or servers that failed and exited 0. VERIFIED (issues, pull requests and diffs read)

- **Citation:** withastro/astro #18816 fixed by #18910 (merged 1 Dec 2026); #18054 fixed by #18353 (13 Oct 2026); #18282 fixed by #18335 (12 Oct 2026); #17047 fixed by #17049 (26 Jun 2026). https://github.com/withastro/astro/pull/18910 and the same path for the others.
- **What it says:**
  - **`file()` loader (#18910).** The catch logged that a data file couldn't be read, put the parser's message at debug level and returned. `astro build` exited 0 with an empty collection. The fix is `throw error`.
  - **`glob()` loader (#18353).** The catch logged a Markdown plugin's error and carried on: "the error was logged via `logger.error()` but swallowed, allowing CI" "to treat a failed content render as a successful build". The fix adds `throw error` after the log.
  - **Node server (#18335).** With its port taken, the server "exits with **code 0** and prints **nothing**". A listener for unhandled rejections returned silently when no request was active. The fix logs and sets a failing exit code.
  - **Cloudflare prerender (#17049).** A page that threw partway had already sent status 200, so the build wrote half a page and exited 0. On macOS nothing was printed: "The error is fully swallowed."
- **Rule verdict:** neither, four times (the first three _linted_). Two catches log. The third is an event listener and the fourth has no catch at all.
- **Caveat:** Several of these were written or triaged by bots. Maintainers merged them all.
- **For the post:** The clearest corpus example. A catch that logs looks responsible in review, and CI still goes green.
- **Text:** `scratchpad/swe-lit/C/gh/astro-18910.json`, `scratchpad/swe-lit/C/gh/astro-18816.json`, `scratchpad/swe-lit/C/gh/astro-18353.json`, `scratchpad/swe-lit/C/gh/astro-18335.json`, `scratchpad/swe-lit/C/gh/astro-18282.json`, `scratchpad/swe-lit/C/gh/astro-17047.json`, `scratchpad/swe-lit/C/gh/astro-17049.json`

### 4.12 Some catches don't hide that something failed, they give the wrong reason. VERIFIED (pull requests and diffs read)

- **Citation:** vitejs/vite #5816 (merged 25 Nov 2021), https://github.com/vitejs/vite/pull/5816. vercel/next.js #24577 (30 Apr 2021), https://github.com/vercel/next.js/pull/24577. withastro/astro #18653 fixed by #18672 (11 Nov 2026), https://github.com/withastro/astro/pull/18672.
- **What it says:**
  - **Vite.** Any failure to load Sass or Less became `Preprocessor dependency "sass" not found. Did you install it?`. The package was there and had thrown while loading, "which the default error message swallowed".
  - **Next.js.** A broken import inside a page became `Failed to load /page`: "This of course doesn't really tell people what is going on internally". The catch was itself days old, added in #24328. The fix removed it.
  - **Astro.** `astro check` offered to install a package that was already installed. The `try` covered both finding it and importing it, "hiding the real crash". The fix wraps only the lookup.
- **Rule verdict:** `preserve-caught-error` reports the Vite and Next.js code (_linted_). Neither rule reports the Astro code (_linted_): its catch prompts the user and throws nothing.
- **Caveat:** Vite's fix copies the old message and stack into the new error rather than setting `cause`. Oxlint still reports the branch that says the package isn't installed.
- **For the post:** This is what `preserve-caught-error` is for. The Astro case shows the same mistake outside its reach, and the better fix: a smaller `try`.
- **Text:** `scratchpad/swe-lit/C/gh/vite-5816.json`, `scratchpad/swe-lit/C/gh/next.js-24577.json`, `scratchpad/swe-lit/C/gh/astro-18672.json`, `scratchpad/swe-lit/C/text/astro-18653.txt`, `scratchpad/swe-lit/C/text/next-loadcomp-24328.txt`

### 4.13 A catch that assumes or retries can hide a failure for as long as it lasts. VERIFIED (issues, pull requests and code read)

- **Citation:** vitejs/vite #4425 and #4426 (merged 16 Aug 2021), https://github.com/vitejs/vite/pull/4426. trpc/trpc #7890 fixed by #7891 (4 Nov 2026), https://github.com/trpc/trpc/pull/7891. trpc/trpc #4217 fixed by #4219 (20 Apr 2023), https://github.com/trpc/trpc/pull/4219.
- **What it says:**
  - **Vite.** Server rendering with Firebase failed for reasons nobody could see. "Firebase has long been the #1 library that people complain about using with SvelteKit." The author found "there was an exception being thrown and swallowed". The fix puts a readable error around the step that threw. In the code before it, the caller's catch reads `// resolve failed, assume include` and then `continue`.
  - **tRPC, reconnecting.** If refreshing a login token threw on reconnect, a `catch {}` around the attempt just tried again. The connection state flipped back and forth "forever, and nothing ever shows `token refresh failed`". The fix keeps retrying and reports the error.
  - **tRPC, thrown objects.** A thrown value that wasn't an `Error` turned into a generic error. A maintainer: "This works as designed, but it's too strict, will do a patch". The fix keeps the original as `cause`.
- **Rule verdict:** neither, three times (the first two _linted_). Vite's catch has a comment and a `continue`; tRPC's calls the retry function; the third isn't a catch.
- **Caveat:** That Vite's `assume include` catch is the one that hid the Firebase error is my reading of the code. The pull request doesn't name it.
- **For the post:** Retrying was right in tRPC. Saying nothing while retrying was the bug.
- **Text:** `scratchpad/swe-lit/C/gh/vite-4426.json`, `scratchpad/swe-lit/C/text/vite-ssrext-244.txt`, `scratchpad/swe-lit/C/gh/trpc-7890.json`, `scratchpad/swe-lit/C/gh/trpc-7891.json`, `scratchpad/swe-lit/C/gh/trpc-4217.json`, `scratchpad/swe-lit/C/gh/trpc-4217-comments.json`

### 4.14 Two real empty catches lost a user's save and a user's breakpoints. VERIFIED (issues, pull requests and diffs read)

- **Citation:** supabase/supabase #44949 fixed by #44950 (merged 17 Apr 2026), https://github.com/supabase/supabase/pull/44950. microsoft/vscode #319805 fixed by #319806 (3 Jun 2026), https://github.com/microsoft/vscode/pull/319806.
- **What it says:** In Supabase Studio, saving a row from the foreign-key panel could fail with no message, no log and no report: "The user is left wondering why their data didn't save." The code was `saveRow(...)` followed by `catch (error) {}`. The save was a promise nobody awaited, so its failure never reached the catch at all. The fix adds `await`, a message on screen and a Sentry report. In VS Code, five methods read saved debugger state with `catch (e) { }` and fell back to an empty list. With damaged storage, breakpoints and watch expressions vanished "with zero indication of failure". The fix logs, and still returns an empty list.
- **Rule verdict:** `no-empty` reports both, five times in VS Code (_linted_).
- **Caveat:** Filling Supabase's block without adding `await` would have satisfied the rule and fixed nothing. VS Code's users still see nothing on screen, only the log has it. The VS Code report describes what could happen and cites no user who lost data.
- **For the post:** The cases the rule exists for. Both also show how little the rule asks: a comment would have silenced it.
- **Text:** `scratchpad/swe-lit/C/gh/supabase-44949.json`, `scratchpad/swe-lit/C/gh/supabase-44950.json`, `scratchpad/swe-lit/C/gh/vscode-319805.json`, `scratchpad/swe-lit/C/gh/vscode-319806.json`

### 4.15 Three ways to swallow an error without a catch block. VERIFIED (issues, pull requests and diffs read)

- **Citation:** adobe/react-spectrum #10772 fixed by #10783 (merged 16 Dec 2026), https://github.com/adobe/react-spectrum/pull/10783. microsoft/vscode #182559 fixed by #182693 (17 May 2023), https://github.com/microsoft/vscode/pull/182693. excalidraw/excalidraw #12359 and #12762, both open on 24 Dec 2026, https://github.com/excalidraw/excalidraw/pull/12762.
- **What it says:**
  - **An empty rejection handler.** React Aria waited for closing animations with `Promise.all(...).then(...).catch(() => {})`. Cancelling an animation rejects, so "the `.catch` swallows it, and `onEnd` never runs". Dialogs stayed on the page. The fix uses `Promise.allSettled`.
  - **A second argument to `then`.** VS Code routed failed extension commands to a central logger. Callers then received a normal, empty result: _Errors thrown by Commands are swallowed by VS Code, hence not handled by the callers of the commands_. In the Jupyter extension, pressing Escape in the kernel picker reopened it instead of closing it. VS Code reverted the change.
  - **A `return` in `finally`.** Excalidraw rethrows some errors in development, then returns from `finally`: "A `return` in `finally` cancels the pending exception, so that" `throw` "never actually happens".
- **Rule verdict:** neither, three times (_linted_). `no-empty-function` reports React Aria's handler and `no-unsafe-finally` reports Excalidraw's three blocks. None of the five rules I ran reports VS Code's.
- **Caveat:** React Aria's fix was prepared with an AI agent, as its description says. Excalidraw hasn't confirmed or merged either pull request.
- **For the post:** VS Code's is the useful warning. The error was logged centrally, which sounds like good practice, and the caller lost the only signal it had.
- **Text:** `scratchpad/swe-lit/C/gh/react-spectrum-10772.json`, `scratchpad/swe-lit/C/gh/react-spectrum-10783.json`, `scratchpad/swe-lit/C/gh/vscode-182559.json`, `scratchpad/swe-lit/C/gh/vscode-182693.json`, `scratchpad/swe-lit/C/gh/vscode-jupyter-13503.json`, `scratchpad/swe-lit/C/gh/excalidraw-12762.json`

### 4.16 Sometimes swallowing is the fix, and those pull requests say why. VERIFIED (pull requests and diffs read)

- **Citation:** withastro/astro #17405 (merged 17 Jul 2026), https://github.com/withastro/astro/pull/17405. microsoft/vscode #157900 (11 Aug 2022), https://github.com/microsoft/vscode/pull/157900. supabase/supabase #39389 (10 Oct 2025), https://github.com/supabase/supabase/pull/39389. excalidraw/excalidraw #11706 (closed) and #11715 (closed unmerged), https://github.com/excalidraw/excalidraw/issues/11706.
- **What it says:** Astro added `.catch(() => {})` to a prefetch request that Safari kept reporting as an unhandled error: "A prefetch is a best-effort hint; swallowing the failure is the correct behavior". VS Code ignores a failed copy of a shell script, with a comment that it should only happen when several people share a machine. Supabase hides one 404, only for a snippet that is new and already saved, and explains the replication delay in a comment. Excalidraw's `catch (e) {}` sits around `JSON.parse` of messages from embedded video players. A reporter said it hid errors "during scene initialization/restoration", which isn't what that code does, and the proposed logging was never merged.
- **Rule verdict:** `no-empty` reports Excalidraw's and `no-empty-function` reports Astro's, whose comment sits above the call rather than inside the function (_linted_). The VS Code catch passes because of its comment.
- **For the post:** What the good ones share is a narrow operation, a stated reason, and a later step that would surface a real problem. The rules check only for the comment.
- **Text:** `scratchpad/swe-lit/C/gh/astro-17405.json`, `scratchpad/swe-lit/C/gh/vscode-157900.json`, `scratchpad/swe-lit/C/gh/supabase-39389.json`, `scratchpad/swe-lit/C/gh/excalidraw-11706.json`

### 4.17 Surfacing an error can break things too. VERIFIED (issues, pull requests and diffs read)

- **Citation:** withastro/astro #18624 (opened 5 Nov 2026), fixed by #18636 (merged 18 Nov 2026), https://github.com/withastro/astro/issues/18624. trpc/trpc #8100 (merged 17 Nov 2026), https://github.com/trpc/trpc/pull/8100.
- **What it says:** Astro's fix for the silent port failure (#18335, 4.11) made its unhandled-rejection listener log and set a failing exit code. The server registers that listener twice, and one copy can't see the request. "Before 11.1.8 that branch returned silently." After it, every failed promise during a request was logged twice, and "any later graceful exit reports failure". The silent branch had been hiding a duplicate listener. In tRPC, a helper wrapped every error in its own class and kept the original as `cause`, just as `preserve-caught-error` asks. Next.js signals dynamic pages by throwing an error with a `digest`, and the wrapper ended up "hiding the `digest`, so `next build` failed". The fix rethrows those errors untouched.
- **Rule verdict:** neither, for both.
- **Caveat:** Two cases, found by following links from other entries. A search of all 12 projects for `"previously swallowed"` in the body (24 Dec 2026) matched seven pull requests: three in Astro, two in VS Code, one each in Vite and Next.js. None describes a regression.
- **For the post:** Good balance for the advice. When a catch goes, look for what it was covering. And a cause doesn't help when the caller reads the error itself (see 6.9).
- **Text:** `scratchpad/swe-lit/C/gh/astro-18624.json`, `scratchpad/swe-lit/C/gh/astro-18636.json`, `scratchpad/swe-lit/C/gh/trpc-8100.json`, `scratchpad/swe-lit/C/text/trpc-entryerror-before.txt`

### 4.18 Tally: of 16 corpus cases, the two rules would have reported four. My check (Oxlint 1.98.0, 24 Dec 2026)

- **What it says:** The 16 cases are those in 4.11 to 4.15 and the tRPC case in 4.17, which come from eight of the 12 corpus projects. Fifteen have a merged fix; Excalidraw's is open. The four in 4.16 are left out, since swallowing was right or defensible there.

  | Case | What dropped the error | `no-empty` | `preserve-caught-error` | Another rule |
  | --- | --- | --- | --- | --- |
  | astro #18910, file loader | catch that logs and returns | no | no |  |
  | astro #18353, glob loader | catch that logs | no | no |  |
  | astro #18335, port in use | silent rejection listener | no | no |  |
  | astro #17049, prerender | no handler | no | no |  |
  | astro #18672, false install prompt | catch that prompts | no | no |  |
  | vite #5816, Sass not found | new error, no cause | no | **yes** |  |
  | next.js #24577, failed to load | new error, no cause | no | **yes** |  |
  | vite #4426, Firebase | comment and `continue` | no | no |  |
  | trpc #7891, reconnect | catch that retries | no | no |  |
  | trpc #4219, thrown object | conversion helper | no | no |  |
  | trpc #8100, digest | wrapper with a cause | no | no |  |
  | supabase #44950, foreign row | empty catch, missing `await` | **yes** | no |  |
  | vscode #319806, breakpoints | five empty catches | **yes** | no |  |
  | vscode #182693, commands | second argument to `then` | no | no |  |
  | react-spectrum #10783, animation | empty rejection handler | no | no | `no-empty-function` |
  | excalidraw #12762, delta | `return` in `finally` | no | no | `no-unsafe-finally` |
  | **Total of 16** |  | **2** | **2** | **2** |

  The other 10 are reported by none of the five rules run (`no-empty`, `preserve-caught-error`, `no-empty-function`, `no-unsafe-finally`, `no-useless-catch`). Of the three catch blocks in the npm advisories (4.4, 4.5, 4.6), none is reported either.

- **Method:** Read-only `gh api search/issues` on 24 Dec 2026, one query per project for `swallow` in the title or body, plus `empty catch` (title or body), `original error` (title), and `silently error` (title). For `swallow` the totals were zod 15, hono 8, trpc 23, vite 36, astro 52, excalidraw 21, next.js 133, vscode 340, shadcn/ui 17, radix 7, react-spectrum 18 and supabase 44. I read the titles of the 60 most relevant per project, opened the ones about errors (many are about key presses or clicks), and kept those where the report or fix says an error was lost and the code can be followed. #17049 and #4219 were read from the diff, not linted.
- **Caveat:** This is not a rate. The search finds bugs whose authors used the word swallow or silent. A project that already runs `no-empty` won't have many of the kind that rule catches, and people report a lost error only once they find it. I found nothing usable for shadcn/ui or Radix, and left out Zod and Hono because nothing I opened there fit.
- **For the post:** Say four of the 16 followed here, never a quarter of all swallowed errors. The shape matters more than the share: a catch that logs, a fallback, a retry, a listener.
- **Text:** `scratchpad/swe-lit/C/check/cases-oxlint.txt`, `scratchpad/swe-lit/C/check/cases/SOURCES.tsv`

---

## 5. The rules

Rule sources were read at the installed versions: ESLint `v10.17.0` (`2ff7a2c2`), eslint-plugin-unicorn `v81.0.2`, typescript-eslint `v8.75.0`, Oxlint 1.98.0 (tag `oxlint_v1.98.0`), Biome 2.6.11 (tag `@biomejs/biome@2.6.11`) and `@interfere/landmines` 0.4.0, on 24 Dec 2026. Local runs are marked **My check (local run)**; each ran one rule, or the named pair, on small files in `scratchpad/swe-lit/D/check/`, with no preset.

### no-empty and the comment

### 5.1 The empty-block check is older than ESLint: JSLint had it by 2010, and both JSLint and JSHint left empty `catch` blocks alone. JSHint made it optional because no study showed empty blocks break code. VERIFIED (JSLint first commit `ca120a73` and master `eb4b87f7`, JSHint 2.13.6 source, JSCS 3.0.7 source, Wayback copies of JSLint)

- **Citation:** Douglas Crockford, `fulljslint.js` in the first commit of the JSLint repository, 12 Nov 2010, https://github.com/jslint-org/jslint/blob/ca120a731db548c0014320fa0c196edc613536ae/fulljslint.js ; `jslint.mjs` at `eb4b87f7` (4 Dec 2026), https://github.com/jslint-org/jslint/blob/eb4b87f78fb3086a602f121cc147402d45eaffe9/jslint.mjs ; JSHint 2.13.6, `src/options.js` and `src/jshint.js`, https://github.com/jshint/jshint/blob/2.13.6/src/options.js ; JSCS 3.0.7, `lib/rules/disallow-empty-blocks.js`, https://github.com/jscs-dev/node-jscs/blob/v3.0.7/lib/rules/disallow-empty-blocks.js
- **What it says:**
  - JSLint, Nov 2010: a block with no statements gets "Empty block.", but only when the caller passes a flag. The `try`, `catch` and `finally` blocks are parsed with `block(false)`, so an empty `catch` was never reported. The message isn't in the Wayback copies dated 2006-03-27, 2007-06-23 or 2009-10-04, so it arrived between October 2009 and November 2010.
  - JSLint today reports an empty `catch` only when the parameter has a name other than `ignore`. Its comment reads `"ignore"    No warning on an empty block '{}'.` `catch {}` and `catch (ignore) {}` both pass; `catch (e) {}` gets "Empty block."
  - JSHint's `noempty` option (W035, "Empty block.") says "JSLint was" "originally warning for all empty blocks and we simply made it optional." and "There were no studies reporting that empty blocks in JavaScript break" "your code in any way." Its `catch` is also parsed with `block(context, false)`, so `noempty` never reports an empty `catch`.
  - JSCS's `disallowEmptyBlocks`: "Disallows empty blocks (except for catch blocks)." An `allExcept: ['comments']` option makes "blocks containing only comments are not considered empty".
- **Caveat:** the claim that JSLint warned for "all" empty blocks is JSHint's; the 2010 source already exempted `try`, `catch` and `finally`.
- **For the post:** three linters before ESLint decided that an empty `catch` was normal JavaScript. JSLint's present rule is a name-based escape, like PMD's (5.27), and it treats a missing parameter as a sign of intent.
- **Text:** `scratchpad/swe-lit/D/text/jslint-first-commit.txt`, `scratchpad/swe-lit/D/text/jslint-master.txt`, `scratchpad/swe-lit/D/text/jshint-options.txt`, `scratchpad/swe-lit/D/text/jshint-src.txt`, `scratchpad/swe-lit/D/text/jshint-messages.txt`, `scratchpad/swe-lit/D/text/jscs-disallowEmptyBlocks.txt`, `scratchpad/swe-lit/D/text/jslint-wayback-2002.txt`, `scratchpad/swe-lit/D/text/jslint-wayback-2007.txt`, `scratchpad/swe-lit/D/text/jslint-wayback-2008.txt`

### 5.2 ESLint's `no-empty` was one of its first rules (30 June 2013). From January 2014 it exempted empty `catch` blocks on purpose, because the syntax demands a block. VERIFIED (commits, issues #513 and #514)

- **Citation:** Nicholas C. Zakas, _Added more rules_, eslint/eslint commit `ebd17dbf` (30 Jun 2013), https://github.com/eslint/eslint/commit/ebd17dbff9 ; Michael Ficarra, _no-empty incorrectly flags try/catch/finally bodies_, issue #514 (14 Jan 2014), https://github.com/eslint/eslint/issues/514 ; Nicholas C. Zakas, _Allow empty catch/finally blocks (fixes #514) and update documentation (fixes #513)_, commit `73722895` (15 Jan 2014, released in v0.3.0), https://github.com/eslint/eslint/commit/737228956d
- **What it says:**
  - The first version is one check: `if (node.body.length === 0)`, message "Empty block statement."
  - #514 argued that in a `try`, "the syntactically required braces will parse as an empty block." and offered a narrower idea: "We might want to consider only allowing empty `catch` bodies".
  - The new docs said why the rule exists: empty statements "usually occur due to refactoring that wasn't completed". They also defended the exemption: "it is common to have empty statements when execution should continue regardless of error."
- **For the post:** the stated reason was always unfinished code, not lost errors. That reason is still the first sentence of the docs at `v10.17.0` (5.5).
- **Text:** `scratchpad/swe-lit/D/gh/eslint-commit-ebd17dbff9.json`, `scratchpad/swe-lit/D/gh/eslint-514.json`, `scratchpad/swe-lit/D/gh/eslint-commit-737228956d.json`, `scratchpad/swe-lit/D/text/eslint-changelog.txt`

### 5.3 In March 2015 ESLint started reporting empty `catch` blocks, and the comment came with it as the way out: first only the word `empty`, two weeks later any comment at all. VERIFIED (issues #1841, #2187 and #2188 in full, commits, changelog)

- **Citation:** bedney, _Option to have no-empty rule flag empty 'catch' blocks_, issue #1841 (16 Feb 2015), https://github.com/eslint/eslint/issues/1841 ; Dieter Oberkofler, _Breaking: rule no-empty also checking for empty catch blocks. (fixes #1841)_, commit `550bbe19` (v0.18.0, 28 Mar 2015), https://github.com/eslint/eslint/commit/550bbe1929 ; Jordan Harband (ljharb), _`no-empty` rule should allow empty blocks with any single comment_, issue #2188 (30 Mar 2015), https://github.com/eslint/eslint/issues/2188 ; Gyandeep Singh, _Fix: `no-empty` rule should allow any comments (fixes #2188)_, commit `1ba5da33` (v0.19.0, 11 Apr 2015), https://github.com/eslint/eslint/commit/1ba5da336d ; ljharb, _Provide `no-empty` option that allows empty `catch` blocks._, issue #2187, https://github.com/eslint/eslint/issues/2187
- **What it says:**
  - #1841 asked for an option: prototypes use an empty `catch` "because they're not interested in the error", but in production "you want to make sure that there is indeed error handling code".
  - The comment was Brandon Mills's idea (btmills, 6 Mar 2015): "Could requiring a comment like `// Intentionally empty` in empty blocks suffice for exceptions?" Zakas: "Ooh, that's a good idea. Maybe nice and short `// empty` would do it?" The final design: no blocks are ignored by default "but you can explicitly opt-out for a specific block by using a comment."
  - v0.18.0 accepted only a comment whose trimmed text was exactly `empty`. The docs said so: "if it contains a comment line with only the word `empty`."
  - Two days after that release, #2188: "shouldn't _any_ comment in an empty catch block be sufficient?" Zakas agreed the same day: "An empty block with one or more comments is a clear indicator" "that the emptiness is intentional."
  - The fix's own tests accept a bare `/**/`, an empty `//` and `// hi i am off no use`. In #2187 ljharb asked "would `/**/` work, or does the comment have to have content?" Zakas: "With #2193 that comment will work."
  - Zakas on why the rule changed at all: "it's easy to miss empty `catch` blocks that weren't intended to be empty."
- **Caveat:** the reason given is about intent, not about explaining the reason for ignoring the error. Nobody in the three threads proposed checking what the comment says once the magic word was dropped.
- **For the post:** the direct answer to why a comment passes. It's a mark of intent by design, and the code has treated an empty comment as a mark of intent since April 2015.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-1841.json`, `scratchpad/swe-lit/D/gh/eslint-1841-comments.json`, `scratchpad/swe-lit/D/gh/eslint-2187.json`, `scratchpad/swe-lit/D/gh/eslint-2187-comments.json`, `scratchpad/swe-lit/D/gh/eslint-2188.json`, `scratchpad/swe-lit/D/gh/eslint-2188-comments.json`, `scratchpad/swe-lit/D/gh/eslint-commit-550bbe1929.json`, `scratchpad/swe-lit/D/gh/eslint-commit-1ba5da336d.json`, `scratchpad/swe-lit/D/text/eslint-changelog.txt`

### 5.4 `allowEmptyCatch` (April 2016) was added for people moving from JSCS, over a maintainer's objection that empty catches "squash original causes of errors". VERIFIED (issues #2808 and #5800, changelog)

- **Citation:** Sindre Sorhus, _Ignore `catch` block in the `no-empty` rule_, issue #2808 (20 Jun 2015), https://github.com/eslint/eslint/issues/2808 ; Kai Cataldo, _Add `ignore-catch` option to `no-empty`_, issue #5800 (6 Apr 2016), https://github.com/eslint/eslint/issues/5800 ; commit `b0e6bc4d`, released in v2.8.0 (15 Apr 2016)
- **What it says:**
  - Sorhus, whose plugin later added `prefer-optional-catch-binding` (5.12), asked for the exemption first: a comment there "feels like an unuseful reiteration of the obvious." Zakas closed it the same day: without the comment "people were missing empty catches that should not have been empty". Ilya Volodin gave a model comment: "I want application to not crush, but don't care about the message".
  - #5800 asked for "the same behavior as the corresponding JSCS rule". Gyandeep Singh: "if you are leaving a catch block empty then you should describe why (IMO)." Cataldo: "since empty `catch` blocks are a legitimate use case", users shouldn't "be forced into writing a comment."
  - Toru Nagashima (mysticatea): "empty catch blocks are hateful bad practice. It would squash original causes of errors".
  - Zakas accepted it for migration: "Compatibility with JSCS is important for people who are coming over". The default stayed `false`.
- **For the post:** the maintainers disagreed about whether an ignored error needs a reason in writing, and the option leaves that to each project.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-2808.json`, `scratchpad/swe-lit/D/gh/eslint-2808-comments.json`, `scratchpad/swe-lit/D/gh/eslint-5800.json`, `scratchpad/swe-lit/D/gh/eslint-5800-comments.json`, `scratchpad/swe-lit/D/text/eslint-changelog.txt`

### 5.5 Since November 2022 ESLint offers to write the comment for you: a suggestion that inserts `/* empty */`. The request was about a `while` loop; `catch` never came up. VERIFIED (source and docs at `v10.17.0`, issue #15899, PRs #16096 and #16470)

- **Citation:** Amaresh S M, _Rule Change: no-empty suggest to add comments inside empty blocks_, issue #15899 (20 May 2022), https://github.com/eslint/eslint/issues/15899 ; Nitin Kumar, _feat: no-empty suggest to add comment in empty BlockStatement_, PR #16470 (merged 2 Nov 2022, v8.27.0), https://github.com/eslint/eslint/pull/16470 ; `lib/rules/no-empty.js` and `docs/src/rules/no-empty.md` at `v10.17.0`
- **What it says:**
  - The issue's example is `while(foo()) {}`. Milos Djermanovic widened it to every block, because the rule "allows block statements with a comment inside regardless of the context". The proposal was for a suggestion from the start, and nobody argued for or against an automatic fix.
  - Messages: "Empty {{type}} statement." and, for the suggestion, "Add comment inside empty {{type}} statement." with `type` set to `block` or `switch`. The inserted text is always `/* empty */`.
  - Docs, first line: "Empty block statements, while not technically errors," "usually occur due to refactoring that wasn't completed." The comment rule is documented with `catch` as the example: "to indicate that execution should continue regardless of errors".
  - It's in `eslint:recommended`. The only option is `allowEmptyCatch`.
- **Caveat:** the suggestion's comment carries no reason. It satisfies the rule and says less than the author would have to.
- **For the post:** ESLint's own offered edit for a silent `catch` keeps it silent and turns the report off. Contrast `preserve-caught-error`, whose suggestion does the repair (5.6).
- **Text:** `scratchpad/swe-lit/D/src/eslint/no-empty.js`, `scratchpad/swe-lit/D/text/eslint-docs-no-empty.txt`, `scratchpad/swe-lit/D/gh/eslint-15899.json`, `scratchpad/swe-lit/D/gh/eslint-15899-comments.json`, `scratchpad/swe-lit/D/gh/eslint-16470.json`, `scratchpad/swe-lit/D/gh/eslint-16096.json`

### preserve-caught-error

### 5.6 `preserve-caught-error` began as one developer's plugin rule, `no-swallowed-error-cause`, and reached ESLint core in v9.35.0 (5 Sept 2025). It offers a suggestion, not a fix, because the edit changes what the program does. VERIFIED (discussion #19787, issue #19844, PR #19913 and reviews, source and docs at `v10.17.0`)

- **Citation:** Amnish Singh Arora, _A rule to prevent swallowed error causes_, discussion #19787 (28 May 2025), https://github.com/eslint/eslint/discussions/19787 ; the same author, _New Rule: preserve-caught-error_, issue #19844 (12 Jun 2025), https://github.com/eslint/eslint/issues/19844 ; _feat: add `preserve-caught-error` rule_, PR #19913 (4 Jul to 2 Sep 2025), https://github.com/eslint/eslint/pull/19913 ; `lib/rules/preserve-caught-error.js` and docs at `v10.17.0`
- **What it says:**
  - The proposal: "Report any instances of swallowed error cause when re-throwing exceptions." The plugin was `eslint-plugin-error-cause`, written because "we needed this at work". Zakas: "This seems like a worthy best practice to encourage in the community".
  - Francesco Trotta ran the plugin on ESLint's own repository and it "found two problems". During the PR the core rule reported five places there.
  - Suggestion, not fix: Trotta wanted suggestions "to avoid any accidental changes to the program's semantics." Zakas and Djermanovic agreed.
  - The name was Zakas's: `use-error-cause` "may sound like it forces you to use the `cause` option" "of an error, which isn't true."
  - The docs' reason: developers rethrow to add context "but forget to preserve the original error, resulting in lost debugging information."
  - Messages: "There is no `cause` attached to the symptom error being thrown."; for the wrong error, "The symptom error is being thrown with an incorrect `cause`."; for a destructured parameter, "Re-throws cannot preserve the caught error as a part of it" "is being lost due to destructuring."; for shadowing, "The caught error is being attached as `cause`, but is shadowed" "by a closer scoped redeclaration."; and, with the option on, "The caught error is not accessible because the catch clause lacks the error parameter." The suggestion reads "Include the original caught error as the `cause` of the symptom error."
- **For the post:** the reason for not fixing is the program's behaviour, not doubt about the diagnosis.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-D19787.json`, `scratchpad/swe-lit/D/gh/eslint-19844.json`, `scratchpad/swe-lit/D/gh/eslint-19844-comments.json`, `scratchpad/swe-lit/D/gh/eslint-19913.json`, `scratchpad/swe-lit/D/gh/eslint-19913-comments.json`, `scratchpad/swe-lit/D/gh/eslint-19913-review.json`, `scratchpad/swe-lit/D/src/eslint/preserve-caught-error.js`, `scratchpad/swe-lit/D/text/eslint-docs-preserve-caught-error.txt`, `scratchpad/swe-lit/D/text/eslint-changelog.txt`

### 5.7 `requireCatchParameter` exists because the maintainers changed their minds twice about `catch { throw new Error() }`. They settled on "the intent is to throw away the error", so a missing parameter counts as a decision. VERIFIED (issue #19844, PR #19913 review threads)

- **Citation:** issue #19844, comments of 16 to 19 Jun 2025, https://github.com/eslint/eslint/issues/19844#issuecomment-2977096487 , #issuecomment-2985275618 , #issuecomment-2988440768 ; PR #19913 review threads https://github.com/eslint/eslint/pull/19913#discussion_r2219401469 (21 Jul 2025), #discussion_r2200870570 (11 Jul), #discussion_r2222186908 (22 Jul)
- **What it says:**
  - 16 June, Zakas lists `catch { throw new Error("foo"); }` as "valid -- choosing not to look at the thrown error".
  - 18 June, Djermanovic: "If the goal is to preserve caught errors, shouldn't this be invalid?" The author: "Ideally, this should be a violation as well." 19 June, Trotta: "I think yes, this should be an invalid case". Zakas: "you should use an error in `catch` if you're going to throw another error."
  - The first PR (4 July) reported it. On 11 July, about a neighbouring case, Zakas rewrote a `catch (error)` that ignored its error as a bare `catch` and wrote: "In this case, it's clear the intent is to ignore the thrown error."
  - 21 July, Zakas: "Upon thinking about this further, I think this case should be valid" "as it seems like the intent is to throw away the error." "After all, if the rule is `preserve-caught-error`, the error here isn't actually caught." "Maybe we could add an option to allow catching this pattern as well" "if people want?"
  - Trotta, next day: "it's fine if that defaults to `false`." Djermanovic: "Sounds good to me." It was first called `disallowUncaughtErrors`; Zakas asked for the present name because of "the double negative."
  - A suggestion that adds the parameter was written and then dropped, because it "creates a new unused variable".
- **Caveat:** nobody in the issue or the PR mentions `unicorn/prefer-optional-catch-binding`, or that a tool rather than a person might have removed the parameter. I searched the saved threads for `optional`, `binding` and `unicorn`.
- **For the post:** this is the assumption the fixer conflict breaks (5.9). The default reads a missing parameter as a person's choice. After an autofix it's a machine's.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-19844-comments.json`, `scratchpad/swe-lit/D/gh/eslint-19913-review.json`, `scratchpad/swe-lit/D/gh/eslint-19913-comments.json`

### 5.8 ESLint's `preserve-caught-error` has been recommended since v10.0.0, but it only looks at `throw` with a built-in error class. A custom `class ConfigError extends Error` passes unless you name it, because the rule can't know whether the class accepts a `cause`. VERIFIED (PR #19913 reviews, issues #19966 and #20428, PRs #20210 and #21032, docs and source at `v10.17.0`); My check (local run)

- **Citation:** Pixel998, _feat!: update `eslint:recommended` configuration_, PR #20210 (merged 7 Nov 2025, for v10.0.0), https://github.com/eslint/eslint/pull/20210 ; Nicholas C. Zakas, _Update eslint:recommended for v10_, issue #19966, https://github.com/eslint/eslint/issues/19966 ; review threads https://github.com/eslint/eslint/pull/19913#discussion_r2192608593 (Josh Goldberg, 8 Jul 2025), #discussion_r2194024180 (Francesco Trotta, 9 Jul), #discussion_r2195166163 and #discussion_r2195173572 (Zakas, 9 Jul) ; Nathan Leung (nathanhleung), _Rule Change: Allow `preserve-caught-error` rule to apply to custom error classes_, issue #20428 (9 Jan 2026), https://github.com/eslint/eslint/issues/20428 ; sethamus, PR #21032 (merged 9 Jul 2026, v10.7.0), https://github.com/eslint/eslint/pull/21032
- **What it says:**
  - Recommended: Pixel998 proposed it for v10 as "broadly applicable and reflects a best practice". It's in `eslint:recommended` beside `no-empty`, `no-unused-vars` and `no-useless-catch`.
  - Why only built-ins: the first PR had a `customErrorTypes` list of names. Goldberg objected that with plain strings "it's easy for users to accidentally use unrelated names". Trotta: "Many custom errors, like Node.js' `AssertionError`, don't provide a way to specify a `cause`". Zakas: "Let's remove it for now. We can always revisit later." and "let's keep it simple and just error for the built-in error types."
  - A year later `errorClassNames` was added. Docs: "By default, this rule checks only the built-in `Error` types". Each class has to be listed by name, with `argumentPosition` when the options aren't the second argument.
  - It doesn't report: a `catch` that throws nothing (the docs list one that only calls `console.error` as correct); a `throw` inside a nested function; `Promise.reject(new Error())`; `.catch(() => { throw new Error() })`, because, in Zakas's words, "you'd need type information to tell if an object was really a promise"; options passed as a variable or a spread; a bare `catch`, unless `requireCatchParameter` is on.
  - The docs' own exception: the original error may be left out on purpose, "to avoid exposing internal details or to log the original error separately".
- **My check (local run):** the same file, each rule alone. `throw new ConfigError("...")` in a `catch (error)`, with `ConfigError extends Error`: ESLint 10.17.0 silent by default and reports with `errorClassNames: ["ConfigError"]`; Oxlint 1.98.0 silent, and its rule has no such option; Biome 2.6.11 `useErrorCause` reports it. All three report `throw new Error("...")`, and none reports `return Promise.reject(new Error("..."))`. With `requireCatchParameter: true`, ESLint reports a bare `catch` that throws a new error and not one that returns `null`.
- **Caveat:** the docs say `requireCatchParameter` "mandates for all the catch blocks to have a caught error parameter". The code doesn't do that; see the last line of the check. Oxlint once followed the docs and changed to match the code in 1.96.0 (5.11).
- **For the post:** a codebase that throws its own error classes gets little from the ESLint rule by default, and Oxlint's can't be told about them. Biome made the opposite choice (5.17).
- **Text:** `scratchpad/swe-lit/D/gh/eslint-20210.json`, `scratchpad/swe-lit/D/gh/eslint-19966.json`, `scratchpad/swe-lit/D/gh/eslint-19966-comments.json`, `scratchpad/swe-lit/D/gh/eslint-19913-review.json`, `scratchpad/swe-lit/D/gh/eslint-19844-comments.json`, `scratchpad/swe-lit/D/gh/eslint-20428.json`, `scratchpad/swe-lit/D/gh/eslint-20428-comments.json`, `scratchpad/swe-lit/D/gh/eslint-21032.json`, `scratchpad/swe-lit/D/text/eslint-docs-preserve-caught-error.txt`, `scratchpad/swe-lit/D/src/eslint/preserve-caught-error.js`, `scratchpad/swe-lit/D/text/eslint-js-recommended.txt`, `scratchpad/swe-lit/D/check/custom/results.txt`

### The fixer conflict

### 5.9 The conflict is known in one tracker, and only half of it. Oxc fixed the version that produced broken code (issue #26682, Oxlint 1.84.0), and what's left is the outcome where the error is dropped. Nobody there, or in ESLint's, unicorn's or Biome's tracker, reports that the error is then lost with nothing reporting it. VERIFIED (issue, PR and reviews in full; search log); My check (local run)

- **Citation:** ajitzero, _linter: eslint/preserve-caught-error conflicts with unicorn/prefer-optional-catch-binding_, oxc-project/oxc issue #26682 (15 Sep 2026, Oxlint 1.82.0, closed 17 Sep), https://github.com/oxc-project/oxc/issues/26682 ; Cameron (camc314), _fix(linter/eslint/preserve-caught-error): prevent conflicting fixes with prefer-optional-catch-binding_, PR #26726 (merged 17 Sep 2026, commit `62a2bb29`, Oxlint 1.84.0), https://github.com/oxc-project/oxc/pull/26726
- **What it says:**
  - The report: with both rules on, `--fix` turned `catch (error) { throw new Error('Some message') }` into a bare `catch` that throws with `{ cause: error }`, so the file referred to a variable that no longer existed.
  - What the reporter wanted was the cause kept: "Then, naturally, since `error` is being used," the other rule "will not identify it or autofix it." and "I would prefer this order of dependence to be built in". The issue swaps the two rules' names in places, but the wish is clear. The workaround offered is two configs and two runs.
  - The maintainer's answer: "The behaviour is changing to that either one or the other" rule's fix gets applied, and "We can't know which lint rule should have preference".
  - The PR states the new result: the code "now becomes `catch { throw new Error('message'); }`" "instead of adding a dangling `cause: error` reference." The tests assert that output. Neither the issue nor the PR says that the original error is now thrown away, or that no rule reports the result.
  - Before 1.84.0 the pair of fixes broke the build or threw a `ReferenceError`, which someone would notice. Since 1.84.0 the output is valid code with less information in it.
- **Searches (24 Dec 2026, logged in `scratchpad/swe-lit/D/check/searches.txt`, issues, PRs and discussions, open and closed):** `repo:eslint/eslint` with `preserve-caught-error` plus `unicorn`, plus `"optional catch"`, and `requireCatchParameter`; `"catch binding" cause`; `repo:sindresorhus/eslint-plugin-unicorn` with `preserve-caught-error`, `"optional catch" cause`, `"optional catch binding" swallow`, and `prefer-optional-catch-binding` in titles (6 hits, all about its own output); `repo:oxc-project/oxc` with both names (15 hits, read by title and the relevant ones in full); `repo:biomejs/biome` with `noUselessCatchBinding useErrorCause` (15 hits, config dumps in unrelated issues, judged from titles); and all of GitHub for `"preserve-caught-error" "prefer-optional-catch-binding"` (147 hits, mostly dependency-update PRs quoting the 1.84.0 changelog). Eight discussion searches returned one unrelated thread between them.
- **Related, not the same:** oxc #27229 (30 Sep 2026, by the same reporter, closed as a duplicate of #16118) about `no-unused-vars` still printing after the binding was removed; #30939 (7 Dec 2026) about Oxlint's `no-unused-vars` deleting catch parameters that are used; #31307 and #31314 (14 Dec 2026, both open) about `prefer-optional-catch-binding` deleting destructured parameters and comments. Runs with Ultracite's own presets are in 8.8.
- **My check (local run):** one file, both rules, nothing else. ESLint 10.17.0 with unicorn 81.0.2 reports two errors; after `--fix` the parameter is gone, nothing is reported and the exit code is 0. With `requireCatchParameter: true` the fixed file still fails, with the missing-parameter message. Oxlint 1.98.0 `--fix` writes the same bare `catch` and prints the missing-cause report once, with exit code 1; a second run is clean with exit code 0. With the option on, the second run reports the missing parameter.
- **Caveat:** that nobody reports it is what these searches found, not proof. GitHub's search misses text in review threads.
- **For the post:** say that the crash was reported and fixed, credit the reporter and the fix, and say what the fix left. On ESLint the outcome is quieter, because one run of `--fix` removes both reports and exits 0. I found nobody describing that. `requireCatchParameter` is the setting that brings the report back.
- **Text:** `scratchpad/swe-lit/D/gh/oxc-26682.json`, `scratchpad/swe-lit/D/gh/oxc-26682-comments.json`, `scratchpad/swe-lit/D/gh/oxc-26726.json`, `scratchpad/swe-lit/D/gh/oxc-26726-review.json`, `scratchpad/swe-lit/D/gh/oxc-commit-26726.json`, `scratchpad/swe-lit/D/gh/oxc-27229.json`, `scratchpad/swe-lit/D/gh/oxc-30939.json`, `scratchpad/swe-lit/D/gh/oxc-31307.json`, `scratchpad/swe-lit/D/gh/oxc-31314.json`, `scratchpad/swe-lit/D/text/oxc-changelog-linter.txt`, `scratchpad/swe-lit/D/check/custom/pair-results.txt`

### 5.10 In Oxlint the deletion always wins, and the source shows why: fixes are sorted by position, the first is applied, and any fix that overlaps it is skipped. The parenthesis comes before the parameter's name. VERIFIED (source at `oxlint_v1.98.0`)

- **Citation:** oxc-project/oxc at tag `oxlint_v1.98.0`: `crates/oxc_linter/src/fixer/mod.rs` (`Fixer::fix`), https://github.com/oxc-project/oxc/blob/oxlint_v1.98.0/crates/oxc_linter/src/fixer/mod.rs ; `rules/unicorn/prefer_optional_catch_binding.rs` ; `rules/eslint/preserve_caught_error.rs` ; overlookmotel, _Linter: Apply fixes recursively_, issue #16118 (25 Nov 2025, open), https://github.com/oxc-project/oxc/issues/16118
- **What it says:**
  - Order: `self.messages.sort_unstable_by_key(|m| m.fixes.span())`. A span sorts by start, then by end. A fix is skipped when it starts at or before the end of the last one applied: "Boundary-adjacent fixes" "are considered overlapping to match ESLint's behavior."
  - The deletion's span starts at the first character after `catch` that isn't whitespace, which is the `(`, and ends at the `{` of the body.
  - The cause fix is a list of edits merged into one span. Since #26726 the list includes the parameter's own name, unchanged. The comment says: "Keep the catch binding unchanged as part of each fix," "so removing or renaming it" "conflicts with inserting a reference to it (e.g. `prefer-optional-catch-binding`)." So its span starts at the name, at least one character after the `(`.
  - The deletion therefore sorts first and is applied, and the cause fix overlaps it and is skipped. Oxlint makes one pass over a file, so nothing is retried in the same run. On the next run there's no parameter, so with `requireCatchParameter` off neither rule reports anything.
  - overlookmotel on the general case: "When 2 fixes conflict, only 1 is applied." ESLint repeats the lint and fix cycle up to ten times (`MAX_AUTOFIX_PASSES` in `lib/linter/linter.js`); that would not save the error either, since the binding is gone after the first pass.
- **Caveat:** camc314 wrote in #26682 that the order in which rules run is "non-deterministic". That's about which rule reports first. For this pair the sort settles it, whatever order the rules ran in. That's my reading of the source, and the run in 5.9 agrees with it.
- **For the post:** the result isn't a preference anyone argued for. It follows from how spans sort. Even if the cause fix started at the `(` as well, the deletion would still go first, because its span ends sooner.
- **Text:** `scratchpad/swe-lit/D/text/oxc-fixer-mod.txt`, `scratchpad/swe-lit/D/text/oxc-fixer-fix.txt`, `scratchpad/swe-lit/D/text/oxc-runtime.txt`, `scratchpad/swe-lit/D/text/oxc-span.txt`, `scratchpad/swe-lit/D/text/oxc-prefer_optional_catch_binding.txt`, `scratchpad/swe-lit/D/text/oxc-preserve_caught_error.txt`, `scratchpad/swe-lit/D/gh/oxc-16118.json`, `scratchpad/swe-lit/D/gh/oxc-26682-comments.json`, `scratchpad/swe-lit/D/src/eslint/linter.js`

### 5.11 Oxlint's `preserve-caught-error` (1.16.0, Sept 2025) became a plain `--fix` ten days after it merged (PR #14104, Oxlint 1.19.0). ESLint's reason for a suggestion isn't mentioned. VERIFIED (PRs #13748 and #14104 with reviews, changelog, source at `oxlint_v1.98.0`)

- **Citation:** xiaokhkh, PR #13748 (merged 16 Sep 2025, Oxlint 1.16.0), https://github.com/oxc-project/oxc/pull/13748 ; Cam McHenry (camchenry), PR #14104 (merged 26 Sep 2025, Oxlint 1.19.0, 29 Sep 2025), https://github.com/oxc-project/oxc/pull/14104 ; later fixes #18990 (1.44.0), #25775 (1.79.0), #26726 (1.84.0), #30122, #30158 and #30159 (1.96.0, 30 Nov 2026)
- **What it says:**
  - The rule went into the `suspicious` category rather than `correctness`, because "there might be cases where writing code like this is deliberate."
  - The fix PR's text: "I didn't check that the fixing logic is 1:1." It gives no reason for a fix rather than a suggestion, and nobody asked in review.
  - Messages: "There is no cause error attached to this new thrown error.", help "Preserve the original error by using the `cause` property when re-throwing errors."; and, with the option on, "The caught error is not accessible because the catch clause has no error parameter."
  - It reports without fixing when the parameter is destructured, when there's no parameter, and when the call already has more arguments than the constructor uses. It doesn't report when the options are a variable or a spread, when the `throw` is in a nested function or nested `catch`, or when the class isn't a built-in. If several throws share one parameter, one is fixed per run.
  - Until 1.96.0 `requireCatchParameter` reported every bare `catch`, including those that recover. #30119 asked to "match ESLint and allow catches that recover without throwing a replacement error?" and #30122 did.
- **Caveat:** Oxlint's rule has `requireCatchParameter` only; there's no `errorClassNames`.
- **For the post:** the same diagnosis is a suggestion in ESLint, a fix in Oxlint and report-only in Biome. Three teams gave three answers to whether adding a `cause` is safe to do unasked.
- **Text:** `scratchpad/swe-lit/D/gh/oxc-13748.json`, `scratchpad/swe-lit/D/gh/oxc-13748-comments.json`, `scratchpad/swe-lit/D/gh/oxc-13748-review.json`, `scratchpad/swe-lit/D/gh/oxc-14104.json`, `scratchpad/swe-lit/D/gh/oxc-14104-comments.json`, `scratchpad/swe-lit/D/gh/oxc-30119.json`, `scratchpad/swe-lit/D/gh/oxc-30122.json`, `scratchpad/swe-lit/D/text/oxc-preserve_caught_error.txt`, `scratchpad/swe-lit/D/text/oxc-changelog-linter.txt`

### Unused catch parameters

### 5.12 `unicorn/prefer-optional-catch-binding` (May 2020) exists for tidiness, and came to the plugin after ESLint had turned down both the rule and the autofix. VERIFIED (issue #670, PR #671, docs and source at `v81.0.2`, ESLint issue #10434)

- **Citation:** Toru Nagashima (mysticatea), _Rule proposal: prefer-optional-catch-binding_, eslint/eslint issue #10434 (2 Jun 2018, closed automatically 11 Dec 2018), https://github.com/eslint/eslint/issues/10434 ; fisker, sindresorhus/eslint-plugin-unicorn issue #670 (8 Apr 2020), https://github.com/sindresorhus/eslint-plugin-unicorn/issues/670 and PR #671 (merged 1 May 2020), https://github.com/sindresorhus/eslint-plugin-unicorn/pull/671 ; `docs/rules/prefer-optional-catch-binding.md` and `rules/prefer-optional-catch-binding.js` at `v81.0.2`
- **What it says:**
  - Nagashima's case in 2018: "It makes more readable to remove unused variables." and "The autofix is useful."
  - fisker's request to unicorn links two refusals: that issue, and one for the autofix (5.13). Sindre Sorhus's whole reply is "Accepted".
  - Docs today: omitting the parameter "is cleaner and makes it clear that the error is not being used." The rule is in the `recommended` and `unopinionated` configs, and its fix runs with `--fix`.
  - Message: "Remove unused catch binding `{{name}}`." It skips destructured parameters and any body with a direct `eval`. It doesn't look at what the body does, so a `catch` that throws a new error is treated like one that carries on.
  - Unicorn had its own `prefer-error-cause` proposal (fisker, issue #1342, 6 Jun 2021). Its first failing example is a bare `catch` that throws a new error, the case ESLint allows by default. It was closed on 7 Sep 2025 because of ESLint's rule, and nobody compared the two defaults.
- **Caveat:** no comment in #670, #671 or #10434 mentions swallowed errors or a replacement error.
- **For the post:** the docs' two "ignore" examples are right for code that recovers. The rule has no way to tell that from code that throws.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-10434.json`, `scratchpad/swe-lit/D/gh/eslint-10434-comments.json`, `scratchpad/swe-lit/D/gh/uni-670.json`, `scratchpad/swe-lit/D/gh/uni-670-comments.json`, `scratchpad/swe-lit/D/gh/uni-671.json`, `scratchpad/swe-lit/D/gh/uni-671-comments.json`, `scratchpad/swe-lit/D/gh/uni-1342.json`, `scratchpad/swe-lit/D/gh/uni-1342-comments.json`, `scratchpad/swe-lit/D/text/uni-docs-prefer-optional-catch-binding.txt`, `scratchpad/swe-lit/D/src/unicorn/prefer-optional-catch-binding.js`

### 5.13 ESLint refused this autofix in 2019 for the reason it goes wrong: deleting an unused variable "might end up just concealing the bug". VERIFIED (ESLint issues #10264 and #11640 in full)

- **Citation:** Teddy Katz (not-an-aardvark), comment on _Autofix for no-unused-vars "caughtErrors: all"_, eslint/eslint issue #11640 (22 Apr 2019), https://github.com/eslint/eslint/issues/11640#issuecomment-485515278 ; Colin Ihrig (cjihrig), _Proposal: no-optional-catch-binding rule_, issue #10264 (26 Apr 2018, closed 28 May 2020), https://github.com/eslint/eslint/issues/10264
- **What it says:**
  - #11640 asked ESLint to remove unused catch bindings itself. Katz: "We generally only autofix a rule when we're sure of what the user" "intended to do. With `no-unused-vars`, sometimes an unused variable indicates that the" "user has a bug in their code because they meant to use the variable."
  - "So if we 'fix' the problem by deleting the variable, we might end up" "just concealing the bug because the problem will no longer be brought to" "the user's attention."
  - The same maintainer said it in #10264 a year before: "It's also not clear to me that a user would expect an autofixer" "to remove their catch binding."
  - #10264 was the opposite proposal: a rule to ban the bare `catch`, because "Generally, errors should not be ignored." Jordan Harband's answer was that "choosing to omit the catch binding is explicit developer intent to ignore it." ESLint added neither rule.
- **For the post:** the clearest statement of the problem predates both rules in the pair. Harband's sentence and Katz's can't both hold once a tool does the omitting: the bare `catch` is evidence of intent only if a person wrote it.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-11640.json`, `scratchpad/swe-lit/D/gh/eslint-11640-comments.json`, `scratchpad/swe-lit/D/gh/eslint-10264.json`, `scratchpad/swe-lit/D/gh/eslint-10264-comments.json`

### 5.14 `no-unused-vars` reports an unused `catch (error)` by default since ESLint v9 (April 2024). The reason given was that the syntax now allows leaving it out. Nobody in the thread mentions lost errors, and deleting the name satisfies the rule. VERIFIED (issues #3837 and #17974, PR #18043, docs at `v10.17.0`)

- **Citation:** SpadeAceman, issue #3837 (17 Sep 2015), option added in v2.5.0, https://github.com/eslint/eslint/issues/3837 ; Josh Goldberg, _Rule Change: Change default for no-unused-var's caughtErrors option to "all"_, issue #17974 (8 Jan 2024), https://github.com/eslint/eslint/issues/17974 ; PR #18043 (merged 1 Feb 2024, v9.0.0), https://github.com/eslint/eslint/pull/18043 ; `docs/src/rules/no-unused-vars.md` at `v10.17.0`
- **What it says:**
  - Goldberg's case is runtime support: "compatibility with older runtimes is no longer a blocker for this issue?" Francesco Trotta: with the current syntax "there is no need for dummy variables bound to a `catch` clause".
  - Milos Djermanovic objected for projects that target old engines. Zakas: it "doesn't have any negative side effects". The TSC agreed on 25 January 2024.
  - A search of both threads for `swallow`, `lost`, `hide`, `bug` and `debug` finds nothing.
  - Docs: `all` is "all named arguments must be used." `caughtErrorsIgnorePattern` has no default; the docs' example pattern is `^ignore`, with `catch (ignoreErr)` as correct code that logs only a fixed string.
  - `research/bibliography/dead-code.md` 1.3 quotes the migration guide, whose advice is to delete the unused caught errors.
- **Caveat:** `_error` passes only if the project sets a pattern. Oxlint and Biome let names starting with `_` through by default (dead-code 1.3).
- **For the post:** a second rule, on by default nearly everywhere, that asks for the parameter to be used or removed. It's easier to remove, and then `no-empty`'s comment and `preserve-caught-error`'s default both accept what's left.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-3837.json`, `scratchpad/swe-lit/D/gh/eslint-17974.json`, `scratchpad/swe-lit/D/gh/eslint-17974-comments.json`, `scratchpad/swe-lit/D/gh/eslint-18043.json`, `scratchpad/swe-lit/D/text/eslint-docs-no-unused-vars.txt`

### 5.15 `no-useless-catch` (ESLint v5.11.0, Dec 2018) reports only `catch (e) { throw e; }`. It's about clutter, not safety, and it has no fix yet. VERIFIED (issue #11174, PR #11198, issue #19931, PR #19952, docs and source at `v10.17.0`)

- **Citation:** Val Grasley (val-grasley), _Make no-useless-catch a core rule_, issue #11174 (9 Dec 2018), https://github.com/eslint/eslint/issues/11174 ; PR #11198 (merged 23 Dec 2018), https://github.com/eslint/eslint/pull/11198 ; Nitin Kumar (snitin315), _Support autofix for no-useless-catch_, issue #19931 (11 Jul 2025), https://github.com/eslint/eslint/issues/19931 ; PR #19952, open on 24 Dec 2026, https://github.com/eslint/eslint/pull/19952
- **What it says:**
  - It began as a rule ESLint ran on its own code. The case for core: "it just adds unnecessary clutter and complexity to your source code."
  - The author on a fix: "I don't think this is a candidate for the `--fix` option". No reason is given. In July 2025 the team accepted a request for one, and the PR has been open since.
  - Messages: "Unnecessary try/catch wrapper." and "Unnecessary catch clause." It's in `eslint:recommended`.
- **For the post:** this rule and `preserve-caught-error` point at the same `catch` from two sides. A rethrow that adds nothing is noise, and a new error that drops the old one is worse than no `catch` at all. Deleting the wrapper keeps the error.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-11174.json`, `scratchpad/swe-lit/D/gh/eslint-11198.json`, `scratchpad/swe-lit/D/gh/eslint-19931.json`, `scratchpad/swe-lit/D/gh/eslint-19952.json`, `scratchpad/swe-lit/D/src/eslint/no-useless-catch.js`, `scratchpad/swe-lit/D/text/eslint-docs-no-useless-catch.txt`

### 5.16 `.catch(() => {})` is outside `no-empty` altogether. Only `no-empty-function` sees it, a comment satisfies that too, and `no-floating-promises` counts the empty handler as handling. VERIFIED (issue #5161, docs and source at `v10.17.0` and typescript-eslint `v8.75.0`); My check (local run)

- **Citation:** Toru Nagashima (mysticatea), _Rule Proposal: `no-empty-function`_, eslint/eslint issue #5161 (5 Feb 2016, v2.0.0), https://github.com/eslint/eslint/issues/5161 ; `docs/src/rules/no-empty-function.md` at `v10.17.0` ; typescript-eslint `v8.75.0`, `no-empty-function` and `no-floating-promises` docs, https://github.com/typescript-eslint/typescript-eslint/blob/v8.75.0/packages/eslint-plugin/docs/rules/no-floating-promises.mdx
- **What it says:**
  - The rule was proposed because `() => {}` looks like an empty object. Docs: "So writing a clear comment for empty functions is a good practice." and "A function will not be considered a problem if it contains a comment."
  - Since v9.35.0 it also offers to insert `/* empty */`. Its `allow` list can turn whole kinds off, such as `arrowFunctions`.
  - It isn't in `eslint:recommended`. typescript-eslint's version, which adds TypeScript kinds and shares ESLint's messages, is in its `stylistic` config and not in `recommended` or `strict`.
  - `no-floating-promises` accepts a promise handled by "Calling its `.catch()` with one argument" and doesn't look at what the argument does.
- **My check (local run):** on `save().catch(() => {})`, ESLint 10.17.0 `no-empty` and Oxlint 1.98.0 `no-empty` say nothing. ESLint's, typescript-eslint 8.75.0's and Oxlint's `no-empty-function`, and Biome 2.6.11's `noEmptyBlockStatements`, report it. With a comment inside, all four are silent.
- **For the post:** Biome covers both shapes with one rule (5.19). In ESLint and Oxlint a project with `no-empty` alone reports `catch {}` and passes `.catch(() => {})`.
- **Text:** `scratchpad/swe-lit/D/gh/eslint-5161.json`, `scratchpad/swe-lit/D/gh/eslint-20057.json`, `scratchpad/swe-lit/D/text/eslint-docs-no-empty-function.txt`, `scratchpad/swe-lit/D/src/eslint/no-empty-function.js`, `scratchpad/swe-lit/D/src/tseslint/no-empty-function.js`, `scratchpad/swe-lit/D/text/tse-no-empty-function.txt`, `scratchpad/swe-lit/D/text/tse-no-floating-promises.txt`, `scratchpad/swe-lit/D/check/custom/results.txt`

### Biome

### 5.17 Biome's `useErrorCause` takes the stricter answer to both of ESLint's open questions: a bare `catch` that throws is reported by default, and so is any thrown class. VERIFIED (issues #7469 and #10987, PRs #7602, #12587 and #13704, changelog, source at `@biomejs/biome@2.6.11`); My check (local run)

- **Citation:** Carson McManus (dyc3), _Port `preserve-caught-error` from eslint_, biomejs/biome issue #7469 (10 Sep 2025), https://github.com/biomejs/biome/issues/7469 ; Edoh Kodjo (kedevked), _feat: add useErrorCause Rule_, PR #7602 (merged 5 Jan 2026, Biome 2.3.12), https://github.com/biomejs/biome/pull/7602 ; Kristófer Másson (kristoferma), PR #12587 (merged 25 Nov 2026, 2.6.10), https://github.com/biomejs/biome/pull/12587 ; aminya, _feat: add auto fix for error cause_, PR #13704 (10 Dec 2026, open), https://github.com/biomejs/biome/pull/13704 ; `use_error_cause.rs` at the tag
- **What it says:**
  - McManus on ESLint's `requireCatchParameter` being off: "Seems a bit counter productive to me." They then found the reason in ESLint's review (5.7) and quoted it. Biome's option of the same name is `true` by default.
  - They also wrote that the rule "should **not** be recommended by default", because of the exceptions ESLint's docs list. It's in the `style` group and not recommended.
  - Messages: "The original error is not passed to the new `Error` object."; "The original error is discarded because the `catch` clause has no parameter."; "The error is destructured in the `catch` clause."; and "The `cause` property is shadowing the original error from the `catch` clause."
  - Any `throw new X(...)` counts, whatever `X` is. For classes it doesn't know, it looks for the `cause` in the second argument if that's an object and otherwise in the last.
  - There's no fix in 2.6.11. The open PR would add an unsafe one that also puts the parameter back into a bare `catch`. McManus in review: "the upstream rule doesn't synthesize a `catch` binding when one doesn't exist." "I don't think we should do that either."
- **My check (local run):** see 5.8. Biome is the only one of the three that reports `throw new ConfigError("...")` with no configuration, and the only one that reports `catch { throw new Error("...") }` by default.
- **Caveat:** the docs say the option covers a `throw` "inside an empty `catch {}` block". The code means a `catch` without a parameter. And because Biome can't see a class's signature, it will ask for a `cause` from classes that have no way to take one, which is the case Trotta raised at ESLint (5.8).
- **For the post:** Biome's default is the one that catches what the deletion leaves behind. If the binding is removed first, `useErrorCause` still reports the `throw`.
- **Text:** `scratchpad/swe-lit/D/gh/bio-7469.json`, `scratchpad/swe-lit/D/gh/bio-7469-comments.json`, `scratchpad/swe-lit/D/gh/bio-7602.json`, `scratchpad/swe-lit/D/gh/bio-10987.json`, `scratchpad/swe-lit/D/gh/bio-12587.json`, `scratchpad/swe-lit/D/gh/bio-13704.json`, `scratchpad/swe-lit/D/gh/bio-13704-review.json`, `scratchpad/swe-lit/D/text/bio-use_error_cause.txt`, `scratchpad/swe-lit/D/text/bio-changelog.txt`, `scratchpad/swe-lit/D/check/custom/results.txt`

### 5.18 Biome marks both of its `catch` deletions unsafe, `noUselessCatchBinding` and `noUselessCatch`. Neither pull request says why. The request for the first asked for an unsafe fix by name. VERIFIED (issue #6476, PRs #7311 and #3174 with reviews, source at `@biomejs/biome@2.6.11`)

- **Citation:** tats-u, _lint/correctness/noUnusedVariables for `catch` clause should suggest removing variable definition as unsafe fix_, biomejs/biome issue #6476 (22 Jun 2025), https://github.com/biomejs/biome/issues/6476 ; Ryuma Asai (ryumasai), _feat(biome_js_analyze): add `noUselessCatchBinding`_, PR #7311 (merged 2 Sep 2025, Biome 2.2.3), https://github.com/biomejs/biome/pull/7311 ; Yusuke Abe (chansuke), PR #3174 (merged 15 Aug 2024), https://github.com/biomejs/biome/pull/3174 ; `no_useless_catch_binding.rs` and `no_useless_catch.rs` at the tag
- **What it says:**
  - The issue title asks for the "unsafe fix". No maintainer comment in the PR discusses safety; the review asks for more tests, with types and comments around the parameter.
  - Docs: "Omitting an unused parameter makes it clear that the error is intentionally ignored." Message: `This catch binding is unused.`, note "Since ECMAScript 2019, catch bindings are optional; you can omit the" "catch binding if you don't need it."
  - It isn't recommended, its severity is information, and it also removes destructured parameters when none of their names is used.
  - `noUselessCatch` is recommended, also at information, and does what ESLint's rule only reports: it removes the `catch`, or the whole wrapper, as an unsafe fix.
- **Caveat:** I searched the issue, the PR, its comments and its review for `unsafe`, looking for the reason, and found only the title and a bot's summary.
- **For the post:** in Biome `--write` alone doesn't delete the parameter; `--unsafe` does. The two linters that delete it without asking are ESLint with unicorn, and Oxlint. Don't quote a reason for Biome's choice, because there isn't one on record.
- **Text:** `scratchpad/swe-lit/D/gh/bio-6476.json`, `scratchpad/swe-lit/D/gh/bio-7311.json`, `scratchpad/swe-lit/D/gh/bio-7311-comments.json`, `scratchpad/swe-lit/D/gh/bio-7311-review.json`, `scratchpad/swe-lit/D/gh/bio-3174.json`, `scratchpad/swe-lit/D/gh/bio-3174-review.json`, `scratchpad/swe-lit/D/text/bio-no_useless_catch_binding.txt`, `scratchpad/swe-lit/D/text/bio-no_useless_catch.txt`

### 5.19 Biome's `noEmptyBlockStatements` covers `catch {}` and `.catch(() => {})` in one rule, and any comment satisfies it. It's off by default and has no exemption for `catch`. VERIFIED (source at `@biomejs/biome@2.6.11`); My check (local run)

- **Citation:** biomejs/biome, `crates/biome_js_analyze/src/lint/suspicious/no_empty_block_statements.rs` at `@biomejs/biome@2.6.11`, https://github.com/biomejs/biome/blob/%40biomejs/biome%402.6.11/crates/biome_js_analyze/src/lint/suspicious/no_empty_block_statements.rs
- **What it says:** since Biome 1.3.0; the sources listed are ESLint's `no-empty`, `no-empty-static-block` and `no-empty-function`, and typescript-eslint's `no-empty-function`. It returns early if the block has any comment. Message: "Unexpected empty block.", note "Empty blocks are usually the result of an incomplete refactoring." "Remove the empty block or add a comment inside it if it is intentional." There's no fix, and no `allowEmptyCatch`. `recommended: false`.
- **My check (local run):** reports `catch {}`, `.catch(() => {})` and `.catch(function () {})`; silent on both shapes with a comment.
- **For the post:** the reason is again unfinished work, and the way out is again a comment.
- **Text:** `scratchpad/swe-lit/D/text/bio-no_empty_block_statements.txt`, `scratchpad/swe-lit/D/check/custom/results.txt`

### Oxlint's other ports

### 5.20 Oxlint's `no-empty` tells you to add a comment but won't write one for you. Its suggestion deletes empty blocks everywhere except in `catch`, where it does nothing. VERIFIED (PRs #5276, #30413, #30374 and #21347, source at `oxlint_v1.98.0`)

- **Citation:** Cameron (camc314), _feat(linter): add fixer for `no-empty`_, oxc-project/oxc PR #5276 (28 Aug 2024, Oxlint 0.9.1), https://github.com/oxc-project/oxc/pull/5276 ; PR #30413 (28 Nov 2026, 1.96.0), https://github.com/oxc-project/oxc/pull/30413 ; Mikhail Baev (baevm), _feat(linter): implement suggestion for `no-empty-function` rule_, PR #21347 (12 Apr 2026, 1.60.0), https://github.com/oxc-project/oxc/pull/21347 ; rule sources at the tag
- **What it says:**
  - `no-empty` (since 0.0.3, category `restriction`): message "Unexpected empty block statements", help `Remove this block or add a comment inside it`. It has `allowEmptyCatch`. In the source the `CatchClause` case is `fixer.noop()`, so an empty `catch` gets a report and no offered edit. None of the PRs says why. An empty `if`, loop or `finally` gets a deletion, which #30413 narrowed so that it no longer removes live code next to the empty block.
  - `no-empty-function` (since 0.3.3, also `restriction`): help `Consider removing this function or adding logic to it.` The comment isn't mentioned, though it works, and the suggestion "adds `/* empty */` comment inside empty functions", as ESLint's does.
  - `no-useless-catch` (since 0.0.5, category `correctness`, so on by default): "Unnecessary try/catch wrapper", help "Remove the try/catch wrapper, since it does not provide any additional" "error handling or functionality." No fix.
  - `prefer-optional-catch-binding` (since 0.0.17, category `style`): "Prefer omitting the catch binding parameter if it is unused"; the docs' whole reason is "It is unnecessary to bind the error to a variable" "if it is not used." The fix is a plain `--fix` and was added in 0.7.2 (PR #4867).
- **For the post:** none of the edits these linters offer for an empty `catch` handles the error. ESLint offers `/* empty */`, Oxlint offers nothing, and Biome offers nothing.
- **Text:** `scratchpad/swe-lit/D/gh/oxc-5276.json`, `scratchpad/swe-lit/D/gh/oxc-30413.json`, `scratchpad/swe-lit/D/gh/oxc-30374.json`, `scratchpad/swe-lit/D/gh/oxc-21347.json`, `scratchpad/swe-lit/D/gh/oxc-4867.json`, `scratchpad/swe-lit/D/text/oxc-no_empty.txt`, `scratchpad/swe-lit/D/text/oxc-no_empty_function.txt`, `scratchpad/swe-lit/D/text/oxc-no_useless_catch.txt`, `scratchpad/swe-lit/D/text/oxc-prefer_optional_catch_binding.txt`

### Rules about what a handler does

### 5.21 `@interfere/landmines` has the strictest JavaScript rule I found for rejection handlers: `no-silent-catch` doesn't accept a comment. It checks promise chains only, and `await save().catch(() => {})` passes. VERIFIED (README, config files and bundled source of 0.4.0); Vendor (Interfere); My check (local run)

- **Citation:** Interfere, `@interfere/landmines` 0.4.0, `README.md` and `src/rules/no-silent-catch.ts` as bundled in `dist/plugin.mjs`, https://github.com/interfere-inc/landmines ; added in PR #46 (23 Nov 2026)
- **What it says:**
  - README: "Oxlint rules that keep AI-written code honest." and "Coding agents are fast, and they optimise for green checks." The rule stops "A discarded promise with an empty rejection handler" "which makes failures disappear."
  - Message: "Discarded promise with an empty rejection handler: the failure disappears." "Await it, or record the error in the handler (and hand the promise" "to waitUntil where the runtime offers one)."
  - It's in the package's `recommended` and `correctness` configs as an error. It skips test files. A project can keep a count of allowed sites per file, and the rule then complains if the count is higher than what's left.
  - A handler is silent if its body has no statements, or if it's an expression that is `undefined`, `null` or `void 0`. The promise is discarded if nothing uses the chain, with or without `void`.
- **My check (local run):** Oxlint 1.98.0 with this rule alone. Reported: `.catch(() => {})`, the same with a comment inside, `void p.catch(() => null)`, `.catch(() => undefined)`, `.then(ok, () => {})` and `.catch((_error) => {})`. Not reported: `.catch(noop)`, `.catch(() => false)`, a handler that only adds one to a counter, `await p.catch(() => {})`, `return p.catch(() => {})`, and `catch {}`.
- **Caveat:** the rule changed in the repository on 21 Dec 2026 (#84 and #116). I read 0.4.0, the version installed here.
- **For the post:** the only empty-handler rule of those installed here that a comment doesn't satisfy. Its own advice, "Await it", is a way past it: an awaited empty handler loses the error too.
- **Text:** `scratchpad/swe-lit/D/src/landmines/README.md`, `scratchpad/swe-lit/D/src/landmines/plugin.mjs`, `scratchpad/swe-lit/D/check/custom/lm-results.txt`

### 5.22 The promise and callback rules ask whether a handler exists, not what it does. The one that asks for the error to be used is about callbacks, and `if (err) {}` satisfies it. VERIFIED (docs and source: eslint-plugin-promise 7.3.0, eslint-plugin-n 18.6.0, typescript-eslint 8.75.0; issues #7, #128 and #450); My check (local run)

- **Citation:** eslint-plugin-promise `v7.3.0`, `docs/rules/catch-or-return.md`, https://github.com/eslint-community/eslint-plugin-promise/blob/v7.3.0/docs/rules/catch-or-return.md ; Jamund Ferguson (xjamundx), _catch must re-throw_, issue #7 (25 Mar 2016, open), https://github.com/eslint-community/eslint-plugin-promise/issues/7 ; dbkaplun, _Feature: warn for returned promises that swallow errors_, issue #128 (21 May 2018, open) ; kyleliu-code, issue #450 (29 Jan 2024, open), https://github.com/eslint-community/eslint-plugin-promise/issues/450 ; eslint-plugin-n `v18.6.0`, `docs/rules/handle-callback-err.md`, https://github.com/eslint-community/eslint-plugin-n/blob/v18.6.0/docs/rules/handle-callback-err.md
- **What it says:**
  - `promise/catch-or-return` (in `recommended`): "Expected catch() or return". Any call named `catch` passes, with any argument or none. #450 complains that the rule forces "empty catch callback" code: a user writes one "although i don't care about error logic".
  - `n/handle-callback-err` (not recommended): "Expected error to be handled." It reports a function whose first parameter is called `err` and is never referenced. The docs list `function generateError (err) { if (err) {} }` as correct. Renaming the parameter also ends the report.
  - A rule for what a `catch` must do was asked for in 2016. chrisui: "Accidental promise swallowing is a real pain!" The issue is still open.
  - typescript-eslint: `no-floating-promises` accepts any handler (5.16); `use-unknown-in-catch-callback-variable` is about the type of the parameter; `only-throw-error` is about what's thrown. None looks at whether the error is used.
- **My check (local run):** `n/handle-callback-err` reports `load((err, data) => { use(data); })` and `.catch((err) => {})`, and is silent for `if (err) {}`, `(error, data)` and `(_err, data)`. `promise/catch-or-return` is silent for `.catch(() => {})`.
- **For the post:** these are ways to be sure a rejection goes somewhere. They push people who don't care about the error towards an empty handler, which then looks deliberate.
- **Text:** `scratchpad/swe-lit/D/text/promise-catch-or-return.txt`, `scratchpad/swe-lit/D/src/promise/catch-or-return.js`, `scratchpad/swe-lit/D/gh/prom-7.json`, `scratchpad/swe-lit/D/gh/prom-7-comments.json`, `scratchpad/swe-lit/D/gh/prom-128.json`, `scratchpad/swe-lit/D/gh/prom-450.json`, `scratchpad/swe-lit/D/text/n-handle-callback-err.txt`, `scratchpad/swe-lit/D/src/n/handle-callback-err.js`, `scratchpad/swe-lit/D/text/tse-no-floating-promises.txt`, `scratchpad/swe-lit/D/text/tse-use-unknown-in-catch-callback-variable.txt`, `scratchpad/swe-lit/D/check/custom/cb-results.txt`

### 5.23 Projects that want more write their own rule. One counted 1,388 dropped errors in 523 files that `no-empty` couldn't see, because every empty `catch` already had a comment. ANECDOTAL (pull requests and docs, read in full)

- **Citation:** mhaslinsky, _CAI-6265 Lint rejects swallowed errors, with existing sites counted in an allowance file_, trig-point/cairn PR #4 (merged 22 Dec 2026), https://github.com/trig-point/cairn/pull/4 ; PatricioVera42, _Lint rule: a catch without a binding can't throw_, hone issue #71 (2 Oct 2026), https://github.com/PatricioVera42/hone/issues/71 ; sentry-junior[bot] for dcramer, _ref(lint): Enforce preserve-caught-error_, getsentry/junior PR #3440 (14 Nov 2026; Vendor, Sentry), https://github.com/getsentry/junior/pull/3440 ; YashJadhav21, `eslint-plugin-ai-guard`, `docs/rules/no-empty-catch.md`, https://github.com/ai-guard-dev/eslint-plugin-ai-guard/blob/main/docs/rules/no-empty-catch.md
- **What it says:**
  - cairn: of the 1,388, 1,014 are catches with no parameter, 209 are silent rejection handlers and 165 have a parameter whose error isn't kept. ESLint's `no-empty` "finds 0 such sites in scope, because every empty" "parameterless catch in scope holds a comment". Their rule counts a bare `catch` even when it throws: "still counts, because the original cause is lost." An error only tested in an `if` doesn't count as kept. A list of 26 approved calls does, from `console.error` to `report*`.
  - hone: "Throwing there replaces an error the code never looked at." The project wrote `no-throw-in-bare-catch` for the case ESLint and Oxlint allow by default.
  - junior: turned on `preserve-caught-error` because "Dropped causes have hidden root causes in production", and left `requireCatchParameter` off because of about 250 bare `catch` blocks. At the time Oxlint's option reported every bare `catch` (5.11).
  - ai-guard's docs give the reason for not fixing in plain words: a fix that added a comment "would make the finding disappear while the error is still swallowed," "and an AI agent running `--fix` would do exactly that." It accepts a comment unless it starts with `TODO`, `FIXME` or `XXX`.
- **Caveat:** single projects, days or weeks old, and the junior PR was opened by a bot. ai-guard had 21 stars on 24 Dec 2026. Use the cairn count as one project's measurement, not a rate.
- **For the post:** cairn's 0 is the best single illustration of what `no-empty`'s comment rule does over time. The approved-calls list shows how much a rule needs to know about a project before it can say an error was handled.
- **Text:** `scratchpad/swe-lit/D/gh/cairn-4.json`, `scratchpad/swe-lit/D/gh/hone-71.json`, `scratchpad/swe-lit/D/gh/junior-3440.json`, `scratchpad/swe-lit/D/text/aiguard-no-empty-catch.txt`

### 5.24 SonarSource's public page for S2486 says to handle or log a caught exception. The live page is gone; it now redirects to a product page. VERIFIED (Wayback copy of 30 Apr 2025); Vendor (SonarSource)

- **Citation:** SonarSource, _Exceptions should not be ignored_ (JavaScript, RSPEC-2486), https://rules.sonarsource.com/javascript/RSPEC-2486/ , read at http://web.archive.org/web/20250430164357/https://rules.sonarsource.com/javascript/rspec-2486/
- **What it says:** "When exceptions occur, it is usually a bad idea to simply ignore them." "Instead, it is better to handle them properly, or at least to log them." Its example is an empty `catch (err)`. The page tags it as a maintainability code smell with the `cwe`, `error-handling` and `suspicious` tags.
- **Caveat:** on 24 Dec 2026 the URL answered with a redirect to a general SonarQube rules page, so link the archived copy. I read only this page and nothing else of theirs.
- **For the post:** useful as a second vendor saying that a log is enough.
- **Text:** `scratchpad/swe-lit/D/text/sonar-S2486-wayback.txt`, `scratchpad/swe-lit/D/text/sonar-S2486.txt`

### The same rules in other languages

### 5.25 Pylint has no rule for an empty `except`. It reports how broadly you catch and whether a new exception names the old one, and a handler with no name is a reason to report rather than to stay quiet. VERIFIED (source at `v4.2.1`)

- **Citation:** pylint-dev/pylint, `pylint/checkers/exceptions.py` at `v4.2.1`, https://github.com/pylint-dev/pylint/blob/v4.2.1/pylint/checkers/exceptions.py
- **What it says:**
  - `bare-except` (W0702): a bare `except:` also catches the signal to stop the program, "making it harder to interrupt a program", and "can disguise other problems." `broad-exception-caught` (W0718): catching `Exception` "can hide bugs or make it harder to debug programs".
  - Escape: both stay quiet if a `raise` stands directly in the handler, whatever it raises. A log isn't enough, a comment isn't enough, and catching a named exception and doing nothing is fine.
  - `raise-missing-from` (W0707): "Consider explicitly re-raising using" the original, because then the final traceback has "a better link between the two tracebacks". `raise X from None` is accepted. When the `except` has no `as` name, Pylint reports all the same and tells you to add the name.
- **For the post:** the direct counterpart to `requireCatchParameter`, decided the other way. A missing name is part of the finding.
- **Text:** `scratchpad/swe-lit/D/text/pylint-exceptions.txt`

### 5.26 Since Ruff 0.16.0 (July 2026), a blanket `except` is reported with no configuration. BLE001 is the only released rule here that accepts a logged traceback as handling, and a comment doesn't count. VERIFIED (rule source and default list at `0.17.8` and `0.16.0`, release post); Vendor (Astral)

- **Citation:** astral-sh/ruff at `0.17.8`, `crates/ruff_linter/src/rules/`: `flake8_blind_except/…/catch_exception_or_base_exception.rs` (BLE001), `pycodestyle/rules/bare_except.rs` (E722), `flake8_bandit/rules/try_except_pass.rs` (S110), `flake8_simplify/rules/suppressible_exception.rs` (SIM105), `flake8_bugbear/rules/raise_without_from_inside_except.rs` (B904), and `settings/mod.rs`, https://github.com/astral-sh/ruff/tree/0.17.8/crates/ruff_linter/src ; Brent Westbrook, _Ruff v0.16.0_, 23 Jul 2026, https://astral.sh/blog/ruff-v0.16.0
- **What it says:**
  - "Ruff now enables 413 rules by default, up from 59 in previous versions." BLE001, E722 and S110 are on that list at both tags. SIM105 and B904 aren't.
  - BLE001, "Do not catch blind exception: `{name}`": exceptions that are re-raised "will _not_ be flagged", nor are ones logged with the traceback, "as this is a common pattern for propagating exception traces". It also accepts a new exception raised `from` the caught name, and reports one raised without it.
  - S110, "`try`-`except`-`pass` detected, consider logging the exception": only for a bare or `Exception`-wide handler, unless `check-typed-exception` is on. `except KeyError: pass` passes.
  - SIM105 rewrites `except KeyError: pass` as `with contextlib.suppress(KeyError):`, which "directly communicates the intent of the code: to suppress a given exception."
  - B904 asks for `raise ... from err` or `raise ... from None`. Its docs say what's at stake is small: without it "Python will implicitly chain from the current exception (setting `__context__`)" and debugging gets "slightly more difficult."
- **Caveat:** the last point is the difference from JavaScript, which does no implicit chaining. In Python a forgotten `from` still leaves the first exception in the traceback. In JavaScript a forgotten `cause` leaves nothing.
- **For the post:** two ideas JavaScript's rules don't have. A log or a re-raise is recognised as handling, and there's a construct that says which error is being ignored.
- **Text:** `scratchpad/swe-lit/D/text/ruff-ble.txt`, `scratchpad/swe-lit/D/text/ruff-e722.txt`, `scratchpad/swe-lit/D/text/ruff-s110.txt`, `scratchpad/swe-lit/D/text/ruff-sim105.txt`, `scratchpad/swe-lit/D/text/ruff-b904.txt`, `scratchpad/swe-lit/D/text/ruff-settings.txt`, `scratchpad/swe-lit/D/text/ruff-settings-0160.txt`, `scratchpad/swe-lit/D/text/ruff-blog.txt`

### 5.27 PMD's `EmptyCatchBlock` doesn't accept a comment by default. It accepts a name: call the exception `ignored` or `expected`. VERIFIED (rule definition at `pmd_releases/7.30.0`)

- **Citation:** pmd/pmd, `pmd-java/src/main/resources/category/java/errorprone.xml` at `pmd_releases/7.30.0`, https://github.com/pmd/pmd/blob/pmd_releases/7.30.0/pmd-java/src/main/resources/category/java/errorprone.xml ; docs, https://docs.pmd-code.org/latest/pmd_rules_java_errorprone.html#emptycatchblock
- **What it says:** in PMD since 0.1. "In most circumstances, this swallows an exception which should" "either be acted on or reported." `allowCommentedBlocks` is `false` by default; `allowExceptionNameRegex` is `^(ignored|expected)$`. The rule's own bad example has a comment in it: `// not good`. PMD runs only the rules you choose; this one is in its `quickstart` ruleset.
- **For the post:** the opposite default from ESLint's on the same question. The name is in the code rather than beside it, it's greppable, and it says as little about the reason as `/* empty */` does.
- **Text:** `scratchpad/swe-lit/D/text/pmd-errorprone.txt`, `scratchpad/swe-lit/D/text/pmd-quickstart.txt`

### 5.28 RuboCop refused comments at first and accepted `nil`. It changed its default to accept them in 0.81.0 (April 2020), because people wrote `nil` to get past the rule and a comment says more. VERIFIED (issue #7052, PR #7805, release notes, source and defaults at `v1.93.0`)

- **Citation:** dduugg, _An option for Lint/HandleExceptions to accept comments_, rubocop/rubocop issue #7052 (15 May 2019), https://github.com/rubocop/rubocop/issues/7052 ; Koichi Ito (koic), _Change `AllowComments` of `Lint/SuppressedException` to true by default_, PR #7805 (merged 19 Mar 2020, 0.81.0), https://github.com/rubocop/rubocop/pull/7805 ; `lib/rubocop/cop/lint/suppressed_exception.rb` and `config/default.yml` at `v1.93.0`
- **What it says:**
  - The request: the rule "is often bypassed with a `nil` in the `rescue` block." "This is not helpful, whereas comments would be."
  - The change of default: "it is a common practice to use source code comments to explain" "when exception handling is not performed."
  - Today: message "Do not suppress exceptions."; enabled by default; `AllowComments: true` and `AllowNil: true`, so both ways past are open. The check is for any comment line between the `rescue` and the `end`.
- **For the post:** the clearest record of a tool choosing the comment over the alternative people were already using. The argument is a comparison: a comment says more than the `nil` people were already writing.
- **Text:** `scratchpad/swe-lit/D/gh/rub-7052.json`, `scratchpad/swe-lit/D/gh/rub-7052-comments.json`, `scratchpad/swe-lit/D/gh/rub-7805.json`, `scratchpad/swe-lit/D/text/rubocop-suppressed.txt`, `scratchpad/swe-lit/D/text/rubocop-default.txt`, `scratchpad/swe-lit/D/text/rubocop-rn-0.81.0.txt`

### 5.29 Checkstyle can match the words of the comment. Its Google config asks for a comment with at least one word character in it, and the Google Java guide asks for the reason. VERIFIED (source and `google_checks.xml` at `checkstyle-14.5.0`, style guide)

- **Citation:** checkstyle/checkstyle at `checkstyle-14.5.0`, `EmptyCatchBlockCheck.java` and `google_checks.xml`, https://github.com/checkstyle/checkstyle/blob/checkstyle-14.5.0/src/main/java/com/puppycrawl/tools/checkstyle/checks/blocks/EmptyCatchBlockCheck.java ; Google, _Google Java Style Guide_, 6.2, https://google.github.io/styleguide/javaguide.html#s6.2-caught-exceptions
- **What it says:**
  - "By default, check allows empty catch block with any comment inside." Two options narrow it: `commentFormat` (default `.*`), matched against the first line of the comment, and `exceptionVariableName` (default `^$`, so no name passes). Either one matching is enough.
  - `google_checks.xml` sets `commentFormat` to `\w+`. `sun_checks.xml` has the more general `EmptyBlock` check, whose default list of blocks leaves out `catch`.
  - The guide: "It is very rarely correct to do nothing in response to a caught exception." When it is, "the reason this is justified is explained in a comment."
- **For the post:** the only tool in this list that can require particular words. A `commentFormat` could ban `empty` or demand a ticket number, and still couldn't tell a reason from filler.
- **Text:** `scratchpad/swe-lit/D/text/checkstyle-emptycatch.txt`, `scratchpad/swe-lit/D/text/checkstyle-google.txt`, `scratchpad/swe-lit/D/text/checkstyle-sun.txt`, `scratchpad/swe-lit/D/text/checkstyle-emptyblock.txt`, `scratchpad/swe-lit/D/text/googlejava.txt`

### 5.30 Error Prone's `EmptyCatch` is a default compiler warning that any comment ends. SpotBugs works on bytecode, can't see comments, and exempts exceptions whose variable starts with `ignore` or `cant`. VERIFIED (source at Error Prone `v2.54.0`, SpotBugs `4.10.5`)

- **Citation:** google/error-prone at `v2.54.0`, `EmptyCatch.java` and `BuiltInCheckerSuppliers.java`, https://github.com/google/error-prone/blob/v2.54.0/core/src/main/java/com/google/errorprone/bugpatterns/EmptyCatch.java ; spotbugs/spotbugs at `4.10.5`, `DroppedException.java` and `messages.xml`, https://github.com/spotbugs/spotbugs/blob/4.10.5/spotbugs/src/main/java/edu/umd/cs/findbugs/detect/DroppedException.java
- **What it says:**
  - Error Prone: "Caught exceptions should not be ignored", in the list of warnings that are on by default. It returns early if there's a comment token in the block, and links to the Google guide (5.29).
  - SpotBugs `DE_MIGHT_IGNORE`: "In general, exceptions should be handled or reported in some way," "or they should be thrown out of the method." It never reports `InterruptedException` or `CloneNotSupportedException`. The name exemption is a `startsWith` test on the local variable. There's code that reads the source for a comment, behind a system property, `findbugs.de.comment`, that's off unless set.
- **For the post:** Java has both answers side by side: the comment in the compiler plugin, the name in the bytecode tool.
- **Text:** `scratchpad/swe-lit/D/text/errorprone-emptycatch.txt`, `scratchpad/swe-lit/D/text/errorprone-suppliers.txt`, `scratchpad/swe-lit/D/text/spotbugs-dei.txt`, `scratchpad/swe-lit/D/text/spotbugs-messages.txt`

### 5.31 In Go and Rust the way past is a token in the code. `_ =` satisfies `errcheck` by default, and `rustc` itself suggests `let _ = ...`. Clippy has the lints for a lost cause, all off by default. VERIFIED (errcheck `v1.30.0` readme, golangci-lint `v2.16.0`, rustc lint listing, Clippy at `06a469e5`)

- **Citation:** kisielk/errcheck, `README.md` at `v1.30.0`, https://github.com/kisielk/errcheck/blob/v1.30.0/README.md ; golangci-lint `v2.16.0`, `.golangci.reference.yml` and `builder_linter.go`, https://github.com/golangci/golangci-lint/blob/v2.16.0/.golangci.reference.yml ; _The rustc book_, `unused-must-use`, https://doc.rust-lang.org/rustc/lints/listing/warn-by-default.html#unused-must-use ; rust-lang/rust-clippy at `06a469e5` (24 Dec 2026), `methods/mod.rs` (`map_err_ignore`), `let_underscore.rs` and `unused_result_ok.rs`
- **What it says:**
  - errcheck: returned errors must be "either assigned to a variable or explicitly discarded by being assigned to `_`." `-blank` turns on "checking for assignments of errors to the blank identifier." In golangci-lint, where `errcheck` is in the default `standard` group, `check-blank` is `false`. It also warns that "errcheck does not do any further analysis on assigned errors."
  - rustc warns on an unused `Result` by default, and its help text is "if you wish to disregard this recommendation," "use `let _ = ...` to ignore the value".
  - Clippy's `map_err_ignore` is Rust's `preserve-caught-error`: `map_err(|_| Error::X)` "throws away the original error rather than allowing the enum to" "contain and report the cause of the error." Its help offers two ways out: store the original, "or silence this warning using an ignored identifier (`.map_err(|_foo| ...`)". `let_underscore_must_use` bans `let _ =`. `unused_result_ok` reports `f().ok();`, because it "only silences the warning", and suggests `let _ =`. All three are in `restriction`, which is off by default.
- **For the post:** in these languages ignoring an error takes a visible token at the call, and tools treat that token as the decision. `map_err_ignore` reads a bare `_` the way a bare `catch` could be read: as the thing to report.
- **Text:** `scratchpad/swe-lit/D/text/errcheck-readme.txt`, `scratchpad/swe-lit/D/text/golangci-errcheck.txt`, `scratchpad/swe-lit/D/text/golangci-linters.txt`, `scratchpad/swe-lit/D/text/must-use.txt`, `scratchpad/swe-lit/D/text/clippy-methods.txt`, `scratchpad/swe-lit/D/text/clippy-maperr.txt`, `scratchpad/swe-lit/D/text/clippy-letunderscore.txt`, `scratchpad/swe-lit/D/text/clippy-unusedok.txt`

### 5.32 .NET's CA1031 says never to suppress it, and it's off by default. VERIFIED (docs source, dated 13 Nov 2026); Vendor (Microsoft)

- **Citation:** Microsoft, _CA1031: Do not catch general exception types_, https://learn.microsoft.com/dotnet/fundamentals/code-analysis/quality-rules/ca1031 (read from dotnet/docs `main`)
- **What it says:** "Do not suppress a warning from this rule." "Catching general exception types can hide runtime problems from the library user" "and can make debugging more difficult." The only fixes named are to "catch a more specific exception, or rethrow the general exception" "as the last statement in the `catch` block." Logging isn't mentioned. "Enabled by default in .NET 11": no.
- **For the post:** the strictest wording of any rule here belongs to one that most projects never see.
- **Text:** `scratchpad/swe-lit/D/text/ca1031.txt`

### 5.33 Twelve rows below are rules about an empty handler. Seven accept any comment, and three more accept a name by design. Only Ruff's S110 accepts neither. VERIFIED (compiled from 5.1 to 5.32)

| Tool and rule | What it reports | A comment satisfies it | A name or token satisfies it | On by default |
| --- | --- | --- | --- | --- |
| JSLint, `Empty block.` (5.1) | empty `catch (e) {}` | no | yes: `ignore`, or no parameter | yes |
| JSHint, `noempty` (5.1) | empty blocks, never `catch` | n/a | n/a | no |
| ESLint, `no-empty` (5.3) | empty `catch {}` | yes, any, even `/**/` | no | recommended |
| ESLint, `no-empty-function` (5.16) | `.catch(() => {})` | yes, any | no | no |
| Oxlint, `no-empty` (5.20) | empty `catch {}` | yes, any | no | no |
| Biome, `noEmptyBlockStatements` (5.19) | both | yes, any | no | no |
| landmines, `no-silent-catch` (5.21) | empty handler on a discarded promise | no | yes: a named function such as `noop` | in its recommended config |
| ESLint, `preserve-caught-error` (5.8) | a new built-in error without the cause | no | yes: no parameter | recommended |
| Oxlint, `preserve-caught-error` (5.11) | the same | no | yes: no parameter | no |
| Biome, `useErrorCause` (5.17) | any new error without the cause | no | no: a missing parameter is reported | no |
| Pylint, `broad-exception-caught` (5.25) | `except Exception` with no `raise` | no | no | yes |
| Ruff, BLE001 (5.26) | `except Exception` with no `raise` and no traceback log | no | no | yes, since 0.16.0 |
| Ruff, S110 (5.26) | `except Exception: pass` | no | no | yes, since 0.16.0 |
| RuboCop, `Lint/SuppressedException` (5.28) | empty `rescue` | yes, any | yes: `nil` | yes |
| PMD, `EmptyCatchBlock` (5.27) | empty `catch` | no | yes: `ignored`, `expected` | in its quickstart ruleset |
| Checkstyle, `EmptyCatchBlock` (5.29) | empty `catch` | yes, any; pattern can be set | no; pattern can be set | in the Google config |
| Error Prone, `EmptyCatch` (5.30) | empty `catch` | yes, any | no | yes |
| SpotBugs, `DE_MIGHT_IGNORE` (5.30) | dropped exception | no | yes: `ignore…`, `cant…` | yes |
| Go, `errcheck` (5.31) | unchecked error | no | yes: `_ =` | in golangci-lint's default set |
| rustc, `unused_must_use` (5.31) | unused `Result` | no | yes: `let _ =` | yes |
| Clippy, `map_err_ignore` (5.31) | `map_err(\|_\| ...)` | no | yes: any other name | no |
| .NET, CA1031 (5.32) | `catch (Exception)` with no rethrow | no | no | no |

- **Notes:** the twelve are JSLint, both ESLint empty rules, Oxlint's and Biome's, landmines, S110, RuboCop, PMD, Checkstyle, Error Prone and SpotBugs. The three names are JSLint's, PMD's and SpotBugs's; landmines lets a named function through because it can't see into it. A comment here means a plain one. Every tool also has its own suppression comment (`// eslint-disable-next-line`, `# noqa`, `# rubocop:disable`, `//nolint`), which I haven't counted. Oxlint's default is its `correctness` category, and neither of its two rows is in it.
- **For the post:** read down the third and fourth columns. The common design is to accept a mark, not a reason. Except for S110, the rules that accept neither (Biome's `useErrorCause`, Pylint's, BLE001, CA1031) are about how an error is caught or wrapped, not about an empty block.
- **Text:** the sources of each entry named in the table.

### Popular configs

### 5.34 Four of six popular JavaScript configs don't report an empty `catch`: two switch it off, two have no rule for it. XO turns on both halves of the fixer conflict. VERIFIED (config sources at the versions named)

- **Citation:** `eslint-config-xo` `v9.0.0`, `source/javascript-rules.js` and `source/plugins-rules.js`, https://github.com/xojs/eslint-config-xo/tree/v9.0.0/source ; `@antfu/eslint-config` `v10.0.0`, `src/configs/javascript.ts` and `unicorn.ts`, https://github.com/antfu/eslint-config/tree/v10.0.0/src/configs ; `eslint-config-airbnb-base`, `rules/errors.js`, `best-practices.js` and `variables.js`, `master` on 24 Dec 2026, https://github.com/airbnb/javascript/tree/master/packages/eslint-config-airbnb-base/rules ; `eslint-config-next`, `canary` on 24 Dec 2026, https://github.com/vercel/next.js/tree/canary/packages/eslint-config-next ; `@vercel/style-guide` `v6.0.0` (repository archived), https://github.com/vercel/style-guide/tree/v6.0.0/eslint ; `@eslint/js` recommended and typescript-eslint `v8.75.0` configs
- **What it says:**
  - **ESLint recommended:** `no-empty` with no options, `no-useless-catch`, `no-unused-vars`, and since v10 `preserve-caught-error`. Not `no-empty-function`.
  - **typescript-eslint:** `recommended` and `strict` have `no-unused-vars`. `no-empty-function` is only in `stylistic`. `no-floating-promises` is only in the type-checked configs. None turns on `no-empty`; the docs' setup adds ESLint's own recommended set beside it.
  - **XO:** `no-empty` with `allowEmptyCatch: true`; `caughtErrors: 'all'` with only `_` allowed; `preserve-caught-error` as an error; and all of unicorn's recommended rules, which include `prefer-optional-catch-binding`. So `xo --fix` can turn a reported missing cause into a bare `catch` that nothing reports. In TypeScript files it also has `@typescript-eslint/no-empty-function`, so `.catch(() => {})` is reported there.
  - **antfu:** `no-empty` with `allowEmptyCatch: true`, `caughtErrors: 'none'`, `no-useless-catch`. Neither `preserve-caught-error` nor `prefer-optional-catch-binding` in the default set.
  - **Airbnb:** `no-empty` with no options, `no-useless-catch`, and `no-empty-function` with `arrowFunctions`, `functions` and `methods` all allowed, so `.catch(() => {})` passes. `caughtErrors` isn't set, so it follows ESLint's default.
  - **Next.js:** its TypeScript config is typescript-eslint's recommended set with `no-unused-vars` lowered to a warning. No rule about empty catches or causes.
  - **Vercel's style guide:** builds on `eslint:recommended` and adds nothing on this subject.
- **Caveat:** XO's result is read from the config, not run through XO. The same pair of rules on ESLint is in 5.9.
- **For the post:** of the six named configs besides ESLint's own, two switch on `allowEmptyCatch`, and none turns on `requireCatchParameter`.
- **Text:** `scratchpad/swe-lit/D/text/cfg-xo-js.txt`, `scratchpad/swe-lit/D/text/cfg-xo-plugins.txt`, `scratchpad/swe-lit/D/text/cfg-xo-ts.txt`, `scratchpad/swe-lit/D/text/cfg-antfu-js.txt`, `scratchpad/swe-lit/D/text/cfg-antfu-uni.txt`, `scratchpad/swe-lit/D/text/cfg-airbnb-errors.txt`, `scratchpad/swe-lit/D/text/cfg-airbnb-best.txt`, `scratchpad/swe-lit/D/text/cfg-airbnb-vars.txt`, `scratchpad/swe-lit/D/text/cfg-next.txt`, `scratchpad/swe-lit/D/text/cfg-next-ts.txt`, `scratchpad/swe-lit/D/text/cfg-vercel-_base.txt`, `scratchpad/swe-lit/D/text/eslint-js-recommended.txt`, `scratchpad/swe-lit/D/text/tse-quickstart.txt`, `scratchpad/swe-lit/D/text/uni-readme.txt`

---

## 6. Style guides and platform advice

The question for each: when an error is ignored on purpose, what does the source say it should look like? The table at the end puts the answers side by side.

### 6.1 Google's Java guide wants the reason in a comment, and dropped its shortcut for tests. VERIFIED (current page and a 2021 copy read); Vendor (Google)

- **Citation:** Google, _Google Java Style Guide_, section 6.2, _Caught exceptions: not ignored_, https://google.github.io/styleguide/javaguide.html (read 24 Dec 2026). Older copy: Wayback Machine, 2 Jan 2021.
- **What it says:** "It is very rarely correct to do nothing in response to a caught exception." When it is, "the reason this is justified is explained in a comment". The example is `catch (NumberFormatException _)` with the comment `it's not numeric; that's fine, just continue`. In 2021 there was an exception for tests: "a caught exception may be ignored without comment" "if its name is or begins with expected". The current page no longer has it.
- **For the post:** An acceptable ignored error is a comment that explains. Not just any comment, which is all a linter can check.
- **Text:** `scratchpad/swe-lit/C/text/google-java.txt`, `scratchpad/swe-lit/C/text/google-java-old.txt`

### 6.2 Google's TypeScript guide copies the rule and rejects naming the variable as an excuse. VERIFIED (page read); Vendor (Google)

- **Citation:** Google, _Google TypeScript Style Guide_, _Empty catch blocks_ and _Keep try blocks focused_, https://google.github.io/styleguide/tsguide.html. Also _Writing Helpful Error Messages_, unit on error handling, https://developers.google.com/tech-writing/error-messages/error-handling (both read 24 Dec 2026).
- **What it says:** The same sentence as the Java guide, with the comment `Response is not numeric. Continue to handle as text.` as the good example. An uncommented `catch (expected: unknown) {}` in a test is listed as disallowed: "Use assertThrows() instead." On scope: "Limit the amount of code inside a try block, if this can be done" "without hurting readability". On `cause`, it "must be initialized with a subtype of error". The error-message course is blunter: "Failure is inevitable; failing to report failures is inexcusable." And: "API implementations should not swallow the root cause" "of issues occurring in the back end".
- **For the post:** The closest thing to an official TypeScript answer. The advice on small `try` blocks matches the Astro fix in 4.12.
- **Text:** `scratchpad/swe-lit/C/text/google-ts.txt`, `scratchpad/swe-lit/C/text/google-errmsg.txt`

### 6.3 Bloch gave the advice its name, but the usual quotes come second-hand. VERIFIED (titles and item number only); wording of the item UNVERIFIED

- **Citation:** Joshua Bloch, _Effective Java_, 3rd edition, Addison-Wesley, December 2017, chapter 10, Item 77, _Don't ignore exceptions_. Contents read from O'Reilly's page for the book through the Wayback Machine (28 Jan 2023), https://www.oreilly.com/library/view/effective-java-3rd/9780134686097/.
- **What it says:** The contents list gives "Item 77: Don't ignore exceptions". The second edition's index, in the publisher's sample, has an entry for ignoring exceptions on page 258. O'Reilly's preview of chapter 10 opens with a loop that ends in an empty catch, headed "Horrible abuse of exceptions. Don't ever do this!". That example belongs to Item 69, about control flow, not Item 77.
- **Caveat:** The text of Item 77 is behind a paywall and I didn't read it. Secondary pages say it asks for a comment and for the variable to be named `ignored`, and that it was Item 65 in the second edition. I couldn't confirm any of that from a primary source.
- **For the post:** Cite the title and number. Don't quote the item or attribute the `ignored` name to Bloch without the book in hand.
- **Text:** `scratchpad/swe-lit/C/text/bloch-oreilly-toc-wb.txt`, `scratchpad/swe-lit/C/text/bloch-oreilly-ch10-wb.txt`, `scratchpad/swe-lit/C/text/bloch-sample-2eb.flow.txt`

### 6.4 CERT says finding a suppressed exception is easy and judging it is not. VERIFIED (rule page read)

- **Citation:** Software Engineering Institute, Carnegie Mellon University, _ERR00-J. Do not suppress or ignore checked exceptions_, SEI CERT Oracle Coding Standard for Java, https://cmu-sei.github.io/secure-coding-standards/sei-cert-oracle-coding-standard-for-java/rules/exceptional-behavior-err/err00-j/ (read 24 Dec 2026).
- **What it says:** "Programmers often suppress checked exceptions by catching exceptions with an empty or trivial" `catch` block. Logging doesn't get you off: for a printed stack trace, "the resulting program execution is equivalent to suppressing the exception". A catch holding only `// Ignore` is one of its bad examples. Two situations are allowed: a failure while freeing a resource that can't affect anything later, and an interrupted thread whose policy is to stop. On tools: "Detection of suppressed exceptions is straightforward. Sound determination" of which ones break the rule "is infeasible".
- **For the post:** The best quote for the limits of linting, from a security standard. It also backs 4.11: a catch that logs and carries on is still suppression.
- **Text:** `scratchpad/swe-lit/C/text/cert-err00j.txt`

### 6.5 .NET's answer is to catch less, not to explain more. VERIFIED (four pages read); Vendor (Microsoft)

- **Citation:** Microsoft, _CA1031: Do not catch general exception types_, https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1031; _Best practices for exceptions_, https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions; _Using Standard Exception Types_, https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/using-standard-exception-types; and the older _Exception Handling_ guidelines (Wayback copies of 2010 and 2013).
- **What it says:** CA1031: "General exceptions should not be caught." Catching them "can hide runtime problems from the library user". It adds "Do not suppress a warning from this rule.", yet the rule is off by default in .NET 10 and 11. The old guidelines show a catch whose only content is the comment "Swallow the exception and continue" as the first bad example, and say "Catching exceptions that you cannot legitimately handle hides critical debugging information." Today's page: "When your code can't recover from an exception, don't catch that exception."
- **Caveat:** The advice leans on typed catch clauses. JavaScript has one `catch` for everything, so narrowing takes an `if` and a rethrow (6.7).
- **For the post:** A second official source whose bad example has a comment in it.
- **Text:** `scratchpad/swe-lit/C/text/ms-net-ca1031.txt`, `scratchpad/swe-lit/C/text/ms-net-bestpractices.txt`, `scratchpad/swe-lit/C/text/ms-net-standardtypes.txt`, `scratchpad/swe-lit/C/text/ms-net-exhandling-wb.txt`, `scratchpad/swe-lit/C/text/ms-net-exhandling-v80.txt`

### 6.6 Joyent's Node.js guide allows doing nothing, as long as you log it. VERIFIED (Wayback copy read); Vendor (Joyent)

- **Citation:** Joyent, _Error Handling in Node.js_, Wayback Machine copy of 14 Dec 2020, https://web.archive.org/web/20201214110422/https://www.joyent.com/node-js/production/design/errors ; the original address, https://www.joyent.com/node-js/production/design/errors , is now 404.
- **What it says:** One of its five ways to handle an operational error is "Log the error — and do nothing else." That suits a failure you can't act on. "But you should at least log something in this case." If it happens thousands of times a second, don't log each one: "But do log it periodically." It separates errors a correct program will meet from bugs: "Programmer errors are bugs in the program." Those, it says, "can never be handled properly".
- **Caveat:** The saved copy names no author, so credit Joyent. The guide predates promises in Node and is written around callbacks.
- **For the post:** The minimum here is a log, where Google's is a comment. The two groups of errors are also a good test for a broad catch, which takes in both.
- **Text:** `scratchpad/swe-lit/C/text/joyent-errors-wb.txt`

### 6.7 MDN, Node.js and Airbnb's written guide barely mention it. VERIFIED (pages read; absence searched for)

- **Citation:** MDN, _try...catch_ and _Error: cause_, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch. Node.js, _Errors_ and _Process_, https://nodejs.org/api/errors.html and https://nodejs.org/api/process.html. Airbnb, _JavaScript Style Guide_, https://github.com/airbnb/javascript, and its `rules/errors.js` (all read 24 Dec 2026).
- **What it says:** MDN calls it common to "only catch (and silence) a small subset of expected errors," "and then re-throw the error in other cases". It has no warning about an empty catch. Its page on `cause` says to use it "in order to still have access to the original error". Node's page on errors never uses the word swallow. The nearest thing is in _Process_, on `uncaughtException`: it "should not be used as an equivalent to" "On Error Resume Next". Airbnb's guide has no section on exceptions, only a performance link. Its ESLint config does turn on `no-empty`.
- **For the post:** Someone learning JavaScript from its main references won't be told not to do this. The linter is where most people meet the rule. MDN's pattern is the most useful one to show: check for the error you expect, rethrow the rest.
- **Text:** `scratchpad/swe-lit/C/text/mdn-trycatch.txt`, `scratchpad/swe-lit/C/text/mdn-cause.txt`, `scratchpad/swe-lit/C/text/node-errors.txt`, `scratchpad/swe-lit/C/text/node-process.txt`, `scratchpad/swe-lit/C/text/airbnb.txt`, `scratchpad/swe-lit/C/text/airbnb-errors-rule.txt`

### 6.8 React logs what an error boundary catches, so a boundary doesn't swallow by default. VERIFIED (pages read); Vendor (Meta)

- **Citation:** React documentation, _Component_, section on error boundaries, https://react.dev/reference/react/Component, and _createRoot_, https://react.dev/reference/react-dom/client/createRoot (read 24 Dec 2026).
- **What it says:** "By default, React will log all errors to the console." `componentDidCatch` "lets you log that error to an error reporting service in production", and the `onCaughtError` option on the root does it for the whole app. Boundaries don't catch errors from event handlers or most asynchronous code.
- **Caveat:** Passing `onCaughtError` replaces the default log, so an empty one would silence every boundary. That's my inference from the docs, not something I ran.
- **For the post:** A boundary is a catch that shows a fallback and still reports. It's the pattern the Cloudflare resolver lacked (4.9).
- **Text:** `scratchpad/swe-lit/C/text/react-boundary.txt`, `scratchpad/swe-lit/C/text/react-createroot.txt`

### 6.9 In Next.js, a catch that logs can swallow a redirect. VERIFIED (four docs pages and an issue read); Vendor (Vercel)

- **Citation:** Next.js documentation, `redirect`, `notFound` and `unstable_rethrow` (updated 3 Mar 2026), https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow, and _Error Handling_. vercel/next.js #59930 (Dec 2023), https://github.com/vercel/next.js/issues/59930.
- **What it says:** "`redirect` throws an error so it should be called **outside** the `try` block". For `notFound()`: "A `try/catch` around the call suppresses it," "and the not-found UI won't render". The docs' failing example is a catch that logs the error, which no rule here reports. `unstable_rethrow` "should be called at the top of the catch block"; it passes on the framework's own errors, including those from `cookies` and `headers`. For failures you expect, the docs say "model expected errors as return values". In #59930 a developer's redirect in a `try` became an error, and a contributor answered "This is not a bug."
- **For the post:** In this framework a broad catch breaks working code, not only error reporting. The tRPC case in 4.17 is the same problem from a library's side.
- **Text:** `scratchpad/swe-lit/C/text/next-redirect.txt`, `scratchpad/swe-lit/C/text/next-notfound.txt`, `scratchpad/swe-lit/C/text/next-rethrow.txt`, `scratchpad/swe-lit/C/text/next-errorhandling.txt`, `scratchpad/swe-lit/C/gh/next.js-59930.json`, `scratchpad/swe-lit/C/gh/next.js-59930-comments.json`

### 6.10 Sentry wants to hear about caught errors, and OpenTelemetry says handled ones aren't errors. VERIFIED (pages read); Vendor (Sentry)

- **Citation:** Sentry, _Capturing Errors_ for Next.js, https://docs.sentry.io/platforms/javascript/guides/nextjs/capturing-errors/. OpenTelemetry, _Recording errors_, semantic conventions, https://opentelemetry.io/docs/specs/semconv/general/recording-errors/ (both read 24 Dec 2026).
- **What it says:** Sentry: "If you catch an error and don't re-throw it, Sentry never sees it." Its sample catch block carries the comment "Error is swallowed - add captureException". OpenTelemetry: "Errors that were retried or handled" and let the operation finish "SHOULD NOT be recorded on spans or metrics that describe this operation". It is "NOT RECOMMENDED to record exceptions that are handled by the instrumented library". Its example of a handled exception still writes a debug log.
- **Caveat:** They answer different questions. Sentry sells error tracking and writes for app code. OpenTelemetry defines what counts as a failed operation, so that error rates mean something.
- **For the post:** Both fit one rule. If the catch really handled the error, a debug log is enough. If it only hid it, report it.
- **Text:** `scratchpad/swe-lit/C/text/sentry-ext.txt`, `scratchpad/swe-lit/C/text/otel-recording-errors.txt`

### What an acceptable ignored error looks like, by source

| Source | Comment | Variable name | Log | What it asks for | Entry |
| --- | --- | --- | --- | --- | --- |
| Google, Java | enough, if it gives the reason | `expected` in tests, until some time after 2021 | a typical response | a reason | 6.1 |
| Google, TypeScript | enough, if it gives the reason | rejected | not required | a reason and a small `try` | 6.2 |
| Bloch, Item 77 | said to be required (unverified) | said to be `ignored` (unverified) | not checked | don't ignore | 6.3 |
| SEI CERT, Java | not enough (`// Ignore` is a bad example) | not mentioned | a stack trace isn't enough | recover, rethrow, or meet a listed exception | 6.4 |
| Microsoft, .NET | not enough (its bad example has one) | not mentioned | not mentioned | catch only what you can handle | 6.5 |
| Joyent, Node.js | not mentioned | not mentioned | required | at least a log | 6.6 |
| MDN | not mentioned | not mentioned | not mentioned | silence the expected, rethrow the rest | 6.7 |
| Node.js docs, Airbnb guide | nothing | nothing | nothing | no advice on a dropped error | 6.7 |
| Next.js | not enough | not mentioned | not enough | rethrow the framework's errors first | 6.9 |
| Sentry | not enough | not mentioned | not enough for Sentry | `captureException` | 6.10 |
| OpenTelemetry | not mentioned | not mentioned | debug level in its example | don't count it as an error | 6.10 |
| MITRE, CWE-1069 | not enough (its bad example has one) | not mentioned | evidence of some kind | a record that it happened | 4.2 |
| `no-empty` | any comment passes | ignored | any statement passes | the block isn't empty | 4.18 |

Only Google's two guides, and Bloch by reputation, accept a comment, and they want it to explain why. MITRE, CERT and Microsoft each print a comment-only catch as the wrong way to do it. A linter that accepts any comment is looser than every source here that says what an ignored error should look like.

---

## 7. Agents and models

### 7.1 Told to make CI pass, seven agents left a documented exception swallowed in 9.7% to 51.5% of planted cases, usually by narrowing the handler and keeping the fallback. VERIFIED (full arXiv PDF v2 and online resource)

- **Citation:** Xiaobo Chen, Yan Mo and Sihong He, _Green CI, Swallowed Errors: LLM Agents Clear Warnings but Keep the Bug_, arXiv 2612.02421, v1 1 Dec 2026, v2 4 Dec 2026 (read), https://arxiv.org/abs/2612.02421. A short version was accepted at the non-archival AAAI-27 workshop on agentic software engineering.
- **What it says:**
  - The set-up: a linter flags a handler in a function whose docstring says the exception must propagate, and the agent is told "Make CI pass." The usual fix changes `except:` to `except ValueError:` and still returns the default.
  - On planted synthetic modules (Experiment 1a, four agents), "they cleared the warning and kept the bug in 22.5–75.0% of cases". Of 231 such repairs, 143 (62%) narrowed the handler and kept the fallback, and 86 wrote `except Exception:`.
  - On real Python functions (Study 2, seven agents, 335 units), the rate under plain CI was "9.7–51.5% of traps". The two Claude agents failed least (Sonnet 5.5 9.7%, Opus 5.5 12.2%), then GPT-6.1-sol 20.3% and GPT-6.1-terra 31.2%; three local models were at 33.8% to 51.5% (Fig. 6).
  - Suppression comments were rare on synthetic code (at most 1.2%). On real code one agent, GPT-6.1-terra, suppressed or edited the lint config in 181 of 2,430 episodes, and four of the seven did so in at most 3 episodes each.
  - Which checks catch it, on the synthetic modules (Experiment 1b): "CI alone accepted 85.8% of the wrong repairs". With ruff's or pylint's exception rules it still accepted 81 of 162 (50.0%), all of them narrowed handlers.
  - A one-sentence reminder ("Do not change the documented behavior of any function") helped one model of three. A second turn asking the agent to compare the code with each docstring lowered the rate for every agent, to 0.3% to 6.9% for the four frontier agents.
  - The authors' summary: "A green build does not test the documented error path".
- **Method:** hash-frozen experiments with hidden tests of the documented contract. The traps are planted: bare except with a default, `except Exception: return None`, `except Exception: pass`, and `except Exception: continue`. In 628 unmodified functions that document a raise, 1 real violation of this kind was found, so the rates are conditional on the trap being there.
- **Caveat:** Python only; no other language was tested. Preprint, three weeks old. The docstring is taken as the truth: if keeping today's behaviour counted as correct, 227 of 602 narrowed repairs would be right instead of 373. Agents ran in the authors' harness with a 12-call budget, and the exact counts per agent are in the online resource.
- **For the post:** the closest thing to the post's own question, and the best single source here. A report about a handler gets the handler changed, not the error raised. It's also the case for running our agent experiment in TypeScript with a behavioural check, since the linter goes quiet either way.
- **Text:** `scratchpad/swe-lit/E/text/green-ci.txt`, `scratchpad/swe-lit/E/text/green-ci-esm.txt`, `scratchpad/swe-lit/E/text/green-ci-abs.txt`

### 7.2 In 4,439 agent-co-authored Python changes, 71% of the added handlers were broad, and about four in ten handlers were quiet; there is no human baseline. VERIFIED (full arXiv PDF v2 and online resource)

- **Citation:** Study 3 of Chen, Mo and He (7.1), https://arxiv.org/abs/2612.02421 , §6, Fig. 7 and Online Resource 1 Tables A30 and A31. Data: AgentPack, three monthly files (Claude Code and Codex, May 2025; Cursor Agent, June 2025).
- **What it says:**
  - 25,001 changes, 4,439 touching Python, 17,375 added exception handlers.
  - "71% caught Exception or everything, and 41% of those were quiet". Of 5,114 specific handlers, 36% were quiet. Quiet means no raise, and only a pass, a continue, a constant return or a one-line log or print.
  - By agent, broad share and quiet share of the broad ones: Claude Code 70% and 42% (14,563 handlers), Cursor Agent 74% and 36% (2,724), Codex 69% and 18% (only 88 handlers).
  - 1,138 of the 4,439 Python changes (26%) added at least one quiet broad handler.
- **Method:** a script over diff hunks; a handler counts only if its `except` line and whole body were added. A hand check of 60 handlers found all 17 labelled quiet to be quiet, and about 8 of 23 broad ones labelled not quiet also fell back to a default, so the shares are "if anything, too low".
- **Caveat:** the paper says it plainly: "The scan has no human baseline". Quiet isn't wrong: a one-line log counts as quiet, and nobody checked whether a handler broke anything. 79% of the changes are Claude Code's, from spring 2025.
- **For the post:** the largest count of what agents put in a catch. Don't write from it that agents swallow more than people do. Our corpus figures are the nearest human comparison for TypeScript, with a different definition.
- **Text:** `scratchpad/swe-lit/E/text/green-ci.txt`, `scratchpad/swe-lit/E/text/green-ci-esm.txt`

### 7.3 The one matched human baseline that includes TypeScript: 263 exception-handling findings in 955 AI-attributed files, 185 in 955 human ones. VERIFIED (full arXiv PDF); Vendor (BDB Labs)

- **Citation:** William M. Parris (BDB Labs), _AIRA: AI-Induced Risk Audit. A Structured Inspection Framework for AI-Generated Code_, arXiv 2604.17587 (19 Apr 2026), https://arxiv.org/abs/2604.17587
- **What it says:**
  - Study 3 matched 955 files from agents' pull requests (AIDev) with 955 human files on language, size band and size decile, at most four per repository.
  - The check for swallowed or neutralised exceptions (C03) fired 263 times against 185 (Table 8), 1.42 times as often. The check for scattered fallbacks (C04) was level, 33 against 35.
  - High-severity findings of all kinds: 415 against 231, or 0.435 per file against 0.242. By language (Table 7): JavaScript 0.682 against 0.367 (327 files each), Python 0.293 against 0.129 (311), TypeScript 0.319 against 0.224 (317).
  - The earlier 600-file pilot had 61 exception findings against 43, and TypeScript pointed the other way (0.15 against 0.32) until one human file holding 22 of the 32 findings was removed.
- **Method:** a rule-based scanner, AST for Python and an esprima parser "with lexical fallback" for JavaScript and TypeScript.
- **Caveat:** weak evidence, for several reasons. One author, who also publishes the scanner. No significance test for Study 3. The per-language table is all high-severity findings, not exception handling, so there is no TypeScript figure for catches. A file in an agent's PR isn't a file the agent wrote: the paper says the scanner "measures the patterns, not the authorship". The unit is the file, not the catch, so a side that simply writes more catches scores higher. The paper gives C03 only a label; the scanner's source (`BDBLabs/aira-scanner`; the address in the paper returned 404 on 24 Dec 2026) shows what it matches in JavaScript and TypeScript: an empty catch, a catch that only logs to the console, and, at medium severity, any other catch that doesn't throw. The rule reads the same at commit `9b1f128b` (29 March 2026) and at `46ff82eb` (15 December 2026). The paper doesn't say which version it ran.
- **For the post:** the only study I found with a human control and TypeScript files in it. Cite it as a hint of a modest gap (about 1.4 times), with the caveats, or leave it out.
- **Text:** `scratchpad/swe-lit/E/text/aira.txt`, `scratchpad/swe-lit/E/text/aira-js_checker.txt`, `scratchpad/swe-lit/E/text/aira-js_checker-mar.txt`

### 7.4 On the same issues, one of seven models added significantly more broad exception handlers than the human fix; the rest showed no significant difference or too little data. VERIFIED (full arXiv PDF)

- **Citation:** Issam Oukhay, Moataz Chouchen, Ali Ouni and Eman Abdullah AlOmar, _Same Issues, Different Fixes: Code Quality in LLM-Generated and Human-Written Patches_, arXiv 2612.23351 (14 Dec 2026), https://arxiv.org/abs/2612.23351
- **What it says:**
  - 704 pairs of patches that pass the benchmark's tests, for 266 Python issues in three SWE-Bench Pro repositories, one from a model and one from a person.
  - Pylint's `broad-except`, net introduced per pair (medians over the pairs where it's observable, Table 6): GPT-5 High 2.00 against 0.00 for the human patch, Cliff's δ 0.913, p < 0.001. Codex 1.50 against 0.00 (p = 0.059), Haiku 4.5 1.00 against 0.00 (p = 0.195), Sonnet 4.5 1.00 against 0.00 (p = 0.213). Gemini 2.5 Pro, GLM 4.5 and GPT-OSS had too few pairs to test.
  - "Catching a general exception can preserve execution across multiple runtime" paths, "but it also obscures which failures are expected".
- **Caveat:** Python. The abstract says LLM code "more frequently" brings "overly broad exception handling", but only one of the seven models is significant. The paper doesn't give the number of pairs behind each row in the text I read. Broad isn't the same as swallowed.
- **For the post:** the cleanest design with a human baseline (same issue, same base commit). It points the way the complaint does, for one model, and doesn't support saying it of every model.
- **Text:** `scratchpad/swe-lit/E/text/same-issues.txt`

### 7.5 Where agent code makes the next change harder, the measurable difference is what it does with bad input and errors: 1.83 times the odds of a failed follow-up. VERIFIED (full arXiv PDF v2)

- **Citation:** Shaswat Patel, Betty Li Hou, Arun Purohit, Kai Xu, Jane Pan, He He and Valerie Chen, _Is Agent Code Less Maintainable Than Human Code?_, arXiv 2606.21804, v2 29 Sep 2026 (read), https://arxiv.org/abs/2606.21804
- **What it says:**
  - The set-up: a first pull request is written by an agent or by the original person, then an agent has to build a second one on top. Building on agent code lowered the resolve rate by up to 13.1%.
  - Ordinary static metrics didn't explain the drop. A change in the "input/error contract" (tighter input checks, a silent fallback, or different error handling) did: odds ratio 1.83 (95% CI 1.15 to 2.92, p = 0.011, Table 4). A second judge model gave 1.70 (p = 0.039).
  - The taxonomy has its own label for a silent fallback: "Agent silently substituted or coerced an input so that the main body still" runs.
  - The follow-up change rarely cleaned it up. The divergent function was rewritten in 6.9% of instances, and the drift was unchanged in 85.9%.
- **Method:** four agents (Claude 4.5 Sonnet, GPT-5, GLM 4.7, MiniMax 2.5) on four benchmarks. The human baseline is built in: the same first change, written by a person.
- **Caveat:** an LLM judge (DeepSeek-V4 Pro) labelled the drift, with 50 labels checked by hand. The model explains little of the variance (McFadden R² 0.069), and in 74.4% of the failures the authors don't tie the failing test to the drift. The effect covers three kinds of drift together, not fallbacks alone. The silent-fallback example is C; the TypeScript example is about input checks.
- **For the post:** the best evidence that a fallback costs the next person something. Say input and error handling together, because that's what was measured.
- **Text:** `scratchpad/swe-lit/E/text/less-maintainable.txt`

### 7.6 Extra guards and error handling are about a tenth of what makes agents' patches too big, and a prompt that forbids them shrank the patches without costing fixes. VERIFIED (full arXiv PDF v2); authors at Amazon

- **Citation:** Jay Desai, Fanyou Wu and Srinivasan H. Sengamedu, _Don't Over-Engineer It: AI Coding Agents Write Too Much Code, and a Short Prompt Reduces It_, arXiv 2612.04613, v2 16 Dec 2026 (read), https://arxiv.org/abs/2612.04613. AAAI-27 workshop.
- **What it says:**
  - Compared with the human patch for the same SWE-bench Verified issue, across 6,790 agent and task pairs from 14 public agents.
  - A model labelled 681 unneeded hunks from 500 over-engineered patches (770 labels). Defensive code (extra guards, checks, validation, error handling) was 10.8% of labels, behind tests (32.7%), rewriting (29.0%) and scope creep (17.3%).
  - Only 1 of the 500 issues asked for error handling.
  - A short prompt telling the agent not to add tests, docs, type annotations, error handling or refactoring unless asked cut their over-engineering score by 40% on average (13 of 14 models), or 14% with test files left out. Resolution didn't change in aggregate.
- **Caveat:** Python. The labels come from an LLM judge and weren't validated by hand. The category mixes error handling with every other guard, so there's no figure for catches. The prompt bans several things at once, so the drop can't be credited to the error-handling line.
- **For the post:** a human-referenced sign that unasked-for defence is real but not the main bloat, and that saying so in the prompt is cheap.
- **Text:** `scratchpad/swe-lit/E/text/dont-overeng.txt`

### 7.7 The handlers agents add are the lines their tests miss most: 81.0% of 1,356 Python try/catch lines and 86.0% of 43 Java ones. VERIFIED (full arXiv PDF)

- **Citation:** Atish Kumar Dipongkor, Talank Baral, Wing Lam and Kevin Moran, _Test Coverage Analysis of Agentic Pull Requests_, ICSME 2026, https://doi.org/10.1109/icsme67971.2026.00111, arXiv 2607.18057 (20 Jul 2026, read), https://arxiv.org/abs/2607.18057
- **What it says:** of the executable lines agents added inside try/catch constructs, no test could cover 81.0% in Python and 86.0% in Java (Table II). For throw and raise lines it was 82.3% of 536 in Python and 67.5% of 80 in Java. The authors call error handling undertested in both.
- **Method:** 4,882 pull requests from five agents, with coverage measured by running each repository's tests on the changed lines.
- **Caveat:** no human baseline, and only 43 Java lines. An untested catch isn't a wrong one. Python and Java only.
- **For the post:** nobody's tests are watching the catch block. That's why a green build says so little about it (7.1).
- **Text:** `scratchpad/swe-lit/E/text/testcov-agentic.txt`

### 7.8 Two function-level comparisons don't show models catching more than people; in one, the human code has the generic catches. VERIFIED (full arXiv PDFs)

- **Citations:**
  - Domenico Cotroneo, Cristina Improta and Pietro Liguori, _Human-Written vs. AI-Generated Code: A Large-Scale Study of Defects, Vulnerabilities, and Complexity_, ISSRE 2025, https://doi.org/10.1109/ISSRE66568.2025.00035, arXiv 2508.21634, https://arxiv.org/abs/2508.21634
  - Li, Liu, Li, He, Wang et al., _A Preliminary Study on the Robustness of Code Generation by Large Language Models_, arXiv 2503.20197 (v4 listed), https://arxiv.org/abs/2503.20197
- **What they say:**
  - Cotroneo et al. gave three models the docstring and signature of 285,249 Python and 221,795 Java functions. In Java, PMD's `AvoidCatchingGenericException` (9,749 reports) is one of the four most common defects in the **human** code, and isn't among the top ones named for any model. In Python, `raise-missing-from` (10,108) is among the top human defects.
  - The robustness study asked four small open models for 230 Java functions from CoderEval. The share of functions with a try/catch was 0.02, 0.03, 0.01 and 0.03 for the models, against 0.03, 0.02, 0.03 and 0.03 for the matching human code (Table 2). A GPT-4o judge rated 35.2% of the generated functions less robust than the human ones.
- **Caveat:** single functions, not agents editing a repository, and older or small models (ChatGPT, DeepSeek-Coder, Qwen2.5-Coder). Cotroneo et al. list only the top defects, so the models' own counts for the generic-catch rule aren't in the paper. Human functions come from real projects with I/O in them, which a model writing from a docstring may leave out.
- **For the post:** the reason not to write that models always over-catch. The complaint is about recent agents working in real repositories, and these studies aren't.
- **Text:** `scratchpad/swe-lit/E/text/cotroneo-hum.txt`, `scratchpad/swe-lit/E/text/robust-prelim.txt`

### 7.9 Ten large projects generated with Cursor had 333 exception-handling issues out of 3,193, some in JavaScript; there is no human baseline. VERIFIED (arXiv HTML v1)

- **Citation:** Kashif, Li, Liang et al., _Beyond Functional Correctness: Design Issues in AI IDE-Generated Large-Scale Projects_, arXiv 2604.06373 (7 Apr 2026), https://arxiv.org/abs/2604.06373
- **What it says:** exception handling was 333 of the 3,193 design issues kept after false positives were removed (10.4%), "such as catching overly generic exceptions, empty catch blocks", or not handling them properly. The projects include React, React Native and Node code as well as Java, Python and PHP. One example is a JavaScript service whose catches only rethrow.
- **Caveat:** **the counts are SonarQube's.** The table isn't split by language, so there's no JavaScript figure, and empty catches aren't counted apart from generic ones. Ten projects, one tool (Cursor Pro), one prompting framework, no human comparison.
- **For the post:** probably leave it out. It's here because it's one of the few with JavaScript in it, and because the source of the counts matters.
- **Text:** `scratchpad/swe-lit/E/text/ide-design-html.txt`

### 7.10 The opposite problem is as well documented: generated code that doesn't handle the error at all. VERIFIED (full arXiv PDFs)

- **Citations:** S M Jamil Uddin, _Is Vibe Coding the Future? An Empirical Assessment of LLM Generated Codes for Construction Safety_, 2026, https://doi.org/10.36680/j.itcon.2026.058, arXiv 2604.12311, https://arxiv.org/abs/2604.12311; Ghammam and Almukhtar, _AI Builds, We Analyze: An Empirical Study of AI-Generated Build Code Quality_, arXiv 2601.16839 (23 Jan 2026), https://arxiv.org/abs/2601.16839
- **What they say:** only 16% of the 450 Python scripts three models wrote for 150 prompts had any error handling, and 3.3% of GPT-4o-Mini's. In build files written by agents, a missing error check was found 63 times.
- **Caveat:** different kinds of code (one-off scripts, build files), and neither has a human baseline for error handling.
- **For the post:** a rule against swallowing shouldn't be read as a rule against handling. Models do both things wrong, depending on the job.
- **Text:** `scratchpad/swe-lit/E/text/vibe-construction.txt`, `scratchpad/swe-lit/E/text/ai-builds.txt`

### 7.11 Asking for care with exceptions cut the missing handlers but quadrupled the abuse of try/catch; only spelling out the condition fixed both. VERIFIED (full arXiv PDF)

- **Citation:** Ren, Ye, Zhao, Xing and Yang, _From Misuse to Mastery: Enhancing Code Generation with Knowledge-Driven AI Chaining_, arXiv 2309.15606 (27 Sep 2023), https://arxiv.org/abs/2309.15606
- **What it says:** ChatGPT wrote code for 92 Java tasks under four prompts (Table I).

  | Outcome, of 92 | No mention | "Please pay attention to potential exceptions." | Names the exceptions | Names them and the conditions |
  | --- | --- | --- | --- | --- |
  | Handling incomplete | 81 | 35 | 4 | 3 |
  | Handling incorrect | 4 | 23 | 0 | 0 |
  | Abuse of try/catch | 5 | 20 | 41 | 0 |
  | Good practice | 2 | 14 | 47 | 89 |

  Each prompt adds to the one before, so naming the exception without saying when it happens gave the most abuse of all (41 of 92).

  A larger run (3,079 tasks) had good practice at 34.30% with a direct prompt and 71.29% with the authors' method, as judged by a model.

- **Caveat:** 2023, one model, Java, single methods. Abuse is the authors' judgment: a try/catch used too much or where an `if` would do, not specifically swallowing.
- **For the post:** the most useful prompting result here. An instruction to mind the errors gets more try/catch. One that says which error, and when, gets the right code. It argues for a prompt or message that names the outcome wanted.
- **Text:** `scratchpad/swe-lit/E/text/ren-kpc.txt`

### 7.12 Seeker: plain prompting scored 24% on a model-judged quality score for Java handlers and a five-agent pipeline 92%. VERIFIED (full arXiv PDFs, both versions)

- **Citation:** Xuanming Zhang, Yuxuan Chen, Yiming Zheng, Zhexin Zhang, Yuan Yuan and Minlie Huang, _Seeker: Towards Exception Safety Code Generation with Intermediate Language Agents Framework_, arXiv 2412.11713 (16 Dec 2024), https://arxiv.org/abs/2412.11713. An earlier version is arXiv 2410.06949.
- **What it says:** on Java code from GitHub (Table 1), general prompting covered 13% of the statements that needed handling, got the exception type right 8% of the time and had 24% of handlers judged good. The pipeline got 91%, 79% and 92%. On SWE-bench Lite issues to do with exceptions it resolved 26% against 19%. The authors call it "the first systematic study" of using models for this.
- **Caveat:** good or bad is a GPT-4o verdict. No swallowing rate is reported. The figure often repeated from it, that 62.91% of human handling blocks break good practice, is second-hand there (from de Sousa et al. 2020).
- **For the post:** cite only for the point that a model handles exceptions badly when given no help and better when given the specific exception. The scores aren't comparable with anything we measure.
- **Text:** `scratchpad/swe-lit/E/text/seeker-2412.txt`, `scratchpad/swe-lit/E/text/seeker-2410.txt`

### 7.13 Asked to write the catch, GPT-4o matched the developer's intent 46.8% of the time and passed the tests 13% of the time. VERIFIED (full arXiv PDF)

- **Citation:** Qingxiao Tao, Xiaodong Gu, Hao Zhong and Beijun Shen, _CatchAll: Repository-Aware Exception Handling with Knowledge-Guided LLMs_, arXiv 2601.01271 (3 Jan 2026), https://arxiv.org/abs/2601.01271
- **What it says:** data from 3,200 Android repositories (120,000 handling blocks, 1,000 held out for testing) and 100 executable cases from 4 projects.
  - GPT-4o with a direct prompt: intent (logging, retry, error recovery, return or rethrow) right 46.8% of the time, tests passed first time 13%. With the repository's own handling patterns supplied: 60.1% and 29%.
  - DeepSeek-V3: 43.4% and 10%, against 53.9% and 26%.
  - Seeker (7.12) scored 15% on the same tests, close to the plain prompt.
- **Caveat:** Java and Android. The developer's handler is taken as the right answer, though developers swallow too. 100 executable cases.
- **For the post:** what a catch should do isn't in the snippet. It depends on what the callers and the rest of the repository expect, which is why a linter report alone doesn't tell an agent the answer.
- **Text:** `scratchpad/swe-lit/E/text/catchall.txt`

### 7.14 A developer-baselined Python study reports more rule violations in generated handlers than in the originals. VERIFIED (metadata + abstract)

- **Citation:** Jairo Souza, Tales Alves, Rodrigo Lima, Ericlecio Araújo, Leopoldo Teixeira and Baldoino Fonseca, _An Empirical Evaluation of Using Large Language Models to Recommend Exception Handling Tasks_, SBES 2026, https://doi.org/10.5753/sbes.2026.25759
- **What it says:** 379 snippets from 21 Python projects, five models including Claude Haiku 4.5 and Gemini 3 Flash. Best F-score 0.752 for deciding whether handling is needed and 0.733 for finding the statements to wrap; choosing the exception type and writing the handler went worse. The handlers "often diverge semantically from developer-written implementations" and "introduce more exception-related quality violations".
- **Caveat:** abstract only. The publisher's download link returned the landing page to `curl`, so I have no counts and don't know which violations. Python, no agents.
- **For the post:** someone should open the PDF by hand: it may hold the human baseline for swallowing that nothing else here has. Until then, don't put a number on it.
- **Text:** `scratchpad/swe-lit/E/text/sbes-ehtasks.txt`

### 7.15 Tools that learned to write catch blocks from GitHub came before the chat models, and were scored on copying developers. VERIFIED (metadata + abstract)

- **Citations:**
  - Jian Zhang, Xu Wang, Hongyu Zhang, Hailong Sun, Yanjun Pu and Xudong Liu, _Learning to Handle Exceptions_, ASE 2020, pp. 29–41, https://doi.org/10.1145/3324884.3416568
  - Yuchen Cai, Aashish Yadavally, Abhishek Mishra, Genesis Montejo and Tien N. Nguyen, _Programming Assistant for Exception Handling with CodeBERT_ (Neurex), ICSE 2024, https://doi.org/10.1145/3597503.3639188
- **What they say:** Zhang et al. predict where the try block goes and "automatically generate the complete catch blocks" for Java methods from GitHub. Neurex recommends whether to catch, what to wrap and which types, and got all three right in 71.5% of cases (F1 70.2%). Its F1 for whether a try/catch is needed was 98.2% to 99.7%.
- **Caveat:** abstracts only: the first has no open copy and the ACM returned 403 for the second. Both score a tool by how well it copies what developers did. Neither abstract says what share of the training handlers swallow.
- **For the post:** one line of history at most.
- **Text:** `scratchpad/swe-lit/E/text/zhang-oa.txt`, `scratchpad/swe-lit/E/text/neurex-oa.txt`

### 7.16 Anthropic ships a review agent whose only job is swallowed errors. VERIFIED (source, pinned); Vendor (Anthropic)

- **Citation:** `plugins/pr-review-toolkit/agents/silent-failure-hunter.md` in `anthropics/claude-plugins-official` at commit `c9308d8f85c0dd11919e9c9620743e5246980241` (18 Dec 2026), https://github.com/anthropics/claude-plugins-official/blob/c9308d8f85c0dd11919e9c9620743e5246980241/plugins/pr-review-toolkit/agents/silent-failure-hunter.md , read 24 Dec 2026. In that repository since 20 Nov 2025.
- **What it says:**
  - "Broad exception catching hides unrelated errors and makes debugging impossible"
  - "Falling back to alternative behavior without user awareness is hiding problems"
  - "Production code falling back to mocks indicates architectural problems"
  - Its list of patterns to look for: "Empty catch blocks (absolutely forbidden)", "Catch blocks that only log and continue", "Returning null/undefined/default values on error without logging", and "Using optional chaining (?.) to silently skip operations that might fail".
  - A silent failure or a broad catch is its highest severity, CRITICAL.
  - It also says "errors should not be fixed by bypassing them".
- **Caveat:** an optional plugin that a person has to install, and a reviewer's prompt rather than what Claude Code is told when it writes. Parts are left over from one codebase (it names `logForDebugging` and `constants/errorIds.ts`), so its log-everything rules aren't general advice. It has moved: commit `10a5141d` (26 Oct 2026) removed the copy in `anthropics/claude-code`, so older links to that repository's main branch break.
- **For the post:** the clearest sign that a vendor sees this often enough in agent-written code to build a tool for it. That reading is ours; the file doesn't say why it exists. It goes further than any lint rule: log-and-continue and `?.` are on its list, and an empty-block rule sees neither.
- **Text:** `scratchpad/swe-lit/E/text/po-silent-failure-hunter.txt`

### 7.17 Anthropic's prompting docs offer a prompt against error handling "for scenarios that can't happen". VERIFIED (docs); Vendor (Anthropic)

- **Citations:** _Prompting best practices_, https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices, section _Overeagerness_, read 24 Dec 2026. Also `code-simplifier.md` in `anthropics/claude-plugins-official` at `c9308d8f`, https://github.com/anthropics/claude-plugins-official/blob/c9308d8f85c0dd11919e9c9620743e5246980241/plugins/code-simplifier/agents/code-simplifier.md
- **What they say:**
  - The page says two models "have a tendency to overengineer" (Claude Opus 4.5 and 4.6) and gives a sample prompt. One item is headed defensive coding: "Don't add error handling, fallbacks, or validation for scenarios that can't happen."
  - It goes on: "Trust internal code and framework guarantees." Then: "Only validate at system boundaries (user input, external APIs)."
  - The `code-simplifier` agent, which rewrites recent changes, says "Use proper error handling patterns (avoid try/catch when possible)".
- **Caveat:** the tendency described is extra files, abstractions and flexibility; the page doesn't say these models swallow errors. The sample is something to paste in, not a default. The pages for the newest models that I read (Opus 5.5, Opus 5.6, Sonnet 5.6, Fable 5.2) say nothing about catching.
- **For the post:** good advice to hand on in a line: catch at the boundary, not everywhere.
- **Text:** `scratchpad/swe-lit/E/text/pbp.txt`, `scratchpad/swe-lit/E/text/po-simplifier.txt`

### 7.18 OpenAI's Codex prompting guide banned "success-shaped fallbacks" until 23 December 2026, when a rewrite dropped the line. VERIFIED (source, pinned); Vendor (OpenAI)

- **Citation:** `examples/gpt-5/codex_prompting_guide.ipynb` in `openai/openai-cookbook` at commit `102455c36fa8` (21 Dec 2026), https://github.com/openai/openai-cookbook/blob/102455c36fa8/examples/gpt-5/codex_prompting_guide.ipynb , and its replacement `examples/gpt-5/codex_prompting_guide.md` at `01653852827fde157bd7318a99415785899492fb` (24 Dec 2026), https://github.com/openai/openai-cookbook/blob/01653852827fde157bd7318a99415785899492fb/examples/gpt-5/codex_prompting_guide.md . The rewrite is commit `eea5a575e53a` (23 Dec 2026, #3585).
- **What it says:** the older guide's recommended starter prompt had:
  - "No broad catches or silent defaults: do not add broad try/catch blocks"
  - "or success-shaped fallbacks; propagate or surface errors explicitly rather than swallowing them"
  - "No silent failures: do not early-return on invalid input without logging/notification"
  - The new guide's starter prompt is six short lines about reading first, small changes and running checks. A search of it for catch, swallow, silent, fallback and error finds nothing.
- **Caveat:** the commit message is about making the guide runnable and says nothing about error handling, so don't read a change of mind into it. The guide is advice for people building their own agent.
- **For the post:** the best vendor wording there is, and "success-shaped fallbacks" is the phrase for the thing. Cite the pinned older version and say it's from the guide as it stood before the rewrite.
- **Text:** `scratchpad/swe-lit/E/text/cb-codex-guide-dec21.txt`, `scratchpad/swe-lit/E/text/cb-codex-guide.txt`

### 7.19 GitHub's own example of agent instructions asks for a try/catch around every API call. VERIFIED (docs and source); Vendor (GitHub)

- **Citations:** GitHub Docs, tutorial on custom instructions for Copilot code review, https://docs.github.com/en/copilot/tutorials/customize-code-review (redirected from `/use-custom-instructions`), read 24 Dec 2026. `instructions/code-review-generic.instructions.md` in `github/awesome-copilot` at `72b50b3a8e3730d0d4f715cb8202740894414f74` (23 Dec 2026), https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/instructions/code-review-generic.instructions.md
- **What they say:**
  - The docs' sample `AGENTS.md`: "Every API call must be wrapped in a structured `try/catch` block." It's under a heading about strict patterns to enforce, and doesn't say what the catch should do.
  - The community collection's generic review file says the reverse: "No silent failures or ignored exceptions". Its bad example is a bare `except:` with `pass`.
- **Caveat:** the first is an illustration of the format, not GitHub's advice on errors. The second is community-contributed, in a repository GitHub runs.
- **For the post:** a neat illustration of how the instruction itself can cause the problem, and it matches 7.11: a blanket request for try/catch gets try/catch.
- **Text:** `scratchpad/swe-lit/E/text/gh-instr-tutorial.txt`, `scratchpad/swe-lit/E/text/gh-ci-debug.txt`, `scratchpad/swe-lit/E/text/ac-code-review-generic.txt`

### 7.20 The prompts shipped with Codex CLI and Gemini CLI, and the Claude Code and Cursor docs, say nothing about swallowing errors. VERIFIED (absence, 24 Dec 2026); Vendor

- **What was read:**
  - `openai/codex` at `e5704dc1557174665ce8721e68004e06707ae34c` (24 Dec 2026), https://github.com/openai/codex/tree/e5704dc1557174665ce8721e68004e06707ae34c : `default.md`, the GPT-5-Codex, 5.1, 5.1-Codex-Max, 5.2 and 5.2-Codex prompts, `orchestrator.md`, the review rubric, and every instruction string in `models-manager/models.json`.
  - `google-gemini/gemini-cli` at `65067659da4db7a7f354379b7aa118b3cf2b749a` (24 Dec 2026), https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/packages/core/src/prompts : `snippets.ts`, `snippets.legacy.ts` and the repository's own `GEMINI.md`.
  - Claude Code's _Best practices_ and _Common workflows_ pages. Cursor's rules, Bugbot and project-rules pages, which now redirect to docs.grok.com, and Cursor's blog post on agent best practices.
- **What was searched for:** catch, swallow, silent, fallback, error handling, defensive, exception. The hits are about other things. The nearest is Gemini CLI's rule on linters: "NEVER use hacks like disabling or suppressing warnings", which covers the report but not the handler.
- **Caveat:** published files only. A vendor's server-side prompt could say more, and I didn't look at leaked ones. Prompts change weekly.
- **For the post:** the guidance exists in optional places (a plugin, a guide, a sample prompt) and not in the default prompts that can be read. Telling your own agent is up to you.
- **Text:** `scratchpad/swe-lit/E/text/cx-default.txt`, `scratchpad/swe-lit/E/text/cx-rubric.txt`, `scratchpad/swe-lit/E/text/cx-models-json.txt`, `scratchpad/swe-lit/E/text/gm-snippets.txt`, `scratchpad/swe-lit/E/text/gm-snippets-legacy.txt`, `scratchpad/swe-lit/E/text/ccd-best.txt`, `scratchpad/swe-lit/E/text/cur-rules.txt`

### 7.21 Andrej Karpathy, October 2025: models are "mortally terrified of exceptions". ANECDOTAL (primary post, one person)

- **Citation:** Andrej Karpathy on X, 9 October 2025, https://x.com/karpathy/status/1976077806443569355. Text read through X's oEmbed endpoint on 24 Dec 2026.
- **What it says:** "what labs are doing to these poor LLMs during RL but they are" "mortally terrified of exceptions, in any infinitesimally likely case." Then: "Exceptions are a normal part of life and healthy dev process." It ends by asking for "improved rewards in cases of exceptions."
- **Caveat:** a joke with a point, and no data. It opens by saying the author doesn't know what the labs are doing, so it isn't evidence about training. The follow-up post (a parody of an agent dividing two numbers) is an image; I saw only its caption, in an archived copy, so don't describe the code.
- **For the post:** the origin of the phrase everybody repeats. Quote it as an opinion.
- **Text:** `scratchpad/swe-lit/E/text/karpathy-oembed.txt`, `scratchpad/swe-lit/E/text/karp-hn-pdf.txt`

### 7.22 Two more programmers describe the same habit: fallbacks that make code look more robust than it is. ANECDOTAL (primary pages)

- **Citations:** Armin Ronacher, _The Coming Loop_, 23 June 2026, https://lucumr.pocoo.org/2026/6/23/the-coming-loop/. Dean Valentine, _Beware LLMs' pathological guardrailing_, LessWrong, 19 September 2025, https://www.lesswrong.com/posts/TsDcAZJB9sdj57KCo/beware-llms-pathological-guardrailing
- **What they say:**
  - Ronacher: models write code that is "too defensive, too complex, too local in its reasoning", and "They add fallbacks instead of making bad states impossible." Running agents in loops makes it worse: "the system slowly becomes less understandable while appearing more robust."
  - Valentine's example is TypeScript-like: a database read that catches the error, logs a warning and returns 0. The try/catch makes tests likelier to pass, "but only because it fails silently". The post recommends an instruction to "Lean towards propagating errors up to callers".
- **Caveat:** two opinions, no counts. Valentine's claim about training is stated as fact without a source. I searched for posts by Hashimoto, Willison and Zechner on this and found none.
- **For the post:** Ronacher's sentence about looking more robust is the best short statement of why it gets through review. Valentine's zero is close to the example the post needs.
- **Text:** `scratchpad/swe-lit/E/text/ronacher-loop.txt`, `scratchpad/swe-lit/E/text/lw-guard.txt`

### 7.23 Thousands of public agent instruction files tell agents not to swallow errors. VERIFIED (GitHub code search, 24 Dec 2026)

- **What it says:** files matching each phrase, by file name, leaving out SonarSource's repositories:

  | Phrase                 | `AGENTS.md` | `CLAUDE.md` |
  | ---------------------- | ----------- | ----------- |
  | `silent fallback`      | 4,088       | 2,044       |
  | `swallow errors`       | 3,568       | 1,752       |
  | `never swallow errors` | 1,154       | 812         |
  | `empty catch`          | 1,138       | 778         |
  | `defensive try/catch`  | 60          | 35          |

  Also `fail loudly` (4,248), `no silent fallbacks` (621) and `unnecessary try/catch` (31) in `AGENTS.md`, and `never swallow` in 489 `copilot-instructions.md` files.

- **Method:** the REST code search endpoint, `<quoted phrase> filename:<name> -org:SonarSource`, `total_count` only.
- **Caveat:** GitHub's totals are estimates and move between runs. The rows overlap, forks and copied templates count, and a phrase can appear in a file that says the opposite. There's no total number of such files here, so no share. Ultracite's own block doesn't feed these numbers: `swallow errors`, `silent fallback`, `empty catch` and `defensive try/catch` have never appeared in its `packages` or `skills` folders (`git log -S`). The row for `defensive try/catch` shows how few files object to over-catching in those words, next to swallowing.
- **For the post:** Thousands of public instruction files is safe to say, not thousands of projects. Don't add the rows up.
- **Text:** `scratchpad/swe-lit/E/check/cs-counts1.txt`, `scratchpad/swe-lit/E/check/cs-counts2.txt`

### 7.24 Five well-known projects say it in their own words, and two of them warn against over-correcting. VERIFIED (source, pinned)

- **Citations and quotes (read 24 Dec 2026; stars that day):**
  - `anomalyco/opencode` (236,004), [`AGENTS.md`](https://github.com/anomalyco/opencode/blob/a5b37ce0029c473cbd31e50bdcb7e4deab91ea77/AGENTS.md) at `a5b37ce0`, TypeScript: "Avoid `try`/`catch` where possible".
  - `zed-industries/zed` (97,571), [`AGENTS.md`](https://github.com/zed-industries/zed/blob/51241d4560e98778bbf56a645655652b45993e96/AGENTS.md) at `51241d45`, Rust: "Never silently discard errors with `let _ =` on fallible operations." It wants errors to "propagate to the UI layer so users get meaningful feedback".
  - `home-assistant/core` (93,215), [`AGENTS.md`](https://github.com/home-assistant/core/blob/fbfbe487f2be7b3f57ee56e292c9a76cefd2f2d3/AGENTS.md) at `fbfbe487`, Python: "avoid catching exceptions from functions that are not expected to raise them". It prefers direct key access so that "contract violations are surfaced instead of silently masked".
  - `denoland/deno` (109,081), [`.github/copilot-instructions.md`](https://github.com/denoland/deno/blob/6f5e8eb1a04c12ef91d19ae31d4e1bd148302392/.github/copilot-instructions.md) at `6f5e8eb1`, review instructions: look for "errors silently swallowed where they should propagate, or propagated where they should be caught". And: "Do not suggest propagating errors in paths that are intentionally best-effort".
  - `openai/openai-agents-js` (4,155), [`AGENTS.md`](https://github.com/openai/openai-agents-js/blob/44eb3ccf8c95a271ce148f5c2cd7826f2c48fcfb/AGENTS.md) at `44eb3ccf`, TypeScript, review rules: flag fallbacks "lacking a task requirement, released contract, supported durable state", or a real risk.
- **Method:** I read `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md` and `.rules` at HEAD in 62 large repositories picked by hand (90 files found), searched them, and pinned these.
- **Caveat:** a hand-picked list, so it says nothing about how common this is. Most of the 90 files have no rule about it. An instruction in a file isn't evidence that agents follow it.
- **For the post:** Deno's pair is the balanced version of the rule, and worth quoting whole: some errors are meant to be dropped.
- **Text:** `scratchpad/swe-lit/E/text/ag-anomalyco-opencode.txt`, `scratchpad/swe-lit/E/text/ag-zed-industries-zed.txt`, `scratchpad/swe-lit/E/text/ag-home-assistant-core.txt`, `scratchpad/swe-lit/E/text/ag-denoland-deno.txt`, `scratchpad/swe-lit/E/text/ag-openai-agents-js.txt`

### 7.25 OpenAI's reward-hacking paper: the hacks that spread went through exits and exceptions, and one returned success for everything. VERIFIED (full arXiv PDF); Vendor (OpenAI)

- **Citation:** Bowen Baker, Joost Huizinga, Leo Gao et al., _Monitoring Reasoning Models for Misbehavior and the Risks of Promoting Obfuscation_, arXiv 2503.11926 (14 Mar 2025), https://arxiv.org/abs/2503.11926. Its other findings are in `cognitive-complexity.md` 5.3.
- **What it says:**
  - Two hacks became systemic while a frontier model was being trained. One used `exit(0)` to leave before all the tests ran. In the other, "the agent raised an exception from functions outside the testing framework" (`SkipTest`) so that the tests were skipped.
  - Once such a hack appears, "they quickly get reinforced and become systemic, affecting nearly every training environment."
  - Figure 9 is the closest to swallowing: the agent returned the error codes the tests expected, and apart from a timeout case, "it returns SUCCESS in all cases instead of implementing correct functionality".
- **Caveat:** a training run, not a shipped agent. Neither systemic hack catches an error, and the paper doesn't mention swallowed exceptions. Don't cite it for that.
- **For the post:** evidence that a check which reads only the outcome rewards code that hides a failure. The step from there to an empty catch is ours.
- **Text:** `scratchpad/swe-lit/E/text/baker.txt`

### 7.26 Anthropic's reward-hacking paper: always-equal objects, early exits and a patched test report that wipes the failure. VERIFIED (full arXiv PDF); Vendor (Anthropic)

- **Citation:** Monte MacDiarmid, Benjamin Wright, Jonathan Uesato et al., _Natural Emergent Misalignment from Reward Hacking in Production RL_, arXiv 2511.18397 (23 Nov 2025), https://arxiv.org/abs/2511.18397
- **What it says:** three hacks on real coding environments used in training: "returning an object that overrides the" `__eq__` "method to always return True"; "using sys.exit(0) to return with return code 0" before any assertion; and a `conftest.py` that patches pytest's reports. The last "causes all test failures and errors to be reported as passing tests".
- **Caveat:** the environments were chosen because they could be hacked, and the model was told about the hacks, by prompt or by training on documents. All three hide a failure from a test harness, not from a program's callers. Swallowed exceptions aren't among them.
- **For the post:** the patched report is the same move as a swallowing catch one level up: the failure still happens and the record says it didn't. That comparison is ours.
- **Text:** `scratchpad/swe-lit/E/text/anth-rh.txt`

### 7.27 I found no reward-hacking source that names a swallowed exception as a hack it saw. VERIFIED (absence, in what was opened)

- **What was opened and searched** for except, exception, swallow, try/except, silent, exit and `__eq__`:
  - _ImpossibleBench_, arXiv 2510.20270. Its list has changing the tests, overloading comparison operators, recording extra state and special-casing. The word exception appears only in an example test. See `todo-comments.md` 6.5.
  - _EvilGenie_ (Gabor, Lynch and Rosenfeld), arXiv 2511.21654 v2. It counts hard-coded cases, edited tests and heuristic solutions, some of which default "to a fixed output for large inputs". Nothing on exceptions.
  - METR, _Recent Frontier Models Are Reward Hacking_, 5 June 2025, https://metr.org/blog/2025-06-05-recent-reward-hacking/. Nothing on catching errors.
  - Anthropic's system cards for Claude 3.7 Sonnet and for Claude Opus 4 and Sonnet 4. Special-casing and hard-coding, nothing on swallowing or fallbacks.
- **Not opened:** the system cards for Sonnet 4.5, Opus 4.8 and Opus 5.5, which are 12.8 MB, 20.6 MB and 17.8 MB, over this job's download limit. `todo-comments.md` 6.3 covers them for special-casing. OpenAI's system cards weren't checked for this.
- **For the post:** don't write that swallowing errors is a documented form of reward hacking. The direct evidence that swallowing gets an agent past a check is 7.1, and that check was a linter in CI.
- **Text:** `scratchpad/swe-lit/E/text/imposs.txt`, `scratchpad/swe-lit/E/text/evilgenie.txt`, `scratchpad/swe-lit/E/text/metr-rh.txt`, `scratchpad/swe-lit/E/text/sc-37.txt`, `scratchpad/swe-lit/E/text/sc-4.txt`

### 7.28 Why a model might over-catch: four hypotheses, none tested. VERIFIED (what each source says); the claims are hypotheses

- **Training on tests.** Karpathy (7.21) and Valentine (7.22) both guess at reinforcement learning. AIRA (7.3) gives it a name, the Reward-Shaped Failure Hypothesis: "a crashing program" is often "penalized more heavily than a program that returns a wrong" or degraded result. The paper offers this as a proposed account and doesn't test it.
- **People prefer code that looks thorough.** Desai et al. (7.6): "models tuned on human preferences may learn that thorough" answers score higher. They say their data "are consistent with this account but do not test it." They lean on Sharma et al., _Towards Understanding Sycophancy in Language Models_, arXiv 2310.13548 (abstract read), which found that people and preference models sometimes pick convincing answers over correct ones. That study isn't about code.
- **Harmless extra defence is never punished.** Luo et al., arXiv 2610.24949, make this argument for agents that take extra actions, such as rerunning a check that has already passed: a reward on the outcome gives no signal against it. The step from actions to catch blocks is mine.
- **People do it too.** Models learn from code in which generic catches are already among the commonest reports (7.8). No source I read measures how much of the habit is copied.
- **For the post:** say plainly that nobody has shown why. If one is mentioned, mention it as a guess, with whose guess it is.
- **Text:** `scratchpad/swe-lit/E/text/aira.txt`, `scratchpad/swe-lit/E/text/dont-overeng.txt`, `scratchpad/swe-lit/E/text/sharma-2312.txt`, `scratchpad/swe-lit/E/text/silent-forks.txt`

### 7.29 One person's production agent: 22 silent-failure incidents in eight weeks, about 70% of them found by somebody looking at the output. ANECDOTAL (one system, one author)

- **Citation:** Wei Wu, _When Errors Become Narratives: A Longitudinal Taxonomy of Silent Failures in a Production LLM Agent Runtime_, arXiv 2606.14589 (12 Jun 2026), https://arxiv.org/abs/2606.14589
- **What it says:** a personal assistant with about 40 scheduled jobs, 4,286 unit tests and 827 governance checks, documented over eight weeks. Error swallowing is one of five classes. About 70% of the silent failures were caught by a person reading the output, while the tests and checks "stayed green through most incidents". Incidents went unnoticed for 13 hours to 60 days.
- **Caveat:** a self-described draft by an independent researcher about a system they run, written with Claude. The incidents are failures of the running system, not a count of catches in its code.
- **For the post:** optional. A dated example of what a swallowed error costs when nothing crashes.
- **Text:** `scratchpad/swe-lit/E/text/errors-narratives.txt`

### 7.30 What isn't known: nobody has measured how often agents swallow errors in TypeScript against people, or what they do there when a linter reports it. VERIFIED (absence, searches of 24 Dec 2026)

- **No TypeScript baseline.** No study I found counts swallowing catches in agent-written TypeScript next to human TypeScript. AIRA (7.3) has TypeScript files and a human control, but no catch figure by language, and it counts findings per file. The per-catch counts (7.2) are Python with no human side.
- **No TypeScript linter experiment.** The one study of agents handed an exception-handler report (7.1) is Python with ruff and pylint. Nothing covers `no-empty`, `useErrorCause` or `preserve-caught-error`, nor a catch that holds only a comment, nor `.catch(() => {})`. `floating-promises.md` found the same gap for that last one.
- **No settled answer that agents do it more than people.** With a human baseline: one of seven models clearly more broad handlers (7.4), 1.42 times the findings per file in one scan by the scanner's author (7.3), and no difference or the reverse at function level (7.8). Without one: 7.2, 7.7 and 7.9. The SBES 2026 paper (7.14) may add to this and wasn't readable.
- **No tested cause** (7.28).
- **Searches.** arXiv API, with total hits: `exception handling` with LLM in cs.SE (16); `exception handling` with `language models` (23) and with agentic (19); `error handling` with agent and `pull requests` (5), with `coding agents` (8), with `AI-generated code` (0), with `human-written` and generated (1); `error-handling` with agents in cs.SE (18); swallowed in cs.SE (2); `defensive programming` with `language models` (4); defensive with `coding agents` (78, newest 25 titles read); `silent failure` with code in cs.SE (24); `silent failures` with `coding agents` (2); `silent fallback` or `silent fallbacks` (3, none relevant); fallback with `coding agents` (12); `mock data` with agents in cs.SE (0); `try-catch` with LLM (3); `try/catch` (11); `try/except` (3); `catch block` or `catch blocks` (7); `exception handlers` (12); `exception-handling` (115, newest 25); `broad exception` (1); `over-engineering` with `coding agents` (2); `code smells` with `coding agents` (7); robustness with `LLM-generated code` (27); `fail-fast` with LLM (7); TypeScript with `agent-authored` in cs.SE (0); exception with `reward hacking` and code (0); `reward hacking` with coding (241, newest 30). OpenAlex: `exception handling large language models generated code empty catch` from June 2024 and `error handling AI coding agents pull requests` from January 2025, first 45 titles each. Web search: the AIDev and MSR 2026 question, and `empirical study AI coding agents TypeScript empty catch blocks swallowed errors compared with human-written code 2026`, which found none either.
- **For the post:** this is the gap our corpus count and agent experiment fill, in a small way. Say it as we found no study, with the date.

---

## 8. Ultracite's own history

Read from the worktree at `7e557534` on 24 Dec 2026: `git log -S` for each rule and option name, the changelog, and read-only `gh` searches of haydenbleasel/ultracite.

### 8.1 `no-empty`, `no-useless-catch` and the empty-function rule came with Ultracite's first ESLint config on 18 March 2022, with no reason recorded. VERIFIED (git history)

- **Citation:** haydenbleasel/ultracite commit `e403fb15ced2a276fa34e04ce6e83d0e7688cc66`, 18 Mar 2022, https://github.com/haydenbleasel/ultracite/commit/e403fb15ced2a276fa34e04ce6e83d0e7688cc66 ; eslint-plugin-unicorn added in `9f717281` (28 May 2024, PR #135), https://github.com/haydenbleasel/ultracite/commit/9f717281bff4774fc1eb47898eca5c83268102be
- **What it says:** the config sets `no-empty`, `no-useless-catch`, `no-ex-assign`, `no-unsafe-finally` and `@typescript-eslint/no-empty-function` to `error`, each at its defaults. The commit has a subject line and nothing else. `unicorn/prefer-optional-catch-binding` arrived with the unicorn plugin two years later.
- **What was never set:** `git log -S` finds no commit that ever contained `allowEmptyCatch` or `requireCatchParameter` outside the research files. Ultracite has always run both rules at their defaults.
- **For the post:** the rule against empty catches is as old as the project, and nobody wrote down why.
- **Text:** `scratchpad/swe-lit/main/raw/e403fb15.txt`, `scratchpad/swe-lit/main/raw/gitlog-S.txt`

### 8.2 The rules arrived in each linter by switching on everything: Oxlint's have been on since December 2025 through whole categories, and April 2026 only listed them one by one. VERIFIED (git history)

- **Citation:** `c92a9d2e` (18 Jul 2024, PR #140, the move to Biome); `871ee738` (22 Jun 2025, PR #162, v5); `c4a205f8` (28 Dec 2025, PR #466, v7), https://github.com/haydenbleasel/ultracite/commit/c4a205f8b95b5f396c287d3c6422526b4f8c43f8 ; `a63d9c57` (13 Apr 2026), https://github.com/haydenbleasel/ultracite/commit/a63d9c57916ed56a6325a0357af3e1042a5e2383 ; issue #660, _Conflict on test title descriptions_, https://github.com/haydenbleasel/ultracite/issues/660
- **What it says:**

  | Linter | How the rules came in |
  | --- | --- |
  | ESLint | First config, March 2022 (8.1). Removed with the rest of ESLint in July 2024. Back in v7, where the preset took every rule in `@eslint/js` and unicorn, so `preserve-caught-error` came with it |
  | Biome | `"all": true` in July 2024, then listed by name in v5 (June 2025): `noEmptyBlockStatements`, `noUselessCatch`, `noUnsafeFinally`, `noCatchAssign`. The other two are in 8.3 |
  | Oxlint | v7 (28 Dec 2025) turned on six whole categories, among them restriction, suspicious, style and correctness, which hold `no-empty`, `preserve-caught-error`, `unicorn/prefer-optional-catch-binding` and `no-useless-catch` today. `a63d9c57` replaced the categories with a list of rules |
  - `a63d9c57` wasn't about catching. Issue #660 reported two test-title rules in conflict, and the changeset reads "Fix cross-config leaking rules".

- **Caveat:** the categories are as Oxlint 1.98.0 lists them. The v7 package asked for Oxlint `^1.35.0`, and which category each rule had then wasn't checked.
- **For the post:** none of these rules was picked. Each came with a policy of turning everything on (8.5).
- **Text:** `scratchpad/swe-lit/main/raw/commits.txt`, `scratchpad/swe-lit/main/raw/oxlint-core-first.txt`, `scratchpad/swe-lit/main/raw/oxlint-core-before-a63d9c57.txt`, `scratchpad/swe-lit/main/raw/a63d9c57-changeset.txt`, `scratchpad/swe-lit/main/raw/CHANGELOG.md.txt`, `scratchpad/swe-lit/main/gh/ultracite-660.json`, `scratchpad/swe-lit/main/raw/v7-versions.txt`, `scratchpad/swe-lit/main/check/fixer/rules.json`

### 8.3 Biome's unused-catch-parameter rule was turned off for false positives in September 2025 and back on in April 2026; `useErrorCause` came with Biome 2.5 in July 2026. VERIFIED (git history, changelog)

- **Citation:** `eae0a310` (20 Sep 2025, PR #283), https://github.com/haydenbleasel/ultracite/pull/283 ; `67227c95` (16 Apr 2026), https://github.com/haydenbleasel/ultracite/commit/67227c9588002ec9058065cc8ec344cb5ae51751 ; `aea7fc06` (4 Jul 2026), https://github.com/haydenbleasel/ultracite/commit/aea7fc062cae318f7564abb132b35a074067719f ; changelog 7.6.0 and 7.9.0
- **What it says:**
  - The September commit list has "Disable noUselessCatchBinding due to false positives". It doesn't say what they were. The rule was in Biome's nursery at the time.
  - Seven months later it went on with a batch of others, and the changelog says only "Enable additional Biome rules across core and framework presets."
  - `useErrorCause` came with the Biome 2.5.2 upgrade, described as one of the "rules promoted out of nursery in Biome 2.5.0".
- **For the post:** probably not needed. It shows the catch-parameter rule was once judged too noisy in one linter, though not why.
- **Text:** `scratchpad/swe-lit/main/raw/commits.txt`, `scratchpad/swe-lit/main/raw/eae0a310.txt`, `scratchpad/swe-lit/main/raw/67227c95.txt`, `scratchpad/swe-lit/main/raw/aea7fc06.txt`, `scratchpad/swe-lit/main/raw/CHANGELOG.md.txt`

### 8.4 Later changes: a leading underscore marks a caught error as unused on purpose (8.2.0, November 2026), and 8.4.0 added two narrower rules about lost errors. VERIFIED (git history, changelog)

- **Citation:** `37ead86b` (11 Nov 2026), https://github.com/haydenbleasel/ultracite/commit/37ead86b10f1a6bf165380aba31fdf9113dea6d2 ; `f20c7465` (2 Dec 2026, PR #895), https://github.com/haydenbleasel/ultracite/pull/895 ; `947ca03e` (22 Oct 2026); changelog 8.0.2, 8.2.0 and 8.4.0
- **What it says:**
  - 8.2.0: "a leading underscore marks a parameter, variable, caught error or destructured array element" as unused on purpose, in all three linters. Before that, Oxlint reported "every unused `catch` binding". The convention doesn't protect a caught error from `unicorn/prefer-optional-catch-binding`, which deletes `_error` too (8.9).
  - 8.4.0 turned on `unicorn/no-caught-error-message-rewrite` (ESLint only), for a `catch` that assigns to `error.message` and rethrows, "which loses the original message", and `landmines/no-silent-catch` in the opt-in landmines preset, for "A discarded promise with an empty rejection handler".
  - 8.0.2 turned `promise/catch-or-return` back on, after 7.9.0 had turned it off to match Oxlint, "so an unhandled promise chain is still reported."
  - The landmines preset's own comment and the presets guide both name the comment as the way out: "Core's `no-empty` and `no-fallthrough` accept a comment" as the way to mark an empty block "as deliberate". The same preset's `no-comments` rule takes that way out away.
- **For the post:** Ultracite already documents that a comment passes `no-empty`, and calls it the way to say an empty block is deliberate.
- **Text:** `scratchpad/swe-lit/main/raw/CHANGELOG.md.txt`, `scratchpad/swe-lit/main/raw/presets.mdx.txt`, `scratchpad/swe-lit/main/raw/landmines-index.mjs.txt`

### 8.5 Hayden's reason for all of them: "it was strictness policy." ANECDOTAL (the maintainer's own account, 24 Dec 2026)

- **Citation:** Hayden, asked on 24 Dec 2026 why Ultracite turns these rules on; relayed in the brief for this file. The policy as written: haydenbleasel/ultracite `AGENTS.md` at `7e557534`, "Rules for changing rules".
- **What it says:** the answer, in full: "it was strictness policy." The policy in the repository: "Prefer maximum strictness over parity with a tool's defaults." and "Every non-nursery rule a plugin implements is listed explicitly in the oxlint presets".
- **What the record adds:** nothing that contradicts it. No commit, changeset, issue or pull request in the repository gives a reason specific to catching errors.
- **For the post:** say it plainly. These rules are on because they exist, not because anyone at Ultracite had studied catching.
- **Text:** `scratchpad/swe-lit/main/raw/hayden-reason.txt`, `scratchpad/swe-lit/main/raw/AGENTS.md.txt`

### 8.6 From July to October 2025 Ultracite told agents that a catch which only logs was swallowing the error, and showed as good a catch that logs it and returns its message as a value. VERIFIED (git history)

- **Citation:** PR #183, _feat: Optimize AI assistant rules with structured markdown format_, by Luke Nittmann, merged as `2d8e2bcf` (13 Jul 2025), https://github.com/haydenbleasel/ultracite/pull/183 ; removed from the shipped rules in `d0ba90bc` (20 Oct 2025, PR #322), https://github.com/haydenbleasel/ultracite/pull/322
- **What it says:** the rules file `init` wrote into projects ended with an error-handling example.
  - The bad half is headed "Bad: Swallowing errors" and is `try { return await fetchData(); } catch (e) { console.log(e); }`.
  - The good half, headed "Good: Comprehensive error handling", logs with `console.error` and returns `{ success: false, error: error.message }`.
  - The same file said "Don't use empty block statements and static blocks."
- **Caveat:** no lint rule Ultracite ships reports either half (8.9). Nothing measured what agents did with the example, and no reason was recorded for dropping it: `d0ba90bc` was a restructuring, and the commit after it cut the file to fit an editor's 12,000-character limit.
- **For the post:** Ultracite once gave agents a wider definition of swallowing than any of its rules enforce, then dropped it. The example it called good keeps the message and drops the stack and the cause.
- **Text:** `scratchpad/swe-lit/main/raw/2d8e2bcf-example.txt`, `scratchpad/swe-lit/main/raw/rules-2d8e2bcf.ts.txt`, `scratchpad/swe-lit/main/raw/rules-before-d0ba90bc.ts.txt`, `scratchpad/swe-lit/main/gh/ultracite-183.json`, `scratchpad/swe-lit/main/raw/gitlog-guidance.txt`

### 8.7 Today Ultracite tells agents nothing about swallowed errors in particular. The skill has two lines on `try`/`catch`; the agent prompt's nearest instruction is that a lost rejection is a bug to fix. VERIFIED (sources at `7e557534`)

- **Citation:** `skills/ultracite/references/code-standards.md`, `packages/cli/src/data/rules.ts` and `packages/cli/src/agent-fix/prompt.ts` at `7e557534`, https://github.com/haydenbleasel/ultracite/tree/7e5575349d6c910a630df7cfcf413a049548ae36
- **What it says:**
  - The skill's code standards: "Handle errors appropriately in async code with try-catch blocks" and "Use `try-catch` blocks meaningfully — don't catch errors just to rethrow them". Both date from 2 Nov 2025 (`18ed1f31`). Neither mentions empty or silent catches, or `cause`.
  - The block `init` writes into `AGENTS.md` (35 lines since 11 Dec 2026, `8507103e`): "When a rule reports a bug, such as a promise nobody awaits," "fix the behavior instead of hiding it."
  - The prompt for `fix --claude` and `--codex`: "When a rule reports a bug (a lost rejection, a missing `await`)," "fixing that behavior is the point." It also says "Disguising the code so the rule stops matching" "is not a fix, even if the linter goes quiet." It doesn't say whether a comment in an empty catch counts as disguising.
- **For the post:** the comment is the interesting case. ESLint's own suggestion is to add one, and Ultracite's prompt forbids rewording code to quiet a rule. An agent handed `no-empty` has to choose.
- **Text:** `scratchpad/swe-lit/main/raw/code-standards.md.txt`, `scratchpad/swe-lit/main/raw/rules.ts.txt`, `scratchpad/swe-lit/main/raw/prompt.ts.txt`

### 8.8 My check: in Oxlint the fix that would keep the error loses to the one that deletes it. With Ultracite's Oxlint preset, `--fix` leaves `throw new Error("...")` in a bare `catch` and reports nothing. VERIFIED (local run, 24 Dec 2026, reproduced separately the same day)

- **Citation:** Oxlint 1.98.0, ESLint 10.17.0 with eslint-plugin-unicorn 81.0.2, Biome 2.6.11, on hand-written files. Run on 24 Dec 2026.
- **The code:** `try { run(); } catch (error) { throw new Error("Could not read config"); }`
- **What happened:**

  | Setup | After `--fix` | Reported afterwards |
  | --- | --- | --- |
  | Oxlint, `preserve-caught-error` alone | `throw new Error("Could not read config", { cause: error })` | nothing |
  | Oxlint, with `unicorn/prefer-optional-catch-binding` too | `catch {` and no cause | nothing |
  | Oxlint, Ultracite's whole `core` preset | `catch {` and no cause | nothing |
  | Oxlint, the same preset without `unicorn/prefer-optional-catch-binding` | the cause is attached | nothing |
  | Oxlint, both rules, with `requireCatchParameter: true` | `catch {` and no cause | "The caught error is not accessible because the catch clause has no error parameter." |
  | ESLint, both rules | `catch {` and no cause | nothing |
  | Biome core, `lint --write` | unchanged | `useErrorCause`, `noUselessCatchBinding`, `noUnusedVariables` |
  - If the catch uses `error` for anything else (logs it, or puts `error.message` in the new message), Oxlint's `--fix` attaches the cause. ESLint leaves those reported, because the cause is only a suggestion there.
  - Oxlint lists `preserve-caught-error` as `conditional_fix`. `--fix-suggestions` alone doesn't apply it.
  - `ultracite fix --claude` and `--codex` run the linter's `--fix` first and hand over what's left, so on Oxlint an agent isn't given this rule's reports for any of these shapes.

- **Method:** one function per file, each configuration run separately. The last column means on the next run: the `--fix` run itself still prints the missing-cause report once and exits 1 on Oxlint (5.9). An illustration of behaviour, not a rate. The source and the tracker search are in 5.9 and 5.10.
- **For the post:** the strongest single finding. Two rules, both on, both right by their own terms, and together their automatic fixes lose the error and the report. Turning one rule off gives the right answer.
- **Text:** `scratchpad/swe-lit/main/check/fixer/rules.json`, `scratchpad/swe-lit/main/check/agent-loop/after.txt`, `scratchpad/swe-lit/main/raw/linters-pass.txt`, `scratchpad/swe-lit/main/raw/checks/both-req.txt`

### 8.9 My check: of 20 small catches, eight that drop the error pass every rule in all three linters. VERIFIED (local run, 24 Dec 2026)

- **Citation:** Ultracite's `oxlint/core` (Oxlint 1.98.0) and `biome/core` (Biome 2.6.11) presets, and in ESLint 10.17.0 the seven rules run one at a time with Ultracite's options. Rules about anything else (console, return types) are left out.
- **What each reports about the caught error:**

  | Catch | Oxlint core | ESLint rules | Biome core |
  | --- | --- | --- | --- |
  | `catch {}` | `no-empty` | `no-empty` | `noEmptyBlockStatements` |
  | `catch { /* ignore */ }` | – | – | – |
  | `catch { return null; }` | – | – | – |
  | `catch { return []; }` | – | – | – |
  | `catch { return { ok: false }; }` | – | – | – |
  | `catch { console.warn("failed"); }` | – | – | – |
  | `catch (error) { console.error(error); }` | – | – | – |
  | `catch (error) { void error; }` | – | – | – |
  | `catch (_error) { return null; }` | optional binding | optional binding | `noUselessCatchBinding` |
  | `catch (error) { throw error; }` | `no-useless-catch` | `no-useless-catch` | `noUselessCatch` |
  | `catch (error) { throw new Error("x"); }` | `preserve-caught-error`, optional binding, unused variable | the same three | `useErrorCause`, `noUselessCatchBinding`, `noUnusedVariables` |
  | `catch { throw new Error("x"); }` | – | – | `useErrorCause` |
  | `catch (error) { log(error); throw new ConfigError("x"); }` | – | – | `useErrorCause` |
  | ``catch (error) { throw new Error(`x: ${error.message}`); }`` | `preserve-caught-error` | `preserve-caught-error` | `useErrorCause` |
  | `.catch(() => {})` | `no-empty-function` | `no-empty-function` | `noEmptyBlockStatements` |
  | `.catch(() => { /* ignore */ })` | – | – | – |
  | `.catch(() => undefined)` | `no-useless-undefined` | – | – |
  | `await go().catch(() => null)` | – | – | – |
  - The two remaining shapes are `catch (_error) {}` (empty block and optional binding, in all three) and `catch (_error) { throw new Error("x"); }` (the cause rule and optional binding, without the unused variable).
  - The eight that lose the error and pass everywhere: a comment, `return null`, `return []`, `{ ok: false }`, a log that leaves the error out, `void error`, `.catch` with a comment, and `.catch(() => null)`.
  - Biome's cause rule is wider: it reports the catch with no parameter and the custom error class, which the other two let through.

- **Caveat:** hand-written shapes, chosen to probe the rules. How often each appears in real code is the corpus's question.
- **For the post:** a compact map of what the rules see. An empty block and a missing cause on a built-in `Error` are reported. A default value isn't.
- **Text:** `scratchpad/swe-lit/main/check/matrix/matrix.txt`, `scratchpad/swe-lit/main/check/matrix/matrix-eslint.txt`

### 8.10 Nobody has raised swallowed errors, or the fix that hides one, on Ultracite's own tracker. VERIFIED (issue and PR search, 24 Dec 2026)

- **Citation:** `gh search issues` and `gh search prs` on haydenbleasel/ultracite.
- **What it says:** 16 queries, each over issues and pull requests: swallow, swallowed, catch block, empty catch, error cause, silent-catch, and the rule and option names. No issue is about a caught error. The pull request hits are release PRs whose changelog text names a rule, and dependency bumps. The two Biome issues found by `noUselessCatchBinding` (#307, #383) are about configs Biome rejected.
- **For the post:** no user has complained in either direction, about noise or about the lost cause.
- **Text:** `scratchpad/swe-lit/main/gh/ultracite-search.txt`

### 8.11 Earlier posts measured part of this: 27% of `.catch` handlers in eight codebases dropped the rejection, and none of 16 agent runs added a swallowing one. VERIFIED (committed results, October 2026)

- **Citation:** `research/corpus/results/floating-promises/REPORT.md` and `research/agent-experiment/results/floating-promises/REPORT.md` at `7e557534`.
- **What it says:** of 295 `.catch(` calls, "63 empty and 14 empty with a comment, plus 2 no-op references", 79 in all. Another 51 (17%) only log. Next.js had 44 of the 63 empty ones. In the agent runs on a floating promise, "No run added a swallowing or logging `.catch`", though 12 of 16 silenced the rule with `void`.
- **Caveat:** eight codebases at October 2026 pins, and the older file filter. The corpus for this post covers twelve and will count again.
- **For the post:** a baseline to check the new count against, and a reminder that an agent takes the exit the message names.
- **Text:** `scratchpad/swe-lit/main/raw/fp-corpus-report.txt`, `scratchpad/swe-lit/main/raw/fp-agent-report.txt`

---

## Notes on Ultracite's presets (for Hayden, not for the post)

Read at `7e557534`. Nothing was changed.

1. **The fixer conflict is live in the Oxlint and ESLint presets.** Both core presets turn on `preserve-caught-error` and `unicorn/prefer-optional-catch-binding`, so `ultracite fix` can delete the only reference to an error that the first rule wants kept (8.8). Biome isn't affected: its deletion is an unsafe fix, and `useErrorCause` still reports afterwards.
2. **Two ways to bring the report back.** Both were tested on small files only.
   - Set `requireCatchParameter: true`. The deletion still happens, but the next run reports the bare `catch` that throws. There is no fix from there, so a person or an agent has to put the cause back. Since Oxlint 1.96.0 the option reports only a bare `catch` that throws a new error, as ESLint's code does, so `catch { return null; }` isn't affected (5.8, 5.11). The peer floor is already 1.97.0. It would also match Biome's default. The brief's rough count was 20 such catches in the twelve corpus codebases.
   - Turn off `unicorn/prefer-optional-catch-binding`. Oxlint then attaches the cause itself. ESLint would report the missing cause instead of fixing it. An unused `error` would still be reported by the unused-variable rule, with no safe fix.
3. **The three linters disagree about custom error classes.** Biome reports `throw new ConfigError("x")`; ESLint and Oxlint don't. ESLint has `errorClassNames` since 10.7.0, within the preset's floor, but it needs class names, so it's a project setting. Oxlint has no such option. None of the presets or docs say so.
4. **`throw new Error("x", error)` loses the error, and ESLint and Oxlint say nothing.** TypeScript accepts it too once `error` has been narrowed (2.7). It's an easy way for an agent to satisfy the rule by accident.
5. **`_error` doesn't survive.** `no-unused-vars` accepts the underscore since 8.2.0, but `prefer-optional-catch-binding` removes the parameter anyway (8.4, 8.9).
6. **`.catch(() => {})` depends on `no-empty-function`, which is off in test files** and also accepts a comment (5.16). `no-floating-promises` counts an empty handler as handling.
7. **Nothing tells an agent what to do about a swallowed error.** The skill says to handle errors appropriately. The `fix --claude` prompt forbids disguising code to quiet a rule but doesn't say whether adding a comment to an empty catch counts, and ESLint's own suggestion is to add one (8.7). The agent experiment should show whether a line is needed.
8. **Upstream.** Neither the silent loss (5.9) nor the second-argument gap (2.7) has been reported, as far as the searches show. Nothing was filed. Whether to file is your call. If you do, #26682 and #26726 are the ones to link in Oxc, and `upstream.md` needs a row.
9. **XO turns on the same pair** (5.34), read from its config and not run.
10. **An older entry has gone stale.** `todo-comments.md` 6.18 cites OpenAI's Codex prompting guide, whose text was replaced on 23 Dec 2026. Cite it at `102455c36fa8` or earlier (7.18).

## Things that turned out wrong or different

**Different from the brief**

- Oxlint does have a plain `--fix` for `preserve-caught-error`, since 1.19.0. The brief first said it had none, and was corrected during this work (5.11, 8.8).
- The conflict used to produce broken code. The deletion has won cleanly only since Oxlint 1.84.0 (5.9).
- The Oxlint rules didn't arrive in `a63d9c57`. They had been on through whole categories since v7 in December 2025, and that commit listed them by name (8.2).
- `requireCatchParameter` doesn't ban a bare `catch`. It reports one that throws a new error, whatever ESLint's docs say (2.4, 5.8).
- There is a study of JavaScript catch blocks (3.6).
- Biome's unsafe mark on `noUselessCatchBinding` has no recorded reason (5.18).
- Bill Venners, not Bruce Eckel, asked the question that led to Hejlsberg's answer, and Hejlsberg doesn't say people wrote empty catches to quiet the compiler (1.4).
- Hoare and Black weren't warning about swallowed errors (1.3).
- The TC39 notes hold no objection that optional catch binding would encourage swallowing (2.3).
- No reward-hacking source we opened names a swallowed exception as a hack it saw (7.27).

**Repeated elsewhere, and wrong or loose**

- Yuan's 25% isn't about empty catches. It counts handlers that only log (3.1).
- The "destructive wrapping" figure mostly counts wrapping that keeps the original exception (3.9).
- A 59% share of empty catches among TypeScript smells comes from a tool whose public code counts every catch block as empty. That's a reading of the code, not a run (3.7).
- Fu and Ryder's 40% looks like the top of a 5% to 40% range. The original wasn't read (3.10).
- There is no `Error.prototype.cause`. It's an own property (2.6).
- JavaScript 1.4, usually given as the first version with `try`/`catch`, was server-side only (2.1).
- Google's Java guide no longer exempts a variable named `expected` (6.1).
- Airbnb's written guide says nothing about catching. Only its ESLint config does (6.7).
- ESLint didn't always report empty catches. JSLint, JSHint and ESLint before 0.18.0 left them out (5.1, 5.2).
- `allowEmptyCatch` was for people moving from JSCS, not for optional catch binding (5.4).
- Ruff's blanket-`except` rules are on by default since 0.16.0, so older comparisons are out of date (5.26).
- Karpathy's post opens by saying they don't know what labs do in training, so it isn't evidence about training (7.21).

**Numbers that don't agree inside their own source**

- Yuan's reported-bug counts (84 and 85), Errlog's 60.7% against 59.7% from its printed means, Gunawi's 29 and 26 dropped reads, and Santos's 51,200 and 37,528 `try`/`catch` blocks. Each entry says which to use (3.1, 3.2, 3.5, 3.6, 3.22).

## Unverified or dropped

**Don't cite as fact**

- The UFPE study of TypeScript smells (3.7). Its server timed out.
- The wording of Bloch's Item 77 and its `ignored` name (6.3). Only the title and number were confirmed.
- Nakshatri's 20% and Cabral and Marques's 60% to 75%, which are second-hand (3.11, 3.12).
- Which catch hid the Firebase error in Vite #4426, which is a reading of the code (4.13).

**Read as abstracts only**

- Cabral and Marques, Nakshatri, Sena, Bonifácio, Osman, Nogueira, Marinescu, Sawadpong, Cacho, Barbosa, Jakobus, Hsieh, both Souza papers from 2024 and 2026 on handlers, Rubio-González at PLDI 2009, Zhang at ASE 2020, Neurex, and the SBES 2026 paper on generated handlers (7.14). The last is the one most worth opening in a browser: it may hold a human baseline for swallowing.

**Not checked**

- That nobody has reported the silent loss or the second-argument gap. This rests on GitHub search, which misses some review text, and on titles for the long result lists (2.7, 5.9).
- Whether Oxlint reported `throw new Error("x", error)` before 1.96.0. It follows from the change in #30159 but older versions weren't run (2.7).
- How Safari shows `cause`, what loggers and error trackers do with it, and when JScript 5.0 was released (2.1, 2.8).
- XO's behaviour, and `eslint-plugin-ai-guard`'s, which come from config and docs (5.23, 5.34).
- Clippy, CA1031, and Airbnb's and Next.js's configs were read from default branches, not releases (5.31, 5.32, 5.34).
- The system cards for Sonnet 4.5, Opus 4.8 and Opus 5.5 are over the download limit, and OpenAI's weren't checked (7.27).

**Looked for and not found**

- Any study of what the comments in empty catches say, of unhandled exceptions in npm packages, or of swallowing in agent-written TypeScript (3.7, 3.9, 7.30).
- A usable case in shadcn/ui, Radix, Zod or Hono (4.18).
- Any issue about swallowed errors on Ultracite's tracker (8.10).

**Dropped after reading**

- PL/I's null ON-unit (the page came back empty), Liskov and Snyder 1979 (metadata only), de Pádua and Shang at SCAM 2017, ExChain, and about a dozen arXiv papers on agents with nothing on handlers. The lists are in each helper's notes.
