import type { AgentPageContent } from "./types";

export const grok: AgentPageContent = {
  checked: { date: "2026-12-19", version: "2.0.25" },
  faqs: [
    {
      answer:
        "Yes. It loads `AGENTS.md` from every folder between the repo root and the working directory, along with any `CLAUDE.md` or `CLAUDE.local.md` in the same folders, and the deeper files take precedence. Outside a git repo it reads only the working directory.",
      question: "Does Grok Build read AGENTS.md?",
    },
    {
      answer:
        "Grok skips project hooks until you trust the folder. Run `/hooks-trust` in the session or start Grok with `--trust`, then open `/hooks` to see the hook in the list. `grok inspect` lists the hooks Grok found for the folder too.",
      question: "Why isn’t the Ultracite hook running in Grok Build?",
    },
    {
      answer:
        "Grok reads hooks from `.claude/settings.json` and `.cursor/hooks.json` as well as `.grok/hooks/`. Its docs don’t say whether a hook defined in more than one of those files runs once. Open `/hooks` to see every hook Grok loaded, and set `hooks = false` under `[compat.claude]` or `[compat.cursor]` in `~/.grok/config.toml` to stop reading one of the other files.",
      question: "Will Grok Build also run my Claude Code hook?",
    },
    {
      answer:
        "Grok’s hooks docs define exit code 2 for two events: it denies a `PreToolUse` call and blocks a `UserPromptSubmit` prompt. They don’t say what it does on `PostToolUse`, where the tool has already run, so they don’t confirm that the model reads the hook’s stderr.",
      question: "What does exit code 2 mean for a Grok Build PostToolUse hook?",
    },
    {
      answer:
        "Run `grok inspect`. It lists each rules file Grok found, with its path and an approximate token count. In a session, `/context` lists the `AGENTS.md` and rules files that session loaded.",
      question: "How do I check which rules Grok Build loaded?",
    },
    {
      answer:
        "Yes. Grok Build’s 2.x CLI combines the Grok CLI and the Cursor CLI (`agent`) in the `grok` command, and `cursor-agent update --channel grok` moves you over. Scripts that call `agent` keep working, and `init --agents cursor-cli` now sets up Grok Build.",
      question: "I used the Cursor CLI. Does this page cover it?",
    },
  ],
  headline: "A lint fix after every Grok Build edit",
  highlights: [
    {
      body: "Grok skips a project’s hooks until you trust the folder. `/hooks-trust` or `--trust` grants it and records it in `~/.grok/trusted_folders.toml`, and the same grant covers the project’s MCP and LSP servers.",
      title: "Project hooks wait for folder trust",
    },
    {
      body: "Besides its own files, Grok reads `CLAUDE.md`, `.claude/rules/` and `.cursor/rules/`, Claude Code’s skills, and hooks from `.claude/settings.json` and `.cursor/hooks.json`. Each source is on by default and can be turned off under `[compat.claude]` or `[compat.cursor]` in `~/.grok/config.toml`.",
      title: "Claude Code and Cursor setups carry over",
    },
    {
      body: "`grok -p` sends one prompt. For CI, Grok’s docs pair it with `--permission-mode dontAsk`, which silently denies anything without an explicit `--allow` rule, and a `--deny` rule always wins. A fresh checkout isn’t trusted yet, so add `--trust` for its hooks to run.",
      title: "Headless runs with hard limits",
    },
  ],
  intro:
    "Grok Build reads Ultracite’s rules from `AGENTS.md`, alongside any `CLAUDE.md` in the same folders. `init --hooks grok` adds a `PostToolUse` hook that runs `ultracite fix` on each file Grok edits, once you trust the folder.",
  loop: {
    body: "`init --hooks grok` writes `.grok/hooks/ultracite.json` in Claude Code’s hook format. Grok maps Claude Code tool names such as `Edit` onto its own tools, so the `Write|Edit` matcher applies to its file edits, and the hook fixes only the file Grok touched. The allow rule below lets Grok run `npx ultracite` commands of its own without a prompt.",
    snippets: [
      {
        code: '[permission]\nallow = ["Bash(npx ultracite *)"]',
        lang: "toml",
        title: ".grok/config.toml",
      },
    ],
    steps: [
      "Grok edits a file, and the `Write|Edit` matcher, mapped onto Grok’s own tool names, selects the hook.",
      "In a trusted folder, Grok sends the event to the hook as JSON on stdin, and the hook runs `ultracite fix` on the file the event names.",
      "Safe fixes and formatting are applied. If nothing is left, the hook exits 0 and Grok carries on.",
      "If problems remain, the hook prints them to stderr and exits 2.",
    ],
    title: "A trusted hook after every file edit",
  },
  metaDescription:
    "Set up Ultracite for Grok Build: rules in AGENTS.md, a PostToolUse hook in .grok/hooks that fixes each edit, and the folder trust the hook needs.",
  metaTitle: "Ultracite for Grok Build — A hook on every file edit",
  related: ["claude", "codex", "copilot"],
  rules: {
    facts: [
      {
        label: "File names",
        value:
          "`AGENTS.md`, `Agents.md`, `AGENT.md`, `CLAUDE.md`, `Claude.md` and `CLAUDE.local.md`, plus every `*.md` file in `.grok/rules/`. Every match in a folder loads.",
      },
      {
        label: "Precedence",
        value:
          "Files load from the root down, and deeper files take precedence on conflicts.",
      },
      {
        label: "Size",
        value:
          "No cap: each file loads in full. Short, specific instructions are followed more reliably than long ones.",
      },
      {
        label: "Gitignore",
        value:
          "Ignored files are skipped, so a gitignored `CLAUDE.local.md` doesn’t load.",
      },
      {
        label: "Other rules folders",
        value:
          "Plain `*.md` files sitting directly in `.claude/rules/` and `.cursor/rules/` load in every session, with frontmatter such as `globs` stripped rather than applied. An `.mdc` rule in `.cursor/rules/` loads in full with `alwaysApply: true`, or as a pointer with `globs` or a `description`.",
      },
      {
        label: "Check it",
        value:
          "`grok inspect` lists each rules file Grok found, with its path and approximate token count. `/context` lists the ones a session loaded.",
      },
    ],
    lookup: [
      {
        note: "Your global rules, loaded first.",
        path: "~/.grok/",
      },
      {
        note: "Every folder from the repo root down to the working directory, in that order. Outside a git repo, only the working directory.",
        path: "AGENTS.md",
      },
      {
        note: "Loaded alongside `AGENTS.md` in the same folder, not instead of it.",
        path: "CLAUDE.md, Claude.md, CLAUDE.local.md",
      },
      {
        note: "Scanned at each level too, along with the plain `*.md` files in `.claude/rules/` and `.cursor/rules/`.",
        path: ".grok/rules/*.md",
      },
      {
        note: "A nested `AGENTS.md` applies to its own subtree, so each package in a monorepo can carry its own conventions.",
        path: "packages/*/AGENTS.md",
      },
    ],
    summary:
      "Grok Build loads every recognized instructions file from the repo root down to the working directory, so `AGENTS.md` and `CLAUDE.md` in the same folder both count. Deeper files take precedence when instructions conflict.",
  },
  skills:
    "The `grok` CLI loads project skills from `.grok/skills/`, walked up to the repo root, and reads Claude Code’s skills as well, so it finds the copy `init` installs into `.claude/skills/` when you choose Claude Code too or the project already has a `.claude` folder. Its docs don’t list the project’s `.agents/skills/`, where `init` installs the skill for most agents; of the shared folders, it reads only `~/.agents/skills/` in your home folder.",
  sources: [
    {
      title: "Grok Build: Cursor is now Grok Build",
      url: "https://grok.com/news/cursor-is-now-grok-build",
    },
    {
      title: "Grok Build: The new Grok Build CLI",
      url: "https://docs.grok.com/build/whats-new",
    },
    {
      title: "Grok Build: AGENTS.md",
      url: "https://docs.grok.com/build/features/project-rules",
    },
    {
      title: "Grok Build: Terminal UI hooks",
      url: "https://docs.grok.com/build/features/hooks",
    },
    {
      title: "Grok Build: Skills, plugins and marketplaces",
      url: "https://docs.grok.com/build/features/skills-plugins-marketplaces",
    },
    {
      title: "Grok Build: Skills in the Agents Window",
      url: "https://docs.grok.com/build/agents-window/skills",
    },
    {
      title: "Grok Build: Permissions",
      url: "https://docs.grok.com/build/features/permissions",
    },
    {
      title: "Grok Build: Modes and commands",
      url: "https://docs.grok.com/build/modes-and-commands",
    },
    {
      title: "Grok Build: Headless and scripting",
      url: "https://docs.grok.com/build/cli/headless-scripting",
    },
    {
      title: "Grok Build: Enterprise deployments",
      url: "https://docs.grok.com/build/enterprise",
    },
    {
      title: "Grok Build: Settings reference",
      url: "https://docs.grok.com/build/settings/reference",
    },
    {
      title: "Grok Build: CLI reference",
      url: "https://docs.grok.com/build/cli/reference",
    },
    {
      title: "Grok Build changelog",
      url: "https://grok.com/product/build/changelog",
    },
  ],
};
