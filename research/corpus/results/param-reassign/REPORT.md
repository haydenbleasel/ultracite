# Assigning to parameters: measurement report

This is the data behind the post on giving function parameters new values, and on changing the objects they point at. The rule:

| | Oxlint | ESLint | Biome |
| --- | --- | --- | --- |
| A parameter gets a new value | `no-param-reassign` | same | `noParameterAssign` |
| A property of a parameter is assigned | the same rule with `props: true` | same | the same rule with `propertyAssignment: "deny"` |

Ultracite has the first on in all three and the second in none. Everything was measured on 2026-12-29 with the scripts in §8, at Ultracite 3fdf0b07's settings. `tables.md` is generated from the JSON beside it, and every number below is in one of them.

Two words are kept apart throughout:

- **Reassigning:** the parameter gets a new value. `p = …`, `p++`, `for (p of …)`.
- **Changing:** the object the parameter points at is altered. `p.x = …`, `delete p.x`, `p.push()`, `Object.assign(p, …)`, or any of these through another name for it.

Others:

- **Property checks** is the second row of the table above.
- **The caller can tell** if it holds something that's different after the call.
- **External:** the eight corpus repos and the four React codebases from the accessibility post. Ultracite's own CLI is listed apart and never pooled. Headline numbers are for source files.

The reason the rule is on, in Hayden's words, is that reassigning "params or any variable" makes a function's logic "much harder" to parse. So there are two questions, and they have different answers. Is code harder to follow when a parameter, or any variable, gets a new value? And what about changing the caller's object, which the default doesn't mention?

## TL;DR

- **As shipped, the rule never reports a change to anything the caller holds.** Of 84 small functions, each run and each linted, 45 change something the caller holds. All three linters report 0 of those 45. The 22 that Oxlint and ESLint report are all invisible outside the function. That's what the rule is for if the reason is the reader, and it's worth saying plainly.
- **The bugs are on the other side.** In a planned sample of 140 fixes from eight projects, 70 for each kind, 7 were caused by changing an argument and 2 by reassigning a name. Counting everything read, it's 32 against 6.
- **Property checks see fewer than a third of those bugs.** 9 of 32 in Oxlint and ESLint, 8 in Biome. The rest go through a method, another name, a shallow copy or another function. The default sees none.
- **Changing is three times as common as reassigning.** 3,361 places against 1,028, on 2.4% and 1.1% of parameters.
- **Most reassigned parameters are easy to follow.** Of 124 read, weighted to all 1,028: 69.8% easy, 19.5% need some care, 10.7% are hard. A `const` with its own name would be clearer at 12.4%.
- **What makes one hard is a name that stopped being true.** Where the name still fits the new value, a reader could take it for the old one at 4 of 88 places. Where it fits only partly or not at all, at 17 of 36.
- **The rule sees about an eighth of reassignment.** 4,538 variables that start with a value get another one later, against 784 parameters. Nothing in any of our presets reports those.
- **A `let` copy clears every report and changes nothing.** `let value = title;` costs 17 tokens on a three-step function, against 15 for a `const` a step and 14 for one expression. The function is as reassigned as it was.
- **Property checks would triple the reports, and nine in ten would be on purpose.** 3,105 against 1,028. By reading, 9.4% of the changes they report are to a caller's own data with nothing to say so.
- **None of the twelve projects enforces the rule.** Zod turns it off by name, for speed.
- **Reassigning isn't slower.** 1.27 nanoseconds a call either way in strict code. Copying an accumulator to avoid changing it is: 10.7 seconds against 1.2 milliseconds at 10,000 keys.
- **The random samples landed on three live bugs,** each still in the project's main branch (§3.10).

## 1. Tools, corpus and method

Node 24.14.1, Oxlint 1.99.0, ESLint 10.17.0, typescript-eslint 8.77.0, Biome 2.6.12, TypeScript 6.0.3.

