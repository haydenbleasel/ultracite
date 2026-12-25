import type { EditorPageContent } from "./types";

export const cursor: EditorPageContent = {
  afterInit: [
    "If `init` couldn’t run `grok-build` or `cursor`, install the Oxc extension from the editor’s Extensions view (Cmd+Shift+X), or Biome’s if you picked Biome.",
    "With `--hooks cursor`, open Customize → Hooks and check that `postToolUse` is listed. The app asks you to approve the hook the first time the agent edits a file.",
    "Save a file in the editor: Oxfmt formats it and Oxlint’s safe fixes apply.",
  ],
  agent: {
    body: "Grok Build merges every rule that applies, team rules first, then project rules, then user rules, and reads `AGENTS.md` and `CLAUDE.md` as plain Markdown. The `postToolUse` hook from `--hooks cursor` fixes and formats each file the agent edits, then adds the problems it couldn’t fix to the conversation. In the editor, the agent also reads linter errors to fix issues, as it has since Cursor 0.44.",
    lookup: [
      {
        note: "Set in the dashboard on Team and Enterprise plans. They take precedence, and enforced ones can’t be turned off.",
        path: "Team rules",
      },
      {
        note: "Project rules, applied by their `alwaysApply`, `globs` or `description` frontmatter. A plain `.md` file here is ignored.",
        path: ".cursor/rules/*.mdc",
      },
      {
        note: "Plain Markdown at the project root, applied without frontmatter. This is where `init` writes how to use Ultracite.",
        path: "AGENTS.md",
      },
      {
        note: "Read the same way as `AGENTS.md`, and applied to every conversation.",
        path: "CLAUDE.md",
      },
      {
        note: "Applied when the agent works on files in that folder, combined with the parent files; the more specific one wins.",
        path: "frontend/AGENTS.md",
      },
      {
        note: "Your own rules from Customize → Rules, or files in `~/.cursor/rules`. Lowest precedence.",
        path: "User rules",
      },
    ],
    steps: [
      "The agent edits a file and writes it to disk, and Grok Build fires `postToolUse` with the file’s path.",
      "`npx ultracite fix --hook` fixes and formats that one file. If problems remain, it prints them as the hook’s `additional_context`.",
      "Grok Build adds that to the conversation after the edit’s result, so the agent can fix what’s left in its next step.",
      "In the editor, the Oxc, Biome or ESLint extension also reports what’s left as linter errors. The docs don’t say whether an agent in the Agents Window sees those.",
    ],
    title: "The hook fixes, then tells the agent",
  },
  checked: {
    date: "2026-12-24",
    version: "3.36",
  },
  faqs: [
    {
      answer:
        "Yes. Cursor became the Grok Build desktop app on November 30, 2026. It still reads `.vscode/settings.json` and `.cursor/hooks.json`, so a project you set up for Cursor keeps working, and Ultracite’s ID for it is still `cursor`. The `grok` ID is for Grok Build’s terminal agent, which has its own hook file.",
      question: "Is this the page for Cursor?",
    },
    {
      answer:
        "Run `npx ultracite init --editors cursor`. It writes `.vscode/settings.json` with Oxfmt (`oxc.oxc-vscode`) as the formatter and `source.fixAll.oxc` on save, and installs the Oxc extension with the app’s launcher when it creates the file.",
      question: "How do I format on save with Oxlint in Grok Build Desktop?",
    },
    {
      answer:
        "No. It installs extensions from Open VSX, through its own proxy that scans them first. The Oxc, Biome, ESLint and Prettier extensions Ultracite uses are on Open VSX under the same IDs.",
      question: "Does Grok Build Desktop use the VS Code Marketplace?",
    },
    {
      answer:
        "`init` installs it only when it creates `.vscode/settings.json`, and only if `grok-build` or `cursor` is on your PATH. On a team plan, an allowed extensions list or install cooldown can block or delay it. Install it from the editor’s Extensions view instead.",
      question: "Why didn’t the extension install?",
    },
    {
      answer:
        "Yes. It adds what it couldn’t fix to the conversation, up to 4,000 characters at a time. Hooks that `init` wrote before this used `afterFileEdit`, which has no output. Run `npx ultracite init --hooks cursor` again to replace one.",
      question: "Does the hook tell the agent what’s left to fix?",
    },
    {
      answer:
        "The app asks you to approve a project’s hook before it first runs, and skips the hook if you decline. Open Customize → Hooks, which lists the hooks files that failed to load and why. If you’ve turned on `security.workspace.trust.enabled`, which is off by default, trust the folder too: project hooks only run in a trusted workspace.",
      question: "Why isn’t my hook running?",
    },
  ],
  headline: "Oxlint in Grok Build Desktop, formerly Cursor",
  highlights: [
    {
      body: "Grok Build fires `afterTabFileEdit` for Tab completions and `postToolUse` only for the agent, so Ultracite’s hook doesn’t touch what you accept from Tab. Format on save covers those edits when you save the file.",
      title: "Tab edits skip the hook",
    },
    {
      body: "With “Include Third-Party Plugins, Skills, and Other Configs” on, the default, Grok Build also loads hooks from `.claude/settings.json` and runs every matching hook from every source. A project set up with `--hooks claude` as well as `--hooks cursor` can run Ultracite twice after one edit.",
      title: "Claude Code hooks run too",
    },
    {
      body: "Cloud agents run the command hooks in your repository’s `.cursor/hooks.json`, `postToolUse` included. They skip hooks during early read-only turns and start running them once the agent has a writable environment.",
      title: "Cloud agents keep the hook",
    },
  ],
  intro:
    "Cursor is now the Grok Build desktop app, and `ultracite init --editors cursor` still sets it up. It writes `.vscode/settings.json`, so the editor formats on save and applies your linter’s safe fixes, and installs the extension from Open VSX. `--hooks cursor` adds a `postToolUse` hook that fixes each file the agent edits and tells the agent what’s left.",
  metaDescription:
    "Set up Ultracite in Grok Build Desktop, formerly Cursor: format on save, your linter’s extension from Open VSX, and a hook that fixes agent edits.",
  metaTitle: "Cursor (Grok Build Desktop) format on save | Ultracite",
  related: ["vscode", "devin", "zed"],
  setup: {
    facts: [
      {
        label: "Extensions",
        value:
          "From Open VSX, through the app’s own proxy (`marketplace.cursorapi.com`), which scans each extension before offering it. `oxc.oxc-vscode`, `biomejs.biome`, `dbaeumer.vscode-eslint` and `esbenp.prettier-vscode` are all there.",
      },
      {
        label: "Launcher",
        value:
          "`grok-build` or `cursor`, the same script under two names, which takes `--install-extension` like VS Code’s `code`. The Linux package puts both on your PATH. On macOS, use the Command Palette’s `Shell Command: Install` item.",
      },
      {
        label: "Workspace settings",
        value:
          "Version 3.36 is built on VS Code 1.151 and reads `.vscode/settings.json`. The agent asks for your approval before it edits workspace settings.",
      },
      {
        label: "Two windows",
        value:
          "VS Code extensions belong to the editor. The Agents Window, for running many agents at once, is a separate interface; `Open IDE` in its Command Palette opens the workspace in the editor.",
      },
      {
        label: "Workspace trust",
        value:
          "Off by default, so the settings apply as soon as you open a folder. If you turn it on with `security.workspace.trust.enabled`, Restricted Mode breaks AI features and project hooks wait for trust.",
      },
      {
        label: "Team controls",
        value:
          "Admins can limit installs to approved publishers or extension IDs (`AllowedExtensions`) and set an install cooldown for new versions. Either can block or delay the extension `init` installs.",
      },
    ],
    summary:
      "The editor reads `.vscode/settings.json` as VS Code does, but installs extensions from Open VSX through its own proxy, and team admins can restrict which ones install.",
    title: "What carried over from Cursor",
  },
  sources: [
    {
      title: "Grok Build: Cursor is now Grok Build",
      url: "https://grok.com/news/cursor-is-now-grok-build",
    },
    {
      title: "Grok Build Desktop 3.36 downloads",
      url: "https://grok.com/product/download",
    },
    {
      title: "Grok Build: Agents Window",
      url: "https://docs.grok.com/build/agents-window/agent/agents-window",
    },
    {
      title: "Grok Build: VS Code migration",
      url: "https://docs.grok.com/build/agents-window/configuration/migrations/vscode",
    },
    {
      title: "Grok Build Help: Extensions",
      url: "https://docs.grok.com/build/agents-window/help/customization/extensions",
    },
    {
      title: "Grok Build: Rules",
      url: "https://docs.grok.com/build/agents-window/rules",
    },
    {
      title: "Grok Build Help: Rules and CLAUDE.md",
      url: "https://docs.grok.com/build/agents-window/help/customization/rules",
    },
    {
      title: "Grok Build: Hooks",
      url: "https://docs.grok.com/build/agents-window/hooks",
    },
    {
      title: "Grok Build: Third Party Hooks",
      url: "https://docs.grok.com/build/agents-window/reference/third-party-hooks",
    },
    {
      title: "Grok Build: Agent Security",
      url: "https://docs.grok.com/build/agents-window/agent/security",
    },
    {
      title: "Grok Build changelog",
      url: "https://grok.com/product/build/changelog",
    },
    {
      title: "Cursor 0.44 changelog",
      url: "https://cursor.com/changelog/0-44-x",
    },
  ],
};
