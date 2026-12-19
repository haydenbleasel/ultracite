import type { AgentPageContent } from "./types";

export const gemini: AgentPageContent = {
  checked: { date: "2026-12-19", version: "0.74.1" },
  faqs: [
    {
      answer:
        "Not by default: it reads `GEMINI.md`. Add `AGENTS.md` to `context.fileName` in `.gemini/settings.json`, which `ultracite init --agents gemini` does for you. Gemini CLI adds the names listed there to `GEMINI.md` rather than replacing it, so both files load.",
      question: "Does Gemini CLI read AGENTS.md?",
    },
    {
      answer:
        "With a Gemini Code Assist Standard or Enterprise license, or a legacy paid API or Vertex AI key. Free, Google AI Pro and Ultra accounts moved to Antigravity CLI on June 18, 2026. Google stopped selling new Code Assist subscriptions on October 9, 2026, and existing ones can’t renew after January 31, 2027 (annual) or December 31, 2027 (monthly).",
      question: "Can I still use Gemini CLI?",
    },
    {
      answer:
        "First check that you’ve trusted the folder: in an untrusted folder, Gemini CLI ignores `.gemini/settings.json` and loads none of the project’s context files. Then check that `context.fileName` lists `AGENTS.md`, and run `/memory reload`. `/memory list` shows which files loaded.",
      question: "Why isn’t Gemini CLI loading AGENTS.md?",
    },
    {
      answer:
        "Yes: `AfterTool` hooks in `.gemini/settings.json` run after a tool, filtered by a tool-name regex. Ultracite doesn’t configure one, so Gemini CLI lints by running the commands in `AGENTS.md`.",
      question: "Does Gemini CLI support hooks?",
    },
    {
      answer:
        'Add a policy file in `~/.gemini/policies/` with `toolName = "run_shell_command"`, `commandPrefix = "npx ultracite"` and `decision = "allow"`. Policy files in a project’s `.gemini/policies/` don’t take effect yet.',
      question: "How do I stop Gemini CLI asking before every lint?",
    },
  ],
  headline: "Gemini CLI reads AGENTS.md once you ask it to",
  highlights: [
    {
      body: "Gemini CLI’s README now scopes it to Gemini Code Assist Standard and Enterprise licenses and legacy paid API or Vertex AI keys, and Google’s docs say it isn’t optimized for the latest Gemini models. Google points everyone else to Antigravity CLI. If that’s you, run `init --agents antigravity` instead. Stable releases still ship each week.",
      title: "Built for Code Assist licenses",
    },
    {
      body: "Folder trust is on by default. In a folder you haven’t trusted, Gemini CLI ignores `.gemini/settings.json` and skips the project’s context files, hooks and skills, so nothing `init` writes reaches it. Trust the folder when Gemini asks on first run, or later with `/permissions`.",
      title: "Nothing loads until you trust the folder",
    },
    {
      body: "Gemini CLI runs `AfterTool` hooks from the `hooks` key in `.gemini/settings.json`, matched by a regex such as `write_file|replace`. It fingerprints project hooks, so a changed command counts as a new, untrusted hook and you’re warned before it runs. Ultracite doesn’t set one up for Gemini CLI.",
      title: "Hooks exist, unconfigured",
    },
    {
      body: "When a tool touches a file or folder, Gemini CLI loads the context files there and in its parents up to a trusted root. A package’s own `AGENTS.md` arrives when Gemini starts working in it.",
      title: "Context loads just in time",
    },
  ],
  intro:
    "Gemini CLI loads `GEMINI.md` plus any names listed in `context.fileName`, so `init` adds `AGENTS.md` to that list in `.gemini/settings.json`. There’s no Ultracite hook for it: Gemini runs `ultracite fix` and `ultracite check` through its shell tool because the rules say to, after you approve them or allow them in a policy.",
  loop: {
    body: "The rules give Gemini `ultracite fix` and `ultracite check`, which it runs with `run_shell_command`. Unless a policy rule allows a command, Gemini asks you first, and in a non-interactive run a rule that asks counts as a deny. A user policy that allows the `npx ultracite` prefix lets both run without a prompt.",
    snippets: [
      {
        code: '[[rule]]\ntoolName = "run_shell_command"\ncommandPrefix = "npx ultracite"\ndecision = "allow"\npriority = 100',
        lang: "toml",
        title: "~/.gemini/policies/ultracite.toml",
      },
    ],
    steps: [
      "Gemini edits a file with `write_file` or `replace`.",
      "Following `AGENTS.md`, it calls `run_shell_command` with `npx ultracite fix` or `npx ultracite check`.",
      "The policy engine allows the command, or asks you first if no rule covers it.",
      "Gemini reads the linter’s output from the tool result and fixes what’s left.",
    ],
    title: "Gemini CLI lints through its shell tool",
  },
  metaDescription:
    "Set up Ultracite for Gemini CLI: init adds AGENTS.md to context.fileName in .gemini/settings.json, and a policy lets Gemini run ultracite without asking.",
  metaTitle: "Ultracite for Gemini CLI — AGENTS.md via context.fileName",
  related: ["antigravity", "qwen", "codex"],
  rules: {
    facts: [
      {
        label: "Default name",
        value:
          "`GEMINI.md`. Names in `context.fileName` are added to it, not swapped for it, so `GEMINI.md` loads either way.",
      },
      {
        label: "Trusted folders",
        value:
          "On by default. An untrusted folder gets none of its settings, context files, hooks or skills, and a headless run there exits unless you pass `--skip-trust`.",
      },
      {
        label: "Combined",
        value:
          "Every context file found is concatenated and sent with each prompt. The footer shows how many loaded.",
      },
      {
        label: "Imports",
        value:
          "`@file.md` lines pull other Markdown files into a context file, by relative or absolute path.",
      },
      {
        label: "Check it",
        value:
          "`/memory show` prints the combined context Gemini sees, and `/memory list` the files it came from.",
      },
      {
        label: "Reload",
        value:
          "`/memory reload` re-scans every context file after you edit one.",
      },
    ],
    lookup: [
      {
        note: "Its `context.fileName` adds names to `GEMINI.md`, and `init` lists `GEMINI.md` and `AGENTS.md`. Read only in a trusted folder.",
        path: ".gemini/settings.json",
      },
      {
        note: "Your instructions for every project.",
        path: "~/.gemini/GEMINI.md",
      },
      {
        note: "Read beside `GEMINI.md` in your workspace directories and their parents, up to the folder that holds `.git`.",
        path: "AGENTS.md",
      },
      {
        note: "When a tool reads a file or directory, context files there and in its parents, up to a trusted root, load too.",
        path: "A folder a tool touches",
      },
    ],
    summary:
      "Gemini CLI gathers context files from your home directory, your workspace and its parents, and any folder a tool touches, then concatenates them. Each search looks for `GEMINI.md` and the names in `context.fileName`, so listing `AGENTS.md` there is the whole setup once the folder is trusted.",
  },
  skills:
    "Gemini CLI loads workspace skills from `.gemini/skills/` or its `.agents/skills/` alias, and the alias wins when both hold a skill with the same name. `init` installs the Ultracite skill into `.agents/skills/`, so Gemini CLI finds it in a trusted folder. `/skills list` shows it, and Gemini asks before it activates a skill.",
  sources: [
    {
      title: "Gemini CLI on GitHub: README",
      url: "https://github.com/google-gemini/gemini-cli",
    },
    {
      title: "Gemini CLI: Provide context with GEMINI.md files",
      url: "https://geminicli.com/docs/cli/gemini-md",
    },
    {
      title: "Gemini CLI: Configuration reference",
      url: "https://geminicli.com/docs/reference/configuration",
    },
    {
      title: "Gemini CLI: Commands reference",
      url: "https://geminicli.com/docs/reference/commands",
    },
    {
      title: "Gemini CLI: Trusted Folders",
      url: "https://geminicli.com/docs/cli/trusted-folders",
    },
    {
      title: "Gemini CLI: Hooks",
      url: "https://geminicli.com/docs/hooks",
    },
    {
      title: "Gemini CLI: Policy engine",
      url: "https://geminicli.com/docs/reference/policy-engine",
    },
    {
      title: "Gemini CLI: Agent Skills",
      url: "https://geminicli.com/docs/cli/skills",
    },
    {
      title: "Gemini CLI #26950: Made context files append instead of replace",
      url: "https://github.com/google-gemini/gemini-cli/pull/26950",
    },
    {
      title:
        "Gemini CLI #17596: Enforce folder trust for workspace settings, skills, and context",
      url: "https://github.com/google-gemini/gemini-cli/pull/17596",
    },
    {
      title: "Google Cloud: Gemini CLI",
      url: "https://docs.cloud.google.com/gemini/docs/codeassist/gemini-cli",
    },
    {
      title: "Google Cloud: Gemini Code Assist release notes",
      url: "https://docs.cloud.google.com/gemini/docs/codeassist/release-notes",
    },
    {
      title: "Google Cloud: Gemini Code Assist sunset",
      url: "https://docs.cloud.google.com/gemini/docs/codeassist/sunset",
    },
  ],
};
