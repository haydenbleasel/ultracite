import type { FrameworkPageContent } from "./types";

export const react: FrameworkPageContent = {
  catches: [
    {
      body: "React matches hooks to their state by call order. Return early before one of them and every hook after it reads the wrong slot.",
      rules: {
        biome: "correctness/useHookAtTopLevel",
        eslint: "react-hooks/rules-of-hooks",
        oxlint: "react/rules-of-hooks",
      },
      title: "A hook after an early return",
    },
    {
      body: "An effect that reads `users` but doesn’t list it keeps working with the first `users` it saw.",
      rules: {
        biome: "correctness/useExhaustiveDependencies",
        eslint: "react-hooks/exhaustive-deps",
        oxlint: "react/exhaustive-deps",
      },
      title: "An effect with a missing dependency",
    },
    {
      body: "React’s docs say it plainly: if you can calculate a value from props or state, don’t put it in state. An effect that does renders the component twice for one change.",
      rules: {
        eslint: "react-hooks/set-state-in-effect",
        oxlint: "react/set-state-in-effect",
      },
      title: "State copied in an effect",
    },
    {
      body: "Every render defines a new component type, so React unmounts the old one and loses its state and focus.",
      rules: {
        biome: "correctness/noNestedComponentDefinitions",
        eslint: "react/no-unstable-nested-components",
        oxlint: "react/no-unstable-nested-components",
      },
      title: "A component defined inside a component",
    },
    {
      body: "Without a `key`, React matches list items by position, and an inserted row takes over its neighbor’s state.",
      rules: {
        biome: "correctness/useJsxKeyInIterable",
        eslint: "react/jsx-key",
        oxlint: "react/jsx-key",
      },
      title: "A list with no keys",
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
      body: "`key={index}` silences the missing-key warning and keeps the bug: the index stays put when the items move.",
      rules: {
        biome: "suspicious/noArrayIndexKey",
        eslint: "react-doctor/no-array-index-as-key",
      },
      title: "The array index as a key",
    },
    {
      body: "When `matches.length` is 0, `{matches.length && <List />}` renders the 0.",
      rules: {
        biome: "suspicious/noLeakedRender",
        eslint: "react/jsx-no-leaked-render",
      },
      title: "A stray `0` on the page",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "React 19.3",
  },
  example: {
    code: `import { useEffect, useState } from "react";

interface Props {
  onSelect: (id: string) => void;
  users: { id: string; name: string }[];
}

export const UserSearch = ({ onSelect, users }: Props) => {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState(users);

  useEffect(() => {
    setMatches(users.filter((user) => user.name.includes(query)));
  }, [query]);

  if (users.length === 0) {
    return <p>No users yet.</p>;
  }

  const [active, setActive] = useState(0);

  return (
    <div>
      <input value={query} onChange={(event) => setQuery(event.target.value)} />
      {matches.length && <p>{matches.length} found</p>}
      {matches.map((user, index) => (
        <div
          key={index}
          onClick={() => onSelect(user.id)}
          onMouseEnter={() => setActive(index)}
        >
          {index === active ? <strong>{user.name}</strong> : user.name}
        </div>
      ))}
    </div>
  );
};
`,
    dependencies: ["react"],
    lang: "tsx",
    path: "src/user-search.tsx",
    presets: ["react"],
  },
  faqs: [
    {
      answer:
        "Oxlint, for most projects. It has the hooks, React Compiler and accessibility rules built in, and React Doctor as an opt-in. Pick ESLint for the deepest set, or for a plugin only it runs. Biome has the fewest React rules, and lints and formats with one binary.",
      question: "Which linter is best for React?",
    },
    {
      answer:
        "Only on ESLint, where `init` installs it. Oxlint has `react/rules-of-hooks` and `react/exhaustive-deps` built in. Biome’s versions are `useHookAtTopLevel` and `useExhaustiveDependencies`.",
      question: "Do I still need eslint-plugin-react-hooks?",
    },
    {
      answer:
        "Oxlint and ESLint do. In Oxlint, rules such as `react/set-state-in-effect` and `react/purity` are the compiler’s own diagnostics, marked experimental and off until this preset turns them on. React’s docs say they’re useful before you adopt the compiler. Biome has no version of them.",
      question: "Do they include the React Compiler rules?",
    },
    {
      answer:
        "The ESLint preset includes it. On Oxlint it’s opt-in: add `--js-plugins oxlint-plugin-react-doctor`. It’s where Oxlint’s rules for index keys and leaked `0`s come from. It runs in JavaScript, so a check takes longer. Biome doesn’t run ESLint plugins.",
      question: "Can I use React Doctor?",
    },
    {
      answer:
        "`noReactForwardRef` is on. React 19 passes `ref` as an ordinary prop, so `forwardRef` is a wrapper you no longer need. If you still support React 18, turn that rule off in your `biome.jsonc`.",
      question: "Why does Biome report forwardRef?",
    },
    {
      answer:
        "Run `npx ultracite fix` first, then `npx ultracite fix --claude` or `--codex` to hand the rest to an agent. Turn off the rules you disagree with in `eslint.config.mjs`. It’s the strictest setup Ultracite has, so an existing project will see a lot.",
      question: "The ESLint preset has {eslint} rules. Where do I start?",
    },
  ],
  headline: "React lint rules, strict in every linter",
  intro:
    "Hooks, effects, keys and accessibility, as errors, in Oxlint, Biome or ESLint. ESLint has the most rules, at {eslint}. Oxlint has {oxlint} built in, the React Compiler’s diagnostics among them, and Biome has {biome}.",
  linters: {
    biome: {
      headline: "Strict React rules for Biome",
      highlights: [
        {
          body: "Keyboard handlers, labels, alt text and ARIA are in Biome’s core rules rather than its React ones. They run on every project, so the count here leaves them out.",
          title: "Accessibility is already on",
        },
        {
          body: "`noArrayIndexKey` and `noLeakedRender` report two bugs that are easy to miss in review. On Oxlint you need a JavaScript plugin for either.",
          title: "It catches index keys",
        },
        {
          body: "`noUnknownAttribute` reports `class` and `onclick` in JSX, a common slip when markup is pasted from HTML.",
          title: "HTML pasted into JSX",
        },
      ],
      intro:
        "Biome’s React rules for hooks, effects, keys and components, all switched on, next to its accessibility rules and formatter. One `biome.jsonc` does it.",
    },
    eslint: {
      headline: "Every React rule ESLint has",
      highlights: [
        {
          body: "Most of the count is React Doctor, which looks for patterns rather than syntax: state that mirrors props, fetches in effects, work repeated on every render.",
          title: "React Doctor is on by default",
        },
        {
          body: "Several plugins report the same mistake. In the example above, the leaked `0` gets three reports, and one fix clears all of them.",
          title: "Some mistakes report twice",
        },
        {
          body: "`eslint-plugin-react` still has rules for class components and `propTypes`. They’re on, and cost nothing in a codebase that has neither.",
          title: "Older code is covered too",
        },
      ],
      intro:
        "{rules} rules from four plugins: hooks, the React Compiler’s diagnostics, accessibility, and React Doctor’s checks for effects and state you don’t need. This is the deepest React setup Ultracite has.",
    },
    oxlint: {
      headline: "React rules, compiled into Oxlint",
      highlights: [
        {
          body: "The compiler’s diagnostics find code that mutates props, reads refs while rendering or sets state in an effect. They’re worth having whether or not you run the compiler.",
          title: "Compiler checks without the compiler",
        },
        {
          body: "A third of the rules are accessibility: alt text, labels, roles and keyboard handlers. A linter can’t judge a whole interface, but it does find these.",
          title: "Accessibility is part of it",
        },
        {
          body: "Next.js, React Router, TanStack and React Native projects get this preset as well. `init` picks it with theirs.",
          title: "It sits under your framework",
        },
      ],
      intro:
        "Hooks, effects, JSX, accessibility and the React Compiler’s own diagnostics. Oxlint has all {rules} rules built in, so there are no ESLint plugins to install or keep in step.",
    },
  },
  metaDescription:
    "Strict React rules for Oxlint, Biome and ESLint: hooks, effect dependencies, keys and accessibility, plus React Compiler diagnostics on two of them.",
  metaTitle: "React lint config for Oxlint, Biome and ESLint | Ultracite",
  reading: [
    {
      description:
        "Why an effect’s dependency list is often the symptom, and what to write instead.",
      href: "/research/react-effects",
      title: "React effects",
    },
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
  ],
  related: ["next", "remix", "tanstack"],
  sources: [
    {
      title: "React: eslint-plugin-react-hooks",
      url: "https://react.dev/reference/eslint-plugin-react-hooks",
    },
    {
      title: "React: You Might Not Need an Effect",
      url: "https://react.dev/learn/you-might-not-need-an-effect",
    },
    {
      title: "React: Rendering Lists",
      url: "https://react.dev/learn/rendering-lists",
    },
    {
      title: "Oxlint: Compatibility",
      url: "https://oxc.rs/compatibility",
    },
  ],
};
