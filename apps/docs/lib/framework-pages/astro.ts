import type { FrameworkPageContent } from "./types";

export const astro: FrameworkPageContent = {
  catches: [
    {
      body: "Someone using a screen reader hears the file name, or nothing. Astro’s own `<Image />` refuses to build without `alt`, but a plain `<img>` doesn’t.",
      rules: {
        biome: "a11y/useAltText",
        eslint: "astro/jsx-a11y/alt-text",
      },
      title: "An image with no `alt`",
    },
    {
      body: "Astro escapes `{summary}` and doesn’t escape `set:html`. If the string came from a CMS or a user, it can run scripts.",
      rules: {
        eslint: "astro/no-set-html-directive",
      },
      title: "Unescaped HTML from `set:html`",
    },
    {
      body: '`client:only` skips the server, so Astro can’t tell which framework to load. It needs the name: `client:only="react"`.',
      rules: {
        eslint: "astro/missing-client-only-directive-value",
      },
      title: "`client:only` with no framework",
    },
    {
      body: '`tabindex="1"` jumps ahead of everything else on the page, so keyboard focus no longer follows what people see.',
      rules: {
        biome: "a11y/noPositiveTabindex",
        eslint: "astro/jsx-a11y/tabindex-no-positive",
      },
      title: "A tab order set by hand",
    },
    {
      body: "`<style is:global>` in a component reaches every page that uses it. The rule asks for scoped styles, and a stylesheet for the rest.",
      rules: {
        biome: "suspicious/useScopedStyles",
      },
      title: "Global styles inside a component",
    },
    {
      body: "`prerender` only works in `src/pages`. In a component, Astro ignores it and the page stays as it was.",
      rules: {
        eslint: "astro/no-prerender-export-outside-pages",
      },
      title: "`prerender` exported from a component",
    },
    {
      body: "Scoped styles only apply to the file they’re in, so a selector that matches nothing there is dead.",
      rules: {
        eslint: "astro/no-unused-css-selector",
      },
      title: "A scoped selector that matches nothing",
    },
    {
      body: "`getEntryBySlug()` belongs to the old content collections. `getEntry()` replaced it.",
      rules: {
        eslint: "astro/no-deprecated-getentrybyslug",
      },
      title: "An API Astro has replaced",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Astro 7.5",
  },
  example: {
    code: `---
import { getCollection } from "astro:content";

const posts = await getCollection("blog");
let latest = posts[0];
---

<h1 class:list={["title"]}>Blog</h1>
<img src={latest.data.cover} />
<ul>
  {
    posts.map((post) => (
      <li>
        <a href={\`/blog/\${post.id}\`} tabindex="1">{post.data.title}</a>
        <p set:html={post.data.summary} />
      </li>
    ))
  }
</ul>

<style is:global>
  .title {
    font-size: 3rem;
  }
</style>

<script>
  var button = document.querySelector("button");
  button.addEventListener("click", () => console.log("clicked"));
</script>
`,
    dependencies: ["astro"],
    lang: "astro",
    path: "src/pages/blog.astro",
    presets: ["astro"],
  },
  faqs: [
    {
      answer:
        "ESLint has the rules about Astro itself, such as unescaped `set:html`, `client:only` with no framework and APIs Astro has replaced. Biome has almost none of those. It does check accessibility in the template, and it lints and formats the whole file with one binary.",
      question: "Should I use ESLint or Biome for Astro?",
    },
    {
      answer:
        "Yes, and Astro’s docs list it for both linting and formatting. Biome calls its support for `.astro` files experimental and leaves it off, so the preset turns it on. It covers the frontmatter, the markup and the styles.",
      question: "Does Biome support .astro files?",
    },
    {
      answer:
        "Yes. `astro check` type checks your `.astro` and `.ts` files. A linter looks for mistakes types can’t express, like a missing `alt` or unescaped HTML. Run both in CI.",
      question: "Do I still need astro check?",
    },
    {
      answer:
        "`astro/no-unsafe-inline-scripts` reports any `<script>` with code in it, because a strict Content Security Policy blocks inline scripts. Astro bundles most of those into files, so if you don’t set a policy, turn the rule off.",
      question: "Why does ESLint report my <script> tags?",
    },
    {
      answer:
        "In an `.astro` file, a component you import in the frontmatter and use only in the template can look unused. The preset turns `noUnusedImports` off there and keeps it on in your other files.",
      question: "Why doesn’t Biome report unused imports?",
    },
    {
      answer:
        "Oxlint reads the frontmatter and `<script>` blocks of an `.astro` file with its core rules. It doesn’t read the template and has no rules for Astro, so use ESLint or Biome if you want those checked.",
      question: "Can I use Oxlint with Astro?",
    },
  ],
  headline: "Lint rules for whole .astro files",
  intro:
    "ESLint has {eslint} rules for `.astro` files, from accessibility in the template to unescaped `set:html` and APIs Astro has replaced. Biome has fewer, and lints and formats the frontmatter, markup and styles together.",
  linters: {
    biome: {
      headline: "Biome for whole .astro files",
      highlights: [
        {
          body: "The preset turns on Biome’s full support for `.astro` files, so its {core} core rules read your markup and styles as well as the frontmatter.",
          title: "Core rules, in templates",
        },
        {
          body: "Biome formats `.astro` files itself, so you don’t need `prettier-plugin-astro`.",
          title: "Formatting without Prettier",
        },
        {
          body: "Biome has no rule for `set:html`, `client:only` or Astro’s APIs. If you render HTML from a CMS, that’s a reason to pick ESLint.",
          title: "What it leaves to ESLint",
        },
      ],
      intro:
        "Biome lints and formats the frontmatter, markup and styles of an `.astro` file together. That brings its accessibility rules to your templates, along with one that keeps component styles scoped.",
    },
    eslint: {
      headline: "ESLint for Astro templates",
      highlights: [
        {
          body: "Most of the rules check accessibility in the template. Astro sites are often content sites, where missing `alt` text and vague links do the most harm.",
          title: "Mostly accessibility",
        },
        {
          body: "React, Vue, Svelte or Solid components inside an Astro project need their own preset. Pass both: `--frameworks astro react`.",
          title: "Islands get their own rules",
        },
        {
          body: "`unicorn/prefer-module` expects ES module syntax in every file, and an `.astro` file isn’t one. The preset turns it off there and keeps a rule against CommonJS.",
          title: "One core rule comes off",
        },
      ],
      intro:
        "{rules} rules, nearly all from `eslint-plugin-astro`. It reads the template as well as the frontmatter, and knows Astro’s own directives and content APIs.",
    },
  },
  metaDescription:
    "Lint whole .astro files with ESLint or Biome: frontmatter, markup, accessibility and styles. See what each one reports, and set it up in one command.",
  metaTitle: "Astro lint config for ESLint and Biome | Ultracite",
  reading: [
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
    {
      description:
        "Why rules for unescaped HTML report the call, and what that can’t tell you.",
      href: "/research/security-rules",
      title: "Security rules",
    },
  ],
  related: ["react", "svelte", "vue"],
  sources: [
    {
      title: "Astro: Editor setup",
      url: "https://docs.astro.build/en/editor-setup/",
    },
    {
      title: "Astro: Template directives",
      url: "https://docs.astro.build/en/reference/directives-reference/",
    },
    {
      title: "Astro: TypeScript",
      url: "https://docs.astro.build/en/guides/typescript/",
    },
    {
      title: "eslint-plugin-astro: no-unsafe-inline-scripts",
      url: "https://ota-meshi.github.io/eslint-plugin-astro/rules/no-unsafe-inline-scripts/",
    },
    {
      title: "Biome: Language support",
      url: "https://biomejs.dev/internals/language-support/",
    },
    {
      title: "Oxlint: Compatibility",
      url: "https://oxc.rs/compatibility",
    },
  ],
};
