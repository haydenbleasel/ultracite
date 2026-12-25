import type { FrameworkPageContent } from "./types";

export const svelte: FrameworkPageContent = {
  catches: [
    {
      body: "Without a key, Svelte updates rows by position. Remove the first item and the last component is the one that goes, along with its state.",
      rules: {
        eslint: "svelte/require-each-key",
      },
      title: "An `{#each}` block with no key",
    },
    {
      body: "Svelte’s docs say not to update state inside effects. A `$state` that an `$effect` keeps in sync is a `$derived` with extra steps.",
      rules: {
        eslint: "svelte/prefer-writable-derived",
      },
      title: "`$effect` doing the work of `$derived`",
    },
    {
      body: "`{@html}` doesn’t escape anything. Pass it text a user wrote and that text can run scripts.",
      rules: {
        eslint: "svelte/no-at-html-tags",
      },
      title: "Unescaped HTML from `{@html}`",
    },
    {
      body: "Your component also runs on the server, where there’s no `window`. Read it in `onMount`, or behind a `browser` check.",
      rules: {
        eslint: "svelte/no-top-level-browser-globals",
      },
      title: "`window` read during rendering",
    },
    {
      body: '`href="/about"` breaks when the app is served from a base path. SvelteKit’s `resolve()` adds it, and checks that the route exists.',
      rules: {
        eslint: "svelte/no-navigation-without-resolve",
      },
      title: "A SvelteKit link without `resolve()`",
    },
    {
      body: "The Svelte compiler already warns about accessibility, in output that scrolls past. On ESLint those warnings become errors, and Biome checks the markup itself.",
      rules: {
        biome: "a11y/useAltText",
        eslint: "svelte/valid-compile",
      },
      title: "An image with no `alt`",
    },
    {
      body: "Inside a form, a `<button>` with no `type` submits it.",
      rules: {
        biome: "a11y/useButtonType",
        eslint: "svelte/button-has-type",
      },
      title: "A button with no `type`",
    },
    {
      body: '`style="padding: 8px"` can’t be themed or overridden. The component already has a scoped `<style>` block for it.',
      rules: {
        biome: "style/noInlineStyles",
        eslint: "svelte/no-inline-styles",
      },
      title: "An inline style",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Svelte 5.63",
  },
  example: {
    code: `<script lang="ts">
  let { products, query } = $props();
  let matches = $state([]);

  $effect(() => {
    matches = products.filter((product) => product.name.includes(query));
  });
</script>

<ul>
  {#each matches as product}
    <li style="padding: 8px">
      <img src={product.image} />
      <button onclick={() => (product.saved = true)}>Save</button>
      {@html product.description}
    </li>
  {/each}
</ul>
`,
    dependencies: ["svelte"],
    lang: "svelte",
    path: "src/lib/product-list.svelte",
    presets: ["svelte"],
  },
  faqs: [
    {
      answer:
        "ESLint, if you want Svelte’s own mistakes caught: runes, `{#each}` keys, `{@html}` and SvelteKit links. Biome has no rules for those. What it offers is one tool that lints and formats the markup, styles and script.",
      question: "Should I use ESLint or Biome for Svelte?",
    },
    {
      answer:
        "Yes, the preset is written for runes. It reports state that should be `$derived`, `$inspect` calls left in, and props that are never used. The rules for stores and `$:` are on as well, for components you haven’t migrated.",
      question: "Does the ESLint preset support Svelte 5 and runes?",
    },
    {
      answer:
        "On ESLint, yes. `svelte/no-navigation-without-resolve` checks links and `goto()`, and two more check what a `+page.svelte` file can export and which props it takes.",
      question: "Do the rules know SvelteKit?",
    },
    {
      answer:
        "Yes, for Svelte 5. Biome formats and lints the markup, styles and script of a `.svelte` file, including blocks like `{#if}`. It calls this experimental and leaves it off, and the preset turns it on. Svelte 4 and earlier aren’t supported.",
      question: "Does Biome support Svelte?",
    },
    {
      answer:
        "In a `.svelte` file, an import used only in the markup, or a rune like `$state` that’s never imported, can look like a mistake to Biome. The preset turns off `noUnusedImports` and `noUndeclaredVariables` there and keeps them on everywhere else.",
      question:
        "Why does the Biome preset turn two core rules off in .svelte files?",
    },
    {
      answer:
        "Oxlint only reads the `<script>` blocks of a `.svelte` file, with rules for JavaScript in general. It has none for Svelte, so ESLint or Biome will tell you more.",
      question: "Can I use Oxlint for Svelte?",
    },
  ],
  headline: "Svelte 5 lint rules, from runes to markup",
  intro:
    "ESLint is the linter that knows Svelte, with {eslint} rules for runes, keyed blocks, unescaped HTML and SvelteKit links. Biome knows little about Svelte itself, but its accessibility and style rules reach your markup, and it formats the file too.",
  linters: {
    biome: {
      headline: "Biome for Svelte 5 components",
      highlights: [
        {
          body: "The Svelte preset itself adds {rules} rules. What you’re really getting is Biome’s {core} core rules, accessibility included, working inside `.svelte` files.",
          title: "Mostly core, on more files",
        },
        {
          body: "Biome formats the markup, script and styles of a component in one pass, without `prettier-plugin-svelte`.",
          title: "It formats components",
        },
        {
          body: "The Svelte compiler has its own accessibility warnings. Biome’s overlap with some of them, so you may see the same problem in both places.",
          title: "The compiler still helps",
        },
      ],
      intro:
        "Biome reads whole `.svelte` files, so its accessibility, style and correctness rules reach your markup too. It knows little about Svelte itself: for runes, keys and `{@html}`, use ESLint.",
    },
    eslint: {
      headline: "ESLint for runes and SvelteKit",
      highlights: [
        {
          body: "`svelte/valid-compile` runs the Svelte compiler as a lint rule. Whatever it warns about, accessibility included, fails the check instead of scrolling past in the dev server.",
          title: "Compiler warnings become errors",
        },
        {
          body: "A component declares props with `let { a } = $props()`, which ESLint’s own `prefer-const` would rewrite. The preset uses the Svelte plugin’s version, which leaves runes alone.",
          title: "`let` stays where Svelte needs it",
        },
        {
          body: "It reads `.svelte` files, and `.svelte.ts` modules where runes work too, so shared state gets the same checks as your components.",
          title: "Rune modules count as well",
        },
      ],
      intro:
        "All {rules} rules come from `eslint-plugin-svelte`. It reads your markup as well as your runes, and brings the Svelte compiler’s own warnings along as errors.",
    },
  },
  metaDescription:
    "Lint Svelte 5 and SvelteKit with ESLint, for runes, each keys and {@html}, or with Biome, for markup, styles and formatting in one tool.",
  metaTitle: "Svelte 5 lint config for ESLint and Biome | Ultracite",
  reading: [
    {
      description:
        "Why rules for unescaped HTML report the call, and what that can’t tell you.",
      href: "/research/security-rules",
      title: "Security rules",
    },
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
  ],
  related: ["vitest", "playwright", "astro"],
  sources: [
    {
      title: "Svelte: $effect",
      url: "https://svelte.dev/docs/svelte/$effect",
    },
    {
      title: "Svelte: {#each}",
      url: "https://svelte.dev/docs/svelte/each",
    },
    {
      title: "Svelte: {@html}",
      url: "https://svelte.dev/docs/svelte/@html",
    },
    {
      title: "Svelte: Compiler warnings",
      url: "https://svelte.dev/docs/svelte/compiler-warnings",
    },
    {
      title: "Svelte CLI: eslint",
      url: "https://svelte.dev/docs/cli/eslint",
    },
    {
      title: "eslint-plugin-svelte: no-navigation-without-resolve",
      url: "https://sveltejs.github.io/eslint-plugin-svelte/rules/no-navigation-without-resolve/",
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
