import type { FrameworkPageContent } from "./types";

export const next: FrameworkPageContent = {
  catches: [
    {
      body: "`params` and `searchParams` are promises, and Next.js 16 removed the synchronous fallback. `params.slug` is `undefined` until you await it.",
      rules: {
        eslint: "react-doctor/nextjs-async-dynamic-api-not-awaited",
      },
      title: "`params` read without `await`",
    },
    {
      body: 'React runs async components on the server only. In a `"use client"` file one compiles, then errors when it renders.',
      rules: {
        biome: "correctness/noNextAsyncClientComponent",
        eslint: "@next/next/no-async-client-component",
        oxlint: "nextjs/no-async-client-component",
      },
      title: "An async Client Component",
    },
    {
      body: "`next/image` resizes the file, serves a modern format and reserves the space, so the page doesn’t jump. A plain `<img>` does none of it.",
      rules: {
        biome: "performance/noImgElement",
        eslint: "@next/next/no-img-element",
        oxlint: "nextjs/no-img-element",
      },
      title: "`<img>` instead of `next/image`",
    },
    {
      body: "A `<script src>` with no `async` or `defer` holds up rendering until it has downloaded and run. `next/script` loads it after the page is interactive.",
      rules: {
        biome: "performance/noSyncScripts",
        eslint: "@next/next/no-sync-scripts",
        oxlint: "nextjs/no-sync-scripts",
      },
      title: "A script that blocks rendering",
    },
    {
      body: "Next.js tracks inline scripts by `id`. Without one it can’t tell whether the script has already run.",
      rules: {
        biome: "correctness/useInlineScriptId",
        eslint: "@next/next/inline-script-id",
        oxlint: "nextjs/inline-script-id",
      },
      title: "An inline `next/script` with no `id`",
    },
    {
      body: "`next/head` belongs to the Pages Router. In `app/`, titles and meta tags come from the `metadata` export or `generateMetadata`.",
      rules: {
        eslint: "react-doctor/nextjs-no-head-import",
      },
      title: "`next/head` in the App Router",
    },
    {
      body: "`redirect()` works by throwing. Inside a `try` block, your own `catch` swallows it and the visitor stays where they were.",
      rules: {
        eslint: "react-doctor/nextjs-no-redirect-in-try-catch",
      },
      title: "`redirect()` inside `try`",
    },
    {
      body: "`getStaticprops` is a valid export that Next.js never calls. The rule knows the names it looks for and reports the near misses.",
      rules: {
        eslint: "@next/next/no-typos",
        oxlint: "nextjs/no-typos",
      },
      title: "A misspelled data function",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Next.js 16.5",
  },
  example: {
    code: `import Head from "next/head";

import { getPost } from "@/lib/posts";

interface Props {
  params: { slug: string };
}

export default async function PostPage({ params }: Props) {
  const post = await getPost(params.slug);

  return (
    <article>
      <Head>
        <title>{post.title}</title>
      </Head>
      <link
        href="https://fonts.googleapis.com/css2?family=Inter"
        rel="stylesheet"
      />
      <script src="https://example.com/analytics.js" />
      <img src={post.cover} />
      <h1>{post.title}</h1>
      <p>{post.body}</p>
    </article>
  );
}
`,
    dependencies: ["next", "react"],
    lang: "tsx",
    path: "app/posts/[slug]/page.tsx",
    presets: ["react", "next"],
    support: {
      "lib/posts.ts": `export interface Post { body: string; cover: string; title: string }
export const getPost = (slug: string): Promise<Post> => fetch(slug).then((response) => response.json());
`,
    },
  },
  faqs: [
    {
      answer:
        "Next.js 16 removed it, and `next build` stopped linting too. `ultracite check` takes its place as a script, a git hook or a CI step. Next.js has a codemod, `next-lint-to-eslint-cli`, that moves an existing setup to the ESLint CLI first.",
      question: "What happened to next lint?",
    },
    {
      answer:
        "Oxlint, unless you need rules it doesn’t have. It has {oxlint} of the 22 rules in Next.js’s own ESLint plugin built in, and is much faster than ESLint. ESLint has all 22, and turns the App Router rules on by default. Biome has {biome}, and formats the project too.",
      question: "Which linter should I use for Next.js?",
    },
    {
      answer:
        "No. On ESLint, the preset loads `@next/eslint-plugin-next`, the plugin it wraps, and turns on every rule as an error. On Oxlint and Biome, remove it along with your ESLint config once `ultracite check` passes.",
      question: "Do I still need eslint-config-next?",
    },
    {
      answer:
        "From React Doctor’s plugin, `oxlint-plugin-react-doctor`. It reports `params` that aren’t awaited, `redirect()` in a `try`, `useSearchParams` with no Suspense boundary and missing metadata. They’re on by default in ESLint. In Oxlint they’re opt-in, with `--js-plugins oxlint-plugin-react-doctor`. Biome doesn’t have them.",
      question: "Where do the App Router rules come from?",
    },
    {
      answer:
        "Oxlint is missing one of the 22, `no-location-assign-relative-destination`, which reports `location.assign()` with a relative path. Biome covers images, inline scripts, `<head>` elements, `next/document` and `next/head` imports and async Client Components. It has nothing for custom fonts, `getStaticProps` typos or page links.",
      question: "Which Next.js rules are Oxlint and Biome missing?",
    },
  ],
  headline: "Next.js lint rules, now that next lint is gone",
  intro:
    "Next.js 16 removed `next lint`, and `next build` no longer checks your code. Ultracite sets up Oxlint, Biome or ESLint in its place, with rules for Next.js on top of strict React and accessibility ones.",
  linters: {
    biome: {
      headline: "Biome, set up for Next.js",
      highlights: [
        {
          body: "Biome’s `useAwait` reports an `async` function that never awaits. Next.js asks for exactly that in Server Actions and some route exports, so the preset turns it off.",
          title: "One core rule comes off",
        },
        {
          body: "Biome formats and lints with one binary and one `biome.jsonc`, so a Next.js project needs no Prettier config next to it.",
          title: "Formatting is included",
        },
        {
          body: "Blocking scripts, Google Fonts with no `display` and images with no size are general rules in Biome, so they’re in core and run whichever framework you pick.",
          title: "Core covers part of the page",
        },
      ],
      intro:
        "Biome has {rules} rules for Next.js, about images, inline scripts, `<head>` elements and async Client Components. They come with strict core and React rules, and Biome formats the project too.",
    },
    eslint: {
      headline: "ESLint for Next.js, past the defaults",
      highlights: [
        {
          body: "`eslint-config-next` reports many of its rules as warnings, which don’t fail a build. Here every rule is an error, so CI stops on it.",
          title: "Errors, not warnings",
        },
        {
          body: "Next.js’s own plugin is mostly about images, fonts, scripts and the Pages Router. The 25 React Doctor rules cover request APIs, metadata, redirects and client-side fetching in `app/`.",
          title: "Rules for the App Router",
        },
        {
          body: "`next build` ran ESLint up to version 15. From 16, nothing checks the code unless you ask, so add `ultracite check` to CI when you upgrade.",
          title: "The build no longer lints",
        },
      ],
      intro:
        "All 22 rules from Next.js’s own plugin, and 25 more for the App Router: unawaited `params`, swallowed redirects, missing metadata. They sit on top of strict React, accessibility and TypeScript rules.",
    },
    oxlint: {
      headline: "Next.js’s own lint rules, built into Oxlint",
      highlights: [
        {
          body: "The Next.js, React, accessibility and TypeScript rules are all compiled into Oxlint. `init` adds no plugins to your `package.json`.",
          title: "No plugins to install",
        },
        {
          body: "{optIn} App Router rules are a flag away. They run as a JavaScript plugin, which is slower than the native ones, so you choose when they’re worth it.",
          title: "App Router rules are opt-in",
        },
        {
          body: "`next build` ran ESLint up to version 15. From 16, nothing checks the code unless you ask, so add `ultracite check` to CI when you upgrade.",
          title: "The build no longer lints",
        },
      ],
      intro:
        "{rules} of the 22 rules in Next.js’s own ESLint plugin, running natively, with strict React and accessibility rules under them.",
    },
  },
  metaDescription:
    "Replace next lint with Oxlint, Biome or ESLint: strict Next.js 16 rules for images, scripts, fonts and the App Router, set up in one command.",
  metaTitle: "Next.js lint config: Oxlint, Biome or ESLint | Ultracite",
  reading: [
    {
      description:
        "Why an effect’s dependency list is often the symptom, and what to write instead.",
      href: "/research/react-effects",
      title: "React effects",
    },
    {
      description:
        "The React Doctor rules for the App Router, and the other JavaScript plugins Oxlint can run.",
      href: "/docs/presets#eslint-parity",
      title: "Optional presets",
    },
  ],
  related: ["react", "vitest", "playwright"],
  sources: [
    {
      title: "Next.js: Upgrading to version 16",
      url: "https://nextjs.org/docs/app/guides/upgrading/version-16",
    },
    {
      title: "Next.js: ESLint plugin",
      url: "https://nextjs.org/docs/app/api-reference/config/eslint",
    },
    {
      title: "Next.js: create-next-app",
      url: "https://nextjs.org/docs/app/api-reference/cli/create-next-app",
    },
  ],
};
