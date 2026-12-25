import type { FrameworkPageContent } from "./types";

export const qwik: FrameworkPageContent = {
  catches: [
    {
      body: "Code behind a `$` is loaded later, in a browser that never ran your component. It can only use values Qwik can serialize, and a plain function isn’t one.",
      rules: {
        biome: "correctness/useQwikValidLexicalScope",
      },
      title: "A `$` closure that captures a function",
    },
    {
      body: "Qwik City finds `routeLoader$` by looking at what a route file exports. Anywhere else it’s never called.",
      rules: {
        biome: "correctness/useQwikLoaderLocation",
        eslint: "qwik/loader-location",
      },
      title: "A `routeLoader$` that isn’t exported",
    },
    {
      body: "`useVisibleTask$` runs as soon as the component is on screen, which is the startup work Qwik exists to avoid. Its docs call it a last resort.",
      rules: {
        biome: "correctness/noQwikUseVisibleTask",
        eslint: "qwik/no-use-visible-task",
      },
      title: "`useVisibleTask$` out of habit",
    },
    {
      body: "An async handler loads first, and by then the browser has already submitted the form. Use the `preventdefault:submit` attribute.",
      rules: {
        eslint: "qwik/no-async-prevent-default",
      },
      title: "`preventDefault()` in an async handler",
    },
    {
      body: "Without `width` and `height`, the page jumps when the image arrives.",
      rules: {
        biome: "correctness/useImageSize",
        eslint: "qwik/jsx-img",
      },
      title: "An image with no size",
    },
    {
      body: "Qwik uses HTML’s own names, `class` and `for`.",
      rules: {
        biome: "suspicious/noReactSpecificProps",
        eslint: "qwik/no-react-props",
      },
      title: "`className` and `htmlFor`",
    },
    {
      body: "Without `alt`, a screen reader reads out the file name or says nothing.",
      rules: {
        biome: "a11y/useAltText",
        eslint: "jsx-a11y/alt-text",
        oxlint: "jsx-a11y/alt-text",
      },
      title: "An image with no `alt`",
    },
    {
      body: "An `<iframe>` with no `title` is announced as a frame, with no clue what’s in it.",
      rules: {
        biome: "a11y/useIframeTitle",
        eslint: "jsx-a11y/iframe-has-title",
        oxlint: "jsx-a11y/iframe-has-title",
      },
      title: "An embed with no name",
    },
    {
      body: '`href="#"` jumps to the top of the page and announces a link that goes nowhere. If it does something, it’s a button.',
      rules: {
        biome: "a11y/useValidAnchor",
        eslint: "jsx-a11y/anchor-is-valid",
        oxlint: "jsx-a11y/anchor-is-valid",
      },
      title: "A link used as a button",
    },
    {
      body: "`tabIndex={3}` jumps ahead of everything else on the page, so keyboard focus no longer follows what people see.",
      rules: {
        biome: "a11y/noPositiveTabindex",
        eslint: "jsx-a11y/tabindex-no-positive",
        oxlint: "jsx-a11y/tabindex-no-positive",
      },
      title: "A tab order set by hand",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Qwik 1.20 and 2.0 RC",
  },
  example: {
    code: `import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { routeLoader$ } from "@builder.io/qwik-city";

const useProducts = routeLoader$(async () => {
  const response = await fetch("https://example.com/products.json");
  return response.json();
});

export default component$(() => {
  const products = useProducts();
  const width = useSignal(0);
  const format = (price: number) => \`$\${price.toFixed(2)}\`;

  useVisibleTask$(() => {
    width.value = window.innerWidth;
  });

  return (
    <ul className="products">
      {products.value.map((product) => (
        <li onClick$={() => console.log(format(product.price))}>
          <img src={product.image} />
          {product.name}
        </li>
      ))}
    </ul>
  );
});
`,
    dependencies: ["@builder.io/qwik", "@builder.io/qwik-city"],
    lang: "tsx",
    path: "src/routes/products/index.tsx",
    presets: ["qwik"],
  },
  faqs: [
    {
      answer:
        "Biome or ESLint, if you want rules for Qwik itself. `init` puts new projects on Oxlint unless you say otherwise. Add `--linter biome` and you get {biome} Qwik rules, still in one fast binary. ESLint runs Qwik’s own plugin, which has the most.",
      question: "Which linter should a Qwik project use?",
    },
    {
      answer:
        "On ESLint it does, so `qwik/valid-lexical-scope` is in `ultracite/eslint/qwik/type-aware`. Add `--type-aware` to `init` to turn it on. Biome’s `useQwikValidLexicalScope` works from the code itself and is on by default.",
      question: "Does the lexical scope rule need types?",
    },
    {
      answer:
        "`qwik/loader-location` reports a `routeLoader$` that a route file doesn’t export. Loaders have to be exported from an `index.tsx` or `layout.tsx` in `src/routes`, or re-exported from one.",
      question: "Why does ESLint report my routeLoader$?",
    },
    {
      answer:
        "Not yet on Oxlint or ESLint. Their keyboard rules look for `onClick`, and Qwik writes `onClick$`. The rules are switched on, ready for when the linters learn the name.",
      question: "Do they catch a clickable div?",
    },
    {
      answer:
        "Yes. `init` finds both `@builder.io/qwik` and `@qwik.dev/core`, the package name from 2.0 on.",
      question: "Do the presets work with Qwik 2?",
    },
  ],
  headline: "Lint rules for what a Qwik closure captures",
  intro:
    "A `$` closure can only capture what Qwik can serialize. Biome checks that out of the box. ESLint has every rule in Qwik’s own plugin, with that one as a type-aware add-on. Oxlint has no rules for Qwik, and checks the accessibility of your JSX.",
  linters: {
    biome: {
      headline: "Biome’s built-in rules for Qwik",
      highlights: [
        {
          body: "Capture the wrong thing and Qwik can’t serialize the page. Biome reports it in your editor by default, and in ESLint you have to opt in.",
          title: "It checks captures by default",
        },
        {
          body: "The Qwik rules ship inside Biome, so there’s no `eslint-plugin-qwik` to match to your Qwik version.",
          title: "No plugin versions to match",
        },
        {
          body: "Qwik’s `onClick$` isn’t a name Biome’s keyboard rules know. A clickable `<div>` passes, so check those by hand.",
          title: "One gap in accessibility",
        },
      ],
      intro:
        "Biome has Qwik’s most important rule on by default: a `$` closure can’t capture a value Qwik can’t serialize. With it come rules for loaders, visible tasks and React habits.",
    },
    eslint: {
      headline: "Qwik’s own ESLint plugin, set to strict",
      highlights: [
        {
          body: "Qwik’s docs explain each of these rules with an example. When one stops you, that page is usually the quickest way to understand why.",
          title: "The rules are documented",
        },
        {
          body: "`qwik/unused-server` reports a `server$()` you wrote and never call, and `qwik/no-async-prevent-default` a form that will reload the page anyway.",
          title: "Mistakes only Qwik has",
        },
        {
          body: "The accessibility rules match React’s `onClick`, and Qwik’s is `onClick$`. A clickable `<div>` passes until the plugin learns the name, so check those by hand.",
          title: "One gap in accessibility",
        },
      ],
      intro:
        "The plugin Qwik’s docs recommend, with every rule on: loader placement, visible tasks, async `preventDefault()`, keys. {rules} rules in all, with JSX accessibility.",
    },
    oxlint: {
      headline: "Oxlint for Qwik’s JSX",
      highlights: [
        {
          body: "All {rules} rules in this preset are accessibility rules. Nothing here knows what a `$` means, so a bad capture gets through.",
          title: "Accessibility, not resumability",
        },
        {
          body: "Biome is a fast native linter too, and it has rules for Qwik itself. If you’re choosing today, start there.",
          title: "Biome is the closer fit",
        },
        {
          body: "Qwik writes a label’s target as `for`, which Oxlint’s label rule can’t be told about from a preset yet. The rule is off so correct labels aren’t reported.",
          title: "The label rule is off",
        },
      ],
      intro:
        "Oxlint checks the accessibility of your JSX and the rest of your TypeScript. It has no rules for Qwik itself, and Biome does, so compare the two before you choose.",
    },
  },
  metaDescription:
    "Lint Qwik with Biome, ESLint or Oxlint. See which one checks what a $ closure captures, where loaders live and how useVisibleTask$ is used.",
  metaTitle: "Qwik lint config: Biome, ESLint or Oxlint | Ultracite",
  reading: [
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
    {
      description:
        "What type-aware rules add on each linter, and what they cost.",
      href: "/docs/configuration",
      title: "Configuration",
    },
  ],
  related: ["solid", "react", "vitest"],
  sources: [
    {
      title: "Qwik: ESLint rules",
      url: "https://qwik.dev/docs/advanced/eslint/",
    },
    {
      title: "Qwik: Tasks",
      url: "https://qwik.dev/docs/core/tasks/",
    },
    {
      title: "Qwik: Route loaders",
      url: "https://qwik.dev/docs/route-loader/",
    },
    {
      title: "Qwik: The $ sign",
      url: "https://qwik.dev/docs/advanced/dollar/",
    },
  ],
};
