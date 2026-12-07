# File names and the rules about them: literature and source notes

Compiled 2026-12-06 for the Ultracite research post on file naming rules. The three focus rules: eslint-plugin-unicorn's `filename-case` (and Oxlint's port of it), eslint-plugin-github's `filenames-match-regex`, and Biome's `useFilenamingConvention`, which Ultracite sets to kebab-case with `requireAscii`. Around them: the route-file exemptions in the framework presets (`packages/cli/config/shared/route-filenames.mjs` and the tanstack, remix and astro presets), the alternatives Ultracite doesn't use (eslint-plugin-filenames, eslint-plugin-check-file), and the tools that catch case problems without a naming rule (TypeScript's `forceConsistentCasingInFileNames`, webpack's case warnings, `import/no-unresolved`'s `caseSensitive`).

**How to read the tags**

- **VERIFIED**: the primary source (the spec, the PDF, the publisher or arXiv record, the official docs, the tool's source code or published package, the release notes, or the GitHub issue, PR or commit) was opened and the claim found in it.
- **VERIFIED (metadata + abstract)**: the bibliographic record (Crossref, OpenAlex, Semantic Scholar or the publisher page) and the abstract were checked, but not the full text.
- **ANECDOTAL**: a real, primary page exists and says what is reported here, but it is a single user report, project doc, blog post, maintainer's account or vendor document, not a study. Don't present it as a rate or a trend.
- **UNVERIFIED**: only secondary mentions were found. Don't cite these as fact.
- **Vendor** marks research or claims by a company that sells or owns a product in this space: Apple, Microsoft (with GitHub and npm), Google, Meta, Vercel, Netlify, Render, Cloudflare, Expo, JetBrains, Anthropic, OpenAI, Anysphere (Cursor), xAI, VoidZero (Oxc, Vite, Rolldown), Adobe. Not every entry from these companies' open source projects carries the tag; it marks the ones where the company's product interest bears on the claim.
- **My check (local run)** marks results of running the tools here, with versions and the folder.

Every quote is copied exactly and is under 15 words. Where a longer sentence matters, it is given as consecutive quoted segments. Double quotes inside a quote are shown as single quotes. Paper and document titles are in italics, not quotes. Every person is named or referred to as they/them.

**How sources were fetched.** Pages and PDFs were found with WebSearch and WebFetch and read from copies saved with unauthenticated `curl` (`scratchpad/filenames-lit/scripts/fetch.sh`: `--max-filesize 10000000`, a generic User-Agent, pandoc or `pdftotext` for the text copy) or read-only `gh api`; every quote was copied from the saved raw text, not from a summary. Each entry's `**Text:**` line names the saved files its quotes come from. The work was split between five helpers and the coordinator: A wrote sections 1 and 2, B sections 3 and 9, C sections 4 and 5, D section 7, E sections 6 and 8, and the coordinator section 10; each helper's header (pinned versions, blocked sources) is kept in `scratchpad/filenames-lit/<letter>/draft.md`.

- **Versions and local runs.** Ultracite at `87537c80` (`87537c805bfa4e2bc620b6a0ac60cfe10814c097`, on `main`), read in the worktree on branch `research/filenames`. Tools, all from the worktree's `node_modules` or the system, on one Mac (macOS 27.2.1, default APFS volume, case-insensitive): Oxlint 1.96.0; ESLint 10.16.0 with eslint-plugin-unicorn 80.0.0, eslint-plugin-github 6.1.2, eslint-plugin-vue 10.13.0 and eslint-plugin-import-x 4.19.0; Biome 2.6.10; TypeScript 6.0.3; git 2.54.0 (Apple Git-157); Node v24.14.1; Bun 1.4.5; esbuild 0.28.1; Rolldown 1.2.13. No Linux machine was used, so every Linux-side claim comes from the sources. Each helper's draft pins the tags and commits it read; the entries repeat the ones they cite.
- **Blocked or partial.** lore.kernel.org served a bot challenge instead of messages (the git 2.30.2 announcement was read through Openwall's oss-security copy, a 2018 thread through marc.info). Apple Developer Forums thread 763405 sits behind a human check and has no Wayback copy. Adobe's help page and the Angular v20 blog post return 403 to curl and were read through Wayback captures. Binkley et al. 2009, Sharif and Maletic 2010, Hora et al. 2018 and Van Rompaey and Demeyer 2009 are cited from their abstracts (the two identifier-style experiments are re-reported with numbers in Binkley et al. 2013, read in full); White et al. 2020 returned 403 and is not used. selaux/eslint-plugin-filenames has no CHANGELOG (404), so its README's changelog was used. The Rails guides weren't fetched (Zeitwerk's README stands in). Biome PRs #1811, #2342 and #4321 were seen only as titles in a search listing. Ultracite issue #287, which the 5.5.3 changelog cites, returns 404.
- **Not run.** eslint-plugin-filenames 1.3.2 doesn't load in ESLint 10, and eslint-plugin-check-file isn't installed, so both were read, not run. The ESLint `astro` preset couldn't be loaded from the scratch folder. webpack, Rollup, Vite and Turbopack weren't run (webpack from source; Rolldown in Rollup's place). TypeScript 7 wasn't checked.
- **Links.** All 331 unique URLs in this file were requested on 6 Dec 2026 with `scratchpad/filenames-lit/scripts/check_urls.py` (results in `scratchpad/filenames-lit/main/check/url-status.txt`). 302 answered 200 or 206 directly. 20 github.com links answered 429 (rate limit) and were confirmed at the same ref through read-only `gh api`. The other 9: the seven DOIs (IEEE answers 202, ACM and Wiley 403 to automated clients) all redirect to the right publisher page and are registered, as the doi.org handle API confirms (`scratchpad/filenames-lit/main/check/doi-handle-check.txt`); the Wiley DOI is percent-encoded because it contains `<` and `>`. Adobe's help page and the Angular v20 blog post answer 403 and are given with Wayback copies, which resolve.
- **How the rules were followed.** `gh` was used read-only (API reads, code search, no writes of any kind). No package-registry command was run: package metadata came from `node_modules` or the packages' repositories. No browser automation. Crossref and OpenAlex were queried without `mailto` and Semantic Scholar without a key; Unpaywall wasn't used. Nothing was installed or committed, and nothing outside `research/bibliography/` in the worktree was edited. Email addresses in saved commits, patches and API responses were redacted before reading.
- **Text in sources aimed at AI agents.** None of it was followed. Cloudflare's docs style guide has an `agent: instructions` block in its front matter; a Vercel knowledge-base page has plugin-install and CLI lines in its front matter; Nuxt's PR template asks for AI disclosure; and the instruction files in section 9 (AGENTS.md, CLAUDE.md, `.cursorrules`) are themselves instructions to agents, read here as data. Some sources were written with AI help, and their entries say so: Ultracite #804 was "Automatically submitted on behalf of the user by an AI agent." (10.5), Oxc PR #23260 says "I used Claude Code to port the tests" (7.8), and Biome PR #12353, the source of Biome's diagnostic note, was "Scanned & generated with AI" (7.12); a maintainer called one comment on TypeScript #64098 AI spam (4.4). Vite issue #964 contains a public test login for a reproduction app; it isn't repeated here.
- **Overlaps.** A few sources appear in two sections from different angles: the case-only rename (2.2 and 2.3 with 8.1 and 8.2, and the hosts' advice in 4.16 to 4.18), git's FAQ (2.6 and 3.7), unicorn's 2016 default (7.1 and 8.20), unicorn's directory check (7.5 and 8.22), github's regex (7.11 and 8.23), webpack's case warning (4.5 and 8.9), and Ultracite's agent prompt and hooks (9.12 to 9.14 and 10.9). The entries cross-reference each other; quote whichever fits the paragraph.

**About the items tagged My check.** These were run on 6 Dec 2026 with the versions listed above; each entry names its folder. They are illustrations on small hand-written files, not rates. The corpus measurements for this topic are being built separately in `research/corpus/results/filenames/`; nothing here depends on them. Move these checks into the harness before putting a number in the post.

**Hayden's account.** Hayden gave the reasons for kebab-case and `requireAscii` in chat on 6 and 7 Dec 2026, after this file was first compiled. 10.14 quotes them and lists the entries that bear on each part; the rest of section 10 records what the commits, issues and changelog show.

---

## Most useful for the post

1. **The platforms disagree by design.** POSIX requires upper and lower case to "retain their unique identities"; macOS and Windows fold case by default; Linux folds only in directories that opt in (ext4 since 5.2, 2019). POSIX's rationale found "No solid evidence" that either choice suits users better. (1.1, 1.6–1.9)
2. **Copy tools lose one of a case pair without a word.** Basu et al. (FAST '23): copied onto a case-insensitive disk, tar, rsync and `cp src/*` keep one of `foo` and `FOO` and drop the other; colliding directories are merged and their permissions mixed. Folding goes beyond ASCII (floß and FLOSS, the Kelvin sign). (3.1, 3.2)
3. **On a default Mac, a case-only rename with plain `mv` never reaches the commit.** `git status` stays clean, and a commit titled "rename Button.tsx to button.tsx and update the import" still holds `Button.tsx`, so Linux CI breaks. `git mv` has recorded it in one step since git 2.0.1 (2014); renames made in a file manager or an editor don't go through it, and Vercel's and Render's advice that `git mv` fails is out of date. (2.2, 2.3, 8.1, 8.2, 4.16–4.18)
4. **One case twin makes every clone on a Mac or Windows dirty.** Since git 2.20 clone warns that paths "have collided", but it succeeds with one file missing and `git status` never comes clean without plumbing. Setting `core.ignoreCase=false` instead commits two copies of one file. (2.4, 2.5)
5. **git's own FAQ recommends the convention.** Since git 2.29 (2020), `gitfaq` says a project "may prefer to adopt a naming convention, such as all-lowercase names," checked by a `pre-receive` hook or CI, because Windows and macOS fold case and git doesn't. (2.6, 3.7)
6. **The failure shows up on someone else's machine.** An Astro site built on Windows failed on Netlify, a shadcn/ui Docker build failed while local and Vercel builds passed, and a 409-file kebab-case migration lost 54 renames on Windows and broke fresh checkouts. Netlify, Vercel and Render all document builds that pass locally and fail on Linux. (8.3–8.6, 4.15–4.17)
7. **Two spellings of one path become two modules.** Node caches modules by resolved filename, so `./foo` and `./FOO` load twice on a case-insensitive disk (a 2014 request to fix it was called unfixable); Vite users hit `instanceof` failures from it; Rolldown bundles the module twice, Bun merges it, and webpack warns only when both spellings meet. (4.5, 4.8, 4.11, 8.11)
8. **TypeScript checks consistency, not the disk.** `forceConsistentCasingInFileNames` (default since 5.0) "doesn't check whether the paths match what's on disk"; it catches a mis-cased import when `include` also lists the real file, misses package imports, and silently drops `Brand.tsx` from a program that also has `brand.ts`. (4.1–4.4, 8.17)
9. **Tools skip the disk check because it costs file-system calls, which leaves the naming rule as the guard.** Next.js removed its case-sensitive-paths plugin for that reason, Vite declined a check as too expensive, and TypeScript cited `realpath`; esbuild does it cheaply. Oxlint has no `no-unresolved`, Biome's `noUnresolvedImports` ignores case, and import-x's `caseSensitive` is off in Ultracite. (4.3, 4.7, 4.9, 4.10, 4.12–4.14)
10. **Non-ASCII names collide the same way, which is the case for `requireAscii`.** APFS keeps a name's normalization but looks it up ignoring it, and Windows and Linux don't normalize; an NFD name committed elsewhere shows up on a Mac as a permanently untracked NFC twin. Biome turned `requireAscii` on by default in 2.0; unicorn and Oxlint accept `café.ts`. (1.3–1.5, 1.10, 1.11, 7.13)
11. **Every recorded reason for lowercase is the file system.** unicorn's default became kebab-case in 2016 because "Most filesystems are case-insensitive."; Vue allows kebab-case because mixed case "can sometimes create issues on case-insensitive file systems"; npm banned uppercase package names in 2017 partly for the same reason; PEP 8 dropped the reason in 2015 as outdated and kept the rule. (7.1, 8.20, 6.5, 6.18, 6.13)
12. **The conventions disagree, mostly without reasons.** Google wants lowercase with dashes or underscores, Airbnb PascalCase for React files, Vue either, Angular hyphens (and dropped its `.component` suffixes in 2025), Deno underscores; shadcn/ui's kebab-case was "Just a personal preference." No survey or measurement of what JS/TS projects use was found. (6.1–6.11, 6.19)
13. **Nothing studies the case of file names.** The controlled readability evidence is about identifiers: camelCase helped beginners' accuracy at a time cost, people read fastest the style they were trained in, and the authors call renaming legacy code for style "most likely unwarranted". Nobody has tested kebab-case. (3.10–3.13)
14. **URL paths are case-sensitive by spec, and routers split.** RFC 3986 and RFC 9110 fold only scheme and host, and Google treats path case as significant. Next.js, SvelteKit, Astro and Nuxt 5 match routes case-sensitively; React Router, TanStack Router and Vue Router don't by default. (5.1–5.9)
15. **File-based routers put the URL in the file name, in a grammar the rules don't speak.** Of 50 route names from seven routers, github's regex rejects 36 and Biome (with Ultracite's options) 12. Biome's maintainers, adding router exceptions: "Soon the rule will become useless..." Ultracite's own exemptions arrived one framework at a time, each from a user's report. (5.4–5.12, 7.14, 8.24, 10.5)
16. **No rule can fix a file name.** unicorn, Oxlint's port, github's rule and Biome's rule have no fix and no suggestion; every fix mode left 60 test paths untouched, and ESLint's fixer can only edit text inside a file. The rename and the import updates are left to a person or an agent. (7.18)
17. **The suggested names can change what a route does.** unicorn tells you to rename `{-$slug}.tsx` to `{$slug}.tsx` (losing the optional marker), `-utils.tsx` to `utils.tsx` (joining the route tree) and `posts_.$postId.edit.tsx` to `posts.$postId.edit.tsx` (nesting it again); `[postId]` becomes `[post-id]`, which changes the param's key in code. (7.6, 5.12, 5.4)
18. **What looks like one rule is three grammars.** On the same 60 paths the configurations disagree on 40 and report between 17 and 36 files. Oxlint's port has no directory check and no `$` exemption and skips `.TSX` files; unicorn has checked directories since v65 (June 2026) and still tells Jest users to rename `__tests__`. (7.5, 7.7, 7.8, 7.17, 10.10)
19. **github's "one hump camel case" is an unescaped dot.** Its default `^[a-z0-9-]+(.[a-z0-9-]+)?$` lets any one character join two lowercase runs (`user_card`, `utf8Decoder`, `x86_64` pass) and allows one dotted segment, so `users.service.spec.ts` and `app.config.server.ts` fail. (7.10, 7.11, 8.23, 10.13)
20. **A rename costs more than the rename.** git infers renames at 50% similarity and `log` follows them only with `--follow`; unrecorded moves left up to 38.9% of files with incomplete histories in one study; one kebab-case migration touched 622 files, another found a case twin mid-rename, and a CODEOWNERS file kept the old names and silently dropped reviews. (3.7–3.9, 8.18, 8.19)
21. **Users fight the rule over the same few things.** In unicorn's tracker, 15 of 38 `filename-case` issues ask for more options or ignores and 13 report names users consider valid, with React components and acronyms recurring; most of the rule's ten years of changes are exemptions. Most widely used shared configs turn on no file name rule; XO and Vercel's archived style guide do. (7.4, 8.21, 8.26)
22. **Agents are told almost nothing about file names.** No vendor doc gives a file-name case; 11 of 908, 20 of 257 and 0 of 211 files in three instruction collections state one. Projects that adopt `unicorn/filename-case` restate it in AGENTS.md, and one 298-file migration was justified so "agent file lookups no longer require guessing" a file's case. (9.1–9.7, 8.19)
23. **Ultracite's agent fix forbids the only fix.** The prompt says "Do not create, delete, or modify any other file", while the diagnostic's help says "Rename the file to …", so a file name issue should come back left for review; the post-edit hooks feed the same diagnostic back while a new file has no importers, when a rename is cheapest. (9.12–9.14, 10.9)
24. **Ultracite never recorded why kebab-case.** The setting came with unicorn's default in 2024 and was carried into Biome, `requireAscii` included, by Biome's ESLint migration; every later change is an exception, and the one recorded argument chose switching the rule off in route folders because the router's own tools validate names "far more accurately than a regex can." Asked for this post, Hayden gave kebab-case as typical for JS files and unicorn's default, and `requireAscii` as a guard for file systems and servers (10.14). (10.1, 10.3, 10.5, 10.6, 10.14)
25. **Check what each linter actually runs before writing it down.** Ultracite's ESLint core hasn't run `unicorn/filename-case` since August 2026 (a filter for CSS-only rules drops it), so an ESLint setup has only github's looser rule; on Oxlint, js-plugins adds github's rule beside unicorn's, so most bad names are reported twice. (10.2, 10.4, 10.10)

---

## 1. File systems and case

Sources: Apple's Disk Utility guide, Apple File System Guide FAQ (retired) and TN1150; Microsoft Learn and the Windows Command Line blog; POSIX.1-2024 and its rationale; Linux kernel and e2fsprogs docs; git's docs and commits; and local runs on this Mac.

### 1.1 macOS volumes are case-insensitive but case-preserving by default; a case-sensitive APFS variant is one menu choice away, and iOS is case-sensitive. VERIFIED (Apple File System Guide FAQ, retired, updated 2018-06-04; Disk Utility User Guide, read 6 Dec 2026); Vendor (Apple)

- **Citation:** Apple, _Apple File System Guide: Frequently Asked Questions_ (Documentation Archive, retired, updated 4 Jun 2018), https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/APFS_Guide/FAQ/FAQ.html ; Apple, _Disk Utility User Guide: File system formats available in Disk Utility on Mac_ (read 6 Dec 2026), https://support.apple.com/guide/disk-utility/file-system-formats-dsku19ed921c/mac ; Apple, _About Apple File System_ (current Foundation docs, read 6 Dec 2026), https://developer.apple.com/documentation/foundation/about-apple-file-system
- **What it says:**
  - The FAQ: APFS "preserves both case and normalization of the filename on disk in all variants." It "is case-sensitive on iOS" and comes in both variants on macOS, "with case-insensitive being the default."
  - Disk Utility lists plain APFS with "Choose this option if you don’t need an encrypted or case-sensitive format." The case-sensitive variant is explained with "folders named 'Homework' and 'HOMEWORK' are two different folders."
  - The FAQ page now carries Apple's "Retired Document" banner. The current _About Apple File System_ article (its JSON, 5,740 characters of text) says nothing about case or normalization; I searched it for "case", "normaliz" and "Unicode" and found none.
- **Caveat:** neither page gives a reason for the case-insensitive default. The Disk Utility page implies rather than states that plain APFS is case-insensitive.
- **For the post:** the plain fact behind the whole topic: a Mac with default settings cannot hold `Button.tsx` and `button.tsx` in one folder, while the Linux machines that build and serve it can.
- **Text:** `scratchpad/filenames-lit/A/text/apple-apfs-guide-faq.txt`, `scratchpad/filenames-lit/A/text/apple-disk-utility-file-system-formats.txt`, `scratchpad/filenames-lit/A/src/apple/about-apple-file-system.json`

### 1.2 Some Mac software refuses to install on a case-sensitive volume. ANECDOTAL (a vendor help page, Wayback copy); Vendor (Adobe)

- **Citation:** Adobe, _"Case-sensitive drives not supported" or similar install error | macOS_ (Adobe Help Center; live page returns 403 to curl; Wayback capture 21 Jun 2025), https://helpx.adobe.com/creative-suite/kb/error-case-sensitive-drives-supported.html ; https://web.archive.org/web/20250621090216/https://helpx.adobe.com/creative-suite/kb/error-case-sensitive-drives-supported.html
- **What it says:**
  - "You cannot install Adobe products on a volume that uses a case-sensitive file system," and the limit "applies to both the startup drive as well as the drive" "onto which the software is installed."
  - The fix offered is to reformat: "Contact Apple Support to format the drive and make it case-insensitive,"
- **Caveat:** one vendor's page about its own installer, not Apple's position and not a measure of how many apps break. I found no Apple page that warns against case-sensitive volumes; an Apple forums thread on the question (763405) couldn't be fetched (human check, no Wayback copy).
- **For the post:** explains why reformatting a Mac as case-sensitive isn't the answer: the case-insensitive default is sticky partly because some software assumes it.
- **Text:** `scratchpad/filenames-lit/A/text/adobe-case-sensitive-drives-wayback.txt`

### 1.3 HFS+ folds case and skips "ignorable" Unicode characters when comparing names, and stores names in its own fully decomposed form, frozen at Unicode 3.2; the case-sensitive HFSX variant arrived in Mac OS X 10.3. VERIFIED (TN1150, last revised 2 Mar 2004); Vendor (Apple)

- **Citation:** Apple, _Technical Note TN1150: HFS Plus Volume Format_ (Documentation Archive; published 1 Feb 1999, last revised 2 Mar 2004), https://developer.apple.com/library/archive/technotes/tn/tn1150.html
- **What it says:**
  - "HFS Plus stores strings fully decomposed and in canonical order." "HFS Plus compares strings in a case-insensitive fashion." "Strings may contain Unicode characters that must be ignored by this comparison."
  - It is a variant of decomposition, not current NFD: "Mac OS X version 10.3 and later use decompositions based on Unicode 3.2." For U+2000 to U+2FFF, "The characters in this range are not fully decomposed", and U+F900 to U+FAFF (CJK compatibility ideographs) are left alone too. The reason it can't track Unicode: "The HFS Plus algorithms cannot evolve" "because such evolution would invalidate existing HFS Plus volumes."
  - HFSX: "Introduced in Mac OS X 10.3, HFSX version 5 allows volumes with" "case-sensitive file and directory names." On it, "Case-sensitive names do not ignore Unicode 'ignorable' characters."
- **Caveat:** HFS+ was the Mac default before macOS 10.13; APFS replaced it (1.1, 1.4). The ignorable-character rule is what CVE-2014-9390 exploited (2.8).
- **For the post:** "case-insensitive" on a Mac has never meant only A–Z; it is a Unicode folding table plus normalization, which is why non-ASCII names are a second source of the same collisions.
- **Text:** `scratchpad/filenames-lit/A/text/apple-tn1150.txt`

### 1.4 APFS keeps a name's normalization as written but looks names up normalization-insensitively, since macOS High Sierra and iOS 11; iOS 10.3's first APFS was normalization-sensitive, and lookups could fail. VERIFIED (Apple File System Guide FAQ, updated 2018-06-04); Vendor (Apple)

- **Citation:** Apple, _Apple File System Guide: Frequently Asked Questions_, "How does Apple File System handle filenames?", https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/APFS_Guide/FAQ/FAQ.html
- **What it says:**
  - "In macOS High Sierra, APFS is normalization-insensitive in both the case-insensitive and case-sensitive variants". That means "normalization variants of a filename cannot be created in the same directory," and "a filename can be found with any of its normalization variants."
  - The contrast with HFS+: APFS "uses hashes of the normalized form" while "HFS+ stores the normalized form of the filename on disk". "APFS implements normalization and case insensitivity according to the Unicode 9.0 standard", against "HFS+, which is based on Unicode 3.2."
  - The history: "In iOS 10.3 and in the case-sensitive variant of the developer preview" "of APFS in macOS Sierra, APFS is normalization-sensitive." Creating a file with one normalization and opening it with another "may result in ENOENT, or 'File Not Found' errors."
- **Caveat:** a retired document; its claims match what I saw on this Mac in 2026 (1.5).
- **For the post:** on a Mac, `café.ts` typed two ways is one file; on Linux and Windows it can be two (1.6, 1.8). That is the case-folding problem again, for any name outside ASCII, and the strongest argument for Biome's `requireAscii`.
- **Text:** `scratchpad/filenames-lit/A/text/apple-apfs-guide-faq.txt`

### 1.5 On this Mac, `foo.txt` opens `Foo.txt`, writing `foo.txt` overwrites it, and the name on disk keeps whichever case and normalization it was created with. My check (local run)

- **Citation:** my run, 6 Dec 2026, Node v24.14.1 and `/bin/ls` on macOS 27.2.1, default APFS data volume; script `scratchpad/filenames-lit/A/cases/fs-check.mjs`
- **What it says:**
  - Writing `Foo.txt` then `foo.txt` leaves one file, still named `Foo.txt`, holding the second write: `readdirSync` gives `["Foo.txt"]` and reading `FOO.TXT` returns "second: foo.txt". `touch Bar.txt; touch bar.txt` likewise leaves only `Bar.txt`.
  - `fs.realpathSync.native('foo.txt')` returns the on-disk `Foo.txt`, while the JavaScript `fs.realpathSync('foo.txt')` returns the spelling it was given, `foo.txt`. So two Node APIs disagree about the name of the same file.
  - A case-only rename works at the file system level: `fs.renameSync('Foo.txt', 'foo.txt')` and `mv Bar.txt bar.txt` both change the stored case.
  - Normalization: a file created as NFC `café.txt` (U+00E9) is found by the NFD spelling (e + U+0301), writing the NFD spelling overwrites it, and `readdir` still returns NFC. A file created as NFD `naïve.txt` is listed as NFD (`006E 0061 0069 0308 …`) and found by the NFC spelling. Folding also covers non-ASCII: `ä.txt` finds `Ä.txt`.
- **Caveat:** one machine and one volume type; an illustration, not a survey. A case-sensitive APFS volume would behave differently.
- **For the post:** the concrete behaviour behind works-on-my-machine bugs: every import, `require` or `readFile` spelled in the wrong case succeeds on a default Mac, and the tool that resolves it may report either spelling.
- **Text:** `scratchpad/filenames-lit/A/check/fs-unicode-case.txt`, `scratchpad/filenames-lit/A/check/fs-ls.txt`

### 1.6 Windows tells programs to treat names as case-insensitive and to leave Unicode normalization alone: NTFS can do case-sensitive lookups, but not by default, and names are opaque sequences of 16-bit WCHARs. VERIFIED (Microsoft Learn, `ms.date` 2024-08-28 and 2024-07-15; Windows Command Line blog, 28 Feb 2018); Vendor (Microsoft)

- **Citation:** Microsoft, _Naming Files, Paths, and Namespaces_ (Microsoft Learn, Win32, `ms.date` 2024-08-28, updated 2025-04-11), https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file ; Microsoft, _Maximum Path Length Limitation_ (Microsoft Learn, `ms.date` 2024-07-15, updated 2025-04-15), https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation ; Sven Groot, _Per-directory case sensitivity and WSL_ (Windows Command Line blog, 28 Feb 2018), https://devblogs.microsoft.com/commandline/per-directory-case-sensitivity-and-wsl/
- **What it says:**
  - The naming rules: "Do not assume case sensitivity." Programs should "consider the names OSCAR, Oscar, and oscar to be the same," and "NTFS supports POSIX semantics for case sensitivity" "but this is not the default behavior." Drive letters too: "Volume designators (drive letters) are similarly case-insensitive."
  - Normalization: "There is no need to perform any Unicode normalization" because "the file system treats path and file names as an opaque sequence of WCHARs."
  - Why the POSIX mode isn't used: a program can ask for case-sensitive lookups with `FILE_FLAG_POSIX_SEMANTICS`, but "for compatibility reasons, there is a global registry key that overrides this behavior" (blog).
- **Caveat:** these are API guidelines and a vendor blog; the docs don't name the registry key, and I didn't test on Windows. The word opaque there refers to normalization; lookups still fold case.
- **For the post:** Windows gives the same collisions as macOS for case, but not for normalization: an NFC and an NFD `café.ts` are two different files there, one on a Mac.
- **Text:** `scratchpad/filenames-lit/A/text/ms-naming-a-file.txt`, `scratchpad/filenames-lit/A/text/ms-maximum-file-path-limitation.txt`, `scratchpad/filenames-lit/A/text/ms-devblogs-per-directory-case-sensitivity.txt`

### 1.7 Windows added per-directory case sensitivity in 2018 for WSL (build 17107, `fsutil file setCaseSensitiveInfo`), and Microsoft warns that Windows programs can then lose track of files. VERIFIED (Microsoft Learn WSL page, `ms.date` 2021-09-27, updated 2026-06-02; Command Line blog, 28 Feb 2018; Windows release information); Vendor (Microsoft)

- **Citation:** Microsoft, _Adjust case sensitivity_ (Microsoft Learn, WSL), https://learn.microsoft.com/en-us/windows/wsl/case-sensitivity ; Sven Groot, _Per-directory case sensitivity and WSL_ (28 Feb 2018), https://devblogs.microsoft.com/commandline/per-directory-case-sensitivity-and-wsl/ ; Microsoft, _Windows 10 release information_ (read 6 Dec 2026), https://learn.microsoft.com/en-us/windows/release-health/release-information ; Microsoft, _fsutil file_ (Microsoft Learn, updated 2026-02-16), https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/fsutil-file
- **What it says:**
  - "Support for per-directory case sensitivity began in Windows 10, build 17107." Inside WSL, build 17692 added reading and setting the flag through the `system.wsl_case_sensitive` extended attribute. The commands are `fsutil.exe file setCaseSensitiveInfo <path> enable` and `queryCaseSensitiveInfo`; the change needs administrator rights, and "A directory must be empty in order to change the case sensitivity flag".
  - The blog's account of why: Linux programs in WSL could already create case-twin files, which left "files that can’t be accessed by Windows applications." So "we’ve introduced a new way to handle case sensitive files in Windows" (Insider build 17093), and in 17107 "we have added the ability to view and modify this flag" to `fsutil`. At first "the per-directory case sensitivity flag is not inherited"; the Learn page says new directories now inherit it, except under WSL 1.
  - The warning: "it’s not uncommon for applications to transform filenames" "to use all upper or lower case." In case-sensitive directories "these applications can no longer access the files." Before the flag, with two case-twin files, "only one will open regardless of which you select."
  - Build 17107 shipped generally in "Version 1803 (OS build 17134)", whose earliest listed update is dated 8 May 2018 (release information page).
- **Caveat:** that 1803 was the first general release with the feature is my inference from build numbers (17107 < 17134; 1709 is build 16299); no page says it in those words. Microsoft's own `fsutil file` reference does not list `setCaseSensitiveInfo` at all (I searched the saved page for "case").
- **For the post:** even Microsoft's escape hatch is per directory, needs admin, only works on empty folders, and breaks Windows programs; nobody can assume a teammate's checkout is case-sensitive.
- **Text:** `scratchpad/filenames-lit/A/text/ms-wsl-case-sensitivity.txt`, `scratchpad/filenames-lit/A/text/ms-devblogs-per-directory-case-sensitivity.txt`, `scratchpad/filenames-lit/A/text/ms-release-information.txt`, `scratchpad/filenames-lit/A/text/ms-fsutil-file.txt`

### 1.8 POSIX requires case to be kept distinct and treats a file name as bytes; its rationale records that the committee rejected case folding, partly because "No solid evidence" showed either choice was more convenient. VERIFIED (POSIX.1-2024 XBD §3.146, §3.264–3.265, §4.9–4.10, and Rationale A.4.9–A.4.10)

- **Citation:** IEEE and The Open Group, _The Open Group Base Specifications Issue 8_ (IEEE Std 1003.1-2024), Base Definitions ch. 3 and 4, https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html and https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html ; Rationale for Base Definitions, https://pubs.opengroup.org/onlinepubs/9799919799/xrat/V4_xbd_chap01.html
- **What it says:**
  - §4.9 Filenames, in full: "Uppercase and lowercase letters shall retain their unique identities between conforming implementations."
  - §3.146: a filename is "A sequence of bytes consisting of 1 to {NAME_MAX} bytes" without NUL or slash. §3.265, the portable filename character set, is A–Z, a–z, 0–9 and `.`, `_`, `-`; §3.264 adds "Applications should avoid using filenames that have the <hyphen-minus> character" "as the first character". Rationale A.4.10: "Filenames should be constructed from the portable filename character set" because other characters "can be confusing or ambiguous in certain contexts."
  - Rationale A.4.9: "Most historical implementations prohibit case folding in filenames;" folding was argued "For user convenience" and for hosting POSIX "as a hosted system on some popular operating systems". Against it: "No solid evidence has been produced as to whether case-sensitivity" "or case-insensitivity is more convenient for users."; "Case folding is not easily defined in many European languages," (its examples include German ß, the Spanish digraph ll, and Greek letters whose lowercase form depends on position); and "The file system implementation historically deals only with bytes, not with characters." Of two proposals, "The consensus selected the first proposal.", which was to "Remove all wording that previously permitted case folding."
- **Caveat:** POSIX governs conforming systems; macOS still ships case-insensitive volumes by default (1.1), so the rule binds less in practice than it reads. The rationale's history isn't dated in the text.
- **For the post:** the standards-level answer to why Linux is case-sensitive: by design, since files are named by bytes. And the portable character set (letters, digits, `.`, `_`, `-`) is the closest thing to an official origin for kebab-case-safe names.
- **Text:** `scratchpad/filenames-lit/A/text/posix-2024-xbd-chap03.txt`, `scratchpad/filenames-lit/A/text/posix-2024-xbd-chap04.txt`, `scratchpad/filenames-lit/A/text/posix-2024-xrat-xbd.txt`

### 1.9 Linux is case-sensitive unless a directory opts in: ext4 gained case-insensitive directories in Linux 5.2 (July 2019), f2fs in 5.4 and tmpfs in 6.13; on ext4 and tmpfs a directory opts in, while empty, with `chattr +F`. VERIFIED (kernel docs at `v7.3`; e2fsprogs man pages at `v1.47.4`; kernelnewbies release pages)

- **Citation:** Linux kernel, _ext4 General Information_, "Case-insensitive file name lookups" (`Documentation/admin-guide/ext4.rst` at `v7.3`), https://docs.kernel.org/admin-guide/ext4.html ; _Tmpfs_ (`Documentation/filesystems/tmpfs.rst` at `v7.3`), https://docs.kernel.org/filesystems/tmpfs.html ; e2fsprogs `v1.47.4`, `chattr(1)`, `mke2fs(8)`, `ext4(5)`, https://github.com/tytso/e2fsprogs/blob/v1.47.4/misc/chattr.1.in ; kernelnewbies, _Linux 5.2_, _Linux 5.4_, _Linux 6.13_, https://kernelnewbies.org/Linux_5.2 , https://kernelnewbies.org/Linux_5.4 , https://kernelnewbies.org/Linux_6.13
- **What it says:**
  - ext4: "The case-insensitive file name lookup feature is supported on a per-directory basis," and "It is enabled by flipping the +F inode attribute of an empty directory." The file system needs the `casefold` feature, chosen at `mke2fs` time with `-E encoding=` (the man page: it enables `casefold` and sets the encoding; an `encoding_flags=strict` option rejects invalid names). Comparison works by "normalizing the strings to the Canonical decomposition form, as defined by Unicode," "followed by a byte per byte comparison." Names stay as written: "The case-awareness is name-preserving on the disk," and for names that aren't valid UTF-8 without strict mode, "the case-insensitive lookups won't work."
  - `chattr(1)`: the F attribute "can only be changed in empty directories on file systems" "with the casefold feature enabled." `ext4(5)`'s feature table lists `casefold` with kernel 5.2.
  - kernelnewbies: "Linux 5.2 was released on 7 July 2019."; the empty-directory rule exists for "preventing collision of file names that only differ by case." "Linux 5.4 was released on 24 November 2019." with "F2FS Casefolding support"; "Linux 6.13 has been released on Sunday, 19 Jan 2025." with "TMPFS Add case-insensitive support for tmpfs".
  - tmpfs: the `casefold` mount option "doesn't render the entire filesystem case-insensitive." Directories still need +F, and "The mountpoint itself cannot be made case-insensitive."
- **Caveat:** the ext4 doc says the default charset is Unicode "12.1.0, by the time of this writing"; current kernels may ship a later table. The f2fs doc at `v7.3` mentions casefolded directories only for a lookup option, so I didn't confirm how f2fs directories opt in. The kernel docs don't say who uses casefolding, and I didn't look into it.
- **For the post:** Linux can fold case now, but only where someone asked for it, directory by directory. A CI runner, container or server is case-sensitive unless configured otherwise.
- **Text:** `scratchpad/filenames-lit/A/src/linux/v7.3/Documentation_admin-guide_ext4.rst`, `scratchpad/filenames-lit/A/src/linux/v7.3/Documentation_filesystems_tmpfs.rst`, `scratchpad/filenames-lit/A/src/e2fsprogs/v1.47.4/misc_chattr.1.in`, `scratchpad/filenames-lit/A/src/e2fsprogs/v1.47.4/misc_ext4.5.in`, `scratchpad/filenames-lit/A/src/e2fsprogs/v1.47.4/misc_mke2fs.8.in`, `scratchpad/filenames-lit/A/text/kernelnewbies-Linux_5.2.txt`, `scratchpad/filenames-lit/A/text/kernelnewbies-Linux_5.4.txt`, `scratchpad/filenames-lit/A/text/kernelnewbies-Linux_6.13.txt`, `scratchpad/filenames-lit/A/src/linux/v7.3/Documentation_filesystems_f2fs.rst`

### 1.10 git on macOS rewrites decomposed file names into precomposed (NFC) form: possible since git 1.7.12 (Aug 2012), and switched on automatically by `git init` and `git clone` since git 1.8.5 (Nov 2013). VERIFIED (RelNotes 1.7.12 and 1.8.5; commit `92b0c8be`; `core.adoc` and `compat/precompose_utf8.c` at `v2.54.0`)

- **Citation:** git, `Documentation/config/core.adoc` (`core.precomposeUnicode`) at `v2.54.0`, https://git-scm.com/docs/git-config ; git release notes 1.7.12 and 1.8.5 (read at `v2.56.1`), https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/1.8.5.adoc ; Torsten Bögershausen, _Set core.precomposeunicode to true on e.g. HFS+_ (commit `92b0c8bed0d3`, 27 Aug 2013), https://github.com/git/git/commit/92b0c8bed0d3f6ed5442e3ffa178413772faa31b
- **What it says:**
  - 1.7.12: "Git can be told to normalize pathnames it read from readdir(3)" into precomposed UTF-8 "in order to work around issues on Mac OS."
  - 1.8.5: "we detected if the filesystem needs the 'pre-composed unicode strings' workaround," "but did not automatically enable it. Now we do." The commit: until then git set it false for backward compatibility, and Mac users had to find the setting themselves, so now "set core.precomposeunicode to true on a decomposing file system." (The commit is in `v1.8.5`, not in `v1.8.4`.)
  - The docs at `v2.54.0`: "Git reverts the unicode decomposition of filenames done by Mac OS." and "This is useful when sharing a repository between Mac OS and Linux or Windows."
  - The probe at `v2.54.0` creates `.git/ä` in NFC, checks whether the NFD spelling opens it, and writes `core.precomposeunicode` accordingly. My `git init` here wrote `core.precomposeunicode=true`.
- **Caveat:** the docs give no default, and the setting is written per repository at init, so a repository created before 1.8.5, or with the setting false, can hold NFD names (1.11).
- **For the post:** git papers over Apple's normalization for names it reads from disk, but only on macOS and only one way; a name committed in NFD elsewhere stays NFD in history.
- **Text:** `scratchpad/filenames-lit/A/src/git/relnotes/1.7.12.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/1.8.5.adoc`, `scratchpad/filenames-lit/A/src/gh/git-commit-92b0c8bed0d3.json`, `scratchpad/filenames-lit/A/src/git/v2.54.0/Documentation_config_core.adoc`, `scratchpad/filenames-lit/A/src/git/v2.54.0/compat_precompose_utf8.c`, `scratchpad/filenames-lit/A/check/git-case-rename.txt`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

### 1.11 A non-ASCII name committed in NFD shows up on a Mac as a permanently untracked NFC twin, and a tree holding both forms collides like a case pair. My check (local run)

- **Citation:** my run, 6 Dec 2026, git 2.54.0 (Apple Git-157) with only git's defaults, macOS 27.2.1, APFS; script `scratchpad/filenames-lit/A/cases/git-unicode.sh`
- **What it says:**
  - With the default `core.precomposeUnicode=true`, a file created on disk as NFD `café.ts` is staged under its NFC name; with the setting false it is staged as NFD.
  - A commit holding only the NFD name (made here with the setting false, standing in for a commit from Linux or an older git), cloned with defaults: `git status --short` shows the NFC spelling as untracked, `?? "caf\303\251.ts"`, right after the clone and again on a second run.
  - A commit holding both spellings, cloned here: git prints the same "the following paths have collided" warning as for a case pair (2.5), one file reaches the disk, and `git status` shows the other as modified.
- **Caveat:** illustration on one machine; I didn't test on Linux or Windows, where both spellings would be separate files.
- **For the post:** the practical case for Biome's `requireAscii`: with ASCII-only names, normalization can't produce invisible twins, whatever the editor or OS typed.
- **Text:** `scratchpad/filenames-lit/A/check/git-unicode-names.txt`

---

## 2. Git and case

Sources: git's docs, source, tests and release notes at pinned tags; git commits (by SHA); the git mailing list via marc.info; NVD, the GitHub advisory and the oss-security post; and local runs on this Mac with git 2.54.0.

### 2.1 `git init` and `git clone` set `core.ignoreCase=true` when the file system folds case (since git 1.5.6, 2008), and git's docs have called it an "Internal variable" since 2018, warning against changing it. VERIFIED (`core.adoc`, `setup.c` at `v2.54.0`; RelNotes 1.5.6 and 2.19.0; commit `48294b51`; git mailing list via marc.info)

- **Citation:** git, `Documentation/config/core.adoc` (`core.ignoreCase`) at `v2.54.0`, https://git-scm.com/docs/git-config ; git release notes 1.5.6 and 2.19.0 (at `v2.56.1`), https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/2.19.0.adoc ; Marc Strapetz, _Documentation: declare "core.ignoreCase" as internal variable_ (commit `48294b512a7c`, 28 Jun 2018), https://github.com/git/git/commit/48294b512a7c307d57ed5a9f5dbe466aeba6dade ; Bryan Turner, _Re: Unexpected ignorecase=false behavior on Windows_ (git mailing list, 25 Jun 2018), https://marc.info/?l=git&m=152998665813997&w=2
- **What it says:**
  - The docs: "Internal variable which enables various workarounds to enable Git to work better" "on filesystems that are not case sensitive," naming APFS, HFS+, FAT and NTFS. Its example: if a listing finds "makefile" where git expects "Makefile", "Git will assume it is really the same file," "and continue to remember it as 'Makefile'." The closing line: "Modifying this value may result in unexpected behavior."
  - 1.5.6 (tag dated 18 Jun 2008): "'git init' now autodetects the case sensitivity of the filesystem" and sets `core.ignorecase`. At `v2.54.0` the probe in `setup.c` checks whether `.git/CoNfIg` can be accessed once `config` exists. My `git init` here wrote `core.ignorecase=true`.
  - The 2018 change replaced "If true, this option enables" with "Internal variable", citing the mailing-list point that git on these file systems "is not designed to be run with anything other than core.ignoreCase=true." RelNotes 2.19.0: "Clarify that setting core.ignoreCase to deviate from reality would" "not turn a case-incapable filesystem into a case-capable one."
- **Caveat:** the 2018 wording first shipped in git 2.19.0 (tag dated 10 Sep 2018); the commit is not in `v2.18.1`.
- **For the post:** the Makefile example is the whole mechanism behind lost case-only renames (2.2): git, by design, keeps the case it already knows.
- **Text:** `scratchpad/filenames-lit/A/src/git/v2.54.0/Documentation_config_core.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/1.5.6.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.19.0.adoc`, `scratchpad/filenames-lit/A/src/gh/git-commit-48294b512a7c.json`, `scratchpad/filenames-lit/A/text/marc-git-152998665813997.txt`, `scratchpad/filenames-lit/A/src/git/v2.54.0/setup.c`

### 2.2 With git's defaults on a Mac, a case-only rename done with plain `mv` (or any editor) is invisible: the next commit keeps the old name, even when its message says "rename" and the imports were updated. My check (local run); VERIFIED for git's own known-failing test (`t/t0050-filesystem.sh` at `v2.54.0`, commit `8a19aaab`)

- **Citation:** my runs, 6 Dec 2026, git 2.54.0 (Apple Git-157), macOS 27.2.1, APFS, scripts `scratchpad/filenames-lit/A/cases/git-rename.sh`, `git-rename-commit.sh` and `git-add-different-case.sh` ; git, `t/t0050-filesystem.sh` at `v2.54.0`, https://github.com/git/git/blob/v2.54.0/t/t0050-filesystem.sh ; Steffen Prohaska, _t0050: Add test for case insensitive add_ (commit `8a19aaab6394`, 11 May 2008), https://github.com/git/git/commit/8a19aaab6394
- **What it says:**
  - After `mv Button.tsx button.tsx`, `git status --short` prints nothing, `git add -A` prints nothing, and `git ls-files` still lists `Button.tsx`. An earlier run of the same steps gave the same result.
  - With an edit to the file and `index.ts` changed to `import { Button } from './button';`, `git add -A` stages `M  Button.tsx` and `M  index.ts`. The commit "rename Button.tsx to button.tsx and update the import" holds a tree with `Button.tsx`, so a case-sensitive checkout (Linux CI) gets an import that no longer resolves.
  - Explicit `git add CamelCase` after replacing `camelcase` is worse: nothing is staged, the index keeps the old name and empty blob, and status shows ` M camelcase`. git's own test of this, 'add (with different case)', was added in May 2008 to check that git would "add the file using its original name", and at `v2.54.0` it is still `test_expect_failure` on case-insensitive file systems.
- **Caveat:** illustrations on one Mac. The `git add <newcase>` result is the specific shape git's test covers; `git add -A` did stage content (second bullet). Windows behaves the same way in principle (`core.ignoreCase=true`) but I didn't run it there.
- **For the post:** the cost of a rename on a default Mac: the obvious way to do it records nothing, and the breakage shows up only on a case-sensitive machine. This is the trap an agent fixing `filename-case` walks into if it renames with `mv`.
- **Text:** `scratchpad/filenames-lit/A/check/git-case-rename.txt`, `scratchpad/filenames-lit/A/check/git-case-rename-commit.txt`, `scratchpad/filenames-lit/A/check/git-add-different-case.txt`, `scratchpad/filenames-lit/A/src/git/v2.54.0/t_t0050-filesystem.sh`, `scratchpad/filenames-lit/A/src/gh/git-commit-8a19aaab6394.json`

### 2.3 `git mv` records a case-only rename without `--force` since git 2.0.1 (June 2014); before that it refused with "destination exists". The one-step, `-f` and two-step forms all work in git 2.54. VERIFIED (commits `baa37bff`, `decd3c0c`; compare API; RelNotes 2.31.1/2.32.0); My check (local run)

- **Citation:** David Turner, _mv: allow renaming to fix case on case insensitive filesystems_ (commit `baa37bff9a84`, 8 May 2014), https://github.com/git/git/commit/baa37bff9a845471754d3f47957d58a6ccc30058 ; Ramsay Jones, _t0050-\*.sh: mark the rename (case change) test as passing_ (commit `decd3c0c2890`, Nov 2014), https://github.com/git/git/commit/decd3c0c28906cd53072ae534e0e23b4e7879371 ; Torsten Bögershausen, _git mv foo FOO ; git mv foo bar gave an assert_ (commit `93c3d297b506`, Mar 2021), https://github.com/git/git/commit/93c3d297b5060a59715b8e8bc719d8e60ecf8106 ; git release notes 2.31.1 and 2.32.0 (at `v2.56.1`); my run as in 2.2
- **What it says:**
  - The 2014 commit: "'git mv hello.txt Hello.txt' on a case insensitive filesystem" "always triggers 'destination already exists' error," so users had to pass `--force`. Fix: "Detect this case and allow it without requiring '--force'." The change is a `strcasecmp(src, dst)` exception when `ignore_case` is set; at `v2.54.0` the same test is at `builtin/mv.c` line 421.
  - Containment: the commit is in `v2.0.1` (tag dated 25 Jun 2014) and not in `v2.0.0`. Later, the test suite confirmed the command "has been able to rename a file, to one which differs only in case," "on a case insensitive filesystem."
  - A regression from the 2.29 cycle: "Fix a corner case bug in 'git mv' on case insensitive systems," (RelNotes 2.31.1 and 2.32.0); `git mv foo FOO` followed by `git mv foo bar` hit an assertion.
  - My run: `git mv Button.tsx button.tsx`, `git mv -f Button.tsx button.tsx`, and `git mv Button.tsx tmp && git mv tmp button.tsx` each exit 0 and give `R  Button.tsx -> button.tsx`; the commit shows `Button.tsx => button.tsx`. Unstaging the old name works too: `git rm --cached Button.tsx` plus `git add button.tsx` gives the same `R`.
- **Caveat:** `git mv`'s man page at `v2.54.0` says nothing about case. The two-step rename through a temporary name still works but isn't needed with a current git. Tools that rename through the file system (editors, `mv`, agents' file tools) don't go through `git mv`.
- **For the post:** the rename an agent or a person needs is `git mv old new`; it has worked in one step for twelve years, but only if you use it.
- **Text:** `scratchpad/filenames-lit/A/src/gh/git-commit-baa37bff9a84.json`, `scratchpad/filenames-lit/A/src/gh/git-commit-decd3c0c2890.json`, `scratchpad/filenames-lit/A/src/gh/git-commit-93c3d297b506.json`, `scratchpad/filenames-lit/A/src/git/relnotes/2.31.1.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.32.0.adoc`, `scratchpad/filenames-lit/A/check/git-mv-case-fix-tags.txt`, `scratchpad/filenames-lit/A/check/git-case-rename.txt`, `scratchpad/filenames-lit/A/src/git/v2.54.0/builtin_mv.c`

### 2.4 Setting `core.ignoreCase=false` on a case-insensitive disk, as Microsoft's WSL page suggests for case-sensitive git, makes `git add -A` track both names: the commit carries two copies of one file. My check (local run); VERIFIED (Microsoft Learn WSL page); Vendor (Microsoft)

- **Citation:** my run (case F in `scratchpad/filenames-lit/A/cases/git-rename.sh`), 6 Dec 2026, git 2.54.0, macOS APFS ; Microsoft, _Adjust case sensitivity_, "Configure case sensitivity with Git", https://learn.microsoft.com/en-us/windows/wsl/case-sensitivity
- **What it says:**
  - After `mv Button.tsx button.tsx` and `git config core.ignoreCase false`, status shows `?? button.tsx`; `git add -A` stages `A  button.tsx`; `git ls-files` and the committed tree list both `Button.tsx` and `button.tsx`. The old name is never seen as deleted, because the disk still answers to it.
  - Editing the one file on disk then marks both entries modified, and `git add -A` stages the same blob under both names (`f3386c49…` twice). Cloning that commit back onto the Mac prints the collision warning (2.5).
  - Microsoft offers `git config core.ignorecase false` "To set Git to be case-sensitive" and warns: "Setting this option to false on a case-insensitive file system" "may lead to confusing errors, false conflicts, or duplicate files."
- **Caveat:** one run on macOS; on Windows the result should be the same, but I didn't test it. The WSL page's subject is case-sensitive directories, and its warning names case-insensitive file systems.
- **For the post:** flipping the setting is not a fix for case-only renames; it turns a lost rename into a duplicated file, which is what git's docs warn about (2.1).
- **Text:** `scratchpad/filenames-lit/A/check/git-case-rename.txt`, `scratchpad/filenames-lit/A/text/ms-wsl-case-sensitivity.txt`

### 2.5 Since git 2.20 (Dec 2018), cloning a repository whose paths differ only in case onto a case-insensitive disk prints a warning, but the clone still succeeds, one file is missing, and `git status` is never clean. VERIFIED (RelNotes 2.20.0; commits `b878579a`, `e66ceca9`; `unpack-trees.c` at `v2.54.0`); My check (local run)

- **Citation:** git release notes 2.20.0 and 2.16.1 (at `v2.56.1`), https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/2.20.0.adoc ; Nguyễn Thái Ngọc Duy, _clone: report duplicate entries on case-insensitive filesystems_ (commit `b878579ae755`, 17 Aug 2018), https://github.com/git/git/commit/b878579ae755e3a9d200093ced59ada3eaafb08c ; _clone: fix colliding file detection on APFS_ (commit `e66ceca94b61`, 20 Nov 2018), https://github.com/git/git/commit/e66ceca94b6137dd73cab8b19ba8c890a0055544 ; `unpack-trees.c` (`report_collided_checkout`) at `v2.54.0`, https://github.com/git/git/blob/v2.54.0/unpack-trees.c ; my run, script `scratchpad/filenames-lit/A/cases/git-collide.sh`
- **What it says:**
  - RelNotes 2.20.0: "Running 'git clone' against a project that contain two files with" names differing only in case "would result in one of the files lost because the" file system can't hold both. "An attempt is made to detect such a case and warn." The commit is in `v2.20.0` (tag dated 9 Dec 2018) and not in `v2.19.0`. Earlier, git 2.16.1 had fixed a crash: "'git clone' segfaulted when cloning a project that happens to" track such a pair.
  - Why it was added: "'git status' will never be clean with no indication what exactly is 'dirty'." The detection compares inode numbers; the APFS follow-up was needed because APFS inode numbers above 2^32 were truncated, so only one file of each pair was reported.
  - The message at `v2.54.0`: "the following paths have collided (e.g. case-sensitive paths" "on a case-insensitive filesystem) and only one from the same" "colliding group is in the working tree:", followed by the paths. It is a `warning()`; my clone exited 0.
  - My run: a commit holding `Foo.ts` and `foo.ts` (built with `git update-index --cacheinfo`), cloned locally. Warning printed with both names; the disk has only `foo.ts`, holding `foo.ts`'s content; `git status --short` shows ` M Foo.ts`, and still does after `git restore .` and `git add -A`.
- **Caveat:** warn, not refuse, and only at checkout time; I found no default check that stops such a pair from being committed on Linux or pushed. The warning covers any folding the file system does; it fired for an NFC/NFD pair too (1.11).
- **For the post:** the downstream cost of one stray case twin: every clone on a default Mac (and, by the same mechanism, Windows) starts dirty, and the fix needs plumbing (2.6).
- **Text:** `scratchpad/filenames-lit/A/src/git/relnotes/2.20.0.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.16.1.adoc`, `scratchpad/filenames-lit/A/src/gh/git-commit-b878579ae755.json`, `scratchpad/filenames-lit/A/src/gh/git-commit-e66ceca94b61.json`, `scratchpad/filenames-lit/A/src/git/v2.54.0/unpack-trees.c`, `scratchpad/filenames-lit/A/check/git-clone-collision.txt`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

### 2.6 git's own FAQ suggests "a naming convention, such as all-lowercase names," checked by a hook or CI, to stop case twins from coming back (since git 2.29, Oct 2020). VERIFIED (`gitfaq` at `v2.54.0`; commit `087c6167`)

- **Citation:** git, _gitfaq_, "Why do I have a file that's always modified?" (`Documentation/gitfaq.adoc` at `v2.54.0`), https://git-scm.com/docs/gitfaq ; brian m. carlson, _docs: explain how to deal with files that are always modified_ (commit `087c61677c35`, 20 Sep 2020), https://github.com/git/git/commit/087c61677c358091692ac6ce1de00bbfc9affdb1
- **What it says:**
  - "Internally, Git always stores file names as sequences of bytes" and "doesn't perform any encoding or case folding." "However, Windows and macOS by default both perform case folding on file names." With two names that differ only in case, "the file system can store only one of these files," so the other looks modified.
  - The fix is plumbing on a clean tree: `git rm --cached AFile.txt`, commit, `git checkout .`.
  - Then: "Your project may prefer to adopt a naming convention, such as all-lowercase names," "to avoid this problem from occurring again;" "such a convention can be checked using a `pre-receive` hook" "or as part of a continuous integration (CI) system."
  - The commit's reason: "Users frequently have problems where two filenames differ only in case," It is in `v2.29.0` (tag dated 19 Oct 2020), not in `v2.28.0`.
- **Caveat:** the FAQ covers case twins, not case-only renames; it says nothing about `git mv`. "Frequently" is the author's impression, not a count.
- **For the post:** the strongest primary source for the post's thesis: git's maintainers point to an all-lowercase convention enforced by tooling, which is what a `filename-case` rule in CI is.
- **Text:** `scratchpad/filenames-lit/A/src/git/v2.54.0/Documentation_gitfaq.adoc`, `scratchpad/filenames-lit/A/src/gh/git-commit-087c61677c35.json`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

### 2.7 git has shipped fixes for case-insensitive file systems for more than a decade, from `.gitignore` matching (1.7.4, Jan 2011) to FSMonitor (2.45.0, Apr 2024). VERIFIED (release notes read at `v2.56.1`)

- **Citation:** git release notes 1.7.4, 1.7.7.2, 1.7.8, 1.8.0, 1.8.3, 2.0.1, 2.7.0, 2.16.0, 2.17.0, 2.21.0, 2.45.0 (`Documentation/RelNotes/*.adoc` at `v2.56.1`), https://github.com/git/git/tree/v2.56.1/Documentation/RelNotes
- **What it says (examples, not a complete list):**
  - 1.7.4: support "has been improved. For example, the gitignore mechanism didn't pay attention" to case insensitivity. 1.7.7.2: "The attribute mechanism did not use case insensitive match when" `core.ignorecase` was set.
  - 1.8.0: "'git blame MAKEFILE' run in a history that has 'Makefile' but not" `MAKEFILE` got "confused on a case insensitive filesystem". 1.8.3: name tracking on such file systems "could get confused upon a" hash collision "and would loop forever."
  - 2.0.1: "On a case insensitive filesystem, merge-recursive incorrectly" deleted a file being renamed to a name differing only in case.
  - 2.17.0: adding files "spelling the directory path in different cases on case insensitive filesystem, corrupted" git's name hash. 2.45.0: "FSMonitor client code was confused when FSEvents were given in a" "different case on a case-insensitive filesystem".
- **Method:** I grepped the release notes found by GitHub code search for `case insensitive`, `case-insensitive`, `ignorecase` and `git mv` (56 files, saved), then read each hit. Code search may have missed files, so this is a floor, not a count.
- **Caveat:** release notes describe fixes, not how many users were hit.
- **For the post:** support for case folding in git is a long tail of special cases, not a solved problem; a convention that never creates case-only differences avoids that code path.
- **Text:** `scratchpad/filenames-lit/A/src/git/relnotes/1.7.4.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/1.7.7.2.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/1.8.0.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/1.8.3.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.0.1.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.17.0.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.45.0.adoc`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

### 2.8 CVE-2014-9390: on case-insensitive file systems a malicious tree could write `.Git/config` (or `.g\u200cit/config` on HFS+, `git~1/config` on NTFS) over the real `.git/config` and run commands; fixed 17–18 Dec 2014 in git 1.8.5.6, 1.9.5, 2.0.5, 2.1.4 and 2.2.1, which added `core.protectHFS` and `core.protectNTFS`. VERIFIED (RelNotes 2.2.1; NVD; commits `a42643aa`, `2b4c6efc`, `9102f958`; `environment.c`, `config.mak.uname` at `v2.54.0`); ANECDOTAL (maintainer's blog); Vendor (GitHub blog)

- **Citation:** NIST NVD, _CVE-2014-9390_ (published 12 Feb 2020; API record read 6 Dec 2026), https://nvd.nist.gov/vuln/detail/CVE-2014-9390 ; git release notes 2.2.1 (and 1.8.5.6, 1.9.5, 2.0.5, 2.1.4, same text) at `v2.56.1`, https://github.com/git/git/blob/v2.56.1/Documentation/RelNotes/2.2.1.adoc ; Junio C Hamano, _Git 1.8.5.6, 1.9.5, 2.0.5, 2.1.4 and 2.2.1 and thanking friends in Mercurial land_ (Git Blame blog, 18 Dec 2014), https://git-blame.blogspot.com/2014/12/git-1856-195-205-214-and-221-and.html ; Vicent Martí, _Vulnerability announced: update your Git clients_ (GitHub blog, 18 Dec 2014), https://github.blog/2014-12-18-vulnerability-announced-update-your-git-clients/ ; Jeff King, _read-cache: optionally disallow HFS+ .git variants_ (commit `a42643aa8d88`), https://github.com/git/git/commit/a42643aa8d88a2278acad2da6bc702e426476e9b ; Johannes Schindelin, _read-cache: optionally disallow NTFS .git variants_ (commit `2b4c6efc8211`) and _protect_ntfs: turn on NTFS protection by default_ (commit `9102f958ee52`, 2019), https://github.com/git/git/commit/9102f958ee5254b10c0be72672aa3305bf4f4704
- **What it says:**
  - RelNotes: "We used to allow committing a path '.Git/config' with Git that is" running on a case-sensitive file system; checking it out on a case-insensitive one "would have clobbered '.git/config', which is definitely not what" users expected. "Git now prevents you from tracking a path with '.Git' (in any case combination)". On HFS+, "certain unicode codepoints are ignored," so `.g\u200cit/config` counted as `.git/config`.
  - NVD: the flaw in git, Mercurial, libgit2, JGit and others could "allow remote Git servers to execute arbitrary commands" through a crafted tree, one of the three routes being "(3) mixed case that is improperly handled on a case-insensitive filesystem."
  - The new settings: "This patch ties the check to the core.protectHFS config option." "The variable does default to on for OS X," and the NTFS commit does the same with `core.protectNTFS` for Windows. Both commits are in `v1.8.5.6` and `v2.2.1` (tag dated 17 Dec 2014).
  - Credit (blog): discovered by Mercurial's developers, with fixes "coordinated for simultaneous releases" across implementations. GitHub's post: "Linux clients are not affected if they run in a case-sensitive filesystem." and "Repositories hosted on github.com cannot contain any of the malicious trees" "because we now verify and block these trees on push."
  - Since the Dec 2019 security releases (`v2.24.1`, back to `v2.14.6`), NTFS protection is on everywhere, for WSL: "we now have to enable the safe-guards of Git v1.9.5 also in WSL". At `v2.54.0`, `environment.c` defines `PROTECT_NTFS_DEFAULT 1` and only macOS builds set `PROTECT_HFS_DEFAULT=1`.
- **Caveat:** the docs at `v2.54.0` still say `core.protectNTFS` "Defaults to `true` on Windows, and `false` elsewhere.", which the source contradicts. The blog and GitHub's post are accounts by the maintainer and a vendor; the RelNotes and commits are the primary record.
- **For the post:** case folding isn't only a nuisance: the same property, two names for one file, let a repository overwrite git's own config. A history aside, not a reason for a JS naming rule.
- **Text:** `scratchpad/filenames-lit/A/src/git/relnotes/2.2.1.adoc`, `scratchpad/filenames-lit/A/src/nvd-CVE-2014-9390.json`, `scratchpad/filenames-lit/A/text/git-blame-blogspot-2014-12.txt`, `scratchpad/filenames-lit/A/text/github-blog-2014-git-vuln.txt`, `scratchpad/filenames-lit/A/src/gh/git-commit-a42643aa8d88.json`, `scratchpad/filenames-lit/A/src/gh/git-commit-2b4c6efc8211.json`, `scratchpad/filenames-lit/A/src/gh/git-commit-9102f958ee52.json`, `scratchpad/filenames-lit/A/src/git/v2.54.0/environment.c`, `scratchpad/filenames-lit/A/src/git/v2.54.0/config.mak.uname`, `scratchpad/filenames-lit/A/src/git/v2.54.0/Documentation_config_core.adoc`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

### 2.9 CVE-2021-21300: a crafted repository with symlinks could run code during a clone onto a case-insensitive file system when Git LFS (or another delay-capable filter) was configured; affected git 2.14.2 through 2.30.1, fixed on 9 Mar 2021 in 2.30.2 and maintenance releases back to 2.17.6. VERIFIED (GHSA-8prw-h3cq-mghm; RelNotes 2.17.6 and 2.30.2; commit `684dd4c2`; oss-security post); NVD's fixed-version list is wrong

- **Citation:** git, _malicious repositories can execute remote code while cloning_ (GitHub security advisory GHSA-8prw-h3cq-mghm, 9 Mar 2021), https://github.com/git/git/security/advisories/GHSA-8prw-h3cq-mghm ; NIST NVD, _CVE-2021-21300_, https://nvd.nist.gov/vuln/detail/CVE-2021-21300 ; Johannes Schindelin, _git: malicious repositories can execute remote code while cloning_ (oss-security, 9 Mar 2021), https://www.openwall.com/lists/oss-security/2021/03/09/3 ; Matheus Tavares, _checkout: fix bug that makes checkout follow symlinks in leading path_ (commit `684dd4c2b414`), https://github.com/git/git/commit/684dd4c2b414bcf648505e74498a608f28de4592 ; git release notes 2.17.6 and 2.30.2 (at `v2.56.1`)
- **What it says:**
  - The advisory: such a repository "may cause just-checked out script to be executed" "while cloning onto a case-insensitive file system such as NTFS, HFS+ or APFS". "Git for Windows configures Git LFS by default, and is therefore vulnerable." Affected range `>= 2.14.2, <= 2.30.1`; patched in 2.30.2, 2.29.3, 2.28.1 and back to 2.17.6.
  - The bug, from the fix: git caches which leading directories exist, and "when a path collision occurs (e.g. when checking out case-sensitive files" in a case-insensitive file system, the cache can go stale; with delayed checkout, "checkout could actually end up following the symlink" and write outside the repository.
  - The release post lists the fixed versions ending "v2.29.3, and v2.30.2." and includes a demo where `A/post-checkout` and a symlink `a` to `.git/hooks` collide.
  - NVD's description instead says "The fix versions are: 2.30.1, 2.29.3," but the compare API shows the fix commit is not in `v2.30.1` (diverged) and is in `v2.30.2`.
- **Caveat:** needs both symlink support and a globally configured delay-capable filter; credited to Matheus Tavares and Johannes Schindelin.
- **For the post:** a second, more recent example that names differing only in case are a security surface on the default Windows and Mac file systems, not just a style question. Aside material.
- **Text:** `scratchpad/filenames-lit/A/src/gh/ghsa-8prw-h3cq-mghm.json`, `scratchpad/filenames-lit/A/src/nvd-CVE-2021-21300.json`, `scratchpad/filenames-lit/A/text/openwall-oss-security-2021-03-09-3.txt`, `scratchpad/filenames-lit/A/src/gh/git-commit-684dd4c2b414.json`, `scratchpad/filenames-lit/A/src/git/relnotes/2.17.6.adoc`, `scratchpad/filenames-lit/A/src/git/relnotes/2.30.2.adoc`, `scratchpad/filenames-lit/A/check/git-tag-containment.txt`

---

## 3. Research

What research says about file names directly is thin; most of the nearest evidence is about identifiers, history tracking, or case collisions in file systems. 3.1–3.2 are the case-collision study, 3.3–3.6 what exists on file names in software, 3.7–3.9 renames and history, 3.10–3.12 identifier style, 3.13 the negative finding.

### 3.1 Copy and archive tools handle names that differ only in case unsafely and inconsistently; tar, rsync and `cp src/*` silently lose one of `foo` and `FOO`. VERIFIED (full text, USENIX PDF)

- **Citation:** Aditya Basu, John Sampson, Zhiyun Qian and Trent Jaeger, _Unsafe at Any Copy: Name Collisions from Mixing Case Sensitivities_ (21st USENIX Conference on File and Storage Technologies, FAST '23, Feb 2023, pp. 183–198), https://www.usenix.org/conference/fast23/presentation/basu ; PDF https://www.usenix.org/system/files/fast23-basu.pdf ; arXiv preprint https://arxiv.org/abs/2211.16735 ; artifacts https://github.com/mitthu/name-confusion
- **What it says:**
  - Motivating case: git's CVE-2021-21300, which the abstract says can lead to "code execution on a victim client" cloning onto a case-insensitive file system. The paper also names CVE-2014-9390 as an earlier git case.
  - Why it is getting more common: "Linux kernel version 5.2 added support for per-directory case-insensitivity to ext4" (2019), WSL copies Linux files onto NTFS, and Linus Torvalds is quoted warning of "actual and very subtle security issues".
  - Case folding is not just ASCII: "since case-folding for both floß and FLOSS is floss", the three can't coexist after a copy; a name with the Kelvin sign collides with `k` on NTFS and APFS but not on ZFS's default.
  - Taxonomy (Figure 1): name confusion splits into alias (symlink, hardlink, bind mount), squat, and collision, and collisions into case and encoding.
  - Results (Table 2a, copying from a case-sensitive to a case-insensitive file system): "Name collisions involving files generally result in silent data loss." With tar, "only one of these files will remain in the target directory"; "The other file is permanently lost without any notification." zip asks the user and `cp src/` refuses with an error, but `cp src/*` (the shell-expanded form) overwrites and can follow a symlink at the target. Colliding directories are merged by tar, zip, rsync and `cp src/*`, and permissions from one are applied to the other's contents. Dropbox renames instead: "Even when the underlying file system is case-sensitive, Dropbox treats it as" case-insensitive and renames one of the pair.
  - Case studies: dpkg matches its file database case-sensitively, so a package can replace another package's files or config through a collision; for the maintainers, "we analyzed 74,688 packages and found 12,237 filenames from those packages would collide" on a case-insensitive file system (a count of file names, no package count given). rsync follows a symlink planted in a colliding directory and writes outside the target. Apache's `.htaccess` protection is lost when tar merges `protected/` with `PROTECTED/`.
  - The overall finding: "utilities handle many name collision scenarios unsafely", leaving it to applications.
- **Method:** Generated test trees with colliding names at depth one and two across file types (files, directories, symlinks, hardlinks, pipes, devices), copied them with each utility, and detected collisions from auditd create/use traces. Flags were the ones most used in Debian: "We investigate 4752 .deb packages from the installation disk" of Debian 11.2.0 (Table 1 counts uses in package scripts: cp 538, tar 107, zip 69, rsync 42, `cp *` 25). Utilities tested: tar 1.30, zip 3.0, cp 8.30 (two invocations), rsync 3.1.3, and Dropbox: five tools, six columns. Linux only.
- **Caveat:** It is a security paper about copy tools on Linux, not about source repositories or JavaScript; git is a motivating CVE, not one of the tested tools. Move is argued to behave like copy rather than tested separately. The defences it proposes (an `O_EXCL_NAME` open flag) are proposals.
- **For the post:** The strongest primary source for the claim that two names differing only in case become one file on most developer machines, and that common tools pick the survivor silently. The floß/Kelvin examples show why all-lowercase ASCII (Biome's `requireAscii`) avoids more than the ASCII cases.
- **Text:** `scratchpad/filenames-lit/B/text/basu/fast23-basu.txt`, `scratchpad/filenames-lit/B/text/basu/usenix-page.txt`, `scratchpad/filenames-lit/B/src/basu/arxiv-2211.16735.xml`, `scratchpad/filenames-lit/B/src/basu/gh-name-confusion-repo.txt`

### 3.2 The first author's 2025 slides extend the work to AppArmor policies and to git clones on casefolding ext4, through ignorable Unicode characters. ANECDOTAL (talk slides, 7 May 2025)

- **Citation:** Aditya Basu, _Your Name is My Name: Attacking and Defending Programs from Name Collisions_ (slides dated 7 May 2025, hosted on Trent Jaeger's UC Riverside course page), https://cs.ucr.edu/~trentj/cs260-s25/slides/cs260-sos-sensitivity.pdf
- **What it says:**
  - Repeats the FAST results, then adds: an AppArmor rule denying `/opt/kelvin` doesn't stop `less` on a file created as `KELVIN` because "AppArmor assumes case-sensitivity"; and a git repository committing `.git` followed by a zero-width space, because "Ext4 and F2FS ignore the many invisible characters", so cloning onto a casefolding volume writes into `.git/hooks`. "And, Mercurial (hg) is also susceptible to this attack."
  - It quotes a Linux kernel patch, "unicode: Don't special case ignorable code points", as the eventual fix, and an email attributed to Linus Torvalds: "Nobody sane should do case folding filesystems under Linux".
  - OpenAlex lists no peer-reviewed follow-up paper by the same authors on name collisions; the three works citing the FAST paper there are by others or on other topics (TALISMAN, NDSS 2024, shares two authors but is about reference monitors).
- **Caveat:** Slides, not a paper; the kernel patch and email are shown as screenshots of text and weren't checked at their source.
- **For the post:** Only if the post wants one more example that case folding keeps producing new bugs years after the first git CVEs.
- **Text:** `scratchpad/filenames-lit/B/text/basu/cs260-sos-sensitivity.txt`, `scratchpad/filenames-lit/B/src/basu/openalex-citedby.json`

### 3.3 In legacy systems, file names carried the architecture: engineers defined subsystems by file name, and clustering by name matched experts' subsystems. VERIFIED (author's copy of the journal article); 1998 ICSE paper VERIFIED (metadata)

- **Citation:** Nicolas Anquetil and Timothy C. Lethbridge, _Recovering Software Architecture from the Names of Source Files_ (Journal of Software Maintenance: Research and Practice 11(3), 1999, pp. 201–221), https://doi.org/10.1002/(SICI)1096-908X(199905/06)11:3%3C201::AID-SMR192%3E3.0.CO;2-1 ; author's copy https://www.site.uottawa.ca/~tcl/papers/jsmanquetil/JSMAnquetil.pdf ; the conference version, _Extracting concepts from file names; a new file clustering criterion_ (ICSE 1998, pp. 84–93), https://doi.org/10.1109/ICSE.1998.671105 ; the companion _Design Quality of Subsystems Extracted from File Names_ (WCRE 1998), https://www.site.uottawa.ca/~tcl/papers/WCRE/WCRE98.pdf
- **What it says:**
  - Older systems kept thousands of files in one directory, with names of "a limited number of characters (perhaps 8 or 12) with few markers" (underscores or capitals) between words. With long names, "the purpose of a file may be clear from its name."
  - On naming conventions: "Many organisations have well established naming conventions", but "More often, however the naming convention is developed informally."
  - In the studied system, the engineers' "definition what constitutes a subsystem is mainly based on the files' names"; the system was "a legacy software system of 2 million LOC, with almost 2000" file names, and the benchmark decomposed 221 of 1,817 names by hand (12%).
- **Method:** File names were split into abbreviations by several methods and the resulting clusters compared with manual splits and with expert-proposed subsystems (Mitel telecom system).
- **Caveat:** One proprietary system, 1990s constraints (short names, no word markers). It shows names carry meaning, not that any letter case is better.
- **For the post:** Historical depth: before directories and long names, the file name was the module system, and teams kept informal conventions to make it work. Word separators were the scarce resource, which is what kebab-case and PascalCase each supply.
- **Text:** `scratchpad/filenames-lit/B/text/anquetil/JSMAnquetil.txt`, `scratchpad/filenames-lit/B/src/anquetil/crossref-jsm.json`, `scratchpad/filenames-lit/B/src/anquetil/crossref-icse98.json`

### 3.4 Where projects follow a test naming convention, it links tests to the code they test more accurately than other heuristics. VERIFIED (metadata + abstract)

- **Citation:** Bart Van Rompaey and Serge Demeyer, _Establishing Traceability Links between Unit Test Cases and Units under Test_ (CSMR 2009), https://doi.org/10.1109/CSMR.2009.39 ; abstract on the second author's page https://win.uantwerpen.be/~sdemey/Pubs/summ/VanRompaeyCSMR2009.html
- **What it says:** Six strategies were compared (naming and design conventions, static call graphs, calls before asserts, lexical analysis, version-log mining). "The results show that test conventions yield highly accurate results", with the call-before-assert heuristic as the fallback when conventions are missing.
- **Caveat:** Abstract only; Java-era test class naming (`FooTest` for `Foo`), which in Java is also the file name. It says nothing about letter case.
- **For the post:** A modest, real benefit of consistent file names: tools (and agents) can find a file's tests, and a test's subject, from the name alone.
- **Text:** `scratchpad/filenames-lit/B/text/misc/vanrompaey-csmr2009-summary.txt`

### 3.5 A 2026 census of 10,000 GitHub repositories counts which file names exist, not how they are cased; its top names are fixed conventional ones like `README.md` and `LICENSE`. VERIFIED (full arXiv v2)

- **Citation:** Andre Hora, João Eduardo Montandon and Diego Elias Costa, _What's Inside a GitHub Repository? An Empirical Study on the Contents of 10K Projects_ (arXiv 2605.16701v2, 2026), https://arxiv.org/abs/2605.16701
- **What it says:**
  - From 116,013 eligible repositories (100+ stars, 100+ commits, a commit in 2026), "we randomly selected 10,000 for analysis", "comprising over 10.9 million files" in 2026.
  - `README.md` prevalence "increased from 77.8% of repositories in 2016 to 95.3% in 2026"; `LICENSE` from 50.8% to 73.1%; `Dockerfile` from 5.7% to 23.9%. The authors note "these files are suggested by the GitHub platform when creating a new repository".
  - Emerging names in 2026 include `CLAUDE.md`, `AGENTS.md`, `SKILL.md` and `copilot-instructions.md`.
- **Method:** GitHub git-trees API snapshots for 2016, 2021 and 2026; counts of names, directories and extensions.
- **Caveat:** It doesn't analyse letter case or naming conventions at all; it is cited as the closest large-scale look at file names and as a dataset that could be mined for case.
- **For the post:** Every repository carries uppercase and mixed-case names fixed by convention (`README.md`, `LICENSE`, `Dockerfile`, `AGENTS.md`), which is why a filename rule needs an ignore list or a scope limited to source files.
- **Text:** `scratchpad/filenames-lit/B/text/misc/hora-2605.16701v2.txt`

### 3.6 In a 2026 study of cross-OS portability bugs in Python, case sensitivity was a real but rare category: 1 of the 151 projects with problems. VERIFIED (full arXiv v1; MSR 2026)

- **Citation:** Denini Silva, MohamadAli Farahat and Marcelo d'Amorim, _An Empirical Analysis of Cross-OS Portability Issues in Python Projects_ (MSR '26; arXiv 2609.25531v1), https://arxiv.org/abs/2609.25531
- **What it says:**
  - "Our cross-platform testing of 500 projects reveals that 11.2% exhibit OS-dependent test failures", and 102 confirmed problems came from 240 GitHub issues.
  - Table 4 lists "Case sensitivity" ("Filename case handling varies") under file and directory issues with 1 project in the test runs and 0 in the issues, out of 56 and 95 projects (151 in all). Path separators were the largest file sub-category (7 and 27).
  - Symptom: "Context-dependent: file exists but name differs only in case"; such bugs "may produce FileNotFoundError" that looks like a missing file. Fix pattern: "case-normalize filenames".
- **Method:** Re-ran test suites on Linux, macOS and Windows for 500 projects, and classified mined issues by hand.
- **Caveat:** Python, not JavaScript, and it studies code that opens files by name, not import resolution. One project is an anecdote, not a rate.
- **For the post:** The only measured share found: case-only name mismatches exist but are a small slice of cross-OS failures, and they are hard to diagnose because they look like a missing file. The JavaScript import case (bundlers, TypeScript) needs its own evidence.
- **Text:** `scratchpad/filenames-lit/B/text/misc/silva-2609.25531v1.txt`, `scratchpad/filenames-lit/B/text/misc/silva-2609.25531v1-layout.txt`, `scratchpad/filenames-lit/B/src/misc/arxiv-2609.25531.xml`

### 3.7 Git records no renames; it infers them from content at a 50% similarity default, follows them in `log` only for one file, and its FAQ suggests an all-lowercase naming convention against case conflicts. VERIFIED (git docs at `v2.54.0`)

- **Citation:** git `Documentation/diff-options.adoc`, `config/diff.adoc`, `config/merge.adoc`, `git-log.adoc`, `git-blame.adoc`, `git-mv.adoc`, `config/core.adoc` and `gitfaq.adoc` at tag `v2.54.0`, https://github.com/git/git/tree/v2.54.0/Documentation ; for example https://raw.githubusercontent.com/git/git/v2.54.0/Documentation/gitfaq.adoc
- **What it says:**
  - Rename detection is a threshold on similarity: `-M90%` counts a delete/add pair as a rename when most of the file is unchanged; "The default similarity index is 50%." `diff.renames` "Defaults to `true`" but affects only porcelain commands; merges consider at most 7000 files in the exhaustive rename pass ("currently defaults to 7000").
  - History: `git log --follow` will "Continue listing the history of a file beyond renames" but "(works only for a single file)." `git blame`: "The origin of lines is automatically followed across whole-file renames".
  - Case: `core.ignoreCase` is set at clone or init on case-insensitive file systems; it is an "Internal variable which enables various workarounds", for example when a listing finds 'makefile' where Git expects 'Makefile'.
  - The FAQ entry _Why do I have a file that's always modified?_: Git "doesn't perform any encoding or case folding", while Windows and macOS do, so two names differing only in case leave one file permanently "modified". Its advice: "Your project may prefer to adopt a naming convention, such as all-lowercase names," and "such a convention can be checked using a `pre-receive` hook" or in CI.
- **Caveat:** Docs describe behaviour, not frequency. A rename that also edits more than half the file shows up as a delete and an add.
- **For the post:** The cost of a rename in history in git's own words: inferred, threshold-based, followed automatically by `blame` but by `log` only with `--follow` on one path. And git's FAQ is a primary source recommending exactly what these rules enforce, for exactly the case-collision reason.
- **Text:** `scratchpad/filenames-lit/B/src/git/diff-options.adoc`, `scratchpad/filenames-lit/B/src/git/config-diff.adoc`, `scratchpad/filenames-lit/B/src/git/config-merge.adoc`, `scratchpad/filenames-lit/B/src/git/git-log.adoc`, `scratchpad/filenames-lit/B/src/git/git-blame.adoc`, `scratchpad/filenames-lit/B/src/git/config-core.adoc`, `scratchpad/filenames-lit/B/src/git/gitfaq.adoc`

### 3.8 Unrecorded moves and renames leave up to 38.9% of files in open source systems with incomplete history. VERIFIED (full text, copy hosted by the authors' company)

- **Citation:** Daniela Steidl, Benjamin Hummel and Elmar Juergens, _Incremental Origin Analysis of Source Code Files_ (MSR 2014, pp. 42–51), https://doi.org/10.1145/2597073.2597111 ; PDF https://teamscale.com/hubfs/26978363/Publications/2014-incremental-origin-analysis-of-source-code-files.pdf
- **What it says:**
  - "up to 38.9% of the files in open source systems have an incomplete history", because when a file is renamed by hand or copied, "the move/copy will not be recorded in the VCS", and history-based analyses (churn, change frequency, defect prediction) then start the file over.
  - On git: it has a similarity heuristic, but "there exists no scientific evaluation on Git's heuristic" the authors could compare against.
- **Method:** Clone detection plus name similarity, commit by commit, on seven open source systems (mostly SVN), checked against recorded moves and a developer survey.
- **Caveat:** 2014, mostly SVN repositories where moves are recorded explicitly; git infers renames instead, so the size of the gap there is a different question. Vendor-adjacent (the authors' company sells Teamscale).
- **For the post:** A rename is not free for tooling that mines history; the cost is quiet (split histories), not a broken build.
- **Text:** `scratchpad/filenames-lit/B/text/renames/steidl-msr2014.txt`

### 3.9 Untracked refactorings, renames and moves among them, split the histories of about a quarter of code entities in 15 Java systems. VERIFIED (metadata + abstract)

- **Citation:** André Hora, Danilo Silva, Marco Tulio Valente and Romain Robbes, _Assessing the Threat of Untracked Changes in Software Evolution_ (ICSE 2018, pp. 1102–1113), https://doi.org/10.1145/3180155.3180212
- **What it says:** "between 10 and 21% of changes at the method level" "in 15 large Java systems are untracked", resulting in "a large proportion (25%) of entities that may have their histories split".
- **Caveat:** Abstract only (rebuilt from OpenAlex's inverted index); method level, Java. The class-level figures circulating from the talk slides were not checked and are not used.
- **For the post:** Context for 3.8: losing history through renames is a known threat to mining studies, measured more than once.
- **Text:** `scratchpad/filenames-lit/B/text/renames/openalex-hora-icse2018-abstract.txt`, `scratchpad/filenames-lit/B/src/renames/openalex-hora-icse2018.json`

### 3.10 Identifiers, not file names: in 135 students, camelCase was read more accurately and, after training, faster. VERIFIED (metadata + abstract; numbers from the 2013 journal re-report in 3.12)

- **Citation:** Dave Binkley, Marcia Davis, Dawn Lawrie and Christopher Morrell, _To camelcase or under_score_ (ICPC 2009, pp. 158–167), https://doi.org/10.1109/ICPC.2009.5090039
- **What it says:** "An empirical study of 135 programmers and non-programmers was conducted"; "camel casing leads to higher accuracy among all subjects regardless of training", and "those trained in camel casing are able to recognize identifiers" "in the camel case style faster than identifiers in the underscore style".
- **Method:** An online task (the Applet-cloud experiment in 3.12): subjects saw a two- or three-word phrase, then picked it from a set of four identifiers (the phrase and three distractors) in one style.
- **Caveat:** Isolated identifiers, mostly students trained in camelCase; nothing about hyphens or file names. The 2013 re-analysis (3.12) gives the time cost: camelCase was slower on average.
- **For the post:** Label clearly as identifier evidence; it is the nearest controlled study of word-separation style.
- **Text:** `scratchpad/filenames-lit/B/src/ident/s2-10_1109_ICPC_2009_5090039.json`, `scratchpad/filenames-lit/B/src/ident/crossref-icpc2009-search.json`

### 3.11 Identifiers, not file names: an eye-tracking replication with 15 programmers trained in underscores found no accuracy difference and faster recognition of underscored identifiers. VERIFIED (metadata + abstract; numbers from 3.12)

- **Citation:** Bonita Sharif and Jonathan I. Maletic, _An Eye Tracking Study on camelCase and under_score Identifier Styles_ (ICPC 2010, pp. 196–205), https://doi.org/10.1109/ICPC.2010.41
- **What it says:** Its "subjects were trained mainly in the underscore style and were all programmers"; results show "no difference in accuracy between the two styles", and "subjects recognize identifiers in the underscore style more quickly." The 2013 article gives the sample as 15 Kent State programmers and explains the accuracy result: "only one subject gave a wrong answer".
- **Caveat:** 15 people, eight phrases, fixed style assignment; identifiers only.
- **For the post:** With 3.10, the training effect: people read fastest the style they were trained on. That argues for one consistent style more than for any particular one.
- **Text:** `scratchpad/filenames-lit/B/text/ident/openalex-icpc2010-abstract.txt`, `scratchpad/filenames-lit/B/text/ident/binkley-emse2013.txt`, `scratchpad/filenames-lit/B/src/ident/crossref-icpc2010.json`

### 3.12 Identifiers, not file names: across five studies and 150 people, camelCase helped beginners' accuracy at a time cost, experts were barely affected, and the authors advise against renaming legacy code for style. VERIFIED (full text, author's copy)

- **Citation:** Dave Binkley, Marcia Davis, Dawn Lawrie, Jonathan I. Maletic, Christopher Morrell and Bonita Sharif, _The impact of identifier style on effort and comprehension_ (Empirical Software Engineering 18(2), 2013, pp. 219–276; online 3 May 2012), https://doi.org/10.1007/s10664-012-9201-4 ; author's copy https://www.cs.kent.edu/~jmaletic/cs69995-PC/papers/EMSE12.pdf
- **What it says:**
  - Five studies (two find-the-phrase experiments, a find-the-identifier task in code, a reading-comprehension task, an eye-tracked memorisation task, and a read-aloud summary), 150 participants from Loyola and Kent State.
  - Applet-cloud (the 2009 study): correctness 0.89 for camelCase against 0.84 for underscores (odds ratio 1.515, p = 0.025), but "camel case takes 0.42 s (13.5%) longer than underscores". Tracker-cloud (the 2010 study): camelCase took 0.93 s longer on average, and 1.8 s longer for three-word phrases, with almost no difference for two words.
  - Cognitive-psychology background they cite: removing spaces hurts reading, but "shaded boxes had essentially no effect on reading", and "A shaded box depicts a space similar to an underscore."
  - Conclusions: "experienced software developers appear to be less affected by identifier style", while "beginners benefit from the use of camel casing"; "Expert programmers appear to not be impacted greatly by Style." "This would imply that refactoring legacy code to reflect newer identifier styles" "is most likely unwarranted in the context of readability." Overall the evidence "leads to the conclusion that camel case is the better choice", especially for beginners.
- **Method:** Timed online tests, eye tracking (Tobii 1750), read-aloud; GLMMs and mixed-effects regression.
- **Caveat:** Identifiers in code and prose, not file names; nobody tested kebab-case, since most languages can't use a hyphen in an identifier. Mostly students. The underscore-as-space result is the closest thing to evidence about hyphen separators, and it is indirect.
- **For the post:** Two honest uses: one consistent style matters more than which one (training effects), and the authors themselves say renaming existing code for style isn't justified by readability, which bears directly on a rule whose only fix is a rename.
- **Text:** `scratchpad/filenames-lit/B/text/ident/binkley-emse2013.txt`, `scratchpad/filenames-lit/B/src/ident/crossref-emse2013.json`

### 3.13 Nothing found studies the case convention of file names in software, or whether one case helps people find or read files. Negative finding

- **Searched (6 Dec 2026):** WebSearch for empirical studies of file naming conventions (kebab-case, PascalCase, case in file names, naming consistency across files), file renames in git and their frequency, rename-detection accuracy, and cross-platform build failures caused by case; OpenAlex works citing Basu et al.; Semantic Scholar and Crossref for the identifier studies; arXiv for 2025–2026 MSR papers.
- **What turned up instead:** identifier-style studies (3.10–3.12), architecture recovery from file names (3.3), test naming conventions (3.4), a census of file names that ignores case (3.5), one portability study with a case category (3.6), history studies on renames (3.8–3.9), and many practitioner posts and bug reports (not used here). Also an identifier-naming study of Chinese and American developers (Yin and Feitelson, arXiv 2612.01628) and one on naming-style convergence in the LLM era (9.10), both identifiers only.
- **Not found:** any study measuring how often JavaScript or TypeScript projects use kebab-case against PascalCase file names, how often case-only import mismatches break builds, how often projects rename files to meet a convention, or what such renames cost.
- **For the post:** Say plainly that the case for a file naming convention rests on mechanism (case-insensitive file systems, git, tooling) and consistency, not on measured readability. The corpus work can fill the frequency gap.
- **Text:** `scratchpad/filenames-lit/B/src/misc/arxiv-batch1.xml`

---

## 4. Tools that see case problems

Which tools catch an import whose case differs from the file on disk, when they started, and what each one actually checks.

### 4.1 TypeScript added `forceConsistentCasingInFileNames` in 1.8 (February 2016), put it in `tsc --init` output in 2019, and made it the default in 5.0 (March 2023). VERIFIED (PRs, issue and design notes via `gh api`; option source at `v6.0.3`; 5.0 release notes at TypeScript-Website `4d5141c3`; tags checked); Vendor (Microsoft)

- **Citation:** Microsoft TypeScript team, PR #5275 (merged 27 Oct 2015) https://github.com/microsoft/TypeScript/pull/5275 ; issue #17542 (Aug 2017) https://github.com/microsoft/TypeScript/issues/17542 ; PR #27464 (closed unmerged Apr 2019) https://github.com/microsoft/TypeScript/pull/27464 ; PR #33614 (merged 27 Sep 2019) https://github.com/microsoft/TypeScript/pull/33614 ; _Design Meeting Notes, 1/18/2023_ (issue #52296) https://github.com/microsoft/TypeScript/issues/52296 ; PR #52298 (merged 21 Jan 2023) https://github.com/microsoft/TypeScript/pull/52298 ; _TypeScript 5.0_ release notes https://github.com/microsoft/TypeScript-Website/blob/4d5141c3fdf9c241ee2f1a8cf9042c7334778924/packages/documentation/copy/en/release-notes/TypeScript%205.0.md ; option definition https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/commandLineParser.ts
- **What it says:**
  - PR #5275 added the option with the description "Disallow inconsistently-cased references to the same file." The option is absent from `commandLineParser.ts` at `v1.7.5` (released 14 Dec 2015) and present at `v1.8.2` (released 22 Feb 2016).
  - Issue #17542: a user lost a day to a debugger that would not stop on breakpoints, caused by one mis-cased import. "No warnings or execution problems occurred from this mistake", and "I think having this flag off is a bad default".
  - PR #27464, which would have flipped the default, was closed unmerged. PR #33614 instead "Enabled `forceConsistentCasingInFileNames` in newly generated `tsconfig.json`s created by `tsc --init`".
  - The 18 Jan 2023 design meeting gave the reason to turn it on: "Catch issues between Windows/Mac/Linux ahead of pushing out to CI." and "We think it's good to turn on."
  - The 5.0 notes: the option, "which ensured that all references to the same file name", "in a project agreed in casing, now defaults to `true`." At `v6.0.3` the option still has `defaultValueDescription: true`.
- **Caveat:** The 1.8 date comes from checking the source at each tag, not from the 1.8 release notes, which I did not open. In 6.0.3 the option's description is `Ensure_that_casing_is_correct_in_imports`; the 2015 wording survives as message TS6078.
- **For the post:** A seven-year timeline from opt-in flag to default, and the TypeScript team's own one-line reason: catch it before CI does.
- **Text:** `scratchpad/filenames-lit/C/src/gh/ts-pr-5275-files.json`, `scratchpad/filenames-lit/C/src/gh/ts-issue-17542.json`, `scratchpad/filenames-lit/C/src/gh/ts-pr-33614.json`, `scratchpad/filenames-lit/C/src/gh/ts-issue-52296.json`, `scratchpad/filenames-lit/C/text/ts-release-notes-5.0.md`, `scratchpad/filenames-lit/C/src/ts/commandLineParser-v6.0.3.ts`, `scratchpad/filenames-lit/C/check/ts-option-history.txt`

### 4.2 TypeScript's option compares spellings inside one program, not against the disk: one mis-cased import is reported only when the real file also enters the program under its own name, as it does through an `include` glob. VERIFIED (option doc at TypeScript-Website `4d5141c3`, diagnostics at `v6.0.3`, design notes); My check (local run); Vendor (Microsoft)

- **Citation:** Microsoft, _forceConsistentCasingInFileNames_ (tsconfig reference) https://github.com/microsoft/TypeScript-Website/blob/4d5141c3fdf9c241ee2f1a8cf9042c7334778924/packages/tsconfig-reference/copy/en/options/forceConsistentCasingInFileNames.md (live: https://www.typescriptlang.org/tsconfig/#forceConsistentCasingInFileNames) ; `diagnosticMessages.json` at v6.0.3 https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/diagnosticMessages.json ; design notes #52296 https://github.com/microsoft/TypeScript/issues/52296
- **What it says:**
  - The reference starts: "TypeScript follows the case sensitivity rules of the file system it's running on." It then says "TypeScript will issue an error if a program tries to include a file" "by a casing different from the casing on disk."
  - The design notes say otherwise: "It doesn't check whether the paths match what's on disk," "it just checks whether the paths are consistent across the project." The meeting asked whether everyone was fine that "it doesn't 'do what people think', right?"
  - Both errors compare two spellings already in the program: TS1149 "File name '{0}' differs from already included file name '{1}' only in casing." and TS1261 "Already included file name '{0}' differs from file name '{1}' only in casing."
  - My check (tsc 6.0.3): `app.ts` imports `./Button`, the file is `button.ts`. With a `files` list naming only `app.ts`, exit 0 with the option on, off and unset. With `include: ["*.ts"]`, which lists `button.ts` by its disk name, TS1261 with the option on or unset, and exit 0 with it off. Two files importing `./Button` and `./button`: TS1149 on or unset, nothing off.
- **Caveat:** In a usual project `include` covers the source tree, so a mis-cased import of a project file is caught by default since 5.0. What slips through is anything the glob doesn't list: package imports (4.3), files outside `include`, files reached only by an import. The reference doc's wording overstates the check.
- **For the post:** TypeScript catches most mis-cased relative imports today, but as a side effect of seeing two spellings, which is why package imports and odd setups still get through.
- **Text:** `scratchpad/filenames-lit/C/text/ts-tsconfig-forceConsistentCasingInFileNames.md`, `scratchpad/filenames-lit/C/src/gh/ts-issue-52296.json`, `scratchpad/filenames-lit/C/text/ts-diagnosticMessages-v6.0.3.json`, `scratchpad/filenames-lit/C/check/tsc-casing.txt`

### 4.3 The request to make TypeScript check casing against the disk has been open since February 2018: the team cited `realpath` cost, accepted PRs in 2019, and package imports are still unchecked. VERIFIED (issue #21736 and its comments); Vendor (Microsoft)

- **Citation:** Microsoft/TypeScript issue #21736, _Suggestion: case-sensitive imports_ (opened 7 Feb 2018 by ccorcos; open on 6 Dec 2026) https://github.com/microsoft/TypeScript/issues/21736
- **What it says:**
  - The opening report: a Mac-built server crashed on Linux; the import mistake "took down the whole server because linux imports are case sensitive."
  - mhegazy (a TypeScript contributor, Feb 2018): the option "should catch some of the scenarios involved here." "it does not catch all of them though." On checking the disk: "the reason why we did not do that is realPath has negative perf".
  - RyanCavanaugh (a TypeScript team member, Jul 2019): "Accepting PRs to have this flag result in checking the disk casing" "against the user-specified casing".
  - In 2021 users narrowed the gap to package imports such as `@material-ui/core/link`: "`forceConsistentCasingInFileNames: true` does not help, imports are still case insensitive".
  - A 2019 commenter drew the naming conclusion: "I'm starting to realize that kebab-case is a very good naming strategy for files."
- **Caveat:** An issue thread, not a study. Most comments predate the 5.0 default. No count of affected users exists.
- **For the post:** The compiler stopped short of checking the disk for speed, and users answered by making file names all-lowercase.
- **Text:** `scratchpad/filenames-lit/C/src/gh/ts-issue-21736.json`, `scratchpad/filenames-lit/C/src/gh/ts-issue-21736-comments.json`

### 4.4 On a case-insensitive disk, TypeScript's `include` silently drops `Brand.tsx` when `brand.ts` exists, so a file with a type error is never checked; filed August 2026 and open. VERIFIED (issue #64098 and comments); My check (local run); Vendor (Microsoft)

- **Citation:** Microsoft/TypeScript issue #64098, _tsconfig `include` silently drops `Foo.tsx` when `foo.ts` exists, on a case-insensitive filesystem_ (30 Aug 2026, label Bug) https://github.com/microsoft/TypeScript/issues/64098
- **What it says:**
  - On macOS and Windows the second file "is dropped from the program with no diagnostic at all", while on Linux the same tree reports the type error.
  - RyanCavanaugh: the extension de-duplication exists so that "we always choose a file's input over its output", and the fix needs a different rule.
  - My check (tsc 6.0.3): `src/brand.ts` plus `src/Brand.tsx` with a deliberate type error; `--showConfig` lists only `./src/brand.ts` and `tsc --noEmit` exits 0.
- **Caveat:** An edge case (names that differ in case and extension). The issue says TypeScript 7.0.2 behaves the same; I didn't run it. One comment on the issue is called AI spam by the maintainer; I quote neither it nor rely on it.
- **For the post:** A case-insensitive disk can hide a whole file from the type checker, not only a mis-typed import.
- **Text:** `scratchpad/filenames-lit/C/src/gh/ts-issue-64098.json`, `scratchpad/filenames-lit/C/src/gh/ts-issue-64098-comments.json`, `scratchpad/filenames-lit/C/check/ts-64098-include-drops-file.txt`

### 4.5 webpack has warned since March 2014 when two modules' paths differ only in case, after a user found jQuery bundled twice; one mis-cased import on its own gets no warning. VERIFIED (issue #210 with comments, commit `998870d9`, source at `v5.113.0`)

- **Citation:** webpack issue #210 (20 Mar 2014) https://github.com/webpack/webpack/issues/210 ; commit `998870d9` (31 Mar 2014) https://github.com/webpack/webpack/commit/998870d9eec1b63118b6ddc38c6bde01e66d96b8 ; https://github.com/webpack/webpack/blob/v5.113.0/lib/diagnostics/WarnCaseSensitiveModulesPlugin.js ; https://github.com/webpack/webpack/blob/v5.113.0/lib/errors/CaseSensitiveModulesWarning.js
- **What it says:**
  - The report: two files required `jQuery` and `jquery`, which "leads to duplicate integration of jQuery"; "When I fix the casing, the size is about 90KB smaller". It calls Node's issue (4.8) "basically the same problem".
  - sokra (Tobias Koppers, who also wrote the fix commit): "This is a problem with a case-insensitive filesystem." and "By convention module names should be lowercase." Another user asked: "Would it be possible to warn when you're including the same module name twice".
  - The commit that closed it: "Warn about modules with matching names if case is ignored".
  - At `v5.113.0` the plugin lowercases every module identifier when the compilation seals and warns when one lowercased key holds more than one spelling (`map.size > 1`): "There are multiple modules with names that only differ in casing." "This can lead to unexpected behavior when compiling on a filesystem with other case-semantic." "Use equal casing."
- **Caveat:** Read from source; webpack was not run here. One mis-cased import makes one module with one spelling, so the warning cannot fire for it.
- **For the post:** The earliest bundler response I found, and the first documented symptom: the same library bundled twice.
- **Text:** `scratchpad/filenames-lit/C/src/gh/webpack-issue-210.json`, `scratchpad/filenames-lit/C/src/gh/webpack-issue-210-comments.json`, `scratchpad/filenames-lit/C/src/gh/webpack-commit-998870d9.json`, `scratchpad/filenames-lit/C/text/webpack-CaseSensitiveModulesWarning-v5.113.0.js`, `scratchpad/filenames-lit/C/text/webpack-WarnCaseSensitiveModulesPlugin-v5.113.0.js`

### 4.6 case-sensitive-paths-webpack-plugin checks each import's whole path against the disk, and Create React App turned it on in development in August 2016 after a mis-cased import silently broke its file watcher. VERIFIED (plugin README at `6a6f00e1`; CRA issue #240 with comments, release v0.2.1, config at `v5.0.1`); Vendor (Meta) for CRA

- **Citation:** Urthen (GitHub), _case-sensitive-paths-webpack-plugin_ README (2.4.0, commit `6a6f00e1`, 22 Feb 2021) https://github.com/Urthen/case-sensitive-paths-webpack-plugin/blob/6a6f00e17313a5a49288d7e84ca5e10a2a99e921/README.md ; create-react-app issue #240 (27 Jul 2016) https://github.com/react/create-react-app/issues/240 ; release v0.2.1 (1 Aug 2016) https://github.com/react/create-react-app/releases/tag/v0.2.1 ; https://github.com/react/create-react-app/blob/v5.0.1/packages/react-scripts/config/webpack.config.js
- **What it says:**
  - README: "This Webpack plugin enforces the entire path of all required modules" "match the exact case of the actual path on disk." It is aimed at "developers working on OSX, which does not follow strict path case sensitivity,".
  - CRA #240: a user's edits in subfolders didn't trigger a rebuild. Dan Abramov (gaearon) asked whether "the name you're importing has a different casing from the filesystem name", adding "I've seen this trip the watcher." It was the cause. Then: "We should warn/err in such cases, at least in user code." "It's weird that webpack tolerates it."
  - Release v0.2.1: "We now warn if you import a file with mismatched casing" "because this breaks the watcher".
  - CRA 5.0.1 still says: "Watcher doesn't work well if you mistype casing in a path so we use" "a plugin that prints an error when you attempt to do this." It runs in development only (`isEnvDevelopment && new CaseSensitivePathsPlugin()`).
- **Caveat:** The repository moved from `facebook/` to `react/`; the old issue URL answered 404 to curl, the new one 200. The plugin's cost was not measured here.
- **For the post:** The first symptom CRA fixed was on the developer's own machine (a watcher that stopped rebuilding), not a Linux build failure.
- **Text:** `scratchpad/filenames-lit/C/text/cspwp-README-6a6f00e1.md`, `scratchpad/filenames-lit/C/src/gh/cra-issue-240-comments.json`, `scratchpad/filenames-lit/C/src/gh/cra-release-v0.2.1.json`, `scratchpad/filenames-lit/C/text/cra-webpack.config-v5.0.1.js`

### 4.7 Next.js added the case-sensitive-paths plugin in January 2017 and removed it in March 2019 because it costs file-system calls; its error page still names casing as a cause of Linux CI failures. VERIFIED (issue #696, PRs #697 and #6587 with the diff, error page at `v16.5.0`); Vendor (Vercel)

- **Citation:** vercel/next.js issue #696 (8 Jan 2017) https://github.com/vercel/next.js/issues/696 ; PR #697 (merged 9 Jan 2017) https://github.com/vercel/next.js/pull/697 ; PR #6587 (merged 10 Mar 2019) https://github.com/vercel/next.js/pull/6587 ; _Module Not Found_ error page at v16.5.0 https://github.com/vercel/next.js/blob/v16.5.0/errors/module-not-found.mdx (live: https://nextjs.org/docs/messages/module-not-found)
- **What it says:**
  - arunoda, #696: macOS resolves names case-insensitively, and "This will cause errors in production." PR #697: "Add case sensitive checks for imports and JSON page resolver".
  - The config comment that #6587 deleted: "Since on macOS the filesystem is case-insensitive".
  - timneutkens, #6587: "While this is a nice feature it does filesystem operations" "to check if the resolved file matches the filesystem."
  - The error page today: "Incorrect casing will lead to build failures on case-sensitive environments" "like most Linux-based continuous integration and can cause issues with Fast Refresh."
- **Caveat:** #6587 gives no timing. The bot's build-duration rows on the PR (+0.82% and +2.65% for a change that removes work) are run-to-run noise, not evidence either way. Turbopack was not checked.
- **For the post:** Cost is the reason tools keep giving for skipping the check (Next.js here, Vite in 4.10, TypeScript in 4.3); a lint-time naming rule costs nothing at build time.
- **Text:** `scratchpad/filenames-lit/C/src/gh/next-issue-696.json`, `scratchpad/filenames-lit/C/src/gh/next-pr-697.json`, `scratchpad/filenames-lit/C/src/gh/next-pr-6587.json`, `scratchpad/filenames-lit/C/src/gh/next-pr-6587-files.json`, `scratchpad/filenames-lit/C/text/next-errors-module-not-found-v16.5.0.mdx`

### 4.8 Node.js caches modules by resolved filename, so on a case-insensitive disk `./foo` and `./FOO` load one file twice as two modules; the docs say so, and a 2014 request to fix it was called unfixable. Bun loads it once. VERIFIED (docs at `v24.14.1`, issue #6829 with comments); My check (local run)

- **Citation:** Node.js, _Module caching caveats_ (`doc/api/modules.md` at v24.14.1) https://github.com/nodejs/node/blob/v24.14.1/doc/api/modules.md#module-caching-caveats ; nodejs/node-v0.x-archive issue #6829 (9 Jan 2014) https://github.com/nodejs/node-v0.x-archive/issues/6829
- **What it says:**
  - "Modules are cached based on their resolved filename." On case-insensitive file systems "the cache will still treat them as different modules" "and will reload the file multiple times." The example says the two requires return two objects "irrespective of whether or not `./foo` and `./FOO` are the same file."
  - Issue #6829: "require() loads same module multiple times if case is different". sam-github: "This genuinely sucks, but it does not appear fixable." rlidwka: "I believe it's working as intended."
  - My check (Node v24.14.1): `require('./foo') === require('./Foo')` is false, the file loads twice, and the cache holds `foo.js` and `Foo.js`; dynamic and static ESM imports also load twice. Bun 1.4.5 returns the same object and loads once in all three. `fs.realpathSync('Foo.js')` returns `Foo.js`, while `fs.realpathSync.native` returns `foo.js`.
- **Caveat:** Bun's behaviour is observed, not documented anywhere I found. The archive issue was closed in April 2023; its last comment (2016) points to a PR I didn't open.
- **For the post:** Two copies of one module break singletons and identity checks without crashing on the developer's machine, and the bug can't happen on Linux, where the import fails instead. TypeScript #21736 has a user report of this (duplicate type registrations), and Vite #7479 shows two imports of one class comparing unequal (4.10).
- **Text:** `scratchpad/filenames-lit/C/text/node-modules-v24.14.1.md`, `scratchpad/filenames-lit/C/src/gh/node-v0x-issue-6829.json`, `scratchpad/filenames-lit/C/src/gh/node-v0x-issue-6829-comments.json`, `scratchpad/filenames-lit/C/check/node-bun-module-cache.txt`

### 4.9 esbuild has warned on a single mis-cased import since 0.8.47 (February 2021), by comparing the import with the real directory entry; it skips code inside `node_modules`. VERIFIED (source at `v0.28.2`, CHANGELOG-2021); My check (local run)

- **Citation:** evanw, esbuild, `internal/bundler/bundler.go` and `internal/fs/fs.go` at v0.28.2 https://github.com/evanw/esbuild/blob/v0.28.2/internal/bundler/bundler.go , https://github.com/evanw/esbuild/blob/v0.28.2/internal/fs/fs.go ; _Changelog: 2021_ https://github.com/evanw/esbuild/blob/v0.28.2/CHANGELOG-2021.md
- **What it says:**
  - 0.8.47 (released 18 Feb 2021): "Warn when importing a path with the wrong case". Such an import "will work on Windows and sometimes on macOS because they have case-insensitive file systems," "but it will never work on Linux because it has a case-sensitive file system."
  - Source: the warning text is "Use %q instead of %q to avoid issues with case-sensitive file systems", guarded by `!helpers.IsInsideNodeModules(absResolveDir)`. `DirEntries.Get` looks a name up by `strings.ToLower(query)` and returns a `DifferentCase` when `entry.base != query`.
  - 0.12.16 notes that on Windows "esbuild needs to treat both of these paths as the same" "to avoid incorrectly bundling the file twice." It does so "by identifying files by their lower-case file path".
  - My check (esbuild 0.28.1): one `[different-path-case]` warning for `./Button`, exit 0, and one copy of `button.js` in the bundle, with one spelling or two.
- **Caveat:** A warning, not an error: the build passes. Not run on Linux, so I don't know whether esbuild's lowercased directory map lets the same import build there.
- **For the post:** The single-import check is cheap when the bundler already reads directory listings; esbuild is the counterexample to the cost argument in 4.7 and 4.10.
- **Text:** `scratchpad/filenames-lit/C/text/esbuild-CHANGELOG-2021.md`, `scratchpad/filenames-lit/C/text/esbuild-bundler-v0.28.2.go`, `scratchpad/filenames-lit/C/text/esbuild-fs-v0.28.2.go`, `scratchpad/filenames-lit/C/check/bundlers-casing.txt`

### 4.10 Vite has no case check for imports: a 2020 PR was declined as too expensive, the tracking issue has been open since October 2020, and the latest fix PR was closed in March 2026; static assets have been case-sensitive since Vite 4.0. VERIFIED (issues #342, #964, #7479, #9260 and PRs #361, #976, #10475, #10948 via `gh api`; CHANGELOG at `v4.0.0`)

- **Citation:** vitejs/vite issue #342 (3 Jun 2020) https://github.com/vitejs/vite/issues/342 ; PR #361 (closed unmerged 10 Jun 2020) https://github.com/vitejs/vite/pull/361 ; issue #964 (26 Oct 2020, open, labels `enhancement` and `p3-significant`) https://github.com/vitejs/vite/issues/964 ; PR #976 (closed unmerged Jan 2021) https://github.com/vitejs/vite/pull/976 ; issue #7479 https://github.com/vitejs/vite/issues/7479 ; PR #10948 (closed unmerged 25 Mar 2026) https://github.com/vitejs/vite/pull/10948 ; issue #9260 https://github.com/vitejs/vite/issues/9260 ; PR #10475 (merged 12 Nov 2022) https://github.com/vitejs/vite/pull/10475 ; CHANGELOG at v4.0.0 https://github.com/vitejs/vite/blob/v4.0.0/packages/vite/CHANGELOG.md
- **What it says:**
  - #342: an import of `./Counter` for `counter.tsx`; "vite serve works fine, but vite should report error in this situation." and "Also, hmr is broken in this case."
  - yyx990803 (a Vite maintainer) on PR #361: it "seems quite expensive to add a recursive fs readdir check for every file request." Also: "if the both the OS and the browser allow case-insensitive filenames," "maybe it should just work." The author closed it: "You have a point. We should fix hmr instead."
  - #964 (17 comments): haoqunjiang (a Vite organisation member): "By default, the filesystem used by macOS is case-insensitive though case-preserving." "So Vue CLI has the `case-sensitive-paths-webpack-plugin` built-in to avoid such edge cases." Users report a bug that "turned out to be a single character in the file name" and a build that "was failing in one of our pipelines and not locally".
  - #7479 shows two imports of one class under two spellings comparing unequal (`S1 === S2` is false); sapphi-red (a maintainer) replied "Maybe this is a duplicate of #964?"
  - Static files: benmccann's PR #10475, in the 4.0.0 changelog as "feat: handle static assets in case-sensitive manner (#10475)": "Enforce case sensitivity so that your code works" "if you develop on Mac / Windows and then deploy to Linux."
- **Caveat:** Vite was not run. Vite is now developed by VoidZero. Vite 8 bundles with Rolldown (4.11, 4.13), whose behaviour with two spellings I measured only directly, not through Vite.
- **For the post:** The most-used dev server leaves import case to the user; #964 is a current, open citation.
- **Text:** `scratchpad/filenames-lit/C/src/gh/vite-issue-342.json`, `scratchpad/filenames-lit/C/src/gh/vite-pr-361-comments.json`, `scratchpad/filenames-lit/C/src/gh/vite-issue-964-comments.json`, `scratchpad/filenames-lit/C/src/gh/vite-issue-7479-comments.json`, `scratchpad/filenames-lit/C/src/gh/vite-pr-10475.json`, `scratchpad/filenames-lit/C/text/vite-CHANGELOG-v4.0.0.md`

### 4.11 Bundling a file imported under two spellings, Rolldown 1.2.13 emits two copies of the module and Bun 1.4.5 emits one; neither warns, and neither says anything about a single mis-cased import. My check (local run)

- **Citation:** My check, `scratchpad/filenames-lit/C/cases/bundle-case` (`button.js`; `one.js` imports `./Button`; `two.js` imports `./Button` and `./button`); Oxc issue #19763 for Vite's move to Rolldown https://github.com/oxc-project/oxc/issues/19763
- **What it says:**
  - Rolldown: `one.js` builds silently with one copy; `two.js` builds silently with two `//#region` blocks (`Button.js` and `button.js`), and running the bundle prints `true 2` (the module body ran twice).
  - `bun build`: silent, one copy for both; `bun two.js` prints `true 1`.
  - esbuild (4.9) warns and keeps one copy.
  - Oxc #19763 gives the context: "With Vite 8 using rolldown,".
- **Caveat:** One Mac, one file. Rollup (JavaScript) and Vite were not run. I found no Bun or Rolldown docs on case.
- **For the post:** The bundlers disagree on the same input: one warns, one duplicates, one merges, all silently on the duplication side.
- **Text:** `scratchpad/filenames-lit/C/check/bundlers-casing.txt`, `scratchpad/filenames-lit/C/src/gh/oxc-issue-19763.json`

### 4.12 `import/no-unresolved` and import-x's copy are the only lint rules I found that report a single mis-cased import, through their default `caseSensitive` option; they probe the disk and do it only on case-insensitive file systems. VERIFIED (docs and CHANGELOG at `v2.32.0`; import-x docs and installed source at `v4.19.0`); My check (local run)

- **Citation:** import-js, _import/no-unresolved_ docs at v2.32.0 https://github.com/import-js/eslint-plugin-import/blob/v2.32.0/docs/rules/no-unresolved.md ; CHANGELOG at v2.32.0 https://github.com/import-js/eslint-plugin-import/blob/v2.32.0/CHANGELOG.md ; un-ts, _import-x/no-unresolved_ docs at v4.19.0 https://github.com/un-ts/eslint-plugin-import-x/blob/v4.19.0/docs/rules/no-unresolved.md
- **What it says:**
  - "this rule will report paths whose case do not match" "the underlying filesystem path, if the FS is not case-sensitive." It also says "The `caseSensitive` option does not detect case for the current working directory."
  - CHANGELOG 2.0.0 (30 Sep 2016): "Case-sensitivity: now specifically (and optionally) reported by" `no-unresolved`. 2.8.0 (Oct 2017): "Case-sensitivity checking ignores working directory and ancestors."
  - import-x 4.19.0 source: `CASE_SENSITIVE_FS` is set at load by testing whether a re-cased copy of the module's own file name exists, and `fileExistsWithCaseSync` returns early when it does.
  - My check (ESLint 10.16.0, import-x 4.19.0, TypeScript resolver): three errors, "Casing of ./Button does not match the underlying filesystem", including a mis-cased folder (`./Components/card`); exit 0 with `caseSensitive: false`.
- **Caveat:** On Linux the case probe is skipped, but the mis-cased path then fails to resolve, so the rule should still report it as unresolved; I couldn't run that. Needs a resolver and costs file-system calls per import. Ultracite's ESLint core sets `import-x/no-unresolved` off (Notes on Ultracite's presets).
- **For the post:** The one lint-time check for import case exists, but it is off in Ultracite, missing in Oxlint (4.13), and Biome's nearest rule ignores case (4.14).
- **Text:** `scratchpad/filenames-lit/C/text/eslint-import-no-unresolved-v2.32.0.md`, `scratchpad/filenames-lit/C/text/eslint-import-CHANGELOG-v2.32.0.md`, `scratchpad/filenames-lit/C/text/import-x-no-unresolved-v4.19.0.md`, `scratchpad/filenames-lit/C/src/import-x/installed-4.19.0-lib-utils-resolve.js`, `scratchpad/filenames-lit/C/check/import-x-no-unresolved-case.txt`

### 4.13 Oxlint 1.96.0 has no `no-unresolved` rule: it was implemented once and removed for false positives, and the issue to bring it back has been open since February 2026; I found no case check in oxc-resolver. VERIFIED (issue #19763; rule tree at `oxlint_v1.96.0`; resolver source at `v11.25.0`); Vendor (VoidZero)

- **Citation:** oxc-project/oxc issue #19763, _linter: support for import/no-unresolved_ (camc314, 26 Feb 2026, open) https://github.com/oxc-project/oxc/issues/19763 ; rule directory https://github.com/oxc-project/oxc/tree/oxlint_v1.96.0/crates/oxc_linter/src/rules/import ; oxc-resolver v11.25.0 https://github.com/oxc-project/oxc-resolver/tree/v11.25.0
- **What it says:**
  - "The rule was originally removed due to false positives/stability issues." It proposes that "this rule should start it's life in the nursery category,". The issue links the original PR #2475 and the removal #3023.
  - The `rules/import/` directory at `oxlint_v1.96.0` has no `no_unresolved.rs`.
  - In oxc-resolver v11.25.0, a search of `lib.rs`, `file_system.rs` and `path.rs` for case handling finds only unrelated uses (a `node_modules` segment test and package-export target checks), nothing that compares an import's case with the disk.
- **Caveat:** Absence claims from a file list and a text search. PRs #2475 and #3023 were not opened.
- **For the post:** On Ultracite's default Oxlint path nothing checks import case; the file-name rule is the only casing guard.
- **Text:** `scratchpad/filenames-lit/C/src/gh/oxc-issue-19763.json`, `scratchpad/filenames-lit/C/src/oxc-tree-oxlint_v1.96.0.txt`

### 4.14 Biome's `noUnresolvedImports` checks that imported names exist, not path case: on a case-insensitive disk it resolves `./Button` to `button.js`, checks the exports through it, and says nothing about case. VERIFIED (rule source at `2bd04a25`); My check (local run)

- **Citation:** Biome, `crates/biome_js_analyze/src/lint/correctness/no_unresolved_imports.rs` at `2bd04a25` https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/crates/biome_js_analyze/src/lint/correctness/no_unresolved_imports.rs
- **What it says:**
  - The rule's summary: "Warn when importing non-existing exports." Its known limitation: "This rule does not validate imports through dynamic `import()`".
  - My check (Biome 2.6.10): nothing for `./Button` (one or two spellings) or `./Components/card`; a missing file gets "cannot be resolved: module not found", and a missing name imported through `./Button` gets "has no export named nope." So the rule runs, resolves the mis-cased path and is silent about case.
- **Caveat:** My first control was wrong (`missing.js` importing `./missing` resolves to itself); two later controls are in the same check file. Ultracite has the rule off in `biome/core` and on in `biome/type-aware`.
- **For the post:** Biome has no import-case check; on Biome, too, the file-name rule is the only guard.
- **Text:** `scratchpad/filenames-lit/C/text/biome-no_unresolved_imports-2.6.10.rs`, `scratchpad/filenames-lit/C/check/biome-noUnresolvedImports-case.txt`

### 4.15 Netlify's support guide says its builds run on a case-sensitive file system and that a plain rename often doesn't reach Git. ANECDOTAL (vendor support guide, created 17 Mar 2020 and updated July 2025, and docs page, read 6 Dec 2026); Vendor (Netlify)

- **Citation:** Netlify Support, _[Support Guide] Netlify app builds locally but fails on deploy (case sensitivity)_ https://answers.netlify.com/t/support-guide-netlify-app-builds-locally-but-fails-on-deploy-case-sensitivity/10754 ; _Troubleshooting tips_ https://docs.netlify.com/build/configure-builds/troubleshooting-tips/
- **What it says:**
  - "The file system used in Netlify builds is case sensitive," "while your local environment is not." The errors may not say so.
  - "Simply renaming the file and re-committing and pushing it does not generally work" "because Git's default setting is to ignore case,".
  - The docs: "it may be necessary to git mv or git rm" "and then add the file again," "as renaming and committing will not have the desired effect."
- **Caveat:** Vendor support content, no data on how often it happens.
- **For the post:** The host's own explanation of the Mac-passes, deploy-fails pattern, and the rename trap.
- **Text:** `scratchpad/filenames-lit/C/text/hosting-netlify-support-guide-10754.md`, `scratchpad/filenames-lit/C/text/hosting-netlify-troubleshooting-tips.txt`

### 4.16 Vercel's knowledge base says a `Module not found` build error almost always comes from import casing, and recommends renaming through a temporary name because a case-only `git mv` can fail. ANECDOTAL (vendor KB article, published 3 Nov 2025, updated 28 Sep 2026); Vendor (Vercel)

- **Citation:** Vercel, _How do I resolve a 'module not found' error?_ https://vercel.com/kb/guide/how-do-i-resolve-a-module-not-found-error
- **What it says:**
  - The error "almost always comes down to one thing:" "the casing in your import statement doesn't exactly match" "the casing of the actual filename."
  - "Vercel builds run on a case-sensitive Linux filesystem,".
  - It warns that "a plain `git mv oldname Oldname` can still fail silently" and suggests two `git mv` steps through a temporary name.
- **Caveat:** "almost always" is the vendor's judgement, with no data. Its `git mv` warning doesn't hold for git 2.54 on APFS (4.18).
- **For the post:** A second host confirming the pattern; the rename advice is a reason to cite carefully.
- **Text:** `scratchpad/filenames-lit/C/text/hosting-vercel-kb-module-not-found.md`

### 4.17 Render's build-failure tutorial names file-system case as the most common cause of a missing local module, and says a case-only `git mv` is a no-op on macOS. ANECDOTAL (vendor tutorial and docs, read 6 Dec 2026); Vendor (Render)

- **Citation:** Render, _When deploys go wrong: build failures_ https://render.com/tutorials/when-deploys-go-wrong/build-failures ; _Troubleshooting your deploy_ https://render.com/docs/troubleshooting-deploys
- **What it says:**
  - "The most common cause is filesystem case:" "macOS and Windows treat ./Foo and ./foo the same; Linux doesn't."
  - "git mv Foo.tsx foo.tsx is a no-op at the OS level." "Git won't see a change," and it suggests a two-step move.
  - The docs ask Windows users to "make sure that all file paths, names, and extensions are cased correctly."
- **Caveat:** Vendor tutorial; "most common" is not backed by data. The `git mv` claim doesn't hold for git 2.54 on APFS (4.18).
- **For the post:** A third host with the same diagnosis.
- **Text:** `scratchpad/filenames-lit/C/text/hosting-render-tutorial-build-failures.txt`, `scratchpad/filenames-lit/C/text/hosting-render-troubleshooting-deploys.txt`

### 4.18 With git 2.54.0 on APFS, a case-only `git mv Foo.tsx foo.tsx` is recorded as a rename and commits; only a plain `mv` goes unseen. My check (local run)

- **Citation:** My check, `scratchpad/filenames-lit/C/cases/git-mv-case` (throwaway repository, local commits only, `.git` since deleted)
- **What it says:**
  - With `core.ignorecase=true`, `git mv Foo.tsx foo.tsx` exits 0, `git status --short` shows `R  Foo.tsx -> foo.tsx`, and after a commit `git ls-files` lists `foo.tsx`.
  - A plain `mv foo.tsx FOO.tsx` leaves `git status` empty: Git keeps the old name.
- **Caveat:** One git version on one Mac. Older git releases and Windows were not tested, so the hosts' warnings may describe them.
- **For the post:** The rename trap is real for editors and plain `mv`; `git mv` handles case-only renames in current git, so the fix an agent should use is `git mv`.
- **Text:** `scratchpad/filenames-lit/C/check/git-mv-case-rename.txt`

---

## 5. URLs and file-based routing

What the specs and search engines say about case in URLs, and what each file-based router needs in a file name and how it matches case.

### 5.1 In URI syntax only the scheme and host are case-insensitive; the path is case-sensitive unless a scheme says otherwise. VERIFIED (RFC 3986 full text, §2.2, §2.3, §6.2.2.1, §6.2.3)

- **Citation:** T. Berners-Lee, R. Fielding, L. Masinter, _Uniform Resource Identifier (URI): Generic Syntax_ (RFC 3986, STD 66, January 2005) https://www.rfc-editor.org/rfc/rfc3986
- **What it says:**
  - "the scheme and host are case-insensitive and therefore should be normalized to lowercase." "The other generic syntax components are assumed to be case-sensitive" "unless specifically defined otherwise by the scheme".
  - In the scheme-based section: "the generic syntax considers the path component to be case-sensitive".
  - The unreserved characters are `ALPHA / DIGIT / "-" / "." / "_" / "~"`; `[` and `]` are general delimiters, so a bracketed route file name can never appear in a URL as written.
- **Caveat:** Servers may treat paths case-insensitively; the RFC only says two URIs that differ in path case aren't equivalent by syntax.
- **For the post:** When a file name becomes a URL path, its case becomes part of the address by spec. Every character a kebab-case rule allows (`a-z`, `0-9`, `-`) is unreserved.
- **Text:** `scratchpad/filenames-lit/C/text/rfc3986.txt`

### 5.2 HTTP Semantics says the same for http and https: scheme and host compare case-insensitively, everything else case-sensitively. VERIFIED (RFC 9110 §4.2.3, full text)

- **Citation:** R. Fielding, M. Nottingham, J. Reschke (eds.), _HTTP Semantics_ (RFC 9110, STD 97, June 2022) https://www.rfc-editor.org/rfc/rfc9110
- **What it says:**
  - "The scheme and host are case-insensitive and normally provided in" "lowercase; all other components are compared in a case-sensitive" manner.
- **Caveat:** About URI comparison (caches, equivalence), not about how a server must route.
- **For the post:** The current HTTP standard, for citing alongside RFC 3986.
- **Text:** `scratchpad/filenames-lit/C/text/rfc9110.txt`

### 5.3 Google Search treats URL paths as case-sensitive, asks sites that ignore case to pick one case, and recommends hyphens over underscores between words. ANECDOTAL (vendor guidance; page last updated 21 Oct 2026, read 6 Dec 2026); Vendor (Google)

- **Citation:** Google Search Central, _URL Structure Best Practices for Google Search_ https://developers.google.com/search/docs/crawling-indexing/url-structure
- **What it says:**
  - "Like any other HTTP client following IETF STD 66," "Google Search's URL handling is case sensitive". Google "treats both /APPLE and /apple as distinct URLs with their own content". If a server ignores case, "convert all text to the same case so it's easier for Google" to see the pages are the same.
  - "we recommend using hyphens (-) instead of underscores (_)" "to separate words in your URLs," because "underscores are commonly used for denoting concepts that should be kept together," "whereas hyphens clearly signal a word boundary."
- **Caveat:** Search-engine guidance, not a standard; it doesn't say how much case or underscores affect ranking.
- **For the post:** The practical reason routed file names end up lowercase and hyphenated: they are the URLs.
- **Text:** `scratchpad/filenames-lit/C/text/google-url-structure.txt`

### 5.4 Next.js route names need brackets, dots, parentheses, a leading underscore and `@`, its docs name params in camelCase, and since 2020 its development server matches page paths case-sensitively like production. VERIFIED (docs at `v16.5.0`; issues #8825 and #9080, PRs #8848 and #15444); Vendor (Vercel)

- **Citation:** Next.js, _Project structure_ and _Dynamic Routes_ docs at v16.5.0 https://github.com/vercel/next.js/blob/v16.5.0/docs/01-app/01-getting-started/02-project-structure.mdx , https://github.com/vercel/next.js/blob/v16.5.0/docs/01-app/03-api-reference/03-file-conventions/dynamic-routes.mdx ; pages router docs https://github.com/vercel/next.js/blob/v16.5.0/docs/02-pages/03-building-your-application/01-routing/02-dynamic-routes.mdx ; issues #8825 https://github.com/vercel/next.js/issues/8825 and #9080 https://github.com/vercel/next.js/issues/9080 ; PRs #8848 (merged 26 May 2020) https://github.com/vercel/next.js/pull/8848 and #15444 (merged 25 Jul 2020) https://github.com/vercel/next.js/pull/15444
- **What it says:**
  - "Parameterize segments with square brackets." Conventions: `[segment]`, `[...segment]`, `[[...segment]]`, route groups `(group)`, private folders `_folder`, slots `@slot`, intercepts `(.)folder`, `(..)folder`, `(...)folder`; in the pages router, `_app` and `_document`. "Private folders can be created by prefixing a folder with an underscore:" and an underscore that should reach the URL is written "by prefixing the folder name with `%5F`".
  - The params example is `app/[categoryId]/[itemId]/page.js`.
  - Case: #8825 (Sep 2019), with `Page2.js` in `pages/`: "All links will work in dev but only the page 1 link" "will work in production." #9080: "If you rename someTestApi to sometestapi it works in dev" "as well as in production." PR #8848: "URL paths are case sensitive, MacOS file system is case insensitive." "This PR makes sure development mode doesn't find pages" "that don't have the casing as specified in the URL." PR #15444: "Make dynamic routes case-sensitive".
- **Caveat:** The case PRs predate the App Router; I didn't run Next.js to check the App Router. Characters a `^[a-z0-9-]+$` style rule rejects here: `[ ] . ( ) _ @ %` and uppercase in params.
- **For the post:** In a file-based router the file name is the URL, and Next.js's case bugs were dev/prod mismatches caused by a case-insensitive disk.
- **Text:** `scratchpad/filenames-lit/C/text/next-docs-01-app_01-getting-started_02-project-structure.mdx`, `scratchpad/filenames-lit/C/text/next-docs-01-app_03-api-reference_03-file-conventions_dynamic-routes.mdx`, `scratchpad/filenames-lit/C/src/gh/next-issue-8825.json`, `scratchpad/filenames-lit/C/src/gh/next-issue-9080.json`, `scratchpad/filenames-lit/C/src/gh/next-pr-8848.json`, `scratchpad/filenames-lit/C/src/gh/next-pr-15444.json`

### 5.5 Astro page names use `[param]`, `[...rest]`, several params in one segment (`[lang]-[version]`) and a leading `_` to exclude a page; route patterns compile to a regular expression without the `i` flag. VERIFIED (docs at withastro/docs `21b8b412`; `pattern.ts` at `astro@7.4.14`; issue #16942)

- **Citation:** Astro docs, _Routing_ https://github.com/withastro/docs/blob/21b8b4121851eed4d12e221c7fff7d4576fb671b/src/content/docs/en/guides/routing.mdx ; `packages/astro/src/core/routing/pattern.ts` at astro@7.4.14 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/core/routing/pattern.ts ; withastro/astro issue #16942 (2 Jun 2026, closed) https://github.com/withastro/astro/issues/16942
- **What it says:**
  - "The filename can include multiple parameters," shown as `src/pages/[lang]-[version]/info.astro`. "You can exclude pages or directories within `src/pages` from being built" "by prefixing their names with an underscore (`_`)."
  - `getPattern` ends with `new RegExp(...)` and no flags, so `/About` and `/about` are different routes.
  - #16942: for `src/pages/blog/[postId].astro`, `Astro.routePattern` "returns the route pattern with all characters lowercased,", a bug report that shows camelCase params in use.
- **Caveat:** Case-sensitive matching is read from source, not run, and not stated in the docs I saved. The issue thread has bot comments; I used only the report.
- **For the post:** Astro's grammar (and its multi-param segments) is why Ultracite's page pattern exists; its matcher is case-sensitive like the URL spec.
- **Text:** `scratchpad/filenames-lit/C/text/astro-routing.mdx`, `scratchpad/filenames-lit/C/src/astro/pattern.ts`, `scratchpad/filenames-lit/C/src/gh/astro-issue-16942.json`

### 5.6 SvelteKit marks route files with a `+` prefix, escapes characters as `[x+nn]`, and matches routes case-sensitively on purpose, as its maintainers said when declining a case-insensitive request in 2024. VERIFIED (docs at `e05a2ac5`; issue #13198 with comments; Vite #9260)

- **Citation:** SvelteKit docs, _Routing_ and _Advanced routing_ at `e05a2ac5` https://github.com/sveltejs/kit/blob/e05a2ac5fcbbd5450def62678f7b1748d769f50c/documentation/docs/20-core-concepts/10-routing.md , https://github.com/sveltejs/kit/blob/e05a2ac5fcbbd5450def62678f7b1748d769f50c/documentation/docs/30-advanced/10-advanced-routing.md ; sveltejs/kit issue #13198 (19 Dec 2024, closed as not planned) https://github.com/sveltejs/kit/issues/13198 ; vitejs/vite issue #9260 https://github.com/vitejs/vite/issues/9260
- **What it says:**
  - Route files "can be identified by their `+` prefix." (`+page.svelte`, `+layout`, `+server`, `+page@(app)`).
  - "the `[ ] ( )` characters have special meaning to SvelteKit," so "you can use hexadecimal escape sequences,": a `/smileys/:-)` route is `src/routes/smileys/[x+3a]-[x+29]/+page.svelte`.
  - teemingc (a SvelteKit member) on #13198: "It's intended that routing is case-sensitive." For the other behaviour "you can use the `reroute` hook to convert incoming request URLs to lowercase first".
  - benmccann on Vite #9260: "SvelteKit enforces case sensitivity so that your code works" "if you develop on Mac / Windows and then deploy to Linux."
- **Caveat:** Not run.
- **For the post:** A framework that chose case-sensitive routes so that a Mac and a Linux server behave the same.
- **Text:** `scratchpad/filenames-lit/C/text/sveltekit-10-routing.md`, `scratchpad/filenames-lit/C/text/sveltekit-10-advanced-routing.md`, `scratchpad/filenames-lit/C/src/gh/kit-issue-13198-comments.json`, `scratchpad/filenames-lit/C/src/gh/vite-issue-9260.json`

### 5.7 React Router's file routes (v7 and v8) and Remix v2 put `.`, `$`, `_`, `()` and `[]` in file names, and React Router matches paths case-insensitively unless a route sets `caseSensitive`. VERIFIED (docs at `react-router@8.5.3` and `react-router@7.18.7`, Remix docs at `remix@2.17.5`, `utils.ts` and `flatRoutes.ts` at `react-router@8.5.3`)

- **Citation:** React Router, _File Route Conventions_ at react-router@8.5.3 https://github.com/remix-run/react-router/blob/35cadd621e5ac2256953fc9c17e0812315dbf887/docs/how-to/file-route-conventions.md and at react-router@7.18.7 https://github.com/remix-run/react-router/blob/821fe08dc14a23684788178b6cbe13522aea57de/docs/how-to/file-route-conventions.md ; _Route_ API https://github.com/remix-run/react-router/blob/35cadd621e5ac2256953fc9c17e0812315dbf887/docs/api/components/Route.md ; _matchPath_ https://github.com/remix-run/react-router/blob/35cadd621e5ac2256953fc9c17e0812315dbf887/docs/api/utils/matchPath.md ; `packages/react-router/lib/router/utils.ts` https://github.com/remix-run/react-router/blob/35cadd621e5ac2256953fc9c17e0812315dbf887/packages/react-router/lib/router/utils.ts ; Remix v2 _Route File Naming_ https://github.com/remix-run/remix/blob/8307662161457e1ad710bde0a52de7b7f800abbc/docs/file-conventions/routes.md
- **What it says:**
  - Grammar (`@react-router/fs-routes`, same text in v7.18.7 and Remix 2.17.5): `_index.tsx`, `concerts.$city.tsx`, `($lang).categories.tsx`, `$.tsx`, and "You can opt out of nesting with a trailing underscore on the parent segment:" (`concerts_.mine.tsx`). To put a special character in the URL "you can escape the conventions with `[]` characters." (`sitemap[.]xml.tsx`).
  - Route API: "Whether the path should be case-sensitive. Defaults to `false`." `matchPath` treats a string as "a pattern with `caseSensitive` set to `false`". In `utils.ts` the matcher is built as `new RegExp(regexpSource, caseSensitive ? undefined : "i")`.
  - `flatRoutes.ts` at 8.5.3 never sets `caseSensitive`, so routes made from file names get the default.
- **Caveat:** Not run. The Remix v2 runtime source was not opened, only its naming docs.
- **For the post:** The router with the most punctuation in its file names matches URLs case-insensitively by default, so `/About` renders the `about` route in dev and prod alike.
- **Text:** `scratchpad/filenames-lit/C/text/react-router-8.5.3-file-route-conventions.md`, `scratchpad/filenames-lit/C/text/react-router-8.5.3-Route.md`, `scratchpad/filenames-lit/C/text/react-router-8.5.3-matchPath.md`, `scratchpad/filenames-lit/C/text/react-router-8.5.3-utils.ts`, `scratchpad/filenames-lit/C/text/remix-2.17.5-routes.md`

### 5.8 TanStack Router's file names use `__root`, `.` nesting, `$` params, `_` prefixes and suffixes, a `-` prefix to exclude files, `(group)` folders, `[x]` escapes and `{-$param}` optional params, and its router matches case-insensitively by default. VERIFIED (docs at `b8fbe034`)

- **Citation:** TanStack Router docs at `b8fbe034` (5 Dec 2026): _File Naming Conventions_ https://github.com/TanStack/router/blob/b8fbe03407df72f2c951a40b66255a47ff70635a/docs/router/routing/file-naming-conventions.md ; _Path Params_ https://github.com/TanStack/router/blob/b8fbe03407df72f2c951a40b66255a47ff70635a/docs/router/guide/path-params.md ; _RouterOptions_ https://github.com/TanStack/router/blob/b8fbe03407df72f2c951a40b66255a47ff70635a/docs/router/api/router/RouterOptionsType.md
- **What it says:**
  - "The root route file must be named `__root.tsx`". "Route segments with the `_` suffix exclude the route from being nested". "Files and folders with the `-` prefix are excluded from the route tree." "Square brackets escape special characters in filenames".
  - "Optional path parameters are defined using curly braces with a dash prefix:" `{-$paramName}`; prefixed params look like `post-{$postId}.tsx`.
  - `caseSensitive` defaults to `false`; "If `true`, all routes will be matched as case-sensitive."
- **Caveat:** Not run.
- **For the post:** The most punctuation-heavy grammar of the seven, and the reason Ultracite exempts `routes/` from some of its file-name rules (10.2).
- **Text:** `scratchpad/filenames-lit/C/text/tanstack-file-naming-conventions.md`, `scratchpad/filenames-lit/C/text/tanstack-path-params.md`, `scratchpad/filenames-lit/C/text/tanstack-RouterOptionsType.md`

### 5.9 Vue Router matches paths case-insensitively by default; Nuxt made routing case-sensitive for compatibility version 5 in July 2026 to match its server, Nitro, and documents a server-middleware mismatch that remains. VERIFIED (Vue Router docs at `ac43d3ed`; Nuxt docs at `v4.7.1`; issue #35252 and PR #35650)

- **Citation:** Vue Router, _Routes' Matching Syntax_ https://github.com/vuejs/router/blob/ac43d3ed1e63c5b62775dce0fa5570de769c4c9c/packages/docs/guide/essentials/route-matching-syntax.md ; nuxt/nuxt issue #35252 (2 Jun 2026) https://github.com/nuxt/nuxt/issues/35252 ; PR #35650 (merged 18 Jul 2026) https://github.com/nuxt/nuxt/pull/35650 ; Nuxt docs at v4.7.1: _Custom Routing_ https://github.com/nuxt/nuxt/blob/v4.7.1/docs/3.guide/5.recipes/1.custom-routing.md , _Upgrade Guide_ https://github.com/nuxt/nuxt/blob/v4.7.1/docs/1.getting-started/20.upgrade.md , _pages_ https://github.com/nuxt/nuxt/blob/v4.7.1/docs/2.directory-structure/1.app/1.pages.md
- **What it says:**
  - Vue Router: "By default, all routes are case-insensitive", so "a route `/users` matches `/users`, `/users/`, and even `/Users/`."
  - danielroe (a Nuxt member) on #35252: "vue-router is case insensitive by default, which is at variance with nitro" and "we can avoid a whole class of bugs". PR #35650: "sensitive now defaults to `true`, but only on Nuxt 5".
  - Docs: "routing is case-sensitive by default to match Nitro." The upgrade guide: "page routes match URL casing exactly, consistent with Nitro," "so `/About` no longer matches `pages/about.vue`".
  - When `router.options.sensitive` is not `true` (the Nuxt 4 default), the docs warn that "Nitro matches the `route` of a server middleware case-sensitively.": middleware for `/admin` "does not run for `/Admin` or `/ADMIN/report`," "but the page router still renders the pages at `/admin` and `/admin/report`." "Server middleware is not a reliable way to protect pages."
  - Nuxt page names: `[id].vue`, `[[slug]].vue`, `[...slug].vue`, `users-[group]/`, `about.client.vue`.
- **Caveat:** Read from docs and the PR, not run. The PR template carries an AI-disclosure note (ignored).
- **For the post:** The sharpest case of a case mismatch: one layer ignored case and another didn't, so a middleware guard could be skipped by changing a letter's case.
- **Text:** `scratchpad/filenames-lit/C/text/vue-router-route-matching-syntax.md`, `scratchpad/filenames-lit/C/src/gh/nuxt-issue-35252.json`, `scratchpad/filenames-lit/C/src/gh/nuxt-pr-35650.json`, `scratchpad/filenames-lit/C/text/nuxt-v4.7.1-3.guide_5.recipes_1.custom-routing.md`, `scratchpad/filenames-lit/C/text/nuxt-v4.7.1-1.getting-started_20.upgrade.md`

### 5.10 Expo Router keeps routes in `src/app` and uses `_layout`, `(group)` folders, camelCase params (`[userName]`, `[userId]`), a `+` prefix for special files, a `+api` suffix for API routes and platform suffixes such as `.web.tsx`; the docs I saved say nothing about URL case. VERIFIED (docs at expo/expo `7bad9fb4`); Vendor (Expo)

- **Citation:** Expo, _Core concepts of file-based routing_, _Router notation_, _API Routes_ and _Platform-specific extensions and module_ (docs at `7bad9fb4`, 7 Dec 2026 UTC) https://github.com/expo/expo/blob/7bad9fb467daeea5e260b292a27c1a573808b71c/docs/pages/router/basics/notation.mdx , https://github.com/expo/expo/blob/7bad9fb467daeea5e260b292a27c1a573808b71c/docs/pages/router/web/api-routes.mdx , https://github.com/expo/expo/blob/7bad9fb467daeea5e260b292a27c1a573808b71c/docs/pages/router/advanced/platform-specific-modules.mdx
- **What it says:**
  - "All navigation routes in your app are defined by the files and sub-directories" inside `src/app`. Examples: `src/app/[userName].tsx`, `src/app/users/[userId].tsx`, `src/app/(home)/index.tsx`.
  - Special files: `+not-found`, "which catches any requests that don't match a route in your app."; `+html`, which "is used to customize the HTML boilerplate used by your app on web."; and `+native-intent`.
  - API routes are files "with the `+api.ts` extension." (`src/app/hello+api.ts`).
- **Caveat:** URL case behaviour is unverified: not in the pages I saved, and Expo Router was not run. I did not confirm when the default moved from `app/` to `src/app`.
- **For the post:** A router outside `routes/` and `pages/` whose own examples fail every default file-name rule (5.12, 5.13).
- **Text:** `scratchpad/filenames-lit/C/text/expo-core-concepts.mdx`, `scratchpad/filenames-lit/C/text/expo-notation.mdx`, `scratchpad/filenames-lit/C/text/expo-api-routes.mdx`

### 5.11 Cloudflare's docs style guide requires file names that are lowercase with dashes, and lists `What-is-Cloudflare.mdx` and `API_Image_1.png` as unacceptable. ANECDOTAL (style guide page, unversioned, read 6 Dec 2026); Vendor (Cloudflare)

- **Citation:** Cloudflare, _File conventions_ (Cloudflare docs style guide) https://developers.cloudflare.com/style-guide/documentation-content-strategy/file-conventions/
- **What it says:**
  - File names should "Semantically communicate the purpose of the file", "Be lowercased" and "Use dashes between words".
  - Unacceptable: `What is Cloudflare.mdx`, `What-is-Cloudflare.mdx`, `API_Image_1.png`.
- **Caveat:** A docs-repository rule; it gives no reason. The page's front matter carries instructions addressed to AI agents (ignored).
- **For the post:** A large docs site whose file names become URLs, adopting exactly the kebab-case rule.
- **Text:** `scratchpad/filenames-lit/C/text/cloudflare-style-guide-file-conventions.md`

### 5.12 At their defaults, on 50 route names from seven routers, `github/filenames-match-regex` rejects 36, Biome's `useFilenamingConvention` (Ultracite's options) 12, unicorn's ESLint rule 6 and Oxlint's port 2; every one of unicorn's six rename suggestions would change the URL, a param name or the nesting. My check (local run)

- **Citation:** My check, `scratchpad/filenames-lit/C/cases/route-names` (56 one-line files: 50 route-convention names, two PascalCase components in `_components/` and `-components/`, and four plain controls) with configs in `scratchpad/filenames-lit/C/cases/route-configs`; Oxlint 1.96.0, ESLint 10.16.0 with unicorn 80.0.0 and github 6.1.2, Biome 2.6.10 with `filenameCases: ["kebab-case"]` and `requireAscii: true`; no Ultracite route overrides.
- **What it says:**
  - Totals: ESLint 50 problems (github 39, unicorn 11), Biome 17, Oxlint 7, over all 56 files.
  - github's default `/^[a-z0-9-]+(.[a-z0-9-]+)?$/` rejects a leading `_`, `+`, `$`, brackets, parentheses, braces, `@` and a second dot. Because the dot is unescaped it accepts one arbitrary character, so `userCard`, `user_card` and `hello+api` pass and `UserCard` fails.
  - unicorn's suggestions: `[lang]-[version]` to `[lang][version]`, `users-[group]` to `users[group]`, `[x+3a]-[x+29]` to `[x+3a][x+29]` (each drops a hyphen that is literal URL text), `concerts_.mine` to `concerts.mine` (drops React Router's nesting opt-out), `[userId]` to `[user-id]` and `post-{$postId}` to `post{$post-id}` (rename params, and the second also drops URL text). It also asks to rename TanStack's excluded `-components/` folder to `components`, which would put it in the route tree.
  - Oxlint's port disagrees with unicorn 80: it accepts `[lang]-[version]`, `users-[group]`, `[x+3a]-[x+29]` and `concerts_.mine`, and reports `Post.tsx` where unicorn reports the `-components` folder.
  - Biome reads the dotted segments as extensions, so `concerts.$city.tsx` gets "The file extension should be in kebab-case."
- **Caveat:** One run of each tool at defaults. `.svelte`, `.vue` and `.astro` names were tested with `.ts` stand-ins of the same base name. Whether a suggested name still routes was judged from the routers' docs (5.4–5.10), not by running them.
- **For the post:** The rules disagree with each other and with the routers, and none has an autofix; following unicorn's suggestion text inside a route folder breaks routes, which is the case for exempting route folders rather than renaming.
- **Text:** `scratchpad/filenames-lit/C/check/route-filenames-three-rules.txt`, `scratchpad/filenames-lit/C/check/github-default-regex.txt`

### 5.13 With Ultracite's own core and remix presets, files under `routes/` pass, but Expo's `src/app` files and camelCase params under `pages/` still fail: ESLint flags 5 of 17 route files, Oxlint 2 and Biome 2; and Ultracite's ESLint config contains no `unicorn/filename-case` at all. My check (local run)

- **Citation:** My check, `scratchpad/filenames-lit/C/cases/ultracite-presets` (17 route files across `app/routes`, `pages` and `src/app`, plus `src/components/UserCard.tsx`), presets read from the worktree at `87537c80` (branch `research/filenames`): ESLint core and remix, Oxlint core and remix, Biome core and remix.
- **What it says:**
  - ESLint (only `github/filenames-match-regex` fires): `pages/[userId].tsx`, `src/app/_layout.tsx`, `src/app/+html.tsx`, `src/app/+not-found.tsx`, `src/app/users/[userId].tsx`, and `UserCard.tsx`.
  - Oxlint (`unicorn/filename-case`): `pages/[userId].tsx`, `src/app/users/[userId].tsx`, `UserCard.tsx`.
  - Biome: `pages/[lang]-[version].tsx`, `src/app/hello+api.ts`, `UserCard.tsx`. The ESLint and Oxlint page pattern accepts `[lang]-[version]` on purpose; Biome has no page exemption.
  - `eslint --print-config` lists 365 unicorn rules and no `unicorn/filename-case`. Ultracite's `config/eslint/core/rules/unicorn.mjs` keeps a rule only when `meta.languages` includes `js/js`; unicorn 80 declares `["*"]` for `filename-case`, `comment-content`, `no-abusive-eslint-disable`, `no-leading-empty-lines` and `prefer-https`, so all five are dropped.
- **Caveat:** Only the remix framework preset was combined with core; tanstack, astro, svelte and react-native were not. One run.
- **For the post:** Useful only as background for Hayden (see Notes); the post should describe the rules, not this preset state.
- **Text:** `scratchpad/filenames-lit/C/check/ultracite-presets-route-files.txt`, `scratchpad/filenames-lit/C/check/unicorn80-meta-languages.txt`

---

## 6. Conventions and style guides

Most guides state a file-name case without a reason; the ones that give a reason point at case-insensitive file systems, at the import or class name the file holds, or at tools that find files by name.

### 6.1 Google's JavaScript guide requires all-lowercase file names with underscores or dashes and gives no reason, and the guide is no longer updated; the TypeScript guide says files are snake_case. VERIFIED (guides at google/styleguide `7019387`); Vendor (Google)

- **Citation:** Google, _Google JavaScript Style Guide_, section 2.1 File name, and _Google TypeScript Style Guide_ (google/styleguide at `7019387885485a3927dfffd16fc0298c1a18a257`, read 6 Dec 2026), https://google.github.io/styleguide/jsguide.html ; https://github.com/google/styleguide/blob/7019387885485a3927dfffd16fc0298c1a18a257/jsguide.md ; https://google.github.io/styleguide/tsguide.html
- **What it says:**
  - "File names must be all lowercase and may include underscores (`_`) or dashes" "(`-`), but no additional punctuation." The next sentence: "Follow the convention that your project uses."
  - The guide's first line: "This guide is no longer being updated."
  - The TypeScript guide has no file-name section. It mentions the case once, in the import rules: "Module namespace imports are `lowerCamelCase` while files are `snake_case`,".
  - Google's other guides tie the file name to the language's import or class rules instead: the Java guide's file name "consists of the case-sensitive name of the top-level class", and the Python guide says file names "must not contain dashes (`-`)." because "This allows them to be imported and unittested."
- **Caveat:** Neither JS nor TS guide gives a reason for lowercase. The JS guide allows both separators, so it doesn't pick between kebab-case and snake_case.
- **For the post:** The most cited JS style guide asks for lowercase but leaves the separator to the project, and says nothing about why.
- **Text:** `scratchpad/filenames-lit/E/src/docs/google-jsguide-7019387885485a3927dfffd16fc0298c1a18a257.md`, `scratchpad/filenames-lit/E/src/docs/google-tsguide-7019387885485a3927dfffd16fc0298c1a18a257.md`, `scratchpad/filenames-lit/E/src/docs/google-javaguide-7019387885485a3927dfffd16fc0298c1a18a257.md`, `scratchpad/filenames-lit/E/src/docs/google-pyguide-7019387885485a3927dfffd16fc0298c1a18a257.md`

### 6.2 Angular's style guide asked for hyphenated file names with a dot-separated type suffix (`hero.service.ts`) before its 2025 rewrite, and the rewrite keeps the hyphens and drops the suffix. VERIFIED (style guide at angular/angular `37fba39` and `64cfe18`); Vendor (Google)

- **Citation:** Angular team, _Angular coding style guide_ (angular/angular `adev/src/content/best-practices/style-guide.md` at `37fba39d56fd05c71b39eaa5ebb3d1760863f1f9`, and the earlier version at `64cfe18dbc833f1e54fceb5090c4b97538cdd9a4`), https://angular.dev/style-guide ; https://github.com/angular/angular/blob/37fba39d56fd05c71b39eaa5ebb3d1760863f1f9/adev/src/content/best-practices/style-guide.md
- **What it says:**
  - Current guide: "Separate words within a file name with hyphens (`-`)." Its example is `user-profile.ts`, tests end in `.spec.ts`, and a file is named after the identifier in it.
  - Earlier guide (Style 02-02): "Do use dashes to separate words in the descriptive name." and "Do use dots to separate the descriptive name from the type." Its stated reason for the type suffix: "Type names provide a consistent way to quickly identify what is in the file."
- **Caveat:** The earlier guide's reasons are about finding and recognising files, not about file systems.
- **For the post:** Angular's guide asked for kebab-case file names before and after the rewrite; the 2025 change was to the suffix, not the case. The RFC (6.3) dates the original guide to 2016; I didn't check that the dash rule was in the 2016 text.
- **Text:** `scratchpad/filenames-lit/E/src/docs/angular-style-guide-37fba39d56fd05c71b39eaa5ebb3d1760863f1f9.md`, `scratchpad/filenames-lit/E/src/docs/angular-style-guide-2024-64cfe18dbc833f1e54fceb5090c4b97538cdd9a4.md`

### 6.3 Angular dropped the `.component`/`.service` suffixes in v20 (2025) after an RFC called them boilerplate, and a CLI issue asking to keep them drew 377 +1 reactions and an opt-out flag. VERIFIED (RFC discussion, PRs, issue and blog read in full); Vendor (Google)

- **Citation:** Angular team, _[Complete] RFC: An updated style guide for the year 2024_ (GitHub discussion #58412, opened 29 Oct 2024), https://github.com/angular/angular/discussions/58412 ; PR #60809 _docs: replace style guide with 2025 revision_ (opened 9 Apr 2025, merged 22 Apr 2025), https://github.com/angular/angular/pull/60809 ; Minko Gechev, _Announcing Angular v20_ (Angular blog, 28 May 2025), https://blog.angular.dev/announcing-angular-v20-b5c9c06cf301 (403 to curl) ; Wayback copy https://web.archive.org/web/20261005115442/https://blog.angular.dev/announcing-angular-v20-b5c9c06cf301 ; angular-cli PR #30050 (merged 8 Apr 2025), https://github.com/angular/angular-cli/pull/30050 ; angular-cli issue #30594, https://github.com/angular/angular-cli/issues/30594 ; angular-cli PR #31053 (merged 2 Sep 2025), https://github.com/angular/angular-cli/pull/31053
- **What it says:**
  - RFC: "Angular's current style guide was originally written in 2016" and "The current style guide is 52 (!) pages when printed." On suffixes: "this naming convention can make the framework feel cumbersome and boilerplate-y," "especially for new developers unaccustomed to this practice." Also "The term 'service', in particular, does not add any meaningful information".
  - PR #60809's body: "See RFC https://github.com/angular/angular/discussions/58412 for background."
  - Blog: "We also made filename and class name suffixes optional to encourage more intentional naming" "of the abstractions which reduces boilerplate." And "Starting in Angular v20, by default Angular CLI will not generate suffixes" "for your components, directives, services, and pipes."
  - Cost of the change: PR #30050 made `ng update` write schematic defaults so existing projects keep generating suffixes. Issue #30594 (_CLI: [command new] add option to enable previous suffix generation on create_) had 44 comments and 377 +1 reactions; PR #31053 closed it by adding `ng new --file-name-style-guide 2016`.
- **Caveat:** The RFC's reasons are about readability and boilerplate, not case. The +1 count measures objection to the default, not how many projects use either style.
- **For the post:** A real example of a framework changing its file naming convention, what it gave as reasons, and what it cost: a migration for existing projects and a flag to bring the old names back.
- **Text:** `scratchpad/filenames-lit/E/src/gh/angular-discussion-58412.json`, `scratchpad/filenames-lit/E/src/gh/angular-pr-60809.json`, `scratchpad/filenames-lit/E/text/angular-blog-v20-wayback.txt`, `scratchpad/filenames-lit/E/src/gh/angular-cli-pr-30050.json`, `scratchpad/filenames-lit/E/src/gh/angular-cli-issue-30594.json`, `scratchpad/filenames-lit/E/src/gh/angular-cli-pr-31053.json`

### 6.4 Airbnb's React guide asks for PascalCase file names and its base guide asks that a file name match its default export; neither gives a reason. VERIFIED (guides at airbnb/javascript `8ed1924`)

- **Citation:** Airbnb, _Airbnb React/JSX Style Guide_, Naming, and _Airbnb JavaScript Style Guide_, sections 23.6 and 23.7 (airbnb/javascript at `8ed19247bef145e3cc41b24a02dd1fe6d9b5e681`), https://github.com/airbnb/javascript/blob/8ed19247bef145e3cc41b24a02dd1fe6d9b5e681/react/README.md ; https://github.com/airbnb/javascript/blob/8ed19247bef145e3cc41b24a02dd1fe6d9b5e681/README.md
- **What it says:**
  - React guide: "Use PascalCase for filenames." with `ReservationCard.jsx` as the example, and for component names, "Use the filename as the component name."
  - Base guide 23.6: "A base filename should exactly match the name of its default export." 23.7: "Your filename should be identical to your function’s name."
- **Caveat:** No reasons are given. Airbnb's ESLint configs don't enforce either rule (8.27).
- **For the post:** This is where PascalCase component files come from in most JS projects, and it is the convention the kebab-case rules collide with. Its logic is that the file name matches the export, not that one case is safer.
- **Text:** `scratchpad/filenames-lit/E/src/docs/airbnb-react-README-8ed19247bef145e3cc41b24a02dd1fe6d9b5e681.md`, `scratchpad/filenames-lit/E/src/docs/airbnb-README-8ed19247bef145e3cc41b24a02dd1fe6d9b5e681.md`

### 6.5 Vue's style guide accepts PascalCase or kebab-case for component files and names case-insensitive file systems as the reason kebab-case is allowed. VERIFIED (vuejs/docs at `f66b582`)

- **Citation:** Vue.js, _Style Guide: Priority B Rules: Strongly Recommended_, Single-file component filename casing (vuejs/docs `src/style-guide/rules-strongly-recommended.md` at `f66b5825d64a722ea6abc6eaae9974aa09c0c109`), https://vuejs.org/style-guide/rules-strongly-recommended ; https://github.com/vuejs/docs/blob/f66b5825d64a722ea6abc6eaae9974aa09c0c109/src/style-guide/rules-strongly-recommended.md
- **What it says:**
  - Filenames of Single-File Components "should either be always PascalCase or always kebab-case."
  - "PascalCase works best with autocompletion in code editors", but "mixed case filenames can sometimes create issues on case-insensitive file systems," "which is why kebab-case is also perfectly acceptable."
  - Priority B rules are ones where "Your code will still run if you violate them".
- **Caveat:** The guide names the file-system problem without describing it.
- **For the post:** The one framework guide that states both sides: PascalCase for editor autocompletion, kebab-case against case-insensitive file systems, and either is fine as long as the project is consistent.
- **Text:** `scratchpad/filenames-lit/E/src/docs/vue-rules-strongly-recommended-f66b5825d64a722ea6abc6eaae9974aa09c0c109.md`, `scratchpad/filenames-lit/E/src/docs/vue-style-guide-index-f66b5825d64a722ea6abc6eaae9974aa09c0c109.md`

### 6.6 Svelte documents no component file-name convention; SvelteKit only reserves `+`-prefixed route files and ignores every other file in a route directory. VERIFIED (svelte at `653d2d0`, kit at `8e7c87c`)

- **Citation:** Svelte, _Basic markup_ (sveltejs/svelte `documentation/docs/03-template-syntax/01-basic-markup.md` at `653d2d0216a2c45b61b762421caaf0bd8b8104a4`), https://svelte.dev/docs/svelte/basic-markup ; SvelteKit, _Routing_ and _Advanced routing_ (sveltejs/kit at `8e7c87c2b234cb4d560f5c11f0ae3083b53e2671`), https://svelte.dev/docs/kit/routing ; https://svelte.dev/docs/kit/advanced-routing
- **What it says:**
  - Case matters for component tags, not files: "A capitalised tag or a tag that uses dot notation, such as `<Widget>`" marks a component. The docs give no rule for the component's file name.
  - SvelteKit route files "can be identified by their `+` prefix." and "Any other files inside a route directory are ignored by SvelteKit."
  - The Advanced routing page's Encoding section covers characters that can't appear in a file name or URL segment, written as `[x+nn]` escapes.
- **Caveat:** The create-vite Svelte template uses `App.svelte` and `lib/Counter.svelte` (6.11), so PascalCase is the de facto example, not a documented rule.
- **For the post:** File-based routers put reserved characters (`+`, `[`, `]`) in file names, which no case rule can express; this is why the rules need exceptions for route directories.
- **Text:** `scratchpad/filenames-lit/E/src/docs/svelte-basic-markup-653d2d0216a2c45b61b762421caaf0bd8b8104a4.md`, `scratchpad/filenames-lit/E/src/docs/sveltekit-routing-8e7c87c2b234cb4d560f5c11f0ae3083b53e2671.md`, `scratchpad/filenames-lit/E/src/docs/sveltekit-advanced-routing-8e7c87c2b234cb4d560f5c11f0ae3083b53e2671.md`

### 6.7 Deno's style guide asks for underscores, not dashes, in file names; the guide gives no reason, and a Deno contributor said it follows Rust's module naming and applies only to code contributed to Deno. VERIFIED (denoland/docs at `4677938`, two issues); ANECDOTAL (the reason is one contributor's reply)

- **Citation:** Deno, _Deno Style Guide_ (denoland/docs `runtime/contributing/style_guide.md` at `4677938916e6542544bef82205d0b2c451c9c510`), https://docs.deno.com/runtime/contributing/style_guide/ ; denoland/manual issue #154 (8 Nov 2021), https://github.com/denoland/manual/issues/154 ; denoland/deno issue #12414 _Why Deno prefers underscores to dash?_, https://github.com/denoland/deno/issues/12414
- **What it says:**
  - "Use underscores, not dashes in filenames" with the example "Use `file_server.ts` instead of `file-server.ts`." The same guide asks for `mod.ts` instead of `index.ts`.
  - In #154, kitsonk (CONTRIBUTOR): "Style guides are often full of arbitrary decisions." and "File naming is not one that `deno lint` covers." On the reason: "it is because of the convention in Rust for naming modules".
  - #12414 asked the same question and was closed the same day with no comments.
- **Caveat:** The reason is one contributor's reply, not documented policy.
- **For the post:** A runtime that standardised on snake_case, with a reason from another language, shows the separator is a convention rather than something JS requires.
- **Text:** `scratchpad/filenames-lit/E/src/docs/deno-style_guide-4677938916e6542544bef82205d0b2c451c9c510.md`, `scratchpad/filenames-lit/E/src/gh/deno-manual-issue-154-comments.json`, `scratchpad/filenames-lit/E/src/gh/deno-issue-12414.json`

### 6.8 Node.js documents kebab-case only for test files; its `lib/` mixes styles, with 113 of 438 files in snake_case and 15 in kebab-case. VERIFIED (doc at nodejs/node `609ac80`); My check (local run, file tree count)

- **Citation:** Node.js, _How to write a test for the Node.js project_ (nodejs/node `doc/contributing/writing-tests.md` at `609ac8044a951bec1ab99687dfaf018e3931f9d3`), https://github.com/nodejs/node/blob/609ac8044a951bec1ab99687dfaf018e3931f9d3/doc/contributing/writing-tests.md ; tree from `gh api repos/nodejs/node/git/trees/609ac80…?recursive=1`
- **What it says:**
  - "Test files are named using kebab casing." with names like `test-process-before-exit.js`.
  - My count of `lib/**/*.js` at that commit: 438 files; 308 single lowercase words, 113 snake_case (including leading `_`), 15 kebab-case, 1 camelCase (`lib/internal/readline/emitKeypressEvents.js`), 1 other. `test/parallel`: 5,175 of 5,309 files are kebab-case.
- **Method:** Classified each base name by regex (single lowercase word, snake, kebab, camel, other). Script output in the check file.
- **Caveat:** A tree count at one commit, not a history. No documented rule covers `lib/`.
- **For the post:** Even Node.js core has no single convention for source files; most are one lowercase word, which every case rule accepts.
- **Text:** `scratchpad/filenames-lit/E/src/docs/node-writing-tests-609ac8044a951bec1ab99687dfaf018e3931f9d3.md`, `scratchpad/filenames-lit/E/check/node-lib-filename-styles.txt`

### 6.9 shadcn/ui's kebab-case component files were there from the start, and its author called the choice "Just a personal preference." VERIFIED (issues #440, #1123, #7593, tree at an early commit); ANECDOTAL (one maintainer's reply)

- **Citation:** shadcn-ui/ui issue #440 (24 May 2023), https://github.com/shadcn-ui/ui/issues/440 ; issue #1123 (5 Aug 2023), https://github.com/shadcn-ui/ui/issues/1123 ; issue #7593 (11 Jun 2025), https://github.com/shadcn-ui/ui/issues/7593 ; tree at commit `7b121b10` (29 Jan 2023)
- **What it says:**
  - The question in #440: "is there a reason behind the kebab-casing". shadcn (COLLABORATOR) replied: "Just a personal preference." and "Routes are lowercase and kebab-case, mdx files are also kebab-case". Another user, its-monotype, added that "you will never need to deal with issues with case mismatches on git".
  - All 52 files in `apps/www/components/ui/` at commit `7b121b10` (29 Jan 2023) were already kebab-case or single lowercase words.
  - Requests for a CLI option to pick the case: #1123 (30 +1) closed as stale on 12 Jun 2024; #7593 (6 +1) closed not planned by a bot on 4 Sep 2026.
- **Caveat:** The answer is one maintainer's comment.
- **For the post:** The most copied React component library uses kebab-case files with PascalCase exports, by preference; the git argument came from a user, not the maintainer.
- **Text:** `scratchpad/filenames-lit/E/src/gh/shadcn-issue-440.json`, `scratchpad/filenames-lit/E/src/gh/shadcn-issue-440-comments.json`, `scratchpad/filenames-lit/E/src/gh/shadcn-issue-1123.json`, `scratchpad/filenames-lit/E/src/gh/shadcn-issue-7593.json`, `scratchpad/filenames-lit/E/check/shadcn-2023-01-29-ui-files.txt`

### 6.10 Nuxt builds component names from the directory path and file name, so the file name is the component's name. VERIFIED (nuxt/nuxt docs at `52f2752`)

- **Citation:** Nuxt, _components_ directory (nuxt/nuxt `docs/2.directory-structure/1.app/1.components.md` at `52f27526d4c09c5cccb14e698aa08270265d98af`), https://nuxt.com/docs/guide/directory-structure/app/components ; https://github.com/nuxt/nuxt/blob/52f27526d4c09c5cccb14e698aa08270265d98af/docs/2.directory-structure/1.app/1.components.md
- **What it says:**
  - A component's name is "based on its own path directory and filename, with duplicate segments being removed" (`components/base/foo/Button.vue` becomes `<BaseFooButton />`).
  - For tooling, "we recommend that the component's filename matches its name". Directories in parentheses group files without adding to the name, and `pathPrefix: false` turns path prefixes off.
- **Caveat:** The docs' examples use PascalCase files, but the page doesn't require a case.
- **For the post:** In auto-import frameworks the file name is part of the API, so renaming a file can rename a component.
- **Text:** `scratchpad/filenames-lit/E/src/docs/nuxt-components-52f27526d4c09c5cccb14e698aa08270265d98af.md`

### 6.11 The official starters disagree: create-vite's React, Vue, Solid and Svelte templates ship `App.tsx`/`App.vue`/`App.svelte`, its Preact and Qwik templates ship `app.tsx`, and Next.js routes are lowercase. My check (local run, template trees)

- **Citation:** vitejs/vite `packages/create-vite/template-*` at `c126c33a8bf9d7b7ad0adce2a37d8b434c6a76c3`, https://github.com/vitejs/vite/tree/c126c33a8bf9d7b7ad0adce2a37d8b434c6a76c3/packages/create-vite ; vercel/next.js `packages/create-next-app/templates` at `0057522a0880c342522f59570ebb40b94567a625`, https://github.com/vercel/next.js/tree/0057522a0880c342522f59570ebb40b94567a625/packages/create-next-app/templates
- **What it says:**
  - create-vite: React, Solid, Vue and Svelte use PascalCase (`App.tsx`, `App.vue`, `components/HelloWorld.vue`, `App.svelte`, `lib/Counter.svelte`); Preact and Qwik use `app.tsx`; Lit uses `my-element.ts`; vanilla uses `counter.ts`.
  - create-next-app: App Router files are `app/page.tsx`, `app/layout.tsx`, `page.module.css`; the pages template has `pages/_app.tsx`, `pages/_document.tsx` and `styles/Home.module.css`.
- **Method:** Listed each template's files with `gh api …/git/trees/<sha>?recursive=1`.
- **Caveat:** File lists only; the templates don't state a convention.
- **For the post:** A new project inherits a case from its starter, and starters for different frameworks pick differently, so a kebab-case rule fails some starters out of the box (`App.tsx`, `_app.tsx`, `Home.module.css`).
- **Text:** `scratchpad/filenames-lit/E/check/template-file-names.txt`

### 6.12 The Java Language Specification lets, but does not require, a compiler to insist that a public class lives in a file of the same name, so the compiler can find it. VERIFIED (JLS SE 27 §7.6 full text)

- **Citation:** Oracle, _The Java Language Specification, Java SE 27 Edition_, §7.6 Top Level Class and Interface Declarations (Oracle), https://docs.oracle.com/javase/specs/jls/se27/html/jls-7.html#jls-7.6
- **What it says:**
  - When packages are stored in a file system, "the host system" "may choose to enforce the restriction" that a class or interface referred to from other files, or declared `public`, is found in a file named after it plus an extension such as `.java`.
  - The reason: "This restriction makes it easy for a Java compiler to find a named class" "or interface within a package." The example is `Toad.java`.
- **Caveat:** The rule is optional in the spec; javac enforces it in practice, which I didn't check here.
- **For the post:** The oldest widely used rule that a file name match its type exists for lookup, and it ties case to the class name, which is the logic of PascalCase component files.
- **Text:** `scratchpad/filenames-lit/E/text/jls-se27-jls-7.txt`

### 6.13 PEP 8 asks for short, all-lowercase module names; its original reason, case-insensitive file systems that truncate names, was removed in 2015 as outdated. VERIFIED (PEP 8 at python/peps `11c90dd`, commit `e0e78d4`)

- **Citation:** van Rossum, Warsaw and Coghlan, _PEP 8 – Style Guide for Python Code_, Package and Module Names (python/peps at `11c90dd248b4d144a8ded297c40d14685087730f`), https://peps.python.org/pep-0008/#package-and-module-names ; Guido van Rossum, commit _Remove outdated motivation for short module names._ (21 Oct 2015), https://github.com/python/peps/commit/e0e78d4b748ff9417a5633e9d7f1018edbd3a9f8
- **What it says:**
  - "Modules should have short, all-lowercase names." For packages, "use of underscores is discouraged."
  - The removed paragraph began "Since module names are mapped to file names, and some file systems are" "case insensitive and truncate long names", and named the systems: "Windows versions, or DOS."
- **Caveat:** The commit gives no reason beyond its title; the lowercase rule stayed when the reason went.
- **For the post:** Python's lowercase rule was originally justified by case-insensitive file systems, the same argument the JS rules make, and Python kept the rule after dropping the reason.
- **Text:** `scratchpad/filenames-lit/E/src/docs/pep-0008-11c90dd248b4d144a8ded297c40d14685087730f.rst`, `scratchpad/filenames-lit/E/src/gh/peps-commit-e0e78d4b.json`

### 6.14 Go gives file-name suffixes meaning to the build: `_test.go` files are tests, `_GOOS`/`_GOARCH` suffixes are implicit build constraints, and names starting with `_` or `.` are ignored. VERIFIED (`cmd/go` docs at golang/go `2b4de27`); Vendor (Google)

- **Citation:** The Go Authors, `go help build`, `go help buildconstraint` and `go help packages` (golang/go `src/cmd/go/alldocs.go` at `2b4de274395bffe17f2754896191d80dca2752c0`), https://pkg.go.dev/cmd/go ; https://github.com/golang/go/blob/2b4de274395bffe17f2754896191d80dca2752c0/src/cmd/go/alldocs.go
- **What it says:**
  - "When compiling packages, build ignores files that end in '_test.go'."
  - "Files whose names begin with '_' (including '_test.go') or '.' are ignored."
  - A file whose name matches `*_GOOS`, `*_GOARCH` or `*_GOOS_GOARCH` "(example: source_windows_amd64.go)" "the file is considered to have an implicit build constraint requiring" those values.
- **Caveat:** These are suffix rules, not case rules; Go's toolchain doesn't require a case for file names.
- **For the post:** In Go the file name changes what gets built, so renaming a file can change the build, a stronger tie than JS has outside file-based routers.
- **Text:** `scratchpad/filenames-lit/E/text/go-alldocs.txt`

### 6.15 Go's module system assumes file systems may ignore case: module paths encode uppercase letters as `!` plus lowercase, and a module zip may not hold two paths equal under case folding. VERIFIED (x/mod source vendored in golang/go `2b4de27`); Vendor (Google)

- **Citation:** The Go Authors, `golang.org/x/mod/module` (Escaped Paths) and `golang.org/x/mod/zip`, vendored at golang/go `src/cmd/vendor/golang.org/x/mod/module/module.go` and `.../zip/zip.go` at `2b4de274395bffe17f2754896191d80dca2752c0`, https://github.com/golang/go/blob/2b4de274395bffe17f2754896191d80dca2752c0/src/cmd/vendor/golang.org/x/mod/module/module.go ; https://go.dev/ref/mod
- **What it says:**
  - "In general we cannot rely on file systems to be case-sensitive," Two module paths differing only in case can't be kept apart: "Windows and macOS don't." So: "Instead, we must never require two different casings of a file path." Uppercase letters become `!` plus the lowercase letter (`github.com/!azure/...`).
  - Module zips: "No two file paths may be equal under Unicode case-folding", and the module file "must be named 'go.mod', not any other case."
- **Caveat:** This is about module paths in the cache and in zips, not source file names inside a package.
- **For the post:** A toolchain that designed around case-insensitive file systems by forbidding case-only differences outright, the same goal a lowercase file-name rule has.
- **Text:** `scratchpad/filenames-lit/E/text/go-x-mod-module.txt`, `scratchpad/filenames-lit/E/text/go-x-mod-zip.txt`

### 6.16 Rust ties a module's file name to the module name, and its API guidelines make modules `snake_case`, so Rust source files are snake_case by construction. VERIFIED (reference, API guidelines and style guide at pinned commits)

- **Citation:** _The Rust Reference_, Modules, Module source filenames (rust-lang/reference `src/items/modules.md` at `8ae7bb4e14595acba232a957446c440066bafeb3`), https://doc.rust-lang.org/reference/items/modules.html ; _Rust API Guidelines_, Naming, C-CASE (rust-lang/api-guidelines `src/naming.md` at `97a0969cb07fe4cabb0eed8a56234053f47d83dc`), https://rust-lang.github.io/api-guidelines/naming.html ; _Rust Style Guide_, advice (rust-lang/rust `src/doc/style-guide/src/advice.md` at `2e58491e1b7ae529b8c9719bdad9bfac2b7f8d6f`)
- **What it says:**
  - "A module without a body is loaded from an external file." The file has "the name of the module plus the `.rs` extension" or is `mod.rs` in a directory of that name.
  - The C-CASE table lists Modules as `snake_case`; for Crates it says "unclear".
  - The style guide's naming list has no entry for files or modules.
- **Caveat:** None of the three states the file-name case directly; it follows from module naming.
- **For the post:** Where the language maps files to identifiers (Rust, Java, Python), the file-name case follows the identifier's case; JS has no such mapping, so its conventions vary.
- **Text:** `scratchpad/filenames-lit/E/src/docs/rust-reference-modules-8ae7bb4e14595acba232a957446c440066bafeb3.md`, `scratchpad/filenames-lit/E/src/docs/rust-api-guidelines-naming-97a0969cb07fe4cabb0eed8a56234053f47d83dc.md`

### 6.17 Rails' loader Zeitwerk derives class names from snake_case file paths, so acronyms need configuration. VERIFIED (fxn/zeitwerk README at `7e6dc10`)

- **Citation:** Xavier Noria, _Zeitwerk_ README (fxn/zeitwerk at `7e6dc10fcfc0ec174bec2c7a6ec19594d1b4579e`), https://github.com/fxn/zeitwerk/blob/7e6dc10fcfc0ec174bec2c7a6ec19594d1b4579e/README.md
- **What it says:**
  - "The idea: File paths match constant paths" so projects "name files and directories after the classes and modules they define". "Ruby usually goes for snake case in files and directories".
  - The default inflector turns `html_parser` into `HtmlParser`; to get `HTMLParser` the project configures an inflection. The experimental NullInflector reverses this: "Names that typically need custom configuration like acronyms no longer require your attention."
- **Caveat:** The Rails guides on autoloading weren't fetched.
- **For the post:** Acronyms are the hard case for every file-name convention that maps to identifiers, in Ruby as in the JS rules (8.22).
- **Text:** `scratchpad/filenames-lit/E/src/docs/zeitwerk-README-7e6dc10fcfc0ec174bec2c7a6ec19594d1b4579e.md`

### 6.18 npm has banned uppercase letters in new package names since 2017; npm's announcement gave case-only lookalike names and case-insensitive file systems as the reasons. VERIFIED (npm docs at npm/cli `8322186`, validator source, npm blog); Vendor (npm/GitHub)

- **Citation:** npm, _package.json_ docs (npm/cli `docs/lib/content/configuring-npm/package-json.md` at `8322186965ad59ccc5758f6a6f8c8d284050aa61`), https://docs.npmjs.com/cli/v11/configuring-npm/package-json ; `validate-npm-package-name` `lib/index.js` at `f63469d58278635630681c2506f05176ff18a7cb`, https://github.com/npm/validate-npm-package-name/blob/f63469d58278635630681c2506f05176ff18a7cb/lib/index.js ; npm (post signed @ceejbot), _New package moniker rules_ (npm blog, 26 Dec 2017), https://blog.npmjs.org/post/168978377570/new-package-moniker-rules
- **What it says:**
  - Docs: "New packages must not have uppercase letters in the name." The validator's warning: 'name can no longer contain capital letters'.
  - Blog: "You can’t create new packages with upper-case letters in the name any more". Reasons: "Package names that differ only in case were our first encounter with accidental typosquatting!" "The packages JSONStream and jsonstream are different but difficult to distinguish." Such names also "cause problems if you are installing them on case-insensitive filesystems," "such as the file systems on most OS X computers."
- **Caveat:** About package names, which become directory names in `node_modules`, not source file names.
- **For the post:** The JS ecosystem's registry already made the lowercase decision for the file-system reason the lint rules give.
- **Text:** `scratchpad/filenames-lit/E/src/docs/npm-package-json-8322186965ad59ccc5758f6a6f8c8d284050aa61.md`, `scratchpad/filenames-lit/E/src/docs/validate-npm-package-name-index-f63469d58278635630681c2506f05176ff18a7cb.js`, `scratchpad/filenames-lit/E/text/npm-blog-new-package-moniker-rules.txt`

### 6.19 I found no survey or measurement of which case JS/TS projects use for file names; State of JS 2024–2026 asked nothing about it. My check (local run, survey question files)

- **Citation:** Devographics, State of JS question definitions, `state_of_js/js2024`, `js2025`, `js2026` `questions.yml` (Devographics/surveys at `8e529ea2c15144b0e293403267df4b6d4beee374`), https://github.com/Devographics/surveys
- **What it says:**
  - 0 matches for naming, filename, file_name, kebab or case_style in each year's question file (1,670, 1,940 and 1,924 lines).
  - Two web searches for surveys or studies of file-name case in JS/TS turned up opinion posts only.
- **Method:** `grep -c -i` over the three question files.
- **Caveat:** Absence of evidence from three surveys and two searches. Any numbers have to come from the post's own corpus measurement.
- **For the post:** Say plainly that no published data says which case is most common.
- **Text:** `scratchpad/filenames-lit/E/check/state-of-js-file-naming-grep.txt`

---

## 7. The rules

All four rules check a path, never the code, and none of them can rename anything: every fix attempt in the local run left every file as it was (7.18). They differ in the default case, in which characters they skip, in whether they check directories, and in which route-file names they accept.

### 7.1 `filename-case` began in April 2016 with a camelCase default; Sindre Sorhus argued for kebab-case because most file systems ignore case, and the rule shipped two days later in eslint-plugin-xo 0.3.0. VERIFIED (issue #5, PR #7, source and package.json at `v0.3.0`)

- **Citation:** jfmengels (Jeroen Engels), _`filename-case` rule_, sindresorhus/eslint-plugin-unicorn #5, 15 Apr 2016, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/5 ; PR #7, merged 17 Apr 2016 (`fd48c5a748`), https://github.com/sindresorhus/eslint-plugin-unicorn/pull/7 ; `rules/filename-case.js`, `docs/rules/filename-case.md`, `index.js` and `package.json` at `v0.3.0`, https://github.com/sindresorhus/eslint-plugin-unicorn/tree/v0.3.0 ; fix commit `2604d4deb1`, https://github.com/sindresorhus/eslint-plugin-unicorn/commit/2604d4deb1
- **What it says:**
  - The proposal listed three cases with camelCase as the default and said "I have just written it". It also floated an option "to check the folder names up to the package.json too." (directory checking arrived ten years later, 7.5).
  - sindresorhus (Sindre Sorhus), the same day: "Is `camelCase` really the best default? Most filesystems are case-insensitive." and "I would think `kebabCase` would be better."
  - jfmengels: "I usually write files in camel-case." because it "Makes it easier to just copy-paste the filename".
  - jamestalmage (James Talmage): "You are coordinating two different systems:" "The possibly case insensitive file system, and the language spec for identifiers." and "Dashed names are much more readable, almost as good as a space."
  - jfmengels: "Ah yeah, forgot about OSX's case insensitivity" and "Ok, that makes good sense."
  - At `v0.3.0` (tag commit 17 Apr 2016, five minutes after the merge) the package was named `eslint-plugin-xo` ("ESLint rules for XO"). Its recommended config set `'xo/filename-case': ['error', 'kebabCase']`, passing the case as a bare string while the rule read `context.options[0].case`. Commit `2604d4deb1` changed it to `{case: 'kebabCase'}` 25 minutes later, and 0.3.1 followed.
  - The first message: `'Filename is not in ' + chosenCase.name + '. Rename it to ' + fixedFilename + extension`.
- **Caveat:** the thread is four people in one afternoon. The case-insensitivity argument is a maintainer's reasoning, not a measurement.
- **For the post:** the rule's kebab-case default was argued from case-insensitive file systems on day one, and the proposer gave the counter-argument (the file name matches the identifier) that PascalCase-component projects still make.
- **Text:** `scratchpad/filenames-lit/D/src/gh/unicorn-issue-5.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-5-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-7.json`, `scratchpad/filenames-lit/D/src/unicorn/v0.3.0-package.json`, `scratchpad/filenames-lit/D/src/unicorn/v0.3.0-index.js`, `scratchpad/filenames-lit/D/src/unicorn/v0.3.0-rules-filename-case.js`, `scratchpad/filenames-lit/D/src/gh/unicorn-commit-2604d4deb1.json`

### 7.2 For almost three years unicorn's docs said the default was kebabCase while the code defaulted to camelCase; a February 2019 commit made the code match, released in v8.0.0. VERIFIED (source and docs at `v0.3.0`, commits `2283cda931` and `139ac160d0`, release notes)

- **Citation:** `rules/filename-case.js` and `docs/rules/filename-case.md` at `v0.3.0`; Adam Babcock, commit `2283cda931` (#184), 20 Aug 2018, https://github.com/sindresorhus/eslint-plugin-unicorn/commit/2283cda931 ; Sindre Sorhus, commit `139ac160d0`, 7 Feb 2019, https://github.com/sindresorhus/eslint-plugin-unicorn/commit/139ac160d0 ; release v8.0.0, 27 Mar 2019, https://github.com/sindresorhus/eslint-plugin-unicorn/releases/tag/v8.0.0
- **What it says:**
  - The v0.3.0 docs: "Default is `kebabCase`." The v0.3.0 code: `cases[context.options[0].case || 'camelCase']`.
  - Until August 2018 that line threw when the rule had no options object. The fix's title: "Survive missing options block". After it, enabling the rule with no options gave camelCase.
  - The February 2019 commit message: "The default was not what was documented." "It was documented as `kebabCase`, but the default in the code was `camelCase`." It changed the fallback to `'kebabCase'`, and the recommended config from `{case: 'kebabCase'}` to plain `'error'`.
  - Release notes, v8.0.0: "Fix the default value for the `filename-case` rule".
- **Caveat:** the recommended config always passed kebabCase explicitly (after 7.1's fix), so the mismatch reached only people who turned the rule on by hand.
- **For the post:** a small, checkable example of rule docs and rule code disagreeing for years without anyone noticing, on the very option this post is about. Oxlint's port repeated the pattern (7.7).
- **Text:** `scratchpad/filenames-lit/D/src/unicorn/v0.3.0-docs-filename-case.md`, `scratchpad/filenames-lit/D/src/unicorn/v0.3.0-rules-filename-case.js`, `scratchpad/filenames-lit/D/src/gh/unicorn-commit-2283cda931.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-commit-139ac160d0.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-releases.json`

### 7.3 At v80, `unicorn/filename-case` defaults to kebabCase, checks directory names too, treats everything after the first dot as extensions, skips non-word characters, and exempts `index.*` and names starting with `$`; it has no fix and no suggestion. VERIFIED (source and docs at `v80.0.0`; rule metadata of the installed 80.0.0)

- **Citation:** sindresorhus/eslint-plugin-unicorn, `rules/filename-case.js` and `docs/rules/filename-case.md` at `v80.0.0`, https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v80.0.0/rules/filename-case.js , https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v80.0.0/docs/rules/filename-case.md ; metadata read with Node from the installed package (`scratchpad/filenames-lit/D/check/eslint-rule-meta.txt`).
- **What it says:**
  - Purpose: "Consistent paths make files predictable to find and import, including on case-sensitive filesystems." "The default is `kebabCase`."
  - Cases: `camelCase`, `camelCaseWithAcronyms`, `kebabCase`, `snakeCase`, `pascalCase`. Options: `case`, `cases`, `ignore` (regexes tested against every path segment), `checkDirectories` (default `true`), `directoryRoots`, `multipleFileExtensions` (default `true`).
  - Directories: "Directory names are checked only when the file is inside the current working directory."
  - Characters: "Characters other than `a-z`, `A-Z`, `0-9`, `-`, and `_` are ignored for casing" "and kept as-is in suggested names." In code: `isIgnoredChar = char => !/^[\w-]$/.test(char)`. So `[`, `]`, `{`, `}`, `(`, `)`, `+`, `.`, `$` and every non-ASCII letter are skipped, and `café.ts` and `データ.ts` pass.
  - Dollar: "The case check ignores path segments starting with `$`," "as they are commonly used for route parameters." In code a name passes if `filename.startsWith('$')`, so `$postId.tsx` passes.
  - Index: the set `['index.js', 'index.mjs', 'index.cjs', 'index.ts', 'index.tsx', 'index.vue']` is skipped, by exact lowercase name. `Index.tsx` is reported.
  - Underscores: leading underscores are kept (`/^_+/`); trailing ones are not exempt, so `trailing_.ts` is reported.
  - Extensions: with `multipleFileExtensions` on, only the part before the first dot is checked. A non-lowercase final extension gets its own message.
  - React: "The rule intentionally does not detect JSX syntax or React component exports." The docs give a `cases: {kebabCase: true, pascalCase: true}` example for React projects.
  - Messages: `Filename is not in {{chosenCases}}. Rename it to {{renamedFilenames}}.`, ``Directory name `{{directory}}` is not in {{chosenCases}}. Rename it to {{renamedDirectories}}.`` and ``File extension `{{extension}}` is not in lowercase. Rename it to `{{filename}}`.`` The report is placed at line 1, column 0.
  - Metadata: `type: suggestion`, no `fixable`, no `hasSuggestions`, `docs.recommended: true`. It is `"error"` in `recommended` and the other `recommended-*` configs, and `"off"` in `unopinionated`.
- **Caveat:** v80.0.0 was the newest release on 6 Dec 2026, but two later changes to this rule are merged (7.4).
- **For the post:** the reference behaviour for the most-used version of the rule. The character rule explains most of the route-name results in 7.19: unicorn passes route syntax by ignoring the punctuation, not by understanding it.
- **Text:** `scratchpad/filenames-lit/D/src/unicorn/v80-docs-filename-case.md`, `scratchpad/filenames-lit/D/src/unicorn/v80-rules-filename-case.js`, `scratchpad/filenames-lit/D/check/eslint-rule-meta.txt`

### 7.4 Most of unicorn's ten years of changes to this rule are exemptions: underscores, `index.js`, `$`, secondary extensions, acronyms, directory roots, and (merged after v80) agent files such as `AGENTS.md` and `CLAUDE.md`. VERIFIED (issues, PRs, commits and release notes)

- **Citation:** sindresorhus/eslint-plugin-unicorn issues and PRs #30/#31, #131/#139, #262/#291, #395/#431, #1268/#1336, #1627/#1628, #1484/#2186, #2503/#3012, #2310/#3125, #2141/#3168, #203, #4020, #4025, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/30 (and the same path for each number); release notes in `unicorn-releases.json`.
- **What it says:**
  - Leading underscore (#30, May 2016), opened by Sindre Sorhus after the rule flagged `test/_mock-module-system.js`. Asked about trailing underscores, Sindre Sorhus answered "Nah, only prefix."
  - `index.js` (#131, v4.0.0, Feb 2018): "We can just exclude `index.js` by default as it has special meaning."
  - `cases` (#291, v9.0.0, May 2019) and `ignore` (#431, v13.0.0, Nov 2019).
  - Lowercase extensions (#1268/#1336, v34.0.0, Jun 2021). fisker's reason: "especially on Windows, it files accidentally use an upper case extension," "it's hard to find the problem."
  - `$` in names (#1628, v40.0.0, Dec 2021), after a report that `$file-name.tsx` was told to become `file-name.tsx`. By 2024 it was reported again for TanStack Router's `$idCertidao.tsx` (#2503); `$`-prefixed names were allowed in v65.0.0 (#3012, Jun 2026).
  - Secondary extensions (#1484, #2186, v52.0.0, Apr 2024). Sindre Sorhus: "I think a secondary file extension is almost always used as a classifier." The option ships on by default.
  - Acronyms in PascalCase (#2310/#3125, v66.0.0, Jun 2026). mmkal asked for permissiveness "because changing the casing of a filename can be pretty disruptive," "especially since Windows and Git track casing of filepaths differently." `camelCaseWithAcronyms` (#2141/#3168) shipped in the same release.
  - React detection (#203, opened Nov 2018) was closed in Jun 2026 with "Decided just to do docs".
  - After v80.0.0: #4020 (merged 16 Nov 2026) adds built-in exceptions in any directory for `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `CLAUDE.local.md`, `GEMINI.md` and `SKILL.md`, and for build files such as `Cargo.toml` and `CMakeLists.txt`. #4025 (17 Nov 2026) keeps trailing underscores when a name also has leading ones, "like in Jest's `__tests__` and `__mocks__` directories."
- **Caveat:** dates are merge dates and GitHub release dates. #4020 and #4025 are not in any release as of 6 Dec 2026 (latest is v80.0.0).
- **For the post:** the rule's history is a list of names real projects needed that a single case can't express. The latest entries are files named for AI agents, which a kebab-case rule would otherwise tell an agent to rename.
- **Text:** `scratchpad/filenames-lit/D/src/gh/unicorn-issue-30.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-30-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-131-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-1268.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-1627.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-2503.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-1484-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-2310.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-203-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-commit-23ed1a030c.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-commit-f94076829f.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-releases.json`

### 7.5 Since v65 (June 2026) unicorn also checks every directory between the working directory and the file, on by default and listed as an improvement, not a breaking change; one project had shipped `checkDirectories: false` by July, and v80 still reports Jest's `__tests__`. VERIFIED (issue #686, PR #3038, issue #3581, PR #3647, release notes); My check (local run)

- **Citation:** SimenB, _Enforce directory casing in `filename-case`_, #686, 16 Apr 2020, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/686 ; Sindre Sorhus, PR #3038, merged 6 Jun 2026, https://github.com/sindresorhus/eslint-plugin-unicorn/pull/3038 ; TitikshaBansal, #3581, 23 Jul 2026, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/3581 ; PR #3647 (`directoryRoots`), v75.0.0, 16 Sep 2026, https://github.com/sindresorhus/eslint-plugin-unicorn/pull/3647 ; my run in `scratchpad/filenames-lit/D/check/runs/eslint-unicorn.txt`.
- **What it says:**
  - SimenB, 2020: "We'd like to enforce casing of both files and directories." Later in the thread: "No option - you either care about consistent casing or not."
  - The v65.0.0 release notes list "`filename-case`: Check directories too (#3038)" under Improvements.
  - #3581: a GitLab project keeping Vue components under `app/javascript/` saw the lowercase `app` folder fail PascalCase. It "shipped `checkDirectories: false` as a workaround". Sindre Sorhus asked whether "a root-based option may model this better", which became `directoryRoots` in v75.0.0. A SvelteKit user added in the same thread that "directories are camel cased" there while components are PascalCase.
  - My check (local run): every file in a directory with a bad name gets the directory message, one per file: `Components/button.ts` and `Components/UserCard.tsx` both get "Directory name `Components` is not in kebab case." The file name check is skipped for that file, so `UserCard.tsx` is reported only after the directory is renamed.
  - My check (local run): with v80's defaults, `__tests__/button.test.ts` gets "Directory name `__tests__` is not in kebab case. Rename it to `__tests`." The same happens for `__mocks__`. #4025 fixes this but is unreleased (7.4).
  - Oxlint's port has no directory check. Its issue for the option (#23248, opened 10 Jun 2026) was still open on 6 Dec 2026.
- **Caveat:** the GitLab case is one project, reported through a third party in the issue. The report-per-file behaviour comes from the source and one small run.
- **For the post:** the newest and largest change to the rule's reach, and the clearest cost: a directory rename touches every import path below it. Ultracite's ESLint config doesn't run the rule today, so this matters there only if it is restored (10.4, Notes on Ultracite's presets).
- **Text:** `scratchpad/filenames-lit/D/src/gh/unicorn-issue-686.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-686-comments.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-releases.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-3581.json`, `scratchpad/filenames-lit/D/src/gh/unicorn-issue-3581-comments.json`, `scratchpad/filenames-lit/D/check/runs/eslint-unicorn.txt`, `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/src/gh/oxc-issue-23248.json`

### 7.6 Some of unicorn's suggested names change what a route file means: `{-$slug}` loses its optional marker, `-utils` joins the route tree, and `posts_.` gets nested again. My check (local run); VERIFIED (TanStack Router docs at `b8fbe034`)

- **Citation:** my run (`scratchpad/filenames-lit/D/check/table.md`); TanStack, _File Naming Conventions_ and _Routing Concepts_, TanStack/router `docs/router/routing/` at `b8fbe03407df72f2c951a40b66255a47ff70635a`, https://github.com/TanStack/router/blob/b8fbe03407df72f2c951a40b66255a47ff70635a/docs/router/routing/file-naming-conventions.md , https://github.com/TanStack/router/blob/b8fbe03407df72f2c951a40b66255a47ff70635a/docs/router/routing/routing-concepts.md
- **What it says:**
  - `{-$slug}.tsx`: "Rename it to `{$slug}.tsx`." The `-` is the only word character between ignored characters, so it is dropped. TanStack: optional parameters "use the `{-$paramName}` syntax".
  - `-utils.tsx`: "Rename it to `utils.tsx`." TanStack: "Files and folders with the `-` prefix are excluded from the route tree."
  - `posts_.$postId.edit.tsx`: "Rename it to `posts.$postId.edit.tsx`." TanStack: "Route segments with the `_` suffix exclude the route" "from being nested under any parent routes."
  - `__tests__/`: "Rename it to `__tests`." (7.5)
  - Oxlint passes all three route names (it trims underscores at both ends and its case converter keeps these names). Biome reports `{-$slug}.tsx` and `-utils.tsx` with no suggested name, and `posts_.$postId.edit.tsx` on its extension check (7.14).
- **Caveat:** these are suggestions in a message, not fixes; nothing renames the file (7.18). Whether an agent follows the message literally is untested here.
- **For the post:** a concrete case where following the linter's text exactly breaks a working route. It shows why the route-file overrides exist.
- **Text:** `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/src/tanstack/file-naming-conventions.md`, `scratchpad/filenames-lit/D/src/tanstack/routing-concepts.md`

### 7.7 Oxlint's port shipped in October 2023 with the defaults reversed: camelCase and PascalCase allowed and kebab-case reported, until a fix a year later (v0.10.0, October 2024). VERIFIED (source at `eaa0c58e24` and `oxlint_v0.9.10`, PR #978, issue #6459, PR #6463); Vendor (VoidZero/Oxc)

- **Citation:** Boshen, _feat(linter): eslint-plugin-unicorn(filename-case)_, oxc-project/oxc #978, merged 11 Oct 2023, https://github.com/oxc-project/oxc/pull/978 , first in `oxlint_v0.0.14` (23 Oct 2023); `crates/oxc_linter/src/rules/unicorn/filename_case.rs` at `eaa0c58e24`, https://github.com/oxc-project/oxc/blob/eaa0c58e2470622aa2ae3cda9f2b6dfcd02488c0/crates/oxc_linter/src/rules/unicorn/filename_case.rs , and at `oxlint_v0.9.10`; camchenry, #6459, 11 Oct 2024, https://github.com/oxc-project/oxc/issues/6459 ; PR #6463, merged 13 Oct 2024, first in `oxlint_v0.10.0` (19 Oct 2024), https://github.com/oxc-project/oxc/pull/6463
- **What it says:**
  - First version: `Default` sets `kebab_case: false`, `camel_case: true`, `snake_case: false`, `pascal_case: true`. The message was "eslint-plugin-unicorn(filename-case): Filename should not be in {1} case", reported when a name matched a disallowed case. So `user-card.js` was reported with `kebab` filled into that message.
  - At `oxlint_v0.9.10` setting `case: kebabCase` built `Self { kebab_case: true, ..Self::default() }`, which kept camel and Pascal allowed. The stem included every dot (`file_stem`).
  - #6459: "original rule only enables kebab case by default where we disable by default" and "original rule only looks at name up to first dot," "we look at the whole file name".
  - #6463: "The defaults cases were incorrect: only kebab case should be enabled by default," "according to the original rule docs." It also fixed this: "Setting a single case or multiple cases did not remove" "the default cases as it should."
  - The rule sat in the `style` category from the start, and at 1.96.0 it is still not on by default (`"default": false` in `oxlint --rules`), so the reversed default probably reached only people who turned the rule or the category on.
- **Caveat:** how many users ran the reversed default is unknown.
- **For the post:** a port can keep a rule's name and invert its meaning; parity has to be checked, not assumed. The same pattern as unicorn's own docs-versus-code gap (7.2).
- **Text:** `scratchpad/filenames-lit/D/src/oxc/filename_case-eaa0c58e24.rs`, `scratchpad/filenames-lit/D/src/oxc/filename_case-oxlint_v0.9.10.rs`, `scratchpad/filenames-lit/D/src/gh/oxc-pr-978.json`, `scratchpad/filenames-lit/D/src/gh/oxc-issue-6459.json`, `scratchpad/filenames-lit/D/src/gh/oxc-pr-6463.json`, `scratchpad/filenames-lit/D/src/gh/oxc-filename-case-commits.tsv`

### 7.8 Oxlint 1.96.0's `unicorn/filename-case` differs from unicorn v80 in at least seven ways: no directory check, no `$` exemption, `index` in any case, both-ends underscore trimming, skipped dotfiles, filename-only `ignore`, and no linting of upper-case extensions at all. VERIFIED (source at `oxlint_v1.96.0`, issues and PRs); My check (local run); Vendor (VoidZero/Oxc)

- **Citation:** oxc-project/oxc, `crates/oxc_linter/src/rules/unicorn/filename_case.rs` at `oxlint_v1.96.0` (`0601085d`), https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/rules/unicorn/filename_case.rs ; #12276 and PR #12389 (Jul 2025), https://github.com/oxc-project/oxc/issues/12276 ; PR #23260 and #23266 (Jun 2026), https://github.com/oxc-project/oxc/pull/23260 ; PR #24045 (Jul 2026), https://github.com/oxc-project/oxc/pull/24045 ; #23248, https://github.com/oxc-project/oxc/issues/23248 ; `oxlint --rules --format=json` (`scratchpad/filenames-lit/D/check/oxlint-rules-filename.txt`); my runs.
- **What it says:**
  - Docs in the source: "Inconsistent file naming conventions make it harder to locate files, navigate projects," and "aligns with best practices in large-scale development." On index files: "Files named `index.js`, `index.ts`, etc. are exempt from this rule" "(mainly just a problem with PascalCase)".
  - Metadata: category `style`, `version = "0.0.14"`, and `"fix": "none"`; `"default": false` and `"recommended": false` in `--rules`.
  - Diagnostic: message "Filename should be in kebab-case", help "Rename the file to 'user-card.tsx'" (my run). The message lists every allowed case and the help gives one name per case.
  - Differences from unicorn v80, from the source: names starting with `.` are skipped; `ignore` regexes match the bare file name, not each path segment; `filename.eq_ignore_ascii_case("index")` exempts `Index.tsx` and `index.anything`; `trim_matches('_')` trims both ends, so `trailing_.ts` passes; there is no `$` check, and the tests list `src/foo/$fooBar.js` as a failure; there is no `checkDirectories` (#23248 open); there is no extension-case message. It adds `lowercase` and `screamingSnakeCase` (#24045, for an ls-lint request).
  - Upper-case extensions: a test comment says "todo: linter does not support uppercase .JS files". My check: given `names/Foo.TSX`, Oxlint printed "No files found to lint." Over the whole case set it linted 58 of 60 files, leaving out `Foo.TSX` and `foo-bar.TSX`.
  - #12276 (Jul 2025): with the `style` category on, a Next.js app got the message "Filename should be in " with nothing after it and "help: Rename the file to" with no name. #12389 fixed the default config.
  - #23260 (Jun 2026), which made `ignore` an array: "I used Claude Code to port the tests" "related to the `ignore` config from upstream."
- **Caveat:** a vendor's port. The seven are only the differences shown in the source or my run.
- **For the post:** one rule name in two linters gives different answers on `$postId.tsx`, `Index.tsx`, `trailing_.ts`, `-utils.tsx`, `{-$slug}.tsx`, upper-case extensions and every directory. Worth one sentence in the post and a link to the table.
- **Text:** `scratchpad/filenames-lit/D/src/oxc/filename_case.rs`, `scratchpad/filenames-lit/D/check/oxlint-rules-filename.txt`, `scratchpad/filenames-lit/D/check/runs/a-oxlint-default.json.txt`, `scratchpad/filenames-lit/D/check/runs/a-oxlint-upper-ext.txt`, `scratchpad/filenames-lit/D/check/runs/a-oxlint-per-file.txt`, `scratchpad/filenames-lit/D/src/gh/oxc-issue-12276.json`, `scratchpad/filenames-lit/D/src/gh/oxc-pr-23260.json`, `scratchpad/filenames-lit/D/src/gh/oxc-pr-24045.json`, `scratchpad/filenames-lit/D/src/gh/oxc-issue-23248.json`

### 7.9 eslint-plugin-filenames (2014–2018) had the three ideas the later rules split up: a regex (camelCase by default), matching the default export, and banning `index.js`; it has been marked unmaintained since 2020 and no longer loads in ESLint 10. VERIFIED (README, package.json and rule sources at `32fc70dd`; repository metadata); My check (local run)

- **Citation:** Stefan Lau (selaux), _eslint-plugin-filenames_, https://github.com/selaux/eslint-plugin-filenames , README and `lib/rules/*.js` at `32fc70dd7572211d1e5b97e06ec7a005c77fe8d4`, https://github.com/selaux/eslint-plugin-filenames/blob/32fc70dd7572211d1e5b97e06ec7a005c77fe8d4/README.md ; repository metadata via `gh api` on 6 Dec 2026.
- **What it says:**
  - README, added 28 Jul 2020: "This project is no longer actively maintained".
  - `match-regex`: "(the default is `camelCase.js`)"; source default `/^([a-z0-9]+)([A-Z][a-z0-9]+)*$/g`; message "Filename '{{name}}' does not match the naming convention."
  - `match-exported`: "Match the file name against the default exported value in the module." It can transform the export name to kebab, snake, camel or pascal case first, strip a pattern, and match `index.js` against its directory name.
  - `no-index`: "Having a bunch of `index.js` files can have negative influence on developer experience," "e.g. when opening files by name."
  - Repository: created 26 Nov 2014, 316 stars, 26 open issues, not archived; last code commit 13 Jun 2018; tags stop at 1.3.0 although package.json says 1.3.2.
  - My check (local run): loading the installed 1.3.2 in ESLint 10.16.0 fails with "Rule must be an object with a `create` method" (its rules are bare functions).
- **Caveat:** the author's name is the one on the selaux GitHub profile. No CHANGELOG.md exists (404).
- **For the post:** the origin of both the regex rule GitHub adopted and the idea of naming a file after its export, and an example of a lint plugin outliving its maintenance.
- **Text:** `scratchpad/filenames-lit/D/src/filenames/README.md`, `scratchpad/filenames-lit/D/src/filenames/lib_rules_match-regex.js`, `scratchpad/filenames-lit/D/src/filenames/package.json`, `scratchpad/filenames-lit/D/src/gh/filenames-commit-32fc70dd75.json`, `scratchpad/filenames-lit/D/src/gh/filenames-repo.json`, `scratchpad/filenames-lit/D/src/gh/filenames-tags.txt`, `scratchpad/filenames-lit/D/check/runs/eslint-filenames-1.3.2.txt`

### 7.10 eslint-plugin-github's regex came from GitHub's own app config in 2021 as `^[a-z0-9-]+(.d)?$`, widened twice for `.config` and `.server`, generalised to any one extra segment in 2022, and became the rule's default when GitHub vendored the unmaintained plugin in late 2024. VERIFIED (PRs #128, #185, #343, #357, #578, #584; commits; source at `v6.1.2`); Vendor (Microsoft/GitHub)

- **Citation:** github/eslint-plugin-github PRs: koddsson #128 (merged 16 Jul 2021), keithamus #185 (24 Jan 2022, v4.3.6), theinterned #343 and #357 (both 6 Dec 2022), gracepark #578 (25 Nov 2024, v5.1.2) and #584 (5 Dec 2024, v5.1.4), https://github.com/github/eslint-plugin-github/pull/128 (same path for each); commits `31668aab72` and `1373fa2ae4`; `lib/rules/filenames-match-regex.js` at `v6.1.2`, https://github.com/github/eslint-plugin-github/blob/v6.1.2/lib/rules/filenames-match-regex.js
- **What it says:**
  - #128: "This PR takes many rules from the `github/github` project". The commit added `'filenames/match-regex': ['error', '^[a-z0-9-]+(.d)?$']` to the recommended config, using selaux's plugin.
  - #185: "We allow many files to be named `*.config.js`," (`(.d|.config)?`). #343 added `.server`. #357 generalised it to `(.[a-z0-9-]+)?`: "we are seeing more and more of this style of 'extension prefix' convention."
  - #578: "The filenames plugin is no longer maintained", so the rule was brought in as `github/filenames-match-regex`, with selaux's camelCase default. The source still says "since it's no longer actively maintained" "and needed a fix for eslint v9".
  - #584: "We can make our default to what was once a custom configuration" "for flat config." The rule's default became `/^[a-z0-9-]+(.[a-z0-9-]+)?$/` with the comment "GitHub's default is kebab case or one hump camel case".
  - The flat `recommended` config sets the rule to `'error'`; the legacy config keeps `filenames/match-regex` with the same regex. eslint-plugin-github 6.1.2 still lists `eslint-plugin-filenames` in `dependencies`.
- **Caveat:** GitHub's private `github/github` config can't be read, so the regex's original intent is known only from these PRs.
- **For the post:** the regex is a large company's house style, adopted by people who extend `github/recommended`, not a general standard.
- **Text:** `scratchpad/filenames-lit/D/src/gh/github-pr-128.json`, `scratchpad/filenames-lit/D/src/gh/github-commit-31668aab72.json`, `scratchpad/filenames-lit/D/src/gh/github-pr-185.json`, `scratchpad/filenames-lit/D/src/gh/github-pr-357.json`, `scratchpad/filenames-lit/D/src/gh/github-pr-578.json`, `scratchpad/filenames-lit/D/src/gh/github-pr-584.json`, `scratchpad/filenames-lit/D/src/github/v6.1.2-lib_rules_filenames-match-regex.js`, `scratchpad/filenames-lit/D/src/github/v6.1.2-lib_configs_flat_recommended.js`, `scratchpad/filenames-lit/D/src/gh/github-releases.json`

### 7.11 GitHub's default regex has an unescaped dot, so "one hump camel case" means any one character may sit between two lowercase runs: it accepts `user_card`, `utf8Decoder` and `x86_64`, and rejects every dotfile, leading underscore, route parameter and name with two classifiers, such as `users.service.spec.ts`. VERIFIED (source and docs at `v6.1.2`); My check (local run); Vendor (Microsoft/GitHub)

- **Citation:** `lib/rules/filenames-match-regex.js`, `lib/utils/parse-filename.js` and `docs/rules/filenames-match-regex.md` at `v6.1.2`, https://github.com/github/eslint-plugin-github/blob/v6.1.2/docs/rules/filenames-match-regex.md ; my runs in `scratchpad/filenames-lit/D/check/runs/eslint-github.txt` and `eslint-github-ignoreexporting.txt`.
- **What it says:**
  - The regex is tested against `path.basename(filename, ext)`, the name minus its last extension. In `(.[a-z0-9-]+)?` the `.` is unescaped, so it matches any one character, including `N` in `fileName` or `_` in `user_card`.
  - Docs: the default is "kebab case or camelCase with one hump". Listed as incorrect: `fileNameRule.js`; as correct: `fileName.js`, `file-name.js`.
  - Message: "Filename '{{name}}' does not match the regex naming convention." No fix. `meta.type` is `problem`.
  - The source reads a second option, `ignoreExporting`, but the schema has `maxItems: 1`. My check: passing it makes ESLint stop with "should NOT have more than 1 items."
  - My check (local run), default regex, 60 paths: 36 files reported. Rejected: `.eslintrc.cjs`, `_app.tsx`, `__root.tsx`, `+page.ts`, `$slug.tsx`, `[slug].tsx`, `[...slug].tsx`, `(home).tsx`, `posts.$postId.tsx`, `users.service.spec.ts`, `app.component.spec.ts`, `Foo.stories.tsx`, `café.ts` and `fooBarBaz.ts`. Accepted: `user_card.ts`, `userCard.ts`, `utf8Decoder.ts`, `x86_64.ts`, `-utils.tsx`, `foo-bar.TSX` and every directory name (it never checks directories).
- **Caveat:** whether the dot was meant as a wildcard is not recorded (7.10). The docs describe the behaviour, not the reason.
- **For the post:** a regex rule's real grammar can differ from its description. This one is both looser than kebab-case (snake and one-hump names pass) and stricter (dotfiles, routes, two classifiers).
- **Text:** `scratchpad/filenames-lit/D/src/github/v6.1.2-lib_rules_filenames-match-regex.js`, `scratchpad/filenames-lit/D/src/github/v6.1.2-installed-lib_utils_parse-filename.js`, `scratchpad/filenames-lit/D/src/github/v6.1.2-docs_rules_filenames-match-regex.md`, `scratchpad/filenames-lit/D/check/runs/eslint-github.txt`, `scratchpad/filenames-lit/D/check/runs/eslint-github-ignoreexporting.txt`, `scratchpad/filenames-lit/D/check/table.md`

### 7.12 Biome's `useFilenamingConvention` (Victorien Elvinger, Biome 1.5.0, December 2023) allows camelCase, kebab-case, snake_case or the name of an export by default, is not recommended, defaults to severity info, and has no fix. VERIFIED (source at `@biomejs/biome@2.6.10` and `cli/v1.5.0`, PR #963, `biome explain`)

- **Citation:** Conaclos (Victorien Elvinger), _feat(lint/useFilenamingConvention): implement rule_, biomejs/biome #963, opened 29 Nov 2023, merged 22 Dec 2023, https://github.com/biomejs/biome/pull/963 ; `crates/biome_js_analyze/src/lint/style/use_filenaming_convention.rs` and `crates/biome_rule_options/src/use_filenaming_convention.rs` at `2bd04a25`, https://github.com/biomejs/biome/blob/2bd04a2562b4930613dfdf6e394454fb67619f7a/crates/biome_js_analyze/src/lint/style/use_filenaming_convention.rs ; promoted to `style` in #1978 (Mar 2024), https://github.com/biomejs/biome/pull/1978 ; `biome explain useFilenamingConvention` (2.6.10).
- **What it says:**
  - #963: four cases, all on by default, the fourth being "export: a special case that allows using the name of an export" "as the filename". "A filename can start with a dot `.`, be prefixed and suffixed with underscores." "Every extension must be in lowercase."
  - Rule metadata at 2.6.10: `version: "1.5.0"`, `recommended: false`, `severity: Severity::Information`, source `RuleSource::EslintUnicorn("filename-case").inspired()`. `biome explain`: "No fix available." and "Default severity: info".
  - Options: `strictCase` (default true; "forbids consecutive uppercase characters"), `requireAscii` (default true since 2.0, 7.13), `match` (since 2.0), `filenameCases` (camelCase, kebab-case, PascalCase, snake_case, export).
  - Extensions: "Extensions in lowercase are always allowed regardless of how `filenameCases` is set." Other extensions must be in an allowed case, so `bar.Test.ts`, `Foo.TSX` and `posts.$postId.tsx` fail with "The file extension should be in kebab-case." at Ultracite's settings.
  - Ignoring: "Biome ignore comments cannot be used" "because the rule applies on filenames not file contents." Overrides are the way to skip files.
  - Messages: "The filename should be in kebab-case." (or a list of cases); "The filename should be in ASCII because requireAscii is set to `true`."; "two consecutive uppercase characters are not allowed because `strictCase` is set to `true`."
  - Notes since 2.6.2: "A consistent filename style makes files easier to find." "It also avoids problems on file systems that ignore letter case." It lists names under "The filename could be renamed to one of the following names:" or says "Rename the file to match one of the allowed cases."
- **Caveat:** the notes came from PR #12353 (Netail, merged 14 Oct 2026), whose body says "Scanned & generated with AI and reviewed & adjusted by me." They are a rationale written for the diagnostic, not a source for the post's claims.
- **For the post:** Biome's rule is the only one of the three whose default accepts a file named after its export (`UserCard.tsx` exporting `UserCard`), and the only one with an explicit ASCII check (GitHub's regex rejects non-ASCII names only because they aren't in `[a-z0-9-]`).
- **Text:** `scratchpad/filenames-lit/D/src/gh/biome-pr-963.json`, `scratchpad/filenames-lit/D/src/biome/use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/src/biome/options_use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/check/biome-explain.txt`, `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/src/gh/biome-pr-12353.json`

### 7.13 Biome's `requireAscii` was off by default for over a year because turning it on was a breaking change; it came on in Biome 2.0, so `café.ts` passes unicorn and Oxlint and fails Biome. VERIFIED (PRs #1917 and #4945, source at `cli/v1.9.4` and `@biomejs/biome@2.0.0`, 2.0.0 changelog); My check (local run)

- **Citation:** Conaclos (Victorien Elvinger), PR #1917, merged 26 Feb 2024, https://github.com/biomejs/biome/pull/1917 ; PR #4945, merged 23 Jan 2025 into `next`, closing #1918, https://github.com/biomejs/biome/pull/4945 ; `packages/@biomejs/biome/CHANGELOG.md` at 2.6.10 (2.0.0 section); rule source at `fa93a147ab` (`cli/v1.9.4`) and `be9076b2c6` (`@biomejs/biome@2.0.0`).
- **What it says:**
  - #1917: "Enabling it by default is a good thing, but this is a breaking change." A major release "seems overkill for such a small change", so the default was turned off "and postpone the change to a future major release."
  - Source: `require_ascii: false` at 1.9.4, `require_ascii: true` at 2.0.0.
  - 2.0.0 changelog: "Prior to Biome 2.0, non-ASCII names were accepted by default. They are now rejected." Its example config sets `requireAscii: false` on `useFilenamingConvention` to opt out.
  - Note added in 2.6.2: "Non-ASCII characters in filenames can be handled differently" "by operating systems, file systems, and tools."
  - My check (local run): `café.ts` and `データ.ts` pass Oxlint and unicorn (non-ASCII letters are ignored or caseless), fail GitHub's regex, and fail Biome in both configurations with the ASCII message.
- **Caveat:** the changelog's main text is about `useNamingConvention`; the filename rule appears in its example config and in the source change.
- **For the post:** the one rule that addresses Unicode file names directly does it by banning them, and the others accept them without comment.
- **Text:** `scratchpad/filenames-lit/D/src/gh/biome-pr-1917.json`, `scratchpad/filenames-lit/D/src/gh/biome-pr-4945.json`, `scratchpad/filenames-lit/D/src/biome/v1.9.4-use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/src/biome/v2.0.0-use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/src/biome/CHANGELOG-2.6.10.md`, `scratchpad/filenames-lit/D/src/biome/use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/check/table.md`

### 7.14 Biome added route syntax one framework at a time (2024–2025): `+` for SvelteKit, brackets and parentheses for Next.js-style routes, `$` for TanStack; it still fails TanStack's flat route names, bare `$.tsx`, `-` prefixes and optional parameters, and it skips the case check inside brackets. VERIFIED (source at 2.6.10, PRs #963, #3466, #3957, #8007, issue #3465); My check (local run)

- **Citation:** biomejs/biome PRs #2342 (`+`, merged 7 Apr 2024, title only), #3466 (dynamic routes, merged 20 Jul 2024, fixing #3465 from a discussion by minht11), #3957 (leading digits, 17 Sep 2024), #4321 (`match`, 17 Oct 2024, title only), #8007 (`$`, brandonmcconnell, merged 22 Nov 2025, in 2.3.8), https://github.com/biomejs/biome/pull/3466 , https://github.com/biomejs/biome/issues/3465 , https://github.com/biomejs/biome/pull/8007 ; rule source at 2.6.10; my runs.
- **What it says:**
  - #3465 (from minht11): "Many popular file based routers provide option to catch all routes." and "I think we should support it by default".
  - On #3466 Conaclos wrote: "All these syntaxes are so ugly to my eyes." and later planned "a configuration to customize the accepted patterns." That became `match` (#4321).
  - Source: a name starting with `(` or `[` is accepted if what is inside the brackets is ASCII letters, digits, `-` or `_`. The inside is never case-checked, so `[postId].tsx` passes even with `filenameCases: ["kebab-case"]`. A name starting with `.`, `+` or `$` has that character stripped; if nothing is left, the name fails, so `$.tsx` (TanStack's splat route) fails with no suggestion.
  - 2.3.8 changelog: "Biome now allows filenames starting with the dollar-sign (e.g. `$postId.tsx`) by default".
  - My check (local run): `posts.$postId.tsx`, `posts._index.tsx` and `posts_.$postId.edit.tsx` fail Biome on the extension check, because everything after the first dot is an extension. `-utils.tsx` and `{-$slug}.tsx` fail with no suggested name. With `match` set, "the previous exceptions will no longer be handled."
  - The docs name TanStack Start as the reason for `$`; TanStack's own docs use `posts.$postId.tsx` as their flat-route example.
- **Caveat:** PRs #2342 and #4321 were not opened in full. Ultracite's Biome tanstack and remix presets turn the rule off under `**/routes/**`, so these failures matter only outside that glob.
- **For the post:** each linter has grown its own partial grammar for route names, and none covers a whole router's syntax.
- **Text:** `scratchpad/filenames-lit/D/src/gh/biome-issue-3465.json`, `scratchpad/filenames-lit/D/src/gh/biome-pr-3466-comments.json`, `scratchpad/filenames-lit/D/src/gh/biome-prs-search.txt`, `scratchpad/filenames-lit/D/src/biome/use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/src/biome/CHANGELOG-2.6.10.md`, `scratchpad/filenames-lit/D/check/biome-explain.txt`, `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/src/tanstack/file-naming-conventions.md`

### 7.15 Rules that tie a file's name to its export or component take the opposite view to kebab-case: selaux's `match-exported`, Biome's default `export` case, `vue/match-component-file-name` and Biome's nursery `useVueMatchingComponentFileName`; unicorn declined to detect components at all. VERIFIED (sources and changelogs); My check (local run)

- **Citation:** selaux `lib/rules/match-exported.js` at `32fc70dd` (7.9); Biome rule source at 2.6.10 (the `export` case); eslint-plugin-vue 10.13.0 `match-component-file-name` (installed), docs https://eslint.vuejs.org/rules/match-component-file-name.html ; Biome changelog entry for #12137 (dyc3), https://github.com/biomejs/biome/pull/12137 ; unicorn #203 (7.4).
- **What it says:**
  - Biome's default `export` case: the file passes if any exported binding has the file's name. My check (local run): with Biome's defaults, `UserCard.tsx` exporting `UserCard`, `JSONParser.ts` exporting `JSONParser` and `useAuth.ts` exporting `useAuth` all pass; with Ultracite's `["kebab-case"]` all three fail, as they do in Oxlint and unicorn. GitHub's regex passes only `useAuth.ts`.
  - `vue/match-component-file-name`: message "Component name `{{name}}` should match file name `{{filename}}`." It has `hasSuggestions: true` and `fixable: null`. The suggestion is "Rename component to match file name." It edits the component's `name` string, not the file. By default it checks only `.jsx` files (`allowedExtensions` defaults to `["jsx"]`).
  - Biome #12137 added a nursery rule "which requires the name of a Vue component to match its file name."
  - unicorn: "The rule intentionally does not detect JSX syntax or React component exports." (7.3).
- **Caveat:** match-exported couldn't be run (7.9). The Vue rule was read, not run on a `.vue` file.
- **For the post:** the PascalCase-component convention has rule support of its own; it is a different design choice, not an absence of one.
- **Text:** `scratchpad/filenames-lit/D/src/filenames/lib_rules_match-exported.js`, `scratchpad/filenames-lit/D/src/biome/use_filenaming_convention.rs`, `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/src/vue/match-component-file-name.js`, `scratchpad/filenames-lit/D/check/eslint-vue-match-component-file-name-meta.txt`, `scratchpad/filenames-lit/D/src/biome/CHANGELOG-2.6.10.md`, `scratchpad/filenames-lit/D/src/unicorn/v80-docs-filename-case.md`

### 7.16 eslint-plugin-check-file takes a different approach: no default, a case or glob per file pattern, folder rules, Next.js route cases, and a way to require a file to be named after its folder; it has no fix either. VERIFIED (docs and source at `v3.3.2`); not run

- **Citation:** dukeluo, _eslint-plugin-check-file_ `v3.3.2` (`cdda7557`, 18 Jul 2026), https://github.com/dukeluo/eslint-plugin-check-file/blob/v3.3.2/docs/rules/filename-naming-convention.md ; README; repository metadata (616 stars on 6 Dec 2026).
- **What it says:**
  - "There are six basic naming conventions built into this rule," `CAMEL_CASE`, `PASCAL_CASE`, `SNAKE_CASE`, `KEBAB_CASE`, `SCREAMING_SNAKE_CASE` and `FLAT_CASE`, plus `NEXT_JS_PAGE_ROUTER_FILENAME_CASE` and `NEXT_JS_APP_ROUTER_CASE`. Each is a glob, such as `KEBAB_CASE = '+([a-z])*([a-z0-9])*(-+([a-z0-9]))'`, which requires a leading letter.
  - Rules are keyed by file globs, so only files a pattern selects are checked. `ignoreMiddleExtensions` checks only the base name of `babel.config.js` or `date.test.js`. `errorMessage` replaces the message.
  - "Prefined match syntax" can require "a file to be named the same as its parent folder", e.g. `{ '**/*/!(index).*': '<1>' }`, which passes `src/Portal/Portal.tsx`.
  - Other rules: `folder-naming-convention`, `folder-match-with-fex`, `filename-blocklist`, `no-index`. `meta.fixable` is `null`. The README links an Oxlint example.
- **Caveat:** not installed, so no local run. The star count is a snapshot.
- **For the post:** the alternative design: opt-in per pattern instead of one case for every file.
- **Text:** `scratchpad/filenames-lit/D/src/checkfile/docs_rules_filename-naming-convention.md`, `scratchpad/filenames-lit/D/src/checkfile/lib_constants_naming-convention.js`, `scratchpad/filenames-lit/D/src/checkfile/lib_rules_filename-naming-convention.js`, `scratchpad/filenames-lit/D/src/checkfile/README.md`, `scratchpad/filenames-lit/D/src/gh/checkfile-repo.json`

### 7.17 The five configurations disagree on 40 of 60 test paths; only 13 pass everywhere, and nine of those are plain file names. My check (local run)

- **Citation:** `scratchpad/filenames-lit/D/check/table.md` (full messages) and `scratchpad/filenames-lit/D/check/table-compact.md`; raw outputs in `scratchpad/filenames-lit/D/check/runs/`; configs in `scratchpad/filenames-lit/D/cases/` (`oxlint.json`, `eslint.unicorn.config.mjs`, `eslint.github.config.mjs`, `biome-default/biome.json`, `biome-ultracite/biome.json`). Versions in the header.
- **Method:** 60 paths, each file holding only a comment (export cases hold one export): 48 names in one folder, 3 export cases and 9 files in 8 directories. Columns: (a) Oxlint with only `unicorn/filename-case` on at defaults; (b) ESLint with unicorn's rule at defaults; (c) ESLint with GitHub's rule at defaults; (d) Biome with only `useFilenamingConvention` at defaults (level error); (e) the same with Ultracite's `filenameCases: ["kebab-case"]` and `requireAscii: true`.
- **What it says:**
  - Files reported: (a) 17 of 58 linted (Oxlint skipped the two `.TSX` files); (b) 27 of 60; (c) 36 of 60; (d) 19 of 60; (e) 28 of 60.
  - Names that pass everywhere: `user-card.tsx`, `foo.test.ts`, `vite.config.ts`, `index.d.ts`, `index.ts`, `rss.xml.ts`, `v8-utils.ts`, `404.tsx` and `2fa.ts`. Digits never cause a report on their own.
  - Acronyms: `JSONParser.ts`, `getHTTPResponse.ts` and `iOS.ts` become `json-parser.ts`, `get-http-response.ts` and `i-os.ts` in (a), (b) and (e). Biome's default reports the last two only for `strictCase`.
  - The compact table (→ shows the suggested name; ext means an extension-case report; dir means a directory report):

| File | (a) Oxlint | (b) unicorn | (c) github | (d) Biome default | (e) Biome Ultracite |
| --- | --- | --- | --- | --- | --- |
| `$.tsx` | ok | ok | fail | fail (no name) | fail (no name) |
| `$postId.tsx` | → `$post-id.tsx` | ok | fail | ok | → `$post-id.tsx` |
| `$slug.tsx` | ok | ok | fail | ok | ok |
| `(home).tsx` | ok | ok | fail | ok | ok |
| `+page.server.ts` | ok | ok | fail | ok | ok |
| `+page.ts` | ok | ok | fail | ok | ok |
| `-utils.tsx` | ok | → `utils.tsx` | ok | fail (no name) | fail (no name) |
| `.eslintrc.cjs` | ok | ok | fail | ok | ok |
| `2fa.ts` | ok | ok | ok | ok | ok |
| `404.tsx` | ok | ok | ok | ok | ok |
| `[...slug].tsx` | ok | ok | fail | ok | ok |
| `[[...slug]].tsx` | ok | ok | fail | ok | ok |
| `[postId].tsx` | → `[post-id].tsx` | → `[post-id].tsx` | fail | ok | ok |
| `[slug].tsx` | ok | ok | fail | ok | ok |
| `__root.tsx` | ok | ok | fail | ok | ok |
| `_app.tsx` | ok | ok | fail | ok | ok |
| `_index.tsx` | ok | ok | fail | ok | ok |
| `app.component.spec.ts` | ok | ok | fail | ok | ok |
| `bar.Test.ts` | ok | ok | fail | ext | ext |
| `café.ts` | ok | ok | fail | ASCII | ASCII |
| `foo-bar.TSX` | not linted | ext → `foo-bar.tsx` | ok | ext | ext |
| `Foo.stories.tsx` | → `foo.stories.tsx` | → `foo.stories.tsx` | fail | → `foo.stories.tsx` | → `foo.stories.tsx` |
| `foo.test.ts` | ok | ok | ok | ok | ok |
| `Foo.TSX` | not linted | → `foo.tsx` | fail | ext | ext |
| `fooBarBaz.ts` | → `foo-bar-baz.ts` | → `foo-bar-baz.ts` | fail | ok | → `foo-bar-baz.ts` |
| `getHTTPResponse.ts` | → `get-http-response.ts` | → `get-http-response.ts` | fail | strictCase | → `get-http-response.ts` |
| `index.d.ts` | ok | ok | ok | ok | ok |
| `index.ts` | ok | ok | ok | ok | ok |
| `Index.tsx` | ok | → `index.tsx` | fail | → `index.tsx` | → `index.tsx` |
| `iOS.ts` | → `i-os.ts` | → `i-os.ts` | fail | strictCase | → `i-os.ts` |
| `JSONParser.ts` | → `json-parser.ts` | → `json-parser.ts` | fail | → `json-parser.ts`, `jsonParser.ts`, `json_parser.ts` | → `json-parser.ts` |
| `MAX_SIZE.ts` | → `max-size.ts` | → `max-size.ts` | fail | → `max-size.ts`, `maxSize.ts`, `max_size.ts` | → `max-size.ts` |
| `posts.$postId.tsx` | ok | ok | fail | ext | ext |
| `posts._index.tsx` | ok | ok | fail | ext | ext |
| `posts_.$postId.edit.tsx` | ok | → `posts.$postId.edit.tsx` | fail | ext | ext |
| `rss.xml.ts` | ok | ok | ok | ok | ok |
| `trailing_.ts` | ok | → `trailing.ts` | fail | ok | ok |
| `user-card.tsx` | ok | ok | ok | ok | ok |
| `user_card.ts` | → `user-card.ts` | → `user-card.ts` | ok | ok | → `user-card.ts` |
| `userCard.ts` | → `user-card.ts` | → `user-card.ts` | ok | ok | → `user-card.ts` |
| `UserCard.tsx` | → `user-card.tsx` | → `user-card.tsx` | fail | → `user-card.tsx`, `userCard.tsx`, `user_card.tsx` | → `user-card.tsx` |
| `users.service.spec.ts` | ok | ok | fail | ok | ok |
| `utf8Decoder.ts` | → `utf8-decoder.ts` | → `utf8-decoder.ts` | ok | ok | → `utf8-decoder.ts` |
| `v8-utils.ts` | ok | ok | ok | ok | ok |
| `vite.config.ts` | ok | ok | ok | ok | ok |
| `x86_64.ts` | → `x86-64.ts` | → `x86-64.ts` | ok | ok | → `x86-64.ts` |
| `{-$slug}.tsx` | ok | → `{$slug}.tsx` | fail | fail (no name) | fail (no name) |
| `データ.ts` | ok | ok | fail | ASCII | ASCII |
| `dir-names/$lang/button.ts` | ok | ok | ok | ok | ok |
| `dir-names/(group)/button.ts` | ok | ok | ok | ok | ok |
| `dir-names/[slug]/button.ts` | ok | ok | ok | ok | ok |
| `dir-names/__mocks__/fs.ts` | ok | dir → `__mocks` | ok | ok | ok |
| `dir-names/__tests__/button.test.ts` | ok | dir → `__tests` | ok | ok | ok |
| `dir-names/Components/button.ts` | ok | dir → `components` | ok | ok | ok |
| `dir-names/Components/UserCard.tsx` | → `user-card.tsx` | dir → `components` | fail | → `user-card.tsx`, `userCard.tsx`, `user_card.tsx` | → `user-card.tsx` |
| `dir-names/kebab-dir/button.ts` | ok | ok | ok | ok | ok |
| `dir-names/my_utils/button.ts` | ok | dir → `my-utils` | ok | ok | ok |
| `export-names/JSONParser.ts` | → `json-parser.ts` | → `json-parser.ts` | fail | ok | → `json-parser.ts` |
| `export-names/useAuth.ts` | → `use-auth.ts` | → `use-auth.ts` | ok | ok | → `use-auth.ts` |
| `export-names/UserCard.tsx` | → `user-card.tsx` | → `user-card.tsx` | fail | ok | → `user-card.tsx` |

- **Caveat:** an illustration on hand-picked names, not a rate. Biome's (d) column runs at level error rather than its default info. Configuration (b) has no route-file override; Ultracite's presets add some (Notes on Ultracite's presets).
- **For the post:** one table shows that kebab-case is three different grammars. Rows worth quoting: `$postId.tsx`, `Index.tsx`, `posts.$postId.tsx`, `{-$slug}.tsx`, `café.ts` and `__tests__/`.
- **Text:** `scratchpad/filenames-lit/D/check/table.md`, `scratchpad/filenames-lit/D/check/table-compact.md`, `scratchpad/filenames-lit/D/check/runs/a-oxlint-default.json.txt`, `scratchpad/filenames-lit/D/check/runs/eslint-unicorn.txt`, `scratchpad/filenames-lit/D/check/runs/eslint-github.txt`, `scratchpad/filenames-lit/D/check/runs/biome-default.txt`, `scratchpad/filenames-lit/D/check/runs/biome-ultracite.txt`

### 7.18 None of the rules has a fix or a suggestion, and every fix mode in all three linters left all 60 paths untouched; ESLint's fixer API can only edit text inside a file. VERIFIED (rule metadata, `biome explain`, `oxlint --rules`, ESLint `rule-fixer.js` at 10.16.0); My check (local run)

- **Citation:** `scratchpad/filenames-lit/D/check/fix-attempts.txt`; `scratchpad/filenames-lit/D/check/eslint-rule-meta.txt`; `scratchpad/filenames-lit/D/check/biome-explain.txt`; `scratchpad/filenames-lit/D/check/oxlint-rules-filename.txt`; ESLint `lib/linter/rule-fixer.js` (installed 10.16.0), https://github.com/eslint/eslint/blob/v10.16.0/lib/linter/rule-fixer.js
- **Method:** copies of the case folders, a SHA-1 of every file and its path before and after: `oxlint --fix --fix-suggestions --fix-dangerously`, `eslint --fix` with each plugin, `biome lint --write --unsafe` with each config.
- **What it says:**
  - All five runs: "NO CHANGE (same names, same contents)". The ESLint JSON output has 27 unicorn and 36 GitHub messages, with 0 fixes and 0 suggestions.
  - unicorn and GitHub: no `fixable`, no `hasSuggestions`. Biome: "No fix available." Oxlint: `"fix": "none"`.
  - ESLint's fixer is described as "Creates code fixing commands for rules." Every method (`insertTextAfter`, `replaceText`, `remove` and their range forms) edits a range of the file's text. A fix can't rename the file.
  - The one related rule with a suggestion, `vue/match-component-file-name`, changes the component name in the code to match the file (7.15).
- **Caveat:** a rule could in principle rename files as a side effect outside the fixer API; none of these do.
- **For the post:** the fix is always a rename done by a person or an agent, plus every import that points at the old path. The linter only names the target.
- **Text:** `scratchpad/filenames-lit/D/check/fix-attempts.txt`, `scratchpad/filenames-lit/D/check/eslint-rule-meta.txt`, `scratchpad/filenames-lit/D/check/biome-explain.txt`, `scratchpad/filenames-lit/D/check/oxlint-rules-filename.txt`, `scratchpad/filenames-lit/D/src/eslint/v10.16.0-rule-fixer.js`

---

## 8. Bugs and costs

What goes wrong when two spellings of one path meet: git on case-insensitive volumes, builds that pass locally and fail on Linux, duplicated modules, mocks, TypeScript, CODEOWNERS; then what the three rules' trackers and shared configs show, and what renames cost.

### 8.1 On a case-insensitive volume, git records a case-only rename made with plain `mv` as no change at all; `git mv` records it, and turning `core.ignoreCase` off leaves two tracked paths that collide on clone. VERIFIED (git-config docs at `v2.56.1`); My check (local run)

- **Citation:** Git project, _git-config_, `core.ignoreCase` (git/git `Documentation/config/core.adoc` at `v2.56.1`), https://git-scm.com/docs/git-config#Documentation/git-config.txt-coreignoreCase ; local run in `scratchpad/filenames-lit/E/cases/gitcase`
- **What it says:**
  - Docs: "Internal variable which enables various workarounds to enable Git to work better" "on filesystems that are not case sensitive, like APFS, HFS+, FAT, NTFS". For example, "if a directory listing finds 'makefile' when Git expects 'Makefile'," "Git will assume it is really the same file". git-clone and git-init probe the file system and set it. "Modifying this value may result in unexpected behavior."
  - My check, git 2.54.0 on APFS, `core.ignorecase` true: (1) `mv button.js Button.js; git add -A` leaves `git status` empty; the disk says `Button.js`, the index still says `button.js`. (2) `git mv button.js Button.js` records `R  button.js -> Button.js`. (3) Two plain renames through a temporary name record the rename. (4) With `core.ignorecase false`, a plain rename shows as `A  button.js` and the index holds both `Button.js` and `button.js`. (5) Cloning that commit on the same volume prints "warning: the following paths have collided (e.g. case-sensitive paths" and checks out one file.
- **Caveat:** One machine, one git version. The behaviour depends on `core.ignoreCase`, which clone sets from the volume.
- **For the post:** The core mechanism: the rename happens on disk and in the editor, but not in the commit, so the next machine with a case-sensitive file system sees the old name and the imports break.
- **Text:** `scratchpad/filenames-lit/E/src/docs/git-config-core-v2.56.1.adoc`, `scratchpad/filenames-lit/E/check/git-case-rename.txt`

### 8.2 `git mv` has accepted case-only renames without `--force` since 2014, but renames made outside git, in a file manager or an IDE, still go unrecorded; JetBrains shipped a workaround in IntelliJ IDEA in 2016. VERIFIED (git commit `baa37bf`, JetBrains blog); Vendor (JetBrains) for the blog

- **Citation:** David Turner, commit _mv: allow renaming to fix case on case insensitive filesystems_ (git/git `baa37bff9a845471754d3f47957d58a6ccc30058`, 8 May 2014; in tag v2.0.1, not v2.0.0, per the GitHub compare API), https://github.com/git/git/commit/baa37bff9a845471754d3f47957d58a6ccc30058 ; JetBrains, _How to Support Case-only Rename in Git_ (IntelliJ IDEA blog, June 2016), https://blog.jetbrains.com/idea/2016/06/how-to-support-case-only-rename-in-git/
- **What it says:**
  - Commit: `git mv hello.txt Hello.txt` on a case-insensitive file system "always triggers 'destination already exists' error" and needed `--force`; the fix: "Detect this case and allow it without requiring '--force'."
  - JetBrains: on Windows or Mac, some Git commands treat a case change as a change, "while others won’t", because "the index and the repository still contain the old name." IntelliJ IDEA 2016.2 EAP renames with "git mv --force Myclass.java MyClass.java to perform a case-only rename." A rename made outside the IDE without `git mv -f` leaves the user "still doomed".
- **Caveat:** The blog is from 2016 and is about one IDE. Editors that rename through the file system rather than git still hit 8.1 (see 8.7).
- **For the post:** The safe command has existed for over a decade; the trouble is that people and tools rename files without it.
- **Text:** `scratchpad/filenames-lit/E/src/gh/git-commit-baa37bff.json`, `scratchpad/filenames-lit/E/text/jetbrains-case-only-rename-2016.txt`

### 8.3 An Astro site built on Windows failed on Netlify because git never pushed the file's case change. ANECDOTAL (withastro/astro #2175)

- **Citation:** withastro/astro issue #2175 _Build fails in Netlify, works in local_ (9 Dec 2021), https://github.com/withastro/astro/issues/2175
- **What it says:**
  - The build failed with `Failed to resolve import "../layouts/Main.astro"` on Netlify while working on Windows 10.
  - The reporter's resolution when closing: "`git` was not pushing the case changes of the files". A later commenter: "This bug report just saved my build."
- **Caveat:** A single report; no maintainer reply.
- **For the post:** The textbook sequence: rename locally, nothing recorded, Linux CI fails on an import.
- **Text:** `scratchpad/filenames-lit/E/src/gh/withastro_astro-2175.json`, `scratchpad/filenames-lit/E/src/gh/withastro_astro-2175-comments.json`

### 8.4 An Astro maintainer explained a Netlify failure as file-name casing that works on Windows and fails on Linux CI. ANECDOTAL (withastro/astro #7389)

- **Citation:** withastro/astro issue #7389 (14 Jun 2023, closed not planned), https://github.com/withastro/astro/issues/7389
- **What it says:**
  - The deploy failed with `Cannot find module '@/layouts/BaseLayout.astro'`.
  - bluwy (MEMBER): "Your file name casing is incorrect" and "It works for you locally because Windows has a case-insensitive file system," "whereas most CI pipelines using Linux is case-sensitive."
- **Caveat:** A single report.
- **For the post:** A maintainer's one-line explanation of the failure that file-name rules aim to prevent.
- **Text:** `scratchpad/filenames-lit/E/src/gh/withastro_astro-7389-comments.json`

### 8.5 A shadcn/ui user's Docker build failed while the same code worked locally and on Vercel; the fix was a `git mv` to the kebab-case name. ANECDOTAL (shadcn-ui/ui #5450)

- **Citation:** shadcn-ui/ui issue #5450 (19 Oct 2024, open, 10 comments), https://github.com/shadcn-ui/ui/issues/5450
- **What it says:**
  - t-mdo, 11 Feb 2025: "For me, the problem was macos lack of case sensitivity." The files had been committed under their original names; the fix was `git mv MyComponent.tsx my-component.tsx`.
- **Caveat:** A single comment in an open issue with several unrelated causes in the thread.
- **For the post:** Shows the failure in a Docker build (Linux) after a local macOS build passed.
- **Text:** `scratchpad/filenames-lit/E/src/gh/shadcn-ui_ui-5450-comments.json`

### 8.6 A 409-file kebab-case migration PR was recorded on disk but not in git for 54 renames on Windows, which broke fresh checkouts until a second PR renamed them through a temporary name. ANECDOTAL (NoEducation/warriors-and-cavalry #26 and #28)

- **Citation:** NoEducation/warriors-and-cavalry PR #26 _Every TypeScript file is named in kebab-case, and a test keeps it that way_ (merged 4 Dec 2026, 409 files) and PR #28 _Fresh checkouts build and pass tests again: git tracks the kebab-case file names_ (merged 5 Dec 2026), https://github.com/NoEducation/warriors-and-cavalry/pull/26 ; https://github.com/NoEducation/warriors-and-cavalry/pull/28
- **What it says:**
  - PR #28: PR #26 renamed every file in `game-engine/` to kebab-case "but only on disk." With `core.ignorecase = true` git "never recorded the rename:" `main` "still tracks 54 PascalCase names while every import already uses the kebab-case one."
  - Effects: `npm run build` stopped with TS1261 and a file-name test failed; "On Linux the imports would not resolve at all."
  - The fix renamed each file in two steps (`git mv Name.ts name.ts.tmp`, then `git mv name.ts.tmp name.ts`): 54 renames, 0 lines changed.
- **Caveat:** A tiny new repo (0 stars). PR #28 says "a single `git mv` that changes only letter case may go unrecorded," which my check (8.1) contradicts for git 2.54; the lost renames fit a plain file-system rename better. Whether an agent wrote the PRs isn't stated.
- **For the post:** A current, complete example of a case-only migration, its silent failure, and the two-step rename used to repair it, from the week before this research.
- **Text:** `scratchpad/filenames-lit/E/src/gh/pr-NoEducation_warriors-and-cavalry-28.json`

### 8.7 VS Code's Git integration doesn't see case-only renames made in the editor, and its tracker advises `git mv`. ANECDOTAL (microsoft/vscode #301054, #123934); Vendor (Microsoft)

- **Citation:** microsoft/vscode issue #301054 (12 Mar 2026, closed as duplicate of #94307), https://github.com/microsoft/vscode/issues/301054 ; issue #123934 (15 May 2021, open), https://github.com/microsoft/vscode/issues/123934
- **What it says:**
  - #301054, on macOS: "Renaming files that only differ in letter casing (e.g. SetUp vs Setup)" "does not register a file change for git".
  - #123934 (Git panel mislabels case renames) carries the note "Make sure to use `git mv`." "If `mv` was used instead, neither Git nor VS Code detect the move".
- **Caveat:** Reports by users; the duplicate target wasn't read.
- **For the post:** The most used editor's rename command produces the unrecorded rename from 8.1.
- **Text:** `scratchpad/filenames-lit/E/src/gh/microsoft_vscode-301054.json`, `scratchpad/filenames-lit/E/src/gh/microsoft_vscode-123934.json`

### 8.8 After a case-only rename in VS Code, Oxlint's language server kept reporting `filename-case` on the old name; Oxc's fix was a notice to restart the editor. VERIFIED (oxc-project/oxc #12404 and PR #13557); Vendor (VoidZero)

- **Citation:** oxc-project/oxc issue #12404 _linter: unicorn/filename-case doesn't register changing case on windows_ (20 Jul 2025), https://github.com/oxc-project/oxc/issues/12404 ; PR #13557 _fix(editor): add notice for a possible restart when fixing `filename-case`_ (merged 11 Sep 2025), https://github.com/oxc-project/oxc/pull/13557
- **What it says:**
  - Renaming `Ticket.ts` to `ticket.ts` on Windows left the diagnostic in place. Sysix (MEMBER): "This is a problem with VSCode and how they handle case-insensitive file systems" and later "Every language server sees the problem on VSCode side."
  - PR #13557: "VSCode does not send the new filename case, when only renaming the file."
- **Caveat:** Editor and language-server behaviour; the CLI isn't affected.
- **For the post:** Fixing the rule's own diagnostic by renaming can leave the diagnostic showing, which matters for agents that re-read editor diagnostics.
- **Text:** `scratchpad/filenames-lit/E/src/gh/oxc-project_oxc-12404-comments.json`, `scratchpad/filenames-lit/E/src/gh/oxc-project_oxc-13557.json`

### 8.9 webpack warns when two module paths differ only in case, and Create React App added a plugin because a mistyped case broke its file watcher. VERIFIED (webpack source at `v5.113.0`, CRA config at `6254386`); ANECDOTAL (CRA #240)

- **Citation:** webpack, `lib/errors/CaseSensitiveModulesWarning.js` and `lib/WarnCaseSensitiveModulesPlugin.js` (v5.113.0), https://github.com/webpack/webpack/blob/v5.113.0/lib/errors/CaseSensitiveModulesWarning.js ; create-react-app `packages/react-scripts/config/webpack.config.js` at `6254386531d263688ccfa542d0e628fbc0de0b28`, https://github.com/facebook/create-react-app/blob/6254386531d263688ccfa542d0e628fbc0de0b28/packages/react-scripts/config/webpack.config.js ; create-react-app issue #240 _Inconsistent filename casing breaks the watcher_ (27 Jul 2016; the repo now lives at react/create-react-app), https://github.com/react/create-react-app/issues/240
- **What it says:**
  - webpack: "There are multiple modules with names that only differ in casing." "This can lead to unexpected behavior when compiling on a filesystem with other case-semantic." "Use equal casing." The plugin lowercases module identifiers to find the pairs.
  - CRA's dev config: "Watcher doesn't work well if you mistype casing in a path so we use" "a plugin that prints an error when you attempt to do this." (`CaseSensitivePathsPlugin`, dev only).
  - In #240, gaearon: "I’ve seen this trip the watcher." "That’s our fault. We should warn/err in such cases" and "It’s weird that webpack tolerates it."
- **Caveat:** CRA is deprecated; the config is a pinned historical file.
- **For the post:** Bundlers had to build their own case checks because the file system won't catch a wrongly cased import; a lowercase-only convention removes the case to get wrong.
- **Text:** `scratchpad/filenames-lit/E/src/docs/webpack-CaseSensitiveModulesWarning-v5.113.0.js`, `scratchpad/filenames-lit/E/src/docs/cra-webpack.config-6254386531d263688ccfa542d0e628fbc0de0b28.js`, `scratchpad/filenames-lit/E/src/gh/facebook_create-react-app-240-comments.json`

### 8.10 Vite has had an open issue since October 2020 asking for a warning on wrongly cased imports; users report losing hours to a day to it. ANECDOTAL (vitejs/vite #964); Vendor (VoidZero)

- **Citation:** vitejs/vite issue #964 _Warning for case-insensitive systems_ (26 Oct 2020, open, 17 comments), https://github.com/vitejs/vite/issues/964
- **What it says:**
  - The report: a folder imported as `Views` and `views`. haoqunjiang (MEMBER): "By default, the filesystem used by macOS is case-insensitive though case-preserving." The comment notes Vue CLI used case-sensitive-paths-webpack-plugin.
  - Users: "Spent 4 hours struggling with this breaking hot module reloading." "I wasted an entire day trying to fix a bug" "Spent a day trying to work out why `vite build` was failing" "in one of our pipelines and not locally". Another hit a "504 Outdated Optimize Dep" from importing `React` and `react`.
- **Caveat:** Self-reported time; the issue body contained credentials posted publicly, which I redacted in the saved copy.
- **For the post:** The cost in developer time, in users' own words, and the fact that the most used bundler still doesn't warn.
- **Text:** `scratchpad/filenames-lit/E/src/gh/vitejs_vite-964.json`, `scratchpad/filenames-lit/E/src/gh/vitejs_vite-964-comments.json`

### 8.11 Importing one file through two spellings of its path makes Vite load it twice, so a class has two identities and `instanceof` fails. ANECDOTAL (vitejs/vite #7479); Vendor (VoidZero)

- **Citation:** vitejs/vite issue #7479 (26 Mar 2022, closed as duplicate of #964), https://github.com/vitejs/vite/issues/7479
- **What it says:**
  - Importing `./math/Sample` and `./Math/Sample` gives two classes: `console.log(S1 === S2); // false`. The reporter: "the `Sample` class gets doubly resolved", leading to a "failing `instanceof` check".
- **Caveat:** A single report, closed as a duplicate.
- **For the post:** The duplicate-module failure: no error, just two copies of module state.
- **Text:** `scratchpad/filenames-lit/E/src/gh/vitejs_vite-7479.json`

### 8.12 Vite 5.1 made wrongly cased imports fail on Windows as a side effect of caching file checks; one maintainer pointed out they fail on Linux CI anyway, and another called it a feature. ANECDOTAL (vitejs/vite #16038); Vendor (VoidZero)

- **Citation:** vitejs/vite issue #16038 (26 Feb 2024, closed not planned), https://github.com/vitejs/vite/issues/16038
- **What it says:**
  - bluwy (MEMBER): "`server.fs.cachedChecks` is now enabled by default in 5.1" and otherwise "your project will work in Windows/MacOS for example, but won't work on Linux," "which is common on CI."
  - patak-cat: "I would consider this a feature to be honest."
- **Caveat:** Vite's defaults have changed since; I didn't check whether `cachedChecks` is still on by default.
- **For the post:** A maintainer stating the case for failing early: a case mismatch that works locally will fail on Linux CI.
- **Text:** `scratchpad/filenames-lit/E/src/gh/vitejs_vite-16038-comments.json`

### 8.13 React Spectrum's build generated `fonts.mjs` and `Fonts.mjs`, which overwrote each other on macOS. ANECDOTAL (adobe/react-spectrum PR #8613)

- **Citation:** adobe/react-spectrum PR #8613 (23 Jul 2025, by devongovett), https://github.com/adobe/react-spectrum/pull/8613
- **What it says:**
  - The PR fixes "two files with the same name but different case being generated in the build". "Because macOS has a case-insensitive file system these overwrote each other."
- **Caveat:** A build-output bug in one project.
- **For the post:** Case-only twins break generated output too, not just source.
- **Text:** `scratchpad/filenames-lit/E/src/gh/adobe_react-spectrum-8613.json`

### 8.14 Storybook's dev server can race and corrupt files when two story files differ only in case, as `Button.stories.tsx` and `button.stories.tsx` in different folders do. ANECDOTAL (storybookjs/storybook #32112)

- **Citation:** storybookjs/storybook issue #32112 (23 Jul 2025, open, filed by a MEMBER), https://github.com/storybookjs/storybook/issues/32112
- **What it says:**
  - webpack-dev-middleware's warning: "Prevent writing to file that only differs in casing or query string" and "This will lead to a race-condition and corrupted files on case-insensitive file systems."
- **Caveat:** Open; the trigger is generated output names derived from story file names.
- **For the post:** Two files in different folders whose names differ only in case can still collide once a tool flattens them into one output directory.
- **Text:** `scratchpad/filenames-lit/E/src/gh/storybookjs_storybook-32112.json`

### 8.15 Path casing from outside the project can trigger the same bugs: a Next.js user on Windows got webpack's case warning from `desktop` vs `Desktop` in the working directory, and Astro lost styles when the drive letter's case differed. ANECDOTAL (vercel/next.js #10739; withastro/astro #14013 and PRs); Vendor (Vercel) for Next.js

- **Citation:** vercel/next.js issue #10739 _There are multiple modules with names that only differ in casing._ (28 Feb 2020, 19 comments), https://github.com/vercel/next.js/issues/10739 ; withastro/astro issue #14013 (25 Jun 2025, closed 3 Jun 2026), https://github.com/withastro/astro/issues/14013 ; unmerged PRs #16293 and #16254, https://github.com/withastro/astro/pull/16293
- **What it says:**
  - Next.js #10739: commenters fixed the warning by `cd`-ing into the project with the right case (`desktop` to `Desktop`); the only maintainer activity was a request for a reproduction.
  - Astro PR #16293: "different casing creates different keys for the same file."
- **Caveat:** These aren't file-name convention bugs; a lowercase rule wouldn't prevent them.
- **For the post:** A limit: file-name rules can't cover case problems that come from the path above the project.
- **Text:** `scratchpad/filenames-lit/E/src/gh/vercel_next.js-10739.json`, `scratchpad/filenames-lit/E/src/gh/vercel_next.js-10739-comments.json`, `scratchpad/filenames-lit/E/src/gh/withastro_astro-pr-16293.json`

### 8.16 In Jest 29 a wrongly cased `jest.mock` path silently loaded the real module on macOS; Jest 30 made the match case-sensitive, which broke tests that had worked. ANECDOTAL (jestjs/jest #6544, #15847, PR #15849)

- **Citation:** jestjs/jest issue #6544 (25 Jun 2018, closed 27 Mar 2022), https://github.com/jestjs/jest/issues/6544 ; issue #15847 (2 Oct 2025), https://github.com/jestjs/jest/issues/15847 ; PR #15849 (docs, merged 10 Oct 2025), https://github.com/jestjs/jest/pull/15849
- **What it says:**
  - #6544: thymikee: "For now I'd advise using a linter to catch such bugs." SimenB (MEMBER): "They won't detect `jest.mock` having the wrong casing". jeysal: the default resolver "does not care if the case is correct on case-insensitive file systems".
  - #15847: a mock that "works in v29 but fails in v30", with "Matcher error: received value must be a mock or spy function". PR #15849 documents the change, made in `30.0.0-beta.6`.
- **Caveat:** Single reports; the Jest 30 change fixes the silent case and creates a migration cost.
- **For the post:** Case mismatches reach test mocks too, where a wrong case can mean a test that passes against the real module; lint rules on file names don't check `jest.mock` strings.
- **Text:** `scratchpad/filenames-lit/E/src/gh/jestjs_jest-6544-comments.json`, `scratchpad/filenames-lit/E/src/gh/jestjs_jest-15847.json`, `scratchpad/filenames-lit/E/src/gh/jestjs_jest-15849.json`

### 8.17 TypeScript reports a wrongly cased import on a case-insensitive volume by default (TS1149), but silently drops `Brand.tsx` from a program that also has `brand.ts`. My check (local run, TypeScript 6.0.3); ANECDOTAL (microsoft/TypeScript #64098); Vendor (Microsoft)

- **Citation:** local runs in `scratchpad/filenames-lit/E/cases/tscase` and `cases/tsdrop`; microsoft/TypeScript issue #64098 (30 Aug 2026, open), https://github.com/microsoft/TypeScript/issues/64098
- **What it says:**
  - My check 1: `src/Button.ts` imported as `./button`, with `forceConsistentCasingInFileNames` unset: `tsc` fails with TS1149, "differs from already included file name" "only in casing." Exit code 2.
  - #64098: "tsconfig `include` silently drops `Foo.tsx` when `foo.ts` exists," on macOS and Windows; the file "is dropped from the program with no diagnostic at all".
  - My check 2: `src/brand.ts` plus `src/Brand.tsx` with a deliberate type error: `tsc --showConfig` lists only `./src/brand.ts`, and `tsc` exits 0.
- **Caveat:** Two hand-made cases on one machine. The issue says it reproduces on 6.0.3 and 7.0.2; I ran 6.0.3 only.
- **For the post:** The type checker catches the common mistake but has its own blind spot for case-only twins, and a single-case rule makes both impossible.
- **Text:** `scratchpad/filenames-lit/E/check/ts-import-case-mismatch.txt`, `scratchpad/filenames-lit/E/check/ts-include-drops-case-twin.txt`, `scratchpad/filenames-lit/E/src/gh/microsoft_TypeScript-64098.json`

### 8.18 GitHub evaluates CODEOWNERS paths case-sensitively, and a kebab-case migration left a repo's CODEOWNERS entries pointing at files that no longer existed, silently dropping required reviews. VERIFIED (GitHub docs at github/docs `6507841`); ANECDOTAL (letta-ai/letta-code #3585); Vendor (GitHub)

- **Citation:** GitHub, _About code owners_ (github/docs at `65078419f0c9041fbb2540a2d561b490af7d558c`), https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners ; letta-ai/letta-code issue #3585 (31 Jul 2026, closed not planned 6 Dec 2026), https://github.com/letta-ai/letta-code/issues/3585
- **What it says:**
  - Docs: "CODEOWNERS paths are case sensitive," and "even systems that are case insensitive (for example, macOS) must use paths and files" "that are cased correctly in the CODEOWNERS file."
  - #3585: after the repo-wide kebab-case rename (the issue doesn't name the PR; 8.19's PR #2374 fits), `.github/CODEOWNERS` still listed `memoryFilesystem.ts` and `memoryGit.ts`. "CODEOWNERS silently ignores patterns that match no file." The bot that closed it: "Closing as stale during issue cleanup."
- **Caveat:** One report; I didn't check whether the file was fixed.
- **For the post:** A rename's cost reaches config that refers to paths as strings (CODEOWNERS, CI globs, docs links) where no import error will flag it.
- **Text:** `scratchpad/filenames-lit/E/src/docs/github-docs-about-code-owners-65078419f0c9041fbb2540a2d561b490af7d558c.md`, `scratchpad/filenames-lit/E/src/gh/letta-ai_letta-code-3585.json`, `scratchpad/filenames-lit/E/src/gh/letta-ai_letta-code-3585-comments.json`

### 8.19 Bulk kebab-case migrations in active repos touch hundreds of files: letta-code renamed 298 files and changed imports in 482 (622 files in all), and crawlee's 152-file rename hit a case twin. ANECDOTAL (PRs read in full)

- **Citation:** letta-ai/letta-code PR #2374 _refactor: rename all .ts files to kebab-case + enforce_ (merged 20 May 2026, 622 files, +1,815 −1,877), https://github.com/letta-ai/letta-code/pull/2374 ; apify/crawlee PR #4234 _chore: rename source and test files to kebab-case_ (merged 9 Oct 2026, 152 files, +209 −202), https://github.com/apify/crawlee/pull/4234 , and issue #3113, https://github.com/apify/crawlee/issues/3113 ; cfpb/design-system-react PR #485 (merged 10 Feb 2026, 151 files), https://github.com/cfpb/design-system-react/pull/485 ; genkit-ai/genkit PR #7293 (merged 23 Nov 2026, 46 files), https://github.com/genkit-ai/genkit/pull/7293
- **What it says:**
  - letta-code: "Renames 298 `.ts` files from camelCase/PascalCase to kebab-case" and "Updates all import paths (482 files affected)". The reason given: "agent file lookups no longer require guessing whether a file uses camelCase or PascalCase". `.tsx` stayed, since "PascalCase is the React component convention and should stay." A script enforces it in the pre-commit hook and CI.
  - crawlee #3113: "We now use kebab-case and snake_case, we should pick one and stick to it." The PR picked kebab-case, "which most of the source tree already uses," and enforced it with Oxlint's `unicorn/filename-case`. `test/core/base_http_client.test.ts` "collided with the existing `base-http-client.test.ts`;" and was renamed after what it tests.
  - cfpb #485's whole reason: "The linter prefers kebab-case". genkit #7293 renamed 41 `*_test.ts` files from "Google's internal `_test.ts` suffix" to `.test.ts`.
- **Method:** GitHub search for merged PRs with kebab-case rename titles (215 results across five queries, mostly small repos); I read the four from active projects.
- **Caveat:** Not a sample; follow-up breakage was found only for letta-code (8.18).
- **For the post:** Concrete sizes for what a rename costs, a collision that only a rename reveals, and one project naming agent file lookups as the reason.
- **Text:** `scratchpad/filenames-lit/E/src/gh/pr-letta-ai_letta-code-2374.json`, `scratchpad/filenames-lit/E/src/gh/pr-apify_crawlee-4234.json`, `scratchpad/filenames-lit/E/src/gh/apify_crawlee-3113.json`, `scratchpad/filenames-lit/E/src/gh/pr-cfpb_design-system-react-485.json`, `scratchpad/filenames-lit/E/src/gh/pr-genkit-ai_genkit-7293.json`, `scratchpad/filenames-lit/E/check/search/kebab-migration-prs.txt`

### 8.20 `unicorn/filename-case` was proposed in 2016 with camelCase as the default; the plugin's author switched it to kebab-case because most file systems ignore case. VERIFIED (sindresorhus/eslint-plugin-unicorn #5 read in full)

- **Citation:** sindresorhus/eslint-plugin-unicorn issue #5 _`filename-case` rule_ (15 Apr 2016, by jfmengels), https://github.com/sindresorhus/eslint-plugin-unicorn/issues/5
- **What it says:**
  - The proposal listed "`camelCase`: `fooBar.js` (default)".
  - sindresorhus (OWNER): "Is `camelCase` really the best default?" "Most filesystems are case-insensitive." "I would think `kebabCase` would be better."
  - jamestalmage: "You are coordinating two different systems:" "The possibly case insensitive file system, and the language spec for identifiers." And: "Dashed names are much more readable, almost as good as a space."
  - jfmengels, who preferred camelCase to match `require('./fooBar')`: "Ah yeah, forgot about OSX's case insensitivity..." "Ok, that makes good sense."
- **Caveat:** "Most filesystems" is an assertion in a comment; by count of installed systems it refers to macOS and Windows defaults.
- **For the post:** The origin of the default, in the maintainers' words: the case-insensitive file system, plus readability.
- **Text:** `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-5.json`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-5-comments.json`

### 8.21 Of 38 `filename-case` issues in unicorn's tracker, 15 ask for more cases, options or ignores and 13 report names users consider valid; React components and acronyms are the recurring cases, and unicorn chose docs over detecting React. VERIFIED (issue titles, and #203, #2141, #2310, #2741, rule docs at `v80.0.0`)

- **Citation:** GitHub search of sindresorhus/eslint-plugin-unicorn for `filename-case` in the title (6 Dec 2026): 70 items, 38 issues and 32 PRs, 0 open issues ; issues #203, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/203 ; #2141, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/2141 ; #2310, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/2310 ; #2741, https://github.com/sindresorhus/eslint-plugin-unicorn/issues/2741 ; rule docs at v80.0.0, https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v80.0.0/docs/rules/filename-case.md
- **What it says:**
  - My reading of the 38 titles: 15 ask for more cases, options or ignores (#203, #229, #262, #301, #341, #395, #475, #686, #1268, #1406, #1484, #2044, #2141, #2593, #3581); 13 report names the rule rejects that users consider valid (#25, #30, #37, #38, #79, #131, #430, #824, #1627, #2310, #2503, #2642, #2741); 7 are bugs in the rule's machinery; 3 are other.
  - React, #203 (2018, 16 +1), by sindresorhus: "The convention for React components is to use pascal case (`FooBar.js`)." Closed in 2026: "Decided just to do docs". The docs now say "The rule intentionally does not detect JSX syntax or React component exports."
  - Acronyms: fregante on #2141: "The problem with the non-strict version is that it allows eyesores like `XMLHttpRequest`". sindresorhus on #2741: "The general convention in JS is to treat acronyms in names as whole words," "i.e. use `loadHttpUrl`, not `loadHTTPURL`". v66.0.0 (14 Jun 2026) still added acronyms in pascal case and a `camelCaseWithAcronyms` case.
  - mmkal on #2310: "changing the casing of a filename can be pretty disruptive," "especially since Windows and Git track casing of filepaths differently."
  - Route parameters: the docs say the rule "ignores path segments starting with `$`, as they are commonly used for route parameters."
- **Method:** Search with `gh api search/issues`; categories assigned by hand from titles.
- **Caveat:** Title-based categories are my judgement. Closed issues include those closed by the stale bot.
- **For the post:** The friction is predictable: component files, acronyms and router names, and the maintainers' answer is options and documentation rather than detection.
- **Text:** `scratchpad/filenames-lit/E/src/gh/search-unicorn-rule-issues.jsonl`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-203.json`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-203-comments.json`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-2141-comments.json`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-2310.json`, `scratchpad/filenames-lit/E/src/gh/sindresorhus_eslint-plugin-unicorn-2741-comments.json`, `scratchpad/filenames-lit/E/src/docs/unicorn-filename-case-v80.0.0.md`, `scratchpad/filenames-lit/E/check/rule-issue-classification.txt`

### 8.22 Since unicorn v65.0.0 (June 2026), `filename-case` checks directory names by default, listed as an improvement rather than a breaking change; Oxlint's port and Biome check file names only. VERIFIED (release notes, rule docs, Oxc #23248); My check (local run)

- **Citation:** eslint-plugin-unicorn release v65.0.0 (7 Jun 2026), https://github.com/sindresorhus/eslint-plugin-unicorn/releases/tag/v65.0.0 ; v75.0.0 (16 Sep 2026), https://github.com/sindresorhus/eslint-plugin-unicorn/releases/tag/v75.0.0 ; rule docs at v80.0.0 ; oxc-project/oxc issue #23248 (10 Jun 2026, open), https://github.com/oxc-project/oxc/issues/23248 ; local run in `scratchpad/filenames-lit/E/cases/dircheck`
- **What it says:**
  - v65.0.0, under Improvements: "`filename-case`: Check directories too (#3038)" and "`filename-case`: Allow `$`-prefixed filenames (#3012)". v75.0.0 added a `directoryRoots` option.
  - Docs: "Enforce a case style for filenames and directory names." "Consistent paths make files predictable to find and import, including on case-sensitive filesystems." "Set the `checkDirectories` option to `false` to only check filenames."
  - Oxc #23248, by Sysix (MEMBER): "We do not support this option".
  - My check on `src/UserProfile/avatar.js` and `src/user-card/Avatar.js`: ESLint 10.16.0 with unicorn 80.0.0 at default options reports the directory `UserProfile` and the file `Avatar.js`; Oxlint 1.96.0 and Biome 2.6.10 (kebab-case, `requireAscii`) report only `Avatar.js`.
- **Caveat:** One hand-made case. Directory checking can be turned off; I didn't measure how many directories in real projects it flags.
- **For the post:** The same rule name now checks more in ESLint than in Oxlint, and an upgrade whose release notes list the change as an improvement can turn every PascalCase folder into a required rename.
- **Text:** `scratchpad/filenames-lit/E/src/gh/unicorn-release-v65.0.0.json`, `scratchpad/filenames-lit/E/src/gh/unicorn-release-v75.0.0.json`, `scratchpad/filenames-lit/E/src/docs/unicorn-filename-case-v80.0.0.md`, `scratchpad/filenames-lit/E/src/gh/oxc-project_oxc-23248.json`, `scratchpad/filenames-lit/E/check/dircheck.txt`

### 8.23 `github/filenames-match-regex` defaults to a regex whose unescaped `.` accepts names it was meant to reject, such as `my-Button.js` and `user_profile.js`. VERIFIED (source and docs at `1209c80`, issues #578, #582); My check (local run); Vendor (GitHub)

- **Citation:** github/eslint-plugin-github `lib/rules/filenames-match-regex.js` and its doc at `1209c80a7134241cb486b51cd2fdf36167300706`, https://github.com/github/eslint-plugin-github/blob/1209c80a7134241cb486b51cd2fdf36167300706/lib/rules/filenames-match-regex.js ; PR #578 (25 Nov 2024), https://github.com/github/eslint-plugin-github/pull/578 ; issue #582 (2 Dec 2024), https://github.com/github/eslint-plugin-github/issues/582 ; local run in `scratchpad/filenames-lit/E/cases`
- **What it says:**
  - PR #578 vendored the rule into the plugin because "The filenames plugin is no longer maintained".
  - Source: "GitHub's default is kebab case or one hump camel case" with `const defaultRegexp = /^[a-z0-9-]+(.[a-z0-9-]+)?$/`, tested on the name without its extension. Docs: "with a default of kebab case or camelCase with one hump".
  - #582 asked whether the docs or the default were wrong; gracepark: "the default does not allow multiple humps in camelCase - just one."
  - My check (ESLint 10.16.0, plugin 6.1.2, default options): flagged `Button.js`, `fileNameRule.js`, `foo.test.e2e.js`, `user_profile_card.js`; passed `user-profile.js`, `fileName.js`, `my-Button.js`, `user_profile.js`, `foo.test.js`, `a$b.js`, `x[y.js`. The `.` matches any one character, which is why `my-Button` and `user_profile` pass and `fileName` counts as "one hump".
- **Caveat:** Hand-picked names. With a custom regex the problem goes away.
- **For the post:** The regex rule's default isn't the kebab-case check it looks like; the rule is only as strict as its regex.
- **Text:** `scratchpad/filenames-lit/E/src/gh/github_eslint-plugin-github-578.json`, `scratchpad/filenames-lit/E/src/docs/github-filenames-match-regex-1209c80a7134241cb486b51cd2fdf36167300706.js`, `scratchpad/filenames-lit/E/src/docs/github-filenames-match-regex-doc-1209c80a7134241cb486b51cd2fdf36167300706.md`, `scratchpad/filenames-lit/E/src/gh/github_eslint-plugin-github-582-comments.json`, `scratchpad/filenames-lit/E/check/github-regex-default.txt`

### 8.24 Biome's `useFilenamingConvention` is off in the recommended set; 6 of the 13 issues about it concern router file names, and its maintainers worried that framework exceptions make the rule useless. VERIFIED (Biome source at `2.6.10`, issues read in full)

- **Citation:** Biome, `use_filenaming_convention.rs` (biomejs/biome at `@biomejs/biome@2.6.10`), https://github.com/biomejs/biome/blob/%40biomejs/biome%402.6.10/crates/biome_js_analyze/src/lint/style/use_filenaming_convention.rs ; rule page https://biomejs.dev/linter/rules/use-filenaming-convention/ ; issues #2341, #3465, #3952, #4105, #9082, e.g. https://github.com/biomejs/biome/issues/4105
- **What it says:**
  - Source: `recommended: false`, `severity: Severity::Information`. The diagnostic note: "A consistent filename style makes files easier to find." "It also avoids problems on file systems that ignore letter case."
  - Tracker: 33 items with `useFilenamingConvention` in the title (14 issues, 19 PRs, 1 open); 13 issues are about this rule (#11028 is about another rule). Router file names: #2341 (SvelteKit `+page`), #3353 (`_404.tsx`), #3465 (`[...slug]`; "Many popular file based routers provide option to catch all routes."), #3952 (`[page_id]` and date prefixes), #4105 (Remix `$`), #9082 (TanStack Start `$.ts`).
  - #3952, Conaclos (MEMBER): "I think it is quite common to prefix filenames with timestamps or ISO dates," fixed in #3957.
  - #4105, Conaclos: "We have more and more exceptions to the rule." "Soon the rule will become useless..." ematipico (MEMBER): "if we keep adding exceptions, the rule doesn't have value anymore." and "Frameworks come and go, and they change their conventions," "and it's hard to keep up with them."
- **Caveat:** #3353 was classified from its title only. Counts as of 6 Dec 2026.
- **For the post:** The tension in one thread: every framework exception makes the rule usable and weakens it. Biome's own default is to leave it off.
- **Text:** `scratchpad/filenames-lit/E/src/docs/biome-use_filenaming_convention-2.6.10.rs`, `scratchpad/filenames-lit/E/src/gh/search-biome-rule-issues.jsonl`, `scratchpad/filenames-lit/E/src/gh/biomejs_biome-3465.json`, `scratchpad/filenames-lit/E/src/gh/biomejs_biome-3952-comments.json`, `scratchpad/filenames-lit/E/src/gh/biomejs_biome-4105-comments.json`

### 8.25 Oxlint's `filename-case` port has 7 issues in its tracker, one open (directory checking); most ask it to match the original rule's behaviour or options. VERIFIED (tracker search); Vendor (VoidZero)

- **Citation:** GitHub search of oxc-project/oxc for `filename-case` in the title (6 Dec 2026): 32 items, 7 issues and 25 PRs, 1 open issue (#23248) ; issue list in `check/rule-issue-classification.txt`
- **What it says:**
  - Issues: #6459 (behaviour differs from the original), #9765 (new options), #12276 (config category), #12404 (case change on Windows, 8.8), #21401 (ls-lint rules), #23248 (`checkDirectories`, open), #23250 (`ignore` as an array).
- **Caveat:** Titles only, except #12404 and #23248.
- **For the post:** Oxlint's port lags the original on options, which is why the two can disagree (8.22).
- **Text:** `scratchpad/filenames-lit/E/src/gh/search-oxc-rule-issues.jsonl`, `scratchpad/filenames-lit/E/check/rule-issue-classification.txt`

### 8.26 Of the widely used shared configs, XO and Vercel's archived style guide turn `filename-case` on, canonical uses its own file-name rules, and Airbnb, standard, neostandard, gts, antfu's default and Next.js's template enable no file-name rule. VERIFIED (configs read at pinned commits)

- **Citation:** xojs/eslint-config-xo at `cbc6c49a3c433c44aaa9125b852c315b866afda2` (`source/plugins-rules.js`, `source/json.js`, `source/markdown.js`), https://github.com/xojs/eslint-config-xo/blob/cbc6c49a3c433c44aaa9125b852c315b866afda2/source/json.js ; antfu/eslint-config at `bb2013690a517ea9b369d36d79a5708356326a64` (`src/configs/unicorn.ts`, `src/types.ts`) ; vercel/style-guide at `b56b657cc5feb57d13175a58eb78fc8f732b5002` (`eslint/rules/unicorn.js`) ; gajus/eslint-config-canonical at `03d391779fad022783ab7897feb846f3baa5efa0` (`src/configs/canonical.ts`) ; airbnb/javascript `8ed1924`, standard/eslint-config-standard `3dacfca`, neostandard/neostandard `4a7e7b7`, google/gts `bd623c0` ; Next.js `packages/eslint-config-next` and the create-next-app template at `0057522` ; create-vite `template-react-ts/.oxlintrc.json` at `c126c33`
- **What it says:**
  - XO spreads unicorn's recommended rules, so `filename-case` is on at the default kebab-case, and turns it off in two places. For JSON: "Tools and code often require the names of JSON files and their folders," (`locales/en-US.json`, `_locales/zh_CN/messages.json`, `Contents.json`). For Markdown: "GitHub requires names like `.github/pull_request_template.md` and `.github/ISSUE_TEMPLATE/`."
  - antfu's config picks its own unicorn rules unless `allRecommended` is set ("Include all rules recommended by `eslint-plugin-unicorn`, instead of only ones picked by Anthony."), and its list has no `filename-case`.
  - Vercel's style guide set `'unicorn/filename-case': ['error', { case: 'kebabCase' }]`; its README: "This repository has been archived and sunset."
  - canonical sets `'unicorn/filename-case': 0` and uses `canonical/filename-match-exported` (error) and `canonical/filename-match-regex` (warning, a regex that allows PascalCase and camelCase).
  - Airbnb, standard, neostandard and gts have no file-name rule (Airbnb's only file-name-adjacent rule is `react/jsx-filename-extension`). eslint-config-next and the template's ESLint config have none; the Biome template uses `recommended: true`, which leaves `useFilenamingConvention` off. create-vite's React template now ships an Oxlint config with only two rules.
- **Caveat:** Read from GitHub at pinned commits, not from npm tarballs. Popularity of each config wasn't measured.
- **For the post:** Turning file-name rules on is a minority choice among shared configs; the configs that do it carve out tool-required names.
- **Text:** `scratchpad/filenames-lit/E/src/configs/xojs_eslint-config-xo@cbc6c49a/source/json.js`, `scratchpad/filenames-lit/E/src/configs/xojs_eslint-config-xo@cbc6c49a/source/markdown.js`, `scratchpad/filenames-lit/E/src/configs/antfu_eslint-config@bb201369/src/types.ts`, `scratchpad/filenames-lit/E/src/configs/vercel_style-guide@b56b657c/README.md`, `scratchpad/filenames-lit/E/src/configs/canonical@03d39177/canonical.ts`

---

## 9. LLMs and agents

What agents are told about file names, what they can do about a rename, and what is known about the files they create. 9.1–9.4 are the vendors' docs, 9.5–9.7 what instruction files say, 9.8–9.11 data and research, 9.12–9.14 Ultracite's own setup and a local run, 9.15 cross-references.

### 9.1 Anthropic's Claude Code docs say nothing about file names; they say to put naming conventions in CLAUDE.md and to enforce must-follow rules with tools, and `acceptEdits` mode runs `mv` and `rm` without asking. ANECDOTAL (official docs, read 6 Dec 2026); Vendor (Anthropic)

- **Citation:** code.claude.com `/docs/en/best-practices.md`, `/docs/en/memory.md`, `/docs/en/how-claude-code-works.md`, `/docs/en/permission-modes.md`, `/docs/en/tools-reference.md`, `/docs/en/common-workflows.md`, `/docs/en/checkpointing.md`, e.g. https://code.claude.com/docs/en/permission-modes.md (unversioned, read 6 Dec 2026).
- **What it says:**
  - Grep of all seven pages for `file name`, `filename`, `rename`, `kebab`, `PascalCase`, `camelCase` and `naming`: no instruction about naming files. The hits are session names (`/rename`), a "rename across a few files" as an example of low-effort work, and a rules file named like `testing.md`.
  - CLAUDE.md should hold "build and test commands, coding standards, architectural decisions, naming conventions, and common workflows".
  - Checks: "the single most useful line in your CLAUDE.md is the command that runs it", with a linter listed as such a check. Must-follow rules: "If something has to happen every time, make it a hook," "a deny rule, or a managed setting." Of CLAUDE.md rules, "Claude will follow these almost every time."
  - Tools: file operations include "Read files, edit code, create new files, rename and reorganize"; there is no dedicated move or rename tool in the tools reference, so a rename goes through the shell. `acceptEdits` mode "auto-approves common filesystem Bash commands" (`mkdir`, `touch`, `rm`, `rmdir`, `mv`, `cp`, `sed`), and "auto-approval applies only to paths inside your working directory".
- **Caveat:** Unversioned docs that change often; vendor instructions written partly for models, read as data.
- **For the post:** Vendors leave file naming to the project's CLAUDE.md and its checks. And a rename is within reach of an agent in the default edit-accepting mode, so whether it renames is up to the prompt (9.12).
- **Text:** `scratchpad/filenames-lit/B/src/vendor/claude-code-best-practices.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-memory.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-how-claude-code-works.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-permission-modes.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-tools-reference.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-common-workflows.md`, `scratchpad/filenames-lit/B/src/vendor/claude-code-checkpointing.md`

### 9.2 OpenAI's AGENTS.md guide and the agents.md site say nothing about naming files; the agents.md sample tells agents to lint after moving files, and Codex's default sandbox lets them run local commands. ANECDOTAL (official docs, read 6 Dec 2026); Vendor (OpenAI)

- **Citation:** OpenAI, _Custom instructions with AGENTS.md_, https://developers.openai.com/codex/guides/agents-md (redirected with 308 to https://learn.chatgpt.com/docs/agent-configuration/agents-md); https://agents.md/ ; OpenAI, sandboxing docs, https://developers.openai.com/codex/concepts/sandboxing (redirected to https://learn.chatgpt.com/docs/sandboxing). Read 6 Dec 2026.
- **What it says:**
  - Neither AGENTS.md page has an instruction about file name case or renaming source files; the "filename" hits are about the instruction files themselves (fallback names, renaming an override).
  - OpenAI's example: "Run `npm run lint` before opening a pull request."
  - agents.md's sample file: "After moving files or changing imports, run" `pnpm lint --filter <project_name>` "to be sure ESLint and TypeScript rules still pass".
  - Codex sandbox: in `workspace-write` the agent can "edit within the workspace, and run routine local commands inside that boundary".
- **Caveat:** As 9.1.
- **For the post:** The one vendor-adjacent line that touches file moves treats them as something to lint after, not something to avoid.
- **Text:** `scratchpad/filenames-lit/B/text/vendor/openai-codex-agents-md.txt`, `scratchpad/filenames-lit/B/text/vendor/agents-md.txt`, `scratchpad/filenames-lit/B/text/vendor/openai-codex-sandboxing.txt`

### 9.3 Cursor's rules page, which now redirects to a Grok Build page, mentions naming only as "component naming conventions" and database columns. ANECDOTAL (official docs, read 6 Dec 2026); Vendor

- **Citation:** https://cursor.com/docs/rules answered `308` to https://docs.grok.com/build/agents-window/rules on 6 Dec 2026 (as did `/docs/context/rules`). The page still documents `.cursor/rules` `.mdc` files and calls the product Grok Build.
- **What it says:** Example rules: "Follow component naming conventions" and "Use snake_case for database columns". Nothing about file name case or renames.
- **Caveat:** The redirect itself is a fact worth one check before anything in the post depends on who publishes these docs; I didn't investigate the ownership change.
- **For the post:** Same pattern as 9.1–9.2: naming is left to project rules.
- **Text:** `scratchpad/filenames-lit/B/text/vendor/cursor-docs-rules.txt`

### 9.4 GitHub's Copilot docs give naming examples for identifiers only (PascalCase types, camelCase variables, snake_case in Python), never for files. ANECDOTAL (official docs, read 6 Dec 2026); Vendor (GitHub/Microsoft)

- **Citation:** GitHub Docs, _Adding repository custom instructions for GitHub Copilot_, https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions (redirected to the copilot-on-github path); _Customizing Copilot code review_, https://docs.github.com/en/copilot/tutorials/customize-code-review ; _About Copilot cloud agent_, https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent (redirected to /concepts/copilot-surfaces/copilot-on-github). Read 6 Dec 2026.
- **What it says:**
  - The code review tutorial's TypeScript example has "Use PascalCase for types, interfaces, and classes" and "Use camelCase for variables, functions, and methods"; the Python one uses snake_case and PascalCase for classes. No example says how to name files.
  - The instructions page's suggested prompt for generating instructions asks for build, test and "lint" steps and "the location of configuration files for linting".
  - The cloud agent can "run tests and linters in a cloud development environment".
- **For the post:** Even the largest vendor's templates treat naming as identifier style.
- **Text:** `scratchpad/filenames-lit/B/text/vendor/gh-copilot-customize-code-review.txt`, `scratchpad/filenames-lit/B/text/vendor/gh-copilot-repo-instructions.txt`, `scratchpad/filenames-lit/B/text/vendor/gh-copilot-about-coding-agent.txt`

### 9.5 In three instruction collections, few files state a file naming convention, and those that do split by ecosystem: kebab-case or PascalCase components in JavaScript, snake_case in Python, Dart, R and C++. My check (files at pinned commits, 6 Dec 2026); ANECDOTAL; Vendor (GitHub/Microsoft for awesome-copilot; Vercel)

- **Citation:** github/awesome-copilot at `18afc2af`, 908 files (all 196 `instructions/` files, all 226 `agents/` files, and the 486 `skills/*/SKILL.md` files); PatrickJS/awesome-cursorrules at `b044f956`, all 257 files under `rules/`; vercel-labs/agent-skills at `5a37a632`, all 211 Markdown files. Downloaded with unauthenticated `curl` from raw.githubusercontent.com at those SHAs.
- **Method:** A line-level regex for a file word (file, files, filename, file name, file naming) together with a case word (kebab, pascal, camel, snake, lowercase, hyphen, dash), then a second pass for directory lines and a third for `file naming` headings whose case is on later lines; every hit read by hand. Output in `check/collections-filename-lines.txt` and `check/collections-directory-lines.txt`.
- **What it found:**
  - **awesome-copilot:** 11 of 908 files state a case for file names (plus 4 false positives). 5 of the 11 are about naming Copilot's own customization files ("File naming convention: lowercase with hyphens"). The other 6 cover code: Next.js ("Use PascalCase for component files and exports (e.g., UserCard.tsx)."; "PascalCase for components, camelCase for utilities/hooks, kebab-case for static assets", kebab-case folders), Power Apps ("kebab-case for files, PascalCase for components"), NestJS (suffix patterns with kebab examples such as `create-user.dto.ts`, found by the heading pass), and snake_case for Dart, R and a C example; Clojure maps kebab namespaces to snake_case paths.
  - **awesome-cursorrules:** 20 of 257 files state a case for file names (1 more is a false positive): 7 kebab-case or "lowercase with dashes" (6 of them TypeScript, Angular, NestJS, VS Code extension or Svelte; 1 Laravel), 2 PascalCase (Vue: "filename matches component name in PascalCase"; TYPO3 PHP), 11 snake_case (Python, C++, Dart, R, Ruby, and one Chrome-extension file asking for `content_script.js`). Another 16 files state only directory case, 15 of them the copied line "Use lowercase with dashes for directories (e.g., components/auth-wizard)."
  - **agent-skills:** 0 of 211 files tell agents how to name a project's files. The repo's own AGENTS.md, for contributors, sets kebab-case skill directories and scripts (`kebab-case.sh or kebab-case.mjs`) and `SKILL.md` "Always uppercase, always this exact filename".
  - None of the files mentions `unicorn/filename-case`, `filenames-match-regex` or `useFilenamingConvention`, and none says what to do when a rename is needed.
- **Caveat:** Regex plus reading; a convention stated only through examples, with no case word, would be missed. Collections are not usage; instruction files are written for models and were read as data.
- **For the post:** The instructions agents are given most often say nothing about file names; where they do, JavaScript instructions lean kebab-case for files but keep PascalCase for components as the main competitor, which is the split the post describes.
- **Text:** `scratchpad/filenames-lit/B/check/collections-filename-lines.txt`, `scratchpad/filenames-lit/B/check/collections-directory-lines.txt`, `scratchpad/filenames-lit/B/src/collections/github_awesome-copilot/instructions/nextjs.instructions.md`, `scratchpad/filenames-lit/B/src/collections/github_awesome-copilot/instructions/power-apps-code-apps.instructions.md`, `scratchpad/filenames-lit/B/src/collections/github_awesome-copilot/instructions/instructions.instructions.md`, `scratchpad/filenames-lit/B/src/collections/PatrickJS_awesome-cursorrules/rules/vue-claude-stack.mdc`, `scratchpad/filenames-lit/B/src/collections/PatrickJS_awesome-cursorrules/rules/nextjs-react-tailwind-cursorrules-prompt-file.mdc`, `scratchpad/filenames-lit/B/src/collections/vercel-labs_agent-skills/AGENTS.md`, `scratchpad/filenames-lit/B/src/collections/github_awesome-copilot-SHA.txt`, `scratchpad/filenames-lit/B/src/collections/PatrickJS_awesome-cursorrules-SHA.txt`, `scratchpad/filenames-lit/B/src/collections/vercel-labs_agent-skills-SHA.txt`

### 9.6 Projects' own AGENTS.md and CLAUDE.md files cite `unicorn/filename-case` to tell agents the house case, mostly kebab-case but also PascalCase and camelCase, and sometimes how to exempt a file. My check (GitHub code search, 6 Dec 2026), re-run before quoting; ANECDOTAL

- **Method:** Read-only `gh api search/code` for `"filename-case" filename:AGENTS.md` (GitHub reported 136) and `filename:CLAUDE.md` (72), first 50 hits of each with text-match fragments, classified by a regex on the fragments and spot-read. Broader counts for `"kebab-case"` (about 39,900 AGENTS.md, 20,400 CLAUDE.md) and `"PascalCase"` (58,900 and 34,700) mostly match identifier rules and aren't usable.
- **What it found:**
  - Rough tally of the sampled fragments (AGENTS.md / CLAUDE.md): kebab-case 15 / 29, PascalCase 7 / 6, camelCase 3 / 0, kebab plus PascalCase 9 / 5, no case stated 16 / 10. 11 of the 50 CLAUDE.md hits are copies of one template in `AWESOME CLAUDE CODE RESOURCES` folders, whose line reads "kebab-case for filenames (enforced by unicorn/filename-case)" (also in CommE2E/comm's AGENTS.md).
  - PascalCase: elkuku's IITC plugins, "PascalCase for all source files (enforced by `unicorn/filename-case`)". Mixed: ProfetGit/Gateway, "React components: `PascalCase.tsx`, filename identical to the component name." and "Everything else: `kebab-case.ts`". Routes: GaleedGutierrez/galeed.link, "Pages under `src/pages/` are routes, so their files are kebab-case".
  - Exemptions: n8n's engine AGENTS.md tells the agent, for each new timestamped migration, to "Add its file name to the" "`unicorn/filename-case` exemptions" in both lint configs. OlivierZal/configs notes the rule would fire on "README/CHANGELOG/CLAUDE.md".
- **Caveat:** Code-search counts are approximate and not quotable as rates; the regex tally is rough and fragments are truncated; repositories are self-selected and include templates and copies.
- **For the post:** Projects that adopt the rule restate it for their agents, with the case they chose, and the hard part shows up in the exemptions: migrations, framework files, conventional uppercase names.
- **Text:** `scratchpad/filenames-lit/B/check/gh-search/filename-case-AGENTS.json`, `scratchpad/filenames-lit/B/check/gh-search/filename-case-CLAUDE.json`, `scratchpad/filenames-lit/B/check/gh-search/filename-case-tally.txt`, `scratchpad/filenames-lit/B/check/gh-search/code-search-counts.tsv`, `scratchpad/filenames-lit/B/check/gh-search/run-date.txt`

### 9.7 Four studies of agent instruction files fold naming into "code style" or "conventions", so none reports how often they set a file naming convention. VERIFIED (full arXiv PDFs)

- **Citation:** Worawalan Chatlatanagulchai et al., _Agent READMEs: An Empirical Study of Context Files for Agentic Coding_ (arXiv 2511.12884v2), https://arxiv.org/abs/2511.12884 ; Seyedmoein Mohsenimofidi, Matthias Galster, Christoph Treude and Sebastian Baltes, _Context Engineering for AI Agents in Open-Source Software_ (MSR 2026; arXiv 2510.21413v4), https://arxiv.org/abs/2510.21413 ; Mehedi Hasan Shanto et al., _Toward an Evidence-Based Template for Agent Instruction Files_ (arXiv 2611.02383, 2 Nov 2026), https://arxiv.org/abs/2611.02383 ; Worawalan Chatlatanagulchai et al., _On the Use of Agentic Coding Manifests: An Empirical Study of Claude Code_ (arXiv 2509.14744v1), https://arxiv.org/abs/2509.14744
- **What it says:**
  - Agent READMEs (2,303 files from 1,925 repositories; 332 coded): developers prioritise "test procedures (75.9%), implementation details (70.8%), and architecture (68.1%)"; naming sits inside implementation details, e.g. an example that "details naming conventions for classes (CamelCase)" and other identifiers.
  - Context Engineering (466 projects): its "Conventions" category "Outlines coding standards, naming/formatting conventions, and best practices".
  - Template study (3,387 files, 1,000 repositories): "Code style / formatting" is a Required category, described as "Coding conventions, naming rules, and formatting tools."
  - Manifests (253 CLAUDE.md files): no naming category; grep finds no "naming".
- **Caveat:** None separates file names from identifiers; their category shares can't be read as file naming rates.
- **For the post:** The research on instruction files can't say how often agents are told how to name files; 9.5–9.6 are the closest counts.
- **Text:** `scratchpad/filenames-lit/B/text/agents-lit/2511.12884v2.txt`, `scratchpad/filenames-lit/B/text/agents-lit/2510.21413v4.txt`, `scratchpad/filenames-lit/B/text/agents-lit/2611.02383.txt`, `scratchpad/filenames-lit/B/text/agents-lit/2509.14744v1.txt`, `scratchpad/filenames-lit/B/src/agents-lit/arxiv-batch.xml`

### 9.8 AIDev can show which agent PR commits renamed a file, but only by the new name; the current release is v5, eight times the size of the papers' version. VERIFIED (arXiv abstracts; dataset card and schema)

- **Citation:** Hao Li, Haoxiang Zhang and Ahmed E. Hassan, _The Rise of AI Teammates in Software Engineering (SE) 3.0_ (arXiv 2507.15003, 20 Jul 2025), https://arxiv.org/abs/2507.15003 ; _AIDev: Studying AI Coding Agents on GitHub_ (arXiv 2602.09185, 9 Feb 2026), https://arxiv.org/abs/2602.09185 ; dataset https://huggingface.co/datasets/hao-li/AIDev (revision `b8dc67df`, modified 21 Oct 2026); schema from https://datasets-server.huggingface.co/info?dataset=hao-li/AIDev
- **What it says:**
  - The papers: "Spanning over 456,000 pull requests by five leading agents" (2025); "AIDev aggregates 932,791 Agentic-PRs produced by five agents", with "a curated subset of 33,596 Agentic-PRs from 2,807 repositories with over 100 stars" (2026).
  - The dataset card now says "This is AIDev v5 (AIDev-7.6M, cutoff date of March 31, 2026)." "This version spans 7,685,281 pull requests" across 961,168 repositories by six agents (Google Jules added). The datasets-server lists 361,296 rows in the >100-star `pull_request` table, 25,402 repositories and 12,116,310 rows in `pr_commit_details`. v4 and earlier per-PR sub-tables "are truncated at 30 items per PR".
  - `pr_commit_details` columns: `sha`, `pr_id`, `author`, `committer`, `message`, commit stats, `filename`, `status`, `additions`, `deletions`, `changes`, `patch`. There is no previous-filename column. A two-row filter query confirmed `status = 'renamed'` rows exist; they carry only the new path, and a pure rename has a null `patch`. The card: "Note that the `patch` data does not include large patches".
- **Caveat:** I didn't mine it (the corpus measurement for this topic is separate work). Studies citing "AIDev" may mean v1–v5; the >100-star subset grew from 33,596 to 361,296 PRs. Without the old path, telling a case-only rename from a move needs the GitHub API.
- **For the post:** The data source can count how often agent PRs rename files, by status, but can't say what a file was renamed from, or whether a rename only changed case, without extra API calls.
- **Text:** `scratchpad/filenames-lit/B/src/aidev/arxiv-aidev.xml`, `scratchpad/filenames-lit/B/src/aidev/hf-README.md`, `scratchpad/filenames-lit/B/src/aidev/hf-datasets-server-info.json`, `scratchpad/filenames-lit/B/src/aidev/hf-filter-renamed-sample.json`, `scratchpad/filenames-lit/B/src/aidev/hf-api-dataset.json`

### 9.9 In Java agent PRs, Move Class, which moves the class's file, is agents' most frequent high-level refactoring at 5.3%, concentrated in a few commits. VERIFIED (full arXiv v2; accepted to TOSEM)

- **Citation:** Kosei Horikawa, Hao Li, Yutaro Kashiwa, Bram Adams, Hajimu Iida and Ahmed E. Hassan, _Agentic Refactoring: An Empirical Study of AI Coding Agents_ (arXiv 2511.04824v2; accepted to ACM TOSEM), https://arxiv.org/abs/2511.04824
- **What it says:**
  - v2 analyses "51,412 refactoring instances across 12,256 pull requests and 14,998 commits" (AIDev, Java), focusing on 3,907 commits with explicit refactoring intent.
  - "the two most frequent agentic high-level types are" "Move Class (5.3%) and Rename Attribute (5.3%)". "Move Class is concentrated in a few commits:" "it appears in 136 agentic refactoring commits," and "five of them contain 32% of its instances".
- **Caveat:** Java, where a public class's file is named after it, so Move Class and Rename Class change file paths; JavaScript has no such tie. No Rename Class figure is given in the top-three tables. v2's numbers replace v1's (see the "different" list).
- **For the post:** Agents do move files when asked to refactor, in bursts; this is the nearest measured evidence of agent file moves.
- **Text:** `scratchpad/filenames-lit/B/text/agents-lit/2511.04824v2.txt`, `scratchpad/filenames-lit/B/src/agents-lit/arxiv-batch.xml`

### 9.10 Identifiers, not file names: repositories with LLM-related commits use longer identifiers and naming diversity fell around 2023–2024. VERIFIED (full arXiv v1)

- **Citation:** Yuto Tamura and Sho Tsugawa, _Converging Naming Styles, Persistent Network Locality: GitHub in the LLM Era_ (arXiv 2609.19864v1, 17 Sep 2026), https://arxiv.org/abs/2609.19864
- **What it says:** "Repositories with detected LLM-related commits tend to use longer identifiers", and the authors observe "lower naming-style diversity in recent creation cohorts", across six languages and 27 naming features.
- **Caveat:** Identifiers only (functions, variables, classes); LLM use is detected from commit messages, so a repository in the "not detected" group may still have used an LLM; correlational.
- **For the post:** If the post speculates that agents homogenise naming, this is the only measurement found, and it is about identifiers.
- **Text:** `scratchpad/filenames-lit/B/text/agents-lit/2609.19864v1.txt`, `scratchpad/filenames-lit/B/src/misc/arxiv-batch1.xml`

### 9.11 No study was found of how agents name the files they create, or of agent PRs that rename files to satisfy a convention. Negative finding

- **Searched (6 Dec 2026):** WebSearch and arXiv for agent PRs with file renames, renamed files or file naming; the AIDev card's list of MSR 2026 mining challenge papers (titles checked); full text of _How AI Coding Agents Modify Code_ (Ogenrwot and Businge, MSR 2026, arXiv 2601.17581v3), which counts files touched but not renames; 9.7's four instruction-file studies; Agentic Refactoring (9.9).
- **For the post:** Anything said about how agents handle a filename rule needs the post's own experiment.
- **Text:** `scratchpad/filenames-lit/B/text/agents-lit/2601.17581v3.txt`, `scratchpad/filenames-lit/B/src/aidev/hf-README.md`

### 9.12 Ultracite's agent fix forbids the only fix these rules have: the agent may edit only the reported file and may not create or delete files, so a filename diagnostic should come back "Left for review". VERIFIED (source at `87537c80`)

- **Citation:** `packages/cli/src/agent-fix/prompt.ts` (last changed `6a8d57fa`, 18 Nov 2026), `agents.ts` and `index.ts` in haydenbleasel/ultracite, worktree at `87537c80`.
- **What it says:**
  - The rules section starts: "Edit only the file above." "Do not create, delete, or modify any other file." "If the proper fix needs changes outside this file" (the examples given are an import cycle and a barrel file), "leave the issue for review and say what the fix is."
  - Also: "Disguising the code so the rule stops matching" "is not a fix"; and "Do not add suppression comments" "or change lint configuration."
  - After the agent finishes, the file is re-linted; if it is gone, verification fails with "the file no longer exists."
  - The harness: Claude Code runs with `--permission-mode acceptEdits` and `--allowedTools Read,Edit,Write,Grep,Glob`; the code comment says acceptEdits "auto-approves file edits, and the allowed-tools list pre-approves" reading and searching, and that the list doesn't deny other tools. Codex runs with `--sandbox workspace-write`, where the "workspace-write sandbox lets the agent edit files without prompting."
  - No code path filters or special-cases `unicorn/filename-case`, `useFilenamingConvention` or `filenames-match-regex` (grep of `packages/cli/src`).
- **What it means for a rename-only rule:** The fix needs a new file, a deleted file and edits to every importer, all forbidden; the prompt's own escape hatch applies, so the intended result is a "Left for review" with the new name. The permission modes would let `mv` run (9.1, 9.2), so only the prompt stops it, and a rename would surface as a verification failure rather than a fix.
- **For the post:** The cleanest statement of why agents and these rules meet badly: the fix is outside the file the linter points at. Worth measuring in the experiment what agents actually do with it.
- **Text:** `scratchpad/filenames-lit/B/src/ultracite/prompt.ts`, `scratchpad/filenames-lit/B/src/ultracite/agents.ts`, `scratchpad/filenames-lit/B/src/ultracite/index.ts`

### 9.13 Ultracite's agent rules say nothing about naming files; the only naming line is about identifiers. VERIFIED (source at `87537c80`)

- **Citation:** `packages/cli/src/data/rules.ts` (the AGENTS.md / CLAUDE.md template `init` writes) and `skills/ultracite/references/code-standards.md`, both last changed in `972f6c9a` (29 Nov 2026); `skills/ultracite/SKILL.md`.
- **What it says:** grep for `file name`, `filename`, `kebab` and `rename` finds nothing in either file. The template's `When ${providerName} Can't Help` list says "Use descriptive names for functions, variables, and types"; the skill's version says only "Meaningful naming". SKILL.md has no naming guidance either.
- **For the post:** An agent working in an Ultracite project learns the file name rule only from the diagnostic (9.14).
- **Text:** `scratchpad/filenames-lit/B/src/ultracite/rules.ts`, `scratchpad/filenames-lit/B/src/ultracite/code-standards.md`, `scratchpad/filenames-lit/B/src/ultracite/SKILL.md`

### 9.14 What an agent receives from Oxlint for a PascalCase file: a message, a help line naming the new file, and no fix, even with every fix flag. My check (local run)

- **Run:** Oxlint 1.96.0 (the worktree's binary), config turning on only `unicorn/filename-case` (default options), on `UserCard.ts` imported by `index.ts`, in `scratchpad/filenames-lit/B/cases/agent-view/`, 6 Dec 2026. Output in `check/oxlint-filename-case-agent-view.txt`.
- **What it showed:** JSON diagnostic `"message": "Filename should be in kebab-case"`, `"help": "Rename the file to 'user-card.ts'"`, at line 1, column 1, with a docs URL; exit status 1. `--fix --fix-suggestions --fix-dangerously` changed nothing and reported the same error; `index.ts` still imports `./UserCard`.
- **Caveat:** One file, Oxlint only; ESLint's and Biome's messages differ (other sections). Not a rate.
- **For the post:** The help text tells the agent exactly what to do, and Ultracite's prompt tells it not to: a concrete pairing for the post's agent section.
- **Text:** `scratchpad/filenames-lit/B/check/oxlint-filename-case-agent-view.txt`

### 9.15 Cross-references to earlier bibliographies. Not re-verified

- **What vendors tell agents:** `type-imports.md` 8.21–8.22 and `regex.md` 9.11 grepped the same vendor pages and collections (at older commits) for their topics and found nothing; 9.1–9.5 repeat that for file naming with the same result, except the collections' few naming lines.
- **AIDev and agent PR studies:** `dead-code.md` 5.13–5.21 (AIDev's papers; Agentic Refactoring v1; studies of agent PR quality) and `import-cycles.md` 5.6 (AIDev-pop PR titles, via the datasets-server). For file names, the relevant parts are that AIDev has commit-level file status (9.8), that Agentic Refactoring counts Move Class (9.9, v2), and 5.6's point that a change made silently inside a larger PR doesn't show in titles.
- **Instruction files point both ways:** `import-cycles.md` 5.7–5.8 found agents told both to use and to avoid barrel files; 9.5–9.6 find the same split for file case (kebab-case against PascalCase components).
- **Agents and workarounds:** `type-imports.md` 8.23–8.25 (an agent's rejected workaround, a ten-minute loop on a build error, a PR whose description didn't match its diff). The same risk applies here: an agent told not to rename might suppress or rename something else instead, which Ultracite's prompt forbids (9.12).
- **For the post:** File naming continues the pattern: vendors say little, projects say it in their own files, and the linter's diagnostic is the main channel.

---

## 10. Ultracite's own history

Everything in this section was read from the repository at `87537c80` (on `origin/main`, 6 Dec 2026), from `git log -S` over the rule names, from `packages/cli/CHANGELOG.md`, and from the issues and pull requests on haydenbleasel/ultracite, read with `gh` (read-only). Email addresses are redacted in every saved commit. Hayden's own account of the settings arrived afterwards and is in 10.14.

### 10.1 The three rules came in at different times, and no commit, issue or changelog entry records why file names should be kebab-case. VERIFIED (git history, CHANGELOG, issues and PRs)

- **Citation:** haydenbleasel/ultracite git history, `git log -S` for `filename-case`, `filenames-match-regex`, `useFilenamingConvention`, `filenameCases`, `requireAscii`, `kebab-case`, `ROUTE_FILE_GLOB`, `PAGE_ROUTE_FILENAME_PATTERN`, `eslint-plugin-filenames`, `check-file`, `PascalCase`, `strictCase` and `filename` (excluding `apps/`, `research/` and the CHANGELOG), https://github.com/haydenbleasel/ultracite/commits/main
- **What it says:** the timeline, with the commit that made each change:

| Date | Commit | Change |
| --- | --- | --- |
| 18 Mar 2022 | `e403fb15` | First ESLint config. No file name rule (only `react/jsx-filename-extension`). |
| 28 May 2024 | `9f717281` (#135) | `eslint-plugin-unicorn` ^53 added with every rule set to `error`, so `unicorn/filename-case` runs with its default, kebab-case. |
| 28 May 2024 | `6c7778c4` (#136) | `eslint-plugin-github` 5.0.0-2 added, every rule on. It had no `filenames-match-regex` of its own yet (the June 2024 ESLint Inspector export lists none; GitHub brought the rule into its plugin on 25 Nov 2024, commit `725f1a13`). |
| 18 Jul 2024 | `c92a9d2e` (#140) | Switch to Biome 1.8.3. `useFilenamingConvention` with `requireAscii: true` and `filenameCases: ["kebab-case"]` arrives in the PR's second commit, "Update with inspired rules" (10.3). |
| 25 Jun 2025 | `754ad2b2` (#174) | `match` pattern added so TanStack Router's `-`-prefixed files pass (issue #171). |
| 13 Jul 2025 | `dc38b822` (#206) | `match` widened to allow a leading `$`, and a character-range bug fixed. |
| 30 Aug 2025 | `b4ba620a` | Biome override turns the rule off under `**/routes/**` and `**/app/routes/**` ("Router files (TanStack Router, Remix)"). |
| 6 Oct 2025 | `2bec669b` | `match` removed (5.5.3, "#287"; issue #287 no longer exists). |
| 28 Dec 2025 | `c4a205f8` (V7) | Oxlint core enables the whole `style` category as `error`, which includes `unicorn/filename-case`. ESLint returns with every unicorn and github rule on; `eslint-plugin-github` 6.0.0 now ships `filenames-match-regex`, so ESLint runs two file name rules. |
| 26 Jan 2026 | `656f6d70` (#540) | Oxlint remix: `filename-case` off for the generated `routeTree.gen.ts`. |
| 13 Apr 2026 | `a63d9c57` | Oxlint core names `"unicorn/filename-case": "error"` explicitly. |
| 24 May 2026 | `4e2fea0f` (#704) | TanStack presets. Biome's is off for route directories; Oxlint's, by mistake, only for `routeTree.gen.ts`. |
| 31 May 2026 | `f7474495` (#709, #710) | Oxlint tanstack: `filename-case` off for route directories. |
| 4 Jul 2026 | `44403937` | `eslint-plugin-github` runs through Oxlint's JS plugins; `filenames-match-regex` on there. |
| 1 Aug 2026 | `477cd6eb` | A filter for CSS-only unicorn rules also drops `filename-case` from ESLint core (10.4). |
| 10 Sep 2026 | `a9db61cf` (#799, #800) | `github/filenames-match-regex` off in route directories (Oxlint js-plugins). |
| 14 Sep 2026 | `600e991b` (#804, #806) | Bracket-aware regex for `pages/` files. |
| 28 Sep 2026 | `3a5885e9` | Route glob and page regex move to `config/shared/route-filenames.mjs`; ESLint core gets them; leading `_` allowed for `_app`, `_document`, `_error`. |
| 28 Sep 2026 | `9ae95d16` | ESLint astro: both file name rules off for Astro's virtual script files (`1_1.ts`). |
| 10 Oct 2026 | `16fa476b` | 8.0.0: ESLint lints Vue, Svelte and Astro component scripts with core's rules, so `TaskList.vue` is reported. |
| 25 Nov 2026 | `1c27fdfb` | Biome 2.6.9: `useFilenamingConvention` reports once per Vue, Svelte, Astro or HTML file instead of once per script. |

- The CHANGELOG entry for the route-directory fix says the remix and tanstack Biome exemptions are "`useFilenamingConvention` off in `routes/`" (7.12.2).
- None of the commit messages, PR bodies or changelog entries above gives a reason for kebab-case itself. The reasons on record are all for exceptions.
- **Caveat:** `git log -S` finds commits that add or remove a string, so a rule turned on by a loop over a plugin's rules (unicorn in 2024, github in V7) shows up through the plugin, not the rule name. Issues #627 and #660, named in the brief as leads, are about Oxlint's TypeScript config format and test titles; their commits (`581ea40a`, `a63d9c57`) only moved the rule's declaration.
- **For the post:** the history is a sequence of exceptions, each forced by a framework's file names. The rule itself was inherited, first from unicorn's default and then from Biome's migration of it.
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/git-log-S.txt`, `scratchpad/filenames-lit/main/src/ultracite/commit-messages.txt`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_CHANGELOG.md-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/9f717281.diff`, `scratchpad/filenames-lit/main/src/ultracite/6c7778c4.diff`, `scratchpad/filenames-lit/main/check/inspector-0415979b-filename-rules.txt`, `scratchpad/filenames-lit/main/src/ultracite/c4a205f8-oxlint-core.oxlintrc.json`, `scratchpad/filenames-lit/main/src/ultracite/c4a205f8-eslint-github.mjs`, `scratchpad/filenames-lit/main/src/gh/eslint-plugin-github-filenames-rule-commits.json`, `scratchpad/filenames-lit/main/src/gh/eslint-plugin-github-v5.1.0-rules.json`, `scratchpad/filenames-lit/main/src/gh/eslint-plugin-github-v6.0.0-rules.json`, `scratchpad/filenames-lit/main/src/ultracite/b4ba620a.diff`

### 10.2 What each preset sets at `87537c80`. VERIFIED (preset source)

- **Citation:** haydenbleasel/ultracite `packages/cli/config` at `87537c805bfa4e2bc620b6a0ac60cfe10814c097`: https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/packages/cli/config/shared/route-filenames.mjs , https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/packages/cli/config/oxlint/js-plugins/index.mjs , https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/packages/cli/config/biome/core/biome.jsonc
- **What it says:**
  - **Oxlint core:** `"unicorn/filename-case": "error"`, default options (kebab-case).
  - **Oxlint js-plugins (opt-in):** `"github/filenames-match-regex": "error"` with the plugin's default regex; off for `ROUTE_FILE_GLOB` (`**/routes/**/*.{js,jsx,svelte,ts,tsx}`); `["error", PAGE_ROUTE_FILENAME_PATTERN]` for `**/pages/**/*.{astro,js,jsx,mjs,mts,ts,tsx,vue}`.
  - **Oxlint tanstack:** `unicorn/filename-case` off for `ROUTE_FILE_GLOB` and `**/routeTree.gen.ts`. **Oxlint remix:** off only for `**/routeTree.gen.ts`.
  - **ESLint core:** every non-deprecated github rule on, so `github/filenames-match-regex` with the default regex, plus the same two route overrides (`routeFileConfigs`). `unicorn/filename-case` is not in the config (10.4).
  - **ESLint tanstack:** `unicorn/filename-case` off in routes (no effect, since core doesn't turn it on). **ESLint astro:** both file name rules off for virtual `**/*.astro/*.{js,ts}` files. **ESLint angular:** keeps the rule but drops its reports on every inline block except the first. **ESLint remix:** no file name override.
  - **Biome core:** `useFilenamingConvention` `error`, `requireAscii: true`, `filenameCases: ["kebab-case"]`. **Biome remix and tanstack:** off for `**/routes/**/*.{js,jsx,ts,tsx}`.
  - The shared file's comment says routers "encode the URL in route and page filenames", and that route params stay kebab-case "because unicorn/filename-case checks the same names."
- **Caveat:** the `next`, `svelte`, `vue` and `astro` Oxlint presets have no file name overrides; SvelteKit's `+page` and Nuxt's `pages/` names pass only through the shared glob and regex, or because the default rules happen to accept them (10.10).
- **For the post:** link to the configuration docs for current settings; the post can say only that route files get exceptions and the rest of the tree is held to lowercase kebab-case.
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/packages_cli_config_shared_route-filenames.mjs-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_config_oxlint_js-plugins_index.mjs-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_config_oxlint_core_index.mjs-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_config_biome_core_biome.jsonc-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_config_eslint_core_eslint.config.mjs-87537c80`

### 10.3 Biome's kebab-case and `requireAscii` are what Biome's ESLint migration writes for unicorn's default `filename-case`. VERIFIED (PR #140 commits; Biome 1.8.3 source at tag `cli/v1.8.3`); the link between them is my inference

- **Citation:** haydenbleasel/ultracite PR #140, commits `cdef1f91` ("Install biome, run initial migration") and `ded632a1` ("Update with inspired rules"), 19 Jul 2024, https://github.com/haydenbleasel/ultracite/pull/140 ; Biome 1.8.3 source at `c28d5978c1440b3ae184d1cc354233711abf8a8e`: `crates/biome_cli/src/execute/migrate/eslint_unicorn.rs` https://github.com/biomejs/biome/blob/c28d5978c1440b3ae184d1cc354233711abf8a8e/crates/biome_cli/src/execute/migrate/eslint_unicorn.rs , `eslint_any_rule_to_biome.rs` https://github.com/biomejs/biome/blob/c28d5978c1440b3ae184d1cc354233711abf8a8e/crates/biome_cli/src/execute/migrate/eslint_any_rule_to_biome.rs
- **What it says:**
  - The ESLint config before the switch ran `unicorn/filename-case` with unicorn's default case, kebab-case (10.1).
  - In Biome 1.8.3 the migration only maps `"unicorn/filename-case"` when `include_inspired` is set; the flag's help text is "Includes rules inspired from an eslint rule in the migration".
  - The mapping sets `strict_case: true` and `require_ascii: true`, and takes the case from unicorn's `case` option (kebab by default).
  - In Biome 1.8.3's rule, `require_ascii` defaulted to false and `strict_case` to true, so a migrated config writes out exactly `requireAscii: true` and `filenameCases: ["kebab-case"]`, which is what `ded632a1` added and what Biome core still sets.
- **Caveat:** no commit message or PR text says the migration produced these lines; the match between the migration's output and the commit named "Update with inspired rules" is an inference. Ultracite was on Biome `1.8.3` in `c92a9d2e`'s `package.json`. Whether Hayden would have chosen `requireAscii` on purpose is not recorded. Since Biome 2.0, `requireAscii` defaults to true (7.13), so the line now restates the default; `filenameCases` and the `error` level still differ from Biome's defaults (7.12).
- **For the post:** the ASCII requirement wasn't a decision about Unicode; it is unicorn's behaviour carried over by a migration tool. That is a fair, checkable origin story, labelled as inference.
- **Text:** `scratchpad/filenames-lit/main/src/gh/pr-140-commits.json`, `scratchpad/filenames-lit/main/src/gh/commit-ded632a1.json`, `scratchpad/filenames-lit/main/src/gh/commit-cdef1f91.json`, `scratchpad/filenames-lit/main/src/biome-1.8.3-migrate-eslint_unicorn.rs`, `scratchpad/filenames-lit/main/src/biome-1.8.3-migrate-eslint_any_rule_to_biome.rs`, `scratchpad/filenames-lit/main/src/biome-1.8.3-commands-mod.rs`, `scratchpad/filenames-lit/main/src/biome-1.8.3-use_filenaming_convention.rs`, `scratchpad/filenames-lit/main/src/ultracite/c92a9d2e-biome.json`

### 10.4 ESLint core has not run `unicorn/filename-case` since 7.10.0 (1 Aug 2026): a filter meant for CSS-only rules drops every rule unicorn marks for all languages. VERIFIED (source, CHANGELOG); My check (local run)

- **Citation:** haydenbleasel/ultracite commit `477cd6eb` (1 Aug 2026, released in 7.10.0), https://github.com/haydenbleasel/ultracite/commit/477cd6eb6e13140a157eccf6ac7b8181e93e2ad3 ; `eslint-plugin-unicorn` `rules/filename-case.js` at `v65.0.0` and `v66.0.0` https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v66.0.0/rules/filename-case.js
- **What it says:**
  - The changelog for 7.10.0: "CSS-only rules are excluded from the preset" "since they fail config validation for JS files."
  - The filter keeps a unicorn rule only if its `meta.languages` includes `"js/js"` (or is absent). Unicorn 66 and later mark `filename-case` with `languages: ['*']` (absent in v65.0.0, present from v66.0.0 through v80.0.0), so the filter drops it, along with `comment-content`, `no-abusive-eslint-disable`, `no-leading-empty-lines` and `prefer-https`.
  - My check (ESLint 10.16.0, unicorn 80.0.0, preset at `87537c80`, one file `src/UserCard.ts`): core as shipped reports only "Filename 'UserCard.ts' does not match the regex naming convention." Adding `"unicorn/filename-case": "error"` for `**/*.ts` loads without a validation error and adds "Filename is not in kebab case. Rename it to `user-card.ts`."
  - `eslint --print-config` for a `.ts` file lists `github/filenames-match-regex` and no `unicorn/filename-case`, with 356 unicorn rules on.
  - `bun run packages/cli/scripts/compare-rule-parity.ts` passes ("ESLint and oxlint presets are in parity"): the script skips a rule Oxlint enables when the ESLint preset has no entry for it at all.
- **Caveat:** whether dropping the rule was intended is not recorded; the comment and changelog name only CSS-only rules, so it reads as a side effect. The ESLint `tanstack` preset and the 7.12.2 changelog still turn off and mention `unicorn/filename-case` for ESLint.
- **For the post:** don't say ESLint setups run both rules. Since August 2026 an ESLint setup has one file name rule, eslint-plugin-github's, with its looser default regex (7.x).
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/477cd6eb-unicorn.diff`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_CHANGELOG.md-87537c80`, `scratchpad/filenames-lit/main/check/unicorn-80-rules-dropped-by-ultracite-filter.txt`, `scratchpad/filenames-lit/main/check/eslint-unicorn-filename-case-dropped.txt`, `scratchpad/filenames-lit/main/check/compare-rule-parity-output.txt`, `scratchpad/filenames-lit/main/src/unicorn-v65.0.0-filename-case.js`, `scratchpad/filenames-lit/main/src/unicorn-v66.0.0-filename-case.js`, `scratchpad/filenames-lit/main/src/unicorn-v80.0.0-filename-case.js`

### 10.5 Every route exemption came from a user's report about one framework, and most were written by the reporter. VERIFIED (issues and PRs)

- **Citation:** haydenbleasel/ultracite issues and PRs #171, #174, #206, #540, #709, #710, #799, #800, #804, #806: https://github.com/haydenbleasel/ultracite/issues/171 , https://github.com/haydenbleasel/ultracite/pull/174 , https://github.com/haydenbleasel/ultracite/pull/206 , https://github.com/haydenbleasel/ultracite/pull/540 , https://github.com/haydenbleasel/ultracite/issues/709 , https://github.com/haydenbleasel/ultracite/pull/710 , https://github.com/haydenbleasel/ultracite/issues/799 , https://github.com/haydenbleasel/ultracite/pull/800 , https://github.com/haydenbleasel/ultracite/issues/804 , https://github.com/haydenbleasel/ultracite/pull/806
- **What it says:**
  - #171 (25 Jun 2025): Biome's rule "conflicts with TanStack Router's established file convention" of `-`-prefixed files kept out of the route tree. Hayden replied "I'll have copilot make this change"; the fix, #174, was opened by Copilot the same day.
  - #206 (Jul 2025) added `$`. Its author noted the first pattern "was creating a character range from $ (ASCII 36) to ? (ASCII 63)", so it let through characters such as `%` and `&`. The `match` option was removed in 5.5.3 "so the rule uses Biome's default matcher".
  - #709 (27 May 2026): the 7.8.0 changelog promised route exemptions, but the Oxlint tanstack preset only exempted `routeTree.gen.ts`. #710 fixed it four days later.
  - #799 (7 Sep 2026): with the opt-in JS plugins, `github/filenames-match-regex` rejected `__root.tsx`, `$.tsx` and `posts.$postId.tsx`. The reporter called it "effectively a second, less framework-aware filename convention check".
  - #804 (12 Sep 2026): Astro's `[slug].astro` and `[...slug].astro` were rejected, and "renaming them breaks the route". The issue ends "Automatically submitted on behalf of the user by an AI agent."
  - 3a5885e9 (28 Sep 2026) found that "the ESLint core preset never received the route and page exemptions" from #799 and #804, and that the page regex rejected Next.js's `_app`, `_document` and `_error`.
- **Caveat:** these are single reports from users of particular frameworks, not a measure of how often the rules misfire. #540 was opened against the remix preset for TanStack's `routeTree.gen.ts`, before Ultracite had a TanStack preset.
- **For the post:** the rule's cost shows up as a queue of framework-specific exceptions, each found by a user whose project was correct. It's a concrete case of file names being an interface the project doesn't own.
- **Text:** `scratchpad/filenames-lit/main/src/gh/issue-171.json`, `scratchpad/filenames-lit/main/src/gh/issue-171-comments.json`, `scratchpad/filenames-lit/main/src/gh/issue-174.json`, `scratchpad/filenames-lit/main/src/gh/issue-206-comments.json`, `scratchpad/filenames-lit/main/src/gh/issue-709.json`, `scratchpad/filenames-lit/main/src/gh/issue-799.json`, `scratchpad/filenames-lit/main/src/gh/issue-799-comments.json`, `scratchpad/filenames-lit/main/src/gh/issue-804.json`, `scratchpad/filenames-lit/main/src/ultracite/commit-messages.txt`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_CHANGELOG.md-87537c80`

### 10.6 The one recorded design argument: Hayden chose a scoped "off" over a router-grammar regex, and listed what the regex got wrong. VERIFIED (PR comment, 8 Sep 2026); ANECDOTAL as a maintainer's reasoning

- **Citation:** Hayden Bleasel, comment on haydenbleasel/ultracite PR #800, 8 Sep 2026, https://github.com/haydenbleasel/ultracite/pull/800 ; commit `a9db61cf`, https://github.com/haydenbleasel/ultracite/commit/a9db61cf7e40d465f9c825bc2be05d73a10b2ebd
- **What it says:**
  - The contributor's regex made `.` a TanStack marker, so "every dotted basename was routed into the TanStack branch": `Button.test.tsx`, `Button.stories.tsx` and `foo.Bar.ts` "all passed in any project".
  - The other direction: "the old default has an unescaped `.` wildcard", so `foo_bar` and `my_module` passed before; rejecting them would be "a breaking change in a patch".
  - The regex also contradicted TanStack's own `VALID_PARAM_NAME_REGEX` for `_` and `-` in params.
  - The outcome: "Route files now get no filename check from either rule". The reason: "TanStack's own router plugin and generator validate route names" "far more accurately than a regex can."
- **Caveat:** this is the reasoning for one exception, not for the kebab-case rule as a whole. The later page-route regex (#806) went the other way for `pages/`, keeping a check with a bracket-aware pattern.
- **For the post:** the best primary source for the argument over who owns a file name: where a framework defines file names, its own tools are the better checker, and a linter's regex is a second, worse copy of the grammar.
- **Text:** `scratchpad/filenames-lit/main/src/gh/issue-800-comments.json`, `scratchpad/filenames-lit/main/src/gh/issue-800.json`, `scratchpad/filenames-lit/main/src/ultracite/commit-messages.txt`

### 10.7 Route file names broke Ultracite's own CLI three times, through shell quoting of `(`, `)` and `$`. VERIFIED (issues)

- **Citation:** haydenbleasel/ultracite issues #175 (25 Jun 2025), #203 (3 Jul 2025) and #624 (23 Mar 2026), https://github.com/haydenbleasel/ultracite/issues/175 , https://github.com/haydenbleasel/ultracite/issues/203 , https://github.com/haydenbleasel/ultracite/issues/624 ; fixes #176 and #211
- **What it says:**
  - #175: paths with Next.js route groups and intercepting routes (`(signedin)`, `(.)tickets`, `[ticketId]`) failed with "syntax error near unexpected token" because they were passed unquoted.
  - #203: a Remix route `$appointmentId.tsx` became `.tsx`; "Ultracite does not escape dollar signs in paths". Hayden's fix rebuilt the commands to "passthrough to Biome with no extra layer / shell on top".
  - #624 (7.3.2): with lint-staged, `app/(app)/page.tsx` failed because the path was quoted and then passed "as a literal argv entry".
- **Caveat:** these are bugs in Ultracite's CLI, not in the lint rules; they show the characters routers put in names are hostile to shells, not that kebab-case would have helped (route names can't be kebab-case).
- **For the post:** a small, real example of why lowercase ASCII without shell metacharacters is the low-friction default for files that aren't routes, and why routes can't follow it.
- **Text:** `scratchpad/filenames-lit/main/src/gh/issue-175.json`, `scratchpad/filenames-lit/main/src/gh/issue-203.json`, `scratchpad/filenames-lit/main/src/gh/issue-203-comments.json`, `scratchpad/filenames-lit/main/src/gh/issue-624.json`

### 10.8 Three choices the changelog does record: PascalCase components are reported, camelCase route params are reported, and names a framework requires are allowed. VERIFIED (CHANGELOG 7.12.2 and 8.0.0)

- **Citation:** haydenbleasel/ultracite `packages/cli/CHANGELOG.md` at `87537c80`, entries 3a5885e (7.12.2) and 16fa476 (8.0.0), https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/packages/cli/CHANGELOG.md
- **What it says:**
  - 8.0.0: Vue, Svelte and Astro components now get core's file name rule "so a PascalCase component such as `TaskList.vue` is reported."
  - 7.12.2: `_app`, `_document` and `_error`, "which cannot be renamed, are no longer reported."
  - 7.12.2: "camelCase route params (`[postId]`, which `unicorn/filename-case` rejects too) are still reported".
- **Caveat:** these record what changed, not why PascalCase components should be renamed when Vue's and Svelte's own docs use PascalCase file names (section 6).
- **For the post:** the line Ultracite draws: a name the framework requires is exempt; a name the framework merely allows (PascalCase components, camelCase params) is held to kebab-case.
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/packages_cli_CHANGELOG.md-87537c80`

### 10.9 What Ultracite tells agents: nothing about file names, and the agent-fix loop forbids the only fix. VERIFIED (source at `87537c80`)

- **Citation:** haydenbleasel/ultracite `packages/cli/src/agent-fix/prompt.ts` (added in `cd0a36cb`, #760, 1 Aug 2026), `packages/cli/src/hook-input.ts`, `packages/cli/src/data/rules.ts`, `skills/ultracite/references/code-standards.md` and `research/README.md`, at https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/packages/cli/src/agent-fix/prompt.ts
- **What it says:**
  - The `fix --claude` / `fix --codex` prompt: "Edit only the file above." "Do not create, delete, or modify any other file." It also says the JSON file has each rule's help text, "which describes the usual fix"; Oxlint's help for this rule is "Rename the file to 'task-list.vue'" (10.10). Nothing in `agent-fix` filters out file name diagnostics, so an agent is handed issues it is told not to fix and must leave for review.
  - The post-edit hooks run at write time and send the remaining diagnostics back to the agent on stderr with exit code 2 for Claude Code, Codex, VS Code and others. Cursor's hook has "no way to reach the agent", and the Copilot CLI "shows a hook's stderr to the user".
  - The `AGENTS.md` template (`rules.ts`) and the skill's `code-standards.md` say nothing about file names, case or renaming.
  - Ultracite's own agent experiment renames its subjects first: "It names the files in kebab-case" "because Ultracite's core preset reports `unicorn/filename-case`."
- **Caveat:** no experiment has yet measured what an agent does with a file name diagnostic, in either path. Whether a hook-fed agent renames a file it just created, and updates its imports, is a hypothesis.
- **For the post:** the asymmetry is the agent story: at write time the fix is cheap (the file has no importers yet), while in the batch fix loop it is forbidden. The guidance agents get is silent either way.
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/packages_cli_src_agent-fix_prompt.ts-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_src_hook-input.ts-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/packages_cli_src_data_rules.ts-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/skills_ultracite_references_code-standards.md-87537c80`, `scratchpad/filenames-lit/main/src/ultracite/research-README.md-87537c80`, `scratchpad/filenames-lit/main/check/presets/oxlint-core.json`

### 10.10 The three linters with Ultracite's presets disagree on a third of 31 file names. My check (local run, 6 Dec 2026)

- **Citation:** my run of Oxlint 1.96.0, Biome 2.6.10 and ESLint 10.16.0 (eslint-plugin-unicorn 80.0.0, eslint-plugin-github 6.1.2) with Ultracite's presets at `87537c80`, over 31 one-line files in `scratchpad/filenames-lit/main/cases/presets/proj`. Oxlint: 10 preset combinations; Biome: 8; ESLint: 7 (the astro ESLint preset did not load outside a project with `eslint-plugin-jsx-a11y`).
- **What it says:**
  - Reported by all three in every preset: `UserCard.tsx`, `JSONParser.ts`, `Button.stories.tsx`, `TaskList.vue` (ESLint: with the vue preset), `TaskList.svelte` (ESLint: with the svelte preset), and `pages/api/getUser.ts`.
  - Oxlint (`unicorn/filename-case`) and Biome, but not ESLint (`github` default regex): `useAuth.ts`, `userCard.ts`, `user_card.ts`, `utf8Decoder.ts`. The github rule's source calls its default "kebab case or one hump camel case"; its unescaped `.` also lets any single character join two lowercase runs.
  - `café.ts`: reported by Biome ("The filename should be in ASCII because requireAscii is set to `true`.") and github's regex; not by Oxlint's unicorn port.
  - `pages/[postId].tsx`: Oxlint says "Rename the file to '[post-id].tsx'" in every preset; github's page regex reports it; Biome doesn't.
  - `app/routes/$postId.tsx`: Oxlint reports it in every preset but tanstack, including remix ("Rename the file to '$post-id.tsx'"); Biome reports it except in remix and tanstack; ESLint never.
  - `src/routes/{-$slug}.tsx` and `src/pages/[lang]-[version].astro`: Biome reports both outside remix and tanstack; Oxlint accepts both; ESLint accepts the first (the `.astro` file wasn't linted, 10.12).
  - Accepted everywhere: `[slug]`, `[...slug]`, `[[...slug]]`, `_app`, `_index`, `__root`, `+page.svelte`, `+page.ts`, `-components/hooks.ts`, `posts.$postId.tsx` (Biome: "The file extension should be in kebab-case." outside remix and tanstack), `button.test.tsx`, `v8-utils.ts`.
  - Messages: Oxlint "Filename should be in kebab-case"; ESLint github "does not match the regex naming convention."; Biome "The filename should be in kebab-case." With js-plugins on Oxlint, most bad names get two reports, one per rule.
- **Caveat:** an illustration on hand-picked names, not a rate. The corpus census (10.11) counts real repositories.
- **For the post:** what looks like one rule is three grammars. Name a few concrete disagreements (`useAuth.ts`, `café.ts`, `$postId.tsx`) rather than claim the linters agree.
- **Text:** `scratchpad/filenames-lit/main/check/presets/oxlint-table.txt`, `scratchpad/filenames-lit/main/check/presets/biome-table.txt`, `scratchpad/filenames-lit/main/check/presets/eslint-table.txt`, `scratchpad/filenames-lit/main/check/presets/oxlint-core.json`, `scratchpad/filenames-lit/main/check/presets/oxlint-core-remix.json`, `scratchpad/filenames-lit/main/check/presets/biome-core.json`, `scratchpad/filenames-lit/main/src/eslint-plugin-github-6.1.2-filenames-match-regex.js`, `scratchpad/filenames-lit/main/check/presets/README.txt`, `scratchpad/filenames-lit/main/check/presets/eslint-README.txt`

### 10.11 In the corpus census of 29 Nov 2026, the two Oxlint file name rules fired 3,101 and 2,861 times across 12 repositories, three quarters of them in Supabase. VERIFIED (repository file)

- **Citation:** haydenbleasel/ultracite `research/corpus/results/regex/rule-census.md` (generated 29 Nov 2026 by `scripts/rule-census.cjs`, Oxlint 1.95.0, core + react + js-plugins), https://github.com/haydenbleasel/ultracite/blob/87537c805bfa4e2bc620b6a0ac60cfe10814c097/research/corpus/results/regex/rule-census.md
- **What it says:**
  - `unicorn/filename-case`: 3,101 reports pooled over 12 repositories (1,143,356 lines), 27.1 per 10k lines, in 9 of 12 repositories; Supabase 2,332 of them.
  - `github/filenames-match-regex`: 2,861 reports, 25 per 10k lines, in 10 of 12; Supabase 2,327.
- **Caveat:** a file name rule reports at most once per file, so per-10k-line rates are the wrong unit. The census lints 6,488 files in the 12 repositories, so the counts are roughly 48% (3,101) and 44% (2,861) of files; in Supabase, 2,332 and 2,327 of 2,759 files (85% and 84%). These are my divisions of the census table, not figures it states. The corpus work for this post should report files flagged out of files linted, per repository and by directory.
- **For the post:** cross-reference only; the corpus results for this post replace it.
- **Text:** `scratchpad/filenames-lit/main/src/ultracite/research-regex-rule-census.md-87537c80`

### 10.12 ESLint core alone crashes on any `.vue` or `.astro` file under `pages/`. My check (local run, 6 Dec 2026)

- **Citation:** my run of ESLint 10.16.0 with Ultracite's ESLint core preset at `87537c80` in `scratchpad/filenames-lit/main/cases/eslint-pages-crash` (`pages/index.vue` and `pages/about.ts`; then `src/pages/index.astro`), `eslint .`
- **What it says:**
  - Exit code 2 with "A configuration object specifies rule 'github/filenames-match-regex', but could not find plugin 'github'." The page override in `routeFileConfigs` matches `.vue` and `.astro` files, but the block that registers the plugin only matches JS, TS and HTML files.
  - With the vue preset added, the run completes.
- **Caveat:** a project normally gets the vue or astro preset when it uses those frameworks, so this bites only when the framework isn't detected (a monorepo package, say). I did not check `ultracite check`'s own file arguments.
- **For the post:** not for the post; a note for Hayden.
- **Text:** `scratchpad/filenames-lit/main/check/eslint-pages-plugin-crash.txt`

### 10.13 Under ESLint core, names with two dotted segments before the extension are reported, so Angular's and NestJS's `*.component.spec.ts`, `*.service.spec.ts` and `app.config.server.ts` fail, with or without the angular and nestjs presets. My check (local run, 6 Dec 2026)

- **Citation:** my run of ESLint 10.16.0 with Ultracite's ESLint core preset, then core plus `angular` and core plus `nestjs`, at `87537c80`, on six one-line files in `scratchpad/filenames-lit/main/cases/two-classifiers`
- **What it says:**
  - In all three configurations: "Filename 'app.component.spec.ts' does not match the regex naming convention.", and the same for `users.service.spec.ts` and `app.config.server.ts`. `app.component.ts`, `users.service.ts` and `create-user.dto.ts` pass.
  - The cause is github's default regex, which allows one dotted segment after the name (section 7.11). Neither framework preset overrides it.
- **Caveat:** hand-written names, not generated projects; whether a given Angular or Nest CLI version still writes these names is in section 6, not checked here. Oxlint core's `unicorn/filename-case` passes all six (it checks only the part before the first dot); on Oxlint they are reported only with the opt-in js-plugins.
- **For the post:** not for the post beyond the general point that the github regex's grammar is narrower than many ecosystems' names; a note for Hayden.
- **Text:** `scratchpad/filenames-lit/main/check/eslint-two-classifiers.txt`

### 10.14 Hayden's account of kebab-case and `requireAscii`. ANECDOTAL (the maintainer's account, given in chat on 6 and 7 Dec 2026, after this file was first compiled; not in the record)

- **Text:** `scratchpad/filenames-lit/main/src/ultracite/hayden-account-2026-12-06.txt` and `hayden-account-2026-12-07.txt` (verbatim).
- **Kebab-case, 6 Dec 2026:** "kebab case is pretty typical for JS files" and "the default for most configs e.g. unicorn" (segments of one sentence that ends "so i decided it was best").
- **`requireAscii`, 7 Dec 2026:** "for requireAscii i figured it would reduce issues" "on filesystems and servers that don't support non-ascii characters".
- **What bears on each part:**
  - _Typical for JS files._ No survey measures it (6.19). The corpus work measured it for this post (`research/corpus/results/filenames/REPORT.md` §4.1): in the eight general corpus repos, 79.1% of source files are kebab-case or one lowercase word, which kebab-case accepts; in the four React codebases, 63.8% are PascalCase. So it holds for modules and not for React component files.
  - _The default for most configs, e.g. unicorn._ unicorn's default has been kebab-case since v8.0.0 in 2019, chosen because most file systems ignore case (7.1, 7.2); github's default pattern is close to kebab-case (7.11). Biome's default also allows camelCase, snake_case and the export's name (7.12). Of the widely used shared configs, most enable no file-name rule (8.26). The record agrees with the unicorn part: the setting arrived with unicorn's default and Biome's migration of it (10.1, 10.3).
  - _Non-ASCII names on file systems._ The sources support the file-system half through normalization rather than missing support: HFS+ stores decomposed names, APFS looks names up ignoring normalization, and git precomposes names on macOS, so a non-ASCII name can exist in two encodings that collide like a case pair (1.3, 1.4, 1.10, 1.11). Biome made `requireAscii` its default in 2.0, after Ultracite had set it (7.13). Nothing in this file covers servers that reject non-ASCII names.

---

## Notes on Ultracite's presets (for Hayden, not for the post)

Checked in the worktree (`research/filenames`, at `87537c80`) on 6 Dec 2026. Per AGENTS.md, these are for you to decide on, not to write around. Your account of kebab-case and `requireAscii` arrived afterwards and is in 10.14.

**What the record says about the base setting**

- **No reason for kebab-case is recorded anywhere.** It arrived with `eslint-plugin-unicorn`'s default in 2024 (`9f717281`, every unicorn rule on) and was carried into Biome, `requireAscii` included, by Biome's own ESLint migration (10.1, 10.3). Every later commit, issue and changelog entry is about an exception (10.5, 10.6). If the reason is the repo's general preference for strictness, it would be worth saying so for file names, and saying whether ASCII-only is meant (see below). Unicorn's own reason, in 2016, was the case-insensitive file system (7.1, 8.20).

**Bugs and inconsistencies**

- **ESLint core hasn't run `unicorn/filename-case` since 7.10.0.** The filter added in `477cd6eb` keeps unicorn rules whose `meta.languages` includes `"js/js"`; `filename-case` declares `["*"]`, so it is dropped, along with `comment-content`, `no-abusive-eslint-disable`, `no-leading-empty-lines` and `prefer-https`. Set by hand, the rule loads and reports on ESLint 10.16.0, so the drop isn't needed for validation. The parity script doesn't notice, because it skips a rule Oxlint enables when the ESLint config has no entry for it, and the `forbid: ["unicorn/filename-case"]` in `eslint-smoke.ts`'s TanStack fixture passes for the same reason (10.4, 5.13). The ESLint `tanstack` preset's override, the 7.12.2 changelog and the comment in `route-filenames.mjs` ("because unicorn/filename-case checks the same names") all assume the rule runs. Options: keep `"*"` rules in the filter, or accept github's rule alone on ESLint and update those places. If you restore it, two things come with it: since unicorn v65 it checks every directory by default, one report per file, and v80 tells Jest users to rename `__tests__` to `__tests` (the fix, #4025, is merged but unreleased) (7.5, 8.22); and ESLint's remix preset has no route override for it (7.6).
- **Remix and React Router routes are reported on Oxlint.** Biome's remix preset turns the rule off under `routes/`, but Oxlint's remix preset only exempts `routeTree.gen.ts`, so `app/routes/$postId.tsx` gets "Rename the file to '$post-id.tsx'" from core's `unicorn/filename-case` (Oxlint's port has no `$` exemption). Dotted names such as `concerts.$city.tsx` pass only because the rule checks the part before the first dot (5.13, 7.8, 10.10).
- **Expo Router isn't covered by the route exemptions.** `ROUTE_FILE_GLOB` is `**/routes/**` and the page pattern applies to `**/pages/**`; Expo's routes live in `src/app`. On Expo's documented names, ESLint flags `_layout`, `+html`, `+not-found` and `[userId]`, Biome flags `hello+api.ts`, and Oxlint flags `[userId]`. The react-native presets have no file name overrides (5.10, 5.13).
- **github's default regex rejects names with two dotted segments.** Under ESLint core (and Oxlint's js-plugins), `app.component.spec.ts`, `users.service.spec.ts` and `app.config.server.ts` are reported, with or without the angular and nestjs presets (10.13, 7.11). Section 6 has Angular's naming before and after its 2025 change, which dropped the `.component` and `.service` suffixes for new code (6.2, 6.3). Its unescaped `.` also lets `user_card`, `my-Button.js` and `a$b.js` through (7.11, 8.23).
- **ESLint core crashes on a `.vue` or `.astro` file under `pages/` when the vue or astro preset isn't loaded.** The page override in `routeFileConfigs` matches `.vue` and `.astro`, but the block that registers the `github` plugin matches only JS, TS and HTML, so `eslint .` exits 2 with "could not find plugin 'github'". It bites only when the framework isn't detected, such as one package in a monorepo. Registering the plugin in the override objects, or leaving the component extensions to the component presets, would fix it (10.12).
- **Two overlapping rules with different grammars wherever github's runs beside unicorn's.** With Oxlint's js-plugins, most bad names are reported twice, and the two disagree: github accepts `useAuth.ts`, `userCard.ts`, `user_card.ts` and `utf8Decoder.ts`, which unicorn rejects, and rejects `café.ts`, which unicorn accepts. The #799 reporter suggested dropping github's rule for this reason (10.5, 10.10).
- **Non-ASCII names depend on the linter.** Biome rejects `café.ts` (`requireAscii`, Biome's default since 2.0), Oxlint core accepts it, and only Oxlint's opt-in js-plugins rejects it. If ASCII-only is meant, Oxlint core doesn't enforce it; if it isn't, Biome is stricter than the benchmark (7.13, 10.10). Sections 1 and 3 hold the strongest case for keeping ASCII: macOS's normalization-insensitive lookups and NFD names (1.4, 1.11).
- **Biome and the page regex disagree on some route names.** Biome reports `[lang]-[version]` in `pages/` (it has no page exemption), which the regex used by Oxlint's js-plugins and ESLint accepts on purpose (#804); Biome accepts `pages/[postId].tsx`, which Oxlint asks you to rename to `[post-id].tsx` (5.13, 10.10).
- **No rule on the default paths catches a single mis-cased import.** `import-x/no-unresolved` is off in `config/eslint/core/rules/import.mjs` with no comment, unlike its neighbours; it is the only rule in the three linters that reports one (on macOS and Windows), through its default `caseSensitive`. Oxlint has no `no-unresolved` (its copy was dropped in `94e770eb`, #635), and Biome's `noUnresolvedImports` ignores case (4.12–4.14).
- **`vue/match-component-file-name` is on in the ESLint vue preset but checks only `.jsx` files** without options, so it is silent on `.vue` files (7.15).

**Choices worth a second look**

- **PascalCase components.** Since 8.0.0, `TaskList.vue` and `TaskList.svelte` are reported on ESLint too, "as on Oxlint" (10.8). Vue's style guide accepts PascalCase or kebab-case component files and Svelte documents no convention (6.5, 6.6); Airbnb asks for PascalCase React files (6.4). The changelog records the change but not the reason; a sentence in the docs would help users who hit it.
- **camelCase route params.** `[postId].tsx` is reported on purpose (7.12.2, 10.8), but Next.js, Astro and Expo document camelCase params, and the suggested `[post-id]` makes the code read `params['post-id']`, so the fix is more than a rename (5.4, 5.5, 5.10, 5.12).
- **Agents get the diagnostic but not the fix.** `fix --claude` / `--codex` forwards file name diagnostics, with Oxlint's "Rename the file to …" help, to an agent told "Do not create, delete, or modify any other file", so each comes back left for review (9.12–9.14, 10.9). Only the prompt stops a rename: Claude Code's `acceptEdits` mode auto-approves `mv`, and Codex's `workspace-write` allows local commands; if an agent did rename, verification would report the file missing, and the importers would need edits the prompt also forbids (9.1, 9.2). Filtering file name rules out of the handoff, or listing them as needing a rename, would save the run; a deny rule would enforce the prompt.
- **The cheap moment is write time.** The post-edit hooks feed the same diagnostic back to Claude Code, Codex and VS Code while a new file has no importers (10.9). The AGENTS.md template and the skill say nothing about file names; one line, such as _Name new files in kebab-case, except where a framework's router requires a name_, would prevent most of these, and a second, _Rename tracked files with `git mv`_, would avoid the case-only rename that a plain `mv` loses on macOS and Windows (2.2, 2.3). Ultracite's own agent experiment renames its subjects to kebab-case before each run for this reason (10.9).
- **The suggested names can break routes.** Outside the exempt globs, unicorn's hints change a TanStack route's meaning (`{-$slug}` to `{$slug}`, `-utils` to `utils`, `posts_.` to `posts.`), and an agent that follows the help text literally would change a URL or a param (7.6, 5.12). That is a hypothesis for the agent experiment, not a finding.

## Things that turned out wrong or different

Leads in the brief that didn't hold, and earlier claims (in this repo, in the helpers' drafts or upstream) that the sources contradict. Each points at the entry with the evidence.

**File systems and git (sections 1, 2)**

- **The quoted `core.ignoreCase` wording is gone.** The brief's "If true, this option enables various workarounds..." was replaced in June 2018 (git 2.19) by "Internal variable which enables various workarounds...", plus the warning that changing it "may result in unexpected behavior". (2.1)
- **`gitfaq` has nothing on case-only renames.** It covers case twins that make a file "always modified", and that is where it recommends all-lowercase names. Neither it nor `git-mv(1)` mentions renaming case. (2.6, 2.3)
- **`git mv` without `-f` works.** The fix (commit `baa37bff`, May 2014) shipped in git 2.0.1, but 2.0.1's release notes mention only the merge-recursive half of the same branch, so no RelNotes entry announces it. (2.3)
- **That HFS+ stores names in NFD needs a qualifier.** It stores its own decomposition, frozen at Unicode 3.2 (2.1 before Mac OS X 10.3), which leaves U+2000–U+2FFF and the CJK compatibility ideographs undecomposed. So it is a variant of NFD, as the brief said, not NFD itself. (1.3)
- **APFS wasn't always normalization-insensitive.** iOS 10.3 and the case-sensitive variant in the macOS Sierra developer preview were normalization-sensitive. The insensitive behaviour came with macOS High Sierra and iOS 11, with runtime normalization backported to iOS 10.3.3 and macOS 10.12.6. (1.4)
- **`core.precomposeUnicode` has two dates.** The setting arrived in git 1.7.12 (Aug 2012) but was set false at init until git 1.8.5 (Nov 2013), when init and clone started setting it true. git's docs still state no default. (1.10)
- **Windows per-directory case sensitivity first appeared in Insider build 17093**, with `fsutil` support in 17107 (per the blog). Microsoft Learn dates it to 17107. Its `fsutil file` reference doesn't document the subcommand. (1.7)
- **NVD lists the wrong fix version for CVE-2021-21300.** It names 2.30.1; the advisory, the release notes and the compare API all say 2.30.2. (2.9)
- **The docs contradict the source on `core.protectNTFS`.** At `v2.54.0` the docs say it is false outside Windows, but it has defaulted to true everywhere since git 2.24.1 (Dec 2019). (2.8)

**Research and agents (sections 3, 9)**

- **Basu et al. didn't test git.** The brief's list (cp, tar, rsync, zip, git, Dropbox) is off: git appears as the motivating CVE-2021-21300 (and CVE-2014-9390); the tested tools are tar, zip, cp (two invocations), rsync and Dropbox. (3.1)
- **No peer-reviewed follow-up by the same authors** was found; the follow-up is a 2025 slide deck. (3.2)
- **The 150 participants** in Binkley et al. 2013 are three groups (135 Loyola students, a 19-person subset of them, and 15 Kent State programmers), so the 2010 eye-tracking study had 15 people, not 150. (3.11, 3.12)
- **The 2009 study doesn't show camelCase is simply better:** the same data show camelCase was 13.5% slower; accuracy favoured camelCase, speed favoured underscores except for those trained in camelCase. (3.10, 3.12)
- **AIDev has grown:** v5 on Hugging Face (cutoff 31 Mar 2026) has 7,685,281 PRs, 961,168 repositories and six agents; earlier bibliographies cite 932,791 PRs and the 33,596-PR curated subset (`dead-code.md` 5.13, `import-cycles.md` 5.6), which is the paper's version. The >100-star `pull_request` table now has 361,296 rows. (9.8)
- **Agentic Refactoring v2 changed its numbers:** `dead-code.md` 5.18 cites v1 (15,451 refactorings; Rename Parameter 10.4%, Rename Variable 8.5%); v2 reports 51,412 instances, Rename Variable 7.6%, and Move Class 5.3%. (9.9)
- **cursor.com/docs/rules redirects to docs.grok.com** (Grok Build); `type-imports.md` 8.21 and `regex.md` 9.11 cite cursor.com/docs as Cursor's. (9.3)
- **OpenAI's Codex docs** now redirect from developers.openai.com to learn.chatgpt.com. (9.2)

**Tools, URLs and routers (sections 4, 5)**

- The tsconfig reference (`scratchpad/filenames-lit/C/text/ts-tsconfig-forceConsistentCasingInFileNames.md`) says TypeScript errors when a file is included "by a casing different from the casing on disk." The design notes and my run say it compares spellings in the program. My own earlier note that the option misses a single mis-cased import was too broad: it catches one whenever `include` also lists the file. (4.2)
- Vercel and Render say a case-only `git mv` fails silently on macOS. With git 2.54.0 on APFS it records the rename. (4.16–4.18)
- The lead on webpack's casing warning and the case-sensitive-paths plugin as used by CRA and Next.js: webpack's built-in warning needs two spellings; CRA used the separate plugin in development only, and Next.js removed it in 2019. (4.5–4.7)
- The lead asking for Oxlint, oxc-resolver and Biome equivalents: there are none for import case. (4.13, 4.14)
- Node and Bun disagree on the same input: Node loads twice, Bun once. (4.8)
- The Rollup lead was covered with Rolldown, which Vite 8 uses; Rollup itself was not run. (4.11)
- create-react-app moved from `facebook/` to `react/`; the old issue URL 404s to curl. (4.6)

**Conventions, bugs and costs (sections 6, 8)**

- **shadcn/ui moved to kebab-case:** It didn't move. Its component files were kebab-case by January 2023, and the maintainer's stated reason is "Just a personal preference." (6.9)
- **Deno's underscore rule has a reason in the guide:** It doesn't. The reason (Rust's module naming) comes from one contributor's issue reply, which also says the guide is for code contributed to Deno. (6.7)
- **JLS requires the file to match the class:** The spec says the host system "may choose to enforce" it; it's optional in the language. (6.12)
- **PEP 8 gives case-insensitive file systems as its reason:** It did until 2015, when the reason was removed as outdated; the lowercase rule stayed. (6.13)
- **Svelte has a component file-name convention:** No documented one; only the templates' `App.svelte` and `Counter.svelte`. (6.6)
- **Angular's 2025 change was about case:** It was about the `.component`/`.service` suffixes; kebab-case stayed. (6.2, 6.3)
- **Data on which case JS/TS projects use:** None found. (6.19)
- **Shared configs commonly enable a file-name rule:** Most don't; XO does, Vercel's archived guide did, canonical uses its own rules. Vite's React template now uses Oxlint with two rules, not ESLint. (8.26)
- **A single `git mv` can lose a case-only rename:** PR #28 in 8.6 says so, but in my run `git mv` recorded the rename; git has handled it without `--force` since 2014. The lost renames fit a plain file-system rename. (8.1, 8.2, 8.6)
- **Jest's wrong-case mocks:** The lead described them as a breakage; in Jest 29 they silently didn't mock, and Jest 30's fix is what broke tests. (8.16)

**The rules (section 7)**

- The lead that Oxlint's port matches unicorn: it doesn't. It has no directory check and no `$` exemption, exempts `Index.*`, trims trailing underscores, and doesn't lint `.TSX` files at all (7.8). For its first year its defaults were the reverse of unicorn's (7.7).
- unicorn's documented default (kebabCase) wasn't the code's default until v8.0.0 in 2019 (7.2).
- GitHub's "camelCase with one hump" isn't a camelCase check: the unescaped `.` lets any one character through, including `_` (7.11).
- Biome's docs say TanStack Start's `$` convention is supported, but bare `$.tsx`, flat routes (`posts.$postId.tsx`), `-` prefixes and `{-$slug}` still fail (7.14).
- eslint-plugin-github 6.1.2 vendors the rule yet still depends on `eslint-plugin-filenames` (7.10), and the vendored rule's `ignoreExporting` option can't be set (7.11).
- Oxc PR #24045 describes `lowercase` as rejecting separators, but at 1.96.0 the source and docs say it "Only rejects uppercase letters; separators are allowed." (7.8).
- unicorn's directory checking (v65) is listed as an improvement, not a breaking change, though it can report every file in a project (7.5).

**Ultracite's history (section 10)**

- **The brief says ESLint core runs `unicorn/filename-case`.** It hasn't since 7.10.0 (1 Aug 2026): the filter for CSS-only unicorn rules also drops rules that declare `languages: ['*']`, and `filename-case` has since unicorn 66 (10.4, and the same finding in 5.13). The ESLint `tanstack` preset's override, the 7.12.2 changelog line and the comment in `route-filenames.mjs` all still assume it runs.
- **Two draft notes assumed that unicorn's directory check, and the ESLint remix preset's lack of a route override, affect Ultracite's ESLint users.** Both are true of unicorn's rule (7.5, 8.22), but Ultracite's ESLint config doesn't run it (10.4), so today neither applies. They become live if the rule is restored.
- **The brief's summary, that the framework presets switch the rules off or loosen them for route files, holds only in part.** Biome's remix and tanstack presets turn the rule off under `routes/`; Oxlint's tanstack preset does too, but Oxlint's remix preset exempts only `routeTree.gen.ts`, and ESLint's remix preset has no file name override. The page exemption lives in the js-plugins preset and ESLint core, not in the astro preset, whose own override covers only Astro's virtual script files (10.2).
- **5.13 found that route files under `routes/` pass with the remix presets.** That held for the six names it tried; `app/routes/$postId.tsx` is reported by Oxlint core plus remix ("Rename the file to '$post-id.tsx'"), because Oxlint's port has no `$` exemption (5.13, 7.8, 10.10).
- **Biome's kebab-case and `requireAscii` came with the switch to Biome (#140), as the brief says,** but specifically from the PR's "Update with inspired rules" commit, which matches what Biome 1.8.3's ESLint migration writes for unicorn's default (10.3).
- **Issues #627 and #660 are not about file names.** They concern Oxlint's TypeScript config format and test titles; their commits only moved the rule's declaration (10.1).
- **Issue #287, which the 5.5.3 changelog cites for dropping Biome's `match` option, no longer exists** (404 through the API and the web); the commit `2bec669b` is the record (10.1).

## Unverified or dropped

**File systems and git (sections 1, 2)**

- **Why Apple chose case-insensitive as the default.** No Apple statement found. Third-party explanations (for example Eclectic Light) weren't used.
- **An Apple warning against case-sensitive volumes.** None found. Apple Developer Forums thread 763405 (_Is case sensitivity the default for any Mac?_) is behind a human check with no Wayback copy, so it wasn't read. Apple's Xsan articles about case-insensitive Xsan volumes were opened and dropped as off-topic.
- **Which software uses Linux casefolding.** Not looked into; left out of 1.9.
- **The git 2.30.2 announcement on lore.kernel.org.** Blocked by an Anubis challenge; the oss-security cross-post was used instead.
- **The 2014 `[ANNOUNCE]` mail on gmane.** gmane is dead and wasn't pursued; the release notes, the maintainer's blog and NVD cover it.
- **The registry key Windows uses to force case-insensitive lookups.** The blog mentions a global registry key without naming it, and I didn't find it named in the saved Microsoft pages, so it isn't named here.
- **Windows behaviour of `git mv` and `core.ignoreCase=false`.** Not tested; no Windows machine.

**Research and agents (sections 3, 9)**

- **Hora et al. ICSE 2018 class-level figures** (about 2–15% of classes with untracked changes; Move Class 12% of untracked changes) appear only on talk slides seen through a search summary; not used. The abstract's method-level numbers are used (3.9).
- **White, Krinke and Tan, _Establishing Multilevel Test-to-Code Traceability Links_ (ICSE 2020):** the UCL copy returned 403; its claim that naming conventions can have poor recall wasn't checked. Dropped.
- **Danilo Silva's PhD thesis (UFMG 2020)** was opened; its Move Class motivations (design reasons such as moving a class to a more fitting package) don't bear on naming conventions, so it isn't an entry.
- **Binkley et al. ICPC 2019 _To CamelCase or under_score_** is a one-page entry (p. 177) with the 2009 abstract, likely a most-influential-paper retrospective; not opened, not used.
- **Practitioner reports** of case-only import failures (Ionic support article, Hanselman's blog, assorted GitHub issues) turned up in searches; left to sections 4 and 8, which cite the ones they verified.
- **GitHub code-search totals** for `kebab-case` and `PascalCase` in agent files (tens of thousands) mostly match identifier rules; recorded in `scratchpad/filenames-lit/B/check/gh-search/code-search-counts.tsv` but not usable as rates. (9.6)

**Tools, URLs and routers (sections 4, 5)**

- **Expo Router URL case behaviour:** not in the docs I saved; not run.
- **Cloudflare Pages and Workers static assets:** the Pages serving docs I saved (`scratchpad/filenames-lit/C/text/cloudflare-pages-serving-pages.md`) say nothing about case; nothing else checked. GitHub Pages, Netlify's CDN path matching and AWS Amplify were not looked at.
- **Bun:** no docs found on case or module identity; only the behaviour in 4.8 and 4.11.
- **Turbopack, webpack (run), Rollup (JavaScript), Vite (run):** not run; webpack from source only.
- **Linux:** no run anywhere, so esbuild's Linux behaviour and import-x's unresolved report on Linux are reasoned, not observed.
- **TypeScript 7 (native):** #64098's claim about 7.0.2 not checked.
- **Oxc PRs #2475 and #3023, Node PR #8145:** linked from saved issues, not opened.
- **Next.js App Router case matching:** the 2020 PRs cover the pages router; not run.
- **Links:** 12 GitHub `blob` URLs answered 429 to curl (rate limit) and were confirmed through the contents API; `facebook/create-react-app/issues/240` answered 404 and was replaced by the `react/` URL, which answered 200.

**Conventions, bugs and costs (sections 6, 8)**

- vercel/next.js #20020 (empty template issue) and #57733 (not about casing): dropped after reading.
- Corpus projects zod, hono, trpc, radix, excalidraw and supabase: phrase searches (`differ only in casing`, `case-insensitive`, `case sensitive` plus import or rename) found no case-only rename or import-case bug reports; react-spectrum (8.13), shadcn-ui (8.5), astro (8.3, 8.4), vite (8.10–8.12), next.js (8.15) and vscode (8.7) did. Search outputs: `scratchpad/filenames-lit/E/check/search/corpus-case-search.txt`, `corpus-case-phrases.txt`.
- Found but not read: jestjs/jest #10398 (_Import should be case sensitive_, open, 19 comments) and PR #16459 (warn on casing, open); microsoft/TypeScript #21736 (case-sensitive imports, 29 comments); microsoft/vscode #94307 (duplicate target of #301054), #103444, #115705, #137256, #191845; storybookjs/storybook PRs #36108, #37895, #38065.
- Rails guides on autoloading: not fetched; Zeitwerk's README used instead (6.17).
- The Angular v20 blog post: 403 to curl; read from a Wayback copy (6.3).
- A documented two-step `git mv` workaround in an official project's contributing guide: GitHub code search found it only in small repos' CONTRIBUTING files, so I didn't cite one. The two-step rename is documented in PR #28 (8.6) and demonstrated in my check (8.1).
- Bulk-rename PRs with follow-up breakage: of the four read (8.19), only letta-code's has a documented follow-up (8.18). The rest of the 215 search results weren't read.
- Biome #3353 (`_404.tsx`) was classified from its title only (8.24).

**The rules (section 7)**

- Why GitHub's regex leaves the dot unescaped: the original lives in the private `github/github` repository (7.10).
- selaux/eslint-plugin-filenames' CHANGELOG.md (404) and how many projects still load it; npm download counts weren't consulted.
- The first-release dates of Biome PRs #2342, #3957 and #4321 and of the `style` promotion (#1978); only merge dates are given. #2342, #1811 and #4321 were seen as titles only.
- Running `match-exported`, `no-index` (ESLint 10 can't load the plugin) and eslint-plugin-check-file (not installed).
- Oxc #21569 (a proposal to split up Oxlint's unicorn plugin) lists `filename_case` among rules to move; dropped as not about behaviour.
- The GitLab project in unicorn #3581 was not opened (gitlab.com link only, through the issue).

**Ultracite's history (section 10)**

- **Issue #287** (cited by the 5.5.3 changelog) returns 404; what it said is unknown (10.1).
- **Whether dropping `unicorn/filename-case` from ESLint core was intended** isn't recorded; the commit's comment and changeset mention only CSS-only rules (10.4).
- **That Biome's migration produced Ultracite's Biome lines** is an inference from the commit name and the migration source; no message says so (10.3).
- **The ESLint `astro` preset couldn't be loaded** outside a project with `eslint-plugin-jsx-a11y` resolvable from the scratch folder, so `.astro` files weren't linted with ESLint in 10.10; the ESLint smoke test covers that preset in the repo.
- **`ultracite check`'s own handling of the ESLint crash in 10.12** wasn't run; only `eslint .` with the preset was.
