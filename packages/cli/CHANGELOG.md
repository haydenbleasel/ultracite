## 8.4.4

### Patch Changes

- 2ee9b47: `ultracite fix --claude` and `--codex` now tell the agent not to clear `no-param-reassign` by copying the parameter into a `let` that changes later, since that keeps the problem the rule reports. The agent is asked to give each new value its own `const` with a name that says what it holds, or to leave the issue for you if that would be harder to follow. In our [experiment](https://www.ultracite.ai/research/param-reassign), all eight runs made the `let` copy without this rule, and none did with it.
  
  Expect larger edits for these reports.
- 53676d0: `ultracite fix --claude` and `--codex` now print the agent's message from every attempt at a file. After a retry, only the last attempt's message was shown. That one often covers just the retry, such as "turned the function into an arrow function, no other code changed", so what the agent changed and noticed on the first attempt was lost.
- eef38da: Remove ESLint's editor actions when a project moves off ESLint, so VS Code and Zed do not keep running it on save. They stay while any folder of the project still has an ESLint config.
- 23375aa: Update typescript-eslint to 8.79.0 and the ESLint plugins, and turn on the rules they add. ESLint itself stays at 10.17.0.
  
  New rules in `ultracite/eslint/type-aware`:
  
  - [`@typescript-eslint/no-unnecessary-type-annotations`](https://typescript-eslint.io/rules/no-unnecessary-type-annotations) reports a type that TypeScript infers anyway, such as `Counter` in `let counter: Counter = new Counter()`. `ultracite fix` removes it.
  - [`@typescript-eslint/no-misleading-return-type`](https://typescript-eslint.io/rules/no-misleading-return-type) reports a return type that includes something the function never returns, such as `string | null` on a function that always returns a string.
  - [`@typescript-eslint/no-unsafe-never`](https://typescript-eslint.io/rules/no-unsafe-never) reports a value typed `never` used as another type. That is code TypeScript believes can't run, so nothing about it is checked.
  - [`@typescript-eslint/restrict-comparison-operands`](https://typescript-eslint.io/rules/restrict-comparison-operands) reports `<` and `>` on objects that have no `valueOf()`, which compares strings like `"[object Object]"`.
  
  `@typescript-eslint/prefer-optional-chain` also sets its new `checkIfStatements` option there. `if (callback) { callback(); }` is now reported, and `ultracite fix` writes `callback?.()`.
  
  New rule in `ultracite/eslint/tanstack`: [`@tanstack/query/no-unfiltered-cache-subscribe`](https://tanstack.com/query/latest/docs/eslint/no-unfiltered-cache-subscribe) reports a `QueryCache` or `MutationCache` subscriber that doesn't check `event.type`, so it also runs each time a component mounts or unmounts.
  
  Two of typescript-eslint's new rules are off. `prefer-at` repeats `unicorn/prefer-at`, which is already on. `require-types-exports` is experimental, and asks for every type in an exported signature to be exported too, including the props of each component.
  
  Requires @typescript-eslint/eslint-plugin >= 8.78.0 with `ultracite/eslint/type-aware`. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
- bf254c9: Update oxfmt to 0.85.0. Expect small formatting changes where a comment sits inside an expression. The most common one: a method chain with a comment between its calls is no longer wrapped in parentheses.
  
  - `.jsonld` files are now formatted, as JSON.
  - Strings in `.toml` files use double quotes, unless they contain a quote or a backslash.
  - When Tailwind CSS classes can't be sorted, `ultracite check` and `ultracite fix` now fail and say why. Before, the classes were left unsorted without a message. If you see `Failed to sort Tailwind CSS classes`, check the `stylesheet` or `config` path in `sortTailwindcss`, and that every plugin your Tailwind config loads is installed.
  
  The preset's options are unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`. A Vite+ project uses the Oxfmt its Vite+ bundles, which is still 0.84.0 in Vite+ 1.12.
- 4a1cb73: Update Oxlint to 1.100.0. It adds and removes no rules, so the presets are unchanged, the `oxlint` peer range stays at `^1.97.0` and the oldest supported Vite+ is still 1.10.0.
  
  A few rules report more than before:
  
  - `unicorn/prefer-includes` reports `list.some((item) => item === value)`, which is `list.includes(value)`. ESLint's version already did. TypeScript rejects `includes` with a plain string when the list is `as const`, so give the list a wider type first: `const names: readonly string[] = list`.
  - `no-duplicate-imports` reports a side-effect import of a module the file also imports from, such as `import "zod"` next to `import { z } from "zod"`. ESLint's version already did.
  
  `ultracite fix --unsafe` now removes the redundant `return` statements that `no-useless-return` reports. The `prefer-template` fix no longer deletes a comment between the strings it joins.

## 8.4.3

### Patch Changes

- 53ef879: `ultracite fix --claude` and `--codex` now stop with the linter's own message when it couldn't lint. Oxlint and Bun failures, such as a path that doesn't exist or a rule Bun doesn't have, used to end in "No issues remaining", and a config they couldn't load printed a stack trace. On Biome, a file it can't read or that is over its size limit is no longer handed to the agent as an issue to fix.
- ae74959: `ultracite fix --claude` and `--codex` now print the first line of a long final message from the agent, as well as its end. Only the last 8 lines, or 800 characters, were shown before. Claude Code often opens with what matters most, such as "one test should now fail because it exposes a real bug", and that was cut.
- 607ed46: `ultracite fix --claude` and `--codex` now tell the agent to read the code a test covers before changing what the test asserts, and to leave the issue for you if the test would then fail. A report such as `no-conditional-expect` can sit on a check that never runs because the code has a bug. Clearing the report makes the test fail, and Codex did that without opening the code or saying so, in four of four runs of our [experiment](https://www.ultracite.ai/research/test-assertions). With this rule, it left the check alone and named the bug in four of four, as Claude Code did with and without it.
  
  Expect some of these reports to be left for review. As with any issue left for review, the command then exits with code 1.
- 2f5bf4e: The summary of `ultracite fix --claude` and `--codex` marks the right issue as fixed when a file has the same issue on two lines that read the same. The fixed one could be shown as remaining, and the remaining one as fixed.
- 73fecd3: Re-running `ultracite init` updates the agent hooks that 7.2.5 and earlier wrote, such as `npx ultracite fix` or `pnpm dlx ultracite fix`. Cursor and Copilot kept the old hook beside the new one, so every edit fixed the whole project as well as the edited file, and Claude Code stayed on the old command.
- 664fd29: Remove patterns that never matched a file from an override in the Biome `core` preset: build folders such as `**/dist`, which `files.includes` already leaves out, and `**/{env,global,types}.d.ts`, which `**/*.d.ts` covers. Nothing changes in what Biome checks.
- 641ac70: Correct the documented way to exclude files on Biome. The docs said to start `files.includes` with `"**"`, but Biome adds your list to the end of Ultracite's, so a second `"**"` brings back the generated files and build output that the core preset excludes, and `ultracite fix` rewrites them. If your `biome.jsonc` has `"includes": ["**", "!components/ui/**"]`, remove the `"**"`.
- 866101b: On Biome, the `vessel` preset turns `useAwait` off in pages under `app` only, as it does on Oxlint and ESLint. It matched any file named `page.ts` or `page.tsx`.
- c24d5dd: `ultracite check srcc` now fails on Oxlint and Bun when there is no `srcc`, as it does on Biome. A path that doesn't exist and has no file extension Oxlint lints was dropped, so the command checked nothing and passed. `ultracite fix` does the same.
- 1312bf4: Keep the comments in your linter and formatter configs when you run `init` again. A rerun used to drop the ones on or above Ultracite's own imports and its generated `jsPlugins` const, the ones after the last entry in `extends`, and anything after the export. In an ESLint config, a comment at the top of the file, such as `// @ts-check` or a license, now stays there instead of moving below the preset imports.
- 1293b76: `ultracite doctor` now reads a Biome config the way Biome does. It passes a config that starts with a byte order mark, which it used to report as a syntax error, and fails a `biome.json` with comments or trailing commas, which Biome only takes in a `biome.jsonc`.
- b7931d1: `ultracite doctor` and `ultracite upgrade` now warn when a config leaves out the files Ultracite excludes, so that `ultracite fix` changes them. That covers an `oxlint.config.ts` that sets its own `ignorePatterns` or none, an `oxfmt.config.ts` whose own list replaces the preset's, and a `biome.jsonc` with a pattern such as `"**"` or `"src/**"` in `files.includes`. On Oxlint and Bun, the files include packages in `node_modules` when no `.gitignore` lists it. Earlier versions of `init` and of our docs set some projects up this way.
- b921abd: Allow empty callbacks in test files on Biome and ESLint, as Oxlint does. `vi.fn(() => {})` was reported by `noEmptyBlockStatements` on Biome, and by `@typescript-eslint/no-empty-function` in every TypeScript test on ESLint, where the Jest and Vitest presets only turned the rule off for JavaScript. ESLint and Oxlint still report an empty `catch` block in a test. Biome no longer does, because its rule covers both.
- 977c4f7: ESLint's core preset now reports `element.setAttribute("data-state", "open")` and asks for `element.dataset` ([`unicorn/dom-node-dataset`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/dom-node-dataset.md)), as the Oxlint preset does. It enforced neither style, because `github/no-dataset` is off in favour of the Unicorn rule, which was off too.
- eaecadc: ESLint's core preset runs two Unicorn rules again that it had been leaving out by mistake, along with the rules that are only for CSS. The Oxlint preset has both on.
  
  - [`unicorn/filename-case`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/filename-case.md) reports a file name that isn't kebab-case, such as `useAuth.ts` or `my_file.ts`. It checks the names of files and not of folders, as it does on Oxlint.
  - [`unicorn/no-abusive-eslint-disable`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-abusive-eslint-disable.md) reports an `eslint-disable` comment that doesn't name any rules.
- a40bace: ESLint's core preset no longer reports magic numbers (`no-magic-numbers`) in JavaScript files. The rule was already off for TypeScript, and on Oxlint and Biome.
- 3bdbdfb: The ESLint `vitest` preset no longer aborts the run on an assertion about a comparison, such as `expect(count > 2).toBe(true)`. Since `@vitest/eslint-plugin` 1.6.28, `vitest/prefer-comparison-matcher` asks the type checker what is being compared, which threw "You have used a rule which requires type information" in a config without the type-aware presets, so nothing was linted. The rule now runs in `ultracite/eslint/vitest/type-aware`, with the plugin's other rules that need types.
- 200c0a1: The `eslint.config.mjs` that `ultracite init --workspace-framework` writes for a workspace now passes `ultracite check`. It listed the presets one per line where Prettier puts them on one, and `unicorn/no-manually-wrapped-comments` reported its comment.
- 1b9a1fd: When installing ESLint's packages with npm fails, `ultracite init` now takes the `overrides` it had added back out of `package.json`. It only restored the file when it had also removed another linter's packages.
- 5ac983a: The first `ultracite init` in a project with an `oxlint.config.ts` or `oxfmt.config.ts` adds Ultracite's `ignorePatterns` and `env` to the ones already there, as it does for `.oxlintrc.json`, `.oxfmtrc.json` and Vite+ configs. It kept only the project's own, so without a `.gitignore`, `ultracite fix` rewrote files in `node_modules`. A config that already extends Ultracite is left as written: if yours lists its own patterns, check that it also has `...core.ignorePatterns` or `...ultracite.ignorePatterns`.
- 39e3662: `ultracite init --agents gemini` now writes the `fileName` list in `.gemini/settings.json` on one line when it fits, the way Oxfmt, Biome and Prettier print it. `ultracite check` used to report the file init had just written.
- b7e1234: An agent hook that names a folder with brackets in it, such as `ultracite fix --hook "app/[slug]"`, fixes only the file the agent edited. The folder was taken for a glob, so every edit fixed the whole folder.
- 0c3798c: `ultracite fix --hook` reads a file path with non-ASCII characters in it correctly when the agent's message arrives in several pieces. A character split between two of them was garbled, and the edited file wasn't fixed.
- 562981c: The hook for Devin and Grok Build Desktop no longer breaks its own reply on ESLint projects. A warning that Stylelint isn't installed, or that `--unsafe` was ignored, was printed ahead of the JSON the agent reads.
- 402c642: `ultracite init` now recognises a git hook that runs `ultracite fix` with a version, such as `npx ultracite@latest fix`. It used to add its own command to the Husky, Lefthook or pre-commit config beside it, so every commit was fixed twice.
- 9016667: `ultracite init` no longer says it updated a file it left alone. After a warning that it couldn't edit your Biome, ESLint, Prettier, lint-staged or pre-commit config, your agent's hooks or `AGENTS.md`, it said the file was updated. It says "left unchanged" now, for a file that already had everything too.
- 2b410fd: When you keep an existing Biome config while running `ultracite init` for another linter, the agent hook and `AGENTS.md` are now written for Biome, which is what `ultracite check` and `ultracite fix` run in that project. The hook was missing `--skip=correctness/noUnusedImports`, so it deleted imports an agent had just added.
- 4e1587e: `ultracite init` now keeps the format of the lint-staged config it adds its task to. A `.lintstagedrc.json` keeps its indentation and line endings, instead of being rewritten with two spaces and LF, and a JavaScript or TypeScript config with CRLF line endings keeps them.
- a7dd11f: Fix the `ultracite/oxlint/js-plugins` declarations so `selectJsPlugins` no longer requires the optional `oxlint` package for type resolution.
- e357553: Running `ultracite init` or `ultracite upgrade` again keeps an Oxlint `selectJsPlugins()` call that isn't given a plain list of names, such as `selectJsPlugins(process.env.CI ? ["github", "react-doctor"] : ["github"])`. The call was removed, or cut down to the names init could read, which turned the other plugins off. A selection written straight into `extends`, or held in a const with another name, no longer gets a second copy, and `ultracite doctor` checks the plugins of all of these.
- 2627c77: Re-running `ultracite init` keeps the order of an `oxfmt.config.ts` that spreads other options before Ultracite's. In `{ ...company, ...ultracite }` it moved `...ultracite` to the top, so `company` won where the two disagree and files were formatted differently.
- fa4c09b: `ultracite init`, `doctor` and `upgrade` no longer read a commented-out setting in an Oxlint config as one that's on. A commented `"sonarjs"` in `selectJsPlugins([...])` was selected again when init re-ran, and a commented `typeAware: true` installed `oxlint-tsgolint`.
- 2a5ee78: Re-running `ultracite init` on an `oxlint.config.ts` no longer drops a `jsPlugins` list taken from a config of your own, such as `jsPlugins: shared.jsPlugins`. It was mistaken for the list init writes, and Oxlint then failed on any rule from those plugins with "Plugin not found".
- 8a6ab56: Re-running `ultracite init` on an `oxlint.config.ts` that scopes the Playwright preset keeps `scopePlaywright()` below the consts it reads. It was moved to the top, so a config with `scopePlaywright({ files: e2eFiles })` stopped loading with "Cannot access 'e2eFiles' before initialization".
- 09164d0: Print all of a long report on Node.js when the output goes to a pipe. `ultracite fix --hook` lost everything past the first 64 KB of the problems it hands to your agent, because the CLI exited before the pipe had taken the rest.
- 26de218: `ultracite init` now writes a Playwright `testMatch` such as `**/*.@(spec|test).?(c|m)[jt]s?(x)` with braces (`**/*.{spec,test}.{,c,m}[jt]s{,x}`) when it scopes the Playwright preset to your tests. Oxlint's globs don't support the first form, so the preset's rules ran on no files. For a pattern braces can't stand for, such as `!(*.unit).spec.ts`, init warns on Oxlint and leaves the preset on every test file.
- bf00323: `ultracite init --linter eslint` now writes a `plugins` list too long for one line, such as the one for a project with Astro and Svelte, with a plugin per line in `prettier.config.mjs`. It was always on one line, so `ultracite check` reported the file init had just written.
- 463eef8: Say what `init` did when it replaces a Prettier or Stylelint config in the same file. The warning used to read "Replaced prettier.config.mjs with prettier.config.mjs".
- fb04652: Re-running `ultracite init` or `ultracite upgrade` leaves `settings` where your `oxlint.config.ts` has it. It was moved ahead of your own properties, so the first rerun after `init --js-plugins --type-aware` swapped `settings` and `options` for no reason.
- 55fc975: Merge duplicated code in the CLI: `fix --claude` and `--codex` report a linter that didn't start or was killed through the same code as `check` and `fix`.
- e6c3c10: Merge duplicated code in `init`: the linter, Husky, Lefthook and lint-staged installs run through one function, and ESLint and Oxlint share the warning for a Playwright config that can't be read.
- 8f36d54: `ultracite init` and `ultracite upgrade` keep a short `extends` in `oxlint.config.ts` on one line when it holds a config of your own, so `ultracite check` no longer reports the file they just wrote for its formatting.
- 4e52f14: The Lefthook, lint-staged and pre-commit hooks that `ultracite init` writes now also fix staged `.toml`, `.json5`, `.geojson`, `.webmanifest`, `.code-workspace`, `.pcss`, `.postcss`, `.htm`, `.hbs`, `.handlebars`, `.markdown` and `.graphqls` files. The formatters handle these types but the hooks skipped them, so a commit could pass its hook and then fail `ultracite check`. Re-run `ultracite init` with the same `--integrations` to widen a hook that an earlier version wrote.
- 8458c8f: The Vitest presets for Oxlint and ESLint now ask for `toBe(true)` and `toBe(false)` instead of `toBeTruthy()` and `toBeFalsy()`. They turn on `vitest/prefer-strict-boolean-matchers` and turn off `vitest/prefer-to-be-truthy` and `vitest/prefer-to-be-falsy`, which contradict it. Before, on ESLint, `ultracite fix` rewrote `toBe(true)` to `toBeTruthy()`, which could turn a failing test green: a promise is truthy, so `expect(isAllowed("guest")).toBeTruthy()` passes when `isAllowed` is async and the `await` is missing. Oxlint did the same with `--unsafe`.
  
  You'll see new errors where a test uses `toBeTruthy()` or `toBeFalsy()`. On ESLint `ultracite fix` rewrites them, and on Oxlint `ultracite fix --unsafe` does. A test then fails if the value was never a boolean, such as a DOM element or a found item. Say what you expect there instead, with `toBeInTheDocument()`, `toBeDefined()` or a comparison with the value. Rewrite `not.toBeTruthy()` and `not.toBeFalsy()` by hand: the fix turns them into `not.toBe(true)` and `not.toBe(false)`, which let more values through.
- 39a9e28: The Stylelint preset no longer reports valid SCSS: `!default` and `!global`, `@at-root`, variables and interpolation in media queries, `&` inside a mixin, and `@import` after `@use`.
- 3fa3e93: `ultracite init --editors universal trae` now sets up Trae as `--editors trae` does. Naming `universal` skipped every other editor that shares `.vscode/settings.json`, so Trae missed the TypeScript settings it reads and its extension. CodeBuddy and Antigravity are fixed the same way.
- d843dc0: Remove unused code from the CLI: fields of the editor list that nothing read, a `tsconfig.json` helper only the tests called, and exports used in one file.
- 82f5409: Add a `vessel` framework preset for [Vessel](https://vesseljs.com) apps ([#910](https://github.com/haydenbleasel/ultracite/issues/910)). `ultracite init` offers it, and pre-selects it with `react` when the project or one of its workspaces depends on `vessel-react`. The preset adds no rules and installs nothing. It turns off two of core's where they report the code Vessel's docs have you write:
  
  - `func-style`, on Oxlint and ESLint, in pages and `route.ts` handlers, so `load`, `action`, `generateStaticParams` and `GET` can be declared with `function`. Biome's core preset has no such rule.
  - `require-await` on Oxlint and ESLint, and `useAwait` on Biome, in pages, so `load` can be `async` with nothing to await.
  
  Both still apply to the rest of the app.
  
  Vessel's `.vessel` output folder is now in the shared ignore list, with or without the preset. Prettier doesn't read that list, so keep `.vessel` in your `.gitignore`.
- a5078a6: `ultracite init --workspace-framework` now rejects a path to a file, such as `apps/web/package.json=react`, before it changes anything. It wrote the root configs and then stopped with an `ENOTDIR` stack trace.
- c9d6858: `ultracite upgrade` and `ultracite doctor` now follow a workspace's config to the root's when run from a workspace that has a config of its own, such as the ones `init --workspace-framework` writes. `upgrade` installed the new versions into the workspace, beside the ones the root config uses, and `doctor` left out the lint plugins the root config loads.
- 9cd82c9: `ultracite init` now removes the previous linter's actions from `.zed/settings.json` when a project moves between Biome and Oxlint or to ESLint, as it does for VS Code. Zed kept running both linters' fixes on save.

## 8.4.2

### Patch Changes

- c80e05c: `ultracite fix --claude` and `--codex` now tell the agent when a comment is the right fix for an empty `catch`, and when it isn't. A comment clears the lint error, so agents added one even when the block hid real failures. The prompt now says a comment is only a fix when carrying on is right whichever step in the block fails. Otherwise the agent handles the failure it expects and lets the rest through, or leaves the issue for you and says what the block hides. In our [experiment](https://www.ultracite.ai/research/swallowed-errors), 16 of 16 runs only added a comment to such a block without this rule, and none did with it.
  
  Expect more empty `catch` blocks to be left for review. As with any issue left for review, the command then exits with code 1.
- 8efea4b: The hook `ultracite init --hooks cursor` writes now tells the agent what it couldn't fix. It runs on `postToolUse` instead of `afterFileEdit`, whose output never reaches the agent, and `ultracite fix --hook` adds the problems that are left to the conversation in Grok Build Desktop (formerly Cursor), up to 4,000 characters at a time. Re-run `ultracite init --hooks cursor` to replace the old hook; until then it keeps fixing files as before. Grok Build Desktop also runs the hooks in `.claude/settings.json`, so a hook from `--hooks claude` now reports back there too.
- f4c8361: Set up the Cursor editor under its new name, Grok Build Desktop ([Cursor is now Grok Build](https://grok.com/news/cursor-is-now-grok-build)). When `ultracite init` installs your linter's extension, it now tries the app's `grok-build` launcher before `cursor`. The IDs are still `--editors cursor` and `--hooks cursor`, and `init` writes the same files: the app still reads `.vscode/settings.json` and `.cursor/hooks.json`. `grok` is still the Grok Build terminal agent.
- dd6ad24: `ultracite init` no longer sets `astro: true` in the Oxfmt config, or installs `@astrojs/compiler-rs`, for a project on Astro 7. Oxfmt formats `.astro` files without either since 0.83.
  
  Two kinds of project still get the option and the compiler. On Astro 6 or earlier, `init` sets `astro: { compressHTML: "html" }`, because Oxfmt follows Astro 7's whitespace rules by default. On Astro 7 with Vite+ 1.10, it sets `astro: true`, because the Oxfmt that Vite+ bundles skips `.astro` files otherwise.
  
  A config that already has `astro: true` keeps it. On Astro 7 you can delete it, unless you want Oxfmt to format `astro` code blocks in MDX files, which is all it does now. `@astrojs/compiler-rs` can go from your `package.json` too, since Astro 7 depends on it.
- 20a0a1a: `ultracite init` leaves a Husky `pre-commit` hook alone when it already runs `ultracite fix` outside Ultracite's `# ultracite` markers. It used to add its own section below, so every commit ran the fix twice. Lefthook and pre-commit configs already worked this way.
- ac9dc94: `ultracite init` keeps more of the files it edits as you wrote them:
  
  - Agent hook files, such as `.claude/settings.json`, and `.gemini/settings.json` keep their tabs or indent width, and hook files keep their line endings.
  - `.aider.conf.yml` keeps its list style, and long commands stay on one line.
  - Lefthook, lint-staged and pre-commit YAML files with CRLF line endings keep them.
  - A hooks file that holds something other than an object is left alone with a warning. It was overwritten before.
  
  It also no longer adds a second pre-commit hook beside one of your own that runs `ultracite fix`, warns that it couldn't add Ultracite to a CommonJS `lint-staged.config.cts` that already runs it, or refuses an `AGENTS.md` that links into a folder whose name starts with two dots.
- 6312f83: Lower the minimum Node.js version to 22.18, from 22.22.2 on Node 22 and 24.15 on Node 24. Below those versions, npm installed Ultracite 8.0.2 without a warning when you ran `npx ultracite init` or `npm install ultracite`, and Yarn 1 refused to install Ultracite at all. An ESLint setup still installs packages that ask for a newer Node.js, such as `eslint-plugin-jsdoc` and Stylelint. They run on 22.18, but npm warns about them and Yarn 1 won't install them.
- cc07857: Add an opt-in `ultracite/oxlint/drizzle/js-plugins` preset, which runs [`eslint-plugin-drizzle`](https://orm.drizzle.team/docs/eslint-plugin) through Oxlint's JS plugin support (#907). Oxlint has no Drizzle rules of its own, so `ultracite/oxlint/drizzle` adds none. The new preset turns on the two rules the ESLint preset has, with the same options: `drizzle/enforce-delete-with-where` and `drizzle/enforce-update-with-where` report a `db.delete()` or `db.update()` with no `.where()`, which changes every row in the table.
  
  Pick `eslint-plugin-drizzle` in the JS plugins prompt, or pass it to `--js-plugins`:
  
  ```sh
  npx ultracite init --linter oxlint --frameworks drizzle --js-plugins eslint-plugin-drizzle
  ```
  
  The plugin requires `@typescript-eslint/utils` without listing it as a dependency ([drizzle-team/drizzle-orm#1910](https://github.com/drizzle-team/drizzle-orm/pull/1910)), and Oxlint can't load the plugin without it, so `init` and `upgrade` install both and `doctor` reports it when it's missing. On npm they also add an `overrides` entry that lets `@typescript-eslint/utils` install next to TypeScript 7. Bun and Vite+ run the preset too.
- 7e1a36c: The Oxlint and ESLint core presets now turn on `preserve-caught-error`'s `requireCatchParameter` option, so a `catch` with no parameter that throws a new error is reported too. Before, `ultracite fix` deleted an unused `catch (error)` parameter, and the report that the original error was lost went away with it. To fix a new report, name the caught error and pass it on: `throw new Error("Invalid JSON", { cause: error })`. A `catch` with no parameter that doesn't throw is still allowed.
  
  Bun projects keep the rule without the option, because the version in `bun lint` reports every `catch` with no parameter.
- 9dc13b6: Use `npx ultracite@latest init` as the install command in the README. Without `@latest`, npm installs an older Ultracite when your Node.js version is below the one the latest release needs.
- 031dae5: Fix both rules in the `ultracite/eslint/remix` preset. [`eslint-plugin-remix`](https://www.npmjs.com/package/eslint-plugin-remix) was last released in 2022, and each of its rules relied on an API that ESLint 10 or typescript-eslint 8 removed:
  
  - `remix/node-server-imports` stopped the whole run with `context.getFilename is not a function` on any `.jsx` or `.tsx` file with an import like `import fs from "fs"`. It now reports the import.
  - `remix/use-loader-data-types` reported every `useLoaderData()` call, including a correct `useLoaderData<typeof loader>()`. It now accepts those, and is off in `.jsx` files, where a type argument can't be written.
- eb6d60b: Remove Void from the editors `ultracite init` sets up. The VS Code fork it supported had its last release in June 2025, and [Void](https://github.com/voideditor/void) is now a different app, for running coding agents, that reads neither `.vscode/settings.json` nor VS Code extensions.
  
  - `--editors void` now sets up `vscode`, with a warning. That writes the `.vscode/settings.json` the legacy Void editor reads, without the older `typescript.tsdk` setting, and installs the extension in VS Code, so install it in Void yourself.
  - The new Void reads `AGENTS.md`, which `init --agents universal` writes.
- c2b6d8b: Fixes for `ultracite init` and `ultracite upgrade`:
  
  - `init` works in a folder that has no `package.json` yet. It crashed before the package manager could create one.
  - `upgrade` works from a subfolder of a Vite+ project. It now moves to the folder that has the `vite.config.ts` first, as it does for the other linters.
  - `upgrade` looks for commands it has to update in every config file lint-staged and Lefthook read, such as `lint-staged.config.ts` and `lefthook.json`.
  - When you move to Biome, the list of what `init` will remove includes the packages it installed for an Oxlint JS plugin.
  - `package.json` and `biome.jsonc` files that start with a byte order mark can be updated.
  - Oxlint, Oxfmt, ESLint and Prettier configs with CRLF line endings keep them. They ended up with a mix of both.
  - `init` finds a parent Biome config in a folder whose name starts with two dots.
- 61d6375: Agent hooks no longer hand SonarJS's reports to the agent. After an edit, `ultracite fix --hook` still formats the file, applies automatic fixes and passes on what the other rules report, but leaves out anything from `eslint-plugin-sonarjs`, which `ultracite/eslint/core` and the full `ultracite/oxlint/js-plugins` preset include. When SonarJS's reports are all that's left, the hook succeeds and says nothing. Run `ultracite check` yourself to see them. `ultracite fix --claude` and `ultracite fix --codex` still stop when SonarJS is configured.
- 14c974f: SonarJS is now opt-in on ESLint. The `ultracite/eslint/core` and `ultracite/eslint/type-aware` presets no longer load `eslint-plugin-sonarjs`, and `init` no longer installs it. Its [license](https://github.com/SonarSource/SonarJS/blob/master/LICENSE.txt) restricts using AI on what it reports, and a coding agent that runs your linter reads those reports.
  
  - To keep its rules, install `eslint-plugin-sonarjs` and spread the new `ultracite/eslint/sonarjs` preset after core. If you use `ultracite/eslint/type-aware`, add `ultracite/eslint/sonarjs/type-aware` too. The rules and their settings are the same as before, except that the preset doesn't check inline scripts in HTML files.
  - To go without, uninstall `eslint-plugin-sonarjs` and remove any `eslint-disable` comments that name a `sonarjs/` rule, since ESLint reports a rule it can't find as an error.
  - If your ESLint config turns on or tunes a `sonarjs/` rule, ESLint stops with "could not find plugin" until you add the preset or remove the setting.
  
  `npx ultracite upgrade` tells you whether your project needs any of this, and `npx ultracite upgrade --claude` or `--codex` makes the changes. `ultracite fix --claude` and `--codex` now run on projects that use the ESLint core preset, and still stop when your config loads SonarJS.
  
  Oxlint, Bun, Vite+ and Biome projects aren't affected. Oxlint's `js-plugins` preset still includes SonarJS, and it was already opt-in.
- 6b1e25b: Update Biome to 2.6.12. The release adds 16 nursery rules, which the Biome presets leave off, removes one, `noArrayForEach`, and promotes none, so the presets are unchanged and the `@biomejs/biome` peer range stays at `^2.6.11`.
  
  `ultracite fix` no longer turns an interface that holds only a call signature into a type alias, because the change breaks declaration merging. `useShorthandFunctionType` still reports it, and `ultracite fix --unsafe` still applies the fix. `noUselessEscapeInString` no longer reports `"<\/script>"`, where removing the backslash would end an inline script early.
- 54fb5ad: Update dependencies (`@clack/prompts` 1.9, `cli-truncate`, `commander` 15.1, `execa` 10.2, `magicast` 0.6, `nypm`, `resolve.exports`, `semver`, `string-width` 9 and `zod`). With the new `magicast`, `ultracite init` keeps the tabs in a tab-indented `lint-staged.config.mjs` or `lint-staged.config.ts` when it adds the Ultracite task. It rewrote them as spaces before.
- b7ec622: Update typescript-eslint to 8.77.0 and the ESLint plugins, and turn on the rules they add. ESLint itself stays at 10.17.0.
  
  New rules:
  
  - `ultracite/eslint/type-aware`: [`@typescript-eslint/no-unsafe-operand`](https://typescript-eslint.io/rules/no-unsafe-operand) reports a value typed `any` in arithmetic or a comparison, such as `JSON.parse(text) * 2`.
  - `ultracite/eslint/type-aware`: [`@typescript-eslint/no-unused-destructure-type-properties`](https://typescript-eslint.io/rules/no-unused-destructure-type-properties) reports a property that an inline type declares and the destructuring next to it never reads, such as `price` in `({ name }: { name: string; price: number }) => name`.
  - `ultracite/eslint/vue`: [`vue/no-dollar-el`](https://eslint.vuejs.org/rules/no-dollar-el.html) reports `this.$el`, which is only a placeholder node in a component with more than one root element. Use a template ref.
  - `ultracite/eslint/cypress`: [`cypress/prefer-cypress-actions`](https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/prefer-cypress-actions.md) reports `.trigger("click")` and suggests `.click()`, which checks that a user could click the element first.
  
  `ultracite/eslint/angular/type-aware` sets the new `followLocalCalls` option of `@angular-eslint/reactive-context-must-read-signal`. It now reports an `effect()` whose helper, declared in the same file, reads no signal. Before, a call to any function was assumed to read one.
  
  typescript-eslint 8.77.0 fixes a bug we reported: the `consistent-type-definitions` fix no longer writes the opening brace into a `//` comment, which left code that doesn't parse ([typescript-eslint#13366](https://github.com/typescript-eslint/typescript-eslint/issues/13366)).
  
  `@tanstack/eslint-plugin-start` 0.1.1 accepts ESLint 10, so `init` and `upgrade` no longer add an npm `overrides` entry for it. One that is already in your `package.json` does no harm.
  
  `eslint-plugin-storybook` stays on 10.
  
  Requires @angular-eslint/eslint-plugin >= 22.9.0 with `ultracite/eslint/angular/type-aware`. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
- 8ce4102: Update the opt-in `landmines` Oxlint preset to [`@interfere/landmines` 0.5.0](https://github.com/interfere-inc/landmines/releases/tag/%40interfere/landmines%400.5.0) and turn on three more of its rules:
  
  - `landmines/no-project-max-workers` reports `maxWorkers` on a Vitest project that shares its `sequence.groupOrder` with another project, where Vitest doesn't apply it. It was off because it reported settings that do work.
  - `landmines/no-inline-hex-encoding` reports bytes encoded as hex by hand with `toString(16).padStart(2, "0")`. It also reports a project's one shared helper, so list that in the rule's new `allow` option: `["error", { allow: { "src/hex.ts": 1 } }]`.
  - `landmines/test-dir-only-cross-functional` reports a unit test in a `test/` directory. It was off because `landmines/colocated-tests` told you to put tests there, and now both ask for the test to go beside the code it covers. If you keep unit tests in `test/` on purpose, turn both off.
  
  0.5.0 also fixes the false reports we listed in the docs. `no-cold-import-in-test` leaves a Vue Router `router.beforeEach` guard alone, `no-self-container-query` allows child variants and nested containers, and a repository checked out under a folder named `test` or `e2e` is no longer taken for test code. Several test rules now follow helpers imported from another file, so expect new reports from `no-fixed-sleep`, `no-cold-start-in-test` and `no-cold-import-in-test`.
  
  The preset needs `@interfere/landmines` 0.5.0 or later. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
- 9cee851: Update oxfmt to 0.84.0, which formats `.astro` and `.svelte` files with formatters of its own.
  
  **Svelte:** `ultracite fix` now formats `.svelte` files, and `ultracite check` reports the ones that aren't formatted. Oxfmt skipped them before. Nothing needs installing, and Tailwind classes are sorted as they are in JSX.
  
  **Astro:** `.astro` files are now formatted whether or not your config sets `astro`. If your project is on Astro 6 or earlier and `oxfmt.config.ts` has no `astro` option, add `astro: { compressHTML: "html" }`, or re-run `ultracite init`, before you run `ultracite fix`. Without it, Oxfmt puts inline tags on lines of their own as Astro 7 allows, and those versions of Astro show the line breaks as spaces on the page. `init` has written the option for Astro 6 and earlier since it started setting up Astro formatting.
  
  `astro: false` no longer leaves `.astro` files alone. To skip either kind of file, add it to `ignorePatterns`:
  
  ```ts
  ignorePatterns: [...ultracite.ignorePatterns, "**/*.astro", "**/*.svelte"],
  ```
  
  A Vite+ project uses the Oxfmt its Vite+ bundles, so there this applies to Astro files from Vite+ 1.11 and to Svelte files from 1.12. The preset's options are unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`. See [Formatting Astro files](https://www.ultracite.ai/docs/configuration#formatting-astro-files-oxfmt).
- b5ebdc7: Update Oxlint to 1.99.0 and `oxlint-tsgolint` to 7.1.2000. Neither adds or removes a rule, so the presets are unchanged, the `oxlint` peer range stays at `^1.97.0` and the oldest supported Vite+ is still 1.10.0. The type-aware rules now run on TypeScript 7.1, with fixes for wrong reports and fixes in `prefer-optional-chain`, `no-unnecessary-condition` and other rules.
- b7ec622: Update `postcss-less`, which `init` and `upgrade` install for Stylelint, to 9.0.0. A `//` comment inside a Less selector list no longer makes Stylelint report "Cannot parse selector" and `selector-no-invalid` for a selector that is fine. The preset's rules and options are unchanged, and the `stylelint` peer range stays at `^18.0.0`.
- c1f194a: Add support for the [upm](https://github.com/unjs/upm) package manager: `ultracite init --pm upm` is now accepted, and projects with a `upm.lock` lockfile are detected automatically. Git and agent hooks run `upm exec ultracite fix`. upm doesn't run the `prepare` script on install, so with Husky or Lefthook, run `upm run prepare` once after cloning.
- 1f53731: Fix `ultracite init --linter eslint --frameworks vitest` failing with `ERESOLVE` on npm projects that use TypeScript 5. `@vitest/eslint-plugin` 1.6.28 raised its TypeScript peer to 6 ([vitest-dev/eslint-plugin-vitest#985](https://github.com/vitest-dev/eslint-plugin-vitest/issues/985)), but its rules work on TypeScript 5, so `init` and `upgrade` now add an npm `overrides` entry that points it at your project's TypeScript.

## 8.4.1

### Patch Changes

- 078e4f7: `fix --claude` and `fix --codex` no longer fail in a Bun project on files `bun fmt` doesn't format, such as `.svelte` files or a `Dockerfile`.
- 078e4f7: `fix --claude` and `fix --codex` now fail when Oxfmt or Prettier fails, instead of reporting that no issues remain.
- 078e4f7: `fix --claude` and `fix --codex` read the agent's "Left for review" line correctly when it holds a range (`1-3`), has a number in its explanation, or follows an earlier line that starts the same way.
- a02b741: `fix --claude` and `fix --codex` print the linter's own error when it can't run, for an unknown rule in the config or an unknown flag, instead of "Failed to parse JSON output" and a stack trace.
- 078e4f7: `fix --claude` and `fix --codex` say which tool isn't installed instead of printing a stack trace.
- 078e4f7: `fix --claude` and `fix --codex` no longer crash when they're passed a reporter flag, such as `-f unix` on Oxlint or `--reporter=summary` on Biome.
- 3b2349b: `check` and `fix` no longer fail on Oxlint and Bun when the config ignores every file they're given. `ultracite fix --hook` reported a problem to the agent each time it edited an ignored file. A path that doesn't exist still fails.
- eff7abb: `doctor` finds a `prettier` or `stylelint` key in a parent `package.json`, so it no longer fails in a workspace whose root holds the config.
- 3b2349b: `check` and `fix` no longer fail on ESLint with "all files matched are ignored" when a folder or glob holds only CSS.
- 71ae15d: `init` and `doctor` say when a project's TypeScript is too new for ESLint. typescript-eslint can't load on TypeScript 7, so every ESLint run crashed while `init` reported success and `doctor` found nothing wrong. Both now explain how to install [TypeScript 6's API beside TypeScript 7](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0), and so does the error for an npm install that fails over it, which used to suggest `legacy-peer-deps`.
- 21dc56f: The Husky hook leaves submodules alone. Committing a submodule update ran `ultracite fix` on the whole submodule, which rewrote its files and could block the commit. Re-run `init` to update an existing hook.
- 7e2bb75: `init` warns about a `.gemini/settings.json`, `.aider.conf.yml` or other agent settings file it can't parse and finishes the setup, instead of stopping partway. It also keeps the flags on an Aider lint command such as `npx ultracite fix --unsafe`.
- fabfaf0: `init` recognises an `@AGENTS.md` import in the middle of a sentence, so it doesn't add a second one to `CLAUDE.md`.
- fabfaf0: `init` keeps the language prefix on an Ultracite command in Aider's `lint-cmd` (`js: npx ultracite fix`), and leaves a command chained with another tool as it is.
- 76ba90e: `init` run in a package of a repository that already has a Biome config writes a nested config (`"root": false`) that extends it. It wrote a second root config, which made Biome refuse to run from the repository root.
- 76ba90e: `init --workspace-framework` with Biome reads the workspace's own `jsx` setting. A workspace that compiles JSX with the classic runtime (`"jsx": "react"`) lost its React imports to `ultracite fix`.
- ef9a0bf: `init` writes `biome.jsonc` and `eslint.config.mjs` the way their formatters do, so `ultracite check` doesn't report the files it just wrote.
- ef9a0bf: `init` keeps the comments at the top of an ESLint, Prettier, Oxlint or Oxfmt config, such as `// @ts-check`, when it updates the file.
- ef9a0bf: `init` leaves an Oxlint or Oxfmt config that is passed through a function other than `defineConfig` unchanged, with a warning, instead of dropping the function.
- 3525b0f: `init` leaves a Prettier, Oxlint or oxfmt config alone when it builds on Ultracite's in a form it can't update, such as `const config = { ...ultracite, semi: false }; export default config`, and says so. It used to replace the file and drop the project's options.
- 7e2bb75: `init` moves VS Code settings to the new linter when a project changes provider. Switching to ESLint left each language formatting with the Biome or Oxc extension. It also keeps the actions of an `editor.codeActionsOnSave` that is a list.
- fabfaf0: `init` fills in an empty editor settings file, such as `.vscode/settings.json`, and no longer says it updated a settings file it couldn't parse.
- ef9a0bf: `init` leaves an `eslint.config.js` that already works as an ES module in its file instead of renaming it to `eslint.config.mjs`, so nested configs that import it keep working.
- e5031e7: `init` removes the `"$eslint"` entries from npm's `overrides` when a project moves from ESLint to another linter. Left behind, they could crash the next `npm install`.
- 3525b0f: Re-running `init` with ESLint keeps `scopePlaywright(...)` in its place among the presets instead of moving it to the end.
- 3525b0f: Re-running `init` keeps the comments above a config's `export default` and beside its presets, and a `satisfies` or `as` type on the export. It dropped them from ESLint, Prettier, Oxlint and oxfmt configs.
- e5031e7: `init --skip-install` keeps the versions of Husky, Lefthook and lint-staged a project already has instead of replacing them with `latest`.
- e5031e7: `init --skip-install` adds Lefthook's `prepare` script, as a normal `init` does.
- e5031e7: `init` no longer corrupts a `.lintstagedrc` written as a YAML flow mapping (`{ "*.js": eslint --fix }`).
- ba66414: `init` in a folder without a `package.json` prints the problem without a stack trace.
- ef9a0bf: `init` keeps the options of a Prettier config that has to move to another file, such as `prettier.config.js` to `prettier.config.mjs`, and warns when it can't carry them over.
- ba66414: `init` no longer leaves the lockfile out of date when a project changes linter. It took the previous linter's packages out of `package.json` after installing, so the next `bun install --frozen-lockfile` or `pnpm install --frozen-lockfile`, which CI runs, failed.
- ef9a0bf: `init` resolves a `tsconfig.json` that extends a package by its name alone (`"extends": "@acme/tsconfig"`), so it respects the `strictNullChecks` and `jsx` settings it inherits.
- 3525b0f: `init --type-aware` no longer warns that type-aware linting is off when an `.oxlintrc.json` it migrated has it on, and adds `strictNullChecks` to a `tsconfig.json` in the file's own indentation.
- ef9a0bf: Re-running `init` on Vite+ no longer repeats the comment above the scoped Playwright preset.
- 921c8ec: The `--js-plugins` help lists `eslint-plugin-playwright`, and its error and the bundled skill say that it works with Vite+ as well as Oxlint and Bun.
- a19ae30: The agent skill says that `init --yes` keeps the linter a project already uses.
- a02b741: `upgrade` run in a workspace package installs in the folder that has the linter config, rather than adding the toolchain to the package. `doctor` run there finds the Ultracite the root lists instead of warning that it's missing.
- a02b741: `upgrade` no longer takes a CI step named `ultracite lint` for the `lint` command v7 removed.
- eff7abb: `upgrade --version v7 --claude` is refused before anything is installed, as `--version 7` is.

## 8.4.0

### Minor Changes

- 8507103: Rewrite the block `init` writes into `AGENTS.md`. It used to list Ultracite's code standards in 131 lines, which restated rules the linter already enforces and reports by name, and gave every project the same React and Next.js guidance whatever its frameworks. It's now about 35 lines on how to use Ultracite: the `fix`, `check` and `doctor` commands, when to run them after an edit, and how to fix what they report without silencing it. That last part keeps the cases where we measured agents making an edit that quiets the linter and leaves the problem, such as a `role` on a clickable `<div>` or a hook dependency that changes when an effect runs.
  
  The block now sits between `<!-- BEGIN:ultracite-agent-rules -->` and `<!-- END:ultracite-agent-rules -->`, and `init` replaces what's between them. Run `init --agents` with your agents again to replace the old `# Ultracite Code Standards` block in place, in `AGENTS.md` and in `replit.md`. Your own content around it is kept. The code standards are still in the Ultracite skill's reference, which an agent loads on demand.
- 66ac1eb: Add Bun as a provider. `ultracite init --linter bun` sets a project up to lint with [`bun lint`](https://bun.com/docs/lint) and format with [`bun fmt`](https://bun.com/docs/format), which reimplement Oxlint and Oxfmt and read their configs. The Bun provider uses Ultracite's Oxlint and Oxfmt presets, with `defineConfig` imported from the new `ultracite/bun` export in `oxlint.config.ts` and `oxfmt.config.ts`. Bun loads those configs without `oxlint` or `oxfmt` installed. `defineConfig` also drops the rules Bun doesn't implement from the presets, so a run doesn't fail on them. Currently that is every `jsdoc/*` and `vue/*` rule, and the rules newer than the Oxlint release Bun's rules follow: `typescript/no-unsafe-class-instance-assignment` in core, and five `padding-around-*` rules in each of the Jest and Vitest presets.
  
  `ultracite check` and `ultracite fix` run `bun lint` and `bun fmt` with `--no-script`, so they lint and format even when `package.json` has a `lint` or `fmt` script that Bun would otherwise run instead. `fix` settles `bun lint`'s fixes the way it settles Oxlint's: `bun lint` applies fixes one pass at a time too, so `fix` runs a second fixing pass when the first reports anything, then `bun fmt`, and checks the formatted files once more when the second pass still reports. `fix --claude` and `fix --codex` work as they do on Oxlint, and stop when `bun fmt` fails for a reason other than a file that doesn't parse, which goes to the agent. Init installs nothing beyond Ultracite, with two exceptions: the JS plugins you pick with `--js-plugins`, which Bun loads from `node_modules` as Oxlint does, and `oxlint` and `oxfmt` (and `oxlint-tsgolint` with `--type-aware`) when it sets up an editor, because Bun has no language server and editors use the oxc extension on the same configs. `bun fmt` doesn't format `.astro` files, so in an Astro project the Bun provider leaves Oxfmt's Astro formatting off and doesn't install `@astrojs/compiler-rs`, both of which the Oxlint provider sets up. Type-aware rules get their types from `bun check`. Switching between `--linter oxlint` and `--linter bun` keeps the configs. The root ones are updated the way every `init` run updates them, which for a config `init` wrote changes only the `defineConfig` import. In every `oxlint.config.ts` and `oxlint.config.mts` in a folder below them, whether or not the folder is a workspace package, only that import is rewritten, however the file builds its export, and the comments around it stay. Another name a config has for it (`defineConfig as other`, or `import * as config` for code the config keeps) moves with it. A namespace import of `oxfmt` that the config also reads something else from, a type for one, stays on `oxfmt`, since `ultracite/bun` exports nothing but `defineConfig`. A project runs whichever of the two its root Oxlint config is written for, so when init can't rewrite that config the project stays where it is: init says so and sets everything up for that provider, the formatter config, the packages, the nested configs, a new workspace config and the Husky hook included. A config counts as Bun's when it takes a value from `ultracite/bun`, not a type. Init doesn't follow a link to a folder when it looks for nested configs. `ultracite doctor` checks that Bun can lint and, as on Oxlint, that the config declares `env` (which `bun lint` doesn't inherit through `extends` either, and `ultracite upgrade` adds to a config it can rewrite) and that the JS plugins the config loads are at the versions Ultracite installs, which `ultracite upgrade` reinstalls along with any `oxlint`, `oxfmt` and `oxlint-tsgolint` the project has. It also warns about `[lint]` and `[fmt]` settings in `bunfig.toml`, which Bun applies on top of these configs but editors don't read, and about a `.ts` config in a `"type": "commonjs"` package, which Bun loads and the editor's Oxlint can't (on Oxlint that check fails, as before).
  
  On Bun, `ultracite fix --staged` and `ultracite check --staged` pass `--staged` to both `bun lint` and `bun fmt`, so both work on just the staged files, and `fix` stages the files it changes again. `--changed` reaches both tools the same way. So the Husky hook `init --integrations husky` writes for a Bun project runs `ultracite fix --staged` in place of its staged-files script, and lint-staged isn't needed. Bun won't fix a file with both staged and unstaged changes, so the hook stops the commit until you stage the rest of that file or stash it. Moving the project to another linter with `init` rewrites that hook, since Oxlint and ESLint don't take `--staged`, and when another linter's config is kept and still the one `check` and `fix` run, init writes the staged-files script from the start. On Oxlint, ESLint and Vite+, `ultracite fix --staged` and `ultracite fix --changed` now stop with an error before any tool runs. Before, the linter exited on the flag and the formatter, which is never passed it, still rewrote every file in the project. Biome takes both flags itself, as before.
  
  On Oxlint too, a nested config now follows a root `oxlint.config.ts` that `init` renames to `oxlint.config.mts`, which it does in a `"type": "commonjs"` package: the name is updated where the nested config has it in an import, a re-export or an `import()`. Before, the nested config went on importing a file that was gone.
  
  Requires Bun >= 1.5.0
- 3217e00: Add an opt-in `ultracite/oxlint/playwright/js-plugins` preset, which runs [`eslint-plugin-playwright`](https://github.com/mskelton/eslint-plugin-playwright) through Oxlint's JS plugin support (#904). Oxlint has no Playwright plugin of its own, so `ultracite/oxlint/playwright` adds no Playwright rules. The new preset turns on the same 64 rules as the ESLint preset, and through the bridge they report what they report under ESLint: on 75 Playwright test files from Astro, qwik-ui and tRPC, Oxlint and ESLint gave the same 3,293 diagnostics, and `--fix` made the same changes.
  
  Pick `eslint-plugin-playwright` in the JS plugins prompt, or pass it to `--js-plugins`:
  
  ```sh
  npx ultracite init --linter oxlint --frameworks playwright --js-plugins eslint-plugin-playwright
  ```
  
  As for the ESLint preset, `init` reads `testDir` and `testMatch` from your `playwright.config` files and applies the rules to your Playwright tests only, so they stay out of Vitest, Jest and `node:test` files, whose tests Playwright's rules misread:
  
  ```ts
  import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";
  
  const playwrightJsPlugins = scopePlaywright({
    files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
  });
  ```
  
  Scoping also keeps the JS plugin pass short. On Astro, Oxlint took 321 ms with core alone, 508 ms with the preset scoped to Astro's Playwright tests, and 1,247 ms with it on every `.test` and `.spec` file. When init can't read a Playwright config, it extends the whole preset and says so, and a rerun keeps the scope you have as written. Oxlint matches the patterns from the folder of the config it lints a file with, so `init --workspace-framework` gives a workspace config a `scopePlaywright()` of its own when the root config loads the plugin. Bun and Vite+ run the preset too, and `ultracite doctor` and `upgrade` check and install the plugin like the other JS plugins.
- bf481a0: Add an opt-in `ultracite/oxlint/typed-javascript` preset, for projects whose JavaScript declares its types with JSDoc and `checkJs`.
  
  With type-aware linting on, `ultracite/oxlint/core` turns off, for `.js`, `.jsx`, `.cjs` and `.mjs` files, the type-aware rules that untyped code can't pass, such as `typescript/no-unsafe-assignment` and `typescript/strict-boolean-expressions`. This preset turns back on for those files, with core's settings, the ones that report a value for being `any`: the `typescript/no-unsafe-*` rules, `typescript/strict-boolean-expressions`, `typescript/no-implied-eval` and `typescript/prefer-promise-reject-errors`. Extend it after `core`:
  
  ```ts
  import { defineConfig } from "oxlint";
  import core from "ultracite/oxlint/core";
  import typedJavascript from "ultracite/oxlint/typed-javascript";
  
  export default defineConfig({
    env: core.env,
    extends: [core, typedJavascript],
    ignorePatterns: core.ignorePatterns,
    options: { typeAware: true },
  });
  ```
  
  `typescript/prefer-readonly` and `typescript/use-unknown-in-catch-callback-variable` stay off for JavaScript files, because Oxlint's fixes for them write TypeScript syntax (`readonly`, `: unknown`) into the file.
  
  `core` has to reach the config through `extends` only. In a config that spreads `...core` or lists `core.overrides` in its own `overrides`, add `...typedJavascript.overrides` after core's overrides instead of extending the preset.
  
  `ultracite init` doesn't add it.
- 2fb0744: The ESLint `playwright` preset can now apply to your Playwright tests alone, and `init` sets that up. The preset applies to every `.test` and `.spec` file, which a project that also runs Vitest, Jest or `node:test` uses for those tests too, and Playwright's rules misread them. `playwright/require-hook` reports each top-level `describe()` and `it()` as setup code outside a hook, and `playwright/prefer-lowercase-title` reports their titles. In the Astro repository at `9050e38`, which runs `node:test` and Vitest beside Playwright, the preset reported 8,520 times on 824 test files Playwright never runs, and 1,730 times on its 53 Playwright tests. We found this while looking into [#904](https://github.com/haydenbleasel/ultracite/issues/904).
  
  `ultracite/eslint/playwright` now also exports `scopePlaywright()`, which applies the preset to the files you give it:
  
  ```js
  import { scopePlaywright } from "ultracite/eslint/playwright";
  
  export default [
    ...core,
    ...vitest,
    ...scopePlaywright({
      basePath: import.meta.dirname,
      files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
    }),
  ];
  ```
  
  When Playwright is one of the frameworks, `init` reads `testDir` and `testMatch` from each `playwright.config` file in the project as text, without running it, and writes `scopePlaywright()` with those files in place of `...playwright`. It does the same for a workspace given `--workspace-framework <path>=playwright`. A config whose values come from a variable or a function call, or that spreads another config in, such as Nx's `nxE2EPreset()`, can't be read that way. Then `init` keeps the whole preset and prints a warning saying how to scope it yourself. To scope an existing config, run `init` again or replace `...playwright` by hand. A config that already calls `scopePlaywright()` keeps its files as written.
  
  The default export is unchanged, so a config that spreads `...playwright` works as before.
- e5bff75: Add a `turborepo` framework preset ([#883](https://github.com/haydenbleasel/ultracite/issues/883)). It reports code that reads an environment variable `turbo.json` doesn't declare, which Turborepo leaves out of its caching, so a change to it can give a wrong cache hit. `ultracite init` offers it, and pre-selects it when the project has a `turbo.json` or `turbo.jsonc` and depends on a `turbo` above 2.0.0, the range `eslint-plugin-turbo` asks for (npm won't install the plugin next to an older `turbo`).
  
  - `ultracite/biome/turborepo` turns on Biome's [`noUndeclaredEnvVars`](https://biomejs.dev/linter/rules/no-undeclared-env-vars/), the rule in Biome's Turborepo domain. Core still turns it off, so projects without the preset see no change.
  - `ultracite/eslint/turborepo` turns on `turbo/no-undeclared-env-vars` from [`eslint-plugin-turbo`](https://turborepo.dev/docs/reference/eslint-plugin-turbo), which `init` installs. It checks JavaScript and TypeScript files only, so a variable read in a `.vue`, `.svelte` or `.astro` file isn't reported on ESLint. In a project without a `turbo.json`, it reports every variable, so add the preset only to a Turborepo project.
  - `ultracite/oxlint/turborepo` adds no rules, because Oxlint has no Turborepo plugin. It keeps the framework selectable with every linter, as the Drizzle preset does.
  
  The two rules don't report the same things, so expect more errors on ESLint. Biome allows `NODE_ENV`, `CI`, `VERCEL_*` and framework prefixes such as `NEXT_PUBLIC_` without a declaration. ESLint reports `NODE_ENV`, `CI` and `VERCEL_URL` until `turbo.json` declares them, and allows a framework's prefix only in a package that depends on that framework. The [monorepos guide](https://www.ultracite.ai/docs/monorepos#environment-variables-in-turbojson) lists the differences.
  
  To allow a variable that `turbo.json` doesn't declare, set the rule's `allowedEnvVars` option on Biome, or its `allowList` option on ESLint, in your own config.
- eaaacd3: Add [Vite+](https://viteplus.dev/guide) as a toolchain. `ultracite init --linter vite-plus` merges the selected Oxlint and Oxfmt presets into the `lint` and `fmt` blocks of an existing static `vite.config.ts` instead of writing `oxlint.config.ts` and `oxfmt.config.ts`, and `ultracite check`, `fix`, `doctor` and `upgrade` then work through `vp`. An `ignorePatterns` or `env` the config already has is kept, with Ultracite's added ahead of it, so installed packages stay ignored. Vite+ bundles Oxlint and Oxfmt, so init installs neither, and `--type-aware` runs the rules on the type-aware engine Vite+ bundles instead of `oxlint-tsgolint`.
  
  The linter question of an interactive `init` now lists every toolchain. Vite+ is greyed out, with what is missing beside it, in a project that has no `vite-plus` or no `vite.config.ts`.
  
  Requires vite-plus >= 1.10.0, the first release that bundles an Oxlint this version supports.

### Patch Changes

- 167fcbc: The Biome core preset turns `performance/noJsxPropsBind` off, matching the Oxlint and ESLint React presets, which already turn off `react-perf/jsx-no-new-function-as-prop` and `react/jsx-no-bind` ([#888](https://github.com/haydenbleasel/ultracite/issues/888)). Inline arrow functions and `.bind()` in JSX props, such as `onClick={() => setOpen(true)}`, are no longer reported. Because the rule was on in core, it also reported Solid and Qwik projects' inline `onClick` and `onClick$` handlers, the usual style in both frameworks, though a Solid component runs once and never recreates them. To keep the rule, set `"performance": { "noJsxPropsBind": "error" }` under `linter.rules` in your `biome.jsonc`.
- 691ddaf: Update Biome to 2.6.11. Biome 2.6.10 and 2.6.11 add 44 nursery rules between them, which the Biome presets leave off, and promote, rename or remove none.
  
  `ultracite fix` now adds the `u` flag to a regex where the flag can't change what it matches, such as `/\d+/`. Until 2.6.11 the `useUnicodeRegex` fix added the flag to every regex it was valid in, so `/k/i` started matching the Kelvin sign and `.` a whole emoji ([biomejs/biome#13544](https://github.com/biomejs/biome/issues/13544)), and `ultracite/biome/core` marked the fix unsafe to keep `ultracite fix` from applying it. Biome now offers the fix only where the match stays the same, so the preset drops that override. A regex the flag would change, such as `/k/i`, `/^.$/` or `/a*/`, is still reported and left for you, with `--unsafe` too.
  
  Biome 2.6.11 also fixes the other regex bug we reported: the `noMisleadingCharacterClass` fix no longer adds `u` to a regex that isn't valid with it. A plain `ultracite fix` turned `/[👍]{$/` into `/[👍]{$/u`, a syntax error ([biomejs/biome#13545](https://github.com/biomejs/biome/issues/13545)).
  
  Biome 2.6.10 fixes four more:
  
  - `noUnusedExpressions` no longer reports `shape satisfies never;`, the usual exhaustiveness check ([biomejs/biome#13108](https://github.com/biomejs/biome/issues/13108)).
  - `useNamedCaptureGroup` no longer takes the escaped parentheses in `new RegExp("\\(x\\)")` for a capture group ([biomejs/biome#13546](https://github.com/biomejs/biome/issues/13546)).
  - `ultracite fix --unsafe` no longer writes code that doesn't parse for two rules. `useUnifiedTypeSignatures` now merges two overloads into `((event: string) => void) | (() => void)`, with the parentheses a function type needs in a union ([biomejs/biome#13547](https://github.com/biomejs/biome/issues/13547)), and `useLiteralKeys` turns the key `['a"b']` into `"a\"b"` ([biomejs/biome#13548](https://github.com/biomejs/biome/issues/13548)).
  
  The formatter changes one thing in TypeScript: a union in a type alias that fits on the line after the `=` now goes there, as Prettier writes it, and breaks into one member per line only when it doesn't fit. Expect `ultracite fix` to reformat those aliases once.
  
  ```diff
   type Browser =
  -  | "chromium"
  -  | "webkit"
  -  | "firefox"
  -  | "chromium-msedge"
  -  | "chromium-chrome";
  +  "chromium" | "webkit" | "firefox" | "chromium-msedge" | "chromium-chrome";
  ```
  
  The Markdown formatter, which the core preset turns on, no longer joins a whitespace-only line in a code fence inside a list item to the line after it, which changed the code in the fence. It also stops turning a paragraph into a heading when its next line looks like a setext underline, and stops duplicating an HTML comment at the start of an HTML block.
  
  Several rules the presets already turn on change after upgrading. `noUnnecessaryConditions` no longer reports `while (true)`. `noDuplicateObjectKeys` and `noDuplicateClassMembers` compare numeric names by the property they define, so `{ 0x1: "a", 1: "b" }` is reported and `{ "0x1": "a", 0x1: "b" }` no longer is. `useDomNodeTextContent` no longer reports a call to an `innerText()` method, such as Playwright's `locator.innerText()`. In Vue templates, `noStaticElementInteractions` no longer reports a handler on `<component>` or on an element with an `is="vue:…"` attribute. In Astro templates and Solid projects, the accessibility rules that read `tabIndex` now read the lowercase `tabindex` too, so `<div role="button" tabindex={0} onClick={…} />` is no longer reported by `useFocusableInteractive`. Three fixes that changed what the code does are no longer offered, and the rules still report: `useArrayLiterals` on `Array(...args)`, `useNumberNamespace` where a local binding shadows `Number`, and `noUselessUndefinedInitialization` on a `var`. The fixes for `useExponentiationOperator` and `useObjectSpread` add a `;` where the statement before them has none, so the result no longer runs into that statement. `useTailwindSortedClasses` sorts a class with an arbitrary value that calls a `--` function, such as `w-[--spacing(80)]`, where it belongs again, and no longer makes Biome scan the whole project.
  
  `biome check`, `lint` and `format` are 14% to 18% faster in 2.6.10, by Biome's measurements, and `noImportCycles` is faster in 2.6.11 in a project that has cycles. See the [2.6.10](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.10) and [2.6.11](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.11) release notes.
  
  Requires @biomejs/biome >= 2.6.11. On an older Biome, without the override, `ultracite fix` would add the `u` flag where it changes what a regex matches. `ultracite doctor` reports an older one and `ultracite upgrade` installs the new one.
- f76edc0: Update ESLint to 10.17.0, typescript-eslint to 8.75.0 and the ESLint plugins, eslint-plugin-unicorn 81 among them, and decide on the rules they add.
  
  New rules that are on:
  
  - `ultracite/eslint/core` and `ultracite/oxlint/js-plugins`: [`sonarjs/links-identical-texts-different-targets`](https://sonarsource.github.io/rspec/#/rspec/S1101/javascript) reports two links with the same text, or two linked images with the same `alt`, that go to different places.
  - `ultracite/eslint/core`, from eslint-plugin-unicorn 81:
    - [`unicorn/prefer-string-coercion`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/prefer-string-coercion.md) reports `count.toString()` on a number or bigint, and `ultracite fix` writes `String(count)`. A call with a radix, such as `toString(16)`, is left alone.
    - [`unicorn/prefer-named-character-references`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/prefer-named-character-references.md) reports a numeric character reference in JSX that has a name, and `ultracite fix` turns `&#169;` into `&copy;`.
    - [`unicorn/no-adjacent-block-comments`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-adjacent-block-comments.md) reports two one-line `/* … */` comments on consecutive lines, and `ultracite fix` merges them into one block.
    - [`unicorn/no-caught-error-message-rewrite`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-caught-error-message-rewrite.md) reports a `catch` block that assigns to `error.message` and rethrows, which loses the original message. Throw `new Error(message, { cause: error })`, or keep the original text in the new message.
  - `ultracite/eslint/type-aware`: [`unicorn/prefer-map-get`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/prefer-map-get.md) reports `if (map.has(key))` followed by `map.get(key)`, where one `get` and a check for `undefined` does the same. It reads types, so it reports nothing without them.
  - `ultracite/eslint/cypress`: [`cypress/no-unnecessary-assertions`](https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/no-unnecessary-assertions.md) reports `expect(cy.get(".badge")).to.exist`, which checks the command chain and not the element. `ultracite fix` rewrites it to `cy.get(".badge").should("exist")`.
  - `ultracite/eslint/tanstack`: [`@tanstack/router/no-unselected-router-state`](https://tanstack.com/router/latest/docs/eslint/no-unselected-router-state) reports `useRouterState()`, `useMatches()` and the other router state hooks called without `select`, which re-render on every router update.
  - `ultracite/eslint/tanstack/type-aware`: [`@tanstack/router/prefer-structural-sharing`](https://tanstack.com/router/latest/docs/eslint/prefer-structural-sharing) reports a `select` that returns a new object or array without `structuralSharing: true`. It reads types, so it runs only in the type-aware add-on, which now loads the Router plugin as well as the Start one.
  - `ultracite/eslint/vue`: [`vue/no-deprecated-html-elements`](https://eslint.vuejs.org/rules/no-deprecated-html-elements.html) reports `<center>`, `<font>`, `<marquee>` and the other elements HTML has dropped.
  
  New rules that are off, in `ultracite/eslint/core`:
  
  - `import-x/no-self-package-import` reports a package importing itself by name. shadcn/ui's monorepo layout does that on purpose: its CLI writes `@workspace/ui/lib/utils` into every component of `packages/ui`.
  - `n/require-child-process-timeout` asks for a `timeout` or an `AbortSignal` on every `spawn`, `exec` and `fork`, and for a `timeout` on `spawnSync` and `execSync`. A child process that runs a dev server, a watcher or a build has no right timeout.
  - `unicorn/no-magic-escape-sequences` reports every `\u…` and `\x…` escape in a string that isn't a named constant of its own, and has no fix. Translation strings and test expectations write them inline: one of the codebases we measure got 1,412 reports, nearly all in its translation files.
  - `unicorn/no-two-element-array-literal-loop` asks for a `for…of` over a two-element array to be written out as two statements. eslint-plugin-unicorn ships it off, because the loop is often the point, as in a test that runs the same checks over two cases.
  
  Other changes to the presets:
  
  - `sonarjs/no-redundant-optional` moves from `ultracite/eslint/core` to `ultracite/eslint/type-aware`, and leaves `ultracite/oxlint/js-plugins`. From eslint-plugin-sonarjs 4.2.3 the rule reads types and reports nothing without them, so in core it was on and silent.
  - `import-x/no-duplicates` sets the new `considerReexports` option, so it also reports two `export { … } from` statements for one module, and `ultracite fix` merges them. A type-only re-export stays apart from a value one.
  - `unicorn/no-useless-spread` sets the new `checkConditionalPushSpreads` option, so it also reports `items.push(...(enabled ? [first] : []))` and suggests an `if` around `items.push(first)`.
  
  eslint-plugin-import-x 4.19.0 fixes two things we reported about the `import-x/no-duplicates` fix. It no longer combines with the `@typescript-eslint/consistent-type-imports` fix to turn `import { A }` plus `import { b }` of one module into `import type { A, b }`, which made a value type-only ([un-ts/eslint-plugin-import-x#641](https://github.com/un-ts/eslint-plugin-import-x/issues/641)). And it no longer merges a named import into a side-effect import that comes first, which let `import-x/order` move the side-effect import ([un-ts/eslint-plugin-import-x#642](https://github.com/un-ts/eslint-plugin-import-x/issues/642)). That second pair is still reported, and `ultracite fix` now leaves it for you: delete the side-effect import if the order doesn't matter, or disable the rule on that line if it does.
  
  Rules that were already on change too. ESLint 10.17.0's `no-proto` reports `__proto__` in a destructuring pattern, and `ultracite fix` no longer applies the fix of a rule the project's suppressions file suppresses. `@typescript-eslint/no-unused-vars` suggests removing an unused type alias or interface. eslint-plugin-unicorn 81 changes many rules: `unicorn/prefer-default-parameters` has a fix when it runs with type information, `unicorn/no-useless-boolean-cast` reports `!!` in an array predicate, and `unicorn/no-unnecessary-default-arguments` checks JSX props. See the [eslint-plugin-unicorn 81.0.0 release notes](https://github.com/sindresorhus/eslint-plugin-unicorn/releases/tag/v81.0.0). `jest/valid-expect`'s fix adds `async` to every function that needs it, methods included. `jsdoc/require-param-name` now has a fix, which fills in a missing `@param` name from the function's parameters. `cypress/no-chained-get` reports a `.get()` chained after other commands. eslint-plugin-vue 10.13.0 reports more in several rules: `vue/no-unused-components` matches names the way Vue resolves them, so a `myComponent` registration used only as `<MyComponent>` is reported, and `vue/define-props-declaration` covers `defineModel`. See the [eslint-plugin-vue 10.13.0 release notes](https://github.com/vuejs/eslint-plugin-vue/releases/tag/v10.13.0).
  
  Requires eslint-plugin-import-x >= 4.19.0 and eslint-plugin-unicorn >= 81.0.0 on ESLint, and eslint-plugin-sonarjs >= 4.2.3 with `ultracite/oxlint/js-plugins`. `ultracite doctor` reports an older one and `ultracite upgrade` installs them.
- 9d380f4: Update oxfmt to 0.82.0. Neither 0.81.0 nor 0.82.0 changes an option, so the preset is unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`.
  
  A file named `README` with no extension is no longer formatted as Markdown, so `ultracite fix` leaves it as written. Angular templates and TOML files are now printed by oxfmt's own formatters, and CSS, GraphQL and YAML get fixes for comments that moved or were dropped. 0.82.0 formats more of an Angular template: the conditions of a `@defer` block, every pipe expression, and the tags of an `i18n` element. A `<script>` or `<style>` body that oxfmt can't format is now left as written, and so is a raw Less variable value. See the [0.81.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.81.0) and [0.82.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.82.0) release notes.
- 95ce788: Update Oxlint to 1.98.0 and `oxlint-tsgolint` to 7.0.2009, and turn on the rules Oxlint 1.96.0 and 1.97.0 add.
  
  - `ultracite/oxlint/core`: [`jsdoc/require-template-description`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-template-description.html) reports a `@template T` tag with no description, as the preset already does for `@param`, `@property` and `@returns`. The ESLint core preset turns on the `eslint-plugin-jsdoc` rule of the same name.
  - `ultracite/oxlint/core`: [`jsdoc/require-hyphen-before-param-description`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-hyphen-before-param-description.html) asks for a hyphen between a `@param` name and its description, as in `@param name - What it is.`, and [`jsdoc/require-asterisk-prefix`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-asterisk-prefix.html) asks for a `*` at the start of every line of a JSDoc block. The ESLint core preset turns on the `eslint-plugin-jsdoc` rules of the same names. Expect new errors where a `@param` description has no hyphen. `ultracite fix` adds the hyphens and the asterisks.
  - `ultracite/oxlint/jest` and `ultracite/oxlint/vitest`: five more `padding-around-*` rules, for `afterEach`, `beforeAll`, `beforeEach` and `describe` blocks and for groups of `expect` calls. Each asks for a blank line before and after, as `padding-around-test-blocks` and `padding-around-after-all-blocks` already did for tests and `afterAll`. Expect new errors in test files, most of them from [`padding-around-expect-groups`](https://oxc.rs/docs/guide/usage/linter/rules/vitest/padding-around-expect-groups.html), which reports an `expect` on the line after a statement that isn't one. `ultracite fix` adds the blank lines.
  
  `padding-around-all` is off in the Jest and Vitest presets of both Oxlint and ESLint. It reports the same lines as the other seven rules, so the ESLint presets, which had all eight on, reported each missing blank line twice.
  
  [`jsdoc/no-bad-blocks`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/no-bad-blocks.html), also new in Oxlint 1.97.0, stays off in both linters. Its fix rewrites Solid's `/*@once*/` and `/* @refresh reload */` comments as JSDoc blocks, which Solid's compiler and solid-refresh then ignore ([oxc-project/oxc#31293](https://github.com/oxc-project/oxc/issues/31293)).
  
  These releases repair three fixes we reported:
  
  - `ultracite fix --unsafe` turned `a + b + count++` into `a + b + count += 1`, which doesn't parse, and now writes `a + b + (count += 1)` ([oxc-project/oxc#30527](https://github.com/oxc-project/oxc/issues/30527)).
  - `ultracite fix` turned `text.match(COMMA)` into `COMMA.test(text)` for a `g` regex kept in a constant, which then gave a different answer on every other call. It is a suggestion now ([oxc-project/oxc#30526](https://github.com/oxc-project/oxc/issues/30526)).
  - `ultracite fix` split `import { type A, b } from "./data.json" with { type: "json" }` into two imports and copied the attributes onto the `import type`, which TypeScript rejects. It is a suggestion now, and it leaves the attributes off ([oxc-project/oxc#29876](https://github.com/oxc-project/oxc/issues/29876)).
  
  More rewrites became suggestions, so plain `ultracite fix` reports them and `--unsafe` applies them: `no-array-constructor` on a call with spread arguments, such as `new Array(...items)`, `valid-typeof` on a comparison with the bare `undefined`, `use-isnan` on a comparison with `NaN`, and the `jsx-a11y/scope` and `jsx-a11y/no-redundant-roles` fixes that delete an attribute.
  
  Oxlint 1.98.0 changes what a bare `--no-ignore` means: it now turns off every ignore source, `.gitignore` and the presets' `ignorePatterns` included, where it used to turn off only `.eslintignore` and the ignore flags. `ultracite check --no-ignore` and `ultracite fix --no-ignore` pass the flag to Oxlint, so the lint run now reaches `node_modules` and build output. `--no-ignore=cli` is the old meaning.
  
  Oxlint 1.97.0 throws in a JS plugin that reads a node inside `declare global`, `declare module "…"` or a `namespace` ([oxc-project/oxc#30960](https://github.com/oxc-project/oxc/issues/30960)), which the `anti-slop` preset's plugin does. 1.98.0 has the fix, so move past 1.97.0 if you use a JS plugin preset. Vite+ 1.10.0 bundles 1.97.0.
  
  Many rules that were already on report code they used to miss, such as `delete (x)` for `no-delete-var` and `typeof x === 5` for `valid-typeof`. See the release notes for [1.96.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.96.0), [1.97.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.97.0) and [1.98.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.98.0).
  
  Requires oxlint >= 1.97.0
  
  Requires vite-plus >= 1.10.0
- 0180433: Update the Stylelint packages `init` and `upgrade` install: `stylelint-order` to 9.0.0, `postcss-less` to 8.1.0 and `stylelint-config-standard` to 41.1.0. The preset's rules and options are unchanged, and the `stylelint` peer range stays at `^18.0.0`.
  
  `stylelint-order` 9.0.0 changes where `ultracite fix` puts some declarations. The preset sorts the properties in its list first and every other property alphabetically, except that a shorthand goes ahead of its longhands. 9.0.0 knows many more of those pairs, so `gap` now sorts ahead of `column-gap` and `row-gap`, `place-items` ahead of `justify-items`, `place-self` ahead of `justify-self`, `white-space` ahead of `text-wrap-mode`, and `columns` ahead of `column-height`. Expect `order/properties-order` to report blocks that passed before.
  
  That fixes a sort that changed what the CSS did. With 8.1.3, `ultracite fix` moved `column-gap: 2rem` in front of `gap: 1rem`, so the shorthand then overrode it. The other direction can change a result too: in a block that already had the longhand first, which `declaration-block-no-shorthand-property-overrides` reports, the fix now moves the shorthand up and the longhand starts to apply. Look at those blocks before you run `ultracite fix`.
  
  `postcss-less` 8.1.0 fixes how comments in Less files are parsed. See the [stylelint-order](https://github.com/hudochenkov/stylelint-order/releases/tag/9.0.0) and [postcss-less](https://github.com/shellscape/postcss-less/releases/tag/v8.0.0) release notes.
  
  Stylelint 18.1.0 and later run the rules in several passes when fixing, so a fix no longer leaves a new problem behind for the next run. `ultracite upgrade` installs the newest Stylelint 18.
- c60f7b4: On a Node.js too old to load it, such as Node.js 20, the CLI now prints the versions it supports and exits with code 1, instead of crashing inside a dependency with `TypeError: TEXT_ENCODINGS.union is not a function`. The check runs before anything else loads, and only refuses a major below the lowest one in `engines.node`: a newer Node.js outside that range still runs as it did before, and so does Bun.
- f20c746: `ultracite doctor` and `ultracite upgrade` no longer count an Oxlint JS plugin that a config only names in a comment. A commented-out `jsPlugins` entry, or a comment that mentions a package such as `@interfere/landmines/configs/recommended.json`, used to make `doctor` fail with "isn't installed, but the config loads it" and `upgrade` install the plugin. Both now read the names from the config's code, in `oxlint.config.ts` and in `.oxlintrc.jsonc`.
- c68a9ff: Generate a single brace glob for Lefthook pre-commit jobs. Running `ultracite init` again converts previously generated glob lists and respects the configured matcher.
  
  `init` now reads YAML anchors, aliases and merge keys (`<<: *defaults`) in a Lefthook config the way Lefthook does. It finds an Ultracite job that comes from an anchor and no longer adds a second one, and it checks a glob that a merge key or an alias brings in.
  
  `init` doesn't edit what an anchor shares with another hook or job, since the edit would change that one too. That covers the hook, its jobs list or commands, the Ultracite job, and its command or glob, both when updating the job and when adding it. It updates what it can and prints what to copy and the values to set. An anchor that nothing aliases shares nothing, so it no longer blocks an update.
  
  A job whose outdated command is shared keeps its file types until the command is replaced, and only gets its matcher fixed. The old command fixes the whole project, so widening its glob would run that for more commits.
  
  The job `init` prints for a config it can't edit (JSON, TOML, or YAML it can't parse) is now the whole job, with its `glob` and `stage_fixed`, and not just the command. `init` also says the config was left unchanged when it wrote nothing.
- 76089db: `ultracite init` and `ultracite upgrade` no longer corrupt a config file that has Windows line endings (CRLF) or tab indentation. When either command rewrote an existing `oxlint.config.ts`, it cut the parts it carries over, such as your own rules, imports and comments, from the wrong places in such a file, and wrote back a config with truncated lines that no longer parsed. The entry `init` adds to a CommonJS lint-staged config landed in the wrong place for the same reason. The other config modules `init` updates (`oxfmt.config.ts`, `eslint.config.mjs` and a Prettier config module) are read the same way and get the same fix. Files with Unix line endings and space indentation, which is what `ultracite fix` writes by default, were not affected.
- cc718ce: Remove Cursor CLI from the agents `ultracite init` sets up. SpaceX renamed Cursor to Grok Build on November 30, 2026, and the Cursor CLI merged into Grok Build's `grok` command ([Cursor is now Grok Build](https://grok.com/news/cursor-is-now-grok-build)). `--agents cursor-cli` still works and now means `--agents grok`, with a note to switch to the new ID. Both write the rules to `AGENTS.md`, so the files init writes don't change. The Cursor editor (`--editors cursor`) and its hook (`--hooks cursor`) stay as they are.
- f20c746: Update the `landmines` Oxlint preset to [`@interfere/landmines` 0.4.0](https://github.com/interfere-inc/landmines/releases/tag/%40interfere/landmines%400.4.0) ([#892](https://github.com/haydenbleasel/ultracite/issues/892)). Since [0.2.0](https://github.com/interfere-inc/landmines/releases/tag/%40interfere/landmines%400.2.0) the package ships one `landmines` plugin instead of the `landmines-testing`, `landmines-style`, `landmines-structure` and `landmines-types` plugins and their `@interfere/landmines/testing`, `/style`, `/structure` and `/types` entry points, so the preset failed to load against it with "Failed to load JS plugin: @interfere/landmines/structure". The preset now registers `{ name: "landmines", specifier: "@interfere/landmines" }` and enables the same ten rules at `error`, with `no-comments` still allowing `// WARNING:` and `// SAFETY:` comments.
  
  Every rule id changes from `landmines-<group>/<rule>` to `landmines/<rule>`, such as `landmines-structure/test-file-names` to `landmines/test-file-names`. Oxlint stops with "Plugin 'landmines-structure' not found" on a rule whose plugin isn't loaded, so if your config turns a landmines rule off or changes its options, rename it there. `ultracite upgrade` doesn't rename them for you.
  
  Requires `@interfere/landmines` >= 0.4.0. `ultracite upgrade` installs it, and `ultracite doctor` reports an older version.
  
  The preset also turns on twelve of the rules added in 0.2.0 to 0.4.0, all at `error`, so a project on the preset will see new errors after upgrading: `no-conditional-expect`, `no-parameter-branch`, `no-imported-mutation`, `no-elapsed-time-bound`, `no-shared-signal`, `no-cold-start-in-test`, `no-cold-import-in-test`, `no-stale-render-assertion`, `no-styling-class-assertion` and `no-clipboard-read-text` for tests, plus `no-silent-catch` and `no-self-container-query`. They are the correctness and suspicious rules upstream's recommended config enables, except `no-project-max-workers`. `no-conditional-expect` reports what `vitest/no-conditional-expect` and `jest/no-conditional-expect` already do, so turn it off if you extend the `vitest` or `jest` preset. The other twelve new rules are listed as `off` in the preset, each with its reason, such as the size limits Ultracite leaves off everywhere and `package-scripts`, which rejects the `check` and `fix` scripts `init` writes; turn any of them on in your own `rules`. The [presets guide](https://www.ultracite.ai/docs/presets#agent-shortcut-rules-with-landmines) lists all 34.
  
  Several of the ten original rules report more than they did in 0.1.1 too: `no-fixed-sleep` reports same-file sleep helpers, `Bun.sleepSync` and Playwright's `waitForTimeout` and `networkidle` waits, `no-flake-masking` reports Playwright and Jest retries and Playwright's raised timeouts, `no-unsignaled-poll` reports `vi.waitUntil` and test loops that await a clock deadline, and `strict-msw` requires every unhandled-request option to be strict. `colocated-tests` now points at a local `test/` directory, the one `test-file-names` accepts. `no-explicit-return-types` allows the return types TypeScript requires on self-recursive functions and lazy thunks.
- ab0b6ed: `ultracite init` now leaves legacy agent instructions and retired hooks outside the project untouched. A linked directory could previously cause cleanup to remove a file in another project when removing Ultracite's rules or hooks left the file empty.
- ab0b6ed: `ultracite init` now warns and leaves an Oxlint or Oxfmt configuration in place when a migration input is a symbolic link. This prevents copying settings from outside the project into a generated config or replacing a link during a rename from `.ts` to `.mts`. This also applies to the Bun provider.
- ab0b6ed: The standalone Husky pre-commit hook now treats filenames literally when re-staging fixes. A route such as `[id].ts` could previously stage unrelated changes to `i.ts` or `d.ts` in the same directory. Run `ultracite init --integrations husky` again to update an existing standalone hook. Hooks that use lint-staged or Bun's `--staged` mode are unaffected.
- 2380b9b: Write the preset imports of `oxlint.config.ts` in the order `ultracite fix` sorts them.
  
  `init` and `upgrade` wrote the imports in the order the presets are extended in, with `core` first, while the Oxfmt preset sorts imports by source. A config with a preset that sorts before another it's extended after (`angular`, `astro` or `anti-slop` next to `core`, or `react` next to `next`) failed `ultracite check` until `ultracite fix` re-sorted it. `ultracite upgrade` did this to a config that was already sorted when it added `env`. The imports are now written sorted, in root and workspace configs, and the order of `extends` is unchanged.
  
  A `selectJsPlugins([...])` selection longer than 80 columns is also written one name per line, the way Oxfmt formats it.
- bf481a0: Stop reporting untyped values in plain JavaScript files when Oxlint's type-aware linting is on.
  
  With `options: { typeAware: true }`, `ultracite/oxlint/core` ran every type-aware `typescript/*` rule on `.js`, `.jsx`, `.cjs` and `.mjs` files. In JavaScript with no type annotations, a `require()` result or an untyped parameter is `any`, so `typescript/no-unsafe-assignment`, `typescript/no-unsafe-call`, `typescript/no-unsafe-member-access` and the other `no-unsafe-*` rules reported nearly every line.
  
  Core now turns off, for JavaScript files, the type-aware rules that untyped code can't pass:
  
  - `typescript/no-unsafe-argument`, `typescript/no-unsafe-assignment`, `typescript/no-unsafe-call`, `typescript/no-unsafe-member-access` and `typescript/no-unsafe-return`, which report every `any` value.
  - `typescript/strict-boolean-expressions`, `typescript/no-implied-eval` and `typescript/prefer-promise-reject-errors`, which report an `any` value because it isn't known to be a boolean, a function or an `Error`. The base `no-implied-eval` and `prefer-promise-reject-errors` rules still run on JavaScript.
  - `typescript/prefer-readonly`, `typescript/prefer-readonly-parameter-types` and `typescript/use-unknown-in-catch-callback-variable`, whose only fix is a type annotation.
  
  The other type-aware rules, such as `typescript/no-floating-promises` and `typescript/no-misused-promises`, work from the types TypeScript infers and still run on JavaScript. TypeScript files are unchanged.
  
  Remove any `oxlint-disable` or `eslint-disable` comment for these rules from your JavaScript files. It no longer suppresses anything, so Oxlint reports it as unused in editors and with `--report-unused-disable-directives`.
  
  Oxlint applies a preset's `overrides` after your config's own `rules`, so a setting for one of these rules in `rules` no longer reaches JavaScript files. To run one there, set the rule in your own `overrides` for those files, or extend the new `ultracite/oxlint/typed-javascript` preset, which turns the first two groups back on.
- 40b2918: Remove three agents from `ultracite init` that no longer ship as coding agents. Google is shutting Jules down on December 31, 2026 ([Jules turndown](https://jules.google/docs/changelog/2026-10-29)). Firebender's coding agent ended on October 31, 2026 ([shutdown notice](https://firebender.com/)). AdaL is now a video agent ([adalagent.ai](https://adalagent.ai)).
  
  - `--agents jules`, `firebender` and `adal` now write `AGENTS.md` with a warning, as any agent ID init doesn't know does.
  - The skill installer no longer installs into `.adal`.
  - Init no longer removes the `.firebender/rules/ultracite.mdc` and `firebender.json` files that versions before 8.0.0 wrote. Delete them by hand if they're still in your project.
- 1a34a8b: Include Ultracite’s full MIT license in the `ultracite` package and in the agent skill so the copyright and permission notices travel with both downloads.
- d9ac885: Install the Ultracite skill where Claude Code and Junie look for it when you choose them in `init --agents`. Claude Code reads project skills only from `.claude/skills`, never from the shared `.agents/skills`, and `init` installed the skill there only when the project already had a `.claude` folder. Choosing Claude Code stopped creating that folder in 8.0.0, when its rules moved to `AGENTS.md`, so `init --agents claude --install-skill` left Claude Code without the skill unless you also chose its hook. Junie's documented skill folder is `.junie/skills`, and only Junie CLI also reads `.agents/skills`, in a trusted project. `init` now installs the skill into `.claude/skills` or `.junie/skills` for each of them you choose, as it does for AdaL, IBM Bob and Qoder.
- a3344cf: `ultracite fix --claude` and `ultracite fix --codex` now stop when Ultracite detects SonarJS in the lint configuration or in a report, keeping SonarJS diagnostics out of agent prompts. This includes `ultracite/eslint/core` and the full `ultracite/oxlint/js-plugins` preset. Run `ultracite fix` without either flag to apply automatic fixes as usual.

## 8.3.2

### Patch Changes

- 07d61dc: On Biome, `ultracite fix` no longer adds the `u` flag to regexes. `useUnicodeRegex` is still on and still reports, but its fix is now marked unsafe in the Biome preset, so only `ultracite fix --unsafe` applies it.
  
  The `u` flag changes what a regex matches. With it, `/k/i` also matches the Kelvin sign (U+212A), `/^\w+$/i` also matches the long s (U+017F), and `.` or a negated class takes a whole emoji instead of half of one. The fix added the flag to every regex that still parsed with it and left nothing to review. Oxlint has no fix for the same rule and ESLint only offers a suggestion, so the three presets now agree.
  
  In a Biome project, a regex without the flag now stays reported as an error until someone adds it, where `fix` used to add it silently. Before adding it, check a regex that uses `i`, `.`, `\w`, `\b` or a negated class, and suppress the rule where the regex has to stay as it is.
- 1c27fdf: Update Biome to 2.6.9. The release adds 28 nursery rules, which the Biome presets leave off, and promotes, renames or removes none, so the presets are unchanged and the `@biomejs/biome` peer range stays at `^2.6.7`.
  
  Biome 2.6.9 fixes a false syntax error we reported. An import that mixes an inline `type` specifier with a value and carries import attributes, such as `import { type A, b } from "./m" with { … }`, is no longer reported as a type-only import ([biomejs/biome#13304](https://github.com/biomejs/biome/issues/13304)). An import whose specifiers are all inline `type` is still reported, though TypeScript accepts it.
  
  Several rules the presets already turn on change after upgrading. `noDescendingSpecificity` no longer reports nested selectors that style different elements, and now reports `a:hover { … }` followed by `a { … }`, as Stylelint does. `noDuplicateSelectors` finds duplicates it missed, such as a repeated attribute selector with a quoted value. The test rules `noIdenticalTestTitle`, `useTestHooksOnTop` and `useTestHooksInOrder` now check the tests inside `describe.todo`, `describe.skipIf(…)` and Playwright's `test.describe.serial` blocks. `useFilenamingConvention` reports once per HTML, Vue, Svelte or Astro file instead of once per embedded script, and in Astro files `useImportType`, `noUndeclaredVariables` and `noUnusedVariables` follow what the template uses.
  
  The HTML formatter now collapses whitespace in a static `class` attribute, formats a valid `style` attribute as CSS declarations, and no longer adds a line break, which rendered as a space, between elements that touch in the source. See the [2.6.9 release notes](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.9).
- c4a76b5: Update oxfmt to 0.80.0. The release changes no options, so the preset is unchanged and the `oxfmt` peer range stays at `>=0.71.0 <1`.
  
  It is mostly bug fixes. oxfmt no longer hangs when it runs with a single worker thread, an assigned class breaks a long `extends` or `implements` clause the way any other class does, and CSS, HTML and Markdown each get formatting fixes. If you set your own `sortImports.groups` and wrap groups in an array, the order inside the array now breaks ties between imports from the same source; the preset sets no groups, so its import order is the same. See the [0.80.0 release notes](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.80.0).
- 517d36e: Update Oxlint to 1.95.0 and `oxlint-tsgolint` to 7.0.2008, and enable Oxlint's new type-aware rule, [`typescript/no-unsafe-class-instance-assignment`](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-class-instance-assignment.html), in the core Oxlint preset.
  
  The rule reports a value used where an instance of a class is expected when it wasn't created by that class's constructor, such as `const user: User = { name: "a" }`. It matches the `@typescript-eslint` rule of the same name that the ESLint type-aware preset already enables. Like the other type-aware rules, it only runs with `oxlint --type-aware` and `oxlint-tsgolint` installed, and Oxlint 1.95.0 needs `oxlint-tsgolint` 7.0.2008 or later.
  
  Oxlint 1.95.0 also repairs two fixes we reported, both applied by `ultracite fix --unsafe`. `unicorn/prefer-logical-operator-over-ternary` keeps the parentheses a nested ternary or an arrow function needs, where it used to write `x || y ? a : b` ([oxc-project/oxc#29877](https://github.com/oxc-project/oxc/issues/29877)). `no-unneeded-ternary` leaves `f() ? true : true` alone instead of deleting the call ([oxc-project/oxc#29878](https://github.com/oxc-project/oxc/issues/29878)), and turns `a + b ? true : false` into `!!(a + b)`, not `a + b`.
  
  The rewrites for `no-unsafe-negation`, `jest/prefer-to-contain` and `vitest/prefer-to-contain` are now suggestions, so plain `ultracite fix` reports them and `--unsafe` applies them.
  
  Requires oxlint >= 1.95.0
- 972f6c9: The agent rules that `ultracite init` writes (`AGENTS.md`, `CLAUDE.md` and the editor rules files), and the code standards in the bundled skill, now say when not to hoist a regex. The line was "Use top-level regex literals instead of creating them in loops", with no exception. A regex with the `g` or `y` flag keeps its position between calls, so moving one to the top level and sharing it changes what `test` and `exec` return, and no lint rule reports that. The line now leaves those regexes out, as Biome's `useTopLevelRegex` already does.
- de8593e: `sonarjs/comment-regex` is now off in the ESLint preset and the Oxlint JS plugins preset. The rule reports comments that match a `regularExpression` option and does nothing without one, so it was listed as on and never reported. Nothing changes in what gets reported. To use the rule, turn it on in your own config with a pattern.
- 86f7964: `sonarjs/no-empty-test-file` no longer reports every source file with `eslint-plugin-sonarjs` 4.2.3 or later ([#885](https://github.com/haydenbleasel/ultracite/issues/885)). That release removed the rule's own check for test files and leaves picking them to SonarQube, which the standalone plugin doesn't have. The ESLint preset and the Oxlint JS plugins preset now turn the rule off everywhere and back on for files named `*.test.*`, `*.spec.*` and `*.cy.*`, the files the plugin checked before. Helpers and fixtures under `__tests__` and type-test files (`*.test-d.ts`) are still not reported.
- de8593e: Three SonarJS regex rules are now off in the ESLint preset and the Oxlint JS plugins preset.
  
  - `sonarjs/no-regex-spaces` threw "Expected regexp or string literal" on a pattern with two spaces that isn't written in the `RegExp` call itself, such as `const pattern = "a  b"` followed by `new RegExp(pattern)`, or a concatenation. On ESLint that stopped the whole run. On Oxlint the file lost every report from the JS plugins. The core `no-regex-spaces` rule still reports repeated spaces in regex literals and string arguments.
  - `sonarjs/concise-regex` said to replace `[\w\W]` and `[\d\D]` with `.`. Those classes match any character, line breaks included, and `.` doesn't without the `s` flag, so following the message changed what the regex matched. Its other advice, such as `\d` for `[0-9]` and `+` for `{1,}`, was style only and goes with it.
  - `sonarjs/no-invalid-regexp` reported each invalid `RegExp` call a second time, next to the core `no-invalid-regexp`, which reports everything it does and an invalid pair of flags as well.
  
  The other SonarJS rules that overlap a core regex rule (`sonarjs/no-control-regex`, `sonarjs/no-empty-character-class` and `sonarjs/no-misleading-character-class`) stay on. They also check a pattern held in a constant, which a core rule misses in ESLint, Oxlint or both.

## 8.3.1

### Patch Changes

- 6a8d57f: The prompt `ultracite fix --claude` and `ultracite fix --codex` give the agent has two changes.
  
  It now separates rewriting code from disguising it. Writing the code in the form a rule asks for is the fix: a nested ternary as early returns, a declaration as an arrow function. Disguising code so the rule stops matching, by rewording a comment, re-spelling a name or splitting a string, is not, and the agent leaves the issue for review when that is the only way to clear it. The earlier wording listed "an equivalent construct" among the things that aren't a fix, which read as ruling out the rewrite the rule wanted.
  
  It also tells the agent not to turn a conditional or lazy load, a `require` or `import()` inside a branch or a function, into a static import at the top of the file, even when a rule's message asks for one. The agent leaves that issue for review and says why.
- 6a8d57f: The agent rules that `ultracite init` writes (`AGENTS.md`, `CLAUDE.md` and the editor rules files), and the code standards in the bundled skill, now say what the presets enforce about conditionals:
  
  - "Prefer simple conditionals over nested ternary operators" is now "Use a single ternary for a choice between two values. For three or more outcomes, use early returns or a lookup; never nest ternaries".
  - "Use early returns to reduce nesting" now adds "and put braces around every `if` body, including a one-line guard".
  - The React and JSX section has a new line: "In JSX, work out a multi-way condition in a variable or helper above the `return`, not in a chain of ternaries".
  
  Existing projects get the new wording by running `ultracite init` again.
- af73526: `ultracite init` now sets `"javascript": { "jsxRuntime": "reactClassic" }` in the Biome config of a project whose `tsconfig.json` or `jsconfig.json` compiles JSX with the classic runtime (`"jsx": "react"`, set there or inherited through `extends`). Biome otherwise treats `import React from "react"` as unused in a file that only uses JSX, and since the core preset marks the `noUnusedImports` fix safe, `ultracite fix` deleted an import that JSX needs (and `useImportType` turned it into `import type React` where React was also used as a type). An existing config gets the setting added beside its other `javascript` settings, and a `jsxRuntime` you've set yourself is left alone. `ultracite doctor` warns about a Biome config that is missing it, and `ultracite upgrade` adds it.
- 4ce8f28: The Biome core preset now sets `useImportType` to the `separatedType` style, so `ultracite fix` writes a mixed import as `import type { A } from "x"` plus `import { b } from "x"`. Biome's default wrote `import { type A, b }`, the inline form that `consistent-type-specifier-style` reports in the Oxlint and ESLint presets, so the three linters disagreed about the same line. Expect existing inline type specifiers to be reported and rewritten on the next `ultracite fix`.
- 372a182: Update Biome to 2.6.8. Biome 2.6.5 to 2.6.8 add 146 nursery rules, which the Biome presets leave off, and promote, rename or remove none, so the lint rules in the presets are unchanged.
  
  Several rules the presets already turn on report more after upgrading. `useWhile` reports `for (;;)` and fixes it to `while (true)`. `noUselessStringConcat` reports literals joined after another value, such as `foo + "a" + "b"`. `noUnreachableSuper` reports `this` in a constructor parameter's default value. `noVueDuplicateKeys` checks what `setup()` returns, and `noUnresolvedImports`, which `biome/type-aware` turns on, reports a default import from a module that only has `export *`. The type-aware rules now narrow a variable after a `typeof`, equality, nullish or truthiness check and evaluate conditional types, so they report less on code that was already correct.
  
  The `useSortedProperties` assist that core turns on now sorts each run of consecutive declarations on its own and keeps nested rules, at-rules and SCSS variable declarations where they are. The unsafe fix for `noDistractingElements` removes the whole `<marquee>` element instead of only its opening tag, which left code that didn't parse ([biomejs/biome#13107](https://github.com/biomejs/biome/issues/13107)). Linting is faster, by up to 61% on files without suppression comments.
  
  The Markdown formatter is now on in core, so `ultracite fix` formats `.md` files and `ultracite check` reports the ones that aren't formatted. It was off only because earlier 2.6 releases changed the rendered text, rewriting a literal `[ ]` in prose to `[]`, and 2.6.7 fixed the last of that. Expect a one-time reformat on upgrading: it pads tables, normalises emphasis markers and formats the code inside fences. To keep Markdown as it is, set `"markdown": { "formatter": { "enabled": false } }` in your `biome.jsonc`. See the release notes for [2.6.5](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.5), [2.6.6](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.6), [2.6.7](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.7) and [2.6.8](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.8).
  
  Requires @biomejs/biome >= 2.6.7
- 9e44f45: Update `eslint-plugin-unicorn` to 80. It needs Node.js 22.13, which is below the Node.js version Ultracite already asks for. The ESLint preset turns on its three new rules, like every other Unicorn rule:
  
  - [`unicorn/require-spread-parentheses`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/require-spread-parentheses.md) asks for `{...(enabled && overrides)}` instead of `{...enabled && overrides}`. Prettier and Oxfmt already print the parentheses, so formatted code doesn't change.
  - [`unicorn/prefer-regexp-exec`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/prefer-regexp-exec.md) reports `text.match(/uni(corn)/)` on a string it can recognise without type information and fixes it to `/uni(corn)/.exec(text)`. A regex with the `g` flag is left alone.
  - [`unicorn/prefer-options-parameter`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/prefer-options-parameter.md) reports optional positional parameters that could be properties of an options object, as in `run(input, verbose = false, options = {})`. Its `checkWithoutOptionsObject` option stays off, so a function with no options object isn't asked to grow one. It has no fix, so expect new errors to work through by hand.
  
  Unicorn 80 took `no-async-promise-finally` out of its recommended config. The preset turns on every Unicorn rule, so it stays on. `prefer-ternary`'s new `checkNestedTernaries` option stays off, because it asks for the nested ternary that `no-nested-ternary` reports.
  
  Rules that were already on report more: `no-useless-coercion` reports a redundant `!!`, `no-unnecessary-default-arguments` checks generic functions, `prefer-json-import` reports JSON loaded through `createRequire()` and fixes it, `prefer-simplified-conditions` factors comparisons with any operator, and `no-async-iterator-callback` and `no-async-promise-finally` follow a callback held in a `let` or `var` that is never reassigned. Others report less: `no-useless-undefined` ignores `return undefined` in a getter, `prefer-module` ignores `.cts` files and `prefer-math-min-max` only reports comparisons of known numbers in TypeScript. See the [release notes](https://github.com/sindresorhus/eslint-plugin-unicorn/releases/tag/v80.0.0).
- 9e44f45: Update the ESLint packages `init` installs: typescript-eslint 8.73, `eslint-plugin-import-x` 4.18.1, `eslint-plugin-solid` 0.20, `@angular-eslint/eslint-plugin`, `@angular-eslint/eslint-plugin-template` and `@angular-eslint/template-parser` 22.8, `eslint-plugin-svelte` 3.24.1, `eslint-plugin-vue` 10.12.1, `eslint-plugin-jsdoc` 65.4.12, `eslint-plugin-storybook` 10.6.7, `@tanstack/eslint-plugin-query` 5.108, `@next/eslint-plugin-next` 16.4.6, `eslint-plugin-cypress` 7.0.5, `eslint-plugin-jest` 29.17.1, `eslint-plugin-playwright` 2.12.2, `eslint-plugin-qwik` 1.20.4 and `@darraghor/eslint-plugin-nestjs-typed` 7.5.10. The presets were checked against ESLint 10.15, and the `eslint` peer range stays at `^10.9.0`.
  
  New rules the presets turn on:
  
  - `ultracite/eslint/type-aware`: [`@typescript-eslint/no-unsafe-class-instance-assignment`](https://typescript-eslint.io/rules/no-unsafe-class-instance-assignment) reports an object literal, or another value no constructor made, used where an instance of a class is expected, such as `const point: Point = { x: 1, y: 2 }`.
  - Angular: [`@angular-eslint/no-global-document`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/no-global-document.md) reports the global `document` in a component, directive, service or pipe, where server-side rendering has none. In templates, [`no-multi-token-class-key`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin-template/docs/rules/no-multi-token-class-key.md) reports a `[class]` object key with a space in it, which Angular drops, and [`prefer-let-for-async-pipe`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin-template/docs/rules/prefer-let-for-async-pipe.md) reports the same `async` pipe expression used twice in one view. `prefer-style-binding` also gets its new `bindUnits` option, so ``[style.height]="`${height()}em`"`` is reported in favour of `[style.height.em]="height()"`.
  - Solid: `solid/validate-jsx-nesting` reports JSX the HTML parser restructures, such as `<p><div /></p>`. `solid/action-yield-after-await` asks for a bare `yield` after each `await` in a generator passed to Solid 2.0's `action()`. `solid/no-unassigned-vars` is the core `no-unassigned-vars` with `ref={el}` counted as an assignment; the Solid preset now turns the core rule off in `.jsx` and `.tsx` files, where it reported every `let el; <div ref={el} />`.
  
  `eslint-plugin-import-x` 4.18 adds four rules about barrel files, and the preset leaves all of them off to keep the decisions it already has: `avoid-barrel-files` and `avoid-re-export-all` report what a package's entry point has to do, `avoid-namespace-import` reports the `import * as` that `no-namespace` allows, and `avoid-importing-barrel-files` is a different check from the one the Oxlint preset runs.
  
  `solid/removed-api` is now off in the Solid preset. It reports the APIs Solid 2.0 removed (`onMount`, `batch`, `mergeProps`, imports from `solid-js/web`) whichever version of Solid the project uses, so in a Solid 1.x project it reported correct code. The Oxlint Solid preset turns core's `no-unassigned-vars` off in `.jsx` and `.tsx` files as well, since Oxlint has no Solid rule to replace it.
  
  Some rules that were already on behave differently. `solid/reactivity` again reports a stale capture in a handler declared as a statement. `eslint-plugin-import-x` rewrote its module analysis: `no-cycle` now reports cycles through side-effect imports, and many `no-duplicates`, `extensions` and `order` fixes were corrected. ESLint 10.15 makes `func-names` and `accessor-pairs` check a few more forms.
- ce98db5: Update oxfmt to 0.79.0. The release changes no options, and the `oxfmt` peer range stays at `>=0.71.0 <1`, but `ultracite fix` can reformat files it used to leave alone after upgrading:
  
  - `.html` files (0.76.0) and `.vue` files (0.77.0) are now formatted by oxfmt's own HTML formatter instead of the bundled Prettier, so their output can differ in places.
  - The files oxfmt still hands to Prettier, such as `.mdx`, `.astro` and `.svelte`, are formatted by Prettier 3.10.1 instead of 3.9.10.
  - A parenthesised expression that is indexed, such as `(a ?? [])[1]`, breaks inside its parentheses the way `(a ?? []).b` does.
  - Tailwind class sorting now reaches calls printed as member chains and no longer sorts template literals inside calls that aren't Tailwind functions.
  
  It also fixes a run of formatting bugs, among them decorators dropped from rest parameters, parentheses dropped around a generic function type in a type assertion and around `<` on the left of `>`, and TypeScript in `.astro` files, which is now formatted as TSX. `ultracite init` now installs `@astrojs/compiler-rs` 0.5.3 for Astro projects. See the release notes for [0.76.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.76.0), [0.77.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.77.0), [0.78.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.78.0) and [0.79.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.79.0).
- 9013134: Update Oxlint to 1.94.0 and `oxlint-tsgolint` to 7.0.2007, and turn `unicorn/prefer-export-from` back on in the Oxlint core preset.
  
  The rule was off because its fix, applied by `ultracite fix --unsafe`, dropped an export when one `export { a, b }` list re-exported names from two modules. Oxlint 1.94.0 no longer offers the fix in that case ([oxc-project/oxc#29318](https://github.com/oxc-project/oxc/issues/29318)), so the rule reports again and the ESLint and Oxlint presets agree.
  
  Oxlint 1.94.0 also fixes three things we reported while measuring the presets: plain `--fix` no longer adds an empty dependency array to a `useMemo` or `useCallback` that has none, `func-style` reports a function that shares its name with a type, and `jsx-a11y/lang` no longer repeats `html-has-lang`'s report on a missing `lang`. The JSX accessibility rules that look at event handlers now match lowercase `onclick`, as Solid allows; Solid's `on:click` and Qwik's `onClick$` are still not seen.
  
  Several fixes that plain `ultracite fix` used to apply are now suggestions, which run only with `--unsafe`, among them `no-useless-escape`, `no-useless-undefined`, `prefer-ts-expect-error` and `no-import-type-side-effects`.
  
  Requires oxlint >= 1.94.0
- b71c0a6: Update `postcss-less`, the syntax the Stylelint preset reads `.less` files with, to 7.1.1. It parses more Less: `@{var}` interpolation in an at-rule's prelude and in property names, function calls, lookup expressions, and mixins with a digit or a backslash in their name. It is ESM-only and needs Node.js 22, which Ultracite already requires.
- 15722fc: Update `prettier-plugin-svelte`, which `init` installs for Svelte projects on ESLint, to 4.2.0. It now puts an element's content on its own lines instead of hugging `>` and `</`, because Svelte 5 removes whitespace at the start and end of an element, so `ultracite fix` can reformat `.svelte` files after upgrading. It also keeps an empty `{:catch}` block, respects `singleQuote` in `<svelte:element this={'tag'}>` and no longer drops comments in an opening tag without attributes. See the [changelog](https://github.com/sveltejs/prettier-plugin-svelte/blob/main/CHANGELOG.md#420).
  
  The Prettier preset was checked against Prettier 3.10.1, which changes no option it sets. The `prettier` peer range stays at `^3.5.3`.
- dd312af: Update `eslint-plugin-react-doctor` and `oxlint-plugin-react-doctor` to 0.9.23. The release adds, removes and renames no rule, so the React Doctor lists in the ESLint React preset and in `ultracite/oxlint/js-plugins` are unchanged. It fixes false positives, among them a `type="Submit"` button, a listener whose cleanup releases a renamed handle, `useFocusEffect` callbacks whose cleanup the hook owns, and TanStack Table v9 `useTable` options under the React Compiler. `no-reset-all-state-on-prop-change` no longer crashes on a BigInt literal. One check reports more: a timer that an async function started by `useEffect` creates after an `await` is reported when nothing checks that the effect is still live. See the [release notes](https://github.com/millionco/react-doctor/releases/tag/eslint-plugin-react-doctor%400.9.23).
- 36b79d7: Update `@shadcn/lint`, the plugin behind `ultracite/oxlint/shadcn`, to 0.2.5. It has the same six rules and options, so the preset is unchanged. The release fixes false positives: a call to a `cva` or `tv` result defined in the same file is followed instead of reported as dynamic, a plain element that is the `render` target of a component that adds no classes is left alone, `data-*` and `aria-*` attributes are no longer read as class lists, and `p-4` stays a spacing when the theme resets `--spacing-*`. It also reads `@import "tailwindcss"` the way Tailwind does, reads tsconfig `paths` from a root `tsconfig.base.json`, and no longer stalls or overflows the stack on very long class tokens, const chains and barrel chains. See the release notes for [0.2.4](https://github.com/shadcn-ui/lint/releases/tag/%40shadcn%2Flint%400.2.4) and [0.2.5](https://github.com/shadcn-ui/lint/releases/tag/%40shadcn%2Flint%400.2.5).
- 95ca1d5: The `landmines` Oxlint preset now allows `// SAFETY:` comments, so it can be extended together with `anti-slop`. `anti-slop/require-safety-comment-for-type-assertion` requires that comment on every type assertion and `landmines-style/no-comments` used to report it, which left no way for an assertion to pass both presets. [`@interfere/landmines` 0.1.1](https://github.com/interfere-inc/landmines/releases/tag/%40interfere/landmines%400.1.1) added an `allow` option for the comment prefixes to keep ([interfere-inc/landmines#4](https://github.com/interfere-inc/landmines/issues/4)), and the preset sets it to `["WARNING", "SAFETY"]`. If you turned one of the two rules off to work around the clash, you can turn it back on.
  
  Requires `@interfere/landmines` >= 0.1.1. `ultracite upgrade` installs it, and `ultracite doctor` reports an older version.
  
  The same release widens four testing rules, so a project on the preset may see new errors after upgrading: `no-fixed-sleep` now reports timer callbacks with a block body and sleeps inside `act`, `waitFor` and promise callbacks, `no-flake-masking` reports `testTimeout` and `hookTimeout` in a Vitest config, and `no-unsignaled-poll` reports `expect.poll` chains that end in a spy matcher. `strict-msw` accepts more valid setups than before.
- 6c351c5: Three changes to what the Oxlint and ESLint presets report, each removing a report that had no good way to clear it.
  
  `consistent-type-imports` no longer reports `import()` type annotations. `typeof import("./module")` is the only way to type a lazily or conditionally loaded module without loading it, and the report had no fix. An import that is only used as a type is still reported and still rewritten to `import type`.
  
  On ESLint, `ultracite fix` now writes a leaked `&&` in JSX as `{!!count && <List />}` instead of `{count ? <List /> : null}`. `react/jsx-no-leaked-render` is set to prefer the coercion, because its ternary fix turned `{count && (a ? <b /> : <i />)}` into a nested ternary, which `no-nested-ternary` then reported with no fix.
  
  Three rules that reported a problem another rule already reports are off, so each problem is reported once:
  
  - `no-negated-condition` is off in the Oxlint and ESLint presets. `unicorn/no-negated-condition` reports the same conditions at the same position and has a fix.
  - `sonarjs/no-nested-conditional` is off in the ESLint preset and the Oxlint JS plugins preset. `no-nested-ternary` reports the same nesting. The SonarJS rule also reported a ternary nested through a template literal or a call argument, as in ``a ? `x${b ? 1 : 2}` : "z"``, and nothing reports that now.
  - `unicorn/no-useless-else` is off in the ESLint preset. `no-else-return` reports the same `else`, and the Unicorn rule's fix flattened an `else if` chain into separate guards, which the Oxlint preset keeps. Its reports on an `else` after `throw`, `break` or `continue` go with it, since `no-else-return` only looks at `return`.
- af73526: `ultracite fix` now runs Oxlint's fix pass a second time when the first one reports anything, and when the second still reports something it finishes with a pass that only checks, after Oxfmt, and reports what that found. Oxlint applies fixes in a single pass: some fixes only become possible after another has run (two imports of a module are merged, then split into values and types), and when one fix also settles what another rule reported, Oxlint still printed that diagnostic and exited non-zero, so `fix` failed on a file it had just made clean and passed when run again. `import { type Foo } from "./types"` was enough to see it. A pass that changes nothing can't report a problem it has just fixed, so what `fix` prints and its exit code now describe the files as it left them, with positions from the formatted file. The same goes for `fix --hook`, which no longer hands the agent a problem that's already gone, and the autofix pass of `fix --claude` and `fix --codex` runs twice in the same way before its report. A run with nothing to report costs one Oxlint pass, as before, and Oxfmt still runs after the last pass that changes files. That includes a run with `-f json`: a JSON report with no diagnostics is recognised as clean.
- 0915670: Move the Stylelint preset to Stylelint 18. `ultracite init` now installs `stylelint` 18, `stylelint-config-standard` 41 and `stylelint-order` 8, and no longer installs `stylelint-config-idiomatic-order`. `stylelint-config-standard` 41 only supports Stylelint 18, so the `stylelint` peer range moves from `^17.0.0` to `^18.0.0`. Run `ultracite upgrade` to move a project across: it installs the three packages at these versions, and until then `ultracite doctor` reports Stylelint 17 as too old and Stylelint can stop with `Could not find "stylelint-order"`. `upgrade` leaves `stylelint-config-idiomatic-order` in your `package.json`. Nothing loads it any more, so you can remove it.
  
  The property order is unchanged. `stylelint-config-idiomatic-order` has had no release since 2023 and depends on a `stylelint-order` whose fix Stylelint 18 no longer runs, so the preset now holds the same list of 64 properties itself and loads `stylelint-order` directly, with the same `order/properties-order` options: positioning, then display and the box model, then every other property alphabetically. `ultracite fix` gives the same output on CSS, SCSS and Less as it did on Stylelint 17, apart from three things `stylelint-order` 8 does differently:
  
  - A file with a `stylelint-disable` comment anywhere in it is now sorted. Before, its order was reported and never fixed.
  - A logical border shorthand now comes before its longhands, as the physical ones always did: `border-block-style` before `border-block-start-style`, `border-inline-width` before `border-inline-end-width`, and so on.
  - A property name with capitals in it, such as `DISPLAY`, is placed where its lowercase form goes.
  
  Rule changes from Stylelint 18 and `stylelint-config-standard` 41:
  
  - [`value-no-invalid`](https://stylelint.io/user-guide/rules/value-no-invalid) is new and on for CSS. It reports a value that can't be parsed and math that adds a number to a length or percentage, such as `calc(1px + 2)`. `declaration-property-value-no-unknown` reported these before, so CSS gets the same errors under a new rule name. It is off for SCSS and Less, whose values aren't CSS until they're compiled, and it accepts Tailwind's `--spacing()`, `--alpha()` and `theme()`.
  - [`at-charset-rule-no-invalid`](https://stylelint.io/user-guide/rules/at-charset-rule-no-invalid) is new and on. It reports an `@charset` that isn't at the very start of the file or doesn't put its encoding in double quotes.
  - `declaration-property-value-no-unknown` now follows `var()`. With `--accent: red` declared in the file, `top: var(--accent)` is reported, because `red` isn't a value `top` takes. Expect new errors where a custom property is used for a property its value doesn't fit. Stylelint 18's [`referenceFiles`](https://stylelint.io/user-guide/configure#referencefiles) option tells it about custom properties declared in other files.
  - `declaration-block-single-line-max-declarations` is gone. Stylelint 18 removed the rule, and Prettier already puts each declaration on its own line.
  - `function-no-unknown` no longer reports an unknown function with a vendor prefix, such as `-webkit-unknown()`. In CSS, `declaration-property-value-no-unknown` still reports the value.
  
  Stylelint 18 supports Node.js 22.22.2 and later, 24.15.0 and later, and 26. It leaves out Node.js 25, which Ultracite's own range allows: it runs there, but your package manager warns about the engine when it installs it, and one set to enforce engines refuses. If your own Stylelint config sets `declaration-block-single-line-max-declarations`, passes `propertiesSyntax` or `typesSyntax` to `declaration-property-value-no-unknown`, or names a plugin or config by a path with no file extension, see the [migration guide](https://github.com/stylelint/stylelint/blob/main/docs/migration-guide/to-18.md).
  
  Requires stylelint >= 18.0.0

## 8.3.0

### Minor Changes

- 247352f: Add an opt-in `ultracite/oxlint/landmines` preset for [`@interfere/landmines`](https://github.com/interfere-inc/landmines), Oxlint rules for the shortcuts a coding agent takes to get a green check. All ten rules run at `error`: `no-test-doubles`, `strict-msw`, `no-fixed-sleep`, `no-unsignaled-poll` and `no-flake-masking` for tests, plus `no-comments`, `colocated-tests`, `test-file-names`, `package-exports` and `no-explicit-return-types`. Enable it with `ultracite init --linter oxlint --js-plugins @interfere/landmines`, or extend it alongside `ultracite/oxlint/core` after installing `@interfere/landmines`. `doctor` and `upgrade` check and reinstall the package for configs that load it.
  
  The preset is Oxlint-only. Its `no-comments` rule rejects the `SAFETY:` comment that `anti-slop/require-safety-comment-for-type-assertion` requires ([interfere-inc/landmines#4](https://github.com/interfere-inc/landmines/issues/4)), so turn one of the two off when extending both presets.

### Patch Changes

- f23eb8e: `ultracite fix --claude` and `fix --codex` now give the agent the rule description and documentation link for `jsdoc-js/*` and `tsdoc/*` diagnostics on Oxlint. Oxlint's report has neither for a rule that comes from a JS plugin, so Ultracite reads them from the plugin, but only did so for `eslint-plugin-github`, `eslint-plugin-sonarjs` and `oxlint-plugin-react-doctor`. The two documentation plugins were left with the one-line message alone.
- 39577c0: Running `ultracite init` again no longer rewrites an `.aider.conf.yml` that already has Ultracite's settings. The file was re-serialised even when nothing needed changing, which normalised its spacing (`read:   [AGENTS.md]` became `read: [ AGENTS.md ]`, and aligned comments moved) and listed it as updated. It is now left exactly as written unless a key changes.
- d0219d3: `ultracite fix --claude` and `fix --codex` on Biome now ask `biome explain` about each rule once. A rule Biome couldn't describe was not remembered, so `biome explain` ran again for every diagnostic of that rule, which slowed down a run with many of them.
- 9b94a7a: `ultracite doctor` now gives the right advice when a `.oxlintrc.jsonc` or `.oxfmtrc.jsonc` sits next to the TypeScript config. It told you to delete one of the two files, where for a `.json` file it says to run `ultracite init`, which migrates the JSON config into the TypeScript one. `init` migrates `.jsonc` files the same way, so `doctor` now says so. When three config files are present, the message also reads "are all present" instead of "are both present".
- 88f51b2: In a monorepo on the ESLint provider, `ultracite init` now gives a workspace config its framework's type-aware add-on when the root `eslint.config.*` imports `ultracite/eslint/type-aware` with single quotes. Only a double-quoted import was recognised, so after a formatter rewrote the root config with single quotes, a new workspace config was written without `ultracite/eslint/<framework>/type-aware`.
- 984ef22: `ultracite init` no longer reformats `package.json` when it updates a `lint-staged` config stored there. The file was written back with two-space indentation and LF line endings, so a tab-indented or CRLF `package.json` came back with every line changed. It now keeps the file's own indentation and line endings, as the other `package.json` edits `init` makes already do.
- b21013f: `ultracite init` no longer writes a duplicate key into `oxlint.config.ts` when the key it is checking for is quoted or has a comment on the line above. Two cases were affected. With `--type-aware`, a config whose own `options` sat under a comment got a second `options: { typeAware: true }` ahead of it, which the project's `options` then overrode, so type-aware linting stayed off without the usual notice. And when a leftover `.oxlintrc.json` was migrated, a key such as `"rules"` that the TypeScript config already set was added again from the JSON file, where it took precedence. Both now compare the parsed key, so the config's own value is kept.
- 3c0aef1: On Oxlint, `ultracite check` and `ultracite fix` no longer fail when given a file Oxlint doesn't lint whose path contains glob characters, such as `app/[slug]/styles.css` or `app/[slug]/data.json`. The path was taken for a glob and passed to Oxlint, which exited 1 with "No files found to lint". That broke lint-staged and editor hooks whenever the only changed file was a stylesheet, JSON or Markdown file inside a Next.js dynamic route folder. A path that exists on disk is now treated as a file, and Oxlint is skipped for it as it is for any other file it doesn't lint.
- ab7aca8: `ultracite init`, `doctor` and `upgrade` now read an Oxlint JS plugin selection written with single quotes, such as `selectJsPlugins(['sonarjs', 'github'])`. Only double-quoted names were recognised, so in a project whose formatter uses single quotes the selection read as empty: running `init` again removed the JS plugins from `oxlint.config.ts`, and `doctor` and `upgrade` skipped their packages. A legacy config with single-quoted preset names in a string `extends` array is read the same way.
- 7d81f39: The rules `ultracite init` writes to `AGENTS.md`, `CLAUDE.md` and the other agent rules files now pass the formatter it sets up. The "Framework-Specific Guidance" section had no blank line between each bold label and the list under it, which Oxfmt and Prettier both reformat, so `ultracite check` failed on a freshly written rules file, and running `init` again undid what `ultracite fix` had changed. Run `ultracite init` again to pick up the corrected block.
- 4a32ea7: On the ESLint provider, `ultracite check` and `ultracite fix` now run Stylelint when the target is a quoted glob that isn't limited to stylesheets, such as `"src/**"` or `"**/*.{css,ts}"`. A glob with no extension was treated as a directory name and its wildcards escaped, and a glob ending in a non-style extension was dropped, so Stylelint matched nothing and the stylesheets went unlinted without a message. Those globs are now expanded and their `.css`, `.scss` and `.less` files passed to Stylelint. Directories, single files and globs that already name a style extension behave as before.
- c4c756e: `ultracite upgrade` no longer reinstalls `storybook` in an ESLint project that uses Storybook without the `storybook` preset. `storybook` is in the list of packages the preset installs because `eslint-plugin-storybook` needs it as a peer, and `upgrade` reinstalls every listed package the project already has, so a project on an older Storybook major had it moved to the version Ultracite pins. It is now reinstalled only when the config imports `ultracite/eslint/storybook` or the project has `eslint-plugin-storybook`.
- 3748eda: `ultracite init` no longer refuses to write into a directory whose name starts with two dots, such as `..apps`. The check that keeps writes inside the project treated any relative path beginning with `..` as leaving it, so `init` stopped with "Refusing to write outside project". Only a leading `..` path segment is rejected now.

## 8.2.1

### Patch Changes

- 7c4d3d3: The Biome `cypress` preset now declares the globals Cypress injects: `cy`, `Cypress`, and the Mocha and Chai ones (`describe`, `it`, `beforeEach`, `expect`, and the rest). The preset was empty, so `noUndeclaredVariables` reported every one of them in each `*.cy.*` spec and each file under `cypress/`. The ESLint preset already declared them.
- e1ac218: The Biome `nestjs` and `angular` presets now parse parameter decorators. Biome rejects them unless `javascript.parser.unsafeParameterDecoratorsEnabled` is on, so every `create(@Body() cat: Cat)` in a NestJS controller, and every `constructor(@Inject(TOKEN) value)` in Angular, was reported as "Decorators are not valid here", and `ultracite fix` applied no lint fixes to those files. Both presets now turn the option on.
- e4702e2: `ultracite init` no longer leaves Biome unable to start when it adds the presets to a `biome.json` that already existed. The core preset reads ignore files from version control, and Biome only looks for them in the folder that holds its config, so a config in a package below the repository root, or in a folder with no repository at all, failed afterwards with "Biome couldn't find an ignore file". A new config already got `vcs.root` pointing at the repository, or a `.gitignore` outside one; an existing config now gets the same, unless it sets `vcs` itself.
- e8c2207: `ultracite fix` no longer breaks dependency injection in NestJS and Angular projects. With the `nestjs` or `angular` preset, a class a constructor injects, as in `constructor(private readonly cats: CatsService) {}`, is only ever named as a type, so `typescript/consistent-type-imports` (Oxlint and ESLint) and `useImportType` (Biome) rewrote its import to `import type { CatsService }`. The code still compiled, but the class was gone at runtime: `emitDecoratorMetadata` recorded the parameter as `Function`, and the framework could no longer resolve the dependency. Both presets now turn the rule off on all three linters. If a previous `fix` already rewrote these imports, change them back to plain imports.
- 0aecdd6: `ultracite doctor` now fails a `biome.json` or `biome.jsonc` that has a syntax error. It read the file with a parser that recovers from errors, so a truncated config that still listed `ultracite/biome/core` passed with "Everything looks good!" while `ultracite check` failed with "Biome exited because the configuration resulted in errors".
- 14c0377: The ESLint `astro` preset no longer reports a `return` in a page's frontmatter, such as `return Astro.redirect("/404");`, as `"return" should be used inside a function` (`unicorn/prefer-module`). Astro compiles frontmatter into the page's render function, so the statement is valid. The Oxlint preset has allowed it since #805; the ESLint preset now does the same, and still reports `require`, `module.exports`, `__dirname` and `__filename` in `.astro` files through `import-x/no-commonjs` and `no-restricted-globals`.
- fdc424e: Re-running `ultracite init` on an ESLint project no longer discards or rewrites parts of an `eslint.config.*` that already uses Ultracite's presets:
  
  - A config that passes the presets to `defineConfig()` without spreading them, as in `defineConfig(core, react, { rules })`, was replaced by a bare `[...core]`, losing its other presets, ignores and rules. Those presets are now read like spread ones.
  - A config init can't regenerate (one exported through a variable, loaded with `require`, or with the presets inside an entry's `extends`) was replaced the same way. It is now left unchanged, with a warning to add new presets by hand.
  - A preset the config only applied to some files, such as `{ files: ["**/*.test.ts"], extends: [vitest] }`, was also spread at the top level, so it applied to every file. It now stays scoped.
  - Presets were reordered to the order of their `import` statements. They now keep the order the config lists them in.
  - An `eslint.config.ts` in a package without `"type": "module"` was rewritten as `eslint.config.mjs` with its type annotations still in it, which ESLint could not parse. ESLint loads a TypeScript config whatever the package's module type, so it now stays a `.ts` file.
- 6a76431: The ESLint `vitest` preset no longer aborts the run on a `describe()` whose title is the name of something the file imports, such as `describe("sum", …)` next to `import { sum } from "./sum"`. For that case `vitest/prefer-describe-function-title` asks the type checker what the import is, which threw "You have used a rule which requires type information" in a config without the type-aware presets, so nothing was linted. The rule now runs in `ultracite/eslint/vitest/type-aware`, with the plugin's other type-checked rules.
- 3f9fffd: The type declarations for `ultracite/oxfmt` and the `ultracite/oxlint/*` presets now describe what each preset sets, instead of the generic `OxfmtConfig` or `OxlintConfig`, where every field is optional. A config that spreads a preset's fields now type-checks, such as `sortTailwindcss: { ...ultracite.sortTailwindcss, stylesheet: "./app/globals.css" }` in `oxfmt.config.ts`, or `overrides: [...core.overrides, ...]` and `plugins: [...core.plugins, ...react.plugins]` in `oxlint.config.ts`. `selectJsPlugins()` from `ultracite/oxlint/js-plugins` now declares the `overrides`, `rules` and `settings` it returns as always set, as it already did `jsPlugins`.
  
  Because the types are exact, two kinds of code that used to type-check now report errors: reading a field a preset doesn't set, such as `react.overrides`, and looking up a rule the preset doesn't list, such as `core.rules["eslint/no-console"]` (core lists it as `no-console`). The field is `undefined` at runtime, and the rule usually lives in another preset or under another name. The types are checked with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` on, so configs that use those options type-check as well.
- 800bc5d: `ultracite check` and `ultracite fix` now expand a glob target on Biome and Oxlint setups, such as `ultracite check "src/**/*.ts"` in a `package.json` script, where no shell expands the quoted pattern. Neither linter reads a glob as one. Biome looked for a file with that literal name, checked nothing and exited 0, so the script passed without linting anything; Oxlint exited 1 with "No files found to lint" after the formatter had run. A path that exists is still passed as it is, so `app/[slug]/page.tsx` is unaffected, and ESLint setups are unchanged because ESLint, Prettier and Stylelint expand globs themselves.
- a5d7a16: `ultracite init --hooks` no longer rewrites an agent settings file that has a syntax error. The file was read with a parser that recovers from errors and then written back whole, so a `.claude/settings.json` with unresolved merge conflict markers, for example, came out with the markers gone and one side's `deny` rules silently chosen. Such a file is now left unchanged with a warning to fix it and re-run `init`, as editor settings files already were.
- 01c8ad3: `ultracite init --integrations husky lint-staged` no longer adds its own section to a `.husky/pre-commit` that already runs lint-staged. The section runs lint-staged too, so every commit ran it twice. The existing line is left to run the Ultracite task `init` adds to the lint-staged config.
- 92db28c: With the `eslint-plugin-jsdoc` JS plugin enabled on Oxlint, `ultracite fix` no longer adds an empty `/** */` block above every undocumented export. The block was the fix for `jsdoc-js/require-jsdoc`, and `ultracite check` then reported each one as `jsdoc/no-blank-blocks`, along with a missing `@param` and `@returns`. The rule still reports a missing comment; writing it is left to you.
- ee6b830: `ultracite init --integrations lint-staged` now adds its entry to a CommonJS lint-staged config (`lint-staged.config.js` in a package without `"type": "module"`, or a `.cjs` file) without rewriting the rest of it. It used to load the module and write back `module.exports = ` followed by the evaluated value as JSON, which deleted comments and variables and froze every expression at its value on the machine that ran `init`: a task built from `process.env.CI` kept the local branch, and one built from `__dirname` kept that machine's absolute path. A config that isn't an object literal is left unchanged, with a warning naming the entry to add.
- 467e264: The Oxlint workspace config `ultracite init --workspace-framework` writes now repeats only the properties the root config sets. It always read `root.env`, `root.ignorePatterns` and `root.settings`, but a root config has no `settings` unless a JS plugin needs them, so the generated file had a type error (`Property 'settings' does not exist`), and with `--type-aware` the project failed `ultracite check` straight after `init` with `typescript(no-unsafe-assignment)`. If you add `settings` to the root config later, add `settings: root.settings` to the workspace config as well.
- 8297ff4: Ultracite now recognises `.oxlintrc.jsonc`, which Oxlint loads like `.oxlintrc.json`. A project whose only Oxlint config had that name got "No linter configuration found" from `check`, `fix`, `doctor` and `upgrade`. `ultracite init` wrote an `oxlint.config.ts` next to it without migrating it, after which Oxlint refused to run with both, and `doctor` reported that setup as healthy. `init` now moves its settings into the TypeScript config and removes it, as it does for `.oxlintrc.json`, and `doctor` fails when it sits beside another Oxlint config.
- 6c29ae8: `ultracite check` and `ultracite fix` no longer fail on an ESLint setup when given a file with no extension, such as a `Dockerfile`, `Makefile`, `LICENSE`, `.gitignore` or `.env`. Ultracite took any target without an extension for a directory and handed Stylelint `<file>/**/*.{css,scss,less}`, which crashed with `ENOTDIR: not a directory, scandir`. That blocked commits through the Husky, Lefthook and pre-commit hooks whenever one of those files was staged, and made `fix --hook` report a failure to the agent that had edited one. Stylelint now skips them, as ESLint and Prettier already did.
- d100a28: `ultracite upgrade --version` now refuses a release older than 7.11.0, the first with an `upgrade` command, before it installs anything. It used to install that release and then hand off to its `upgrade`, which failed with `error: unknown command 'upgrade'` and left the old `ultracite` in `package.json` beside a linter nothing had synced to it. A major or dist-tag that still resolves to such a release is installed with a warning instead of the failed hand-off.
- 1eea8d7: The `vitest` presets for Oxlint and ESLint no longer run `vitest/prefer-importing-vitest-globals`. The rule treats a `test` or `expect` imported from anywhere but `vitest` as a global, and its fix adds `import { expect, test } from "vitest"` above the existing import. The presets cover every `*.test.*` and `*.spec.*` file, so in a project that uses Vitest for unit tests and Playwright for end-to-end tests, `ultracite fix` rewrote each Playwright spec into a file that declares `expect` and `test` twice and no longer parses. Files importing from `bun:test` and `node:test` were reported the same way. If a previous `fix` added the import, delete it.

## 8.2.0

### Minor Changes

- f971134: The ESLint `angular` preset now lints Angular templates, accessibility included, with [`@angular-eslint/eslint-plugin-template`](https://github.com/angular-eslint/angular-eslint/tree/main/packages/eslint-plugin-template). Until now the preset only linted component classes, so a template got no checks on ESLint.
  
  Angular projects on ESLint will see new errors in templates. The preset covers every `.html` file and the inline `template` of each component in a `.ts` file, where errors are reported at their place in the TypeScript file and `ultracite fix` fixes them there. Thirty-nine rules are on at `error`. The accessibility rules cover missing `alt` text, labels with no control, click and mouse handlers with no keyboard equivalent, handlers on elements that can't take focus, empty headings, links and buttons, and invalid ARIA roles and attributes. The rest are Angular's general template rules, such as `@angular-eslint/template/prefer-control-flow`, `@angular-eslint/template/eqeqeq`, `@angular-eslint/template/button-has-type` and `@angular-eslint/template/no-duplicate-attributes`. Measured on three open-source Angular apps, the two rules that report most are `@angular-eslint/template/attributes-order` and `@angular-eslint/template/prefer-self-closing-tags`, and `ultracite fix` fixes both.
  
  - `@angular-eslint/template/no-autofocus` is off, as `jsx-a11y/no-autofocus` is in the React presets. Autofocus is a deliberate UX choice (a waitlist or search field that's ready to type into), and the rule can't tell that from a harmful use.
  - `@angular-eslint/template/i18n` is off. It only applies to apps translated with Angular's own i18n, and wants an `i18n` attribute on every element with text and beside attributes such as `rel` and `data-testid`.
  - `@angular-eslint/template/no-call-expression` is off. It reports every signal read (`count()`), which is how a template reads a signal.
  - `@angular-eslint/template/cyclomatic-complexity` allows 20 control-flow blocks in a template, as core's `complexity` allows a function, in place of the plugin's 5.
  - `@angular-eslint/template/no-duplicate-attributes` accepts a static `class` or `style` beside a binding to the same attribute, which Angular merges.
  - `@angular-eslint/template/no-inline-styles` accepts a style bound to a computed value (`[style.width.%]="progress()"`), which can't be a class. A static `style` attribute is still reported.
  - The rules can't see what a directive or component adds. A button whose label comes from a directive (`<button appIconButton></button>`) is reported as empty by `@angular-eslint/template/elements-content`. List those attributes in the rule's `allowList` option in your own config.
  
  Every `.html` file is linted as a template, because Angular no longer names templates `*.component.html`. That includes whole pages: files that start with a doctype, an XML declaration, or an `<html>`, `<head>` or `<body>` element, such as `src/index.html`, a static page in `public/` or an email. A page gets the accessibility rules and the other template rules, apart from three that only fit a template Angular compiles: `@angular-eslint/template/prefer-ngsrc`, `@angular-eslint/template/no-inline-styles` and `@angular-eslint/template/prefer-self-closing-tags`. The last one's fix would turn `<my-widget></my-widget>` into `<my-widget />`, which a browser reads as an open tag. A `{` or `}` in a page's text, such as in a code sample, is read as text. In any other HTML file it's a parse error, as it is when Angular compiles the template. The inline scripts of an HTML file are linted by core's rules, and `github/filenames-match-regex` checks each HTML file's name, as core does.
  
  To change a template rule, set it in a config object with `files: ["**/*.html"]`, which also matches inline templates. That pattern no longer reaches the inline scripts of an HTML file, which are linted as a block of their own: settings for them, such as extra browser globals, need `files: ["**/*.html/*.htm"]`. Core's JavaScript rules are off for templates, since they can't read a template's syntax tree. A rule your config turns on for every file runs on templates too. Some report there: `jsdoc/require-file-overview`, for example, reports every template as missing `@file`. Others throw: `github/js-class-name`, `github/unescaped-html-literal` and `sonarjs/code-eval` throw on a template literal in a template (``{{ `Hi ${name}` }}``). Give rules meant for your TypeScript `files` that leave out `**/*.html`.
  
  `ultracite init` installs `@angular-eslint/eslint-plugin-template` and `@angular-eslint/template-parser` for Angular projects that choose ESLint. Existing projects get both from `ultracite upgrade`, which installs every package the presets in your ESLint config load, and `ultracite doctor` reports the plugin as missing until then. Oxlint doesn't parse Angular templates, and Biome's accessibility rules already run on `.html` files from its core preset, so neither changes.
- 37ead86: Ultracite no longer sorts object keys by default. `sort-keys` is off in the Oxlint and ESLint core presets, and `useSortedKeys` is off in the Biome core preset, so `ultracite fix` stops reordering your objects and `ultracite check` stops reporting unsorted ones.
  
  Both fixes are classed as safe, so they ran on every `ultracite fix`, and key order can change what code does: the bytes `JSON.stringify` writes, the order a loop visits keys, which entry of an `exports` map wins, and what TypeScript infers for an options object. [The research post](https://www.ultracite.ai/research/sort-keys) has the cases we measured on real codebases.
  
  To keep sorting, turn the rule back on in your own config:
  
  - Oxlint and ESLint: `"sort-keys": "error"` in `rules`.
  - Biome: `"useSortedKeys": "on"` under `assist.actions.source`.
  
  The TanStack presets no longer need their own exemption from key sorting and have dropped it. If you turn sorting back on in a TanStack project, turn it off again for your query, mutation and route option objects, where sorting breaks type inference.
  
  Biome's `useSortedSelectionSet` is off too: the order of a GraphQL selection set is the key order of the response. Biome's other sorting actions (imports, JSX attributes, interface members, CSS properties, `package.json` fields and Tailwind classes) are unchanged.
- 37ead86: Bring the three linters' presets in line with each other on the rules the [research posts](https://www.ultracite.ai/research) measured. Oxlint is the benchmark, so most changes move ESLint and Biome to what Oxlint already did.
  
  **Stricter. These can report new problems when you upgrade.**
  
  - Biome: `noExplicitAny` now applies to test files too, as `no-explicit-any` does in Oxlint and ESLint.
  - Biome: `noImportCycles` moves from the `type-aware` preset into core, where Oxlint and ESLint already check import cycles. It adds no measurable time, because core skips `node_modules` ([#843](https://github.com/haydenbleasel/ultracite/issues/843)).
  - Biome: `noExcessiveClassesPerFile` is on, matching `max-classes-per-file` in Oxlint and ESLint.
  - ESLint: the `react` preset now applies to every JavaScript and TypeScript file, not only `.jsx` and `.tsx`, so custom hooks in `.ts` files get the `react-hooks` rules and JSX in `.js` files gets the accessibility rules. Oxlint and Biome already checked both. Linting a non-React TypeScript project with the `react` preset loaded took about 30% longer in our measurement.
  - Oxlint: the `js-plugins`, `next/js-plugins` and `tanstack/js-plugins` presets gain the 267 React Doctor rules the ESLint presets already ran, so both linters now run the same list. Most are for one library (React Router, three.js, Ink, Motion, Remotion) and stay silent in projects that don't use it. The JS plugin pass took about 1.6 times as long on our test project.
  - ESLint and Oxlint `js-plugins`: `sonarjs/shorthand-property-grouping` is on. It was off only because it conflicted with `sort-keys`, which is now off by default.
  - Oxlint and ESLint: `no-warning-comments` also reports JSDoc's `@todo` tag and a marker behind the asterisks of a block comment (`/** @todo */`, `/* ** TODO */`).
  
  **Looser, or off.**
  
  - `no-unused-vars` follows one convention in all three linters: a leading underscore marks a parameter, variable, caught error or destructured array element as unused on purpose, and a property left out with a rest sibling (`const { secret, ...rest } = obj`) and a `using` declaration aren't reported. ESLint used to report all of these, and Oxlint reported a bare `_` and every unused `catch` binding. This also stops `ultracite fix --unsafe` on Oxlint from deleting the omitted property, which put it back into `rest`. `sonarjs/no-unused-vars` is off in ESLint and Oxlint `js-plugins`: it duplicates the rule and has no option for the convention.
  - `no-use-before-define` sets `variables: false` in Oxlint and ESLint: a function that mentions a variable declared further down in an outer scope is no longer reported, since the body runs later. Functions that call each other had no order that passed. A use in the same scope, such as a call at load time above the definition, still reports. The TanStack presets now keep the rule on in route files instead of turning it off, so a route that reads its component before the component is declared is reported.
  - `react/function-component-definition` is off in Oxlint and ESLint. Its fix turned a hoisted `function` component into a `const` that could be read before it was defined, and its fix for an unnamed component produced code the rule reported again. `func-style` still asks for function expressions, and leaves `export default function Page()` alone.
  - Namespace imports are allowed everywhere: `sonarjs/no-wildcard-import` is off in ESLint and Oxlint `js-plugins`, and `noNamespaceImport` is off in Biome, matching `import/no-namespace` in Oxlint core. Libraries such as Zod and Radix document `import * as` as their API.
  - Barrel files: Biome's `noBarrelFile`, ESLint's `unicorn/no-barrel-files` and React Doctor's `no-barrel-import` are off. The first two report a package's entry point, and React Doctor made its rule opt-in. Oxlint's `oxc/no-barrel-file`, which reports only very large barrels, stays on.
  - Biome: `noVoid` is off, so `void promise;` can mark a promise that's deliberately not awaited, as Oxlint and ESLint allow.
  - Oxlint: `unicorn/prefer-export-from` is off until its fix is corrected ([oxc-project/oxc#29318](https://github.com/oxc-project/oxc/issues/29318)). With `--unsafe` it could drop an export when one `export { a, b }` re-exported from two modules. ESLint keeps the rule.
  - ESLint: `jsx-a11y/prefer-tag-over-role` is off until [jsx-eslint/eslint-plugin-jsx-a11y#1102](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/1102) is fixed. It threw on an object-valued `role` prop, which aborted the whole run.
  - ESLint: `unicorn/name-replacements` is off. Its autofix renamed identifiers across a file (`req` to `request`, `env` to `environment`).
  - ESLint: these rules, which reported nothing or didn't apply, are off: `import-x/dynamic-import-chunkname` (webpack magic comments), `unicorn/expiring-todo-comments`, `vue/max-lines-per-block`, `vue/max-template-depth` and `svelte/max-lines-per-block`.
  - ESLint and Oxlint `js-plugins`: `sonarjs/todo-tag` and `sonarjs/fixme-tag` are off. They reported every TODO a second time, with a message that contradicted `no-warning-comments`.
  - ESLint: `jsx-a11y/control-has-associated-label` uses the options the plugin ships in its own configs, so an input its label wraps is no longer reported, and the Astro preset's `label-has-associated-control` takes the same label and control components as the React preset. `astro/jsx-a11y/no-autofocus` is off, as `no-autofocus` already was for React.
  - ESLint: five React Doctor rules are dropped: the four `jsx-no-*-as-prop` rules, which the Oxlint React preset turns off as idiomatic React, and `no-ref-callback-cleanup-before-react-19`, which reported valid React 19 code.
- f971134: The Oxlint and ESLint `qwik` presets now lint Qwik's JSX for accessibility, with the same `jsx-a11y` rules, severities and options as the `react` presets. Until now a Qwik project got no accessibility checks on either linter, because the rules lived in the `react` presets only.
  
  Qwik projects on Oxlint and ESLint will see new errors. Thirty-four rules are on at `error` in each, covering missing `alt` text, labels and controls that aren't associated, anchors with no `href`, invalid ARIA roles and attributes, media without captions, and more. Measured on two open-source Qwik codebases, the rules that report most are `jsx-a11y/control-has-associated-label`, `jsx-a11y/label-has-associated-control` (ESLint), `jsx-a11y/alt-text` and `jsx-a11y/role-supports-aria-props`, and on Oxlint `jsx-a11y/prefer-tag-over-role`.
  
  - The rules that look at event handlers don't work on Qwik's handlers yet. `jsx-a11y/click-events-have-key-events`, `jsx-a11y/mouse-events-have-key-events`, `jsx-a11y/interactive-supports-focus`, `jsx-a11y/no-static-element-interactions` and `jsx-a11y/no-noninteractive-element-interactions` only know React's names, and Qwik's end in `$`, so a `<div onClick$={…}>` with no keyboard handler isn't reported by either linter. They're on anyway: they report nothing wrong on `$` handlers, and they'll start reporting when Oxlint and `eslint-plugin-jsx-a11y` learn the names. On the codebases measured, that would be 46 more reports on ESLint and 37 on Oxlint.
  - Qwik writes `class` and `for` where React writes `className` and `htmlFor`. The ESLint preset tells the label rules that a label's target is `for`, so `<label for="email">` beside `<input id="email" />` passes, and a label with no control is still reported. No rule reads `className`.
  - On Oxlint, `jsx-a11y/label-has-associated-control` is off. Oxlint only accepts `for` through `settings["jsx-a11y"].attributes`, and it doesn't read `settings` from a preset ([oxc-project/oxc#28047](https://github.com/oxc-project/oxc/issues/28047)), so the rule would report every `<label for="…">`. To turn it on, set `"jsx-a11y/label-has-associated-control": "error"` in `rules` and `"jsx-a11y": { attributes: { for: ["htmlFor", "for"] } }` in `settings` in your own `oxlint.config.ts`.
  - On ESLint, a `<Slot />` isn't counted as a label's control the way `{children}` is in React, so a label component that renders `<label {...props}><Slot /></label>` is reported by `jsx-a11y/label-has-associated-control`. Give the label a `for`, or disable the rule on that line.
  - `jsx-a11y/no-autofocus` is off, as it is in the React presets, and on ESLint so is `jsx-a11y/prefer-tag-over-role`, which crashes on an object-valued `role` ([jsx-eslint/eslint-plugin-jsx-a11y#1102](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/1102)).
  - `jsx-a11y/anchor-is-valid` and `qwik/jsx-a` both report an `<a>` with no `href` on ESLint.
  
  `ultracite init` installs `eslint-plugin-jsx-a11y` for Qwik projects that choose ESLint. Existing projects get it from `ultracite upgrade`, which installs every plugin the presets in your ESLint config load, and `ultracite doctor` reports it as missing until then. Oxlint's rules are built in, so there's nothing to install. Biome's accessibility rules already run from its core preset, so it doesn't change.
- f971134: The Oxlint and ESLint `solid` presets now lint Solid's JSX for accessibility, with the same `jsx-a11y` rules, severities and options as the `react` presets. Until now a Solid project got no accessibility checks on either linter, because the rules lived in the `react` presets only.
  
  Solid projects on Oxlint and ESLint will see new errors. Thirty-four rules are on at `error` in each, covering missing `alt` text, labels and controls that aren't associated, click and mouse handlers with no keyboard equivalent, handlers on non-interactive elements, invalid ARIA roles and attributes, media without captions, and more. Measured on three open-source Solid codebases, the rules that report most are `jsx-a11y/no-static-element-interactions`, `jsx-a11y/control-has-associated-label`, `jsx-a11y/click-events-have-key-events` and `jsx-a11y/alt-text`, and on Oxlint `jsx-a11y/prefer-tag-over-role`.
  
  - Solid writes `class` and `for` where React writes `className` and `htmlFor`. The ESLint preset tells the label rules that a label's target is `for`, so `<label for="email">` beside `<input id="email" />` passes, and a label with no control is still reported. No rule reads `className`.
  - On Oxlint, `jsx-a11y/label-has-associated-control` is off. Oxlint only accepts `for` through `settings["jsx-a11y"].attributes`, and it doesn't read `settings` from a preset ([oxc-project/oxc#28047](https://github.com/oxc-project/oxc/issues/28047)), so the rule would report every `<label for="…">`. To turn it on, set `"jsx-a11y/label-has-associated-control": "error"` in `rules` and `"jsx-a11y": { attributes: { for: ["htmlFor", "for"] } }` in `settings` in your own `oxlint.config.ts`.
  - The rules that look at event handlers know `onClick`, and on ESLint `onclick`. They don't see Solid's `on:click`, or on Oxlint lowercase `onclick`, so an element that only has a handler in those forms isn't checked for a keyboard equivalent. An element that mixes the forms, such as `onClick` with `on:keydown`, is reported as having no key handler.
  - The rules can't see content set through `innerHTML` or `textContent`, so `<h1 innerHTML={title} />` is reported as an empty heading, as an element React fills with `dangerouslySetInnerHTML` is not.
  - `jsx-a11y/no-autofocus` is off, as it is in the React presets, and on ESLint so is `jsx-a11y/prefer-tag-over-role`, which crashes on an object-valued `role` ([jsx-eslint/eslint-plugin-jsx-a11y#1102](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/1102)).
  
  `ultracite init` installs `eslint-plugin-jsx-a11y` for Solid projects that choose ESLint. Existing projects get it from `ultracite upgrade`, which installs every plugin the presets in your ESLint config load, and `ultracite doctor` reports it as missing until then. Oxlint's rules are built in, so there's nothing to install. Biome's accessibility rules already run from its core preset, so it doesn't change.
- f971134: The ESLint `vue` preset now lints Vue templates for accessibility with [`eslint-plugin-vuejs-accessibility`](https://github.com/vue-a11y/eslint-plugin-vuejs-accessibility). Until now a `.vue` template got no accessibility checks on ESLint, because `eslint-plugin-vue` has none.
  
  Vue projects on ESLint will see new errors. Twenty-one rules are on at `error`, covering missing `alt` text, form controls and labels that aren't associated, click and mouse handlers with no keyboard equivalent, handlers on non-interactive elements, invalid ARIA roles and attributes, media without captions, and more. Measured on three open-source Vue 3 apps, the rules that report most are `vuejs-accessibility/no-static-element-interactions`, `vuejs-accessibility/label-has-for`, `vuejs-accessibility/click-events-have-key-events` and `vuejs-accessibility/form-control-has-label`.
  
  - `vuejs-accessibility/no-autofocus` is off, as `jsx-a11y/no-autofocus` is in the React presets. Autofocus is a deliberate UX choice (a waitlist or search field that's ready to type into), and the rule can't tell that from a harmful use.
  - `vuejs-accessibility/label-has-for` accepts a label that either wraps its control or points at it with `for`. The plugin's default asks for both, which reports correct markup. It also counts `<Checkbox>` and `<Radio>` components as controls, and a `<slot />` inside a label as one.
  - The rules can't see inside components. A heading or link whose only content is a component (`<h1><PageTitle /></h1>`) is reported as empty by `vuejs-accessibility/heading-has-content` and `vuejs-accessibility/anchor-has-content`. List those components in the rules' `accessibleChildren` option in your own config.
  
  `ultracite init` installs `eslint-plugin-vuejs-accessibility` for Vue projects that choose ESLint. Existing projects get it from `ultracite upgrade`, which installs every plugin the presets in your ESLint config load, and `ultracite doctor` reports it as missing until then. Oxlint doesn't lint Vue templates, and Biome's accessibility rules already run from its core preset, so neither changes.
  
  `aria-role` now checks DOM elements only, in the React presets of all three linters as well as the new Vue rules: a `role` prop on a component, such as `<Message role="assistant">`, is no longer reported as an invalid ARIA role.

### Patch Changes

- 8be2267: `ultracite fix --claude` and `--codex` now recognise an issue that's still reported after the agent's edit when a limit rule's message changed only by its count, when a message changed only by the line it points at, or when the same rule reports several times with the same message.
  
  - A limit rule such as `max-lines-per-function`, `max-statements`, `max-params` or `complexity` puts the count in its message ("too many lines (88)"). A function the agent cut from 88 lines to 55 was counted as one issue fixed and one new issue, and the retry told the agent its edit had "resolved the issues it was given". It's now the same issue, still reported. Only the limit rules (the `max-*` and complexity rules, and Biome's `noExcessive*` and `useMax*`) are matched without their numbers, so a `no-magic-numbers` report for `100` isn't taken for the `42` the agent fixed. Other rules ignore only a line or column a message points at, or a count of repeats (`no-shadow`'s "declared in the upper scope on line 3", `sonarjs/no-duplicate-string`'s "duplicating this literal 3 times"), since an edit anywhere in the file changes those. A report whose message changed only by some other number, such as `import/no-cycle`'s "Dependency cycle via ./b:3", is still the same issue when it's on the original's line and the edit left that line as it was.
  - Rules such as `typescript/no-explicit-any` give every report the same message. When an edit added new reports above the original ones, the retry called the agent's new ones "still reported" and pointed at the untouched originals as "new since the previous edit". Reports are now matched by the line of code they're on first, and then by where the edit left an original's line, between the nearest unchanged lines around it. A report there is the original, rewritten. An original whose surroundings are still there with no report among them counts as fixed, so a report the edit added elsewhere is new. Reports whose place can't be told, such as code the edit moved, or a limit rule like `max-lines`, which reports where its count runs out, are matched in file order as before.
  - Each agent is told to edit only its own file, but one can change another anyway (by running a formatter, say). A later file's issues are now found again where that edit left them, so the ones it cleared count as fixed, and if re-linting the file fails, the agent is pointed at the lines its issues are on now.
- 1341a85: `ultracite fix --claude` and `--codex` now show what the agent said, and give it better instructions for the cases where the obvious edit is the wrong one.
  
  - The end of the agent's final message is printed under each file. It used to be shown only when the agent left an issue for you, so a note such as "this looks like a real bug, I left it alone" never reached you.
  - When the agent leaves issues for you, the summary says so: "Fixed 3 of 5 issues with Claude Code. 2 left for you to decide." The command still exits non-zero for them, as `ultracite check` would.
  - The prompt no longer tells the agent to preserve runtime behavior for every rule. Style rules keep that instruction, but when a rule reports a bug, such as a promise nobody awaits, fixing the behavior is the point. If a fix would change behavior that may be intended, the agent leaves the issue for you and says why.
  - The prompt names edits that only hide code from a rule (rewording a comment, re-spelling an identifier, an equivalent construct) as not a fix, and says that leaving an issue is a valid result when the rule's help text doesn't fit the code or the proper fix is in another file. It also tells the agent not to run the linter itself, since the file is re-linted after every attempt.
  - Each attempt gets 10 minutes instead of 5. The slowest correct fixes in our research runs took between five and six.
  - With Oxlint's `js-plugins` preset, rules from `eslint-plugin-sonarjs`, `eslint-plugin-github` and `oxlint-plugin-react-doctor` now reach the agent with the rule's description and documentation URL, read from the plugin installed where the Oxlint config that lints the file loads it from. Oxlint reports neither for JS-plugin rules.
- ece41c0: The rules `ultracite init` writes for agents (`AGENTS.md`, `CLAUDE.md` and the other rules files) and the skill's code standards now match what the presets enforce, and replace advice that led agents to the cheapest edit instead of the right one:
  
  - Accessibility has its own section instead of sitting under "React & JSX", since it applies to every framework. It now leads with "Use semantic HTML first; add ARIA only when no native element fits", and says to make anything clickable a `<button>` or a link rather than adding key handlers to a `<div>`.
  - Hooks: "When a hook dependency rule fires, first check whether the effect is needed, and whether adding the dependency changes when it runs" replaces "Specify all dependencies in hook dependency arrays correctly".
  - Functions: "Write functions as arrow functions assigned to `const`, and define them above where they're used", which is what `func-style` and `no-use-before-define` ask for.
  - TODOs: a new line says not to leave TODO or FIXME comments in new code, and never to reword an existing one to get past the linter.
  - Imports: "Prefer specific imports over namespace imports" is gone, and the barrel file line now says a package's entry point is fine.
  
  Existing projects get the new rules by re-running `ultracite init`.
- 7a2d831: Turn off `unicorn/consistent-arrow-return-style` in the ESLint core preset. It conflicts with `arrow-body-style`: a multi-line arrow function that only returns a value was reported by the Unicorn rule when written with a concise body and by `arrow-body-style` when written with a block, so no form passed, and `ultracite fix` switched between the two without settling. `arrow-body-style` stays on, as in the Oxlint preset.
  
  `func-style` drops its `allowArrowFunctions: true` option in the Oxlint and ESLint core presets. The option does nothing with the `"expression"` style, so nothing is reported differently, and ESLint plans to reject the combination in its next major ([eslint/eslint#20689](https://github.com/eslint/eslint/issues/20689)).
- 15fdb0c: `ultracite doctor` now checks the versions of the lint plugins your config loads, not only the linter and formatter. Each rule plugin of the Ultracite presets your `eslint.config.*` imports, and each Oxlint JS plugin your `oxlint.config.ts` loads, has to satisfy the range this release installs it at. A plugin that's older than that range, or that your config loads but isn't installed, fails the check and points at `ultracite upgrade`, and one that's newer warns. Plugins your config doesn't load are left alone, even when another package (such as the `react-doctor` CLI) installed them.
  
  This catches a crash that `doctor` used to miss. The ESLint React preset and `ultracite/oxlint/js-plugins` turn on `react-doctor/forwarded-set-state-in-effect`, which React Doctor added in 0.9.21, so a project that bumped only `ultracite` and kept an older React Doctor plugin saw ESLint stop with `Could not find "forwarded-set-state-in-effect" in plugin "react-doctor"` and Oxlint with `Rule 'forwarded-set-state-in-effect' not found in plugin 'react-doctor'`, while `doctor` passed. For `eslint-plugin-react-doctor`, `doctor` also checks the `oxlint-plugin-react-doctor` it takes its rules from, which only differs when an override or resolution pins it.
  
  `ultracite upgrade` now also reinstalls the Oxlint JS plugins your config loads when `package.json` doesn't list them, so it can fix every plugin `doctor` flags.
- ece41c0: `ultracite doctor` now warns when an `oxlint.config.ts` extends the core preset without setting `env`, and `ultracite upgrade` adds it. Oxlint doesn't inherit `env` through `extends` ([oxc-project/oxc#20087](https://github.com/oxc-project/oxc/issues/20087)), so a config `init` wrote before 8.0.1 lints without the browser and Node globals, and `no-implied-eval` misses `setTimeout("code")` and `no-eval` misses `window.eval`, with nothing to say so. `upgrade` makes the change through the same update `init` runs, so the rest of the config is kept as written. A project that still has an `.oxlintrc.json`, or a config `init` can't update, is left for `ultracite init`, and `upgrade` only says it added `env` when it did. When the config takes core through a name of its own (`const base = { ...core }`), imports a preset with `import * as`, or declares a name the Ultracite config also declares (its own `jsPluginSettings`, say), `doctor` says to add `env` by hand and why `upgrade` can't. When the config is in a parent directory, it says where to run `upgrade`. A config that spreads in another object (`...shared`) may set `env` through it, so `doctor` also says it can't tell. A config `doctor` can't read, or one the Oxlint configuration check fails on (next to another Oxlint config, or a `.ts` config in a CommonJS package), gets no `env` check rather than a pass.
  
  `ultracite init` and `upgrade` no longer move a spread in an Oxlint config. `init` writes `env`, `extends`, `ignorePatterns`, `jsPlugins` and `settings` ahead of everything it carries over, so a spread that came before one of them ended up after it and overrode it. Such a config is now left unchanged, with a warning that says what to move. A spread after those properties stays where it is, and a property `init` adds goes ahead of it, so whatever the spread sets still wins. `init` also no longer says it updated the Oxlint config when it left it unchanged.
- 42f5b93: `ultracite init` now extends the Oxlint presets in a fixed order when it updates an existing `oxlint.config.ts`: `core` first, then the framework presets, and `anti-slop` last. It used to follow the order of the preset imports, so once `ultracite fix` had sorted them, re-running `init` put `antiSlop` (and presets such as `angular` and `astro`) ahead of `core`, which turned back on the rules Anti-Slop turns off. Configs that were reordered this way are put back in order, and `init` now says when it moves a preset. A js-plugins selection now sits where the full js-plugins preset would, ahead of the react-doctor add-ons, `shadcn` and `anti-slop`, so Anti-Slop is always last.
  
  Updating an existing `oxlint.config.ts` also keeps more of what you wrote:
  
  - Which presets are extended now comes from `extends` rather than the imports, so a preset you import without extending (to reuse its `rules`, say) keeps its import and is no longer added to `extends`. A full js-plugins preset that a new selection replaces in `extends`, or that an older release's generated selection was built from, keeps its import only when your own code still uses it; a property key, comment, string, parameter or local const with its name doesn't count. Workspace configs and `ultracite doctor` go by `extends` as well, so a preset that's only imported doesn't count as loaded, while one your own `extends` entry takes whole (a const that is or spreads it, or `jp.default` for `import * as jp`) does. Reading a property off it, as `{ rules: jsPlugins.rules }` does, doesn't count.
  - A preset imported under another name, such as `import ultraciteCore from "ultracite/oxlint/core"`, keeps that name, including in the settings `init` moves over from `.oxlintrc.json`, and a second import of the same preset under another name is kept as written. A preset `init` adds takes an `ultracite`-prefixed name, such as `ultraciteReact`, when the config already uses the usual one.
  - Your own `extends` entries stay where they were among the presets: an entry before `core` stays first, one right after a preset stays after it, and one after the last preset stays last. An entry is no longer dropped because its name matches a constant older Ultracite releases generated, such as `selectedJsPlugins`, or because it's a `jsPlugins` const declared with a `selectJsPlugins` of your own, and a `selectJsPlugins` of your own is no longer read as an Ultracite selection.
  - A config that imports a preset with `import * as`, or declares its own `defineConfig`, `selectJsPlugins` or `jsPluginSettings` where the Ultracite config needs that name, is left unchanged with a warning that says how to fix it, instead of being rewritten into one that doesn't load.

## 8.1.1

### Patch Changes

- 79d73d9: Update Biome to 2.6.4. The release adds 30 nursery rules, which the Biome presets leave off, and promotes or removes none, so the presets are unchanged and the `@biomejs/biome` peer range stays at `^2.6.2`. The `useSortedProperties` assist that core turns on now follows `stylelint-config-recess-order` 7.9.0, so `ultracite fix` can reorder CSS properties it used to leave alone, such as `scroll-behavior`, anchor positioning and multi-column layout. It also no longer offers a sort that would change which of two overlapping declarations wins. `noShorthandPropertyOverrides` also recognises overrides of logical border, corner shape, `position-try`, `text-box` and `transition-behavior` properties. The Markdown formatter stays off in core: 2.6.4 fixes the dropped space before inline code, but it still rewrites a literal `[ ]` in prose to `[]`. See the [2.6.4 release notes](https://github.com/biomejs/biome/releases/tag/%40biomejs%2Fbiome%402.6.4).
- 3572b86: Update the ESLint packages `init` installs: typescript-eslint 8.72.1, `eslint-plugin-vue` 10.12, `eslint-plugin-storybook` 10.6.5, `@tanstack/eslint-plugin-query` 5.105.1, `@react-native/eslint-plugin` 0.88.1, `globals` 17.14 and `eslint-plugin-react-doctor` 0.9.21, plus the Oxlint JS plugin `oxlint-plugin-react-doctor` 0.9.21. The presets were checked against ESLint 10.14.
  
  The Vue preset turns on `eslint-plugin-vue`'s three new rules automatically: [`vue/no-content-outside-block`](https://eslint.vuejs.org/rules/no-content-outside-block.html) reports content outside the top-level blocks of a `.vue` file, which the compiler drops; [`vue/no-define-model-default`](https://eslint.vuejs.org/rules/no-define-model-default.html) reports a `default` in `defineModel()`; and [`vue/no-props-shadow`](https://eslint.vuejs.org/rules/no-props-shadow.html) reports `<script setup>` declarations that shadow a prop. The new `block-lang` `required` and `require-explicit-emits` `ignoreMixins` options stay at their defaults: the first would reject components without a given block, and the second skips components that use mixins.
  
  react-doctor 0.9.21 adds [`react-doctor/forwarded-set-state-in-effect`](https://react.doctor/docs/rules/react-doctor/forwarded-set-state-in-effect), which reports a state setter passed from an effect to a helper that calls it synchronously, such as `useEffect(() => syncFrom(id, setValue), [id])`. It is on in the ESLint React preset and in `ultracite/oxlint/js-plugins`. Setters handed to subscriptions, timers and listeners aren't reported.
- 6675a90: Update oxfmt to 0.75.0. The release changes no options. It fixes a run of formatting bugs, among them parentheses dropped around private `in` checks and instantiation expressions, a `;` dropped before class members named `in` or `instanceof`, and its width heuristics now measure display width, so lines with wide characters (such as CJK text) can wrap differently after upgrading. Its `prettier-plugin-astro` integration now needs `@astrojs/compiler-rs` 0.5, which is the version `ultracite init` installs. See the [0.75.0 release notes](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.75.0) for the full list.
- 3e83844: Update oxlint to 1.90.0 and enable its new type-aware rule, [`typescript/no-unsafe-enum-assignment`](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-enum-assignment.html), in the core Oxlint preset. It reports a value assigned, returned or passed where an enum is expected when it doesn't share that enum's type, such as `const fruit: Fruit = 1`, matching the `@typescript-eslint` rule of the same name that the ESLint type-aware preset already enables. Like the other type-aware rules, it only runs with `oxlint --type-aware` and `oxlint-tsgolint` installed, and oxlint 1.90 needs `oxlint-tsgolint` 7.0.2005 or later. Older oxlint releases fail to parse a config that names the rule, so the `oxlint` peer range moves to `^1.90.0`.
  
  The release also makes a few rules report cases they used to miss: `array-callback-return` checks callbacks passed with extra arguments, `no-useless-concat` sees through parentheses, and `jest/no-conditional-expect` checks function expression callbacks. See the [1.90.0 release notes](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.90.0).
  
  Requires oxlint >= 1.90.0

## 8.1.0

### Minor Changes

- daf7b0f: Update Biome to 2.6.3. Biome 2.6 renamed `useSortedClasses` to [`useTailwindSortedClasses`](https://biomejs.dev/linter/rules/use-tailwind-sorted-classes/) and moved its `functions` option to the top-level `tailwind.mergeFunctions`, so the 8.0 core preset failed to load with "Found an unknown key `useSortedClasses`". The core preset now uses the new name and lists the same functions under `tailwind.mergeFunctions` and, for `cva` and `tv`, `tailwind.variantFunctions`, which sorts the classes in their variant objects. The rule also switched to Tailwind CSS v4's class order, so `ultracite fix` re-sorts class lists whose order changed the first time it runs with Biome 2.6.
  
  Biome 2.6 also promoted 59 nursery rules to stable groups. The presets turn on the ones that match rules the Oxlint presets enable, or that have no Oxlint counterpart and fit the preset:
  
  - Core: `noLoopFunc`, `noUnnecessaryTemplateExpression`, `useArraySome`, `useRegexpTest`, `useMathMinMax`, `noExcessiveNestedCallbacks` (with a limit of 10, matching `max-nested-callbacks`), `useDomNodeTextContent`, `useDomQuerySelector`, `useImportsFirst`, `useNamedCaptureGroup`, `useUnicodeRegex`, `useVarsOnTop`, `useThisInClassMethods`, `useReduceTypeParameter`, `useIframeSandbox`, `noDuplicateFieldDefinitionNames` for GraphQL, `noDuplicateSelectors` and `useBaseline` for CSS, and `noEmptyObjectKeys` and `noTopLevelLiterals` for JSON.
  - React: `noComponentHookFactories`, `noJsxNamespace`, `noJsxLeakedDollar`, `noReactStringRefs` and `useReactAsyncServerFunction`.
  - Vue: `noVueImportCompilerMacros`, `noVueRefAsOperand`, `noVueVOnNumberValues`, `useVueValidVFor`, `useScopedStyles`, `useVueConsistentDefinePropsDeclaration` and `useVueNextTickPromise`.
  - Astro: `useScopedStyles`, which reports `<style is:global>`.
  - Svelte: `noInlineStyles`, matching ESLint's `svelte/no-inline-styles`.
  - Qwik: `useQwikLoaderLocation`.
  - Jest and Vitest: `noConditionalExpect`, `noIdenticalTestTitle`, `useExpect`, `useTestHooksInOrder`, `useTestHooksOnTop`, and `useConsistentTestIt` set to `test()` at the top level and `it()` inside `describe`, matching `consistent-test-it`'s defaults.
  
  `noInlineStyles` stays off outside Svelte, `noExcessiveSelectorClasses` stays off because it has no default limit, and `noUntrustedLicenses` stays off because it reads `node_modules`, which the preset ignores.
  
  GraphQL files are now sorted. The core preset has always turned on `useSortedSelectionSet`, but Biome only runs assist actions on GraphQL files when `graphql.assist.enabled` is set, so it never ran. The preset now sets it and turns on Biome 2.6's [`useGraphqlSortedDefinitions`](https://biomejs.dev/assist/actions/use-graphql-sorted-definitions/), [`useGraphqlSortedVariables`](https://biomejs.dev/assist/actions/use-graphql-sorted-variables/) and [`useGraphqlSortedArguments`](https://biomejs.dev/assist/actions/use-graphql-sorted-arguments/), whose fixes `ultracite fix` applies. Biome marks the selection-set fix unsafe, because GraphQL returns fields in the order they're selected, so selection sets are reported by `ultracite check` and only sorted by `ultracite fix --unsafe`.
  
  Biome 2.6 formats and lints YAML, SCSS and Markdown. YAML and SCSS files are now formatted like the rest of the project. The core preset turns Biome's Markdown formatter off, because in 2.6.3 it drops the space before some inline code spans and changes the rendered text, so `.md` files are left as they were. It turns on Markdown frontmatter parsing, so the linter reads a leading `---` block as frontmatter rather than a heading.
  
  Requires @biomejs/biome >= 2.6.2
- d8124d5: Ultracite now requires Node.js 22.22.2 or later on Node 22, or 24.15 or later; Bun is unchanged. `eslint-plugin-jsdoc`, which every ESLint setup installs, has declared that range since version 64, so on older Node versions npm and pnpm warned when installing it and Yarn 1 refused to install it. Two ESLint framework plugins declare more: `@darraghor/eslint-plugin-nestjs-typed` (the `nestjs` preset) asks for Node.js 24 and `eslint-plugin-astro` (the `astro` preset) for 22.22.3 or 24.16. Both run on older versions, but Yarn 1 enforces what they declare.
- 9a1ce92: Format `.astro` files with Oxfmt. When the project or one of its workspaces uses Astro, `ultracite init` turns on Oxfmt's `astro` option in the root `oxfmt.config.ts` and installs `@astrojs/compiler-rs`, the compiler that Oxfmt's bundled `prettier-plugin-astro` loads. Until now, Oxfmt skipped `.astro` files. For Astro 6 and earlier, which keep line breaks between tags as spaces, it writes `astro: { compressHTML: "html" }` so formatting can't change what a page renders. An `astro` value already in the config is kept, so `astro: false` still opts out. `ultracite upgrade` keeps the compiler at the version this release was tested with, and switching from Oxlint to another linter removes it. Existing projects get it by re-running `ultracite init`, or by setting `astro: true` by hand as described in [Formatting Astro files](https://www.ultracite.ai/docs/configuration#formatting-astro-files-oxfmt). Oxfmt formats `.astro` files from 0.73.0; older releases ignore the option.
- e4be64a: Add `playwright`, `react-native` and `drizzle` framework presets. `ultracite init` offers them, and pre-selects them when the project depends on `@playwright/test`, `react-native` or `drizzle-orm` (React Native also pre-selects React). The ESLint presets use each library's ESLint plugin, the Biome presets use the rules Biome 2.6 made stable, and the Oxlint presets add no plugin rules, because Oxlint has no plugin for these libraries.
  
  - **Playwright:** `ultracite/eslint/playwright` turns on every rule in [`eslint-plugin-playwright`](https://github.com/mskelton/eslint-plugin-playwright) in test files, except `no-hooks`, `require-soft-assertions` and `require-tags`, which would report ordinary tests. `ultracite/biome/playwright` turns on Biome's Playwright rules, such as `noPlaywrightMissingAwait` and `noPlaywrightWaitForTimeout`, and the test rules the Jest and Vitest presets use, such as `noFocusedTests` and `useExpect`. It leaves out `useConsistentTestIt`, because Playwright has no `it()`. On every linter, a hook that only needs `testInfo`, as in `test.beforeEach(async ({}, testInfo) => ...)`, no longer trips core's empty-pattern rule.
  - **React Native:** `ultracite/eslint/react-native` turns on the rules in [`eslint-plugin-react-native`](https://github.com/Intellicode/eslint-plugin-react-native) and Meta's [`@react-native/eslint-plugin`](https://www.npmjs.com/package/@react-native/eslint-plugin), such as `no-raw-text`, `no-unused-styles` and `no-deep-imports`. `eslint-plugin-react-native` hasn't been updated for ESLint 10, so the preset wraps it with [`@eslint/compat`](https://www.npmjs.com/package/@eslint/compat), which `init` installs too, and npm projects get a peer override for it. `ultracite/biome/react-native` turns on `noReactNativeRawText`, `noReactNativeLiteralColors`, `noReactNativeDeepImports` and `useReactNativePlatformComponents`. Both declare the `__DEV__` global.
  - **Drizzle:** both presets turn on the rules that report a `delete()` or `update()` with no `.where()` ([`eslint-plugin-drizzle`](https://orm.drizzle.team/docs/eslint-plugin) and Biome's `noDrizzleDeleteWithoutWhere` and `noDrizzleUpdateWithoutWhere`), for objects named `db` or `tx`. Without a name, the ESLint rules report every `.delete()` call, `Map#delete` included, and the Biome rules report nothing.
  
  These rules check their libraries' APIs, which is why they're in presets rather than in core. On Biome they would otherwise misfire: an explicit severity overrides Biome's dependency check, so `noReactNativeRawText` in core would report text inside any JSX element, including a `<div>`.

### Patch Changes

- 72890be: Update `eslint-plugin-unicorn` to 79. The ESLint preset turns on its two new rules, [`no-unnecessary-default-arguments`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-unnecessary-default-arguments.md) and [`no-repeated-call-wrappers`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-repeated-call-wrappers.md), like every other Unicorn rule. Unicorn 79 stopped [`no-top-level-side-effects`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-top-level-side-effects.md) from reporting unknown calls during module evaluation by default; the preset sets its new `checkUnknownCalls` option, so it keeps reporting them as it did with Unicorn 77. `prefer-ternary` and `prefer-minimal-ternary` now also merge branches that differ only in the callee or a computed member, such as `(test ? a : b)(value)`.
  
  Unicorn 78 also reports code that contains comments, which many rules used to skip, and `prefer-default-parameters` now checks fallback expressions, so existing code can get new reports. Unicorn 79 turns autofixes that could change behaviour in rare cases into suggestions, in rules such as `prefer-spread` and `prefer-math-min-max`.
- 72890be: Update the ESLint plugins `init` installs: typescript-eslint 8.72, `eslint-plugin-jsdoc` 65.4, `eslint-plugin-n` 18.5, `eslint-plugin-jest` 29.17, `@vitest/eslint-plugin` 1.6.28, `@next/eslint-plugin-next` 16.4, `@angular-eslint/eslint-plugin` 22.6, `eslint-plugin-svelte` 3.23.1, `eslint-plugin-storybook` 10.6.3, `eslint-plugin-qwik` 1.20.3, `@tanstack/eslint-plugin-query` 5.104.5, `@darraghor/eslint-plugin-nestjs-typed` 7.5.8, `eslint-plugin-react-doctor` 0.9.18 and `prettier-plugin-astro` 1.1.2, plus the Oxlint JS plugins `oxlint-plugin-react-doctor` 0.9.18 and `@shadcn/lint` 0.2.3. None of them adds or removes a rule, so the presets are unchanged. The releases fix false positives and add options the presets leave at their defaults, such as typescript-eslint's `await-thenable` `allowMixedPromiseArrays` and jsdoc's `check-alignment` `ignoreEmptyLines`. The presets were checked against ESLint 10.13.
- 14b8e04: Update oxfmt to 0.74.0. Markdown files are now formatted by oxfmt's own Markdown formatter instead of its bundled Prettier, so `ultracite fix` can reformat some `.md` files that were already clean, including sorting imports in JavaScript and TypeScript code blocks. `.mdx` files still go through Prettier. The releases also add an `astro` option that formats `.astro` files through `prettier-plugin-astro` (it needs `@astrojs/compiler-rs` installed in the project) and an `associations` option that formats files as a chosen language. See the [0.72.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.72.0), [0.73.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.73.0) and [0.74.0](https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.74.0) release notes for the full list of formatting fixes.
- 1fa337e: Update oxlint to 1.89.0 and `oxlint-tsgolint` to 7.0.2005. The releases add no rules, so the Oxlint presets are unchanged and the `oxlint` peer range stays at `^1.86.0`. Several rules now report cases they used to miss, so upgrading can surface new errors in existing code: `prefer-const` checks destructuring assignments inside blocks, `sort-keys` compares computed identifier keys, `no-param-reassign` reports writes to rest parameters, and `unicorn/prefer-string-replace-all` follows regexes stored in variables. `react/no-unescaped-entities`, `react/jsx-no-target-blank` and `unicorn/no-useless-switch-case` now offer suggestions. See the [1.87.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.87.0), [1.88.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.88.0) and [1.89.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.89.0) release notes for the full list.
- 5eeb6e5: `ultracite fix --hook` no longer fixes the whole project when it can't read an edited file's path from the agent's hook payload. A payload with no path, one in a shape the hook doesn't know, text that isn't JSON, or stdin that can't be read now fixes nothing. The whole-project run it used to fall back to could reformat files the agent never touched. Payloads that name the edited file are fixed as before.

## 8.0.2

### Patch Changes

- 9f80955: Make `ultracite fix --claude` and `--codex` judge each retry by what the previous edit actually did. An issue that's still reported gets the old note asking for a structurally different approach, but one that only appeared after the edit is now handed back as new, with the agent told to build on the fix rather than undo it. Before, a correct ARIA button pattern that then tripped `prefer-tag-over-role`, or a correct `<button>` missing its `type`, was treated as a failed fix and thrown away. When an issue needs a person's decision, the agent now lists it at the end of its final message. Ultracite stops retrying it and shows the agent's explanation in the summary, where it used to be discarded. The handoff also gets three fixes. Biome's `a11y` rules now reach the agent with their help text and documentation link, which a pattern that didn't allow digits in a rule group had dropped. A path Oxlint has no files to lint, such as a Markdown file, no longer crashes the run. And Biome's internal errors, such as `internalError/io` for a file it can't write, are no longer handed to the agent as lint issues.
- 30e03ef: Give `jsx-a11y/label-has-associated-control` in `ultracite/oxlint/react` the options the ESLint react preset already sets: `<Label>` counts as a label, `<Input>`, `<Select>`, `<Textarea>`, `<Checkbox>` and `<Radio>` count as controls, and a control is found up to three levels deep. Oxlint used to miss a `<Label>` with no control, and flagged an `<Input>` inside a `<label>`, or an input nested three deep, as unlabelled. Biome's `noLabelWithoutControl` in `ultracite/biome/core` gets the same label and control components.
- 947ca03: Turn off `promise/prefer-await-to-then` in `ultracite/oxlint/core` and `ultracite/eslint/core`, and `github/no-then` in `ultracite/oxlint/js-plugins` and `ultracite/eslint/core`. Both rules match `.then()`, `.catch()` and `.finally()` by method name, without type information, so they flagged APIs that aren't promises, such as [Zod's `.catch()` fallback](https://zod.dev/api#catch). They also flagged a fire-and-forget promise given a `.catch()` handler. Oxlint closed the false positive as [not planned](https://github.com/oxc-project/oxc/issues/22161). `promise/always-return` and `promise/catch-or-return` are now on in both presets, so an unhandled promise chain is still reported. In ESLint, `unicorn/prefer-await` moves to `ultracite/eslint/type-aware`, where it uses type information to skip calls that aren't on a promise. The test-file overrides that turned `promise/prefer-await-to-then` off in the jest and vitest presets are gone, since the rule is off everywhere.
- c198d06: Stop `unicorn/no-useless-undefined` in `ultracite/oxlint/core` from checking function call arguments. A required parameter typed `string | undefined` has to be passed `undefined` explicitly, but Oxlint flagged `consume(undefined)` and `ultracite fix` rewrote it to `consume()`, which TypeScript rejects with TS2554. The rule can't see parameter types, so it now runs with `checkArguments: false`. It still reports `let value = undefined`, `return undefined` and the rest of its checks. `ultracite/eslint/core` sets the same option. [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/no-useless-undefined.md) already skipped arguments in TypeScript files, and now skips them in JavaScript too. Biome's `noUselessUndefined` never checked arguments.

## 8.0.1

### Patch Changes

- 40d646a: `ultracite fix --claude` and `--codex` hand agents better information and report results more accurately:
  
  - Rule names reach the agent as they're written in the config, such as `no-unused-vars` and `typescript/no-explicit-any`, instead of Oxlint's `eslint(no-unused-vars)`.
  - ESLint diagnostics now carry the rule's description and documentation URL, read with the `json-with-metadata` formatter. Biome diagnostics carry the rule's documentation URL and its description from `biome explain`, since Biome's JSON reporter includes no help text.
  - The prompt tells the agent that the run is non-interactive, so it explains a decision it can't make in its final message instead of asking a question and waiting for an answer that can't come.
  - Files are handed over in path order, so the same project gets its fix in the same file on every run. Before each file after the first, Ultracite lints it again: an earlier file's fix can clear its issues (breaking an import cycle fixes both files), and the agent was being handed diagnostics that no longer applied. A file with nothing left is skipped.
  - A file the agent deleted, or one that no longer parses, now counts as unfixed. Before, its issues could disappear from the report and show as fixed.
- 2543859: Update the vendored `anti-slop` Oxlint plugin to upstream commit `13909c9` and enable its three new rules in the `ultracite/oxlint/anti-slop` preset. `require-readable-spacing` restores blank lines around structural boundaries — top-level declarations, multiline bindings, control flow, returns, and blocks — a pattern AI-generated code tends to pack together, while consecutive single-line bindings stay grouped at any scope ([dmmulroy/anti-slop#45](https://github.com/dmmulroy/anti-slop/pull/45)). Its autofix only inserts whitespace and never removes existing blank lines, so `ultracite fix` restores the spacing without fighting the formatter. `no-array-filter-map` rejects adjacent eager `filter`/`map` passes over arrays, and `no-reduce-accumulator-copy` rejects reducers that copy their accumulator on every iteration. Expect a one-time whitespace-only diff from `ultracite fix` after upgrading if you extend the preset (#803).
- 0a671cc: On the ESLint toolchain, `ultracite fix --hook` no longer deletes an import an agent has just added. A post-edit hook runs between the agent's edits, so the import is unused until the code that uses it lands, and `unused-imports/no-unused-imports` removed it first. The hook run now turns that rule off, as the Biome hook already skips `noUnusedImports` (#483). `no-unused-vars` still reports the import if it stays unused.
- de08bd3: The ESLint core preset no longer configures a `node` resolver for `import-x`, which needed `eslint-import-resolver-node`, a package `init` never installed. The TypeScript resolver it keeps resolves JavaScript files too.
- c13e042: `react/jsx-no-target-blank` now checks forms as well as links (`forms: true`) in the Oxlint and ESLint React presets, as Biome's `noBlankTarget` already does. The rules file `init` writes for agents now says to add `rel="noopener noreferrer"` to `target="_blank"` links instead of `rel="noopener"`, which Oxlint and ESLint report because it still sends the referrer. It also says to avoid import cycles again, which the Oxlint and ESLint core presets report.
- 9853406: The `oxlint.config.ts` that `ultracite init` writes now sets `env: core.env`. Oxlint doesn't carry `env` through `extends`, so the browser globals the core preset declares never reached projects, and rules that depend on them stayed quiet: `no-implied-eval` didn't report `setTimeout("…")` or `setInterval("…")`, and `no-eval` didn't report `window.eval(…)`. Workspace configs written by `init` now repeat `env: root.env` alongside `ignorePatterns` and `settings`, and an `.oxlintrc.json` that `init` migrates keeps its `env` on top of core's. Re-run `ultracite init` to update an existing config, or add `env: core.env` to it yourself.
- 7984c6e: The Oxlint `js-plugins` preset now enables the 32 SonarJS rules that the ESLint core preset already runs without type information, including the security rules `sonarjs/slow-regex`, `sonarjs/sql-queries`, `sonarjs/disabled-auto-escaping` and `sonarjs/dompurify-unsafe-config`. SonarJS marks these rules `requiresTypeChecking`, but they also check the syntax tree, so they work through Oxlint's JS plugin bridge. The preset had left out every marked rule.

## 8.0.0

### Major Changes

- d0875c0: Every agent now reads Ultracite's rules from `AGENTS.md`. `init` writes the rules there once, whichever agents you pick, and only adds a file for the four agents that need one more step to see them:
  
  - **Claude Code** reads `AGENTS.md` only when the project has no `CLAUDE.md`, so `init` adds an `@AGENTS.md` import to the project's `CLAUDE.md` or `.claude/CLAUDE.md` when there is one.
  - **Gemini CLI** reads `GEMINI.md` by default, so `init` adds `AGENTS.md` to `context.fileName` in `.gemini/settings.json`, keeping `GEMINI.md`.
  - **Aider** gets `.aider.conf.yml` pointed at `AGENTS.md`, as before.
  - **Replit Agent** reads only `replit.md`, so it keeps a copy of the rules there.
  
  Firebender now reads `AGENTS.md` too. The `init` prompt asks which agents you use and lists `AGENTS.md` (Universal) plus those four.
  
  Projects set up by earlier versions move over the next time `init` runs: it takes Ultracite's block out of `.claude/CLAUDE.md`, `GEMINI.md`, `.firebender/rules/ultracite.mdc` and Aider's `ultracite.md`, removes a file left with nothing else in it, and adds the import or settings that agent needs. That happens whenever one of those files still holds the rules, whichever agents you pick, since a leftover `.claude/CLAUDE.md` stops Claude Code from reading `AGENTS.md`.
  
  A `CLAUDE.md`, `GEMINI.md` or `replit.md` that is a symbolic link to `AGENTS.md`, or that `AGENTS.md` links to, already gives that agent the rules, so `init` leaves it as it is. `init` never writes through or removes a symbolic link to another file; it prints what to add to that file instead.
- 3ee5b8c: Aider now loads Ultracite's rules and lints each file it edits. Aider reads no instructions file on its own, so the `ultracite.md` that `init --agents aider` used to write was never loaded. Now `init` writes the rules to `AGENTS.md` and merges two keys into `.aider.conf.yml`: `read: AGENTS.md`, and `lint-cmd` set to the project's `ultracite fix`, which Aider runs on every file it edits, asking the model to fix whatever is left. The rest of the file, comments included, stays as written, a `lint-cmd` that runs another linter is left alone, and an `ultracite.md` that holds nothing but the rules is removed. Aider keeps its own option in the `init` prompt, since the universal `AGENTS.md` option doesn't write `.aider.conf.yml`.
  
  The agent list also uses the current names for Deep Agents, goose and Gemini CLI. Their `--agents` IDs don't change.
- f4c8a32: Make every rule in the Biome core preset an error. `noSuspiciousSemicolonInJsx` came from Biome's recommended set at warning level, so `ultracite check` passed with it unless the React preset was on. It and the two other rules core inherited from that set, `noDuplicateJsxProps` and `noVoidElementsWithChildren`, are now set to `error` explicitly.
- ed5ed04: `compat/compat` is now an error in the ESLint core preset. It was the last warning-level rule in any preset, so `ultracite check` passed while it reported browser APIs your [browserslist](https://github.com/browserslist/browserslist) targets don't support. Set your targets in a `browserslist` key in `package.json` or a `.browserslistrc` file, or turn the rule off in your config if the project only runs on a server.
  
  A project that sets no targets is now checked against [Baseline Widely available](https://web.dev/baseline) browsers (`baseline widely available`). eslint-plugin-compat used browserslist's `defaults` there, which include Opera Mini and Chrome 109, so `fetch`, `URL` and `Array#toSorted()` failed in almost every project. Ultracite only sets these targets when it finds no browserslist config from the directory ESLint runs in and no `BROWSERSLIST` environment variable, since the plugin would add them to your own targets rather than replace them. In a monorepo that sets targets only in its packages, add them at the root too, or set `settings.browsers` yourself.
- 16fa476: Lint the scripts in Vue, Svelte and Astro components with the ESLint core rules. Core's globs only matched `.js` and `.ts` files, so a `.vue` file got only the Vue rules, a `.svelte` file only the Svelte rules, and an `.astro` file's frontmatter only the Astro rules, while Oxlint already runs its core rules on those scripts. The `vue`, `svelte` and `astro` presets now apply core's rules to their components, including the TypeScript rules, with the type-checked ones off because a script block isn't part of a tsconfig.
  
  - Components now get core's filename rule like any other file, as on Oxlint, so a PascalCase component such as `TaskList.vue` is reported. SvelteKit route files (`+page.svelte`) are exempt, and Astro and Nuxt pages (`[slug].astro`, `[id].vue`) get the same route-aware pattern as other `pages/` files, on ESLint and in Oxlint's JS plugins.
  - In Svelte components and rune modules, `prefer-const`, `unicorn/no-top-level-assignment-in-function` and `sonarjs/declarations-in-global-scope` are off: `svelte/prefer-const` replaces the first, and the other two misread `$props()` and `$state` in a component's scope. SvelteKit's `PageProps` and `LayoutProps`, and Astro's `Props`, are allowed by `unicorn/name-replacements`.
- ed5ed04: Cypress and Storybook rules move out of the ESLint core preset into opt-in framework presets, `ultracite/eslint/cypress` and `ultracite/eslint/storybook`. Core loaded both plugins for every project, so `init` installed `eslint-plugin-cypress`, `eslint-plugin-storybook` and the whole `storybook` package for every ESLint setup, whether or not the project used them.
  
  `init` now offers `cypress` and `storybook` with the other frameworks (`--frameworks cypress storybook`). It preselects them when `cypress` or `storybook` is in `package.json`, and installs their plugins only when you pick them. To keep linting Cypress specs and stories, add the presets to `eslint.config.mjs` after `core`:
  
  ```js
  import core from "ultracite/eslint/core";
  import cypress from "ultracite/eslint/cypress";
  import storybook from "ultracite/eslint/storybook";
  
  export default [...core, ...cypress, ...storybook];
  ```
  
  Oxlint and Biome have no Cypress or Storybook rules, so `ultracite/oxlint/cypress`, `ultracite/oxlint/storybook`, `ultracite/biome/cypress` and `ultracite/biome/storybook` are empty presets that keep the framework selectable with every linter.
- ed5ed04: ESLint and Stylelint no longer run Prettier as a rule. `ultracite check` and `ultracite fix` already run Prettier as their own step, so the `prettier/prettier` rule from `eslint-plugin-prettier` and `stylelint-prettier` formatted and reported every file a second time. The ESLint core preset and the Stylelint preset drop those plugins and keep `eslint-config-prettier`, so no lint rule fights Prettier, and `init` no longer installs `eslint-plugin-prettier` or `stylelint-prettier`.
  
  ESLint and Stylelint now report only lint problems. Formatting problems come from the Prettier step of `ultracite check`, so running `eslint` or `stylelint` on their own no longer reports formatting. A config that sets `prettier/prettier` itself now fails with an unknown-rule error: remove that setting, or install the plugin and register it in your own config to keep it.
  
  Zed formats with Prettier on the ESLint toolchain. `init` used to set ESLint's language server as Zed's formatter for JavaScript, TypeScript and TSX, which only applied Prettier through the `prettier/prettier` rule, so in v8 Zed would have applied ESLint's fixes without formatting. It now keeps ESLint's fixes as code actions and sets `"formatter": "prettier"`, so Zed's Prettier integration formats afterwards with your project's Prettier config and plugins. Re-running `init` updates `.zed/settings.json`, and `ultracite upgrade --claude` or `--codex` makes the same change.
- ed5ed04: The ESLint rules that need type information are now opt-in, as they already are on Oxlint and Biome. The core preset no longer turns on the project service or the type-checked `@typescript-eslint` rules, such as `no-floating-promises`, `no-unsafe-return` and `strict-boolean-expressions`, so it lints TypeScript without a tsconfig and without building a TypeScript program, which is much faster. Where a type-checked rule replaced a core ESLint rule on TypeScript files (`no-implied-eval`, `no-throw-literal`, `prefer-destructuring`, `prefer-promise-reject-errors`, `require-await`), core now runs the ESLint rule, as Oxlint does without type information. The 37 SonarJS rules and one Unicorn rule that do nothing without type information, such as `sonarjs/deprecation`, `sonarjs/no-ignored-return` and `unicorn/no-non-function-verb-prefix`, move with them. SonarJS rules that use type information only when it's there, such as `sonarjs/no-small-switch` and its regular expression rules, stay in core.
  
  The type-checked rules live in a new `ultracite/eslint/type-aware` preset. Framework plugins with type-checked rules have an add-on after their preset: `ultracite/eslint/<framework>/type-aware` for `angular`, `jest`, `nestjs`, `qwik`, `tanstack` and `vitest`. `init --type-aware` adds the preset and the add-ons for the frameworks you pick, and re-running `init` without the flag keeps them. To keep type-aware linting, add them after `core` and after each framework:
  
  ```js
  import core from "ultracite/eslint/core";
  import typeAware from "ultracite/eslint/type-aware";
  import vitest from "ultracite/eslint/vitest";
  import vitestTypeAware from "ultracite/eslint/vitest/type-aware";
  
  export default [...core, ...typeAware, ...vitest, ...vitestTypeAware];
  ```
- 7965ec2: `ultracite fix --hook` now hands the problems it can't fix back to the agent. In Claude Code, CodeBuddy, Codex, Deep Agents, Grok Build and VS Code's Local agent (which runs the GitHub Copilot hook), the hook prints everything the linter and formatter report to stderr and exits with code 2 when problems remain, which those hosts show to the agent so it fixes them in its next step. Devin reads exit code 2 as "block", so under Devin the hook exits with 0 and passes the problems as `hookSpecificOutput.additionalContext` instead. Cursor and the Copilot CLI and cloud agent don't pass a hook's output to the agent, so their hooks keep the previous output and exit code.
- ed5ed04: `ultracite init` now asks before it changes files it doesn't own, and asks every question before it writes anything.
  
  - When you pick a linter other than the one the project uses, an interactive run lists the other linters' config files and packages and asks before removing them. If you keep them, init warns when `ultracite check` would still find and run the old linter. `--yes` removes them without asking, as before.
  - An ESLint setup keeps legacy `.eslintrc` files. ESLint 10 doesn't read them, so they can't conflict with the flat config, and `ultracite doctor` no longer flags them on an ESLint setup. Moving to Biome or Oxlint still removes them.
  - Init only turns on `strictNullChecks` in your `tsconfig*.json` files when type-aware linting is on, since only the type-aware rules need it, and an interactive run lists the files and asks first. It used to change every tsconfig on every run.
  - In a TypeScript project, an interactive run asks whether to turn on type-aware linting when `--type-aware` isn't passed. A project that already has it keeps it.
- ed5ed04: `ultracite init` has a `--yes` (`-y`) flag for running without prompts, and `--quiet` now only controls output.
  
  - `--yes` takes the default for every question no flag answers, without asking. Init does this on its own when `CI` is `true` or `1`, or when there's no terminal to answer prompts in, so it never waits for input in a pipeline.
  - `--quiet` leaves out the intro banner, spinners and progress messages, and no longer skips the prompts. A script that ran `init --quiet` to avoid them should pass `--yes --quiet`.
  - Warnings now print in quiet runs too, such as the one for a `check` or `fix` script that init left as it was because it runs another tool.
- cbb349c: Add three agents, and rename Windsurf to Devin Desktop.
  
  - `init --agents` now takes `fx` (Vercel Labs), `antigravity` (Antigravity CLI, Google's successor to Gemini CLI for consumer accounts) and `grok` (Grok Build). All three read `AGENTS.md`.
  - `init --hooks grok` writes a post-edit hook to `.grok/hooks/ultracite.json` in Claude Code's format. Grok Build runs it after each `Write` or `Edit` once you trust project hooks with `/hooks-trust`, and hands the problems `ultracite fix --hook` leaves back to the model. `fix --hook` now recognises Grok's own tool names (`search_replace`, `hashline_edit`), which it used to skip. Grok also reads `.claude/settings.json`, but runs a hook once when several files give it the same event, command and matcher, as the Claude Code and Grok Build hooks do, so a project can have both.
  - Windsurf is now Devin Desktop, with the editor and hook ID `devin` instead of `windsurf`, which init still accepts with a note to switch. Its hook now goes in `.devin/hooks.v1.json`, which Devin Local reads.
- ed5ed04: Ultracite now requires Node.js 22.18 or later, or Bun, and says so in its `engines` field. The CLI's dependencies have needed Node 22 since 7.10.0, so on Node 20 it stopped at startup with `TEXT_ENCODINGS.union is not a function`, and the `oxlint.config.ts` that `init` writes needs Node 22.18 to load on the Node 22 line. Node 20 reached end of life in April 2026.
  
  Requires Node.js >= 22.18.0
- ed5ed04: `ultracite init --type-aware` now turns on type-aware linting for Oxlint. It used to install `oxlint-tsgolint` without telling Oxlint to use it, so rules that need type information, such as `typescript/no-floating-promises`, only ran when you passed `--type-aware` to `ultracite check` yourself. Init now also sets `options: { typeAware: true }` in `oxlint.config.ts`, so `check`, `fix` and the editor extension run them. A config with an `options` object of its own is left as written, with a note to add `typeAware: true` to it. Re-running `init` on a project that has `oxlint-tsgolint` installed turns it on, which can report new problems.
- edc6ca6: Update the agents `ultracite init` sets up to match what's still shipping.
  
  - Remove Roo Code (shut down in May 2026), Continue (no longer maintained since Cursor acquired it), Firebase Studio (closing in March 2027) and MCPJam (an MCP testing tool rather than a coding agent). `--agents roo-code`, `continue`, `firebase-studio` and `mcpjam` now write the rules to `AGENTS.md`, as `universal` does, with a warning, and the skill installer no longer targets `.roo` or `.continue`. Files earlier versions wrote for them, such as `.roo/rules/ultracite.md`, are left in place.
  - Amazon Q CLI is now Kiro CLI, with the ID `kiro-cli` instead of `amazon-q-cli`, which init still accepts with a note to switch. Kiro reads `AGENTS.md` in both its CLI and IDE and ignores `.amazonq/rules` once a project has a `.kiro` folder, so init writes the rules to `AGENTS.md` (and `universal` covers it) instead of `.amazonq/rules/ultracite.md`.
  - Mux is now Xum, with the ID `xum` instead of `mux`, which init still accepts with a note to switch.
  - Kimi CLI is now Kimi Code CLI, with the ID `kimi-code` instead of `kimi-cli`, and Snowflake Cortex Code is now Snowflake CoCo, with the ID `snowflake-coco` instead of `snowflake-cortex`. The old IDs still work, with a note to switch. AMP is now Amp; its ID doesn't change.
- ed5ed04: The pre-commit hooks that `ultracite init` sets up now fix only the files you staged, instead of running `ultracite fix` on the whole project.
  
  - **Husky:** the hook passes the staged files to `ultracite fix` and re-stages them. A file you staged only part of is fixed but no longer re-staged, because `git add` would also have committed the changes you left unstaged. The hook lists those files so you can review the fixes and stage them yourself.
  - **Lefthook:** the job runs `ultracite fix {staged_files}`, so Lefthook passes the staged files that match its globs, and `stage_fixed` re-stages only those.
  - **pre-commit:** the hook no longer sets `pass_filenames: false`, so pre-commit passes the staged files to `ultracite fix`. It also sets `require_serial: true`, which keeps it to a single `ultracite fix` run.
  
  Since the globs now decide which files get fixed, the Lefthook job and the pre-commit hook match every file type the linters and formatters handle: `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts`, `.json`, `.jsonc`, `.css`, `.scss`, `.less`, `.vue`, `.svelte`, `.astro`, `.html`, `.md`, `.mdx`, `.yaml`, `.yml`, `.graphql` and `.gql`. Before, they matched only `.js`, `.jsx`, `.ts`, `.tsx`, `.json`, `.jsonc` and `.css`. The lint-staged glob, which already passed only the staged files that match it, now covers the same types too; it used to leave out `.mjs`, `.cjs`, `.mts`, `.cts`, `.less`, `.vue`, `.svelte`, `.astro`, `.html`, `.yaml`, `.yml`, `.graphql` and `.gql`, so those files were never fixed on commit. The pre-commit hook uses a `files` pattern instead of `types_or`, because pre-commit has no file type tags for `.jsonc`, `.mts`, `.cts` or `.gql`.
  
  Re-running `ultracite init` with the same integrations updates the hooks, globs and file types that earlier versions wrote, in place. Hooks, globs and types you wrote or edited yourself are left alone.
- ed5ed04: `ultracite init` and `upgrade` now install `oxlint`, `oxfmt` and `oxlint-tsgolint` within caret ranges of the versions the presets were checked against (`^1.86.0`, `^0.71.0` and `^7.0.2004`), instead of the latest release. Biome is still installed at the exact version. `oxfmt` is still before 1.0, so its caret range holds the minor version: a new `oxfmt` minor can no longer change how files are formatted the next time you run `upgrade`, and a new `oxlint` major can no longer fall outside the supported range. The `oxfmt` peer range is now `>=0.71.0 <1`, so `ultracite doctor` fails on an `oxfmt` older than 0.71.0 and warns on 1.0 or later.
  
  Requires oxfmt >= 0.71.0 and < 1.0.0
  
  Requires prettier >= 3.5.3 (the version `prettier-plugin-astro` needs)
- 528a17c: `ultracite upgrade` now brings your configuration up to date, not just your packages, and replaces the manual upgrade guides.
  
  - `--claude` and `--codex` hand the configuration changes a project still needs to that agent's CLI, after Ultracite and the toolchain are installed. The agent gets the upgrade guide for each major release the configuration predates: Biome 2's config format (v5), the per-framework presets (v6), the `ultracite/biome/*` preset paths and `check` and `fix` commands (v7), and this release's changes (v8): removing `prettier/prettier` from ESLint and Stylelint configs, importing the new Cypress, Storybook and type-aware ESLint presets where the project needs them, turning on Oxlint's `typeAware` when `oxlint-tsgolint` is installed, formatting with Prettier in Zed, and adding `--yes` to `init --quiet`. It runs as it does for `fix --claude`, limited to editing files, and Ultracite checks the project again afterwards, exiting non-zero when a change is still missing.
  - Which guides apply is decided from the project, not the version it came from, so a project that skipped a major release or had `ultracite` bumped by hand still gets them. Without an agent flag, `upgrade` lists them. They ship in the package under `skills/ultracite/references/upgrades/` and with the Ultracite skill.
  - `--version <version>` installs a given release, such as `7` (the newest 7.x) or `7.12.4`, instead of the latest. `--claude` and `--codex` need 8 or later, so `upgrade` stops before installing anything when they're passed with an earlier release.
  - When the package manager fails to install a package, `upgrade` and `init` print its output and how to retry instead of a stack trace, and for an npm peer dependency conflict (`ERESOLVE`) it suggests `legacy-peer-deps=true` in `.npmrc`.
  - Ultracite's own `-v` and `--version` now only work before a command, so `upgrade --version` is the upgrade's option. `ultracite --version` prints the version as before.

### Minor Changes

- 3883a3d: Add a post-edit hook for Codex. `init --hooks codex` writes `.codex/hooks.json` with a `PostToolUse` hook that runs `ultracite fix --hook` after each `apply_patch` edit, fixing just the files the patch adds, updates or moves. Codex loads the hook once you trust the project and review it in `/hooks`, and when the hook exits with code 2 it hands the problems `fix` couldn't settle to the model as the patch's result. See [Codex hooks](https://learn.chatgpt.com/docs/hooks).
- a30bde7: Add a post-edit hook for Deep Agents. `init --hooks deepagents` writes `.deepagents/hooks.json` in Claude Code's format, with a `PostToolUse` hook that runs `ultracite fix --hook` after each `Write` or `Edit`. Deep Agents Code (`dcode`) runs a project's hooks once you trust the workspace (headless runs need `--trust-project-hooks`), and when the hook exits with code 2 it appends the problems `fix` couldn't settle to the tool result the model reads.
- ed5ed04: `ultracite init --agents` no longer stops on an agent ID it doesn't know. Every agent reads the rules from `AGENTS.md`, so an unknown, retired or misspelled ID gets that file, as `universal` does, with a warning that lists the valid IDs. The old IDs of renamed agents and editors (`amazon-q-cli`, `mux`, `kimi-cli`, `snowflake-cortex` and `windsurf`) map to the new ones with a note to switch. `--editors` and `--hooks` still stop on an ID they don't know.

### Patch Changes

- ed5ed04: Agent hooks now run the project's installed Ultracite directly, as `npx ultracite fix --hook` (or `pnpm exec`, `bunx` and so on), instead of the project's `fix` script. Init leaves a `fix` script alone when the project already has one that runs another tool, and the hook then ran that tool with `--hook` added. Re-running `ultracite init --hooks` rewrites hooks from earlier versions in place.
- 3883a3d: `ultracite fix --hook` no longer fixes the whole project after an `apply_patch` edit that only deletes files. Such a patch leaves no file to fix, so the hook now does nothing, where it used to fall back to a whole-project run that could reformat files the agent never touched.
- 6bfeba2: Fix Biome refusing to run in a new project with no ignore file of its own. The core preset reads ignores from version control, and Biome looks for them only in the folder that holds `biome.jsonc`, so it stopped with "Biome couldn't find an ignore file" outside a git repository, and in a package below the repository root, until that folder had a `.gitignore`. When `init` creates `biome.jsonc` in a folder with no `.git`, `.gitignore` or `.ignore`, it now sets `vcs.root` to the repository root, or writes a `.gitignore` with `node_modules` when there's no repository.
- c9b606a: The Biome `core` preset now turns on [`noForIn`](https://biomejs.dev/linter/rules/no-for-in/) and [`noUndeclaredDependencies`](https://biomejs.dev/linter/rules/no-undeclared-dependencies/) as errors.
  
  `noForIn` reports every `for...in` loop, including guarded ones. Use `for...of` over `Object.keys()`, `Object.entries()` or an array instead. It had been off since it was a nursery rule, and stayed off when Biome 2.5 made it stable.
  
  `noUndeclaredDependencies` reports imports of packages that aren't declared in the closest `package.json`, which catches code that only works because a transitive dependency happens to be installed. It moves out of the `type-aware` preset: it's a Biome project rule, but `core` keeps the scanner out of `node_modules`, so turning it on made no measurable difference to `ultracite check` times. In a monorepo, a workspace package that imports a dependency declared only in the root `package.json` is now reported; declare the dependency in that package's own `package.json`. The ESLint preset already enforces this through `import-x/no-extraneous-dependencies` and `n/no-extraneous-import`.
- ed5ed04: The Biome `type-aware` preset no longer turns on `useImportExtensions`, which required a file extension on every relative import. The Oxlint and ESLint presets leave import extensions to the bundler and TypeScript (`import/extensions` is off), and Biome's `core` preset already had the rule off, so turning on type-aware linting no longer adds it.
- f43418c: `--hooks devin` works with Devin Local, Devin Desktop's only agent since 3.9.19. Earlier versions wrote a `post_write_code` hook to `.devin/hooks.json` for Cascade, which Devin Desktop removed, so the hook no longer ran. `init` now writes a `PostToolUse` hook to `.devin/hooks.v1.json`, in Claude Code's format, which Devin Local and [Devin CLI](https://docs.devin.ai/cli/extensibility/hooks/overview) read. Re-running `init` takes the old hook out of `.devin/hooks.json` and `.windsurf/hooks.json` and leaves your own hooks there, or removes a file left empty.
  
  Devin reads exit code 2 from a hook as "block", so when `ultracite fix --hook` runs under Devin (it sets `DEVIN_PROJECT_DIR`), it exits with 0 and prints what it couldn't fix as the hook's `hookSpecificOutput.additionalContext`, which Devin adds to the agent's context.
- ed5ed04: `ultracite init` now installs the linter's editor extension into the editor you picked. Every VS Code-based editor used to run `code --install-extension`, which put the extension in VS Code rather than in Cursor, Windsurf, Kiro or the others. Each editor now uses its own launcher: `code` for VS Code, `cursor` for Cursor, `devin-desktop` for Windsurf (now Devin Desktop, falling back to `windsurf` on installs from before the rename), `buddy` for CodeBuddy, `antigravity-ide` for Antigravity IDE, `bobide` for IBM Bob, `kiro` for Kiro, `trae` for Trae and `void` for Void. CodeBuddy's `codebuddy` command is its terminal agent, not the IDE, so init doesn't use it. When the launcher isn't on your `PATH`, init asks you to install the extension yourself, as it does when an install fails.
- f43418c: An editor extension install that takes longer than two minutes is now stopped and treated as failed, so a launcher that isn't the editor's own (such as `kiro` set to open Kiro CLI) can't hang `ultracite init`. Init then asks you to install the extension yourself, as it does for any failed install.
- ed5ed04: `init --frameworks angular` with ESLint now installs the `@angular-eslint/eslint-plugin` version the Angular preset is tested against, instead of the latest release, which could add or rename rules the preset didn't know about.
- ed5ed04: `ultracite check` and `fix` on the ESLint toolchain no longer warn about each file you pass that no ESLint config covers, such as `README.md` or `package.json`. A pre-commit hook that passes every staged file hit "File ignored because no matching configuration was supplied" on most commits. Ultracite now passes `--no-warn-ignored` to ESLint when you name files, unless you pass `--warn-ignored` or `--no-warn-ignored` yourself.
- f43418c: Antigravity IDE, CodeBuddy, Trae and Void now use the project's TypeScript version. They're built on VS Code releases before 1.111, which read `typescript.tsdk` and `typescript.enablePromptUseWorkspaceTsdk` rather than the `js/ts.tsdk.path` and `js/ts.tsdk.promptToUseWorkspaceVersion` settings `init` writes, so for those editors `init` writes both. Other editors keep only the new settings, since VS Code marks the old ones deprecated.
- e0bac18: `ultracite init --linter eslint` works with npm for React, Next.js, Astro and TanStack projects. `eslint-plugin-react`, `eslint-plugin-jsx-a11y` and `@tanstack/eslint-plugin-start` run on ESLint 10 but their `eslint` peer ranges stop at 9, so npm refused to install them next to it with `ERESOLVE unable to resolve dependency tree`. In npm projects, `init` and `upgrade` now add an [`overrides`](https://docs.npmjs.com/cli/configuring-npm/package-json#overrides) entry to `package.json` for each of those plugins that points its `eslint` peer at your own ESLint (`"eslint": "$eslint"`), so later `npm install` and `npm ci` runs work too. Overrides you already have for those packages are kept. pnpm, Yarn and Bun only warn about peer ranges, so their projects are left as they are.
- 6f5b7ba: Install the Ultracite skill where AdaL, IBM Bob and Qoder look for it. They read skills only from their own folders (`.adal/skills`, `.bob/skills`, `.qoder/skills`), never from the shared `.agents/skills`, so they never found it. `init` now installs the skill for each of them you choose in `--agents`, and for any whose folder the project already has.
- eb13a45: The `stylelint.config.mjs` that `ultracite init` writes on the ESLint toolchain now passes `ultracite check`. It was `export { default } from "ultracite/stylelint";`, which the ESLint core preset reports as a barrel file (`unicorn/no-barrel-files`), so a new project failed its first check on a file it never wrote. Init now writes `import config from "ultracite/stylelint";` followed by `export default { ...config };`, and re-running it replaces the old one-line config. A config you changed is left as it is.
- f43418c: `init --editors zed` with Oxlint now points you to the [Oxc extension](https://zed.dev/extensions/oxc), as it already did to Biome's, since Zed needs it to run Oxlint and Oxfmt. Zed's settings also stop asking for a `source.organizeImports.oxc` code action on save, which the Oxc extension doesn't provide; Oxfmt sorts imports when it formats.
- eb13a45: Zed's Oxlint settings no longer turn on type-aware linting by themselves. `init --editors zed` set `typeAware: true` for Oxlint's language server in every project, including ones without `oxlint-tsgolint` installed to run the type-aware rules. It now sets `typeAware: null`, so the language server follows `options.typeAware` in your Oxlint config, which `init --type-aware` sets. Re-running `init --editors zed` updates `.zed/settings.json`.

## 7.12.4

### Patch Changes

- 1cdaf87: Add opt-in `ultracite/oxlint/gdp` and `ultracite/eslint/gdp` presets for [gdp-ts](https://github.com/rauchg/gdp-ts), which makes authorization checks visible to the type checker. Following upstream's strict mode, they stop proofs being forged with type assertions (`{} as UserIsProjectAdmin<U, P>`) or minted outside `proofs/`, ban other type assertions outside `proofs/` and `lib/ids.ts` (except `as const`), and keep provers private to their trusted module. Upstream's `no-any` is left off because core already bans `any`. Inside `proofs/`, empty proof interfaces (`interface X<P> extends Proof<"X", [P]> {}`) are allowed, and the ESLint preset ignores `_`-prefixed proof arguments in `no-unused-vars`, as Oxlint does by default. `@gdp-ts/core` ships the plugin, so there is nothing extra to install: extend the preset after `core`.

## 7.12.3

### Patch Changes

- f753c14: Add opt-in TSDoc syntax validation and public TypeScript API documentation checks to the Oxlint `js-plugins` preset. Selecting a plugin with `--js-plugins` on a config that extends the full `js-plugins` preset now keeps the preset's plugins.
- ade34d3: Update `@biomejs/biome` to 2.5.15. The release adds 11 nursery rules and changes no stable rules, so the Biome presets, which exclude nursery rules, are unchanged. It speeds up HTML formatting and big-file analysis, fixes Astro expression indentation and Svelte comment placement, and reports configuration errors that Biome 2.5.14 silently ignored.
- 631e0dd: Update oxfmt to 0.71.0. The release changes no options; it bundles Prettier 3.9.9 for embedded languages and fixes comment placement around assignments, JSDoc alignment and several Markdown edge cases.
- 08e83af: Update oxlint to 1.86.0 and enable its new type-aware rule, [`typescript/no-generated-empty-object-type`](https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-generated-empty-object-type.html), in the core Oxlint preset. It reports type operations such as `Pick<Data, never>` that resolve to the empty object type `{}`, matching the `@typescript-eslint` rule of the same name that the ESLint preset already enables. Like the other type-aware rules, it only runs with `oxlint --type-aware` and `oxlint-tsgolint` installed. Older oxlint releases fail to parse a config that names the rule, so the `oxlint` peer range moves to `^1.86.0`.
  
  Requires oxlint >= 1.86.0
- 2a9348c: Update the ESLint presets' plugins: `eslint` 10.12, `eslint-plugin-unicorn` 77, `eslint-plugin-jsdoc` 65, `@typescript-eslint` 8.71, `eslint-plugin-sonarjs` 4.2.2, `eslint-plugin-react-doctor` and `oxlint-plugin-react-doctor` 0.9.16, plus patch releases of the Next.js, TanStack Query, `n`, Solid and Storybook plugins.
  
  The ESLint core preset enables every non-deprecated JavaScript rule from unicorn, so it now also runs unicorn 77's 21 new JavaScript rules, including [`no-unnecessary-parameters`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v77.0.0/docs/rules/no-unnecessary-parameters.md), [`no-unsafe-json-serialization`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v77.0.0/docs/rules/no-unsafe-json-serialization.md), [`prefer-promise-static-methods`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v77.0.0/docs/rules/prefer-promise-static-methods.md) and a set of `no-invalid-*` checks for DOM, `Intl`, `Response`, Temporal and property descriptor arguments. It also enables the new type-aware [`@typescript-eslint/no-unsafe-enum-assignment`](https://typescript-eslint.io/rules/no-unsafe-enum-assignment). Unicorn 77 moves its CSS-only rules to `eslint-cssicorn`; the preset never enabled them for JavaScript files, so nothing is lost.
- 864cde1: Raise the `eslint` peer dependency to `^10.9.0`. The ESLint core preset configures `no-unmodified-loop-condition` with `checkConditionalExpressions`, an option ESLint 10.0 to 10.8 reject, so every preset except Vue failed with `Key "rules": Key "no-unmodified-loop-condition"` on those releases even though the old `^10.0.0` range allowed them (`eslint-plugin-unicorn` also needs ESLint 10.4 or later). `ultracite init` and `ultracite upgrade` now install a release that loads the presets, and `ultracite doctor` and your package manager flag older ones. `@eslint/js`, which is no longer versioned with ESLint, keeps its own `^10.0.1` range.
  
  Requires eslint >= 10.9.0
- d7563b3: `ultracite init` now skips every prompt when you pass any of `--pm`, `--editors`, `--agents`, `--hooks`, `--integrations`, `--frameworks` or `--workspace-framework`, as documented. Before, the editor, agent, hook, skill and (with `--frameworks`) integration prompts still asked, which stalled scaffolding tools that call init without a TTY. `--js-plugins` with a linter other than Oxlint now stops init with an error instead of being silently ignored, and without `--linter` it skips the linter prompt.
- 6c7e149: `ultracite init` no longer hangs on a `.pre-commit-config.yaml` or lefthook config with CRLF line endings and many consecutive comment lines. The check that keeps the file's sequence indentation could backtrack exponentially on that input.
- 3dc6431: On Windows, a linter or formatter that isn't installed is now reported as missing instead of as "exited with code 1". `ultracite check` and `ultracite fix` warn and skip CSS linting when the optional Stylelint is missing, as they already did on macOS and Linux, and `ultracite fix --agent` now skips a missing Stylelint on every platform instead of failing.
- 7f085b2: Type `jsPlugins` as a non-null array on the Oxlint presets that always ship plugins (`js-plugins`, `shadcn`, `anti-slop`, `next/js-plugins`, `tanstack/js-plugins`) and on `selectJsPlugins()`'s return value, so spreading several of them into a root `jsPlugins` array typechecks.
- 45e7f86: The ESLint core preset enables `unicorn/prefer-combined-guards`'s new [`checkMultiStatementBodies`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v77.0.0/docs/rules/prefer-combined-guards.md#checkmultistatementbodies) option, so consecutive guards whose bodies repeat the same statements before the same exit (for example, two `if` blocks that each log and `continue`) are reported and can be combined with `||`. In TypeScript, the rule only combines bodies when type information shows every reference has the same type in both.
- d5523c5: `ultracite init` takes `--workspace-framework <path>=<framework>` for monorepos whose workspaces use different frameworks. For each workspace, it writes an Oxlint, Biome or ESLint config in that directory that extends the root config and adds the workspace's presets, so framework rules only run where they apply and editors see the same rules as `ultracite check`.

## 7.12.2

### Patch Changes

- 0f192a7: `ultracite init` no longer wipes an existing Biome config it can't read. Previously a `biome.json` or `biome.jsonc` with a syntax error, or a nested monorepo config with `"extends": "//"`, was treated as empty and replaced with just the Ultracite `extends`, losing every other setting. Now:
  
  - A config with a syntax error is left unchanged, with a warning asking you to fix it and re-run `init`.
  - A nested config that extends the root config (`"extends": "//"`) is left unchanged, since the Ultracite presets belong in the root config.
  - A string `extends` is turned into a list that also includes the Ultracite presets.
  - Updates edit the file in place, so comments and formatting in `biome.jsonc` are preserved.
  
  `ultracite doctor` and the `check`/`fix` resolution check now follow a nested config that extends `"//"` to the root config, instead of warning that the nested config doesn't extend `ultracite/biome/core`.
- c68ba48: `ultracite check` and `ultracite fix` handle their arguments and missing tools more reliably:
  
  - `check` now treats explicit files the way `fix` does. Oxlint only gets files it can lint, Prettier runs with `--ignore-unknown`, and oxfmt with `--no-error-on-unmatched-pattern`. Before, `ultracite check README.md` or `ultracite check Dockerfile src/index.ts` failed even though nothing was wrong.
  - Linter flags that take a value keep it, even when the value looks like a file: `--tsconfig tsconfig.json`, `-c .oxlintrc.json`, `--config-path biome.json`, `--only lint/suspicious/noDebugger`, `--since origin/main` and similar. Before, the value was treated as a lint target, so `ultracite fix --tsconfig tsconfig.json` skipped Oxlint entirely and only formatted `tsconfig.json`. Ultracite's own `--claude`, `--codex`, `--hook` and `--unsafe` never take a value, so the next argument is always a target.
  - `ultracite fix --unsafe` with the ESLint toolchain no longer fails with ESLint's "Invalid option '--unsafe'". ESLint has no unsafe fixes, so the flag is dropped with a warning.
  - A linter that isn't installed is reported with a plain message instead of a stack trace. The other tools still run first. Stylelint is optional in the ESLint toolchain, as `ultracite doctor` already said, so a project without it now skips CSS linting with a warning instead of failing. "No linter configuration found" is also printed without a stack trace.
  - Linters installed in the project's `node_modules/.bin` are found even when Ultracite isn't run through a package manager script, `npx` or `bunx`, for example `./node_modules/.bin/ultracite check`.
- f61f393: `ultracite init` now looks for existing ESLint, Prettier and Stylelint configs in the same order the tools do, so when a project has more than one, init updates the one the tool actually loads. For example, Prettier reads `.prettierrc.json` before `prettier.config.mjs`, and ESLint reads `eslint.config.js` before `eslint.config.mjs`. Before, init could update a config the tool ignored and leave the active one in place. Stylelint's `.stylelintrc.ts` and `stylelint.config.ts` are now recognised too.
- 242cd2a: `ultracite init` now updates an existing `.vscode/settings.json` or `.zed/settings.json` in place, so your comments and formatting are kept. Before, the file was re-serialised as plain JSON, which stripped every comment. A settings file with a syntax error is now left unchanged with a warning. Before, it was rewritten with whatever part the parser could recover, which dropped the rest.
  
  For the ESLint toolchain, init now also installs the Prettier VS Code extension (`esbenp.prettier-vscode`), since the settings it writes make Prettier the default formatter. Before, only the ESLint extension was installed, so format-on-save did nothing until you added Prettier yourself.
- c273393: `ultracite init` now checks every flag value before it changes anything in the project. An unknown value for `--linter`, `--pm`, `--frameworks`, `--editors`, `--agents`, `--hooks`, `--integrations` or `--js-plugins` stops init with a message listing the valid values. Previously a misspelled `--linter` (for example `--linter Biome`) deleted every existing Biome, ESLint, Prettier, Stylelint, Oxlint and oxfmt config file and then crashed.
  
  When `--linter` is not passed and init runs without prompts (because of `--quiet`, `CI`, or flags such as `--agents` or `--pm`), it now keeps the linter the project is already set up with and only falls back to Oxlint when there is none. Running `ultracite init --agents universal` on a Biome project no longer migrates it to Oxlint. The interactive linter prompt also preselects the detected linter.
- 3cb2e71: Clearer wording in the CLI:
  
  - `ultracite init --help` now lists the valid values for `--pm`, `--linter`, `--frameworks`, `--hooks` and `--integrations`, and explains what `--type-aware` does for Biome and for Oxlint.
  - The agent rules file says "Oxlint + Oxfmt will catch most mechanical issues automatically" instead of "Oxlint + Oxfmt's linter will catch…".
  - `init` and `upgrade` say "Using pnpm (detected from the project)" instead of "Detected lockfile", since the package manager can also come from `packageManager`.
  - `ultracite doctor` spells "unrecognized" consistently, formats commands as code, and describes warnings as "Some checks have warnings" instead of "optional improvements".
- 6ae8be8: The ESLint `nestjs` preset imports `@darraghor/eslint-plugin-nestjs-typed`, but `ultracite init --linter eslint --frameworks nestjs` never installed it, so ESLint failed to load the config with "Cannot find package". `init` now installs the plugin with the preset, and `ultracite upgrade` installs the plugins of every framework preset your `eslint.config.*` imports, so existing NestJS projects pick it up on their next upgrade.
- a8e83bb: `ultracite init` now migrates an existing `.oxlintrc.json`, `.oxfmtrc.json` or `.oxfmtrc.jsonc` when it sets up Oxlint. Oxlint and oxfmt refuse to load any config when a JSON config sits next to `oxlint.config.ts` or `oxfmt.config.ts`, and init used to write the TS configs beside the JSON ones, so `ultracite check` and `ultracite fix` stopped working. Init now moves the JSON config's settings into the TS config and deletes the JSON file:
  
  - `rules`, `overrides`, `env`, `plugins` and other options become properties of the generated config.
  - `ignorePatterns`, `settings` and `jsPlugins` are added to the ones Ultracite generates instead of replacing them.
  - Ultracite `extends` entries become presets. Other `extends` paths can't be referenced from a TS config, so init names them in a warning.
  
  A JSON config that doesn't parse is left in place, and neither file is written.
  
  Re-running `ultracite init` also keeps what you added to `oxlint.config.ts` and `oxfmt.config.ts`: custom `rules`, `overrides`, `ignorePatterns`, `settings` and other properties, extra `extends` entries, your own imports and statements, and comments are carried over while the Ultracite parts are regenerated. Before, both files were regenerated from scratch. A config that doesn't parse is now left unchanged with a warning instead of being overwritten.
  
  `ultracite doctor` now fails when a JSON config and a TS config for Oxlint or oxfmt sit side by side, and suggests running `init` to migrate a lone `.oxfmtrc.json`.
- 981ef2f: `ultracite init --linter oxlint` no longer adds `"type": "module"` to `package.json`. That field changes how Node loads every `.js` file in the package, so CommonJS files such as a `next.config.js`, `postcss.config.js` or `jest.config.js` using `module.exports` stopped working after init.
  
  Instead, init writes the Oxlint and oxfmt configs as `oxlint.config.mts` and `oxfmt.config.mts` when the package isn't an ES module package (no `"type"` or `"type": "commonjs"`). A `.mts` file always loads as an ES module, with no `MODULE_TYPELESS_PACKAGE_JSON` warning on every run, and it works under `"type": "commonjs"`. ES module packages (`"type": "module"`) still get `oxlint.config.ts` and `oxfmt.config.ts`.
  
  Re-running init updates an existing config under the name it already has. The one exception is a `.ts` config in a `"type": "commonjs"` package, which Node can't load: init renames it to `.mts` and says so. `ultracite doctor`, linter detection and the stale-config cleanup all recognise the `.mts` names. `doctor` fails a `.ts` config in a CommonJS package, and fails when a `.ts` and an `.mts` config sit side by side.
  
  Requires oxfmt >= 0.59.0, the first release that finds `oxfmt.config.mts` on its own.
- 9a9beb0: `ultracite init` is gentler with `package.json`:
  
  - It keeps the file's key order, indentation and line endings. Before, every write moved `devDependencies` to the top and pushed keys like `private`, `main` and `exports` to the end.
  - It no longer overwrites a `check` or `fix` script the project already has (for example `"check": "tsc --noEmit"`). It prints a warning instead, and it only adds the scripts that are missing. Existing scripts that already run Ultracite with extra flags are left as they are.
  - When switching linters, it only removes the previous linter's packages from `devDependencies`. Packages in `dependencies` and `peerDependencies` stay, such as `prettier` used at runtime or `eslint` as the peer of a published plugin.
  - With `--skip-install`, the final message now says the dependencies were added to `package.json` instead of claiming they were installed.
- c3027a5: Re-running `ultracite init` no longer silently discards changes to an ESLint, Prettier or Stylelint config that builds on Ultracite's:
  
  - `eslint.config.*`: the framework presets it already spreads are kept alongside any newly selected ones, together with your own config objects, imports and a `defineConfig(...)` wrapper. Before, the file was regenerated from the selected frameworks only, dropping earlier presets and every custom rule.
  - `prettier.config.*`: your options, imports and extra plugins are kept. Framework plugins are added, and `prettier-plugin-tailwindcss` stays last.
  - Stylelint: a config that already uses `ultracite/stylelint`, including one in `package.json`, is left as it is.
  
  A config that doesn't use Ultracite's presets is still replaced, but init now prints a warning naming the file (or the `package.json` key) it replaced. A config that doesn't parse is left unchanged with a warning. With the ESLint toolchain, a `"prettier"` or `"stylelint"` key in `package.json` is now handled by these updates (and reported when replaced) instead of being deleted silently during migration.
- 44d6997: `ultracite init` no longer creates directories for agent rule files or agent hook configs (such as `.claude/` or `.cursor/`) before checking that the path stays inside the project. When one of those directories was a symlink to somewhere outside the project, init created the missing directories there before it refused to write the file.
- 33a1ccd: `ultracite init --integrations husky --skip-install` no longer replaces an existing `prepare` script in `package.json`. It adds `husky` to the script, as the installing path already did (for example `"prepare": "svelte-kit sync && husky"`). The Lefthook setup messages now name the config file init actually updates or creates, such as `.lefthook.yaml`, instead of always saying `lefthook.yml`.
- 923667b: `ultracite init` no longer overrides a tsconfig that turns `strictNullChecks` off. It leaves an explicit `"strictNullChecks": false`, whether set in the file or in a config it extends, as it is and prints a warning. It also follows `extends`, whether a relative path or a package such as `@tsconfig/strictest`, so a tsconfig that already inherits `strict` or `strictNullChecks` is no longer given a redundant `"strictNullChecks": true`.
- 199974c: `ultracite init` and `ultracite upgrade` now work in Yarn 2+ monorepos. The root install used to pass Yarn 1's `-W` flag, which Yarn 2+ rejects with "Unsupported option name", whenever the Yarn version wasn't named in `package.json`'s `packageManager` field. That happened with `--pm yarn`, with lockfile-only detection, and always in the second half of `upgrade`, which re-ran the new CLI with a bare `--pm yarn`. Ultracite now tells Yarn 2+ apart from Yarn 1 by `.yarnrc.yml` or the lockfile format. `upgrade` only forwards `--pm` to the newly installed CLI when you passed it.
  
  `ultracite doctor` (and the check at the end of `upgrade`) no longer fails in Yarn Plug'n'Play projects just because it can't find Ultracite or the tools in `node_modules`. It warns that it can't verify them there instead.
- c33158d: Agent hooks set up by `ultracite init --hooks` work in more places and no longer double up.
  
  - **GitHub Copilot:** `.github/hooks/ultracite.json` is now written in the format the Copilot CLI and Copilot cloud agent read: `"version": 1` and a camelCase `postToolUse` event. VS Code reads this format too. The previous file, with a PascalCase `PostToolUse` and no `version`, was only picked up by VS Code. Re-running init moves an existing Ultracite hook to the new format instead of keeping both.
  - **`fix --hook` with Copilot:** the file path is now read from Copilot payloads: `toolArgs.path` from the Copilot CLI (including when `toolArgs` is a JSON string), `tool_input.filePath` from VS Code's edit tools, every file of a `multi_replace_string_in_file` edit, and the file headers of an `apply_patch`. So only the edited files are fixed, not the whole project. These hosts run the hook after every tool, so tools that edit nothing (such as `read_file`, `view` or `bash`) now skip the fix instead of fixing the whole project.
  - **Re-running init no longer adds a second hook** next to one generated by Ultracite 7.8.2 or earlier: `pnpm fix …`, `bun fix …`, `yarn fix …`, or `npm run fix --skip=…`. That older hook is updated in place, so it stops running a whole-project fix after every edit.
  - **A hook is now added** even when the settings file mentions `ultracite` somewhere else, such as a Claude Code permission rule like `Bash(npx ultracite check)`. Only existing hook commands are checked.
  - `fix --hook` now fixes a file at the project root whose name starts with `..`, instead of treating it as outside the project.
  - **Zed:** the `includePackageJsonAutoImports` preference is now set for vtsls, Zed's default TypeScript and JavaScript language server (`lsp.vtsls.settings`), for both TypeScript and JavaScript. It was previously set under `typescript-language-server`, which Zed doesn't use by default.
- dc5e18e: Re-running `ultracite init` now updates the Ultracite rules in `AGENTS.md`, `.claude/CLAUDE.md`, `GEMINI.md` and the other shared rule files in place, instead of appending another full copy.
  
  - Previously a copy was appended whenever the linter, the package manager or the rules text changed. For example, switching from Biome to Oxlint left instructions for both engines side by side. Duplicate copies written by earlier versions are now removed, and your own content before and after the block is kept.
  - Files with CRLF line endings keep them, and are no longer duplicated on every run.
  - The commands in the rules now run the project's installed CLI (`npx ultracite fix`, `yarn ultracite fix`, `pnpm exec ultracite fix`, `bunx ultracite fix`) instead of a dlx runner. For Deno they read `deno run -A npm:ultracite fix`; previously the broken `deno run -A npm: ultracite fix` was written.
  - **Firebender:** rules are now written to `.firebender/rules/ultracite.mdc` with `alwaysApply: true`, where Firebender reads project rules. They were previously written as Markdown into `firebender.json`, which made that file invalid JSON and overwrote an existing Firebender config. A `firebender.json` that still holds only those Markdown rules is reset to `{}`.
- 2ad7704: Fixes for `ultracite fix --claude` and `ultracite fix --codex`:
  
  - On a terminal, the ✓/✗ result for every issue is now kept once a file is done. Previously a file with more issues than the terminal had rows kept only the last screenful of results.
  - In CI logs and other piped output, lint messages are no longer cut off at 80 columns.
  - The prompt is now sent to the agent CLI on stdin (`claude -p`, `codex exec -`) instead of as a command-line argument. On Windows, an npm-installed CLI runs through a `.cmd` shim, which can cut an argument off at its first newline, so the agent received only the prompt's first line and never saw the file or its issues.
  - `--codex` now passes `--skip-git-repo-check`, so it also works in a project that isn't a git repository. Previously `codex exec` refused to run there and every file failed.
- 0b0775e: The Husky pre-commit hook written by `ultracite init --integrations husky` is more robust.
  
  - The hook now runs the project's installed tools (`npx`, `yarn`, `pnpm exec`, `bunx`) instead of `yarn dlx` / `pnpm dlx`. `yarn dlx` does not exist in Yarn 1, so every commit failed with "Ultracite found issues that could not be auto-fixed", and `pnpm dlx` downloaded the latest release instead of the version the project pins. Husky itself is also initialised with the installed binary.
  - Installing Husky now chains `husky` onto an existing `prepare` script (for example SvelteKit's `svelte-kit sync || echo ''`) instead of replacing it. Choosing Husky and lefthook together no longer leaves only one of them in `prepare`.
  - When nothing is staged, the hook no longer exits early, so commands you keep after the Ultracite section still run.
  - Re-running init replaces the Ultracite section of a hook saved with CRLF line endings instead of appending a second one. It also no longer drops the last line of a hook that only mentions "# ultracite" in a comment. Commands after a lint-staged section written by an older version are kept.
- 3862221: `ultracite init --integrations lint-staged` no longer damages or shadows an existing lint-staged config.
  
  - An extension-less `.lintstagedrc` written in YAML (which is how lint-staged reads it) is now edited as YAML. Previously it was overwritten with a JSON file holding only the Ultracite task, deleting the user's own tasks, and single-quoted YAML was silently skipped.
  - YAML configs are edited through the `yaml` Document API, so comments and the rest of the file are kept.
  - TypeScript configs (`.lintstagedrc.ts`, `.mts`, `.cts` and `lint-staged.config.ts`, `.mts`, `.cts`) and the `lint-staged` key of `package.yaml` are now recognised. Previously init created a `.lintstagedrc.json` next to them, and because lint-staged uses only the first config in a directory, the user's config silently stopped running.
  - When a config can't be edited automatically (a function-based entry, a CommonJS module that can't be loaded, a syntax error), init now leaves it untouched and prints the command to add, instead of writing a second config file that would replace it.
  - When both exist, the dedicated config file is updated rather than the `package.json` key, matching the file lint-staged actually uses.
  - A single command already mapped to the same glob is kept alongside `ultracite fix` instead of being replaced.
  - The task now runs the project's installed Ultracite (`npx`, `yarn`, `pnpm exec`, `bunx`) instead of `yarn dlx` / `pnpm dlx`, which don't exist in Yarn 1 or download the latest release instead of the pinned one. Re-running init upgrades a `dlx` command written by an earlier version.
- bffb8dd: Corrected the bundled Ultracite agent skill (`skills/ultracite/SKILL.md`):
  
  - It said Oxlint has `github` and `sonarjs` presets that init includes by default. Neither exists. The GitHub, SonarJS and React Doctor rules live in the `ultracite/oxlint/js-plugins` preset (plus `next/js-plugins` and `tanstack/js-plugins`), next to the `anti-slop` and `shadcn` presets, and all of them are opt-in.
  - The `--js-plugins` init flag is now documented.
  - The skill now tells agents to run the project's installed CLI (`npx`, `pnpm exec`, `yarn`, `bunx`) rather than `pnpx` or `yarn dlx`.
- da2934a: Installing the Ultracite skill from `ultracite init` now works when init runs in a normal terminal.
  
  Init runs `skills add haydenbleasel/ultracite` without a terminal attached. When the `skills` CLI needed to ask which agents to install to, or whether to install into the project or globally, it could not show the prompt:
  
  - In some cases it cancelled the prompt and exited successfully with nothing installed, so init said "Ultracite skill installed." when the skill wasn't there.
  - In others it failed, so the install never happened.
  
  Init now passes `--yes` and names the agents to install for, so `skills` installs without asking. The skill always goes to the shared `.agents/skills` directory, which Codex, Cursor, GitHub Copilot, Gemini CLI, Amp, Cline, OpenCode and other agents read. It also goes to the skills directory of any agent whose project folder exists (for example `.claude`, `.windsurf`, `.codebuddy` or `.roo`, which init creates when you choose those agents).
  
  Init names the agents because otherwise, in a project where `skills` detects no agent, `--yes` would install for every agent it knows. That also created a `.claude/skills` link and a second copy in a top-level `agent/` directory (for the Eve framework). The "install it later" hint still shows the interactive `skills add haydenbleasel/ultracite` command.
- 4941883: `ultracite init` now edits `.pre-commit-config.yaml` and lefthook configs through the `yaml` Document API instead of splicing text, so the result is always valid YAML and comments are kept.
  
  - **pre-commit:** a `repos:` list written flush with its key (`-   repo:`, the style `pre-commit sample-config` generates) or with four-space indentation no longer turns into invalid YAML that breaks every commit. The file's sequence style is kept.
  - **lefthook:** a four-space indented `pre-commit:` block, a compact `jobs:` list, or a column-0 comment inside the block no longer produce invalid YAML or a duplicate `jobs:` key. A hook that uses `commands:` gets a `jobs:` list next to it.
  - **lefthook:** init now finds an existing `.lefthook.yml`, `lefthook.yaml`, `.config/lefthook.yml` (and the other names lefthook reads) and edits it. Previously it created `lefthook.yml`, which lefthook picks first, so the user's own config silently stopped running. A JSON or TOML config is left alone with instructions.
  - **lefthook:** the job's globs are now `*.js`, `*.ts`, and so on. With lefthook's default matcher, the previous `**/*.js` form skipped root-level files such as `package.json` or `index.ts`. Projects that set `glob_matcher: doublestar` get `**/*.js`.
  - **lefthook:** re-running init with a different package manager updates the existing job instead of adding a second one.
  - Both now run the project's installed Ultracite (`npx`, `yarn`, `pnpm exec`, `bunx`) instead of `yarn dlx` / `pnpm dlx`. Re-running init upgrades a hook or job written by an earlier version.
  - `lefthook install` runs the project's installed lefthook, and the `prepare` script is chained onto an existing one (e.g. `svelte-kit sync || echo '' && lefthook install`) instead of replacing it.
- 9c30c15: Raise the `oxlint` peer dependency to `^1.82.0`. The core Oxlint preset configures `no-unmodified-loop-condition` with `checkConditionalExpressions`, an option Oxlint 1.79 to 1.81 reject, so those releases failed with "Failed to parse oxlint configuration file" even though the old `^1.79.0` range allowed them. `ultracite doctor` and your package manager now flag the too-old version instead.
  
  Requires oxlint >= 1.82.0
- 47303f4: The Biome `jest` preset now declares Jest's globals (`describe`, `it`, `test`, `expect`, `jest`, `beforeEach` and the rest of `globals.jest`) for test files. Jest injects them without imports, so `noUndeclaredVariables` from the core preset reported every one of them in idiomatic Jest tests. The ESLint `jest` preset already declared them.
  
  The route-file exemptions in the Biome `remix` and `tanstack` presets (`useFilenamingConvention` off in `routes/`) now cover `.js` and `.jsx` route files as well as `.ts` and `.tsx`.
- 8f236ee: The ESLint core preset now lints `.jsx`, `.tsx`, `.mts` and `.cts` files. Its main block previously matched only `.js`, `.mjs`, `.cjs`, `.ts`, `.json` and `.html`, so ESLint skipped `.mts` and `.cts` files entirely ("File ignored because no matching configuration was supplied"), and `.jsx` and `.tsx` files received only the framework preset's rules. `.tsx` files were also parsed by espree, so any TypeScript syntax in them was a parse error. Every TypeScript extension now uses `@typescript-eslint/parser` with type information, and the core rules apply to all of them.
  
  Type information now comes from the TypeScript project service (`parserOptions.projectService: true`) instead of a fixed `project: "./tsconfig.json"`. Solution-style tsconfigs (`"files": []` plus `references`, as in the Vite templates) and monorepo packages now resolve their own tsconfig, where previously every file failed to parse. A file that no tsconfig includes still has to be added to one; typescript-eslint reports it as "not found by the project service" (see https://typescript-eslint.io/troubleshooting/typed-linting/#i-get-errors-telling-me-was-not-found-by-the-project-service-consider-either-including-it-in-the-tsconfigjson-or-including-it-in-allowdefaultproject).
  
  The JavaScript block no longer matches `**/*.json`. espree cannot parse JSON, so every `package.json` and `tsconfig.json` failed with `Parsing error: Unexpected token :`. The ESLint preset does not lint JSON, matching the Oxlint preset.
- 94722fa: The `eslint.config.mjs` that `ultracite init` writes no longer fails its own lint. Every ESLint preset exported a default named `config`, so `import core from "ultracite/eslint/core"` (and each framework import) tripped `import-x/no-rename-default` twice per preset. Each preset's default export is now named after the identifier the generated config imports it as (`core`, `react`, `tanstack`, …).
- d9803a6: Fix ESLint presets that crashed the whole run or never reached the files they target.
  
  - **TanStack:** `@tanstack/start/no-async-client-component` and `@tanstack/start/no-client-code-in-server-component` need type information and aborted ESLint ("You have used a rule which requires type information") on the first `.jsx` or `.tsx` file. They now run only on TypeScript files. The Query, Router and Start rules also apply to plain `.ts`/`.js` modules, where query and mutation options are usually declared, instead of only to `.jsx` and `.tsx`. `sort-keys` is off, and `no-use-before-define` and `unicorn/filename-case` are off in `routes/` directories, matching the Oxlint TanStack preset (alphabetical option keys break TanStack's type inference, and file routes are mutually recursive and encode the URL in the filename). The Biome TanStack preset already had key sorting off, and its filename rule off in `routes/`.
  - **Qwik:** `qwik/valid-lexical-scope` needs type information and crashed ESLint on `.jsx` files. It now runs only on `.tsx` files.
  - **Jest:** `jest/no-deprecated-functions` threw "Unable to detect Jest version" and crashed ESLint when the `jest` package was not resolvable from the plugin, for example in bun:test projects. The preset now reads the Jest version from the project and falls back to the latest major.
  - **Cypress:** the block used `globals.cypress`, which does not exist in the `globals` package, so `cy`, `Cypress`, `describe` and `it` were reported by `no-undef`. It now uses `eslint-plugin-cypress`'s own globals config. It also matched only `*.cy.js`, and now covers `*.cy.*` for every JS and TS extension plus files under `cypress/`.
  - **Storybook:** the block matched only `*.stories.js` and `*.stories.ts`. It now covers `*.stories.*` and `*.story.*` for every JS and TS extension, including `.tsx` and `.jsx`.
- d6ee272: The ESLint `vue`, `svelte` and `astro` presets now parse their files. They registered only the plugin and its rules, never a parser, so ESLint read every `.vue`, `.svelte` and `.astro` file with espree and reported a parse error (`Unexpected token <`) instead of linting it.
  
  Each preset now starts from its plugin's own base config (`flat/base` in `eslint-plugin-vue`, `eslint-plugin-svelte` and `eslint-plugin-astro`), which registers `vue-eslint-parser`, `svelte-eslint-parser` or `astro-eslint-parser` from the plugin's dependencies, and parses `<script lang="ts">` blocks with `@typescript-eslint/parser`. The Svelte preset also covers `.svelte.js` and `.svelte.ts` rune modules. In Astro files, client-side `<script>` tags are linted without type information, because those in-memory virtual files cannot be type-checked.
- f7599ef: The ESLint core preset no longer re-enables formatting rules that `eslint-config-prettier` turns off. The unicorn rule set was spread after `eslint-config-prettier`, which switched `unicorn/number-literal-case`, `unicorn/template-indent` and `unicorn/empty-brace-spaces` back on. `unicorn/number-literal-case` demands `0xABCD` while Prettier prints `0xabcd`, so `prettier/prettier` and the unicorn rule reported every hex literal and `eslint --fix` could not satisfy both. `eslint-config-prettier` now applies after every plugin, so `unicorn/number-literal-case` and `unicorn/template-indent` are off. `unicorn/empty-brace-spaces` stays on (Prettier prints empty braces as `{}` too), matching the Oxlint preset.
- efa80e8: The ESLint core preset no longer reports the same problem two or three times on TypeScript files, and no longer flags ambient type-only globals.
  
  - `no-undef` and `sonarjs/no-reference-error` are off for `.ts`, `.tsx`, `.mts` and `.cts` files. TypeScript already reports unresolved identifiers, and both rules flagged valid ambient types such as `NodeJS.Timeout` (see the [typescript-eslint FAQ](https://typescript-eslint.io/troubleshooting/faqs/eslint#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors)).
  - The base `class-methods-use-this`, `consistent-return`, `no-unused-private-class-members`, `prefer-destructuring` and `prefer-promise-reject-errors` rules are off for TypeScript files, because their `@typescript-eslint` extension rules are enabled there. The base rules duplicated every report and ignored the extensions' TypeScript-aware options.
  - `unused-imports/no-unused-vars` is off. It is a copy of `no-unused-vars` / `@typescript-eslint/no-unused-vars`, which stay on as in the Oxlint preset, so every unused variable was reported twice. `unused-imports/no-unused-imports` stays on for its autofix.
  - `@typescript-eslint/max-params` is off, matching `max-params` being off in the core presets. It was on with its default limit of 3 parameters for TypeScript files only.
- 9ae95d1: Fix false positives in the ESLint `vue`, `svelte` and `astro` presets that appeared once their files were actually parsed.
  
  - `vue/block-lang` and `svelte/block-lang` rejected every `<script lang="ts">`, because with no options they only allow blocks without a `lang` attribute. They now allow TypeScript scripts, and `less` and `scss` styles, as well as blocks without `lang`.
  - Astro's client-side `<script>` tags are linted as virtual files named `1_1.ts`, `2_1.js` and so on, which `github/filenames-match-regex` reported on every page with a script tag. Filename rules are now off for those virtual files.
  - The Astro preset passes `@typescript-eslint/parser` for the frontmatter explicitly. ESLint's config merge dropped the copy in `eslint-plugin-astro`'s base config, so frontmatter TypeScript parsed only when `@typescript-eslint/parser` happened to resolve from the working directory, and failed with `The keyword 'interface' is reserved` otherwise.
  - `ultracite init` now installs `eslint-plugin-jsx-a11y` for Astro projects using ESLint. The preset enables `eslint-plugin-astro`'s `astro/jsx-a11y/*` rules, which load that package and reported "you need to install eslint-plugin-jsx-a11y" on every `.astro` file when it was missing.
- e88e76d: The Prettier preset now sets `tailwindFunctions` to `clsx`, `cva`, `tw`, `twMerge`, `cn`, `twJoin` and `tv`, so `prettier-plugin-tailwindcss` sorts Tailwind classes passed to those helpers anywhere in a file, for example `const button = cva("p-4 flex")`. Previously only class strings inside `class`/`className` attributes were sorted with Prettier, while the Oxfmt (`sortTailwindcss.functions`) and Biome (`useSortedClasses`) presets already sorted these helpers. See https://github.com/tailwindlabs/prettier-plugin-tailwindcss#sorting-classes-in-function-calls.
- 3a5885e: `github/filenames-match-regex` now accepts file-based routing filenames in the ESLint preset too, and Next.js's special pages in both presets.
  
  - The page-route regex (Oxlint `js-plugins` and now ESLint `core`) allows a leading underscore, so the Next.js pages-router files `_app`, `_document` and `_error`, which cannot be renamed, are no longer reported. Other names in `pages/` (`BadPage.ts`) and camelCase route params (`[postId]`, which `unicorn/filename-case` rejects too) are still reported.
  - The ESLint `core` preset now carries the same route exemptions as the Oxlint `js-plugins` preset (#799, #804). Previously it applied the plain kebab-case regex everywhere and reported SvelteKit's `+page.ts` and `+server.ts`, TanStack Router and React Router files such as `posts.$postId.ts`, and page routes such as `[slug].json.ts` and `[...auth].ts`.
  - The route-directory exemptions (`github/filenames-match-regex` in Oxlint `js-plugins` and ESLint `core`, plus `unicorn/filename-case` and `no-use-before-define` in the Oxlint and ESLint `tanstack` presets) now cover `.js` and `.jsx` route files as well as `.ts` and `.tsx`.
- ad2adb0: The Stylelint preset now handles Tailwind CSS v4, SCSS and Less, and skips build output.
  
  - **Tailwind CSS v4:** `@theme`, `@utility`, `@variant`, `@custom-variant`, `@slot`, `@plugin` and `@config` are allowed by `at-rule-no-unknown`, alongside the Tailwind v3 at-rules and `@source` and `@reference`. `at-rule-prelude-no-invalid` no longer rejects every `@apply` (or the other Tailwind at-rules' preludes). `custom-property-pattern` accepts theme namespace resets (`--color-*: initial`) and sub-properties (`--text-xl--line-height`). `declaration-property-value-no-unknown` and `function-no-unknown` accept `--spacing()`, `--alpha()`, `--value()`, `--modifier()` and `theme()`. `media-query-no-invalid` accepts `theme()` breakpoints, and `nesting-selector-no-missing-scoping-root` allows `&` inside `@custom-variant`, `@variant` and `@utility`. See https://tailwindcss.com/docs/functions-and-directives.
  - **`import-notation`** is now `"string"`. `stylelint-config-standard`'s `"url"` autofix rewrote `@import "tailwindcss"` to `@import url("tailwindcss")`.
  - **SCSS and Less:** `.scss` files are parsed with `postcss-scss` and `.less` files with `postcss-less`. Previously every SCSS and Less file failed with `CssSyntaxError` (for example on `//` comments or mixin calls). The CSS-only rules that cannot understand preprocessor syntax (unknown at-rules such as `@use`, `@include` and `@mixin`, `$variable` and `@variable` values, Sass and Less built-in functions, `//` comments) are relaxed for those files. `ultracite init` now installs `postcss-scss` and `postcss-less` with the ESLint toolchain.
  - **`.sass`:** the indented Sass syntax has no maintained PostCSS parser, so `ultracite check` and `ultracite fix` no longer pass `.sass` files to Stylelint, where every one failed to parse.
  - **Ignores:** `ignoreFiles` now uses the shared ignore list (`dist`, `build`, `.next`, `coverage`, `storybook-static` and so on). Stylelint does not read `.gitignore`, so it previously linted generated CSS.
  - **Prettier:** `prettier/prettier` is now enabled. The preset loaded `stylelint-prettier` but never turned its rule on.
  - `ultracite check` and `ultracite fix` now escape glob characters in directory arguments before passing them to Stylelint. A directory such as `app/(marketing)` previously matched no files.
- 89989df: Test-file overrides in every preset now match `.mts`, `.cts`, `.mjs` and `.cjs` test files as well as `.ts`, `.tsx`, `.js` and `.jsx`. The globs were `**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx}` and `**/__tests__/**/*.{ts,tsx,js,jsx}`, so a `sum.test.mts` file got none of the test-file relaxations and none of the Jest or Vitest rules. For example, `test.only` in a `.test.mts` file was not reported by `vitest/no-focused-tests` or `jest/no-focused-tests`. This covers the Oxlint `core`, `js-plugins`, `jest` and `vitest` presets, the Biome `core` preset, and the ESLint `core`, `jest` and `vitest` presets.
- 4d28cf9: The Oxlint `vue` preset now lists every non-nursery Vue rule Oxlint implements, like the other framework presets. It previously enabled 18 of them. Among the 27 newly enabled rules are `vue/valid-define-props`, `vue/valid-define-emits`, `vue/no-export-in-script-setup`, `vue/no-lifecycle-after-await`, `vue/no-arrow-functions-in-watch`, `vue/no-side-effects-in-computed-properties`, `vue/require-typed-ref`, `vue/define-props-destructuring` and the `vue/no-deprecated-*` rules. `vue/max-props` is off in both the Oxlint and ESLint presets. In Oxlint its default allows a single prop per component; in ESLint it does nothing without options, and it's off there to match.
  
  The Oxlint `vitest` preset now enables `vitest/consistent-test-it`, the one Vitest rule it was missing (the ESLint preset already had it).
  
  Vue files whose names Nuxt and file-based Vue Router require (`pages/**`, `layouts/**`, `error.vue` and `app.vue`) are exempt from `useVueMultiWordComponentNames` in the Biome preset and from `vue/multi-word-component-names` in the ESLint preset. Previously `pages/index.vue`, `layouts/default.vue` and `error.vue` were always reported.

## 7.12.1

### Patch Changes

- 00dd547: Agent hooks now fix only the file the agent edited. The generated hook command passes a new `--hook` flag, and `ultracite fix --hook` reads the agent's payload from stdin: Claude Code and CodeBuddy (`tool_input.file_path`), Cursor (`file_path`) and Windsurf (`tool_info.file_path`). A file outside the project, one that no longer exists, or one the project's linters do not handle is skipped. A payload with no readable file path keeps the previous whole-project run. Re-running `ultracite init` rewrites a hook from an earlier init to the new command, including one generated before this change or for a different package manager or linter.
- 300a814: Update `@biomejs/biome` to 2.5.14. Releases 2.5.13 and 2.5.14 add only nursery rules (14 of them, including `noReturnInFinally`, `noSvelteAtHtmlTags` and `useValidTestTitle`), with no stable-group additions, removals or promotions. The Biome presets deliberately leave nursery rules off, so they are unchanged.
- b8b183b: Update dependencies (`@clack/prompts` 1.8, `empathic` 2.1, `magicast`, `nypm`, `string-width` 8.3, `yaml` and `zod` 4.6).
- b59b8aa: Update oxfmt to 0.70.0 and re-target the markdown `:::` fence patch. Releases 0.68 through 0.70 change no options; they fix suppression-comment handling, comment placement around operators and `as`/`satisfies`, and several YAML and CSS edge cases. oxfmt 0.69 also ships a native markdown formatter, but `.md` files still go through the Prettier-based path, so the fence patch still applies.
- 548c8b0: Update oxlint to 1.85.0. Releases 1.83 through 1.85 add and remove no rules and change no options, so the presets are unchanged. Note that `jest/prefer-strict-equal`, `vitest/prefer-strict-equal`, `vitest/prefer-to-be-truthy` and `vitest/prefer-to-be-falsy` now offer suggestions instead of fixes, so `ultracite fix` reports them rather than rewriting them. `unicorn/consistent-function-scoping` also now catches functions that only capture variables from an outer ancestor scope.
- 0bc6cd6: Update the ESLint family: `eslint` 10.11, `eslint-plugin-unicorn` 76, `@typescript-eslint/*` 8.70.1, `eslint-plugin-jsdoc` 64.5, `eslint-plugin-astro` 3.2, `eslint-plugin-n` 18.4, `eslint-plugin-vue` 10.11.1, `@tanstack/eslint-plugin-query` 5.104, `@next/eslint-plugin-next` 16.3.6, `@darraghor/eslint-plugin-nestjs-typed` 7.5.6, `eslint-plugin-qwik` 1.20.1, `eslint-plugin-html` 8.2.1 and `eslint-plugin-react-doctor` / `oxlint-plugin-react-doctor` 0.9.14.
  
  The ESLint core preset picks up unicorn's ten new JavaScript rules automatically: `no-async-iterator-callback`, `no-unused-builtin-method-return` (which replaces the now-deprecated `no-unused-array-method-return`), `no-unused-iterator-helper`, `no-useless-set-construction`, `no-using-resource-escape`, `prefer-combined-guards`, `prefer-iterator-zip`, `prefer-json-import`, `prefer-temporal-conversion` and `prefer-uint8array-hex`. The CSS-only unicorn rules added in v75 stay off for JavaScript files. unicorn 76 makes `no-immediate-mutation` skip conditional mutations and `no-break-in-nested-loop` skip `continue` by default; the preset keeps those defaults because oxlint's `no-immediate-mutation` behaves the same way and checking `continue` would contradict `prefer-continue`.
- 0bcb2c6: Update `prettier-plugin-astro` to 1.1.0 (the version `ultracite init` installs for Astro projects with Prettier) and refresh the transitive Prettier lock to 3.9.9. Prettier 3.9.7 through 3.9.9 are formatting fixes with no option changes, so the Prettier preset is unchanged. prettier-plugin-astro 1.1 makes `astroAllowShorthand` tri-state. When it is unset, which is how Ultracite's generated config leaves it, attributes now stay as written instead of `{value}` being expanded to `value={value}`. Set `astroAllowShorthand: false` in your Prettier config to keep the 1.0 behaviour.
- 8b39375: Update `@shadcn/lint` to 0.2.0 (the version `ultracite init` installs for the opt-in `ultracite/oxlint/shadcn` preset). The release adds Vue and Svelte support and fixes theme, barrel and class-site discovery; the rules and their options are unchanged, so the preset is too. Under Oxlint the plugin reads only the `<script>` blocks of `.vue` and `.svelte` files, not their templates.
- 0bc6cd6: Update `eslint-plugin-sonarjs` to 4.2.1. The ESLint preset adopts its 16 new rules automatically (Vue, Cypress, Playwright, Testing Library, Vitest, Lodash, jQuery and Axios checks). The `ultracite/oxlint/js-plugins` preset now enables every sonarjs rule that does not need type information, adding 35 rules. These include the 15 new non-type-aware rules and nine test rules that older versions of oxlint's JS plugin bridge could not load. sonarjs 4.2.1 also raised the `no-nested-functions` default threshold from 4 to 5; both presets pin `threshold: 4` to keep the previous strictness.

## 7.12.0

### Minor Changes

- 1f427d7: Add an opt-in `ultracite/oxlint/shadcn` preset for [`@shadcn/lint`](https://github.com/shadcn-ui/lint), shadcn's agent-first linter for Tailwind v4 design systems. All six rules (`no-restyle`, `no-raw-colors`, `no-arbitrary-values`, `no-inline-styles`, `no-unknown-classes`, `require-static-classes`) run at `error` with the upstream `allow: ["layout"]` policy, and the component-authoring rules are relaxed inside `**/components/ui/**`. Enable it with `ultracite init --linter oxlint --js-plugins @shadcn/lint`, or extend it alongside `ultracite/oxlint/core` after installing `@shadcn/lint`.

### Patch Changes

- 600e991: Accept file-based page route filenames in `github/filenames-match-regex`. Files under `pages/` (Astro, Next.js pages router) now match a bracket-aware pattern, so dynamic, rest and optional parameters such as `[slug].astro`, `[...slug].ts` and `[[...slug]].tsx` pass while non-route names like `BadPage.ts` are still rejected.
- 66f97bb: Allow top-level `return` in Astro frontmatter. The core preset now turns off `unicorn/prefer-module` for `**/*.astro` files (the rule cannot be configured to allow only `return`), and keeps `require()`, `module.exports`, `__dirname` and `__filename` flagged there via `import/no-commonjs` and `no-restricted-globals`.
## 7.11.1

### Patch Changes

- 24b2797: Update oxfmt to 0.67.0 and re-target the markdown `:::` fence patch to the new dist chunk. The release changes no options; it fixes CSS/SCSS/Less comment preservation and a few JSDoc-cast edge cases in member chains.
- 24b2797: Update oxlint to 1.82.0. The release adds and removes no rules, so the presets are unchanged apart from one new option: `no-unmodified-loop-condition` now runs with `checkConditionalExpressions: true` in the oxlint and ESLint core presets, so each branch of a ternary in a loop condition must be modified inside the loop rather than only the expression as a whole.
- 24b2797: Update the ESLint family: `@angular-eslint/eslint-plugin` 22.5, `@typescript-eslint/*` 8.70, `eslint-plugin-solid` 0.18, `eslint-plugin-vue` 10.11, `eslint-plugin-jsdoc` 64.3.8, `eslint-plugin-cypress` 7.0.2, `@darraghor/eslint-plugin-nestjs-typed` 7.5.2 and `prettier-plugin-astro` 1.0. The dynamic presets pick up the seven new rules automatically: `@typescript-eslint/no-generated-empty-object-type`, `@angular-eslint/reactive-context-must-read-signal`, `vue/no-shadow-native-events`, and Solid's `no-boolean-enumerated-attribute`, `no-store-mutation-outside-setter`, `no-unused-signal` and `no-write-in-pure-computation`. Note that `prettier-plugin-astro` 1.0 is a rewrite on the Astro 7 Rust compiler (Node 22.12+); expect whitespace diffs on first run and mirror any custom `compressHTML` via its new `astroCompressHTML` option.
- 24b2797: Refresh the stylelint lock to 17.15.0 and enable its new `selector-no-unmatchable` rule, which flags selectors that can never match (for example `label:checked`, `::before:first-child` or `:is(::before)`).
- a71dda4: Stop sorting object keys across the whole TanStack presets, not just route files. TanStack Query mutation options are order-sensitive too: TypeScript infers the `onMutate` context from context-sensitive callbacks in source order, so moving `onError`/`onSettled` above `onMutate` turns the context into `{}` and `ultracite fix` broke type-correct code (`TS2339: Property '...' does not exist on type '{}'`). Mutation and query options live anywhere (hooks, components, colocated files), so the route-file exemption could not cover them. `ultracite/oxlint/tanstack` now sets `sort-keys` to `off` and `ultracite/biome/tanstack` now sets `useSortedKeys` to `off` for all files.
- a9db61c: Disable `github/filenames-match-regex` for file-based route directories (`**/routes/**`) in the oxlint js-plugins preset, matching the existing `unicorn/filename-case` exemption in the TanStack preset. TanStack Router filenames such as `__root.tsx`, `$.tsx`, and `posts.$postId.tsx` no longer fail the GitHub filename rule. Resolves #799.
## 7.11.0

### Minor Changes

- d5d241f: Add `ultracite upgrade`, and make version drift between Ultracite and its linter visible instead of a crash. Bumping `ultracite` without bumping the linter fails on the next `check`/`fix` with Biome's `Found an unknown key` error (and the equivalent for ESLint and Oxlint), because each release enables rules from a specific linter version.
  
  - `ultracite upgrade` installs the latest `ultracite`, prints a release-notes link for the versions you crossed, then hands off to the freshly installed CLI to reinstall your toolchain at the versions that release was verified with: Biome; ESLint, Prettier, Stylelint and the plugins the preset imports; or Oxlint and Oxfmt. Optional extras already in your `package.json` (framework plugins, Oxlint JS plugins, `oxlint-tsgolint`) are bumped as well. Config files are never rewritten, and the run ends with the same diagnostics as `doctor`.
  - `ultracite doctor` now checks the installed Biome, ESLint, Prettier, Stylelint, Oxlint and Oxfmt versions against the range this release supports. Too old fails the check and points at `ultracite upgrade`; newer than the verified range only warns.
  - The supported ranges are declared as optional peer dependencies so package managers warn when they drift: `@biomejs/biome ^2.5.0`, `eslint ^10.0.0`, `prettier ^3.0.0`, `stylelint ^17.0.0`, `oxlint ^1.79.0`, `oxfmt >=0.40.0`. `ultracite init` now installs Prettier and Stylelint from those ranges instead of `latest`.
  
  Requires Biome >= 2.5.0, ESLint >= 10.0.0, Prettier >= 3.0.0, Stylelint >= 17.0.0, Oxlint >= 1.79.0 and Oxfmt >= 0.40.0.

### Patch Changes

- 27d06f2: Update dependencies (`@clack/prompts`, `semver`, `zod`, ESLint plugins).
- d322691: Default `ultracite init` to Oxlint + Oxfmt when `--linter` is omitted in quiet or non-interactive mode
- c677cf5: Recommend Oxlint + Oxfmt in the `ultracite init` linter prompt and list it first
- c5be848: Disable `no-use-before-define` in TanStack Router route files for the oxlint tanstack preset. File routes are mutually recursive (`Route` references the component, and the component calls `Route.useParams()`), so no declaration order could satisfy the rule.
## 7.10.8

### Patch Changes

- 2a43fdd: Turn off `unicorn/prefer-reflect-apply` in the `ultracite/oxlint/anti-slop` preset. When extended after `ultracite/oxlint/core`, the core rule recommended rewriting `Function#apply()` to `Reflect.apply()`, which anti-slop's `no-reflect-apply` then rejected, leaving no way to satisfy both. Direct-call guidance for `.apply()` still comes from `eslint/prefer-spread` and `eslint/no-useless-call`.
- 03196df: Update `@biomejs/biome` to 2.5.12. Releases 2.5.10 through 2.5.12 only add nursery rules, which the Biome presets exclude, so the presets are unchanged. The releases also carry linter and formatter fixes, including fewer `noUnusedVariables` false positives on merged interfaces, namespaces, and overload type parameters, an unsafe-by-default fix for `noThisInStatic`, and a large batch of Astro expression parsing fixes.
- 031b867: Update oxfmt to 0.66.0. The 0.65 and 0.66 releases are formatter fixes only, mainly around comment placement between a statement head and its body, suppressed statements (decorators, typecast parens, semicolons), custom side-effect groups in `sortImports`, CommonMark list interruption in JSDoc, and trailing whitespace in YAML block scalars. The `:::` container-directive fence patch is re-targeted to the new markdown bundle; the patched code itself is unchanged.
- 54affee: Update oxlint to 1.81.0. The 1.80 and 1.81 releases add no rules and remove none, so the presets are unchanged and the peer range stays at ^1.79.0. Notable fixes carried in: `no-use-before-define` now runs on JS and JSX files, `object-shorthand` preserves `__proto__` semantics, `unicorn/prefer-math-min-max` no longer applies an unsafe autofix, and JS plugin diagnostics with invalid or reversed locations are clamped instead of crashing.
- 0b058d1: Fix `ultracite fix --codex` failing on recent Codex CLI releases. The Codex adapter invoked `codex exec --full-auto`, a flag Codex has since removed, so every attempt failed at argument parsing. It now runs `codex exec --sandbox workspace-write`, the equivalent non-interactive, workspace-scoped mode, which is also accepted by older Codex versions. Resolves #794.
- e2346bb: Update the ESLint family to latest: eslint 10.9.1, typescript-eslint 8.69.0, eslint-plugin-unicorn 74, eslint-plugin-solid 0.17, eslint-plugin-jsdoc 64.3.5, eslint-plugin-react-doctor and oxlint-plugin-react-doctor 0.9.13, globals 17.12, and the angular, nestjs-typed, next, tanstack-query, cypress, html, jest and storybook plugins. The dynamic presets pick up the new rules automatically: the solid preset gains the eleven rules added in eslint-plugin-solid 0.16 and 0.17 (`removed-api`, `no-single-arg-create-effect`, `no-accessor-as-prop`, `valid-use-server`, `require-async-server-function`, `no-invalid-server-capture`, `no-browser-globals-in-server-function`, `no-module-scope-reactive-primitive`, `no-restated-default-options`, `prefer-onSettled-for-side-effects`, `prefer-structured-class`), which only report Solid 2.0 issues when `settings.solid.version` is set to 2 and stay silent on Solid 1.x code; the nestjs preset gains `forward-ref-injection-should-use-wrapper-type`, `swagger-file-upload-should-be-documented` and `uploaded-file-should-be-validated`. The curated jsdoc and react-doctor lists are unchanged. No enabled rule was removed or deprecated, and the ESLint/oxlint parity check still passes.
- 7b0456e: `ultracite fix` now runs lint fixes before the formatter: oxlint before oxfmt, and ESLint then Stylelint before Prettier. A fixer can insert unformatted code, such as the braces `curly` adds, the imports `consistent-type-specifier-style` splits, or the font names Stylelint requotes, and running the formatter first left that code unformatted until the next run. Fixer-inserted code is now formatted in the same run. The `--claude` and `--codex` agent passes follow the same order.
  
  `unicorn/no-nested-ternary` is now off in the oxlint and ESLint presets: its fixer adds parentheses that oxfmt and Prettier remove, so the two tools rewrote the file on every run. The core `no-nested-ternary` rule still reports nested ternaries.
- 8ddc078: Enable three rules added in Stylelint 17 in the Stylelint preset: `selector-no-deprecated` and `selector-no-invalid` report selectors that CSS has dropped or that cannot parse, and `relative-selector-nesting-notation` is set to `explicit`, so nested relative selectors are written `& > b` rather than `> b`. The `property-layout-mappings`, `unit-layout-mappings` and `value-keyword-layout-mappings` rules are deliberately left off, since they reject every physical property, unit and keyword and can only autofix with a per-project `languageOptions.directionality` setting. The repo's own Stylelint lock is refreshed from 16.26.1 to 17.14.1, which the config packages already required; `ultracite init` already installs `stylelint@latest` so users are unaffected by the lock change.
- 4609d79: Update the vendored `anti-slop` Oxlint plugin to upstream v0.1.2 (commit `e8c4880`). The rule set is unchanged; this picks up a round of correctness fixes: `no-known-value-widening` now also reports known values passed into local `unknown`-typed type predicates, `no-object-parameters`, `no-unknown-parameters`, `no-unknown-returns` and `no-unknown-type-aliases` resolve scoped and transparent generic aliases (including block-scoped aliases and forward references), `no-unknown-returns` covers `PromiseLike<unknown>`, `no-unsafe-dictionary-type` allows generic constraints such as `T extends Record<string, unknown>`, `no-runtime-typeof` always allows existence probes against `"undefined"`, `no-shape-in-symbol-names` allows static member reads such as Zod's `schema.shape`, and `require-safety-comment-for-type-assertion` rejects empty justifications and gains a `markers` option (default `["SAFETY"]`). Upstream also added a separate opt-in `anti-slop-effect` plugin for Effect projects, which is not vendored.
## 7.10.7

### Patch Changes

- 15f7ae0: Add support for the Aube package manager: `ultracite init --pm aube` is now accepted and projects with an `aube-lock.yaml` lockfile are detected automatically
- 1afc8fe: Re-declare selected Oxlint JS plugins on the root config so dependency analyzers see them. `ultracite init --linter oxlint --js-plugins ...` now generates `const jsPlugins = selectJsPlugins([...])` and adds `jsPlugins: jsPlugins.jsPlugins` to the root config (also when the full `ultracite/oxlint/js-plugins` preset is extended). Knip only resolves `jsPlugins` from the root Oxlint config and never walks `extends`, so `eslint-plugin-github`, `eslint-plugin-sonarjs`, and `oxlint-plugin-react-doctor` were reported as unused devDependencies. Oxlint dedupes the plugin between the root and the extended preset, so linting is unchanged.

  Also fix `ultracite update` dropping the `js-plugins` preset from `extends` when the config used the documented `import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins"` form: the import parser only matched bare default imports. The regenerated full-preset config keeps `settings: jsPluginSettings` on the root as well.

- 20b06bf: Ignore `.alchemy` across all linters and formatters. Alchemy (alchemy.run) writes local state and generated bindings to a `.alchemy` directory. It is now part of the shared ignore patterns synced into Biome's `files.includes` and imported by oxlint, oxfmt, and ESLint, and the Stylelint preset ignores it via `ignoreFiles`. Prettier needs no change: it already respects `.gitignore`/`.prettierignore`.
- 6e9286c: Run `lefthook install` during `ultracite init` through the same spawn adapter as every other tool invocation instead of `execSync`, so it no longer goes through a shell and gets the same Windows command resolution as `husky`, the linters, and editor extension installs.
- 8b24f34: Add support for the Nub package manager: `ultracite init --pm nub` is now accepted and projects with a `nub.lock` lockfile are detected automatically (requires nypm ^0.6.9)
- 240cb6b: Install into the workspace root correctly for Nub and Aube monorepos: nypm emits no root selector for them, so `nub add` ran without `-w` and was refused. Ultracite now hands nypm pnpm's flag set for these pnpm-compatible CLIs, producing `nub add --workspace-root --save-dev ultracite`
- 44ecbba: Add Vitest type-test files (`**/*.{test-d,spec-d}.{ts,tsx,js,jsx}`) to the test-file globs so the shared test relaxations and the Vitest rule overrides apply to them, and enable the Vitest plugin's `typecheck` setting in the ESLint preset so `expectTypeOf`/`assertType` count as assertions.
- 7ba6bb8: Package the reusable Ultracite agent skill with the npm distribution.

## 7.10.6

### Patch Changes

- 972b946: Update the oxlint presets for oxlint 1.79: replace the removed `react/react-compiler` rule with the 22 new React Compiler rules in the react preset, add `jsdoc/no-blank-blocks` and `one-var` to the core preset (mirrored in the ESLint presets), and require oxlint ^1.79.0
- 2d5bbdb: Declare the `jsPluginSettings` named export in the `ultracite/oxlint/js-plugins` type declarations, so the documented (and `ultracite init`-generated) `import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins"` type-checks (#773)
- 56aef65: Refresh the toolchain versions that `ultracite init` installs into projects: `@biomejs/biome` 2.5.9, the ESLint plugin family (including eslint-plugin-cypress 7, eslint-plugin-jsdoc 64, eslint-plugin-solid 0.15, and eslint-plugin-unicorn 73 — the dynamic presets adopt their new rules automatically), and `prettier-plugin-svelte` 4.1.1 / `prettier-plugin-tailwindcss` 0.8.1

## 7.10.5

### Patch Changes

- 8df6ad0: Offer the vendored `anti-slop` Oxlint preset during `ultracite init` — it now appears in the JS-plugins prompt when you pick Oxlint, and non-interactive setup accepts it via `--js-plugins anti-slop`. Selecting it adds `ultracite/oxlint/anti-slop` to the generated config's `extends`; since the preset is vendored inside Ultracite, nothing extra is installed.
- cd229e9: Bump the `oxlint-plugin-react-doctor` pin from `^0.7.1` to `^0.9.12`, so `ultracite init` installs the current plugin. All react-doctor rules enabled by the js-plugins presets still exist in 0.9.12, and the ported rules run in curated mode via the settings shipped alongside this release (#771).
- e1ac886: Pin React Doctor's ported rules to their framework-aware "curated" mode (#771). react-doctor 0.9.x rewrote its ported oxc/react-refresh rules — notably `only-export-components` — with a stripped-down default mode: no framework detection, no route-file skipping, and `allowConstantExport` off, so Next.js route-segment exports like `export const dynamic = "force-static"` or `metadata` were flagged as non-component exports in every route file. The ESLint react preset now sets `settings["react-doctor"].portedRuleMode: "curated"`, and generated oxlint configs apply a new `jsPluginSettings` export from `ultracite/oxlint/js-plugins` on the root config (oxlint does not merge `settings` from extended configs, so the setting cannot ride along inside the preset). If you extend the js-plugins preset manually, add `settings: jsPluginSettings` to your root oxlint config.
- c27fe36: Generate oxlint configs that enable a subset of the JS plugins via a new `selectJsPlugins` export from `ultracite/oxlint/js-plugins`, instead of inlining the filtering logic into the generated file. The inlined block contained a `typeof` check that user-side lint presets flagged (`anti-slop/no-runtime-typeof`, #770); the generated config is now a one-line extend, is emitted already formatted (including the previously missing blank line after imports), and re-running `ultracite init` migrates existing configs with the old inlined block automatically.
- 0616523: Update the vendored `anti-slop` Oxlint plugin to upstream commit `446268e`, picking up fixes to `no-object-parameters` and `no-unknown-returns` (respect lexical type binders in alias resolution) and a new `allowInTypeGuards` option on `no-runtime-typeof`. The `ultracite/oxlint/anti-slop` preset enables `allowInTypeGuards`, so `typeof` checks inside type predicate functions (`(x): x is T`) no longer need disable comments — predicates are the named-boundary pattern the rule pushes toward (dmmulroy/anti-slop#10).

## 7.10.4

### Patch Changes

- 417a85a: Add an opt-in `ultracite/oxlint/anti-slop` preset that ships a vendored, self-contained build of the [anti-slop](https://github.com/dmmulroy/anti-slop) Oxlint plugin — fifteen rules that reject low-evidence TypeScript and JavaScript patterns (unjustified type assertions, `unknown` leaking through signatures, `Reflect`-based access, module mocking, and more). Extend it alongside `ultracite/oxlint/core`; nothing extra to install. The preset also turns off two core rules that conflict with anti-slop's widening checks (`typescript/consistent-indexed-object-style` and `unicorn/no-immediate-mutation`) when extended after core.
- 4d3fab8: Move `suspicious/useArraySortCompare` from the Biome core config to the opt-in type-aware config. The rule is in Biome's `types` domain — it type-infers the receiver of every method call before checking the method name, which made `ultracite check` up to ~260x slower on projects with expensive library types (zod, better-auth, Prisma). It now only runs when type-aware linting is explicitly enabled, alongside the other type/project-domain rules. Fixes #768.

## 7.10.3

### Patch Changes

- a1fa9c4: Replace the hand-rolled package `exports` map matching in the config-resolution doctor check with the resolve.exports library, which implements Node's full `PACKAGE_TARGET_RESOLVE` algorithm (wildcard patterns, key-order precedence, conditional exports, and array fallbacks). The manual `node_modules` walk is kept intentionally — it exists to avoid Bun's auto-install cache resolving specifiers the project's own `node_modules` can't.
- 414ea80: Replace the hand-rolled monorepo workspace scan in framework detection with the find-workspaces library. Workspace declarations from package.json (array and yarn-classic object form) and pnpm-workspace.yaml — including negated globs — are now resolved by the library instead of manual pattern collection and globbing, and lerna/bolt monorepos are picked up as well.
- a9a1989: Replace the hand-rolled upward directory walks in `findNearestFile` and `detectLinter` with the empathic library's `find.any`, which checks candidate names in order within each directory before moving to the parent — the same per-directory precedence the previous implementation enforced manually.
- 27b2707: Use magicast to update ESM lint-staged config files during `ultracite init`. The config is now edited as an AST instead of being imported and re-serialized, so comments and function-valued entries elsewhere in the config survive the update, and the user's config code is no longer executed. If the Ultracite glob pattern is already owned by a non-array value, or the config isn't a mergeable object literal (e.g. `defineConfig(...)`), init warns and leaves the file untouched instead of rewriting it. CommonJS configs keep the previous behavior.
- f2529b8: Rewrite the agent-fix progress renderer on top of log-update, cli-truncate, and string-width. log-update now owns the in-place block rewriting that was previously done with manual cursor-up/clear-line escape sequences, and line truncation is measured by display width instead of code units — so lint messages containing emoji or CJK text can no longer overflow the terminal row and corrupt the animated block.
- 277b9d6: Replace the hand-rolled child-process handling in the agent fix runner with execa. The timeout → SIGTERM → grace period → SIGKILL escalation, stderr capture, and spawn-failure handling now use execa's `timeout` and `forceKillAfterDelay` options, which are battle-tested across platforms (including Windows kill semantics the manual implementation didn't cover). Behavior is unchanged: agent runs still time out after 5 minutes, escalate to SIGKILL after a 10-second grace period, and report a capped stderr tail.
- 1614a80: Drop the direct cross-spawn dependency: all synchronous process spawning (linter runs, tool version checks, editor extension installs, skill installs) now goes through a small adapter over execa's sync API, which owns the Windows spawn semantics cross-spawn provided. The adapter preserves the spawnSync result shape (`status`/`signal`/`error`/`stdout`), always disables shell interpretation, and always decodes output as UTF-8. execa was already a dependency for the agent fix runner, so this consolidates on one process-spawning library.
- ac114b4: Replace the glob dependency with fast-glob for the tsconfig.json scan during init. fast-glob was already in the dependency tree via find-workspaces, so this drops glob's transitive dependencies (minipass, path-scurry, etc.) from the install without changing behavior.

## 7.10.2

### Patch Changes

- 1c48c68: Enable Tailwind CSS class sorting (`sortTailwindcss`) in the Oxfmt preset. Classes in `class`/`className` attributes and in `clsx`, `cva`, `tw`, `twMerge`, `cn`, `twJoin`, and `tv` calls are now sorted using the same algorithm as `prettier-plugin-tailwindcss`, matching the behavior of the Prettier preset (which always loads the Tailwind plugin) and the Biome preset's `useSortedClasses` rule. Projects without Tailwind installed are unaffected beyond class strings being sorted against the default theme, and oxfmt versions older than 0.35.0 ignore the option.
- dc78be4: Stop sorting TanStack route option keys in route files. TanStack Router's route option types are order-sensitive (`head`/`component` infer `loaderData` from properties declared before them), so the Biome `useSortedKeys` source action rewrote `createFileRoute` literals into an order that breaks type inference (`loaderData` becomes `never`). The Biome TanStack preset now disables `useSortedKeys` for route files, and the oxlint TanStack preset disables `sort-keys` there so route files aren't caught between it and `react-doctor/tanstack-start-route-property-order`.

## 7.10.1

### Patch Changes

- d018b7f: Fix several agent fix mode (`fix --claude`/`--codex`) issues: runs no longer abort with ENOBUFS when linter JSON output exceeds 1MB, user-supplied format/reporter flags can no longer override the JSON reporter and break parsing, a stuck agent process is force-killed 10 seconds after the timeout instead of hanging forever, and the progress renderer no longer garbles TTY output when file paths and rule names exceed the terminal width.
- d018b7f: Fix Biome config migration leaving the legacy bare `"extends": ["ultracite"]` form in place, which breaks Biome's module resolution since the package has no root export. It's now mapped to `ultracite/biome/core`.
- d018b7f: Fix `ultracite doctor` reporting spurious failures: config checks now walk up parent directories (matching `check`/`fix` and the linters themselves) so monorepo packages inheriting a root config pass, `.oxlintrc.json` is accepted as a valid oxlint config (with a migration suggestion), and Prettier/Stylelint configs declared via `package.json` keys are recognized.
- d018b7f: Fix `ultracite init` corrupting existing Prettier/Stylelint/ESLint configs by writing an ESM module into JSON/YAML/TOML/CJS config files (e.g. `.prettierrc`, `eslint.config.cjs`). Updates now write the default `.mjs` config instead and remove the incompatible file so it can't shadow the new one.
- d018b7f: Fix `ultracite check`/`fix` misrouting space-separated flag values (e.g. `--max-warnings 10`) into the file list, which scrambled the underlying linter invocation and made formatters fail on bogus targets. Positional files listed before a `--` separator are also kept as lint targets instead of being reclassified as passthrough, which could silently widen formatter runs to the whole project.
- d018b7f: Fix Lefthook and pre-commit YAML updates silently doing nothing on common config shapes: the Lefthook job is now inserted correctly when `jobs:` isn't the first key under `pre-commit:` (and no longer matches a `jobs:` key in a different hook), `repos: []` in `.pre-commit-config.yaml` is handled, and shapes that can't be safely edited produce a warning instead of writing the file back unchanged.
- d018b7f: Fix the Husky integration overwriting an existing `.husky/pre-commit` hook: `ultracite init` ran `husky init`, which unconditionally replaces the hook with `npm test`. It now runs plain `husky` to set up the hooks infrastructure without touching the hook file.
- d018b7f: Fix `ultracite init` destroying user files it couldn't parse or merge: unparseable `tsconfig.json` files are no longer replaced with a minimal config, unparseable `.vscode`/`.zed` settings are no longer overwritten wholesale, and lint-staged configs with function-valued entries are left untouched — all now warn and skip instead.
- d018b7f: Fix re-running `ultracite init` on an oxlint setup silently enabling the full js-plugins preset — the previously selected JS plugins are now preserved when no new selection is made. Init also no longer flips an explicit `"type": "commonjs"` in package.json to `"module"`; it warns instead.
- d018b7f: Fix switching linters removing `storybook` from the project's dependencies. It was swept into the removal set as a peer of `eslint-plugin-storybook`, but it's a user-facing tool a project may use independently of linting.
- d018b7f: Fix Stylelint target generation dropping directories with a dot in their name (e.g. `app.web`) and producing non-matching globs from Windows-style backslash paths. Framework detection also handles negated workspace patterns (`!packages/legacy`) again.
- d018b7f: Fix the CLI becoming a silent no-op (exiting 0 without linting anything) when a generic `TEST` environment variable is set, as is common in CI matrices. The internal test guard now uses `ULTRACITE_TEST`.
- 36c7b80: Move @typescript-eslint/utils from dependencies to devDependencies. It was accidentally shipped as a runtime dependency in 7.9.0, pulling eslint and the typescript-eslint packages into every consumer's install (including oxlint-only setups) via npm's automatic peer dependency installation. Nothing in the published package imports it — it only exists to support the workspace-internal rule-parity script.

## 7.10.0

### Minor Changes

- cd0a36c: Add `--claude` and `--codex` flags to `ultracite fix`. After the normal autofix pass, remaining diagnostics are handed to the Claude Code or Codex CLI non-interactively, one agent run per affected file, with a live per-issue spinner that flips to ✓/✗ once the fix is verified by a re-lint. Fixes that don't survive verification are retried (up to 3 attempts per file) with the fresh diagnostics and feedback that the previous approach failed. Works with all three linter modes (Oxlint, Biome, ESLint); exits non-zero if any issues remain, matching the plain `fix` contract.
- e089510: Scope React Doctor's framework-specific rules to per-framework add-on presets (#752)

  The `ultracite/oxlint/js-plugins` preset no longer enables React Doctor's `nextjs-*` and TanStack (`query-*`, `tanstack-start-*`) rules for every consumer. Rules like `nextjs-no-img-element` and `tanstack-start-no-anchor-element` fire on plain `<img>`/`<a>` JSX and recommend framework replacements, which falsely errored in Vite + React and other non-Next/non-TanStack projects.

  Those rules now live in two new add-on presets:

  - `ultracite/oxlint/next/js-plugins`
  - `ultracite/oxlint/tanstack/js-plugins`

  `ultracite init` wires the matching add-on automatically when you select the framework together with `oxlint-plugin-react-doctor`. If you manage `oxlint.config.ts` by hand and use Next.js or TanStack, add the matching add-on preset to `extends` alongside `js-plugins` to keep those rules — or re-run `npx ultracite init`.

  Also fixes re-running `init` on a config that already extends `js-plugins` producing a duplicate `import jsPlugins` declaration.

### Patch Changes

- 3320cd8: Update Biome to 2.5.6. No stable (non-nursery) rules were added, removed, or promoted between 2.5.3 and 2.5.6, so the preset configs are unchanged.
- 477cd6e: Update ESLint to 10.8.0 and all ESLint plugins to their latest versions. Highlights:

  - `eslint-plugin-react-doctor` 0.9.3: the react preset expands from 149 to 417 rules, adopting the upstream `recommended` set (react-router, three.js/r3f, ink, motion, remotion, zustand/valtio/mobx, and more) while excluding rules that duplicate already-enabled `react`, `react-hooks`, and `jsx-a11y` rules. The next preset gains `nextjs-async-dynamic-api-not-awaited` and `nextjs-metadata-url-consistency`; the tanstack preset gains `tanstack-start-missing-scripts`, `query-floating-mutate-async`, and `query-no-mutation-in-effect-as-read`.
  - `eslint-plugin-unicorn` 72: adds `no-missing-local-resource`, `no-multiple-promise-resolver-calls`, `no-shorthand-property-overrides`, `no-transition-all`, `no-unnecessary-string-trim`, `no-useless-re-export`, `prefer-then-catch`, and `require-frontmatter-fields`. CSS-only rules are excluded from the preset since they fail config validation for JS files.
  - `eslint-plugin-sonarjs` 4.2: adds 11 rules including `no-fixed-wait-in-tests`, `parameterized-tests`, `assertions-in-test-cases`, `prefer-native-lodash-alternative`, and `explicit-test-skip`.
  - `typescript-eslint` 8.65: `@typescript-eslint/no-loop-func` and `@typescript-eslint/no-restricted-imports` were deprecated upstream in favor of the base rules, which now apply to TypeScript files.
  - `eslint-plugin-astro` 3: removes `astro/no-omitted-end-tags` and `astro/valid-compile`.
  - `eslint-plugin-svelte` 3.22: adds `no-bind-value-on-checkable-inputs` and `no-conflicting-module-names`; `no-restricted-html-elements` is now off because its schema requires a user-supplied element list.
  - `@angular-eslint/eslint-plugin` 22.1: adds `inject-at-top` and `prefer-service-decorator`.

- b81578b: Fix the useSortedPackageJson action not being executed by turning on assist actions for package.json-like files.
- 9ec454a: Update oxlint to 1.76.0 and oxfmt to 0.61.0. New stable rules added to the presets: `oxc/bad-match-all-arg`, `id-denylist`, `node/exports-style` (core), `react/function-component-definition` with arrow-function components (react), and `vitest/padding-around-test-blocks` (vitest). `node/no-top-level-await` is off — top-level await is idiomatic in ESM, Astro frontmatter, and build scripts — and the ESLint preset's `n/no-top-level-await` is now off to match. No rules were removed or promoted out of nursery.
- ba61c02: Fix generated oxlint.config.ts accessing plugin.name on ExternalPluginEntry without narrowing the string form, which caused a TypeScript error in projects that type-check the config (#753)

## 7.9.4

### Patch Changes

- f480c12: Upgrade Biome to 2.5.3 to fix the LSP scanner deadlock ([#10845](https://github.com/biomejs/biome/issues/10845)) where editors get stuck on "Biome is scanning the project".
- 1d70c40: Fail fast with an actionable message when Biome can't resolve `ultracite/biome/core`. Biome resolves that config out of the project's `node_modules`, so it errors with an opaque "module not found" whenever Ultracite isn't installed there — a state `npx ultracite check` / `bunx ultracite check` hide, because they run the CLI from a temp cache regardless. `check` and `fix` now detect it before invoking Biome and say what's actually wrong, and `doctor` verifies that Ultracite resolves rather than just appearing in `package.json` ([#750](https://github.com/haydenbleasel/ultracite/issues/750)).
- 38d10bc: Move Biome's `noUnknownAttribute` rule out of the core preset and into the `react` preset. The rule only recognises React's JSX attribute names, so projects using Solid, Svelte, Vue, or Qwik were incorrectly flagged for framework-standard attributes such as `class`.
- cf723bd: Add interactive and non-interactive selection for optional Oxlint JS plugins during init.

## 7.9.3

### Patch Changes

- dc6d760: Disable the `n/no-unpublished-import` rule in the ESLint core config. This rule flags imports of packages that aren't listed as published dependencies, but it produces a lot of false positives in practice, so it's now turned off.
- 15ecfba: Fix `ultracite init --linter eslint` installing an unusable toolchain. The generated ESLint config imports `eslint-plugin-storybook` unconditionally (which requires the `storybook` peer) and the generated Stylelint config extends `stylelint-config-standard` / `stylelint-config-idiomatic-order` / `stylelint-prettier`, but none of those packages were installed — so a fresh ESLint setup failed to load with "Cannot find package 'storybook'" or "Could not find stylelint-config-standard". These four packages are now installed with the ESLint linter.
- 2f73a41: Upgrade to oxlint 1.73.0 and oxfmt 0.58.0, and enable the new lint rules they introduce: `no-unreachable-loop`, `unicorn/explicit-timer-delay`, and `unicorn/no-confusing-array-with`.
- 83b2783: Add an `[astro]` formatter mapping (`astro-build.astro-vscode`) to the oxlint VS Code editor settings generated by `ultracite init`, since oxfmt doesn't format `.astro` files.
- d186c53: Move every JS-plugin-based rule set out of the Oxlint core and framework presets and into a single opt-in `ultracite/oxlint/js-plugins` preset. This covers `eslint-plugin-github` and `eslint-plugin-sonarjs` (previously in core) as well as `oxlint-plugin-react-doctor` (previously bundled into the `react`, `next`, and `tanstack` presets). The core, `react`, `next`, and `tanstack` presets now run entirely on Oxlint's native Rust rules, so new setups no longer install those dependencies and no longer pay the slower JS-plugin lint pass. To keep the extra ESLint-parity and React Doctor rules, install `eslint-plugin-github`, `eslint-plugin-sonarjs`, and `oxlint-plugin-react-doctor` and extend `ultracite/oxlint/js-plugins` alongside `core` (and your framework preset).
- 057753e: Add performance benchmarks for `ultracite check` / `ultracite fix` across all three providers (oxlint, biome, eslint). A new CI job builds the PR and its base branch on the same runner, benchmarks them interleaved, and fails on a statistically significant regression (median ratio > 1.25x with Mann-Whitney U p < 0.05) so config changes can't silently slow the linters down again.

## 7.9.2

### Patch Changes

- c335a1f: Add `**/node_modules` and `**/.git` to the shared ignore patterns. oxlint only skips `node_modules` when a `.gitignore` lists it, so in projects without one, `ultracite fix` would lint and autofix files inside `node_modules` — corrupting installed packages (e.g. rewriting `var` enum wrappers in `typescript/lib/typescript.js` to self-referencing `const`, causing "Cannot access 'Comparison' before initialization" when oxlint loads eslint-plugin-sonarjs). Fixes #737.

## 7.9.1

### Patch Changes

- ecd10cc: Disable `sonarjs/no-implicit-dependencies` and `github/no-implicit-buggy-globals` in the oxlint and ESLint presets. Both produce false positives through oxlint's JS plugin bridge: `no-implicit-dependencies` has no dependency-manifest resolution so it flags builtin (`bun:test`) and workspace imports as missing dependencies, and `no-implicit-buggy-globals` misreads module-scoped declarations such as Astro frontmatter as implicit globals.
- c76f59d: Disable `sonarjs/file-name-differ-from-class` in the oxlint and ESLint presets. It fires on any file whose name differs from an exported class, which is noise for the many config and module files that export objects rather than classes.
- 29e30ce: Fold the github and sonarjs rules into the oxlint core preset. The standalone `ultracite/oxlint/github` and `ultracite/oxlint/sonarjs` presets are removed — ultracite ships framework presets, not individual plugins. Their rules now live in `ultracite/oxlint/core`, so every oxlint setup gets eslint-plugin-github and eslint-plugin-sonarjs through oxlint's JS plugin bridge, matching how the ESLint preset already bundles them into core.

  This is a breaking change to generated configs: `ultracite/oxlint/github` and `ultracite/oxlint/sonarjs` no longer exist. Re-run `ultracite init` to regenerate `oxlint.config.ts`.

  Also fixed: nine sonarjs rules (`async-test-assertions`, `hooks-before-test-cases`, `no-duplicate-test-title`, `no-empty-test-title`, `no-floating-point-equality`, `no-forced-browser-interaction`, `no-trivial-assertions`, `prefer-specific-assertions`, `super-linear-regex`) that exist in eslint-plugin-sonarjs but that oxlint's JS plugin bridge does not register. Naming them made oxlint hard-fail config parsing, which broke `ultracite fix`/`check` for oxlint projects using the sonarjs preset. They are omitted from oxlint core (still enabled in the ESLint preset), and a test now runs oxlint against core to catch this class of regression.

  The React Doctor, github, and sonarjs plugins are installed into your project's devDependencies at init (as the ESLint plugins already were), rather than bundled as dependencies of ultracite — oxlint resolves JS plugin specifiers from the project root, so they must be installed there directly.

- 8a4291f: Upgrade to Oxlint 1.72.0 and Oxfmt 0.57.0. Oxfmt 0.57 adds native CSS and GraphQL formatters. The five new non-nursery Oxlint rules from the 1.71/1.72 releases are already covered by the presets (`node/no-sync`, `node/no-mixed-requires`, `unicorn/prefer-number-coercion`, `unicorn/max-nested-calls`, `vue/no-async-in-computed-properties`). The markdown `:::` container-directive fence patch (which keeps `proseWrap: "never"` from folding fences into prose) was regenerated against the 0.57 bundle.

## 7.9.0

### Minor Changes

- aea7fc0: Update Biome to 2.5.2 and enable the newly-stabilized rules. This adds coverage for the rules promoted out of nursery in Biome 2.5.0, including `noShadow`, `noUnnecessaryConditions`, `noUnusedInstantiation` (formerly `noFloatingClasses`), `useArrayFind`, `useDestructuring`, `useGlobalThis`, `useErrorCause`, `noNestedPromises`, GraphQL validation rules, and the recommended Vue/Next.js domain rules.
- 2687cf9: Align the ESLint and Biome presets with the oxlint preset, which is now the benchmark for rule decisions across linters. ESLint: rules that oxlint deliberately disables are now off (`no-console`, `no-continue`, `id-length`, `new-cap`, `max-depth`, `no-implicit-coercion`, `no-underscore-dangle`, `init-declarations`, `n/no-sync`, `promise/always-return`, `promise/catch-or-return`, `import-x/no-commonjs`, `import-x/no-dynamic-require`, `import-x/no-nodejs-modules`, `import-x/unambiguous`, `import-x/no-anonymous-default-export`, `@typescript-eslint/explicit-member-accessibility`, `@typescript-eslint/explicit-module-boundary-types`, `@typescript-eslint/no-require-imports`, and the `unicorn` rules `explicit-length-check`, `max-nested-calls`, `no-process-exit`, `prefer-global-this`, `prefer-string-raw`, `prefer-top-level-await`); `consistent-type-definitions` now enforces `interface` instead of `type`, matching oxlint and Biome; `no-void` allows statement position to coexist with `no-floating-promises`; `import-x/no-named-as-default` is enabled; and `curly` and `no-unexpected-multiline` are re-enabled past `eslint-config-prettier`. Biome: `noAwaitInLoops` and `noIncrementDecrement` are now errors and the `useSortedKeys` assist is on (matching `no-await-in-loop`, `no-plusplus`, and `sort-keys` in the other presets), while `useGlobalThis` is off (matching `unicorn/prefer-global-this`).
- 73c1993: Require ESLint 10 for ESLint setups. The plugin suite upgrade (notably `eslint-plugin-unicorn` 70 and `eslint-plugin-astro` 2) requires ESLint 10, but `ultracite init` still installed `eslint@^9.0.0`, which crashed at config load time. Init now installs `eslint@^10.0.0` and `@eslint/js@^10.0.0`, and the presets are fixed for ESLint 10 compatibility: `settings.react.version` is pinned to `19.0.0` instead of `"detect"` (detection uses an API removed in ESLint 10), `react/jsx-filename-extension` and `react/forward-ref-uses-ref` are disabled (their implementations use removed APIs; the former is already off in the oxlint preset and the latter is covered by `react-doctor/no-react19-deprecated-apis`), the react config re-applies `eslint-config-prettier` so JSX formatting rules stay off (several crash under ESLint 10), and `import-x/no-unused-modules` is disabled (it is a warning-emitting no-op under ESLint 10). Note that some plugins (`eslint-plugin-github`, `eslint-plugin-react`, `eslint-plugin-jsx-a11y`, `eslint-plugin-solid`, `@tanstack/eslint-plugin-start`) have not yet updated their declared peer ranges to include ESLint 10 even though they work at runtime, so strict package managers may report peer dependency warnings.
- 4cfdf3d: Add `eslint-plugin-jsdoc` to the ESLint preset. The oxlint preset already enforces a set of jsdoc rules, but the ESLint preset had no jsdoc coverage at all. The plugin is now installed by `ultracite init` for ESLint setups and enables the same rule selection the oxlint preset enforces (`check-access`, `check-property-names`, `check-tag-names`, `empty-tags`, `implements-on-classes`, `no-defaults`, and the `require-*` description/name/type rules), keeping the two presets in lockstep.
- 0b8fc12: Upgrade the ESLint plugin suite and enable the new rules that ship with it. Notable bumps: `eslint-plugin-unicorn` 64 → 70 (adds a large batch of new correctness and quality rules), `eslint-plugin-astro` 1 → 2 (adds `no-omitted-end-tags`, now requires ESLint 10), `eslint-plugin-sonarjs` 4.0 → 4.1 (adds test-assertion and ReDoS rules like `super-linear-regex`), `eslint-plugin-svelte` 3.19 → 3.20 (adds `no-at-const-tags`), plus `@typescript-eslint`, `eslint-plugin-import-x`, `eslint-plugin-n`, `@vitest/eslint-plugin`, and others. Two Unicorn rules that were renamed are re-mapped in the config (`prefer-dom-node-dataset` → `dom-node-dataset`, `prevent-abbreviations` → `name-replacements`). Two new Unicorn rules are disabled: `prefer-temporal` (since `Temporal` still lacks broad runtime support) and `no-asterisk-prefix-in-documentation-comments` (it fights the conventional JSDoc comment style).
- 4440393: Bring the oxlint preset closer to ESLint parity with two new presets that run ESLint plugins through oxlint's JS plugin support: `ultracite/oxlint/github` (eslint-plugin-github) and `ultracite/oxlint/sonarjs` (eslint-plugin-sonarjs, 187 rules — type-aware rules are excluded since the JS plugin bridge provides no type information, and `no-reference-error` is off because the bridge provides no globals). `ultracite init` now adds both presets to generated oxlint configs and installs the two plugins; existing configs are untouched until the next `init`, and either preset can be dropped from `extends` to opt out (the plugins add roughly 1–3s to a lint run for the JS runtime bridge). Rule decisions mirror the oxlint benchmark in both directions: the ESLint preset now disables `sonarjs/file-header` (it errored on every file), `sonarjs/arrow-function-convention` (fights the formatter), `sonarjs/cyclomatic-complexity`, `sonarjs/max-lines`, `sonarjs/max-lines-per-function`, `sonarjs/nested-control-flow` (duplicates of core rules the preset disables), `sonarjs/shorthand-property-grouping` (conflicts with `sort-keys`), and `github/no-dataset` (conflicts with `unicorn/prefer-dom-node-dataset`), and sets `sonarjs/cognitive-complexity` to 20 to match Biome's `noExcessiveCognitiveComplexity`. Switching linters with `init` no longer removes dependencies that the newly selected linter still needs.
- f7025b1: Extend cross-linter parity to the framework presets and add an automated parity check. The oxlint react preset now explicitly lists all 102 non-nursery react/react-perf/jsx-a11y rules (previously only ~20 were configured, so most a11y and correctness rules silently never ran) and the next preset lists all 21 nextjs rules, with decisions matching the ESLint presets. The revived exhaustiveness test (the `oxlint --rules` markdown output it parsed is empty as of oxlint 1.72, so it was passing vacuously) also caught five newly stabilized rules which are now enabled: `getter-return`, `no-unreachable`, `oxc/branches-sharing-code`, `unicorn/prefer-export-from`, and `unicorn/prefer-single-call`. ESLint preset fixes that fell out of the audit: `no-loss-of-precision` and `no-duplicate-imports` are re-enabled for TypeScript files (their `@typescript-eslint` twins were removed in v8, leaving TS uncovered), `no-duplicate-imports` gets `allowSeparateTypeImports` to match oxlint, the react/vue configs now only re-apply the `react/`-`vue/`-prefixed entries of `eslint-config-prettier` so they can't clobber unrelated rules, the svelte preset keeps the formatting rules disabled that `eslint-plugin-svelte`'s own prettier preset lists, and `astro/semi` is off (Prettier owns formatting). A new `compare-rule-parity` script runs as part of `validate:configs`: it resolves the effective ESLint rule sets with ESLint's own config resolution, normalizes names to oxlint's, and fails on any divergence not recorded in an explicit allowlist — currently just two entries (`sonarjs/no-reference-error`, `unicorn/number-literal-case`), both with documented reasons.
- 223233f: Add [React Doctor](https://www.react.doctor) rules to the ESLint and Oxlint React, Next.js, and TanStack presets. This enables React Doctor's own rules — the "You Might Not Need an Effect" family (`no-fetch-in-effect`, `no-derived-state`, `no-mirror-prop-effect`, etc.) plus its render-performance, hydration, server-component, security, and framework-specific rules — via `eslint-plugin-react-doctor` and the `oxlint-plugin-react-doctor` JS plugin. Rules that React Doctor ports from `eslint-plugin-react`, `eslint-plugin-react-hooks`, and `eslint-plugin-jsx-a11y` are intentionally left off to avoid duplicate diagnostics with the plugins Ultracite already ships.

### Patch Changes

- d247ff2: Migrate stale linter and formatter configuration when switching toolchains during init. Running `ultracite init` now removes config files and dependencies for unselected Biome, ESLint/Prettier/Stylelint, or Oxlint/Oxfmt setups before writing the selected toolchain config.
- e24068b: Sort `package.json` keys when using Biome

## 7.8.4

### Patch Changes

- e4ddd22: Ignore `.yarn` directories by default
- a1d5c06: Configure Oxfmt to never wrap prose (`proseWrap: "never"`)
- df709a4: Ignore `.wrangler` and `.wrangler-dry-run` output directories by default

## 7.8.3

### Patch Changes

- c863d09: Fix automatic editor extension installation during `ultracite init`.

  The whole command line (e.g. `code --install-extension`) was passed to
  `spawnSync` as the executable name, which always failed with `ENOENT` and
  silently fell back to the "install manually" message. The command is now split
  into the binary and its arguments, so the linter extension actually installs
  for VS Code-based editors.

- 6888129: Enable the `eslint/no-await-in-loop` rule as an error in the core Oxlint
  preset.

  Awaiting inside a loop forces each iteration to run sequentially, which can
  lead to serious performance issues when the asynchronous operations could
  otherwise run concurrently. Promoting this rule to an error encourages
  collecting promises and resolving them together (e.g. with `Promise.all`)
  instead of blocking on each one in turn.

- 62a9b5c: Fix the generated Husky pre-commit hook's error handling and section
  replacement.

  The standalone hook script set `set -e` and then tried to capture the
  formatter's exit code, re-stage files, and print a failure message — but a
  non-zero formatter exit terminated the script immediately, so none of that
  ever ran. The script now captures the exit code with `|| FORMAT_EXIT_CODE=$?`
  so files are re-staged and failures are reported with the right exit code.

  Re-running `ultracite init` also deleted everything from the `# ultracite`
  marker to the end of the hook, including commands the user added after the
  ultracite section. The section is now terminated with an explicit
  `# ultracite end` marker and updates replace only the section between the
  markers (legacy sections without an end marker are detected by their closing
  echo line).

- 6608ceb: Make the lint-staged integration idempotent and respect dedicated config
  files.

  `package.json` was always treated as the lint-staged config because the file
  exists in every project, so `ultracite init` wrote the lint-staged config into
  `package.json` even when a dedicated `.lintstagedrc.*` or
  `lint-staged.config.*` file was present — leaving two conflicting configs.
  `package.json` now only counts when it actually has a `lint-staged` key;
  otherwise the dedicated config file is updated (or `.lintstagedrc.json` is
  created).

  Re-running `ultracite init` also appended another `npx ultracite fix` entry on
  every run because the merge concatenates arrays. Updates are now skipped when
  the existing config already references ultracite.

- 4e847f7: Insert `--` before script arguments in npm hook commands.

  The post-edit hook command generated for npm projects was
  `npm run fix --skip=correctness/noUnusedImports`, where npm consumes the
  `--skip` flag itself instead of forwarding it to the script — so agent hooks
  ran a plain `ultracite fix`, including the unused-import removal the flag
  exists to prevent mid-edit. The generated command is now
  `npm run fix -- --skip=correctness/noUnusedImports`, matching the documented
  form.

- ecb0d5b: Scope the Stylelint step of `ultracite check` and `ultracite fix` (ESLint mode)
  to style files.

  Stylelint was previously given the same targets as ESLint and Prettier (or `.`
  when no files were passed), so it tried to parse `.ts`/`.json` files as CSS and
  failed with `CssSyntaxError`. Style files now pass through unchanged, directory
  targets become `**/*.{css,scss,sass,less}` globs, other files are dropped, and
  the step is skipped entirely when no style targets remain.
  `--allow-empty-input` is passed so projects without CSS still succeed.

- 61ea0a1: Fix the project-path write guard's error message and ordering.

  The "Refusing to write through directory outside project" error interpolated
  the `node:path` module instead of the offending file path, printing
  `[object Object]`. It now reports the actual path.

  `writeProjectFile` also created directories (`mkdir -p`) before running the
  path-escape check, so directories could be created outside the project before
  the guard threw. Validation now happens first; the parent-directory check
  resolves the nearest existing ancestor so writes into not-yet-created nested
  directories still work.

## 7.8.2

### Patch Changes

- 30971a8: Enable newly available Oxlint and Stylelint rules in the shared configs.

  For Oxlint, the core preset now enables `eslint/prefer-named-capture-group`,
  `jsdoc/require-yields-description`, `node/callback-return`,
  `typescript/method-signature-style`, and `unicorn/import-style`.

  The Vue preset now enables `vue/component-definition-name-casing`,
  `vue/no-computed-properties-in-data`, `vue/no-deprecated-props-default-this`,
  `vue/no-expose-after-await`, `vue/no-reserved-component-names`,
  `vue/no-shared-component-data`, `vue/no-watch-after-await`,
  `vue/require-prop-type-constructor`, `vue/require-render-return`,
  `vue/require-slots-as-functions`, `vue/return-in-emits-validator`,
  `vue/valid-define-options`, and `vue/valid-next-tick`.

  The Stylelint preset now enables `display-notation` with the `short` option.

## 7.8.1

### Patch Changes

- 8335be7: Build the CLI with `bun build` and a `tsgo` type-check gate instead of tsup.
- f747449: Fix the Oxlint TanStack preset so route files under `routes/` and `app/routes/` are exempt from `unicorn/filename-case`, matching the documented 7.8.0 behavior.
- 092597e: Fix generated `oxlint.config.ts` to be pre-formatted according to oxfmt rules, so `ultracite check` passes immediately after `ultracite init` without requiring a separate format step.
- 81da6e8: Generate agent and editor hook commands through nypm's package-manager script helper.
- 81da6e8: Keep hyphen-prefixed file operands from being forwarded to linters as options.

## 7.8.0

### Minor Changes

- 4e2fea0: Add a dedicated `tanstack` framework preset for Biome, ESLint, and Oxlint. The ESLint preset layers `@tanstack/eslint-plugin-query`, `@tanstack/eslint-plugin-router`, and `@tanstack/eslint-plugin-start`, while the Biome and Oxlint presets relax file-naming conventions for `routes/` directories and the generated `routeTree.gen.ts`. Framework detection now maps `@tanstack/react-query`, `@tanstack/react-router`, and `@tanstack/react-start` to the new `tanstack` preset.

  Two behavior changes for existing consumers: TanStack Query rules now live in the `tanstack` preset instead of `react`, so projects that relied on Query rules must opt into `tanstack`; and TanStack Router projects now resolve to the `tanstack` preset rather than `remix`.

### Patch Changes

- 51a2af0: Recognize `.biome.json` and `.biome.jsonc` as valid Biome config files across the CLI. `detectLinter`, the `doctor` command, and the Biome config resolver now match the dot-prefixed names alongside `biome.json`/`biome.jsonc`, following Biome's [documented configuration file resolution order](https://biomejs.dev/guides/configure-biome/#configuration-file-resolution). Closes #700.
- 14b557c: Harden the generated standalone Husky hook by using `git add -- "$file"` when restaging formatted files. This prevents option-shaped filenames from being interpreted as Git options during the hook.
- baa3dd0: Add `ignorePatterns` to the generated oxlint config at the root level so they are actually applied. Oxlint does not merge `ignorePatterns` through `extends` (see oxc-project/oxc#10223), so patterns set in the core preset were silently ignored. The generated config now sets `ignorePatterns: core.ignorePatterns` at the top level, reusing the patterns from the imported core preset.
- bd27fd4: Add newly supported Oxlint rules from the latest release to the core, React, and Vitest presets:

  - Core: `id-match`, `no-implicit-globals`, `no-implied-eval`, `prefer-arrow-callback`, `prefer-regex-literals`, `import/newline-after-import`, `jsdoc/require-throws-description`, `jsdoc/require-throws-type`, and `jsdoc/require-yields-type`
  - React: `jsx-a11y/control-has-associated-label`, `jsx-a11y/no-interactive-element-to-noninteractive-role`, `jsx-a11y/no-noninteractive-element-interactions`, `jsx-a11y/no-noninteractive-element-to-interactive-role`, `react/no-object-type-as-default-prop`, and `react/no-unstable-nested-components`
  - Vitest: `vitest/padding-around-after-all-blocks`

- 14b557c: Reject symlinked generated config targets before writing project files. CLI config writers now route through a shared project-file write guard that checks for symlinks and project-root escapes before mutating files.
- 14b557c: Validate package-manager names before generating agent and editor hook commands. Hook configuration now only uses supported package-manager prefixes, preventing unsafe values from being persisted into later-executed hook commands.
- 14b557c: Reject unsupported package-manager names during `ultracite init`. Explicit `--pm` values and detected `packageManager` metadata are now runtime-validated against the supported package managers before dependency installation, preventing malicious project metadata from selecting an arbitrary executable.

## 7.7.0

### Minor Changes

- 24b0d27: Wire up the `nestjs` ESLint preset to actually enforce rules. Previously the preset exported an empty `const config = []`, meaning users who imported `ultracite/eslint/nestjs` got nothing. It now layers `@darraghor/eslint-plugin-nestjs-typed` (22 rules covering NestJS conventions, dependency injection correctness, and class-validator/Swagger usage) using the same dynamic-enable pattern as the other framework presets.

  Consumers who already had the empty preset in their config may see new violations on first run.

### Patch Changes

- 161418a: Add missing Biome stable rules to the core config:

  - `suspicious/noDuplicateDependencies` → `"error"` — flags a dependency listed multiple times in the same group, or across `dependencies` and `devDependencies`, in `package.json`.
  - `suspicious/useDeprecatedDate` → `"off"` — GraphQL-only convention requiring a `deletionDate` argument on `@deprecated`; too opinionated for the default preset.

- 9a2b548: Pin `@angular-eslint/eslint-plugin` to `^21.3.1` in `packages/cli/package.json`. Previously declared as `"latest"`, which defeats lockfile reproducibility and means each `bun install` could pull a newer version than what was tested at publish time. The current resolved version (21.3.1) is unchanged.
- 44f6d7f: Align ESLint presets with the oxlint configs (the maintained source of truth). Mostly tightens ESLint where oxlint was stricter; a few documented behavioural exceptions oxlint carries (rule conflicts, bun:test compat) are mirrored back.

  **core** — `eslint.mjs` now enforces `complexity`, `no-unused-private-class-members`, `sort-keys`, `sort-vars`, and full `prefer-destructuring` (object + array). `typescript.mjs` now enforces `no-confusing-void-expression`, `no-misused-promises`, `prefer-readonly`, `strict-boolean-expressions`, and sets `return-await: ["error", "always"]`. `import.mjs` now sets `consistent-type-specifier-style: ["error", "prefer-top-level"]`.

  **next** — added `next-env.d.ts` override that disables `import-x/no-unassigned-import` on the generated file.

  **remix** — added `routeTree.gen.ts` override that disables `unicorn/filename-case` and `unicorn/no-abusive-eslint-disable` on the generated file.

  **react** — disabled `react/jsx-boolean-value`, `react/no-unknown-property`, and `react/only-export-components` to match oxlint.

  **jest** — broadened test globs to `**/*.{test,spec}.{ts,tsx,js,jsx}` + `**/__tests__/**/*.{ts,tsx,js,jsx}` (previously missed `*.spec.*` and `__tests__/`). Disabled `no-empty-function` and `promise/prefer-await-to-then` in test scope. Disabled `jest/require-hook`, `jest/no-conditional-in-test`, `jest/no-hooks`, `jest/prefer-expect-assertions` to mirror oxlint's bun:test/mocking accommodations.

  **vitest** — same test-glob broadening; same `no-empty-function` / `promise/prefer-await-to-then` test-scope disables. Removed the `prefer-importing-vitest-globals` and `prefer-to-have-been-called-times` disables (oxlint enforces these). Added `prefer-lowercase-title: off` and `valid-title: off` to resolve the documented conflict with `prefer-describe-function-title` (#665).

- 63f6a18: Drop the redundant `react-hooks/exhaustive-deps: "error"` override in `config/eslint/react/rules/react-hooks.mjs`. The dynamic-enable pattern already sets every non-deprecated `react-hooks/*` rule to `"error"`, so the override was dead code. No behavior change.
- 5a0ce67: Refresh the misleading header comment in `config/eslint/core/rules/eslint-typescript.mjs`. The disables for the formatting rules (`brace-style`, `comma-dangle`, `indent`, etc.) used to defer to `@typescript-eslint`'s typed equivalents, but those rules were removed in v8. They're now disabled because Prettier/Oxfmt owns formatting. Updated the comment to reflect the actual rationale.
- d681f70: Clean up `config/eslint/core/rules/typescript.mjs`: remove 22 stale overrides that referenced rules no longer present in `@typescript-eslint/eslint-plugin` v8.

  Most were formatting rules moved out to `@stylistic` (`block-spacing`, `brace-style`, `comma-dangle`, `comma-spacing`, `func-call-spacing`, `indent`, `key-spacing`, `keyword-spacing`, `lines-around-comment`, `lines-between-class-members`, `member-delimiter-style`, `no-extra-parens`, `object-curly-spacing`, `padding-line-between-statements`, `quotes`, `semi`, `space-before-blocks`, `space-before-function-paren`, `space-infix-ops`, `type-annotation-spacing`). The remaining two (`no-type-alias`, `sort-type-union-intersection-members`) were removed/deprecated upstream. All were dead no-ops — no behavior change.

## 7.6.5

### Patch Changes

- 3e08c25: Fix `ultracite init` failing with `npm error No workspaces found!` in npm monorepos. When `isMonorepo()` was true, nypm was passed `workspace: true`, which translates to `--workspaces` for npm — that installs in every workspace package and errors when patterns match nothing. We now skip the workspace flag for npm (the default root install is what we want) while preserving the flag for pnpm (`--workspace-root`) and yarn classic (`-W`). Applies to ultracite, husky, lefthook, and lint-staged installs.

## 7.6.4

### Patch Changes

- aba89bb: Add new oxlint 1.63.0 rules:

  - `eslint/logical-assignment-operators` → `"error"` — prefer `||=`, `&&=`, `??=` over their longhand equivalents; aligns with the modern-JS baseline.
  - `eslint/require-unicode-regexp` → `"error"` — require the `u` (or `v`) flag on regex literals for correct Unicode handling.
  - `eslint/no-restricted-properties` → `"off"` — purely a project-specific allowlist; no useful default to enforce.
  - `unicorn/no-negated-condition` → `"error"` — newly split from the eslint version; the unicorn variant additionally covers ternary expressions and complements the existing `eslint/no-negated-condition`.
  - `jsx-a11y/interactive-supports-focus` → `"error"` — interactive elements (click handlers, `role="button"`, etc.) must be keyboard-focusable; matches the rest of the a11y baseline.
  - `vue/return-in-computed-property` → `"error"` — computed properties must return a value; missing `return` silently breaks reactivity.
  - `vue/no-deprecated-model-definition` → `"error"` — flags Vue 2 `model: { ... }` usage; Vue 3 is the supported target.
  - `vitest/prefer-mock-return-shorthand` → `"error"`, `vitest/no-unneeded-async-expect-function` → `"error"`, `vitest/prefer-to-have-been-called-times` → `"error"`, `vitest/prefer-snapshot-hint` → `"error"` — newly split out from the jest plugin; mirrors the existing jest config which has all four enabled.
  - `vitest/require-hook` → `"off"` — newly split out from jest; disabled to mirror jest config (bun:test `mock.module()` must be called at top level).

- 522155e: Set `typescript/return-await` to `["error", "always"]` to resolve a circular conflict between `eslint/require-await`, `typescript/promise-function-async`, and `typescript/return-await` on Promise-returning functions outside try/catch. With the default `in-try-catch` mode, autofixers chase each other: `promise-function-async` adds `async`, `require-await` then demands an `await`, and `return-await` removes any `return await` outside a try/catch — leaving no resolvable state. The `"always"` mode keeps `return await` everywhere, breaking the cycle while preserving consistent stack traces.

## 7.6.3

### Patch Changes

- f584d93: Disable `unicorn/number-literal-case` due to [oxc-project/oxc#21949](https://github.com/oxc-project/oxc/issues/21949).
- ef5c3ae: Fix `ultracite check` and `ultracite fix` short-circuiting after the formatter step. Previously, when the formatter (oxfmt or Prettier) exited non-zero, the linter (oxlint, ESLint, Stylelint) was never invoked, hiding lint errors until formatting was clean. The commands now run every step, accumulate failures, and exit with the first failing tool's status. Fixes [#690](https://github.com/haydenbleasel/ultracite/issues/690).
- 3ecb159: Fix the generated `oxfmt.config.ts` template, which used `extends: [ultracite]` — a key oxfmt does not recognize, so the preset was silently dropped and built-in options like `sortImports` never took effect. The template now spreads the preset (`...ultracite`) so its options are actually applied. Fixes [#689](https://github.com/haydenbleasel/ultracite/issues/689).
- 5a18ec8: Add new oxlint 1.61.0 and 1.62.0 rules:

  - `eslint/func-name-matching` → `"error"` — function names should match the variable they're assigned to; matches the project's strict baseline.
  - `eslint/no-underscore-dangle` → `"off"` — common patterns like `_id` (Mongo) and `_internal` make this rule too noisy in practice.
  - `typescript/explicit-member-accessibility` → `"off"` — forcing `public`/`private` on every class member is verbose and not idiomatic in modern TS.
  - `jest/prefer-expect-assertions` → `"off"` and `vitest/prefer-expect-assertions` → `"off"` — requiring `expect.assertions(n)` in every test is too strict for general use; not all tests need explicit assertion counts.
  - `vitest/max-expects` → `"error"` and `vitest/max-nested-describe` → `"error"` — newly split out from the jest plugin; mirrors the existing jest config which has both enabled.
  - `vitest/no-conditional-in-test` → `"off"` — newly split out from jest; disabled to mirror jest config (mock factories use conditionals for path-based routing).
  - `vitest/no-hooks` → `"off"` — newly split out from jest; disabled to mirror jest config (bun:test uses `beforeEach` for `mock.restore()`).
  - `react/forbid-component-props` → `"off"` — parity with the ESLint config, which already disables this rule.

## 7.6.2

### Patch Changes

- 5be860c: Automatically detect frameworks during the `init` process.
- 10d9e95: Support `-v` as a short alias for `--version` on the CLI (previously only `-V` worked).
- 8ff1b96: Fix `update` command not migrating legacy `ultracite/<name>` extends entries to `ultracite/biome/<name>` (e.g. `ultracite/core`, `ultracite/react`, `ultracite/type-aware`, etc.).
- 5e055ce: Ignore Cloudflare Workers' generated `worker-configuration.d.ts` (produced by `wrangler types`), matching the existing handling of `next-env.d.ts`.
- 9cc7416: Add a `universal` editor target that creates `.vscode/settings.json` for every VS Code-based editor (VS Code, Cursor, Windsurf, CodeBuddy, Antigravity, IBM Bob, Kiro, Trae, Void) with a single selection. The `init` prompt now offers a "Universal" option, and `--editors universal` works as an alias on the CLI.

## 7.6.1

### Patch Changes

- 2fbded9: Disable the `typescript/prefer-readonly-parameter-types` Oxlint rule. While the rule is useful for user-authored types, it fires on virtually every parameter that touches a third-party type (Express `Request`/`Response`, React events, Node `Buffer`, ORM models, DOM APIs) because those types aren't deeply readonly internally — leaving users with unfixable violations. Matches the existing ESLint config, which already has this rule off.
- 617affd: Fix `dist/`, `.next/`, `**/*.gen.*`, and other strong-negation (`!!`) ignore globs being dropped when a consumer's `biome.jsonc` extends `ultracite/biome/core` and also defines its own `files.includes`. The globs moved into `config/shared/ignores.jsonc` in 7.5.9 were transitively extended through `biome/core`, and Biome's extend merge doesn't carry `files.includes` through a two-level chain when the middle config lacks its own entry. The patterns are now inlined directly in `biome/core`'s `files.includes` (still generated from `config/shared/ignores.mjs`), matching the pre-7.5.9 behavior.
- d681e08: Remove the nonexistent `import-x/enforce-node-protocol-usage` rule from the ESLint core config, which caused ESLint 9 to throw `Could not find "enforce-node-protocol-usage" in plugin "import-x"`. Node protocol enforcement is already covered by `unicorn/prefer-node-protocol`.

## 7.6.0

### Minor Changes

- 67227c9: Enable additional Biome rules across core and framework presets. Core gets `noUselessCatchBinding`, `noUselessUndefined`, `useConsistentArrowReturn`, `noUnusedExpressions`, and CSS `noEmptySource` (with `useMaxParams` and `noJsxLiterals` turned off); Next.js adds `noNextAsyncClientComponent`; Qwik adds `useQwikMethodUsage` and `useQwikValidLexicalScope`; React adds `noReactForwardRef`; Vue adds `noVueDataObjectDeclaration`, `noVueDuplicateKeys`, `noVueReservedKeys`, `noVueReservedProps`, and `noVueSetupPropsReactivityLoss`.
- f506624: Enable newly-available rules from oxlint 1.160.0. Core: `typescript/no-unnecessary-qualifier`, `typescript/no-unnecessary-type-parameters`, `typescript/no-useless-default-assignment`, `typescript/prefer-readonly-parameter-types`, `typescript/strict-void-return`, `unicorn/consistent-template-literal-escape`. Jest: `jest/prefer-ending-with-an-expect`, `jest/prefer-importing-jest-globals`, `jest/valid-expect-in-promise`. Vitest: `vitest/valid-expect-in-promise`.

### Patch Changes

- a684c4a: Fix Tanstack Query ESLint plugin import
- 4983eaa: Skip the init skill-install prompt when the Ultracite skill is already installed in the current project or globally.

## 7.5.9

### Patch Changes

- 77e9b41: Consolidate build-output, framework-generated, and lockfile ignore patterns (`**/dist`, `**/.next`, `**/.turbo`, `**/*.gen.*`, `bun.lock`, `pnpm-lock.yaml`, etc.) into a single canonical list at `config/shared/ignores.mjs`. A generated `config/shared/ignores.jsonc` is provided for Biome's `extends`, and the same module is imported directly by oxlint, oxfmt, and ESLint so every tool ignores the same paths.
- 73fc21c: Throw a descriptive error when `package.json` contains invalid JSON instead of surfacing a raw `SyntaxError` from `updatePackageJson`. Detect and report when a linter subprocess is terminated by a signal in `run-command`. Route `tsconfig` update warnings through `@clack/prompts`' `log.warn` for consistent CLI output, and silently return when no `tsconfig.json` files are found.
- 63f7426: Migrate remaining json parsing to jsonc-parser
- aa199d1: fix conflicting prefer-describe-function-title / valid-title rules in vitest
- 402908e: Replace custom yaml parser with dependency
- 3dbfe5c: Validate framework name to prevent injection
- a2cdc0f: Warn if the file looks like it has ultracite config but we couldn't parse it
- 95718bb: Use cross-spawn for cross-platform spawn compatibility
- d09174b: Ignore `.open-next` in the Biome and ESLint core presets.
- 71aeca4: Remove remaining execSync calls
- e81a604: Add zod for safer json parsing

## 7.5.8

### Patch Changes

- c35a1b3: Speed up the `doctor` command by running diagnostic checks synchronously with `readFileSync`/`existsSync` in a single pass instead of awaiting each check behind its own spinner, removing the per-check async overhead and startup delay.
- 56e4c00: Remove `process.exit()` - swap with typed Error
- d35d03c: Switch hot-path init and agent/editor/hook setup calls from async `mkdir`/`readFile` to their sync counterparts where I/O already happens serially, and batch the second `package.json` write (to add `check`/`fix` scripts) into the same `updatePackageJson` call that writes devDependencies in no-install mode, saving a redundant read/write per init.
- ee224a6: Read positional file arguments from Commander's action callback directly in the `check` and `fix` commands instead of re-parsing `process.argv` to separate files from passthrough flags.
- a2b7a46: Rewrite `doctor` around `detectLinter` so it only runs the checks relevant to the linter configured in the project (Biome, ESLint, or Oxlint) instead of running every check unconditionally. Generalize installation checks into a single `checkToolInstallation` helper and add detection for Prettier and Stylelint configuration conflicts.
- cf4a044: Fix angular eslint plugin typo
- 25eb24f: Pass the full dependency list to `addDevDependency` in one call during `init` instead of looping per-package, so package managers resolve and install all Ultracite devDependencies in a single invocation.
- b46537a: Convert `exists()` and `detectLinter()` in `utils.ts` from async (`fs.promises.access`) to sync (`accessSync`), and update all call sites across the linter, agent, editor, hook, and integration modules. The function is used in hot init paths where the async overhead gave no benefit.

## 7.5.7

### Patch Changes

- a63d9c5: Replace oxlint's `categories` block (`correctness`, `pedantic`, `perf`, `restriction`, `style`, and `suspicious` all set to `error`) in the core preset with an explicit, exhaustively-listed rule set. Category-level defaults were letting rules not present in the core config leak through to consumer configs that extended ours, producing unexpected violations.
- d18d0e7: Configure Prettier with frameworks context
- 1d6de0d: Add declaration files for `ultracite/oxlint/*` and `ultracite/oxfmt` so TypeScript config imports resolve without `ts(7016)` errors.
- 1073f34: Ensure init'ed JSON files have newlines

## 7.5.6

### Patch Changes

- acf4a97: Add newly-available oxlint jest rules: `jest/no-unneeded-async-expect-function`, `jest/padding-around-after-all-blocks`, `jest/prefer-mock-return-shorthand`, and `jest/prefer-snapshot-hint`. Reorganize the config so disabled rules (with their rationale comments) sit at the bottom of the rules block for readability.
- 6905932: Fix `vitest/no-importing-vitest-globals` conflict
- 4e4dc03: Add newly-available oxlint vitest rules: `vitest/consistent-each-for`, `vitest/hoisted-apis-on-top`, `vitest/prefer-called-exactly-once-with`, `vitest/prefer-called-once`, `vitest/prefer-describe-function-title`, `vitest/prefer-expect-type-of`, `vitest/prefer-import-in-mock`, `vitest/require-awaited-expect-poll`, and `vitest/require-mock-type-parameters`. Drop `vitest/prefer-lowercase-title`.
- 6a583d1: Fix the generated `oxfmt.config.ts` template, which was re-exporting Ultracite's config directly (a form oxfmt doesn't accept). Wrap it in `defineConfig({ extends: [ultracite] })` so oxfmt picks up the shared rules.

## 7.5.5

### Patch Changes

- 5437f81: Rename bundled oxlint and oxfmt config files from `.ts` to `.mjs` so consumers can load them without a TypeScript loader, and update Ultracite's own generated `oxlint.config.ts`/`oxfmt.config.ts` imports to match.

## 7.5.4

### Patch Changes

- 66999e0: Rename bundled oxlint and oxfmt configs from `.js` back to `.ts`, and fix the Next.js and React oxlint preset imports that were still pointing at the old extension.

## 7.5.3

### Patch Changes

- 97c3938: Fix oxlint and oxfmt import paths

## 7.5.2

### Patch Changes

- 22df7a5: Rename bundled oxlint and oxfmt configs from `.ts` to `.js` so consumers importing `ultracite/oxlint/*` no longer need a TypeScript loader at runtime, and update Ultracite's own generated `oxlint.config.ts` imports to match.

## 7.5.1

### Patch Changes

- e96c55a: Switch oxlint.config.ts to js imports

## 7.5.0

### Minor Changes

- 7861cf7: Migrate oxlint and oxfmt configurations from JSON to TypeScript using `defineConfig`. The CLI now generates `oxlint.config.ts` and `oxfmt.config.ts` instead of `.oxlintrc.json` and `.oxfmtrc.jsonc`, and all internal framework presets have been converted to TypeScript.

### Patch Changes

- fdb1493: Exclude package manager lock files (`bun.lock`, `bun.lockb`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`) from Biome linting and formatting

## 7.4.4

### Patch Changes

- e9db6f1: Add IBM Bob agent, editor, and logo
- 5341bcc: Disable `vitest/prefer-strict-boolean-matchers` to resolve conflict with prefer-to-be-truthy and prefer-to-be-falsy

## 7.4.3

### Patch Changes

- 42b3552: Update the bundled VS Code settings to use `js/ts.tsdk.path` and `js/ts.tsdk.promptToUseWorkspaceVersion` instead of the deprecated `typescript.tsdk` setting.
- a0a03c6: Allow `utf-8` values in the `unicorn/text-encoding-identifier-case` rule across the bundled ESLint and Oxlint configs.

## 7.4.2

### Patch Changes

- 94e770e: Remove non-existent oxlint rules (`import/no-unresolved`, `vitest/no-done-callback`) for compatibility with oxlint 1.58.0+

## 7.4.1

### Patch Changes

- 7a14fb2: Prompt users to install the reusable Ultracite skill during `ultracite init` and add a `--install-skill` flag for non-interactive setup.
- 4f0cd02: Fix incorrect react-perf rule names (react_perf → react-perf)
- f78c934: Group agents that share the same rules file path (e.g. `AGENTS.md`) under a single prompt option during `ultracite init` instead of listing every agent individually, so selecting one creates the file once for all compatible agents. Adds a "Universal" option that writes `AGENTS.md` for the full set of agents that support it.
- 969b271: Add Svelte and Tailwind CSS plugins to Prettier config

## 7.4.0

### Minor Changes

- c189cf1: Add support for new agent integrations including Zencoder, Ona, OpenClaw, Continue, Snowflake Cortex, Deepagents, Qoder, Kimi CLI, Kode, MCPJam, Mux, Pi, Neovate, Pochi, and AdaL, plus add CodeBuddy as a supported editor.

### Patch Changes

- 04d8455: Add no-void rule with allowAsStatement to complement no-floating-promises
- e38d579: Fix DEP0190 deprecation warnings in `check`, `fix`, and `doctor` by routing CLI subprocesses through a shared `cross-spawn` runner with `shell: false`, while preserving Windows command resolution and direct file-path argument passing.
- 98cb8c2: Pin ESLint initialization to a peer-compatible dependency set so `ultracite init` no longer installs an incompatible `eslint@latest` with `eslint-plugin-github`
- fd7d05f: Disable conflicting `vitest/prefer-called-times` oxlint rule to resolve conflict with `vitest/prefer-called-once`
- 581ea40: Add typed `ultracite/oxlint` exports for use in `oxlint.config.ts`.

## 7.3.2

### Patch Changes

- 8ffeb33: Add support for .oxlintrc.mjs and oxlint.config.ts

## 7.3.1

### Patch Changes

- f84edff: Fix --type-aware for Biome
- acf301c: Migrate from eslint-plugin-import to import-x
- 5749eb1: Split Jest and Vitest rules out of the core presets into their own opt-in framework presets (`ultracite/biome/jest`, `ultracite/biome/vitest`, `ultracite/eslint/jest`, `ultracite/eslint/vitest`, `ultracite/oxlint/jest`, `ultracite/oxlint/vitest`), selectable through the framework selector during init. Resolves the oxlint rule overlap (#604) where jest and vitest blocks were both applied to every file in the core config.

## 7.3.0

### Minor Changes

- 0d27e68: fix `noUnusedImports` removing new imports in agent hooks

### Patch Changes

- 668fe62: Add --type-aware flag for biome
- 4280484: Disable max-statements in Oxlint
- d37b046: Disable `jsdoc/require-param-type` and `jsdoc/require-returns-type` for TS files

## 7.2.5

### Patch Changes

- 83bafe4: Disable `useValidLang` rule for SvelteKit app.html to prevent false positives from %lang% placeholder
- 4df6da9: Disable `noUndeclaredVariables` for Svelte files to fix false positives with template block variables like `{#each}`

## 5.6.0

## 7.2.4

### Patch Changes

- cfaa912: Remove Jest and Vitest rules from non-test files
- f72f2dc: Add support for copilot hooks
- 66d51fd: Disable `import/no-nodejs-modules` for Chris Consent
- d1e8490: Create skill

## 7.2.3

### Patch Changes

- 3cd6e7b: Upgrade Biome to 2.4

## 7.2.2

### Patch Changes

- 8db75d7: Only run shell: true on windows

## 7.2.1

### Patch Changes

- 0d21c46: Restore shell for windows

## 7.2.0

### Minor Changes

- fe9acf6: Use local binaries

### Patch Changes

- 357be7e: Store full package manager info from `detectPackageManager()`
- 8666788: Fix Husky precommit hook

## 7.1.5

### Patch Changes

- c8fdacf: fix: `detectLinter()` doesn't walk up directory tree, Breaks monorepo subdirectory usage
- c79c3b0: Fix lefthook file configuration
- 4b9d206: Make `useBlockStatements` fix safe
- 8e9e728: Add support for NestJS
- d0ae8f3: Fix: Biome removes all imports in Svelte files on save instead of organizing them

## 7.1.4

### Patch Changes

- 34c79bb: Fix conflicting oxlint rules

## 7.1.3

### Patch Changes

- c60533d: Fix oxlint `import/consistent-type-specifier-style`

## 7.1.2

### Patch Changes

- 9d443b6: Fix func-style config in oxlint
- 3d9b488: Fix: argument --unsafe cannot be used multiple times in this context
- f06808f: Don't pass options to formatters, only linters

## 7.1.1

### Patch Changes

- 0e9af01: Automatically add scripts to root `package.json`
- 656f6d7: fix(oxlint-remix): ignore unicorn rules for generated routeTree.gen.ts

## 7.1.0

### Minor Changes

- c201da4: Switch to commander.js, fix multiple agents args
- e022697: Add support for all provider flags

### Patch Changes

- 64e79c7: fix(eslint): fix eslint rules config
- a5ae91c: fix(eslint): Remove eslint-plugin-tailwindcss due to v4 incompatibility
- 5c349a9: Enable `tsconfig.json` to have comments

## 7.0.12

### Patch Changes

- f328fc6: Update nypm to remove dependency on corepack
- 6f638fa: Fix error message when exiting with code 1
- f328fc6: Fix eslint dependencies during initialization
- f328fc6: Allow comments in json files

## 7.0.11

### Patch Changes

- 79d2756: fix: exit with code 1 when check/fix finds errors
- c032612: Fix: Parser Errors on .jsonc Files Due to Comments
- a556651: Move oxlint to optionalDependencies or peerDependencies

## 7.0.10

### Patch Changes

- a7b34ed: Add Vercel Agent support
- b6658ce: Add Claude Code hook integration to run `ultracite fix` after `Write`/`Edit` tool usage.

## 7.0.9

### Patch Changes

- 95dd898: Disable sort-imports in favor of oxfmt
- c72d2b3: Disable `react/jsx-max-depth`
- 2ae8976: Disable `typescript/require-await`

## 7.0.8

### Patch Changes

- a9efe80: Add Cursor CLI as agent
- 00fb477: Add support for Mistral Vibe

## 7.0.7

### Patch Changes

- ea7a6dc: Fix oxlint import path
- a6e43a0: Add more CLI options for oxlint, oxfmt and biome
- ad52a16: Fix linter provider mention in agent rules

## 7.0.6

### Patch Changes

- 702f6b5: Upgrade Biome to 2.3.11

## 7.0.5

### Patch Changes

- ab47642: add --type-aware and --type-check flags for oxlint

## 7.0.4

### Patch Changes

- 7e9b76c: Fix legacy imports

## 7.0.3

### Patch Changes

- 92eaa89: Cleanup dist files

## 7.0.2

### Patch Changes

- 246c1fc: Update docs and README
  Remove catalog dependencies

## 7.0.1

### Patch Changes

- a8408b6: Fix bundling issues

## 7.0.0

### Major Changes

- c4a205f: Remove i18n docs
- c4a205f: Remove custom reporter
- c4a205f: Scaffold support for ESLint and Oxlint
- c4a205f: Add support for Amazon Q, Crush, Firebender, OpenCode, Qwen and Trae
- c4a205f: Move biome config under `biome`

### Patch Changes

- 5538022: Increase max allowed complexity
- 5508d47: Remove GraphQL override that disables formatter/linter
- e1b6be6: Fix undefined input to fix command
- 618ae17: Fix changesets
- Updated dependencies [c4a205f]
  - `@repo/data@2.0.0`

## 6.5.1

### Patch Changes

- 3998825: Fix undefined input to fix command

## 6.5.0

### Minor Changes

- 628a5c3: Disable most nursery rules in the core preset. Nursery rules are experimental and may change or be removed across Biome versions, so they're no longer enabled by default; `useSortedClasses` stays on due to popular demand.

### Patch Changes

- a942392: Switch `useConsistentTypeDefinitions` in the core preset from `type` to `interface`, matching TypeScript's recommended declaration style for object shapes.

## 6.4.3

### Patch Changes

- 393a0d1: Set `css.formatter.enabled: true` explicitly in the core preset so Biome always formats CSS files, rather than relying on the upstream default.
- 127c1c6: Show a hint in the `fix` reporter summary when suggested (unsafe) fixes are skipped, pointing users at `--unsafe` to apply them.
- 41a73ba: Widen the docs site's Next.js proxy matcher to exclude Next's file-based metadata routes (`icon.png`, `apple-icon.png`, `opengraph-image.png`, `twitter-image.png`, `sitemap.xml`, `robots.txt`, `manifest.webmanifest`) so they aren't rewritten.
- 43b07be: Rewrite `tsconfig` patching to edit files in place with `jsonc-parser`'s `modify`/`applyEdits` (preserving comments and formatting) instead of deep-merging and rewriting the whole file. Skip the write entirely when `strictNullChecks` is already enabled — either directly or via `strict: true`.
- 9d1d374: Add support for pre-commit (python)
- f9256db: Add support for Antigravity

## 6.4.2

### Patch Changes

- 42fc700: Disable Biome scanner-based rules in the core preset (`useAwaitThenable`, `useFind`, `useRegexpExec`, `noPrivateImports`, `noUndeclaredDependencies`, `useImportExtensions`). These rely on Biome's project scanner, which is significantly slower than single-file linting.
- aff09df: Silence noisy subprocess output during `init` by passing `silent: true` to `addDevDependency` and switching the Husky and Lefthook initialization `execSync` calls from `stdio: "inherit"` to `stdio: "pipe"`, so installer chatter no longer bleeds into the interactive CLI.
- 0f57252: Upgrade to Biome 2.3.9
- c15b770: Improve the custom reporter: show every remaining diagnostic instead of filtering to only un-fixable ones (if Biome fixed a finding it's already removed from the list), and append a documentation link (`https://biomejs.dev/linter/rules/<rule>/`) under each lint diagnostic.
- 99dda79: Switch the VS Code Biome extension installer's `stdio` from `inherit` to `pipe` and surface a clean status message based on exit code (`settings.json created and Biome extension installed.` on success, `settings.json created. Install Biome extension manually.` otherwise) instead of leaking `code --install-extension` output into the CLI.
- d759789: Bump Biome to 2.3.10

## 6.4.1

### Patch Changes

- a8570b3: Use the detected package manager (`npm`/`bun`/`yarn`/`pnpm`) when generating agent rules files, Claude hooks, and doctor messages, so emitted commands (`bun x ultracite fix`, `pnpm dlx ultracite fix`, etc.) match the project's tooling instead of being hardcoded to `npx`.

## 6.4.0

### Minor Changes

- 6201822: Replace Biome's default output with a custom Ultracite reporter (`packages/cli/src/reporter.ts`) that renders diagnostics, summary counts, durations, and per-rule details with color and formatting tailored to the CLI.

## 6.3.12

### Patch Changes

- 635acd1: Pipe the Lefthook `install` subprocess through `stdio: "inherit"` so its prompts reach the terminal, fixing the step appearing to be "canceled" when it was actually waiting on hidden input.

## 6.3.11

### Patch Changes

- 84d1cef: Add a `prepare: "lefthook install"` script to `package.json` when the Lefthook integration is selected, matching the Husky behavior so Lefthook hooks are reinstalled automatically after `install`.

## 6.3.10

### Patch Changes

- bc7d89f: Fix the `useAwait`-off override in the Next.js preset to match `**/next.config.*` instead of `next.config.*`, so Next config files nested inside monorepo apps are covered.
- d292922: Use `nypm`'s `dlxCommand` with the detected package manager when invoking Biome from `check`, `fix`, and `doctor`, instead of hardcoding `npx @biomejs/biome`.

## 6.3.9

### Patch Changes

- a13eb72: Add support for Factory Droid AI assistant

## 6.3.8

### Patch Changes

- e5e48db: Bump Biome to 2.3.8
- 0a525d9: Update docs

## 6.3.7

### Patch Changes

- fec49ac: added cloudflare wrangler generated file to the ignore list

## 6.3.6

### Patch Changes

- 99a417c: Fix docs on quotes
- 5fb7031: Pass `--max-diagnostics=none` to Biome in `check` and `fix` so the full list of diagnostics is reported instead of being truncated by Biome's default cap (stop-gap for #401).
- c66c232: Replace `process.exit()` calls across `check`, `fix`, `doctor`, and `initialize` with thrown `Error`s, so Ultracite can be invoked programmatically as a library without tearing down the host process.

## 6.3.5

### Patch Changes

- 1bccc30: Upgrade Biome to 2.3.7
- 3837d19: Remove the invalid `JSX` language block from the generated Zed settings. Zed doesn't recognize `JSX` as a language identifier, and the `TSX` block already covers JSX files.
- 06a8871: Switch core preset ignore globs from `!` to `!!` (force-ignore) so patterns like `**/dist/**`, `**/.next/**`, and `**/*.gen.*` can't be accidentally re-included by consumer configs.

## 6.3.4

### Patch Changes

- 3edc530: Bump glob to resolve dependency vulnerability
- 30ac12c: Update Biome to 2.3.6

## 6.3.3

### Patch Changes

- 9132af5: Upgrade to Biome 2.3.5

## 6.3.2

### Patch Changes

- 7537f01: Add a `--quiet` flag to `ultracite init` that skips all interactive prompts, suppresses ASCII art/spinners/log messages, applies sensible defaults, and exits 0/1 for pipeline consumption. Automatically enabled when `CI=true` or `CI=1`.

## 6.3.1

### Patch Changes

- 908ac57: Register the missing `--hooks` option on `ultracite init` so hook selections made via CLI flags are actually passed through to the router.

## 6.3.0

### Minor Changes

- a5a1510: Add a `--hooks` flag (and matching interactive prompt) to `ultracite init` for selecting agent hooks separately from agent rules. Split hook handling into its own `src/hooks/` module, and add Claude Code as a supported hook target alongside Cursor.

### Patch Changes

- 0fed52b: Upgrade Biome to 2.3.4
- a9347c8: Disable `noMagicNumbers` and `noConsole`
- aa7f769: Widen the JSON override's `includes` patterns in the core preset from repo-root-only (`package.json`, `tsconfig.json`, `tsconfig.*.json`) to recursive (`**/package.json`, `**/tsconfig.json`, `**/tsconfig.*.json`) so the JSON-specific settings apply to deeply-nested configs in monorepos.

## 6.2.1

### Patch Changes

- 527e737: Update to Biome 2.3.3
- d5f9d64: Disable `useAwait` on page.tsx and layout.tsx files in Next.js
- eb77e3f: add allowForLoopAfterthoughts to `noIncrementDecrement`

## 6.2.0

### Minor Changes

- 4035389: Generate a `.cursor/hooks.json` with an `afterFileEdit` command that runs `npx ultracite fix` when Cursor is selected during `init`, replacing the previous Cursor rules-file approach.
- 18ed1f3: Rewrite the bundled agent rules file (`.cursor/rules/ultracite.mdc`, `.claude/...`, etc.): collapse hundreds of short-hand directives into a shorter, structured markdown document tailored for AI coding agents, incorporating feedback from the Cursor team.

### Patch Changes

- 7aa5fd8: Add a `--diagnostic-level` option to `ultracite check` that forwards to Biome's `--diagnostic-level=info|warn|error`, letting users filter output down to warnings or errors only.
- f9e2141: Use `glob` to find every `tsconfig*.json` in the project and patch each one to enable `strictNullChecks`, instead of only creating/updating a single root `./tsconfig.json` (which broke monorepos with no root config).

## 6.1.0

### Minor Changes

- b6bdc8e: Introduce Warp agentic terminal support

### Patch Changes

- ba72503: Fix husky initialization
- b038a60: Fix overrides in Astro, Svelte, Vue presets having no effect
- b7451ee: Change the core preset's root include glob from `**/*` to `**` so directory-level ignores evaluate more efficiently.
- f7ebeb8: Improve test coverage for agents

## 6.0.5

### Patch Changes

- 5f00bd3: Move framework-specific rules (Next, Astro, Qwik, React, Remix, Solid, Svelte, Vue, Angular) into `overrides` blocks scoped to each framework's file patterns, so extending multiple presets no longer applies framework-only rules to unrelated files.
- 30f488e: Upgrade Biome to 2.3.2, add "`noIncrementDecrement`"

## 6.0.4

### Patch Changes

- b0a7281: setting cursor rule context to glob pattern instead of always apply

## 6.0.3

### Patch Changes

- 82e5353: Remove the legacy top-level `ultracite` preset (`config/ultracite/biome.jsonc`) that bundled `core + react + next`. Consumers now extend the specific presets they want (`ultracite/core`, `ultracite/react`, `ultracite/next`, etc.) directly.

## 6.0.2

### Patch Changes

- 9566f79: Upgrade to Biome 2.3.1

## 6.0.1

### Patch Changes

- 5848800: Fix the bundled legacy `ultracite` preset's `extends` paths — use relative file paths (`../core/biome.jsonc`, etc.) instead of package specifiers (`ultracite/core`), which Biome couldn't resolve from inside the package.

## 6.0.0

### Major Changes

- 86ee61e: Split the monolithic config into framework-specific presets (`ultracite/core`, `ultracite/react`, `ultracite/next`, `ultracite/angular`, `ultracite/astro`, `ultracite/qwik`, `ultracite/remix`, `ultracite/solid`, `ultracite/svelte`, `ultracite/vue`) that consumers compose via `extends`, and add framework selection to `ultracite init`.

### Minor Changes

- d704b5c: Add first-class support for Astro

### Patch Changes

- c5c7ca1: Disable Biome project-scanner rules (`noDeprecatedImports`, `noFloatingPromises`, `noMisusedPromises`, `noUnresolvedImports`, `noImportCycles`, `useExhaustiveSwitchCases`, `useJsonImportAttributes`) in the core preset — they rely on the slower project scanner, which was making Ultracite too slow to run on large codebases.
- ff83b52: Compress the agent rules bundled into `.cursor/rules/ultracite.mdc` and related files (abbreviate "TypeScript" to "TS", merge related patterns, drop redundant "don't use" prefixes) to fit under Windsurf's 12,000-character context limit — previously ~16,700.
- 8987c58: Upgrade to Biome 2.3.0
- acd8c42: Brand and docs update
- ed1bcb6: Docs updates and bump deps
- d0ba90b: Generate agent rules files from the same per-framework rule lists that drive the Biome presets, so selecting frameworks during `init` produces a `.cursor/rules/ultracite.mdc` scoped to exactly the frameworks in use.

## 5.6.4

### Patch Changes

- 679719b: Temporarily disable Qwik rules

## 5.6.3

### Patch Changes

- a167b1c: Update Biome to 2.2.6

## 5.6.2

### Patch Changes

- 7b515fe: Disable `useAwait` rule in next config files
- 7b515fe: Improve test coverage
- c3a9dad: Bump deps
- 3faa8c2: Add Roo Code editor rules support

## 5.6.1

### Patch Changes

- 44917fd: Fix package readme, move vitest to devDeps

### Minor Changes

- 762ef70: Replace `auto` with Changesets for release management — add `.changeset/config.json` and its README, move the release workflow from `release.yaml` to `release.yml`, delete `.autorc`, and update `CONTRIBUTING.md` to document the new flow.

### Patch Changes

- f3ec41b: Backport changelog

## 5.5.5

### Patch Changes

- Remove unused deps

## 5.5.4

### Patch Changes

- Potential fix for code scanning alert no. 13: Workflow does not contain permissions [#297](https://github.com/haydenbleasel/ultracite/pull/297)
- Potential fix for code scanning alert no. 12: Workflow does not contain permissions [#298](https://github.com/haydenbleasel/ultracite/pull/298)

## 5.5.3

### Patch Changes

- Increase branch test coverage from 89.21% → 91.02%
- Update `package.json`
- Fix unit tests
- Add Videos section to homepage
- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Handle `cancel` for the migrations, editor-config, and editor-rules `multiselect` prompts in `ultracite init` so Ctrl+C exits cleanly with a "cancelled" message instead of crashing (#280)
- Make migration dep parsing lazier
- Drop the custom `match` regex from `useFilenamingConvention` in `biome.jsonc` so the rule uses Biome's default matcher (#287)
- Enable Biome's HTML formatter (`html.formatter.enabled: true`) in the shipped config (#290)
- Configure `noUnusedImports` with `fix: "safe"` so unused imports are auto-removed on format rather than only reported (#294)

## 5.5.2

### Patch Changes

- Update logos

## 5.5.1

### Patch Changes

- Upgrade Biome to 2.2.5

## 5.5.0

### Minor Changes

- Bump `@types/node` from 24.5.2 to 24.6.1 [#292](https://github.com/haydenbleasel/ultracite/pull/292)
- Bump `@trpc/server` from 11.5.1 to 11.6.0 [#291](https://github.com/haydenbleasel/ultracite/pull/291)

## 5.4.7

### Patch Changes

- Extract and update logos

## 5.4.6

### Patch Changes

- fix: disable `useNamingConvention`; improve comments consistency [#289](https://github.com/haydenbleasel/ultracite/pull/289)

## 5.4.5

### Patch Changes

- Update open-in-chat.tsx

## 5.4.4

### Patch Changes

- Fix nav

## 5.4.3

### Patch Changes

- Fix docs layout
- Fix SVG attributes

## 5.4.2

### Patch Changes

- Update zero-config.tsx

## 5.4.1

### Patch Changes

- Update README.md

## 5.4.0

### Minor Changes

- Upgrade to Biome 2.2.4 [#283](https://github.com/haydenbleasel/ultracite/pull/283)

## 5.3.11

### Patch Changes

- Docs update [#282](https://github.com/haydenbleasel/ultracite/pull/282)

## 5.3.10

### Patch Changes

- Update ultracite.mdc
- Bump vite from 6.3.5 to 7.1.5 in the npm_and_yarn group across 1 directory [#279](https://github.com/haydenbleasel/ultracite/pull/279)

## 5.3.9

### Patch Changes

- Update validate.yml

## 5.3.8

### Patch Changes

- Rename file, cleanup steps

## 5.3.7

### Patch Changes

- Update build.yml

## 5.3.6

### Patch Changes

- Update workflows

## 5.3.5

### Patch Changes

- update docs with correct cli option for integrations [#281](https://github.com/haydenbleasel/ultracite/pull/281)

## 5.3.4

### Patch Changes

- Update monorepos.mdx turbo task names [#277](https://github.com/haydenbleasel/ultracite/pull/277)

## 5.3.3

### Patch Changes

- Point `biome.jsonc`'s `$schema` to `./node_modules/@biomejs/biome/configuration_schema.json` instead of a version-pinned `https://biomejs.dev/schemas/<version>/schema.json` URL, so the schema always tracks the installed Biome version
- Don't emit diagnostics on unhandled files

## 5.3.2

### Patch Changes

- Pass `--no-errors-on-unmatched` to Biome in `check` and `fix` so running Ultracite on a directory with no matching files exits cleanly instead of failing (#240)

## 5.3.1

### Patch Changes

- Rewrite the generated Husky pre-commit hook to run the formatter only against staged files, stash unstaged changes via `git stash push --keep-index` while it runs, re-stage the formatted files, and preserve partial staging — fixing earlier hook behavior that mangled unstaged work or failed on empty commits (#262)
- Update dependabot.yml
- Bump actions/checkout from 4 to 5 [#275](https://github.com/haydenbleasel/ultracite/pull/275)

## 5.3.0

### Minor Changes

- Rename the documented CLI subcommands `lint` → `check` and `format` → `fix` across the usage and monorepo guides to match the actual commands, and add a "Validating Setup" section covering `ultracite doctor` [#272](https://github.com/haydenbleasel/ultracite/pull/272)
- Release 5.3 [#270](https://github.com/haydenbleasel/ultracite/pull/270)

## 5.2.17

### Patch Changes

- Fix unit tests
- Restore the `npx` prefix on the `format` and `lint` subcommands — without it, Ultracite tried to invoke `@biomejs/biome` directly, which only works when Biome is globally installed (#263)

## 5.2.16

### Patch Changes

- Update push.yaml

## 5.2.12

### Patch Changes

- feat: ignore generated files [#216](https://github.com/haydenbleasel/ultracite/pull/216)
- Potential fix for code scanning alert no. 8: Workflow does not contain permissions [#261](https://github.com/haydenbleasel/ultracite/pull/261)
- Update push.yaml
- Ship an `overrides` block in `biome.jsonc` covering config files, scripts/CLI tools, Storybook stories, `.d.ts`, build output, JSON config files, and router-generated files — relaxing or disabling irrelevant rules (`noConsole` in scripts, `noUnusedVariables` in `.d.ts`, formatter/linter off for generated files, etc.) so Ultracite doesn't flag false positives in these file types (#255)

## 5.2.11

### Patch Changes

- Increase test coverage lines from 93.61% to 94.18%
- Increase test coverage lines from 88.43% to 93.61%
- Increase test coverage lines from 87.22% to 88.43%
- Add unit tests
- Wrap file-path arguments to Biome in single quotes (escaping any existing quotes) when they contain shell-special characters, and route the call through `shell: true` so paths with spaces, parens, `$`, etc. run correctly (#260)

## 5.2.10

### Patch Changes

- Replace execSync commands with spawnSync [#259](https://github.com/haydenbleasel/ultracite/pull/259)

## 5.2.9

### Patch Changes

- Ship a starter `lefthook.yml` in the Lefthook integration, and detect Lefthook's default commented `EXAMPLE USAGE` template so `ultracite init` overwrites it rather than appending the Ultracite config below (#205)

## 5.2.8

### Patch Changes

- Fix recharts dep

## 5.2.7

### Patch Changes

- Update `pnpm-lock.yaml`

## 5.2.6

### Patch Changes

- Bump deps
- Upgrade Biome to 2.2.2

## 5.2.5

### Patch Changes

- DOCS : Fix error in the troubleshooting page [#257](https://github.com/haydenbleasel/ultracite/pull/257)

## 5.2.4

### Patch Changes

- Docs: Fix the docs with the latest version in biome [#252](https://github.com/haydenbleasel/ultracite/pull/252)

## 5.2.3

### Patch Changes

- Update editor rules docs

## 5.2.2

### Patch Changes

- Support more AI agents [#250](https://github.com/haydenbleasel/ultracite/pull/250)

## 5.2.1

### Patch Changes

- Fix unit tests
- Create util for updating `package.json`

## 5.2.0

### Minor Changes

- Replace the hand-rolled package-manager detection and install helpers with `nypm`, which handles npm/pnpm/yarn/bun/deno detection, monorepo workspace targeting, and dlx-style commands through a single consistent API [#249](https://github.com/haydenbleasel/ultracite/pull/249)

## 5.1.9

### Patch Changes

- Run formatter
- Rename the `eslint-cleanup`/`prettier-cleanup` test and source files to `eslint`/`prettier` to match the CLI module layout, and consolidate the per-editor rules tests into a single location
- Enable `noBarrelFile` in `biome.jsonc` (was previously set to `off`) (#233)
- Disable `noImplicitCoercions` (e.g. `!!value`, `+string`) in `biome.jsonc`. The rule's replacement, `Boolean(value)`, doesn't narrow types the way `!!value` does (microsoft/TypeScript#16655) (#247)

## 5.1.8

### Patch Changes

- Add `"kiro"` to the accepted editor-rules values in the CLI router and `initialize.ts` so selecting Kiro via `--rules` no longer fails schema validation
- Fix missing Kiro option

## 5.1.7

### Patch Changes

- Widen ESLint cleanup's package-name detection to match all `@eslint/*` scoped packages (e.g. `@eslint/js`, `@eslint/eslintrc`), not only `@eslint/js` (#248)

## 5.1.6

### Patch Changes

- Disable `noSolidDestructuredProps` in `biome.jsonc`, which was being reported in React projects (#246). `noExcessiveLinesPerFunction` is turned off in the same change.

## 5.1.5

### Patch Changes

- Update zero-config.tsx

## 5.1.4

### Patch Changes

- Bump trpc-cli from 0.10.0 to 0.10.2 [#238](https://github.com/haydenbleasel/ultracite/pull/238)
- Bump zod from 4.0.5 to 4.0.14 [#239](https://github.com/haydenbleasel/ultracite/pull/239)

## 5.1.3

### Patch Changes

- Upgrade to Biome 2.2.0 [#245](https://github.com/haydenbleasel/ultracite/pull/245)

## 5.1.2

### Patch Changes

- feat: add --skip-install flag to skip installing dependencies [#231](https://github.com/haydenbleasel/ultracite/pull/231)

## 5.1.1

### Patch Changes

- Fix CLI to not prompt for features when other options are provided [#230](https://github.com/haydenbleasel/ultracite/pull/230)

## 5.1.0

### Minor Changes

- 5.1 [#228](https://github.com/haydenbleasel/ultracite/pull/228)
- feat: migrate cli from commander.js to trpc-cli with flag support [#215](https://github.com/haydenbleasel/ultracite/pull/215)
- Fix Bun detection for projects using `bun.lock` lockfile format [#227](https://github.com/haydenbleasel/ultracite/pull/227)
- Update vscode-settings.ts
- Update settings.json

## 5.0.49

### Patch Changes

- Update faq.mdx

## 5.0.48

### Patch Changes

- fix: updating claude desktop mcp file path [#225](https://github.com/haydenbleasel/ultracite/pull/225)

## 5.0.47

### Patch Changes

- Add YAML frontmatter to the generated `.cursor/rules/ultracite.mdc` (description, `globs`, `alwaysApply: true`) and to the generated `.github/copilot-instructions.md` (`applyTo` glob), so Cursor and Copilot scope the rules to JS/TS files instead of treating them as global prose (#221, #222)

## 5.0.46

### Patch Changes

- Update rules.mdx

## 5.0.45

### Patch Changes

- Update global.css

## 5.0.44

### Patch Changes

- Add Kiro IDE support with steering files integration [#220](https://github.com/haydenbleasel/ultracite/pull/220)

## 5.0.43

### Patch Changes

- Update shadcn/ui

## 5.0.42

### Patch Changes

- Fix skip-ci file path

## 5.0.41

### Patch Changes

- Revert "Update vercel.json"

## 5.0.40

### Patch Changes

- Update vercel.json

## 5.0.39

### Patch Changes

- Update route.ts

## 5.0.38

### Patch Changes

- Upgrade Biome version
- Bump deps
- Delete `package-lock.json`

## 5.0.37

### Patch Changes

- Migrate the docs MCP handler from `@vercel/mcp-adapter` to the `mcp-handler` package and move the endpoint from `/api/mcp/http` to `/api/mcp/mcp` to match the new handler's `basePath` convention (#217)

## 5.0.36

### Patch Changes

- Update sidebar.tsx

## 5.0.35

### Patch Changes

- Fix npm peer dependency conflicts when initializing Ultracite in Shadcn projects [#212](https://github.com/haydenbleasel/ultracite/pull/212)

## 5.0.34

### Patch Changes

- Upgrade to Biome 2.1.1 [#209](https://github.com/haydenbleasel/ultracite/pull/209)
- Add option to remove other formatters during init [#198](https://github.com/haydenbleasel/ultracite/pull/198)
- feat: Optimize AI assistant rules with structured markdown format [#183](https://github.com/haydenbleasel/ultracite/pull/183)

## 5.0.33

### Patch Changes

- feat: update filename convention rule to support $ prefix [#206](https://github.com/haydenbleasel/ultracite/pull/206)

## 5.0.32

### Patch Changes

- Bump next from 15.3.1 to 15.3.3 in /docs in the npm_and_yarn group across 1 directory [#204](https://github.com/haydenbleasel/ultracite/pull/204)

## 5.0.31

### Patch Changes

- Add monorepos docs [#201](https://github.com/haydenbleasel/ultracite/pull/201)

## 5.0.30

### Patch Changes

- Zed Settings [#191](https://github.com/haydenbleasel/ultracite/pull/191)

## 5.0.29

### Patch Changes

- Run formatter
- Update `pnpm-lock.yaml`
- Delete `package-lock.json`
- Bump Biome to 2.0.6 in the shipped `biome.jsonc` schema URL, install command, and docs (#195)

## 5.0.28

### Patch Changes

- Bump `@types/node` from 24.0.3 to 24.0.8 [#194](https://github.com/haydenbleasel/ultracite/pull/194)

## 5.0.27

### Patch Changes

- Update tweets.tsx

## 5.0.26

### Patch Changes

- Fix file path quoting for special characters in biome commands [#176](https://github.com/haydenbleasel/ultracite/pull/176)

## 5.0.25

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Create v5 migration guide
- Add ESLint and Prettier migration guides
- Update tweets.tsx
- Create biome migration guide
- Create llms.txt

## 5.0.24

### Patch Changes

- Improve biome update flow to support both `biome.json` and `biome.jsonc` [#185](https://github.com/haydenbleasel/ultracite/pull/185)

## 5.0.23

### Patch Changes

- Update meta.json

## 5.0.22

### Patch Changes

- Add support for lefthook as git hooks manager [#178](https://github.com/haydenbleasel/ultracite/pull/178)

## 5.0.21

### Patch Changes

- Fix Yarn monorepo support by removing invalid -W flag [#180](https://github.com/haydenbleasel/ultracite/pull/180)

## 5.0.20

### Patch Changes

- feat: Add TanStack Router file convention support to `useFilenamingConvention` rule [#174](https://github.com/haydenbleasel/ultracite/pull/174)
- Fix Yarn 4.9.2 compatibility by replacing --save-exact with -E flag [#173](https://github.com/haydenbleasel/ultracite/pull/173)
- fix: replace 'npx biome' with 'npx `@biomejs/biome`' [#170](https://github.com/haydenbleasel/ultracite/pull/170)
- feat: Add "tv" to allowed functions in linter options [#169](https://github.com/haydenbleasel/ultracite/pull/169)
- Update format.ts
- Delete `package-lock.json`
- Update tweets.tsx
- Resolves #167

## 5.0.19

### Patch Changes

- Update tweets.tsx

## 5.0.18

### Patch Changes

- Update rules.mdx

## 5.0.17

### Patch Changes

- feat: Add support for Claude Code and OpenAI Codex AI assistants [#166](https://github.com/haydenbleasel/ultracite/pull/166)

## 5.0.16

### Patch Changes

- Add more unit tests for jsonc files

## 5.0.15

### Patch Changes

- Fix unit tests, handle parsing issues gracefully
- Type parse responses correctly
- Parse all JSON files using jsonc-parser

## 5.0.14

### Patch Changes

- Run formatting
- Parse `biome.json` properly

## 5.0.13

### Patch Changes

- Fix: Add support for comments in VS Code settings.json [#165](https://github.com/haydenbleasel/ultracite/pull/165)

## 5.0.12

### Patch Changes

- Bump Biome to 2.0.5

## 5.0.11

### Patch Changes

- Remove -w flag from bun

## 5.0.10

### Patch Changes

- Update installer.tsx

## 5.0.9

### Patch Changes

- Update tweets.tsx

## 5.0.8

### Patch Changes

- Update package-manager.ts

## 5.0.7

### Patch Changes

- Update ultracite.mdc

## 5.0.6

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Run Ultracite

## 5.0.5

### Patch Changes

- Misc design fixes

## 5.0.4

### Patch Changes

- Drop schema rewrite (breaks types)

## 5.0.3

### Patch Changes

- Create dependabot.yml

## 5.0.2

### Patch Changes

- Update README.md

## 5.0.1

### Patch Changes

- Add support for installing in monorepos

## 5.0.0

### Major Changes

- Ultracite v5 [#162](https://github.com/haydenbleasel/ultracite/pull/162)
- Update `package.json`
- Update README.md

## 4.2.13

### Patch Changes

- Accept optional positional file arguments on `ultracite lint` and `ultracite format`, forwarding them to `npx biome check`/`biome check --write` instead of always targeting `./`

## 4.2.12

### Patch Changes

- Pin the Biome version installed by Ultracite's CLI and shown in the setup docs to `@biomejs/biome@1.9.4` — Biome 2.x had just released with breaking config changes that Ultracite's config doesn't yet support

## 4.2.11

### Patch Changes

- Feature/mobile menu [#161](https://github.com/haydenbleasel/ultracite/pull/161)

## 4.2.10

### Patch Changes

- Create opengraph-image.jpg

## 4.2.9

### Patch Changes

- New landing page [#160](https://github.com/haydenbleasel/ultracite/pull/160)

## 4.2.8

### Patch Changes

- Bump Commander

## 4.2.7

### Patch Changes

- Correct the `license` field in `package.json`

## 4.2.6

### Patch Changes

- Update bug_report.md

## 4.2.5

### Patch Changes

- Update OG image
- Fix opengraph metadata

## 4.2.4

### Patch Changes

- Update index.mdx

## 4.2.3

### Patch Changes

- Update goals.mdx

## 4.2.2

### Patch Changes

- New website [#158](https://github.com/haydenbleasel/ultracite/pull/158)

## 4.2.1

### Patch Changes

- Bump next from 15.2.3 to 15.2.4 in /website [#155](https://github.com/haydenbleasel/ultracite/pull/155)

## 4.2.0

### Minor Changes

- Bump next from 15.1.2 to 15.2.3 in /website [#154](https://github.com/haydenbleasel/ultracite/pull/154)

## 4.1.21

### Patch Changes

- Update action on save config [#153](https://github.com/haydenbleasel/ultracite/pull/153)

## 4.1.20

### Patch Changes

- Revert "Add support for init in monorepos"

## 4.1.19

### Patch Changes

- Add support for init in monorepos

## 4.1.18

### Patch Changes

- Add basic init command

## 4.1.17

### Patch Changes

- Update README.md

## 4.1.16

### Patch Changes

- Update README.md

## 4.1.15

### Patch Changes

- Hardcode the CLI's name/description in Commander instead of importing them from `package.json` via an import assertion — the assertion syntax was tripping up older Node versions consumers were running Ultracite on (#148)
- Bump next from 15.0.4 to 15.1.2 in /website [#149](https://github.com/haydenbleasel/ultracite/pull/149)

## 4.1.14

### Patch Changes

- Update README.md

## 4.1.13

### Patch Changes

- Remove the shipped `files.ignore: ["**/components/ui/**"]` block from `biome.json` — ignoring shadcn/ui components by default was surprising consumers who wanted Ultracite to run on every file in their project (#147)
- Bump nanoid from 3.3.7 to 3.3.8 in /website [#146](https://github.com/haydenbleasel/ultracite/pull/146)

## 4.1.12

### Patch Changes

- Replace the single-action `scripts/run.js` CLI with a Commander-based `scripts/run.mjs` that exposes `lint` and `format` subcommands (wrapping `biome check` and `biome check --write`), and add `commander` as a runtime dependency
- Update tailwind.css

## 4.1.11

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Update files
- Cleanup website deps

## 4.1.10

### Patch Changes

- Update octokit.ts

## 4.1.9

### Patch Changes

- Sync the shipped `biome.json` with the ruleset used by next-forge: turn off `noNodejsModules`, `noCommonJs`, `noSecrets`, `useConsistentCurlyBraces`, `noNamespaceImport`, `useNamingConvention`, `noArrayIndexKey`, `noBarrelFile`, and `noReExportAll`; configure `useSortedClasses` with `className`/`clsx`/`cva`/`tw`/`twMerge`/`cn`/`twJoin` recognition and a safe auto-fix

## 4.1.8

### Patch Changes

- Update push.yaml
- Bump cross-spawn from 7.0.3 to 7.0.6 in /website [#145](https://github.com/haydenbleasel/ultracite/pull/145)

## 4.1.7

### Patch Changes

- Update README.md
- Ship a `bin` entry (`ultracite` → `scripts/run.js`) with a minimal CLI that runs `npx biome check --write ./`, so users can invoke `npx ultracite` instead of calling Biome directly (#130)

## 4.1.6

### Patch Changes

- Bump deps
- Update `biome.json`
- Update `pnpm-lock.yaml`
- Bump micromatch from 4.0.7 to 4.0.8 in /website [#144](https://github.com/haydenbleasel/ultracite/pull/144)

## 4.1.5

### Patch Changes

- Bump biome

## 4.1.4

### Patch Changes

- Disable `useExplicitFunctionReturnType` and `useComponentExportOnlyModules` in the shipped `biome.json`; both were firing on too much valid TS/React code to be defaults (#142, #143)

## 4.1.3

### Patch Changes

- Update Biome
- Update `biome.json`

## 4.1.2

### Patch Changes

- Bump deps

## 4.1.1

### Patch Changes

- Update website

## 4.1.0

### Minor Changes

- Biome 1.9.0 [#141](https://github.com/haydenbleasel/ultracite/pull/141)

## 4.0.6

### Patch Changes

- Update tailwind.css

## 4.0.5

### Patch Changes

- Update README.md

## 4.0.4

### Patch Changes

- Update README.md

## 4.0.3

### Patch Changes

- Update README.md

## 4.0.2

### Patch Changes

- Disable `useExplicitLengthCheck`

## 4.0.1

### Patch Changes

- Disable `useSimplifiedLogicExpression`

## 4.0.0

### Major Changes

- Switch from ESLint, Prettier and Stylelint to Biome [#140](https://github.com/haydenbleasel/ultracite/pull/140)

## 3.9.11

### Patch Changes

- Fix website lockfile
- Turn off `github/unescaped-html-literal` and `unicorn/prefer-dom-node-dataset` — both conflicted with other rules in the config

## 3.9.10

### Patch Changes

- Ignore .next and .turbo folders by default
- Ignore dist and build folders by default

## 3.9.9

### Patch Changes

- Update settings.json
- Bump website deps
- Remove `useAsync` from exhaustive deps

## 3.9.8

### Patch Changes

- Update README.md

## 3.9.7

### Patch Changes

- Update inspector
- Rewrite the ESLint core rules config to extend `@eslint/js`'s `configs.all.rules` and override only a handful of rules (`id-length`, `max-*`, `no-ternary`, `prefer-destructuring`, `sort-imports`, etc.) instead of hand-listing every rule

## 3.9.6

### Patch Changes

- Update next.config.mjs

## 3.9.5

### Patch Changes

- Add Inspector to website

## 3.9.4

### Patch Changes

- Update README.md

## 3.9.3

### Patch Changes

- Update README.md

## 3.9.2

### Patch Changes

- Correct the `main` field in `package.json` so Ultracite resolves to the bundled ESLint config entrypoint

## 3.9.1

### Patch Changes

- Update README.md

## 3.9.0

### Minor Changes

- Add `@tanstack/eslint-plugin-query` [#137](https://github.com/haydenbleasel/ultracite/pull/137)

## 3.8.6

### Patch Changes

- Disable `unicorn/no-array-callback-reference`

## 3.8.5

### Patch Changes

- Disable `sonarjs/elseif-without-else`

## 3.8.4

### Patch Changes

- Revert `eslint-plugin-unused-imports` to ESLint 8 compatible version

## 3.8.3

### Patch Changes

- Swap no-undef-init for `unicorn/no-null`

## 3.8.2

### Patch Changes

- Disable `no-undef-init` (interferes with `unicorn/no-null`

## 3.8.1

### Patch Changes

- Add documentation on monorepos

## 3.8.0

### Minor Changes

- Add `eslint-plugin-github` [#136](https://github.com/haydenbleasel/ultracite/pull/136)

## 3.7.4

### Patch Changes

- Update unicorn's preventAbbreviations allowList for Next.js

## 3.7.3

### Patch Changes

- Fix release pagination

## 3.7.2

### Patch Changes

- Disable `unicorn/no-keyword-prefix` for React className

## 3.7.1

### Patch Changes

- Update README.md

## 3.7.0

### Minor Changes

- Add `eslint-plugin-unicorn` [#135](https://github.com/haydenbleasel/ultracite/pull/135)

## 3.6.2

### Patch Changes

- Add styles for GitHub Markdown alerts

## 3.6.1

### Patch Changes

- Improve page design

## 3.6.0

### Minor Changes

- Add `eslint-plugin-compat` [#134](https://github.com/haydenbleasel/ultracite/pull/134)

## 3.5.2

### Patch Changes

- Update README.md

## 3.5.1

### Patch Changes

- Update README.md
- Update settings.json
- Add React / React DOM devDeps
- Bump deps

## 3.5.0

### Minor Changes

- Add `eslint-plugin-html` [#133](https://github.com/haydenbleasel/ultracite/pull/133)

## 3.4.2

### Patch Changes

- Misc fix

## 3.4.1

### Patch Changes

- Bundle release notes on website on the same day

## 3.4.0

### Minor Changes

- Add SonarJS plugin [#132](https://github.com/haydenbleasel/ultracite/pull/132)
- Upgrade GitHub Actions workflow

## 3.3.7

### Patch Changes

- Update README.md

## 3.3.6

### Patch Changes

- Create apple-icon.png

## 3.3.5

### Patch Changes

- Add better feature definitions to README

## 3.3.4

### Patch Changes

- Update README.md

## 3.3.3

### Patch Changes

- Add an `exports` map to `package.json` so consumers can import `ultracite` (ESLint), `ultracite/prettier`, and `ultracite/stylelint` as separate entrypoints

## 3.3.2

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Document the file-based setup (`eslint.config.mjs`, `prettier.config.mjs`, `stylelint.config.mjs` with `export { default } from 'ultracite/...'`) and drop the old `package.json`-embedded `prettier`/`stylelint` keys
- Rename `prettier.js` / `stylelint.js` to `prettier.config.mjs` / `stylelint.config.mjs` and convert them from `module.exports =` to ESM `export default`

## 3.3.1

### Patch Changes

- Add `prettier.js`/`stylelint.js` to the tsup entry list and disable code splitting so each config bundles as a single output file

## 3.3.0

### Minor Changes

- Bundle [#131](https://github.com/haydenbleasel/ultracite/pull/131)

## 3.2.5

### Patch Changes

- Add Vercel Analytics to site

## 3.2.4

### Patch Changes

- Remove logo from readme

## 3.2.3

### Patch Changes

- Fix baseUrl on website

## 3.2.2

### Patch Changes

- Bump the pinned Ultracite version in the website's own `package.json` so the docs build against the current release

## 3.1.12

### Patch Changes

- Rebrand from `eslint-config-harmony` to `ultracite` [#129](https://github.com/haydenbleasel/ultracite/pull/129)
- Update `package.json`

## 3.1.11

### Patch Changes

- Update README.md

## 3.1.10

### Patch Changes

- Update README.md

## 3.1.9

### Patch Changes

- Update README.md

## 3.1.8

### Patch Changes

- Update README.md

## 3.1.7

### Patch Changes

- Create SECURITY.md
- Create license.md

## 3.1.6

### Patch Changes

- Drop `stylelint-config-prettier` and the `prettier/prettier` rule — Stylelint 15 stopped bundling conflicting formatting rules, so the Prettier compatibility shim is no longer needed. Replace the removed `declaration-block-trailing-semicolon` with `declaration-property-value-no-unknown`

## 3.1.5

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Remove ESLint 8.53 deprecated rules
- Bump deps
- Update settings.json

## 3.1.4

### Patch Changes

- Temporarily disable eslint-config-tailwindcss

## 3.1.3

### Patch Changes

- Bump deps

## 3.1.2

### Patch Changes

- Update README.md

## 3.1.1

### Patch Changes

- Update tailwindcss.mjs

## 3.1.0

### Minor Changes

- Add support for Tailwind rules [#127](https://github.com/haydenbleasel/ultracite/pull/127)

## 3.0.9

### Patch Changes

- Allow the single-letter identifiers `x`, `y`, `z` through ESLint's `id-length` rule, for code working with geometry/coordinate systems

## 3.0.8

### Patch Changes

- Bump deps

## 3.0.7

### Patch Changes

- Set `settings.react.version = 'detect'` in `eslint.config.mjs` so `eslint-plugin-react` auto-detects the consumer's installed React version

## 3.0.6

### Patch Changes

- Update README.md

## 3.0.5

### Patch Changes

- Update README.md
- Bump `@babel/traverse` from 7.23.0 to 7.23.2 [#126](https://github.com/haydenbleasel/ultracite/pull/126)

## 3.0.4

### Patch Changes

- Switch `@typescript-eslint/eslint-plugin` imports from namespace (`import * as typescript`) to default imports to match the plugin's ESM export shape
- Bump deps

## 3.0.3

### Patch Changes

- Switch from Yarn to pnpm, upgrade workflow

## 3.0.2

### Patch Changes

- Update eslint.config.mjs

## 3.0.1

### Patch Changes

- Update eslint.config.mjs

## 3.0.0

### Major Changes

- V3 [#125](https://github.com/haydenbleasel/ultracite/pull/125)
- Update push.yaml
- Create FUNDING.yml
- Bump postcss from 8.4.24 to 8.4.31 [#124](https://github.com/haydenbleasel/ultracite/pull/124)

## 2.5.3

### Patch Changes

- Automatically remove unused imports

## 2.5.2

### Patch Changes

- Configure `jsx-a11y/label-has-associated-control` to recognize custom component names (`Label`, `Input`, `Select`, `Textarea`, `Checkbox`, `Radio`) with a depth of 3; the rule previously only matched native HTML elements

## 2.5.1

### Patch Changes

- Update README.md

## 2.5.0

### Minor Changes

- Add Storybook [#123](https://github.com/haydenbleasel/ultracite/pull/123)
- Bump word-wrap from 1.2.3 to 1.2.4 in /website [#122](https://github.com/haydenbleasel/ultracite/pull/122)
- Bump semver from 6.3.0 to 6.3.1 in /website [#121](https://github.com/haydenbleasel/ultracite/pull/121)
- Bump semver from 6.3.0 to 6.3.1 [#120](https://github.com/haydenbleasel/ultracite/pull/120)

## 2.4.6

### Patch Changes

- Bump `eslint-plugin-prettier` to `5.0.0-alpha.2` to pick up `synckit` support and restore compatibility with newer Prettier / ESLint flat configs

## 2.4.5

### Patch Changes

- Bump deps
- Bump stylelint from 15.8.0 to 15.10.1 [#119](https://github.com/haydenbleasel/ultracite/pull/119)
- Bump stylelint from 15.8.0 to 15.10.1 in /website [#118](https://github.com/haydenbleasel/ultracite/pull/118)

## 2.4.4

### Patch Changes

- Fix layout bug

## 2.4.3

### Patch Changes

- Fix up images and responsive layout

## 2.4.2

### Patch Changes

- Create favicon.ico

## 2.4.1

### Patch Changes

- Fix footer issue

## 2.4.0

### Minor Changes

- Enhance website, general updates [#116](https://github.com/haydenbleasel/ultracite/pull/116)

## 2.3.1

### Patch Changes

- Disable the `@typescript-eslint/*` stylistic/formatting rules (`block-spacing`, `brace-style`, `comma-dangle`, `indent`, `key-spacing`, `keyword-spacing`, `member-delimiter-style`, `quotes`, `semi`, `space-*`, `type-annotation-spacing`, etc.) that conflict with Prettier's formatting output

## 2.3.0

### Minor Changes

- Migrate to opt-in config [#115](https://github.com/haydenbleasel/ultracite/pull/115)

## 2.2.8

### Patch Changes

- Update README.md

## 2.2.7

### Patch Changes

- Remove AudioWorkletGlobalScope

## 2.2.6

### Patch Changes

- Attempt to patch AudioWorkletGlobalScope issue

## 2.2.5

### Patch Changes

- Create website [#114](https://github.com/haydenbleasel/ultracite/pull/114)

## 2.2.4

### Patch Changes

- Add Typescript import resolver

## 2.2.3

### Patch Changes

- Re-enable `eslint-plugin-import` and set `parserOptions.ecmaVersion = 'latest'` / `sourceType = 'module'` on the flat config so import rules parse modern ESM syntax correctly

## 2.2.2

### Patch Changes

- Register `.ts` and `.tsx` extensions with `import/parsers.espree` in the ESLint config so `eslint-plugin-import` parses TypeScript files through espree (workaround for import-js/eslint-plugin-import#2556)

## 2.1.3

### Patch Changes

- Bump version
- Re-enable `eslint-plugin-import` throughout the flat config (was commented out awaiting upstream fixes) and move the `AudioWorkletGlobalScope` globals patch up to a top-level `globals.browser` adjustment
- Disable ESLint's core `sort-imports` (eslint/eslint#11542) and configure `import/order` with explicit group ordering `builtin → external → internal → parent → sibling → index → object → type`

## 2.1.2

### Patch Changes

- Re-enable sorted imports

## 2.0.12

### Patch Changes

- Split the Yarn install step out of the `auto shipit` release step in the push workflow so dependencies install as a distinct, cacheable job step

## 2.0.11

### Patch Changes

- Update push.yaml
- Bump deps
- Delete dependabot.yaml
- Patch AudioWorkletGlobalScope issue
- Bump `@typescript-eslint/parser` from 5.50.0 to 5.57.0 [#112](https://github.com/haydenbleasel/ultracite/pull/112)
- Bump prettier-plugin-tailwindcss from 0.2.2 to 0.2.6 [#111](https://github.com/haydenbleasel/ultracite/pull/111)
- Bump `@next/eslint-plugin-next` from 13.1.6 to 13.2.4 [#110](https://github.com/haydenbleasel/ultracite/pull/110)
- Bump eslint from 8.33.0 to 8.37.0 [#109](https://github.com/haydenbleasel/ultracite/pull/109)
- Bump prettier from 2.8.3 to 2.8.7 [#108](https://github.com/haydenbleasel/ultracite/pull/108)
- Bump jest from 29.4.1 to 29.5.0 [#105](https://github.com/haydenbleasel/ultracite/pull/105)
- Bump stylelint-config-prettier from 9.0.4 to 9.0.5 [#101](https://github.com/haydenbleasel/ultracite/pull/101)
- Bump stylelint-prettier from 2.0.0 to 3.0.0 [#94](https://github.com/haydenbleasel/ultracite/pull/94)

## 2.0.10

### Patch Changes

- Add FAQ

## 2.0.9

### Patch Changes

- Add Cypress support
- Bump `@typescript-eslint/parser` from 5.48.1 to 5.50.0 [#88](https://github.com/haydenbleasel/ultracite/pull/88)
- Bump jest from 29.3.1 to 29.4.1 [#86](https://github.com/haydenbleasel/ultracite/pull/86)
- Bump eslint-plugin-react from 7.32.0 to 7.32.2 [#87](https://github.com/haydenbleasel/ultracite/pull/87)
- Bump eslint-plugin-import from 2.27.4 to 2.27.5 [#89](https://github.com/haydenbleasel/ultracite/pull/89)
- Bump `@next/eslint-plugin-next` from 13.1.2 to 13.1.6 [#90](https://github.com/haydenbleasel/ultracite/pull/90)
- Bump typescript from 4.9.4 to 4.9.5 [#91](https://github.com/haydenbleasel/ultracite/pull/91)
- Bump `@typescript-eslint/eslint-plugin` from 5.48.1 to 5.50.0 [#92](https://github.com/haydenbleasel/ultracite/pull/92)
- Bump prettier-plugin-tailwindcss from 0.2.1 to 0.2.2 [#93](https://github.com/haydenbleasel/ultracite/pull/93)
- Bump eslint from 8.31.0 to 8.33.0 [#85](https://github.com/haydenbleasel/ultracite/pull/85)

## 2.0.8

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Fix typo

## 2.0.7

### Patch Changes

- Fix typo

## 2.0.6

### Patch Changes

- Temporarily disable eslint-plugin-import

## 2.0.5

### Patch Changes

- Bump deps

## 2.0.4

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Add import/resolver settings

## 2.0.3

### Patch Changes

- Update README.md

## 2.0.2

### Patch Changes

- Update `package.json`

## 1.1.10

### Patch Changes

- V2 [#83](https://github.com/haydenbleasel/ultracite/pull/83)
- Fix typo
- Ensure package is public
- Remove tsup, fix typo
- Bump json5 from 1.0.1 to 1.0.2 [#84](https://github.com/haydenbleasel/ultracite/pull/84)
- Bump `@typescript-eslint/eslint-plugin` from 5.42.1 to 5.47.1 [#79](https://github.com/haydenbleasel/ultracite/pull/79)
- Bump eslint-plugin-react from 7.31.10 to 7.31.11 [#69](https://github.com/haydenbleasel/ultracite/pull/69)
- Bump eslint-plugin-jest from 27.1.5 to 27.2.0 [#73](https://github.com/haydenbleasel/ultracite/pull/73)
- Bump eslint from 8.27.0 to 8.31.0 [#74](https://github.com/haydenbleasel/ultracite/pull/74)
- Bump prettier from 2.7.1 to 2.8.1 [#75](https://github.com/haydenbleasel/ultracite/pull/75)
- Bump `@next/eslint-plugin-next` from 13.0.3 to 13.1.1 [#76](https://github.com/haydenbleasel/ultracite/pull/76)
- Bump prettier-plugin-tailwindcss from 0.1.13 to 0.2.1 [#77](https://github.com/haydenbleasel/ultracite/pull/77)
- Bump stylelint from 14.14.1 to 14.16.1 [#78](https://github.com/haydenbleasel/ultracite/pull/78)
- Bump `@typescript-eslint/parser` from 5.42.1 to 5.47.1 [#80](https://github.com/haydenbleasel/ultracite/pull/80)
- Bump eslint-plugin-n from 15.5.1 to 15.6.0 [#81](https://github.com/haydenbleasel/ultracite/pull/81)
- Bump typescript from 4.8.4 to 4.9.4 [#82](https://github.com/haydenbleasel/ultracite/pull/82)

## 1.1.9

### Patch Changes

- Allow finally in promises

## 1.1.8

### Patch Changes

- Turn off `n/no-missing-import` and `n/file-extension-in-import` — both fire constantly in TypeScript projects where imports resolve through the TS path map rather than literal file paths

## 1.1.7

### Patch Changes

- Update the ESLint `plugins` array from `'node'` to `'n'` to match the plugin rename from `eslint-plugin-node` to `eslint-plugin-n`

## 1.1.6

### Patch Changes

- Replace eslint-plugin-node with eslint-plugin-n

## 1.1.5

### Patch Changes

- Set `parserOptions.ecmaVersion = 'latest'` in the ESLint config so the parser accepts modern ES syntax

## 1.1.4

### Patch Changes

- Register `node` in the ESLint `plugins` array — the `n/*` rules defined in the config had no plugin declaration to bind to

## 1.1.3

### Patch Changes

- Bump deps, disable `promise/no-native`
- Bump `@typescript-eslint/parser` from 5.42.0 to 5.42.1 [#60](https://github.com/haydenbleasel/ultracite/pull/60)
- Bump stylelint-config-standard from 26.0.0 to 29.0.0 [#61](https://github.com/haydenbleasel/ultracite/pull/61)

## 1.1.2

### Patch Changes

- Add missing jest deps

## 1.0.32

### Patch Changes

- Update description, bump minor version
- Add eslint-plugin-node
- Add eslint-plugin-promise
- Fix devDeps -> peerDeps
- Bump `@typescript-eslint/eslint-plugin` from 5.36.1 to 5.42.1 [#62](https://github.com/haydenbleasel/ultracite/pull/62)
- Bump stylelint-config-idiomatic-order from 8.1.0 to 9.0.0 [#45](https://github.com/haydenbleasel/ultracite/pull/45)
- Bump typescript from 4.8.2 to 4.8.4 [#46](https://github.com/haydenbleasel/ultracite/pull/46)
- Bump stylelint-config-standard from 26.0.0 to 28.0.0 [#50](https://github.com/haydenbleasel/ultracite/pull/50)
- Bump eslint-plugin-jest from 27.0.1 to 27.1.3 [#53](https://github.com/haydenbleasel/ultracite/pull/53)
- Bump `@typescript-eslint/parser` from 5.36.1 to 5.42.0 [#55](https://github.com/haydenbleasel/ultracite/pull/55)
- Bump eslint from 8.23.0 to 8.26.0 [#56](https://github.com/haydenbleasel/ultracite/pull/56)
- Bump `@next/eslint-plugin-next` from 12.2.5 to 13.0.1 [#57](https://github.com/haydenbleasel/ultracite/pull/57)
- Bump eslint-plugin-react from 7.31.1 to 7.31.10 [#58](https://github.com/haydenbleasel/ultracite/pull/58)
- Bump stylelint from 14.11.0 to 14.14.0 [#59](https://github.com/haydenbleasel/ultracite/pull/59)

## 1.0.31

### Patch Changes

- Fix typo

## 1.0.30

### Patch Changes

- Add jest install to docs

## 1.0.29

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Fix prefix for jest rules

## 1.0.28

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Fix typo

## 1.0.27

### Patch Changes

- Bump runner to Node 16
- Add core Jest support
- Bump `@next/eslint-plugin-next` from 12.2.3 to 12.2.5 [#36](https://github.com/haydenbleasel/ultracite/pull/36)
- Bump eslint from 8.21.0 to 8.23.0 [#37](https://github.com/haydenbleasel/ultracite/pull/37)
- Bump `@typescript-eslint/parser` from 5.31.0 to 5.36.1 [#38](https://github.com/haydenbleasel/ultracite/pull/38)
- Bump stylelint from 14.9.1 to 14.11.0 [#39](https://github.com/haydenbleasel/ultracite/pull/39)
- Bump `@typescript-eslint/eslint-plugin` from 5.31.0 to 5.36.1 [#40](https://github.com/haydenbleasel/ultracite/pull/40)
- Bump typescript from 4.7.4 to 4.8.2 [#41](https://github.com/haydenbleasel/ultracite/pull/41)
- Bump eslint-plugin-react from 7.30.1 to 7.31.1 [#42](https://github.com/haydenbleasel/ultracite/pull/42)
- Bump `@typescript-eslint/eslint-plugin` from 5.30.0 to 5.31.0 [#29](https://github.com/haydenbleasel/ultracite/pull/29)
- Bump eslint from 8.18.0 to 8.21.0 [#30](https://github.com/haydenbleasel/ultracite/pull/30)
- Bump eslint-plugin-jsx-a11y from 6.6.0 to 6.6.1 [#31](https://github.com/haydenbleasel/ultracite/pull/31)
- Bump `@next/eslint-plugin-next` from 12.2.0 to 12.2.3 [#32](https://github.com/haydenbleasel/ultracite/pull/32)
- Bump prettier-plugin-tailwindcss from 0.1.11 to 0.1.13 [#33](https://github.com/haydenbleasel/ultracite/pull/33)
- Bump `@typescript-eslint/parser` from 5.30.0 to 5.31.0 [#34](https://github.com/haydenbleasel/ultracite/pull/34)

## 1.0.26

### Patch Changes

- Update README.md

## 1.0.25

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Comment out `@next/next/no-assign-module-variable` in the Next preset; the rule had been deprecated and was failing with an unknown-rule error

## 1.0.24

### Patch Changes

- Bump deps
- Update eslint-next.js

## 1.0.23

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Add react-native plugin dependency

## 1.0.22

### Patch Changes

- Split the ESLint config into `eslint.js` (core), `eslint-next.js` (Next.js-specific `@next/next/*` rules, extending core), and `eslint-expo.js` (React Native rules + `react-native` plugin, extending core) so consumers extend only what they need

## 1.0.21

### Patch Changes

- Switch the `stylelint` entry in `package.json` from a bare string (`./stylelint.js`) to Stylelint's object form (`{ extends: "./stylelint.js" }`) so Stylelint actually picks up the shared config
- Bump `@typescript-eslint/parser` from 5.22.0 to 5.27.0 [#24](https://github.com/haydenbleasel/ultracite/pull/24)
- Bump typescript from 4.6.4 to 4.7.2 [#28](https://github.com/haydenbleasel/ultracite/pull/28)
- Bump prettier-plugin-tailwindcss from 0.1.10 to 0.1.11 [#27](https://github.com/haydenbleasel/ultracite/pull/27)
- Bump eslint from 8.15.0 to 8.16.0 [#26](https://github.com/haydenbleasel/ultracite/pull/26)
- Bump eslint-plugin-react from 7.29.4 to 7.30.0 [#25](https://github.com/haydenbleasel/ultracite/pull/25)
- Bump stylelint from 14.8.2 to 14.8.5 [#23](https://github.com/haydenbleasel/ultracite/pull/23)
- Bump `@typescript-eslint/eslint-plugin` from 5.22.0 to 5.27.0 [#22](https://github.com/haydenbleasel/ultracite/pull/22)

## 1.0.20

### Patch Changes

- Allow HTTP header literals to break naming convention [#21](https://github.com/haydenbleasel/ultracite/pull/21)

## 1.0.19

### Patch Changes

- Merge branch 'main' of https://github.com/haydenbleasel/ultracite
- Use `next/core-web-vitals` instead of custom config
- Revert "Attempt fixing Next format"

## 1.0.18

### Patch Changes

- Attempt to register the Next.js ESLint plugin under the short `next/*` prefix instead of `@next/next/*` (reverted in v1.0.19 in favor of `next/core-web-vitals`)

## 1.0.17

### Patch Changes

- Remove extended Next configs, fix duplicate rules

## 1.0.16

### Patch Changes

- Fix package lockfile
- Drop `@next/next/no-assign-module-variable` and `@next/next/no-before-interactive-script-outside-document` from the Next preset; add `@next/next/link-passhref` and `@next/next/no-script-in-document`
- Bump deps

## 1.0.15

### Patch Changes

- Expand the Next preset with the current Next 12.1 rule set: `inline-script-id`, `next-script-for-ga`, `no-assign-module-variable`, `no-before-interactive-script-outside-document`, `no-duplicate-head`, `no-head-element`, `no-script-component-in-head`, `no-server-import-in-page`
- Bump `@typescript-eslint/parser` from 5.19.0 to 5.21.0 [#17](https://github.com/haydenbleasel/ultracite/pull/17)
- Bump eslint-plugin-import from 2.25.4 to 2.26.0 [#11](https://github.com/haydenbleasel/ultracite/pull/11)
- Bump stylelint from 14.6.1 to 14.8.1 [#12](https://github.com/haydenbleasel/ultracite/pull/12)
- Bump prettier from 2.6.1 to 2.6.2 [#13](https://github.com/haydenbleasel/ultracite/pull/13)
- Bump prettier-plugin-tailwindcss from 0.1.8 to 0.1.10 [#14](https://github.com/haydenbleasel/ultracite/pull/14)
- Bump eslint from 8.12.0 to 8.14.0 [#15](https://github.com/haydenbleasel/ultracite/pull/15)
- Bump eslint-config-next from 12.1.4 to 12.1.5 [#16](https://github.com/haydenbleasel/ultracite/pull/16)
- Bump `@typescript-eslint/eslint-plugin` from 5.17.0 to 5.21.0 [#18](https://github.com/haydenbleasel/ultracite/pull/18)
- Bump eslint-plugin-react-hooks from 4.4.0 to 4.5.0 [#19](https://github.com/haydenbleasel/ultracite/pull/19)
- Bump typescript from 4.6.3 to 4.6.4 [#20](https://github.com/haydenbleasel/ultracite/pull/20)

## 1.0.14

### Patch Changes

- Update README.md
- Remove React dependency
- Bump `@typescript-eslint/parser` from 5.16.0 to 5.19.0 [#10](https://github.com/haydenbleasel/ultracite/pull/10)
- Bump `@typescript-eslint/eslint-plugin` from 5.16.0 to 5.17.0 [#6](https://github.com/haydenbleasel/ultracite/pull/6)
- Bump stylelint from 14.6.0 to 14.6.1 [#7](https://github.com/haydenbleasel/ultracite/pull/7)
- Bump eslint-plugin-react-hooks from 4.3.0 to 4.4.0 [#8](https://github.com/haydenbleasel/ultracite/pull/8)
- Bump prettier from 2.6.0 to 2.6.1 [#2](https://github.com/haydenbleasel/ultracite/pull/2)
- Bump eslint from 8.11.0 to 8.12.0 [#3](https://github.com/haydenbleasel/ultracite/pull/3)
- Bump eslint-config-next from 12.1.0 to 12.1.4 [#9](https://github.com/haydenbleasel/ultracite/pull/9)
- Bump minimist from 1.2.5 to 1.2.6 [#1](https://github.com/haydenbleasel/ultracite/pull/1)

## 1.0.13

### Patch Changes

- Update README.md

## 1.0.12

### Patch Changes

- Add Typescript to peerDeps
- Fix devDeps, peerDeps, file formatting and installation

## 1.0.11

### Patch Changes

- Move files to root folder

## 1.0.10

### Patch Changes

- Update README.md

## 1.0.9

### Patch Changes

- Document that consumers need to set `parserOptions.project = './tsconfig.json'` alongside the Harmony `extends`, so type-aware TypeScript rules resolve correctly

## 1.0.8

### Patch Changes

- Add snake_case support for APIs, disable misused-promises error

## 1.0.7

### Patch Changes

- Add publishConfig

## 1.0.6

### Patch Changes

- Add VS Code extensions

## 1.0.5

### Patch Changes

- Temporarily document the configs with explicit `./node_modules/@haydenbleasel/harmony/src/<name>.js` paths in place of the short `@haydenbleasel/harmony/<name>` package-import form, as a workaround until the `exports` map resolved correctly in all tools

## 1.0.4

### Patch Changes

- Prefix the `exports` keys in `package.json` with `./` (`./eslint`, `./prettier`, `./stylelint`) so Node resolves `@haydenbleasel/harmony/eslint` etc. correctly

## 1.0.3

### Patch Changes

- Remove index file, expose multiple exports

## 1.0.2

### Patch Changes

- Run auto init, generate labels

## 1.0.1

### Patch Changes

- Fix deploy script
- Fix release
- Add Dependabot and Release config, update package name
- Eat own dogfood
- Improve README
- Create VSCode settings file
- Update description
- Create README.md
- Create Stylelint configuration
- Create Prettier configuration
- Create ESLint configuration
- Initial commit
