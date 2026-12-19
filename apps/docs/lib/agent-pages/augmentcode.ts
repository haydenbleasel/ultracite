import type { AgentPageContent } from "./types";

export const augmentcode: AgentPageContent = {
  checked: { date: "2026-12-19", product: "Auggie CLI", version: "1.3.0" },
  faqs: [
    {
      answer:
        "Yes, in the Auggie CLI and in the VS Code and JetBrains extensions. The workspace-root file is always included, and an `AGENTS.md` in a subfolder joins when Augment works on files under it. Auggie also loads one from the folder you start it in and from each folder above it.",
      question: "Does Augment Code read AGENTS.md?",
    },
    {
      answer:
        "Yes, but Auggie reads `CLAUDE.md` only from a folder that has no `AGENTS.md`; where both exist, it uses `AGENTS.md`. The IDE extensions look for both files in subfolders. If you keep both, make sure they agree on how the project lints and formats.",
      question: "Does Augment read CLAUDE.md as well?",
    },
    {
      answer:
        "Run `/rules` in an interactive Auggie session. It lists the rules Auggie loaded and the type of each.",
      question: "How do I see which rules Auggie loaded?",
    },
    {
      answer:
        "Auggie does: `PreToolUse`, `PostToolUse`, `Stop`, `SessionStart`, `SessionEnd`, `PromptSubmit` and `Notification`, configured in `settings.json`. A workspace’s `.augment/settings.json` and `.augment/settings.local.json` are read by the CLI only; the IDE extensions read `~/.augment/settings.json` and the system file. Ultracite doesn’t configure Augment hooks.",
      question: "Does Augment support hooks?",
    },
    {
      answer:
        "Type `$` and the rule’s name in your message, such as `$security-review`. For a rule in a subfolder, include the folder: `$frontend/react`. In the IDE extensions you @-mention the rule instead.",
      question: "How do I attach a Manual rule in Auggie?",
    },
    {
      answer:
        "Rules still come from `AGENTS.md`, so Ultracite’s setup is the same. Auggie 1.x renamed the shell tool to `bash` in permission rules and hook matchers, `--rules` to `--rule` (the old name still works), and `/<skill-name>` to `/skill:<skill-name>`. Permission rules recognize only some of the old tool names, so update yours.",
      question: "Does Auggie 1.x change anything for Ultracite?",
    },
  ],
  headline: "Augment reads every AGENTS.md on a file’s path",
  highlights: [
    {
      body: "`toolPermissions` in `.augment/settings.json` are honored by Auggie and by Cosmos cloud agents, though not by the IDE extensions. A `bash` rule with `shellInputRegex` allows or denies commands by pattern, and when policies disagree, the most restrictive rule wins. `/permissions` shows the active rules from every source.",
      title: "Permissions that apply in the cloud too",
    },
    {
      body: "`auggie --print` runs one instruction and exits, `--mode json` returns structured output and `@path` pulls a file into the instruction, so a CI job can ask Auggie to fix what `ultracite check` reports. Non-interactive mode may be off on enterprise agreements that don’t include it.",
      title: "Auggie runs headless",
    },
    {
      body: "Set a rule in `.augment/rules/` to `agent_requested` with a `description`, and Augment attaches it only when it judges the rule relevant, which saves context. A `manual` rule waits until you name it. Ultracite’s rules stay in `AGENTS.md`, which is always included.",
      title: "Scope the rest of your rules",
    },
  ],
  intro:
    "Augment Code reads Ultracite’s rules from the workspace-root `AGENTS.md` in the Auggie CLI and in its VS Code and JetBrains extensions, and adds any `AGENTS.md` between an edited file and the root. Ultracite doesn’t set up a hook for it, so Augment runs `ultracite fix` and `ultracite check` when the rules tell it to.",
  loop: {
    body: "Ultracite doesn’t configure a hook for Augment, so after an edit Augment runs `ultracite fix` when `AGENTS.md` tells it to. Auggie does have a `PostToolUse` event that receives the changed files for `edit` and `write` and can add a `reason` or `additionalContext` to the tool result the agent reads, but it can’t block. A workspace’s `.augment/settings.json` hooks run in the CLI only, and Auggie’s terminal UI asks before it runs them in a new workspace.",
    steps: [
      "Augment edits or creates a file.",
      "Following `AGENTS.md`, it runs `npx ultracite fix` in its terminal.",
      "It reads what’s left in the output and fixes it before it finishes.",
    ],
    title: "AGENTS.md drives it; hooks are up to you",
  },
  metaDescription:
    "Set up Ultracite for Augment Code and the Auggie CLI: rules in AGENTS.md, nested files per folder, rule types, and what Auggie’s PostToolUse hooks can do.",
  metaTitle: "Ultracite for Augment Code — AGENTS.md, nested rules and Auggie",
  related: ["zencoder", "junie", "cline"],
  rules: {
    facts: [
      {
        label: "Nested files",
        value:
          "Only `AGENTS.md` and `CLAUDE.md` load from subfolders, from the edited file’s folder up to the workspace root. Files in sibling folders stay out, and Auggie takes `AGENTS.md` when a folder has both.",
      },
      {
        label: "Manual rules",
        value:
          "Auggie attaches a `type: manual` rule when you type `$rule-name` in a message. The IDE extensions use an @-mention.",
      },
      {
        label: "User guidelines",
        value:
          "In VS Code they live in `~/.augment/user-guidelines.md`. Guidelines set in VS Code don’t carry over to JetBrains IDEs, or the other way round.",
      },
      {
        label: "Size",
        value:
          "In the IDE, workspace guidelines and rules share a 49,512-character limit; user guidelines get 24,576.",
      },
      {
        label: "System prompt",
        value:
          "`.augment/SYSTEM.md` replaces Auggie’s system prompt and `.augment/APPEND_SYSTEM.md` adds to it. Either way, rules and `AGENTS.md` files are still added.",
      },
      {
        label: "Check it",
        value:
          "`/rules` in an interactive Auggie session lists the rules it loaded and their types.",
      },
    ],
    lookup: [
      {
        note: "Auggie only: a file or folder passed with `--rule`, always applied on top of what Auggie finds.",
        path: "--rule <path>",
      },
      {
        note: "Workspace rules, searched recursively for `.md` and `.mdc` files at the root only. Frontmatter decides whether each always applies, is attached when relevant, or waits for you to name it.",
        path: ".augment/rules/",
      },
      {
        note: "Your rules for every workspace, always applied whatever their frontmatter says.",
        path: "~/.augment/rules/",
      },
      {
        note: "The workspace-root file `init` writes, included in every prompt. Auggie also loads one from the folder you start it in and every folder above it.",
        path: "AGENTS.md",
      },
      {
        note: "Read in place of `AGENTS.md` in any folder that has no `AGENTS.md`, at the root or below it.",
        path: "CLAUDE.md",
      },
      {
        note: "Workspace guidelines at the root. The IDE imports them as rules.",
        path: ".augment-guidelines",
      },
    ],
    summary:
      "The extensions and Auggie share one rules system. The root `AGENTS.md` sits in a list with `.augment/rules/`, `CLAUDE.md` and `.augment-guidelines`, and nested `AGENTS.md` files join when Augment works in their folders.",
  },
  skills:
    "Auggie loads skills from `.augment/skills/`, `.claude/skills/` and `.agents/skills/`, in the folder you start it in and each one above it up to the git root, and from the same folders in your home directory. So it finds the Ultracite skill `init` installs in `.agents/skills/` (and in `.augment/skills/` when the project has a `.augment` folder). Type `/skill:` in Auggie to see what loaded. In the IDE extensions, skills are a beta you turn on in Settings.",
  sources: [
    {
      title: "Augment: Rules & Guidelines (Auggie CLI)",
      url: "https://docs.augmentcode.com/cli/rules",
    },
    {
      title: "Augment: Rules & Guidelines for Agent and Chat",
      url: "https://docs.augmentcode.com/setup-augment/guidelines",
    },
    {
      title: "Augment: Hooks",
      url: "https://docs.augmentcode.com/cli/hooks",
    },
    {
      title: "Augment: Tool Permissions",
      url: "https://docs.augmentcode.com/cli/permissions",
    },
    {
      title: "Augment: Agent Skills (Auggie CLI)",
      url: "https://docs.augmentcode.com/cli/skills",
    },
    {
      title: "Augment: Skills (VS Code)",
      url: "https://docs.augmentcode.com/using-augment/skills",
    },
    {
      title: "Augment: Skills (JetBrains IDEs)",
      url: "https://docs.augmentcode.com/jetbrains/using-augment/skills",
    },
    {
      title: "Augment: CLI Flags and Options",
      url: "https://docs.augmentcode.com/cli/reference",
    },
    {
      title: "Augment: Interactive mode",
      url: "https://docs.augmentcode.com/cli/interactive",
    },
    {
      title: "Augment: Using Auggie with Automation",
      url: "https://docs.augmentcode.com/cli/automation/overview",
    },
    {
      title: "Augment: What’s new in Auggie 1.x",
      url: "https://docs.augmentcode.com/cli/whats-new",
    },
    {
      title: "Auggie CLI changelog",
      url: "https://github.com/augmentcode/auggie/blob/main/CHANGELOG.md",
    },
  ],
};
