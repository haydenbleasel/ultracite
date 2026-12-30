import type { FrameworkPageContent } from "./types";

export const vessel: FrameworkPageContent = {
  catches: [
    {
      body: "`load` runs on the server, before React renders the page. A hook called there throws, and the page never loads. Read data in `load` and keep hooks in the component.",
      rules: {
        biome: "correctness/useHookAtTopLevel",
        eslint: "react-hooks/rules-of-hooks",
        oxlint: "react/rules-of-hooks",
      },
      title: "A hook in `load`",
    },
    {
      body: 'Without `alt`, a screen reader may read out the file name. Describe the image, or use `alt=""` when it’s decoration.',
      rules: {
        biome: "a11y/useAltText",
        eslint: "jsx-a11y/alt-text",
        oxlint: "jsx-a11y/alt-text",
      },
      title: "An image with no alt text",
    },
    {
      body: "A `<button>` in a form submits it unless you say otherwise. Vessel’s actions run on that submit, so a button meant to open a menu can post the form.",
      rules: {
        biome: "a11y/useButtonType",
        eslint: "react/button-has-type",
        oxlint: "react/button-has-type",
      },
      title: "A button with no type",
    },
  ],
  checked: {
    date: "2026-12-29",
    version: "Vessel 0.2.0-alpha.31",
  },
  example: {
    code: `import type { LoadContext, PageProps } from "vessel-react";

import { getPost } from "@/lib/posts.server";

export function generateStaticParams() {
  return [{ slug: "hello" }];
}

export async function load({ params }: LoadContext<"slug">) {
  const post = await getPost(params.slug);
  return { post };
}

export default function PostPage({ data }: PageProps<typeof load>) {
  return (
    <article>
      <h1>{data.post.title}</h1>
      <img src={data.post.cover} />
      {data.post.tags.map((tag, index) => (
        <a href={"/tags/" + tag} key={index}>
          {tag}
        </a>
      ))}
    </article>
  );
}
`,
    dependencies: ["vessel-react", "react"],
    lang: "tsx",
    path: "app/posts/[slug]/page.tsx",
    presets: ["react", "vessel"],
    support: {
      "lib/posts.server.ts": `export interface Post { cover: string; tags: string[]; title: string }
export const getPost = (slug: string): Promise<Post> => fetch(slug).then((response) => response.json());
`,
    },
  },
  faqs: [
    {
      answer:
        "Two things. Pages and `route.ts` handlers can export functions written as declarations, which is how Vessel’s docs write `load`, `action` and `GET`. And a page’s `load` can be `async` with nothing to await. Biome’s core rules already allow the first. Everything else comes from core and the React preset.",
      question: "What does the Vessel preset change?",
    },
    {
      answer:
        "On Oxlint and ESLint, yes, everywhere but your `page.tsx` and `route.ts` files. Components and the rest of the app still get reported for function declarations. Write those as `const` arrow functions, or change `func-style` in your own config.",
      question: "Is func-style still on in a Vessel app?",
    },
    {
      answer:
        "No. `.vessel` is in the ignore list every Ultracite config uses, next to `dist`, so the linters, Oxfmt and Biome’s formatter skip it. Prettier has no such list and goes by your `.gitignore`, so keep `.vessel` there.",
      question: "Does Ultracite check Vessel’s build output?",
    },
    {
      answer:
        "Not that we know of. If one comes out for ESLint, add it to `eslint.config.mjs` after Ultracite’s presets.",
      question: "Is there a Vessel lint plugin?",
    },
  ],
  headline: "Strict React linting for Vessel apps",
  intro:
    "Vessel pages export functions that Ultracite’s core rules would have you rewrite. This preset lets them through and leaves the strict React and accessibility rules on. It adds no rules of its own.",
  linters: {
    biome: {
      headline: "Biome for Vessel",
      highlights: [
        {
          body: "Biome’s `useAwait` reports an `async` function that never awaits. The preset turns it off in page files, so `load` can be `async` before it reads anything.",
          title: "An async load passes",
        },
        {
          body: "Biome’s stable rules have nothing against function declarations, so there was nothing to change for `action` or `generateStaticParams`.",
          title: "Declarations already pass",
        },
      ],
      intro:
        "Core and the React preset, with one rule off in your pages. Biome lints and formats from the same config.",
    },
    eslint: {
      headline: "ESLint for Vessel",
      highlights: [
        {
          body: "`func-style` asks for `const load = () => …`. The preset turns it off in pages and `route.ts` handlers, so the declarations in Vessel’s docs pass. So does a helper declared beside them.",
          title: "Declarations pass",
        },
        {
          body: "`require-await` reports an `async` function that never awaits. It’s off in pages, so `load` can be `async` before it reads anything.",
          title: "An async load passes",
        },
        {
          body: "Components and everything else in the app are still held to both rules.",
          title: "Only where Vessel needs it",
        },
      ],
      intro:
        "ESLint’s full React preset, with hooks, accessibility and React Doctor, adjusted for the functions Vessel’s pages and routes export.",
    },
    oxlint: {
      headline: "Oxlint for Vessel",
      highlights: [
        {
          body: "`func-style` asks for `const load = () => …`. The preset turns it off in pages and `route.ts` handlers, so the declarations in Vessel’s docs pass. So does a helper declared beside them.",
          title: "Declarations pass",
        },
        {
          body: "`require-await` reports an `async` function that never awaits. It’s off in pages, so `load` can be `async` before it reads anything.",
          title: "An async load passes",
        },
        {
          body: "Components and everything else in the app are still held to both rules.",
          title: "Only where Vessel needs it",
        },
        {
          body: "Both use this preset, and treat a page’s exports the same way.",
          title: "On Vite+ or Bun",
        },
      ],
      intro:
        "Core and the React preset, all built into Oxlint, adjusted for the functions Vessel’s pages and routes export.",
    },
  },
  metaDescription:
    "Strict Oxlint, Biome or ESLint rules for Vessel apps. Exported load, action and generateStaticParams functions pass, and React rules stay on.",
  metaTitle: "Lint config for Vessel apps | Ultracite",
  reading: [
    {
      description:
        "What the choice between declarations and arrow functions changes, and what it doesn’t.",
      href: "/research/func-style",
      title: "Function style",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["react", "next", "vitest"],
  sources: [
    {
      title: "Vessel: Routing",
      url: "https://vesseljs.com/routing",
    },
    {
      title: "Vessel: Data & forms",
      url: "https://vesseljs.com/data",
    },
  ],
};
