import type { AgentPageContent } from "./types";

export const junie: AgentPageContent = {
  checked: { date: "2026-12-19", product: "Junie CLI", version: "26.12.2" },
  faqs: [
    {
      answer:
        "Yes. Junie uses `.junie/AGENTS.md` if it exists; otherwise it reads the project-root `AGENTS.md` together with `.junie/playbook.md` and any `.junie/rules/*.md`. That holds in Junie CLI and in JetBrains Air. `ultracite init --agents junie` writes Ultracite’s rules to the root file.",
      question: "Does Junie read AGENTS.md?",
    },
    {
      answer:
        "Look for a `.junie/AGENTS.md`. Junie uses it on its own, so the root file is skipped; merge the two, or point Junie at the root file. Junie CLI offers to create one when it first opens a project that has other agents’ instruction files. Also check that you trusted the project, since Junie doesn’t load an untrusted project’s guidelines.",
      question: "Why isn’t Junie following my AGENTS.md?",
    },
    {
      answer:
        "Junie CLI does: `SessionStart`, `ModelResolve`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `StopFailure`, `PermissionRequest` and `SessionEnd`. Hooks load from `~/.junie/config.json`, a `--config-location` file or an extension, never from the project’s own `.junie/config.json`, so Ultracite doesn’t configure Junie hooks. In Air, only `SessionStart`, `PreToolUse` and `SessionEnd` fire.",
      question: "Does Junie support hooks?",
    },
    {
      answer:
        "Pick Always allow when Junie CLI asks, or add a `prefix` rule for `npx ultracite` under `executables` in `~/.junie/allowlist.json`. Brave mode also skips the question: on Auto it approves commands a safety check judges safe, and on On it approves everything.",
      question: "How do I let Junie run ultracite without asking?",
    },
    {
      answer:
        "Yes. Set `guidelines-location` in `~/.junie/config.json`, or in the project’s `.junie/config.json` once you trust the project. A relative path resolves from the folder that holds that `config.json`. For one run, `--guidelines-filename` (or `JUNIE_GUIDELINES_FILENAME`) names a file in `.junie/` that Junie then uses on its own.",
      question: "Can I point Junie CLI at a different guidelines file?",
    },
    {
      answer:
        "JetBrains retired it. It’s off in 2026.3 IDEs, and on 2026.2 it stopped working on December 3, 2026. Junie now runs in JetBrains Air, which comes bundled with JetBrains IDEs from 2026.3, and JetBrains says your `.junie/` files carry over.",
      question: "What happened to the Junie IDE plugin?",
    },
  ],
  headline: "Junie reads AGENTS.md unless .junie has its own",
  highlights: [
    {
      body: "Junie CLI fires `PostToolUse` after a tool call succeeds, with the file’s absolute path in `tool_input.file_path` for `Write` and `Edit`; edits made with `apply_patch` need that name in the matcher. Exit with code 2 and Junie sends your stderr to the agent as feedback. The hook has to live in `~/.junie/config.json` or a `--config-location` file, since Junie ignores hooks in the project’s `.junie/config.json`.",
      title: "A PostToolUse hook can report back",
    },
    {
      body: "An allowlist rule approves a command only when every command in it is allowed: each side of `&&`, anything inside `$(…)` or backticks, and process substitutions. A command that spans several lines outside quotes always asks, and so does one with a part that reaches outside the project. Rules run top to bottom and the first match wins.",
      title: "Allowlists check every part of a command",
    },
    {
      body: "JetBrains Air connects to Junie over the Agent Client Protocol and loads the same `AGENTS.md`, `.junie/rules/` and skills as Junie CLI. Air’s sessions don’t fire `PostToolUse`, `Stop` or `PermissionRequest` hooks, so there the rules in `AGENTS.md` are the whole loop.",
      title: "Air runs the same Junie in your IDE",
    },
  ],
  intro:
    "Junie reads Ultracite’s rules from the project-root `AGENTS.md`, along with `.junie/rules/`, as long as there’s no `.junie/AGENTS.md` to take its place. That holds in Junie CLI and in JetBrains Air, which runs the same agent inside your IDE. Ultracite doesn’t set up a hook for Junie, so Junie runs `ultracite fix` and `ultracite check` when the rules tell it to, once you approve the command or allowlist it.",
  loop: {
    body: "Junie never runs hooks from a project’s own `.junie/config.json`, and Air’s sessions don’t fire `PostToolUse`, so Ultracite doesn’t set up a hook for Junie. The loop is the one in `AGENTS.md`, and in Junie CLI an allowlist rule saves you approving each `ultracite` run.",
    snippets: [
      {
        code: `{
  "defaultBehavior": "ask",
  "rules": {
    "executables": {
      "rules": [
        { "prefix": "npx ultracite", "action": "allow" }
      ]
    }
  }
}`,
        lang: "json",
        title: "~/.junie/allowlist.json",
      },
    ],
    steps: [
      "Junie edits files as it works through its plan.",
      "The rules in `AGENTS.md` tell it to run `npx ultracite fix`, which it does in the terminal.",
      "Junie asks before running the command unless it’s on the Action Allowlist or brave mode lets it through.",
      "It reads the output and fixes what `ultracite fix` couldn’t before handing the task back.",
    ],
    title: "Junie runs the checks AGENTS.md lists",
  },
  metaDescription:
    "Set up Ultracite for JetBrains Junie in Junie CLI and Air: rules in AGENTS.md, why a .junie/AGENTS.md hides them, and an allowlist rule for ultracite.",
  metaTitle: "Ultracite for Junie — AGENTS.md rules for JetBrains’ agent",
  related: ["codex", "augmentcode", "zencoder"],
  rules: {
    facts: [
      {
        label: "One project file",
        value:
          "When `.junie/AGENTS.md` exists, Junie uses it on its own, so the root `AGENTS.md` and `.junie/rules/` are skipped.",
      },
      {
        label: "Imports",
        value:
          "The first time Junie CLI opens a project, it looks for other agents’ instruction files and offers to import them into `.junie/AGENTS.md`, which then comes first.",
      },
      {
        label: "Global",
        value:
          "`~/.junie/AGENTS.md` (`%USERPROFILE%\\.junie\\AGENTS.md` on Windows) applies to every project in Junie CLI. Identical global and project content is used once.",
      },
      {
        label: "Precedence",
        value:
          "When global and project guidelines conflict, the project’s win. Both are included and marked so Junie can tell them apart.",
      },
      {
        label: "Trust",
        value:
          "Junie doesn’t load an untrusted project’s guidelines, skills or `.junie/config.json`. Headless runs don’t trust a project on their own: in CI, pass `--trust-project` or set `JUNIE_TRUST_PROJECT=true`.",
      },
      {
        label: "Config files",
        value:
          "`guidelines-location` in `~/.junie/config.json`, or in a trusted project’s `.junie/config.json`, points Junie CLI at another file. Command-line flags override both.",
      },
    ],
    lookup: [
      {
        note: "A file set with `guidelines-location` in `config.json`, or with `--guidelines-filename`, replaces the defaults below.",
        path: "Guidelines path",
      },
      {
        note: "If `.junie/AGENTS.md` exists, Junie uses it on its own and combines nothing else with it.",
        path: ".junie/AGENTS.md",
      },
      {
        note: "The project-root file `init` writes, read when there’s no `.junie/AGENTS.md`, together with `.junie/playbook.md` and every `.junie/rules/*.md`.",
        path: "AGENTS.md",
      },
      {
        note: "The legacy location (or a `.junie/guidelines/` folder), used only when none of the above exist.",
        path: ".junie/guidelines.md",
      },
      {
        note: "Junie CLI adds your global `AGENTS.md` from here to the project’s guidelines; the project wins on conflicts.",
        path: "~/.junie/AGENTS.md",
      },
    ],
    summary:
      "Junie takes one set of project guidelines, found in a fixed order, and Junie CLI adds your global file. The root `AGENTS.md` counts only when nothing ahead of it in that order exists.",
  },
  skills:
    "Junie loads skills from `.junie/skills/` and `.agents/skills/` in a trusted project, and from `~/.junie/skills/` and `~/.agents/skills/` in your home folder. Junie in Air reads the same folders. When you choose Junie, `init` installs the Ultracite skill into `.junie/skills/` as well as `.agents/skills/`, and `/skills` lists what Junie found.",
  sources: [
    {
      title: "Junie: Guidelines and memory",
      url: "https://junie.jetbrains.com/docs/guidelines-and-memory.html",
    },
    {
      title: "Junie: Environment variables",
      url: "https://junie.jetbrains.com/docs/environment-variables.html",
    },
    {
      title: "Junie: config.json",
      url: "https://junie.jetbrains.com/docs/junie-cli-configuration.html",
    },
    {
      title: "Junie: Headless mode",
      url: "https://junie.jetbrains.com/docs/junie-headless.html",
    },
    {
      title: "Junie: Hooks",
      url: "https://junie.jetbrains.com/docs/junie-cli-hooks.html",
    },
    {
      title: "Junie: Quickstart",
      url: "https://junie.jetbrains.com/docs/junie-cli.html",
    },
    {
      title: "Junie: Add commands to Action Allowlist",
      url: "https://junie.jetbrains.com/docs/action-allowlist-junie-cli.html",
    },
    {
      title: "Junie: Agent skills",
      url: "https://junie.jetbrains.com/docs/agent-skills.html",
    },
    {
      title: "Junie: Junie in JetBrains Air",
      url: "https://junie.jetbrains.com/docs/junie-in-air.html",
    },
    {
      title: "Junie by JetBrains",
      url: "https://junie.jetbrains.com/",
    },
    {
      title: "JetBrains Air: Air in IDEs",
      url: "https://www.jetbrains.com/help/air/air-in-ides-overview.html",
    },
    {
      title: "Junie releases on GitHub",
      url: "https://github.com/JetBrains/junie/releases",
    },
  ],
};