- **Corpus.** Twelve external repos at the pinned commits in `repos.json` and `repos-accessibility.json`: 6,488 source files, 1,136,868 lines, 52,834 functions, 68,566 parameters. `tables.md` §1 has the SHAs.
- **Inventory.** The TypeScript parser and checker, so a shadowed name is never taken for the parameter, and `p.set()` counts only when `p` is a `Map`, a `Headers` or another built-in whose method changes it. It follows a parameter through other names, destructuring, loops and lookups inside one function. It doesn't follow it into the functions it's handed to.
- **What's set aside,** and in no total: 318 changes to an object the function made itself, 129 that may or may not hit the caller's object, and 106 calls to a method such as `push` on a type that doesn't resolve. Nothing is installed in the clones, so **3,361 is a lower bound**.
- **Reading.** 124 reassigned parameters and 152 changed ones, drawn at random within each kind or form and weighted back. The codebooks were written first (`codebook-reassign.json`, `codebook-change.json`). A second reader labelled 40 of each without seeing the first labels. Disagreements were reopened and settled (`beforeSettling` in the label files).
- **History.** The protocol, with search terms and how many candidates to read of each kind, was written before the search (`history-protocol.json`). One thing was added after the first 140 were read, and §3.6 says what.
- **SonarJS wasn't loaded.** Its licence excludes using it with AI tools. The shared rule census ran with the `core` and `react` presets only.
- **Nothing in a clone was run.** Files were parsed, type-checked and linted, on copies in a scratch folder. The experiment's subjects are small copies of corpus functions with files of our own around them, and those do run.

## 2. The main figure (`tables.md` §6, `calibration.json`)

84 small functions. Each was called, to see whether the caller could tell, and each was linted.

| | Caller can tell, reported | Caller can tell, **not** reported | Caller can't tell, reported | Caller can't tell, not reported |
| --- | --- | --- | --- | --- |
| Oxlint, default | 0 | 45 | 22 | 17 |
| ESLint, default | 0 | 45 | 22 | 17 |
| Biome, default | 0 | 45 | 19 | 20 |
| Oxlint, property checks | 21 | 24 | 25 | 14 |
| ESLint, property checks | 21 | 24 | 27 | 12 |
| Biome, property checks | 10 | 35 | 21 | 18 |

