import type { FrameworkPageContent } from "./types";

export const solid: FrameworkPageContent = {
  catches: [
    {
      body: "Solid’s props are getters. `({ todo })` reads each one once, and the component never updates again. Keep `props` whole and read `props.todo` in the JSX.",
      rules: {
        biome: "correctness/noSolidDestructuredProps",
        eslint: "solid/no-destructure",
      },
      title: "Destructured props",
    },
    {
      body: "`count() * 2` in the component body runs once, when the component is created. Put it in a function, a memo or the JSX.",
      rules: {
        eslint: "solid/reactivity",
      },
      title: "A signal read outside anything reactive",
    },
    {
      body: "A Solid component function runs once. An `if` that returns early makes its choice then, and never looks again. `<Show>` does.",
      rules: {
        eslint: "solid/components-return-once",
      },
      title: "An early return",
    },
    {
      body: "`.map()` rebuilds every row when the list changes. `<For>` keeps the rows whose items stayed.",
      rules: {
        biome: "performance/useSolidForComponent",
        eslint: "solid/prefer-for",
      },
      title: "`.map()` where `<For>` belongs",
    },
    {
      body: "Solid tracks what an effect reads. An array after it is a habit from React and lists nothing.",
      rules: {
        eslint: "solid/no-react-deps",
      },
      title: "A dependency array on an effect",
    },
    {
      body: "Solid uses HTML’s own names, `class` and `for`.",
      rules: {
        biome: "suspicious/noReactSpecificProps",
        eslint: "solid/no-react-specific-props",
      },
      title: "`className` and `htmlFor`",
    },
    {
      body: "A `<div onClick>` does nothing for someone on a keyboard. Use a `<button>`, or add the role, focus and key handler it’s missing.",
      rules: {
        biome: "a11y/useKeyWithClickEvents",
        eslint: "jsx-a11y/click-events-have-key-events",
        oxlint: "jsx-a11y/click-events-have-key-events",
      },
      title: "A click handler with no keyboard equivalent",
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
  ],
  checked: {
    date: "2026-12-25",
    version: "Solid 2.0",
  },
  example: {
    code: `import { createMemo, createSignal } from "solid-js";

interface Props {
  onRemove: (id: string) => void;
  todos: { id: string; title: string }[];
}

export const TodoList = ({ onRemove, todos }: Props) => {
  const [query, setQuery] = createSignal("");
  const matches = createMemo(() =>
    todos.filter((todo) => todo.title.includes(query()))
  );

  return (
    <section className="todos">
      <input onInput={(event) => setQuery(event.target.value)} />
      {query && <p>Results for {query()}</p>}
      {matches().map((todo) => (
        <div onClick={() => onRemove(todo.id)}>{todo.title}</div>
      ))}
    </section>
  );
};
`,
    dependencies: ["solid-js"],
    lang: "tsx",
    path: "src/todo-list.tsx",
    presets: ["solid"],
  },
  faqs: [
    {
      answer:
        "ESLint, if tracking bugs are what you want caught: its plugin knows signals, stores and effects. Biome has {biome} rules, for the mistakes people make most, and formats too. Oxlint has none for Solid itself, only {oxlint} for accessibility in JSX.",
      question: "Which linter is best for Solid?",
    },
    {
      answer:
        "Yes. Biome’s apply to both. So does ESLint’s plugin, with one catch: `solid/no-single-arg-create-effect` asks for 2.0’s two-function `createEffect` whichever version you have. On 1.x, turn it off.",
      question: "Do the rules work with Solid 1.x and 2.0?",
    },
    {
      answer:
        "The rule reports a signal or prop read where Solid can’t track it. It’s right most of the time. When you mean to read a value once, wrap the read in `untrack`, which says so to the next reader as well.",
      question: "How do I handle solid/reactivity reports?",
    },
    {
      answer:
        "Yes. A few of ESLint’s rules are for server functions: `solid/valid-use-server`, and one that reports `window` and other browser globals inside them.",
      question: "Do the rules cover SolidStart?",
    },
    {
      answer:
        "No. Its hook rules would report code that’s right in Solid. Select `solid` alone, and `init` leaves React out.",
      question: "Should I add the React preset too?",
    },
    {
      answer:
        "Solid writes a label’s target as `for`, and `jsx-a11y/label-has-associated-control` in Oxlint only accepts `htmlFor` when it’s set from a preset. It would report every correct label, so it’s off here until Oxlint changes.",
      question: "Why is the label rule off in Oxlint?",
    },
  ],
  headline: "Lint rules that know Solid isn’t React",
  intro:
    "Code written the React way often runs in Solid and stops updating. ESLint’s plugin follows your signals and finds the most of it. Biome catches the usual mistakes, and Oxlint checks the accessibility of your JSX.",
  linters: {
    biome: {
      headline: "Biome for Solid components",
      highlights: [
        {
          body: "Destructuring props is the mistake people bring from React, and it fails without an error. Biome reports it on the line where it happens.",
          title: "The one that matters most",
        },
        {
          body: "Solid uses JSX, so Biome’s core accessibility rules apply as they are: labels, alt text, keyboard handlers.",
          title: "Accessibility comes from core",
        },
        {
          body: "One binary lints and formats, with no plugins to install or keep up with Solid’s releases.",
          title: "Nothing extra to install",
        },
      ],
      intro:
        "Biome has {rules} rules for Solid: destructured props, `.map()` where `<For>` belongs, and React’s prop names. Strict core and accessibility rules run with them.",
    },
    eslint: {
      headline: "ESLint that understands reactivity",
      highlights: [
        {
          body: "`solid/reactivity` follows signals, props and memos through a component and reports a read that can’t be tracked. Neither Oxlint nor Biome has a rule like it.",
          title: "It follows your signals",
        },
        {
          body: "`solid/prefer-show` asks for `<Show>` over `&&`. The plugin itself calls that a matter of style, since the compiler handles both.",
          title: "Some rules are taste",
        },
        {
          body: "Half the rules check accessibility in your JSX, set up to accept `for` on a label, as Solid writes it.",
          title: "Accessibility for Solid’s JSX",
        },
      ],
      intro:
        "Solid runs a component once and tracks what you read. The bugs come from reading in the wrong place, and `eslint-plugin-solid` finds them: destructured props, early returns, signals read too soon.",
    },
    oxlint: {
      headline: "Oxlint for Solid’s JSX",
      highlights: [
        {
          body: "The {rules} rules in this preset are all accessibility rules. Oxlint has no rules for signals, stores or `<For>`, and it won’t report destructured props.",
          title: "Accessibility, not reactivity",
        },
        {
          body: "It fits a project where speed counts and the people writing it know Solid well. If the team is coming from React, ESLint earns its extra seconds.",
          title: "Who it suits",
        },
        {
          body: "Solid assigns a `ref` variable for you, which looks like a variable nobody set. The preset turns `no-unassigned-vars` off so refs aren’t reported.",
          title: "Refs are left alone",
        },
      ],
      intro:
        "Oxlint checks the accessibility of Solid’s JSX and everything in your TypeScript, quickly. It has no rules for reactivity, so weigh it against ESLint before you choose.",
    },
  },
  metaDescription:
    "Strict SolidJS rules for ESLint, Biome and Oxlint. See which one catches destructured props and lost reactivity, and set it up with one command.",
  metaTitle: "SolidJS lint config: ESLint, Biome or Oxlint | Ultracite",
  reading: [
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["react", "qwik", "vitest"],
  sources: [
    {
      title: "Solid: Components and JSX",
      url: "https://docs.solidjs.com/concepts/components-and-jsx",
    },
    {
      title: "Solid: Reactivity",
      url: "https://docs.solidjs.com/concepts/reactivity",
    },
    {
      title: "eslint-plugin-solid",
      url: "https://github.com/solidjs-community/eslint-plugin-solid",
    },
    {
      title: "Oxlint: label rule and preset settings",
      url: "https://github.com/oxc-project/oxc/issues/28047",
    },
  ],
};
