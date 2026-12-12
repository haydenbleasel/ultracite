/**
 * The lines that open and close Ultracite's block in an instructions file.
 * init finds the block by them, so the text between can change from one
 * release to the next and still be replaced in place.
 */
export const RULES_START = "<!-- BEGIN:ultracite-agent-rules -->";
export const RULES_END = "<!-- END:ultracite-agent-rules -->";

/**
 * The block init writes for AI agents: how to run Ultracite and what to do
 * with what it reports. It doesn't list the rules, which the linter enforces
 * and reports by name. Every line under "Fixing what it reports" is a case
 * where agents were measured taking an edit that quiets the linter and leaves
 * the problem (research/agent-experiment); keep it to those. `ultracite` is
 * how the project runs its installed CLI, e.g. `npx ultracite` or
 * `pnpm exec ultracite`.
 */
export const getRules = (
  ultracite: string,
  providerName: string
) => `${RULES_START}

# Ultracite

This project lints and formats its code with Ultracite, which runs ${providerName}. The linter enforces the rules, so they aren't listed here. Run it and fix what it reports.

## Commands

- \`${ultracite} fix\` formats the code and applies the fixes the linter can make itself.
- \`${ultracite} check\` reports what's left and changes nothing.
- \`${ultracite} doctor\` checks the setup when a command won't run.

\`fix\` and \`check\` take file paths, such as \`${ultracite} fix src/app.ts\`. Use these commands instead of calling the linter or formatter directly, so the project's config applies.

## After you edit code

1. Run \`fix\` on the files you changed. Don't format by hand or with another tool.
2. Change the code to resolve whatever it still reports.
3. Run \`check\` on those files before you call the work done.

Leave problems in code you didn't touch, and say that you saw them.

## Fixing what it reports

- Fix the code, not the report. Write it the way the rule asks. Rewording a comment, renaming something or splitting a string until the rule stops matching isn't a fix.
- Don't add a disable comment, change the lint config, or use \`any\` or a type assertion to get past a rule, unless you're asked to.
- When a rule reports a bug, such as a promise nobody awaits, fix the behavior instead of hiding it.
- If a fix would change what the code does and that may not be wanted, stop and ask. Adding a hook dependency changes when an effect runs, making a lazy \`import()\` static changes when a module loads, and hoisting a regex with the \`g\` flag shares its position between calls.
- If the usual fix doesn't fit, leave the code and say why: a TODO that's still true, a long function that reads clearly from top to bottom, an order the code depends on.
- Make a clickable \`<div>\` a \`<button>\` or a link. Don't give the \`<div>\` a \`role\` and a key handler.
- Break an import cycle by moving the shared code into a module both sides import.

Configuration, presets and upgrades are covered by the \`ultracite\` skill, if you have it, and by https://www.ultracite.ai/llms.txt.

${RULES_END}
`;
