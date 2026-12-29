# Accessibility

Ultracite is a command-line tool, a set of lint presets, and a documentation site at [ultracite.ai](https://www.ultracite.ai). Everyone should be able to install it, read its docs and contribute to it. That includes people who use a screen reader, magnification, voice control or only a keyboard, and people who need less motion or more contrast.

Ultracite also checks other people's code for accessibility problems. The presets turn on accessibility lint rules, and the agent rules that `ultracite init` writes ask coding agents for accessible markup. So a barrier in the code Ultracite checks can be an Ultracite issue too: a rule that misses one, or a rule that reports code that's fine.

This document covers what we work toward, what we ask of contributors, how to report a barrier, what happens after you do, and what we know doesn't work well yet.

## Priorities

For the docs site, we aim for [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA. That is a goal, not a claim. Nobody has formally evaluated the site against it.

Here is what we prioritise, and where each one stands:

- **Setup without menus.** `ultracite init` can run without a single menu. Flags answer its questions, and `--yes` takes the default for any question no flag answers, so setup can be one command with nothing to navigate. In CI, or when there's no terminal to answer in, init takes the defaults without asking. `ultracite init --help` lists the flags.
- **Output you can read without colour.** Ultracite's own messages say what happened in words, and mark each line with a symbol as well as a colour. They drop colour when the `NO_COLOR` environment variable is set, or when output goes to a file or another program. `ultracite init --quiet` prints only warnings and errors, and hides the progress spinners.
- **Linter output you can change.** `check` and `fix` print the report of the linter underneath. Ultracite passes any flag it doesn't use on to that linter, so you can ask it for a different reporter, such as JSON.
- **A site that works from the keyboard.** Every link and control on the site should be reachable with Tab and usable with Enter, Space or the arrow keys, with a visible focus ring. Each page starts with a "Skip to content" link.
- **Pages that make sense to a screen reader.** We use native HTML elements, keep headings in order, give meaningful images alt text, and label controls.
- **Motion you can turn off.** The animated agent session on the homepage plays once and has a replay button. When your system asks for reduced motion, it doesn't play, and you see the finished session instead.
- **Docs as plain text.** Every docs page is also served as Markdown. Add `.md` to its URL, or request it with an `Accept: text/markdown` header.

## Contributor expectations

### The docs site (`apps/docs`)

- Use native elements (`<button>`, `<a>`, `<nav>`, `<label>`) before reaching for ARIA.
- Keep heading levels in order. Blume renders the page title as the `h1`, so page content starts at `##`.
- Give an image that carries meaning alt text that says what it shows. Give a decorative image `alt=""`.
- Write link text that makes sense on its own, not "click here".
- Don't use colour as the only way to show a state or a difference.
- Put animation behind `prefers-reduced-motion`, and make sure the page is complete without it.
- Try any new interactive element with a keyboard. Tab to it, use it with Enter, Space or the arrow keys, and check that you can always see where focus is.
- Run `bun run build` and then `bun run audit` in `apps/docs`. The audit reports missing alt text, skipped heading levels, a missing page language, and theme colours below AA contrast. `bun run check` won't catch these, because Oxlint doesn't read the markup in `.astro` files.

### The CLI (`packages/cli/src`)

- Give every new `init` question a default that `--yes` takes, and a flag when people will want an answer other than the default.
- Say a result in words. Colour and symbols can back it up, but they can't carry it alone.
- Print through `@clack/prompts` (`log`, `spinner`) like the rest of the CLI, so `NO_COLOR` and piped output keep working. Respect `--quiet`.

### The presets (`packages/cli/config`)

Accessibility rules go through the same process as every other rule, described in [AGENTS.md](AGENTS.md). Turning one off needs a comment saying why, and the changeset should say plainly that an accessibility rule is off.

### What to put in your pull request

For a change people will see or use, say in the pull request how you checked it: the audit output, a keyboard pass, and the screen reader and browser you used, if you used one. Screenshots and recordings help, but they aren't required. No CI job checks the site's accessibility yet, so review relies on these checks.

## Reporting accessibility issues

[Open an issue](https://github.com/haydenbleasel/ultracite/issues/new) and start the title with "Accessibility". Ultracite is open source, so reports are public issues, where anyone can follow the fix or add what they know.

Anything you can tell us helps, and none of it is required:

- What you were trying to do.
- Where it happened: the page URL, the command you ran, or the preset and rule.
- What happened, and what you expected to happen.
- Your operating system, browser or terminal, and any assistive technology you use, with versions if you know them.
- For the CLI or a preset, your Ultracite version (`npx ultracite --version`).
- For a lint rule, a short code sample, the linter and the framework.
- A screenshot or recording, if it's easy for you to make one.

You don't need to tell us about any disability, or work out what's causing the problem.

### Severity

Maintainers set the severity when they triage a report. You don't need to pick one.

- **Critical**: you can't complete a task, and there's no workaround. For example, a docs page's content can't be reached with a keyboard.
- **Serious**: you can complete the task only with a workaround or someone's help. For example, the site's search doesn't work with a screen reader, so you have to browse the sidebar instead.
- **Moderate**: the task takes more effort than it should. For example, a focus ring that's hard to see, link text that doesn't say where it goes, or a CLI message that only uses colour.
- **Minor**: an annoyance that doesn't stop you. For example, a decorative image that gets read aloud.

A lint rule that misses a barrier, or reports accessible code, is triaged like any other rule bug, weighed by how many projects and people it affects.

### How we respond

Ultracite is maintained by Hayden Bleasel with help from contributors. We don't give timelines for fixes. Here is what we can promise:

- We'll reply to say we've seen your report, and whether we can reproduce it.
- We won't ask you to prove the barrier or diagnose the cause.
- If there's a workaround, we'll tell you.
- Critical and serious barriers come before new features.
- If the cause is in a tool we depend on, such as a linter, a lint plugin, Blume (the docs framework) or Clack (the CLI's prompts), we'll file or link the issue there, record it in [our list of upstream findings](https://www.ultracite.ai/research/upstream), and keep yours open until the fix reaches Ultracite.
- When a fix ships, we'll tell you, and ask you to check it if you're willing.

Fixes to the CLI and presets ship in the next npm release, and the changelog lists them. The docs site deploys after each release, so a fix to the site goes live then too.

## Ownership and maintenance

Hayden Bleasel, Ultracite's maintainer, is responsible for accessibility. That means triaging reports, checking pull requests against the expectations above, and keeping this document accurate.

We review this document when the CLI's prompts or output change, when the site's design changes, and when an item under [Known limitations](#known-limitations) is fixed. If maintenance passes to someone else, this section will name them.

## Supported environments

- **The CLI** runs on the Node.js and Bun versions in the `engines` field of [packages/cli/package.json](packages/cli/package.json), on macOS, Linux and Windows. The `init` menus need a terminal that can move the cursor. Anywhere else, init runs without them.
- **The docs site** is built for current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile, in light and dark mode.
- **Assistive technology**: no screen reader and browser combination has been formally tested with the CLI or the site, so we don't list any as supported. We welcome reports from any combination.

## Known limitations

- **The `init` menus.** The questions in `ultracite init` are menus that redraw the terminal as you move through them, and screen readers may not announce the options or which ones are selected. To skip the menus, answer with flags and add `--yes` for the rest, for example `npx ultracite init --linter oxlint --yes`.
- **Progress spinners.** While init installs packages, a spinner animates on a single line, which some screen readers read out repeatedly or not at all. `--quiet` hides it.
- **Linter output.** `check` and `fix` show the underlying linter's own report, and that tool decides its layout and colour. Pass the linter's own flags to ask for a plainer reporter.
- **Accessibility rules differ by linter and framework.** Which rules run depends on the linter and the framework, and some have gaps on Solid and Qwik until fixes land in the linters. The [Accessibility section of the Languages page](https://www.ultracite.ai/docs/languages#accessibility) lists what each linter checks and the current gaps.
- **Videos on the Biome page.** The [Biome provider page](https://www.ultracite.ai/providers/biome) embeds two YouTube videos made by other people. Their captions are whatever YouTube and the creators provide, and there are no transcripts.

In December 2026, the audit's accessibility checks found no missing alt text, skipped heading levels, missing page language or low-contrast theme colours across the 492 pages in the site's build. The audit doesn't check the homepage's own colours, or whether anything works with a keyboard or a screen reader.

## Feedback and improvements

If something in this document is wrong, missing or hard to follow, open an issue or a pull request against it. To report a barrier you've run into, use [Reporting accessibility issues](#reporting-accessibility-issues), so that it gets triaged.
