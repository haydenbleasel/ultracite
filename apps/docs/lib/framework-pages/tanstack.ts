import type { FrameworkPageContent } from "./types";

export const tanstack: FrameworkPageContent = {
  catches: [
    {
      body: '`queryKey: ["post"]` with a `queryFn` that reads `postId` caches every post under one key, and the page shows whichever loaded first.',
      rules: {
        eslint: "@tanstack/query/exhaustive-deps",
      },
      title: "A query key that leaves something out",
    },
    {
      body: "TanStack Query re-renders a component only for the fields it reads. `...rest` reads them all, so it re-renders for every change.",
      rules: {
        eslint: "@tanstack/query/no-rest-destructuring",
        oxlint: "react-doctor/query-no-rest-destructuring",
      },
      title: "Rest destructuring on a query",
    },
    {
      body: "`new QueryClient()` inside a component makes a new cache on each render and throws the old one away.",
      rules: {
        eslint: "@tanstack/query/stable-query-client",
        oxlint: "react-doctor/query-stable-query-client",
      },
      title: "A `QueryClient` made while rendering",
    },
    {
      body: "Write the key and `queryFn` in one `queryOptions()` and the component, the loader and the invalidation all use the same key, with its types.",
      rules: {
        eslint: "@tanstack/query/prefer-query-options",
      },
      title: "A query defined where it’s used",
    },
    {
      body: "The server has the new data and the cache doesn’t. Without an `invalidateQueries`, the list keeps showing what it had.",
      rules: {
        eslint: "react-doctor/query-mutation-missing-invalidation",
        oxlint: "react-doctor/query-mutation-missing-invalidation",
      },
      title: "A mutation that leaves the cache stale",
    },
    {
      body: "TypeScript infers route options in order, so a `loader` written before `beforeLoad` can’t see the context it returns.",
      rules: {
        eslint: "@tanstack/router/create-route-property-order",
        oxlint: "react-doctor/tanstack-start-route-property-order",
      },
      title: "Route options in the wrong order",
    },
    {
      body: "A route’s `loader` runs in the browser too, so a secret read there is either missing or public. Read it in a server function.",
      rules: {
        eslint: "react-doctor/tanstack-start-no-secrets-in-loader",
        oxlint: "react-doctor/tanstack-start-no-secrets-in-loader",
      },
      title: "A secret read in a loader",
    },
    {
      body: "`createServerFn()` is a public endpoint. Whatever types you gave its input, anyone can send something else.",
      rules: {
        eslint: "react-doctor/tanstack-start-server-fn-validate-input",
        oxlint: "react-doctor/tanstack-start-server-fn-validate-input",
      },
      title: "A server function that trusts its input",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Query 5.108, Router 1.172 and Start 1.170",
  },
  example: {
    code: `import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

const fetchPost = async (id: string) => {
  const response = await fetch(\`/api/posts/\${id}\`);
  return response.json();
};

export const Route = createFileRoute("/posts/$postId")({
  component: PostPage,
  loader: ({ context }) => context.user,
  beforeLoad: () => ({ user: "ada" }),
});

function PostPage() {
  const { postId } = Route.useParams();
  const { data, ...rest } = useQuery({
    queryFn: () => fetchPost(postId),
    queryKey: ["post"],
  });

  if (rest.isPending) {
    return <p>Loading…</p>;
  }

  return <h1>{data.title}</h1>;
}
`,
    dependencies: ["react", "@tanstack/react-query", "@tanstack/react-router"],
    lang: "tsx",
    path: "src/routes/posts.$postId.tsx",
    presets: ["react", "tanstack"],
  },
  faqs: [
    {
      answer:
        "ESLint, if you build query keys by hand. Only TanStack’s own ESLint plugin compares a `queryKey` with its `queryFn`, in `@tanstack/query/exhaustive-deps`. Oxlint covers most of the rest once you add React Doctor’s plugin, which it runs in JavaScript, so a check takes longer.",
      question: "Should I use ESLint or Oxlint for TanStack?",
    },
    {
      answer:
        "`init` selects the preset when it finds `@tanstack/react-query`, `@tanstack/react-router` or `@tanstack/react-start`. You can use one without the others: rules for a library you don’t use find nothing to report.",
      question: "Do I need all three libraries?",
    },
    {
      answer:
        "No. Biome’s TanStack preset only lets route files keep names like `$postId.tsx`. You still get its core and React rules.",
      question: "Does Biome have TanStack rules?",
    },
    {
      answer:
        "No. TanStack Router names files with `$`, `_` and `-`, which the kebab-case rules in Oxlint, Biome and ESLint would reject, so the preset turns them off for route files.",
      question: "Will the linter complain about $postId.tsx?",
    },
    {
      answer:
        "Three, in `ultracite/eslint/tanstack/type-aware`: structural sharing in `select`, async client components, and client code in server components. `init --type-aware` adds them.",
      question: "Does ESLint have type-aware rules for TanStack?",
    },
    {
      answer:
        "No. `*.gen.*` files are in the ignore list Ultracite gives every tool, so the generated route tree is skipped.",
      question: "Do they lint routeTree.gen.ts?",
    },
  ],
  headline: "Lint rules for TanStack Query, Router and Start",
  intro:
    "Rules for bugs that show up as stale data, lost types or a leaked secret. ESLint has {eslint}, from TanStack’s own plugins and React Doctor. Oxlint can run {oxlint} of React Doctor’s for Query and Start, as an opt-in.",
  jsPlugins: "oxlint-plugin-react-doctor",
  linters: {
    eslint: {
      headline: "ESLint for Query, Router and Start",
      highlights: [
        {
          body: "`@tanstack/query/exhaustive-deps` compares your `queryKey` with what `queryFn` reads. On Oxlint, neither the built-in rules nor the opt-in plugin has an equivalent.",
          title: "The rule to stay for",
        },
        {
          body: "Order rules look like fussiness. In Router they change which types a callback can see, and `ultracite fix` puts the properties right for you.",
          title: "Order that affects types",
        },
        {
          body: "The React preset comes along with this one, so hooks, effects and accessibility are covered too.",
          title: "React’s rules underneath",
        },
      ],
      intro:
        "TanStack’s own plugins for Query and Router, plus React Doctor’s rules for Start’s loaders and server functions. {rules} rules, over ESLint’s full React preset.",
    },
    oxlint: {
      headline: "TanStack rules for Oxlint, opt-in",
      highlights: [
        {
          body: "The preset adds {rules} TanStack rules. Alongside them you get React Doctor’s general React rules, from the same package.",
          title: "What the plugin adds",
        },
        {
          body: "Oxlint’s own rules stay native, and only the plugin’s run in JavaScript. If a check gets too slow, drop the plugin and keep the rest.",
          title: "Only this part is slower",
        },
        {
          body: "Several rules look at Start’s server boundary: secrets in loaders, unvalidated input, a `GET` that changes data.",
          title: "It watches the server boundary",
        },
      ],
      intro:
        "Oxlint has no TanStack rules built in. React Doctor’s plugin adds {rules} for Query and Start, and this command sets it up with the React preset and strict core rules.",
    },
  },
  metaDescription:
    "Lint TanStack Query, Router and Start with ESLint, or Query and Start with Oxlint: stale caches, unstable clients and secrets in loaders.",
  metaTitle: "TanStack lint config for ESLint and Oxlint | Ultracite",
  reading: [
    {
      description:
        "Kebab-case names, the routers that need others, and the rename git misses.",
      href: "/research/filenames",
      title: "File names",
    },
    {
      description:
        "React Doctor and the other JavaScript plugins Oxlint can run.",
      href: "/docs/presets#eslint-parity",
      title: "Optional presets",
    },
  ],
  related: ["react", "remix", "vitest"],
  sources: [
    {
      title: "TanStack Query: ESLint plugin",
      url: "https://tanstack.com/query/latest/docs/eslint/eslint-plugin-query",
    },
    {
      title: "TanStack Router: ESLint plugin",
      url: "https://tanstack.com/router/latest/docs/eslint/eslint-plugin-router",
    },
    {
      title: "TanStack Router: File naming conventions",
      url: "https://tanstack.com/router/latest/docs/routing/file-naming-conventions",
    },
    {
      title: "TanStack Start: Server functions",
      url: "https://tanstack.com/start/latest/docs/framework/react/guide/server-functions",
    },
  ],
};
