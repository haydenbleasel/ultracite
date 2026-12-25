import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";

import { defineConfig } from "blume";
import { openai } from "blume/ai";
import { cloudflare } from "blume/deploy";
import { filesystem, githubReleases } from "blume/sources";

import { codeTheme } from "./lib/code-theme";
import { latestVersion } from "./lib/latest-version";

export default defineConfig({
  agents: {
    // Representative queries for the ultracite skill's entry in the AI
    // Catalog (/.well-known/ai-catalog.json), so agent registries match it to
    // the tasks it covers.
    catalog: {
      queries: {
        "skill:ultracite": [
          "set up linting and formatting for a TypeScript project",
          "configure Oxlint, Biome, or ESLint with zero config",
          "fix the lint errors in this codebase",
          "make my coding agent follow the project's lint rules",
        ],
      },
    },
    // Guidance at the top of llms.txt: when an agent should reach for
    // Ultracite, and how to set it up and run it.
    llmsTxt: {
      details: [
        "Reach for Ultracite when a JavaScript or TypeScript project needs strict, consistent linting and formatting without writing config, especially when coding agents write much of the code. It's a zero-config preset for Oxlint and Oxfmt (recommended), Biome, ESLint with Prettier and Stylelint, Bun's built-in `bun lint` and `bun fmt`, or Vite+, with framework presets for React, Next.js, Vue, Svelte, Astro, and more.",
        "",
        "Set it up with `npx ultracite@latest init` (package: https://www.npmjs.com/package/ultracite), which installs the toolchain and writes the linter config, editor settings, the agent rules in AGENTS.md (which coding agents read), and optional post-edit hooks. Then `npx ultracite check` reports problems and `npx ultracite fix` applies safe fixes; `ultracite fix --claude` or `--codex` hands what autofix can't settle to that agent CLI. The `ultracite` agent skill below covers setup, commands, and troubleshooting.",
      ].join("\n"),
    },
    // Publish the repo's agent skills under /.well-known/agent-skills/ with a
    // discovery index. Skills with supporting files (like ultracite's
    // references/) ship as .tar.gz archives so their relative links resolve.
    skills: "../../skills",
  },

  // The docs assistant. Reads OPENAI_API_KEY at runtime; set it in the
  // Worker's environment.
  ai: {
    assistant: {
      // Shown above the input for the whole conversation, and read out as the
      // input's description.
      disclosure: {
        link: { href: "/docs/privacy", label: "Privacy" },
        text: "OpenAI receives your question, attached code and recent chat. Leave out secrets and private code.",
      },
      enabled: true,
      provider: openai({
        model: "gpt-6-luna",
        providerOptions: { openai: { store: false } },
      }),
      suggestions: [
        {
          icon: "terminal",
          label: "How do I set up Ultracite in an existing project?",
        },
        { icon: "scale", label: "Should I use Oxlint, Biome, or ESLint?" },
        {
          icon: "bot",
          label: "How do I get my coding agent to fix lint errors?",
        },
      ],
      support: "https://github.com/haydenbleasel/ultracite/issues",
    },
  },

  changelog: {
    description:
      "Every Ultracite release, newest first: new presets, rule changes, and fixes, straight from the release notes on GitHub.",
  },

  content: {
    sources: [
      // Local docs under docs/ → /docs/* (the marketing homepage owns "/").
      filesystem({ prefix: "docs", root: "docs" }),
      // Ultracite's GitHub releases become the changelog timeline at /changelog
      // (each release is a type:changelog entry). Set GITHUB_TOKEN in CI to
      // avoid rate limits; a failed fetch degrades to an empty changelog.
      githubReleases({
        // Every release, not Blume's default of the newest 100, which drops
        // the oldest release's page each time a new one is published.
        limit: 1000,
        // A release whose notes run to a line or two ("Upgrade Biome to
        // 2.4") still gets its page and its place on /changelog, but stays
        // out of search indexes, the sitemap and llms.txt, where hundreds of
        // near-empty pages would crowd out the docs.
        noindex: { minWords: 60 },
        owner: "haydenbleasel",
        prefix: "changelog",
        repo: "ultracite",
      }),
    ],
  },

  // Server build on Cloudflare Workers (a named host adapter builds for the
  // server). Every page is still prerendered and served from static assets,
  // but the server output lets Blume generate a small Worker in front of the
  // content routes that honors `Accept: text/markdown` (see
  // dist/server/wrangler.json after a build). Workers Builds doesn't expose a
  // site URL the way Pages does, so the canonical origin is pinned here for
  // the sitemap and OG images.
  deployment: cloudflare({ site: "https://www.ultracite.ai" }),

  // Also the homepage's meta description (pages/index.astro) and llms.txt.
  description:
    "Ultracite gives developers and coding agents the same lint rules and formatting defaults with zero-config presets for Oxlint, Biome and ESLint.",

  // The site footer on docs pages (the homepage renders its own). The GitHub
  // icon comes from `github` below; X sits beside it.
  footer: {
    copyright: `© ${new Date().getFullYear()} Ultracite. MIT licensed.`,
    links: [
      { href: "/docs/privacy", label: "Privacy" },
      { href: "/docs/notices", label: "Licenses and notices" },
      { href: "https://www.npmjs.com/package/ultracite", label: "npm" },
      { href: "https://github.com/sponsors/haydenbleasel", label: "Sponsor" },
      {
        href: "https://github.com/haydenbleasel/ultracite/issues",
        label: "Report an issue",
      },
    ],
    socials: { x: "https://x.com/haydenbleasel" },
  },

  github: {
    dir: "apps/docs",
    owner: "haydenbleasel",
    repo: "ultracite",
  },

  integrations: [
    {
      hooks: {
        "astro:build:done": async ({ dir }) => {
          // Publish the same texts that travel with the code samples.
          const notices = new URL("notices/", dir);

          const licenses = new URL(
            "../../research/corpus/examples/licenses/",
            import.meta.url
          );

          const names = await readdir(licenses);

          const texts = await Promise.all(
            names
              .toSorted()
              .map(
                async (name) =>
                  `## ${name}\n\n${await readFile(new URL(name, licenses), "utf-8")}`
              )
          );

          await mkdir(notices, { recursive: true });
          await copyFile(
            new URL("../../license.md", import.meta.url),
            new URL("ultracite.txt", notices)
          );
          await writeFile(new URL("research.txt", notices), texts.join("\n\n"));
        },
      },
      name: "site-notices",
    },
    // Each research post's share card (pages/research/_og-card.png.ts),
    // rendered at build from the post's frontmatter, and the research RSS
    // feed (pages/research/_rss.xml.ts). pages/ only routes .astro files, so
    // the endpoints are mounted here.
    {
      hooks: {
        "astro:config:setup": ({ injectRoute }) => {
          injectRoute({
            entrypoint: new URL(
              "pages/research/_og-card.png.ts",
              import.meta.url
            ),
            pattern: "/research/og/[slug].png",
          });
          injectRoute({
            entrypoint: new URL("pages/research/_rss.xml.ts", import.meta.url),
            pattern: "/research/rss.xml",
          });
        },
      },
      name: "research-routes",
    },
  ],

  // "Last updated" on each docs page, from the file's last commit.
  lastModified: "git",

  logo: {
    image: "/logo.svg",
    text: "Ultracite",
  },

  // Syntax highlighting: Shiki's Vitesse pair, adjusted for contrast.
  markdown: {
    code: { theme: codeTheme },
  },

  navigation: {
    tabs: [
      {
        label: "Docs",
        path: "/docs",
      },
      {
        label: "Providers",
        path: "/providers",
      },
      {
        label: "Presets",
        path: "/presets",
      },
      {
        label: "Agents",
        path: "/agents",
      },
      {
        label: "Editors",
        path: "/editors",
      },
      {
        label: "Research",
        path: "/research",
      },
      {
        label: "Changelog",
        path: "/changelog",
      },
    ],
  },

  // Every redirect lives here, not in public/_redirects: the generated Worker
  // runs first for every page path and never consults _redirects (a rule
  // there comes back as a 200 with the target's content), so it answers these
  // from its own table. Blume takes exact paths only, so the old /provider/*,
  // /migrate/* and /upgrade/* wildcards are spelled out per page.
  redirects: [
    { from: "/sponsors", to: "/" },
    // Old root URLs → /docs/*
    { from: "/install", to: "/docs/setup" },
    { from: "/setup", to: "/docs/setup" },
    { from: "/usage", to: "/docs/usage" },
    { from: "/configuration", to: "/docs/configuration" },
    { from: "/languages", to: "/docs/languages" },
    { from: "/troubleshooting", to: "/docs/troubleshooting" },
    { from: "/git-hooks", to: "/docs/git-hooks" },
    { from: "/monorepos", to: "/docs/monorepos" },
    { from: "/faq", to: "/docs/faq" },
    { from: "/provider/biome", to: "/providers/biome" },
    { from: "/provider/eslint", to: "/providers/eslint" },
    { from: "/provider/oxlint", to: "/providers/oxlint" },
    // The provider docs pages became the /providers landing pages; their
    // presets and recipes moved to /docs/presets and /docs/configuration.
    { from: "/docs/provider", to: "/providers" },
    { from: "/docs/provider/biome", to: "/providers/biome" },
    { from: "/docs/provider/eslint", to: "/providers/eslint" },
    { from: "/docs/provider/oxlint", to: "/providers/oxlint" },
    { from: "/migrate/biome", to: "/docs/migrate" },
    { from: "/migrate/eslint", to: "/docs/migrate" },
    { from: "/migrate/oxlint", to: "/docs/migrate" },
    { from: "/migrate/prettier", to: "/docs/migrate" },
    { from: "/migrate/stylelint", to: "/docs/migrate" },
    // The per-tool migration guides became one page about moving your own
    // configuration onto Ultracite's presets.
    { from: "/docs/migrate/biome", to: "/docs/migrate" },
    { from: "/docs/migrate/eslint", to: "/docs/migrate" },
    { from: "/docs/migrate/oxlint", to: "/docs/migrate" },
    { from: "/docs/migrate/prettier", to: "/docs/migrate" },
    { from: "/docs/migrate/stylelint", to: "/docs/migrate" },
    { from: "/upgrade/v5", to: "/docs/upgrade" },
    { from: "/upgrade/v6", to: "/docs/upgrade" },
    { from: "/upgrade/v7", to: "/docs/upgrade" },
    // The per-release upgrade guides became `ultracite upgrade`, documented
    // on one page; the guides themselves ship with the CLI and the skill.
    { from: "/docs/upgrade/v5", to: "/docs/upgrade" },
    { from: "/docs/upgrade/v6", to: "/docs/upgrade" },
    { from: "/docs/upgrade/v7", to: "/docs/upgrade" },
    // AI integrations moved under /docs/ai
    { from: "/rules", to: "/docs/ai/rules" },
    { from: "/skills", to: "/docs/ai/skills" },
    { from: "/hooks", to: "/docs/ai/hooks" },
    { from: "/docs/rules", to: "/docs/ai/rules" },
    { from: "/docs/skills", to: "/docs/ai/skills" },
    { from: "/docs/hooks", to: "/docs/ai/hooks" },
    // Agents renamed in v8; their pages follow the new init ids.
    { from: "/agents/amazon-q-cli", to: "/agents/kiro-cli" },
    { from: "/agents/kimi-cli", to: "/agents/kimi-code" },
    { from: "/agents/mux", to: "/agents/xum" },
    { from: "/agents/snowflake-cortex", to: "/agents/snowflake-coco" },
    // The Cursor CLI merged into Grok Build's CLI.
    { from: "/agents/cursor-cli", to: "/agents/grok" },
    // Retired agents: Jules and Firebender shut down, and AdaL became a video
    // agent.
    { from: "/agents/jules", to: "/agents" },
    { from: "/agents/firebender", to: "/agents" },
    { from: "/agents/adal", to: "/agents" },
    // Retired in v8, before these pages: init no longer offers them.
    { from: "/agents/roo-code", to: "/agents" },
    { from: "/agents/continue", to: "/agents" },
    { from: "/agents/firebase-studio", to: "/agents" },
    { from: "/agents/mcpjam", to: "/agents" },
    // Windsurf became Devin Desktop; the old editor page used its old id.
    { from: "/editors/windsurf", to: "/editors/devin" },
    // Void dropped its VS Code fork for an app that runs agents.
    { from: "/editors/void", to: "/editors" },
    // Release notes from the old site that search engines still request
    { from: "/updates/5.6.2", to: "/changelog/ultracite-5-6-2" },
    { from: "/updates/7.7.0", to: "/changelog/ultracite-7-7-0" },
    { from: "/updates", to: "/changelog" },
    { from: "/updates/1.0.14", to: "/changelog/v1-0-14" },
    { from: "/updates/1.0.15", to: "/changelog/v1-0-15" },
    { from: "/updates/1.0.27", to: "/changelog/v1-0-27" },
    { from: "/updates/2.0.9", to: "/changelog/v2-0-9" },
    { from: "/updates/2.0.11", to: "/changelog/v2-0-11" },
    { from: "/updates/5.0.20", to: "/changelog/v5-0-20" },
    { from: "/updates/7.4.0", to: "/changelog/ultracite-7-4-0" },
    { from: "/updates/7.5.9", to: "/changelog/ultracite-7-5-9" },
    { from: "/updates/7.6.1", to: "/changelog/ultracite-7-6-1" },
    { from: "/updates/7.6.2", to: "/changelog/ultracite-7-6-2" },
    { from: "/updates/7.6.3", to: "/changelog/ultracite-7-6-3" },
    // Retired MCP server pages
    { from: "/mcp", to: "/" },
    { from: "/mcp-server", to: "/" },
    { from: "/docs/mcp-server", to: "/" },
    // Legacy pages
    { from: "/introduction", to: "/docs" },
    { from: "/examples", to: "/docs/usage" },
    { from: "/support", to: "/docs/troubleshooting" },
    { from: "/preset/core", to: "/docs/configuration" },
    // The old preset pages.
    { from: "/preset/angular", to: "/presets/angular" },
    { from: "/preset/astro", to: "/presets/astro" },
    { from: "/preset/next", to: "/presets/next" },
    { from: "/preset/qwik", to: "/presets/qwik" },
    { from: "/preset/react", to: "/presets/react" },
    { from: "/preset/remix", to: "/presets/remix" },
    { from: "/preset/solid", to: "/presets/solid" },
    { from: "/preset/svelte", to: "/presets/svelte" },
    { from: "/preset/vue", to: "/presets/vue" },
    { from: "/migrate", to: "/docs/migrate" },
    { from: "/upgrade", to: "/docs/upgrade" },
    { from: "/privacy", to: "/docs/privacy" },
    { from: "/integration/husky", to: "/docs/git-hooks" },
    { from: "/integration/lefthook", to: "/docs/git-hooks" },
    { from: "/integration/lint-staged", to: "/docs/git-hooks" },
    { from: "/integration/pre-commit", to: "/docs/git-hooks" },
  ],

  seo: {
    og: {
      // Share cards match the homepage's closing call to action: ink on the
      // signal-orange slab, with the description at ink/80. The ink logo
      // comes from `logo.image`.
      palette: {
        background: "#ff4f1a",
        border: "rgb(19 19 17 / 0.15)",
        foreground: "#131311",
        muted: "rgb(19 19 17 / 0.8)",
      },
    },
    // JSON-LD: the organization behind the site, and Ultracite as a
    // SoftwareApplication on the homepage.
    organization: {
      logo: "/logo.svg",
      name: "Ultracite",
      sameAs: [
        "https://github.com/haydenbleasel/ultracite",
        "https://www.npmjs.com/package/ultracite",
        "https://x.com/haydenbleasel",
      ],
    },
    software: {
      downloadUrl: "https://www.npmjs.com/package/ultracite",
      installUrl: "https://www.ultracite.ai/docs/setup",
      license: "https://opensource.org/license/mit",
      operatingSystem: "Linux, macOS, Windows",
      price: 0,
      sameAs: [
        "https://www.npmjs.com/package/ultracite",
        "https://github.com/haydenbleasel/ultracite",
      ],
      // The Node floor `engines` declares in packages/cli/package.json; the
      // CLI runs on Bun too.
      softwareRequirements: "Node.js 22.18+, or Bun",
      softwareVersion: latestVersion,
    },
    // twitter:site and twitter:creator on every page.
    x: { creator: "haydenbleasel", handle: "haydenbleasel" },
  },

  // Paper and ink with signal orange. The accent is the text-safe orange (it
  // colors links and active states); the full-strength signal orange for
  // large fills, and the warm neutrals, are tokens in theme.css.
  theme: {
    accent: { dark: "#ff7a4d", light: "#c43a0b" },
    action: "#ff4f1a",
    background: { dark: "#131311", light: "#f4f3ef" },
    fonts: { mono: "geist-mono" },
  },

  title: "Ultracite",
});
