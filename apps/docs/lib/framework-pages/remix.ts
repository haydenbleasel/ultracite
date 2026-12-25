import type { FrameworkPageContent } from "./types";

export const remix: FrameworkPageContent = {
  catches: [
    {
      body: "`useLoaderData()` on its own returns `any`, so a renamed field compiles and breaks at runtime. Pass it `typeof loader`, or use the generated `Route` types.",
      rules: {
        eslint: "remix/use-loader-data-types",
      },
      title: "Loader data with no type",
    },
    {
      body: "`fetch` only rejects when the network fails. A 404 resolves, and `response.json()` parses the error page.",
      rules: {
        eslint: "react-doctor/no-fetch-response-used-without-status-check",
      },
      title: "A `fetch` in a loader with no status check",
    },
    {
      body: "`key={index}` silences the missing-key warning and keeps the bug: the index stays put when the items move.",
      rules: {
        eslint: "react-doctor/no-array-index-as-key",
      },
      title: "The array index as a key",
    },
    {
      body: "A route already has a `loader`. Fetching in an effect waits for the JavaScript, renders empty, then renders again.",
      rules: {
        eslint: "react-doctor/no-fetch-in-effect",
      },
      title: "Data fetched in an effect",
    },
    {
      body: "`setTitle(name.toUpperCase())` in an effect renders the old value first. Work it out while rendering and the state isn’t needed.",
      rules: {
        eslint: "react-hooks/set-state-in-effect",
      },
      title: "State copied from props",
    },
    {
      body: "Text next to an input isn’t its label. Someone using a screen reader hears “edit text” and nothing else.",
      rules: {
        eslint: "jsx-a11y/label-has-associated-control",
      },
      title: "A label tied to no field",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "React Router 8.5",
  },
  example: {
    code: `import { useLoaderData } from "react-router";
import type { LoaderFunctionArgs } from "react-router";

export async function loader({ params }: LoaderFunctionArgs) {
  const response = await fetch(\`https://example.com/posts/\${params.slug}\`);
  return response.json();
}

export default function Post() {
  const post = useLoaderData();

  return (
    <article>
      <h1>{post.title}</h1>
      <img src={post.cover} />
      {post.tags.map((tag, index) => (
        <a href={"/tags/" + tag} key={index}>
          {tag}
        </a>
      ))}
    </article>
  );
}
`,
    dependencies: ["react-router", "react"],
    lang: "tsx",
    path: "app/routes/posts.$slug.tsx",
    presets: ["react", "remix"],
  },
  faqs: [
    {
      answer:
        "Both. React Router 7 is what Remix 2 became, and version 8 carries on from there. `init` selects the preset for `react-router`, `@remix-run/react` or `@remix-run/node`. In the CLI its name is still `remix`.",
      question: "Is this for Remix or React Router?",
    },
    {
      answer:
        "No. Remix 3 is a new framework with its own components in place of React’s, and it’s a release candidate for now. This preset is built on the React rules.",
      question: "Does the preset support Remix 3?",
    },
    {
      answer:
        "React Router’s docs now prefer the generated types: `Route.ComponentProps` gives a component its `loaderData` already typed. If you’ve moved to those, you won’t call `useLoaderData` and the rule has nothing to report.",
      question: "Should I still write useLoaderData<typeof loader>?",
    },
    {
      answer:
        "Yes, for most of what’s here. Oxlint’s React preset has the hooks, JSX and accessibility rules built in, and `--frameworks remix` lets it accept route file names. It has no rules for loaders.",
      question: "Can I use Oxlint instead?",
    },
  ],
  headline: "Lint rules for React Router and Remix",
  intro:
    "Route files have names a strict linter rejects, and `useLoaderData` loses its type unless you give it one. The ESLint preset handles both, over the full React rules. In Oxlint and Biome, the preset allows the file names and adds no rules.",
  linters: {
    eslint: {
      headline: "ESLint for React Router and Remix",
      highlights: [
        {
          body: "`$slug.tsx`, `_index.tsx` and `posts_.$id.tsx` mean something to the router, and Ultracite wants kebab-case. On Oxlint and Biome the preset switches that rule off for route files. On ESLint they already pass.",
          title: "Route file names are safe",
        },
        {
          body: "The router’s own rules are few. The other few hundred come from the React preset, which `init` selects with it.",
          title: "Most of it is React",
        },
        {
          body: "A loader’s types are only as good as the check behind them. Look at `response.ok` before you trust `response.json()`.",
          title: "Types stop at the network",
        },
      ],
      intro:
        "Typed loader data, checked responses and route file names that pass, on top of ESLint’s full React preset. It works with React Router 7 and 8, and with Remix 2.",
    },
  },
  metaDescription:
    "A strict ESLint flat config for React Router 7 and 8 and Remix 2: typed loader data, checked fetch responses and the full React rules.",
  metaTitle: "ESLint config for React Router and Remix | Ultracite",
  reading: [
    {
      description:
        "Kebab-case names, the routers that need others, and the rename git misses.",
      href: "/research/filenames",
      title: "File names",
    },
    {
      description:
        "Why an effect’s dependency list is often the symptom, and what to write instead.",
      href: "/research/react-effects",
      title: "React effects",
    },
  ],
  related: ["react", "tanstack", "vitest"],
  sources: [
    {
      title: "React Router: File route conventions",
      url: "https://reactrouter.com/how-to/file-route-conventions",
    },
    {
      title: "React Router: Type safety",
      url: "https://reactrouter.com/explanation/type-safety",
    },
    {
      title: "Remix blog",
      url: "https://remix.run/blog",
    },
    {
      title: "eslint-plugin-remix",
      url: "https://github.com/alii/eslint-plugin-remix",
    },
  ],
};