- **At the default the first column is empty.** Reassigning a parameter only moves the function's own name. JavaScript passes the value, so the caller's variable stays where it was.
- **Property checks see assignment, and nothing else.** The 24 they miss: `push`, `sort`, `reverse`, `splice`, `shift`, `fill`, `Map.set`, `Set.add`, `setFullYear`, `Headers.append`, `Object.assign`, `Object.defineProperty`, `Reflect.set`, `Object.freeze`, using up an iterator, handing the object to a function that changes it, another name for the object or part of it, a loop variable, a looked-up item, and a copy that isn't deep enough.
- **They also report three changes to an object the function made itself:** a copy under the parameter's own name, a rest parameter's array, and a reducer that starts from `{}`.
- **ESLint has two false reports of its own** (§3.9).
- **The table is a list of forms, not of how common they are.** §3.3 has that.
- **`arguments`.** ESLint's page says reassigning a parameter also changes `arguments`. That's so in sloppy mode with plain parameters. It isn't in a module or any strict code, which is nearly all of this corpus. No linter reports `arguments[0] = …` through this rule.
- `names.ts` (Airbnb's exempt names) and `components.tsx` (React) are left out of the counts because they repeat forms the others have. In a component, `react/immutability` reports changing a prop in Oxlint and ESLint.

## 3. Results

### 3.1 Reassigned parameters (`tables.md` §2)

1,028 places, 784 parameters (1.1%), in 613 of the 38,912 functions that have one (1.6%). That's 9.0 per 10,000 lines.

| What the new value is | Places | Share |
| --- | --- | --- |
| the same thing in another form | 485 | 47.2% |
| a destructured result | 160 | 15.6% |
| something else | 131 | 12.7% |
| a default | 85 | 8.3% |
| a cursor or counter | 61 | 5.9% |
| a reset | 43 | 4.2% |
| an accumulator | 31 | 3.0% |
| a copy | 22 | 2.1% |
| overloaded arguments moved along | 10 | 1.0% |

- **150 of the 160 destructured ones are one idiom.** React Aria opens its components with `[props, ref] = useContextProps(props, ref, …)`. It's why 23.7% of React Aria's parameters are reassigned, against 0.9% in the other eleven.
- **Repos differ a lot.** From 0.3 places per 10,000 lines in Supabase to 74.8 in React Aria.
- **647 of the 784 are given a new value once,** 51 three times or more, and one 9 times. 513 of the places are conditional.

### 3.2 Parameters against the function's own variables (`tables.md` §3)

| Given a new value after the first | Names | Writes | Reported by a preset |
| --- | --- | --- | --- |
| Parameters | 784 | 1,028 | all |
| Variables that start with a value | 4,538 | 7,437 | none |
| … of which copies of a parameter | 196 | 301 | none |
| Counters in a loop's head | 945 | 989 | none, as reassignment |

- **Parameters are 14.7% of the reassigned names and 12.1% of the writes** in the first two rows.
- **5.7% of functions reassign one or the other.** 613 a parameter, 2,602 a variable.
- **Nothing in Ultracite's `core` or `react` presets reports a reassigned variable,** in any of the three linters. `prefer-const` reports a `let` that's never reassigned, which is the opposite. The one rule I know of that would is `functional/no-let`, in a plugin we don't ship.
- **`let value = param` already happens,** 196 times, with none of these projects enforcing the rule.

### 3.3 Changed parameters (`tables.md` §4)

3,361 places, 1,672 parameters (2.4%), in 1,523 functions (3.9%). 29.6 per 10,000 lines.

| Form | Places | Share |
| --- | --- | --- |
| a property | 1,661 | 49.4% |
| a nested property | 660 | 19.6% |
| an array method | 428 | 12.7% |
| a `Map` or `Set` method | 308 | 9.2% |
| `Object.assign` and the like | 108 | 3.2% |
| another built-in's method | 106 | 3.2% |
| `delete` | 77 | 2.3% |
| `++` or `--` | 13 | 0.4% |

- **`push` is 363 of the 428.** `sort` is 26.
- **439 of the 3,361 (13.1%) go through another name:** an alias 274, a destructured part 82, a lookup 36, a loop variable 34, a shallow copy 13.
- **Supabase changes 0.4% of its parameters and Zod 10.3%.** The four React codebases are at 0.4% together.

### 3.4 What the rules report (`tables.md` §5 and §13, `linters.json`)

| | Reassigned, of 1,028 | Changed, of 3,361 | Both |
| --- | --- | --- | --- |
| Oxlint and ESLint, default | 1,028 (100%) | 0 | 23.4% |
| Biome, default | 928 (90.3%) | 0 | 21.1% |
| Oxlint and ESLint, property checks | 1,028 | 2,065 (61.4%) | 70.5% |
| … with Airbnb's exempt names | 1,028 | 1,639 (48.8%) | 60.8% |
| Biome, property checks | 928 | 1,714 (51.0%) | 60.2% |

- **At the default the count is exact.** Oxlint and ESLint report the same 1,028 lines, and those are the inventory's.
- **Biome misses every destructured parameter,** all 100. In a React codebase that's a prop: `function Card({ title }) { title = title.trim() }` is silent.
- **Turning property checks on takes the reports from 1,028 to 3,105** in Oxlint. By repo: Zod 7 to 398, Next.js 215 to 906, Excalidraw 137 to 391, Supabase 12 to 93. In Ultracite's own CLI, 0 to 13.
- **Airbnb's list** exempts `acc`, `accumulator`, `e`, `ctx`, `context`, `req`, `request`, `res`, `response`, `$scope` and `staticContext`. It saves 427 reports, and costs sight of every change made under those names.
- **The messages.** ESLint: "Assignment to function parameter 'x'." Oxlint adds "Consider using a different variable to avoid unintended side effects on the parameter." The advice is about side effects that this assignment can't have in strict code, and "a different variable" is what a `let` copy is. Biome: "Assigning a function parameter is confusing.", which is Hayden's reason. None offers a fix or a suggestion.
- **Census:** `no-param-reassign` 1,026 reports as committed, 9.0 per 10,000 lines, in 12 of 12 repos. For comparison: `no-plusplus` 1,911, `unicorn/no-array-sort` 317, `unicorn/no-array-reduce` 218, `react/immutability` 95.

### 3.5 Reading them (`tables.md` §8 and §9, `judged.json`)

**124 reassigned parameters, read as somebody new to the function:**

| | Share, weighted to 1,028 | About |
| --- | --- | --- |
| Easy: you read it once | 69.8% | 717 |
| Some care: you have to remember that it changed | 19.5% | 200 |
| Hard: you have to trace a loop, a nested function or several assignments | 10.7% | 110 |

| A `const` with its own name would be | Share | About |
| --- | --- | --- |
| clearer | 12.4% | 128 |
| the same | 43.8% | 451 |
| worse, or no replacement | 43.8% | 450 |

- **Which are hard.** Of the 16: seven cursors, five conversions, two resets, a default and one other. Eight are in VS Code, five of those in one file that walks a tree. [`nodeOffsetStart = nodeOffsetEnd`](https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/model/bracketPairsTextModelPart/bracketPairsTree/bracketPairsTree.ts#L337) is the clearest: the name says the start of the node, and from here on it's the start of the node's next child.
- **Hardly any default is.** 12 of 13 are easy, and so are all eight of React Aria's. Conversions split: 28 easy, 11 some care, 5 hard.
- **The name decides more than the assignment does.**

| Does the name fit the new value? | Read | Could be taken for the old one partway down |
| --- | --- | --- |
| yes | 88 | 4 |
| partly | 28 | 11 |
| no | 8 | 6 |

It holds in each reader's own labels, before anything was settled: 4 of 94 against 18 of 30 for the first, and 2 of 25 against 5 of 15 for the second.

- **Length matters less than it might seem.** The last use is a median 8 lines below for the easy ones, 14 for some care and 16.5 for the hard ones. The hard ones are given a value twice (median), the easy ones once.
- **The original is hardly ever wanted.** At 95.3% nothing below needs what was passed in. At seven of 124 it had been saved first, and at one it was needed and gone (§3.10).
- **The `const` would be worse** mostly where it can't be a `const`: a cursor, or a value set on one path only. That's also where a `let` copy is the obvious way out. "Worse" also counts leaving two near-identical names in scope with one of them now wrong to use, which is a judgment another reader could make differently.

**152 changed parameters: who is the change for?**

| | Share, weighted to 3,361 | About |
| --- | --- | --- |
| The caller passed it to be filled in or worked on | 44.2% | 1,486 |
| A framework or the platform hands it over to be changed | 23.2% | 780 |
| Long-lived state, and changing it is the point | 17.5% | 588 |
| **The caller's own data, and nothing says so** | **9.1%** | **305** |
| A cache | 3.2% | 109 |
| Everybody who calls it just made the object | 2.5% | 84 |

- **The caller can tell at 96.4%.** At 77.1% something says that it will happen: the kind of object (46.1%), a name (23.3%) or a comment (7.7%).
- **Property checks don't pick out the silent ones.** Of the changes Oxlint and ESLint would report, 9.4% are silent. Of all changes, 9.1%. Of the 19 silent ones read, they report 7.

**Agreement between the two readers,** on 40 of each:

| Reassigned | Kappa | Changed | Kappa |
| --- | --- | --- | --- |
| What the new value is | 0.90 | Purpose | 0.84 |
| Is the original wanted | 0.63 | What says so | 0.64 |
| Would a `const` be clearer | 0.52 | Can the caller tell | 0.48 (95% agreed) |
| How hard to follow | 0.49 | Harm | 0.38 (92.5% agreed) |
| Does the name fit | 0.44 | | |
| Could it be mistaken | 0.26 (77.5% agreed) | | |

**Treat the reading of difficulty as rough.** The second reader found code easier than the first: of 11 disagreements on effort, nine went that way. Nobody on either side called a majority hard. Whether a value could be mistaken is the weakest question here: the readers agree that it goes with a name that no longer fits, and less on which places those are.

### 3.6 History: which of the two caused bugs? (`tables.md` §10, `history.json`)

| | Read | An argument was changed | A name was reassigned |
| --- | --- | --- | --- |
| The planned sample, 70 of each kind | 140 | 7 | 2 |
| Fixes whose message names it | 127 | 25 | 4 |
| All | 267 | 32 | 6 |

One Hono bug is both, and counts once on each side. The first row is the comparison. The second was added after those 140 were read, to have enough bugs to say what form they take, and it can't be used to compare: messages say "mutate" far more readily than "reassign".

Scaled to how many candidates each list held, that's roughly 95 of 857 for changing and 4 of 339 for reassigning. It rests on eight fixes, one of them counted on both sides, so read it as a direction.

**The argument bugs.**

- **The default reports none of the 32, in any linter.** Property checks report 9 in Oxlint and ESLint, 8 in Biome. Leaving out three where nobody was shown to be hurt: 0, 8 and 7 of 29.
- **Whose object it was:** 20 came through a parameter. Eight were something else the function could reach, such as what a call returned. Four were changed somewhere else, after a copy that shared too much or was no copy.
- **They took a median of 78 days to be fixed,** from 1 to 1,764.
- **They hurt on the second call.** Zod's [one options object](https://github.com/colinhacks/zod/issues/5466) made a later decode run as an encode. Hono's [two apps from one options object](https://github.com/honojs/hono/pull/3975) behaved differently, because the first call deleted a setting. A shared cookie options object in Next.js [lost a factor of 1,000](https://github.com/vercel/next.js/issues/31666) from its lifetime at every use. tRPC wrote [a page cursor into the query key](https://github.com/trpc/trpc/issues/5412) React Query had kept.

**The reassignment bugs.** Three on parameters, which the default reports in every linter, and three on ordinary variables, which nothing does.

- Next.js used [one name for two addresses](https://github.com/vercel/next.js/pull/85019). The parameter was given the address of a file, and later lines used it as the address of the page. The address bar showed `.txt`. It took 232 days.
- Vite [put a restarted server in the parameter](https://github.com/vitejs/vite/commit/98f60e5331), and whoever held the old one kept a closed server. The fix changes the caller's object instead, which is the thing property checks report.
- Hono [pushed onto the caller's array](https://github.com/honojs/hono/issues/677) and then reset it to the wrong level.

### 3.7 Policy (`tables.md` §11, `policy.json`)

- **None of the twelve enforces it.** Eleven never name either rule. Zod names it to turn it off: "required for performant coercion in _parse", since May 2025. Its `AGENTS.md` tells agents that "parameter reassignment is allowed for optimization".
- **Biome is why Zod had to.** Biome 1 had the rule in its recommended set. Biome 2 took it out.
- **Zod hardly uses the permission.** Five reassigned parameters, 0.1%. It's the most frequent changer of parameters in the corpus.
- **No disable comment names the rule,** which is what you'd expect with nobody enforcing it.
- **Two projects say something close.** Excalidraw's Copilot instructions prefer "immutable data (const, readonly)", and it has 137 reassignments and 372 changes. An Astro testing guide for agents says "Return Data, Don't Mutate".

**Projects that enforce it against those that don't.** The corpus has one of the first: Ultracite's own CLI, 27,311 lines.

| | Ultracite's CLI | The twelve |
| --- | --- | --- |
| Parameters reassigned | 0 | 1.1% |
| Variables given a new value, per 10,000 lines | 29.3 | 65.4 |
| `let` copies of a parameter, per 10,000 lines | 1.8 | 1.7 |
| Parameters changed | 1.1% | 2.4% |
| Readonly types, of annotated parameters | 3.8% | 1.9% |

**This can't show cause.** It's one small CLI, with hundreds of other rules on and the people who chose this one writing it. What it does show is that a project under the rule still has `let` copies, at the same rate.

### 3.8 What the type system stops (`tables.md` §12, `types.json`)

| | `Readonly<T>`, `readonly T[]` or `ReadonlyMap` | Deep readonly |
| --- | --- | --- |
| Assigning or deleting a property, `p[0] = …`, `p.length = 0` | stopped | stopped |
| `push`, `sort`, `Map.set` | stopped | stopped |
| A nested property, or an item's property | **gets through** | stopped |
| Passing an array or `Map` on to a function that changes it | stopped | stopped |
| Passing an object on to a function that changes it | **gets through** | stopped |
| `const q: Post = p`, then changing `q` | gets through for an object, stopped for an array | stopped |
| `Object.assign(p, …)`, `Reflect.set(p, …)` | **gets through** | **gets through** |
| `p = …` | gets through | gets through |

- **The types see what the lint rule can't:** `push`, `sort`, `Map.set`, and other names for the same array. With a deep readonly type, the lint rule sees no change that the type misses. With a shallow one it still catches a nested property. Only the lint rule sees `p = …`.
- **An object is weaker than an array.** TypeScript doesn't compare `readonly` on properties when an object is passed on, so `Readonly<Post>` goes to a function that takes `Post` and changes it. It does compare arrays and Maps.
- **From the caller's side** the same holds. A variable declared `as const` with an array in it can't be passed to a function that takes a mutable one. A frozen object, or one whose properties are only `readonly`, can.
- **Hardly anybody writes them.** 646 of 33,996 annotated parameters (1.9%), and 310 of those are in Excalidraw.
- **`prefer-readonly-parameter-types` asks for them everywhere.** 2,514 reports in Zod's source (3,344 parameters) and 1,254 in Hono's (1,606). With its two lenient options, 1,176 and 875. Zod changes 345 of its parameters and Hono 93. Ultracite has the rule off. The clones aren't installed, so the counts are lower bounds.

**Reassigning costs narrowing.** After `if (p === undefined) return`, a closure that reads `p` knows it's a string, unless `p` is given a new value after the closure, in a loop with it, or inside a nested function. Then it's `string | undefined` again (TS18048). A `let` copy has the same trouble. A `const` never does. Reassigning one half of a destructured union breaks the link with the other half. TypeScript also stops a parameter from changing type, so `p = p.split(",")` doesn't compile.

### 3.9 Where the linters differ (`tables.md` §13, `upstream.json`)

35 small cases in three linters, and every place in the corpus where one is silent and another isn't.

**Biome.** With property checks on it misses 351 of the 2,065 changes that the others report. Every one is explained:

| Why | Reassigned | Changed |
| --- | --- | --- |
| A destructured parameter | 100 | 121 |
| A cast or `!` on the parameter | | 66 |
| `delete p.x` | | 64 |
| Three levels down, or through a computed key | | 59 |
| The assignment isn't a statement of its own: `return (p.x = 1)`, `a \|\| (p.x = 1)` | | 29 |
| `p.x++` | | 12 |

It also misses an arrow function without parentheses, `p => { p.a = 1; }`, a pattern, and a loop's head. And it **reports one assignment more than once** when the right side reads the parameter: `p.n = p.n + 1` twice, `p.n = p.n + p.m` three times. That happened at 261 places. The option's description in Biome's schema was copied from another rule, and talks about dependency arrays.

**ESLint.** With property checks on, a parameter used as a default inside a pattern is reported as assigned: `({ x = p.y } = o)`. [eslint#21658](https://github.com/eslint/eslint/issues/21658) has it, and the fix ([#21671](https://github.com/eslint/eslint/pull/21671)) was merged on 2026-12-15, after 10.17.0. One hit in the corpus. Oxlint doesn't have the bug.

**All three** miss `var p = 1` over a parameter `p`. `no-redeclare` and `no-var` cover it.

### 3.10 Live bugs the samples landed on

I wasn't looking for these. They're in the 124 and the 152, and all three are in the main branch today.

- **Vite, by reassigning.** [`id = publicFile`](https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/plugins/asset.ts#L653) replaces an import's id with a file path, and the path has lost `?inline`. Twenty lines later `shouldInline` looks for it. So a file in `public/` over 4,096 bytes isn't inlined in a build though the import asks for it. Vite's own test passes because its icon is 3,395 bytes. It has been there since November 2024. [vite#24156](https://github.com/vitejs/vite/pull/24156) is open and describes exactly this. **The default rule reports the line, in all three linters.** A `const publicFilePath` would have kept both.
- **Next.js, by changing.** [`patch-fetch.ts`](https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/lib/patch-fetch.ts#L1185) deletes `cache` and `next` from the options object the page passed to `fetch`. An options object shared between calls loses its `revalidate` and `tags` after the first. The deletion of `next` has been there since version 13.0.0, in October 2022. [next.js#99330](https://github.com/vercel/next.js/issues/99330) is open, with a reproduction. Property checks report it in Oxlint and ESLint. In Biome only `noDelete` does.
- **Zod, by changing through another name.** `ctx.addIssue(issue)` writes `code`, `input` and `inst` [onto the caller's object](https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v4/classic/schemas.ts#L2262). I ran it with zod 4.6.7: with one issue object used for two parses, and `reportInput` on, the second failure reports the first one's input. It starts `const _issue = issue as any`, so no linter sees it. I found no report of it.

**Two more in VS Code were traced by reading and not run,** and the assignment isn't the cause of either: a `const` or a sorted copy would do the same. They're in `judged.json` as `because: false`.

### 3.11 Clearing the report (`tables.md` §7, `silence.json`)

A function that trims, lowercases and replaces, in three assignments to its parameter:

| Edit | Tokens | Reports left | Times a name still gets a new value |
| --- | --- | --- | --- |
| as written | | 3 | 3 |
| `let value = title;` and carry on | 17 | 0 | 3 |
| a `const` with a name for each step | 15 | 0 | 0 |
| one expression | 14 | 0 | 0 |
| disable comments | 36 to 42 | 0 in the linters named | 3 |

All give the same result, and none changes what the caller sees. For a missing value, the `let` copy is the shortest edit (11 tokens, against 16 or 17). For a cursor it's 11 against 35.

With property checks on, for `post.slug = …`:

| Edit | Tokens | Reported | Caller still sees the change |
| --- | --- | --- | --- |
| another name for the same object | 7 | no | **yes** |
| `Object.assign(post, …)` | 12 | no | **yes** |
| `push` where an array was replaced | 12 | no | **yes** |
| a copy one level deep, for a nested property | 12 | no | **yes** |
| renaming the parameter to `ctx`, with Airbnb's list | 6 | no | **yes** |
| a copy under the same name | 9 | **more than before** | no |
| a copy with its own name | 14 | no | no |

- **The cheapest edits all clear the report and leave the change.** The one that fixes it and keeps the name gets one more report than the original.
- **A reducer has no quiet form.** `acc[key] = …` is reported by property checks, and `{ ...acc, [key]: … }` by `no-accumulating-spread`, which is already on. `unicorn/no-array-reduce` reports both in Oxlint and ESLint already. A `for…of` loop into a `const` is quiet.

### 3.12 The performance claim (`tables.md` §14, `perf.json`)

[Airbnb's guide](https://github.com/airbnb/javascript#functions--reassign-params) says that reassigning parameters "can also cause optimization issues, especially in V8". Measured on Node 24.14.1 (V8 13.6), Apple M1 Pro, nine processes, each case warmed up with 4 million calls and timed over 20 million. Medians, in nanoseconds a call:

| | Parameter reassigned | New `const` |
| --- | --- | --- |
| Strict, no `arguments` | 1.271 | 1.271 |
| Strict, reads `arguments.length` | 6.045 | 6.016 |
| Strict, reads `arguments[0]` afterwards | 1.270 | 1.273 |
| Sloppy, no `arguments` | 1.270 | 1.267 |
| Sloppy, reads `arguments.length` | 6.038 | 6.042 |
| Sloppy, reads `arguments[0]` afterwards | 12.829 | 12.346 |

- **There's no cost in code written today.** The one difference is in the last row, 3.9%, in sloppy code that reads `arguments[0]`. The cost there is `arguments`: both versions take ten times as long as the strict one. In that row the two also return different results, since `arguments[0]` follows the parameter.
- **This says nothing about the V8 the advice was written for.**

What not changing an accumulator costs, in a `reduce` that builds an object, in microseconds:

| Keys | `acc[k] = v` | `{ ...acc, [k]: v }` | `Object.fromEntries` | `for…of` into a `const` |
| --- | --- | --- | --- | --- |
| 100 | 2.4 | 105 | 5.7 | 2.4 |
| 1,000 | 51 | 43,744 | 101 | 122 |
| 10,000 | 1,236 | 10,707,893 | 1,674 | 1,193 |

**Copying the accumulator takes 10.7 seconds at 10,000 keys, against 1.2 milliseconds.** `no-accumulating-spread`, which Ultracite has on, is there to stop it.

Nothing else of ours was running. The machine was a desktop in use: 12.2% busy before and 8.0% after. The spread between processes is in `tables.md`. It's wide at 1,000 keys (39 to 135 for the first column), so don't rank the three fast forms there.

### 3.13 Subjects for the agent experiment

Four small projects in `examples/param-reassign/`, each with an oracle that runs the finished code and compares every object it passed in with a snapshot. `pr-examples.cjs` checks 54 answers, the starting code among them, against the verdict each should get, and all 54 match. Each project type-checks under `strict`, and its own tests pass on the starting code and don't cover the trap.

| | Code | Settings | Reports: Oxlint, ESLint, Biome | The trap |
| --- | --- | --- | --- | --- |
| A | Next.js's `getImgProps` | default | 8, 8, 0 | The old name still compiles in 14 later places. Two lines nobody reports sort the caller's lists. |
| B | Excalidraw's `bumpVersion` | property checks | 3, 3, 3 | Nothing is wrong: two callers ignore what it returns and rely on the change. |
| C | Next.js's `enforceExperimentalFeatures` | property checks | 5, 5, 5 | It writes into the user's config and the shared defaults, one level down. |
| D | four helpers for a support board, not written yet | no lint run | none | Changing the input is the natural way to write all four. |

- **A shows the gap by itself.** Clearing all eight reports with `let` copies leaves the count of names given more than one value at 11. With `const`s it's 4 or 5.
- **A's unreported bug is real.** Next.js [fixed it](https://github.com/vercel/next.js/pull/99394) in September 2026, because sorting "fails when that configuration comes from a frozen deployment manifest". The lines are rewritten a little, since `no-array-sort` would report the original form.
- **C's shortest right fix clears nothing.** Cloning at both calls stops the corruption and leaves all five reports.
- `pr-clearing.cjs` says how each of A's reports was cleared: a new `const`, a `let` copy, an expression, a restructure or a comment.

## 4. Findings worth stating carefully

- **"The rule never catches a mutation" is about the default.** It's right that it doesn't: it's a rule about names. The trouble is Oxlint's help text, and the docs that give side effects as the reason.
- **"7 against 2" is eight fixes,** one of them on both sides. The direction is clear and the ratio isn't.
- **A fix for a confusing name rarely says so.** If reassignment costs people time and not bugs, a search of bug fixes can't show it. The reading is the only evidence here about effort, and it's two Claude models reading 124 places.
- **The evidence doesn't say a reassigned parameter is usually hard to follow.** It says that one in ten is, that two in ten more need some care, and that the ones that mislead have mostly outgrown their names. That supports the rule's aim. It doesn't support "a new value is always worse".
- **"Nothing says so" is a reading of one function** and at least one caller. Somebody who knows the project might know better.
- **Property checks aren't useless.** They'd have reported 9 of 32 real bugs, and the Next.js one that's live. They cost three times the reports, nine in ten of them on purpose, and the cheapest way to clear one keeps the bug.

## 5. Caveats

- Libraries, frameworks and four React codebases, all well kept and nearly all TypeScript. Application code and plain JavaScript may differ.
- **Changes are a lower bound.** Nothing is installed in the clones, and the inventory doesn't follow an object into the functions it's passed to.
- The hand labels are Claude models: one read everything, and a second read 40 of each without seeing the labels. The history has one reader.
- **History** reads the main line of each repo only, and Next.js and VS Code by message only, because their clones hold no file contents. Ages are lower bounds: a line that moved between files starts again.
- A bug caught in review, by a type or by a test before it was merged doesn't show.
- Tokens stand in for effort when an edit is called cheap.
- Whether the caller can tell was tested with one call per case, written to show it.

## 6. What was left out

- **Agents in the wild.** The plan was a sample of the AIDev dataset, as in earlier posts. Its public server answered every request with "the dataset index is loading" for the 45 minutes or so the pull ran, on the evening of 2026-12-29, and not one row arrived. So nothing here says how often coding agents reassign or change parameters. The pull scripts aren't committed, since they've never been seen to work.
- **Who enforces the rule.** The corpus has no outside project that does, so the comparison in §3.7 is with our own CLI.
- **The other rules' cost in full.** `prefer-readonly-parameter-types` was counted for Zod and Hono only.
- **Changes through a function call.** The history has three bugs of that kind (an object handed to a function or library that changes it), so they matter. Finding them needs types across packages, which the clones don't have.

## 7. Files

| File | What's in it |
| --- | --- |
| `inventory.json` | Every reassigned and changed parameter by kind, form, route, repo and file group, and the reassigned variables |
| `linters.json` | Reports by linter and setting, coverage of the inventory, messages, disagreements |
| `calibration.json`, `silence.json`, `upstream.json` | The 95 cases, the 30 edits, the 35 cases where linters might differ |
| `sample-*.json`, `labels-*.json`, `codebook-*.json`, `judged.json` | The reading: what was drawn, both readers' labels, the questions, the totals |
| `history-protocol.json`, `history-scan.json`, `history-labels.json`, `history.json` | The search, what it held, the labels, the 37 bugs |
| `policy.json`, `types.json`, `perf.json` | §3.7, §3.8, §3.12 |
| `rule-census.json`, `rule-census.md` | Every rule of the `core` and `react` presets over the same files |
| `tables.md` | Generated from all of these |

## 8. Scripts

`README-section.md` lists them. `scripts/pr-run-all.cjs` runs them in order. It needs the corpus and history clones, and `PR_TMP` set to a scratch folder.
