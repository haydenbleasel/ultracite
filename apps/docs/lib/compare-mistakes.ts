// The mistakes on /compare: the same small file given to Oxlint, Biome and
// ESLint, one per mistake. scripts/compare-data.ts runs the linters on them
// and writes what each one reported to compare-data.json.
//
// The list was fixed on 2026-12-26, before any linter ran on it, and it
// covers what the three differ on as well as what they share: types, async
// code and errors, logic, React, accessibility and security, and files that
// aren't TypeScript. Add to it if you like, but don't drop a mistake because
// of who catches it.

/** The project the mistake is in, which decides the presets. */
export type CompareProject = "astro" | "plain" | "react" | "vue";

export interface Mistake {
  /**
   * The rules that report this mistake, in any of the linters. Written without
   * their plugin, and as ESLint would: Biome's `noExplicitAny` matches
   * `no-explicit-any`.
   */
  accept: string[];
  /** The file, without the comments and imports the page doesn't need. */
  code: string;
  id: string;
  /**
   * Text on the lines a report can be on, since linters differ on which they
   * pick. The page shows the first.
   */
  lines: string[];
  path: string;
  project: CompareProject;
  /** Other files the mistake needs, by path. */
  support?: Record<string, string>;
  /** Copy with `backticks` for inline code. */
  title: string;
}

export interface MistakeGroup {
  mistakes: Mistake[];
  title: string;
}

export const mistakeGroups: MistakeGroup[] = [
  {
    mistakes: [
      {
        accept: ["no-explicit-any"],
        code: `export const total = (items: any): number => items.length;
`,
        id: "explicit-any",
        lines: ["items: any"],
        path: "src/explicit-any.ts",
        project: "react",
        title: "A parameter typed `any`",
      },
      {
        accept: ["no-non-null-assertion"],
        code: `interface User {
  email?: string;
}

export const domain = (user: User): string => user.email!.split("@")[1] ?? "";
`,
        id: "non-null",
        lines: ["user.email!"],
        path: "src/non-null.ts",
        project: "react",
        title: "A `!` that hides a missing value",
      },
      {
        accept: ["no-unsafe-type-assertion"],
        code: `interface Session {
  userId: string;
}

export const readSession = (raw: string): Session =>
  JSON.parse(raw) as Session;
`,
        id: "unchecked-cast",
        lines: ["JSON.parse(raw) as Session"],
        path: "src/unchecked-cast.ts",
        project: "react",
        title: "Parsed JSON cast to a type nobody checked",
      },
      {
        accept: ["switch-exhaustiveness-check", "use-exhaustive-switch-cases"],
        code: `type Status = "active" | "invited" | "suspended";

export const label = (status: Status): string => {
  let text = "";

  switch (status) {
    case "active": {
      text = "Active";
      break;
    }
    case "invited": {
      text = "Invited";
      break;
    }
  }

  return text;
};
`,
        id: "missing-case",
        lines: ["switch (status)"],
        path: "src/missing-case.ts",
        project: "react",
        title: "A `switch` that misses a case",
      },
    ],
    title: "Types",
  },
  {
    mistakes: [
      {
        accept: ["no-floating-promises"],
        code: `const saveDraft = async (text: string): Promise<void> => {
  await fetch("/api/drafts", { body: text, method: "POST" });
};

export const onBlur = (text: string): void => {
  saveDraft(text);
};
`,
        id: "floating-promise",
        lines: ["  saveDraft(text);"],
        path: "src/floating-promise.ts",
        project: "react",
        title: "A promise nobody awaits",
      },
      {
        accept: ["no-misused-promises", "no-unnecessary-conditions"],
        code: `const isAdmin = async (id: string): Promise<boolean> => {
  const response = await fetch(\`/api/admins/\${id}\`);

  return response.ok;
};

export const canDelete = (id: string): string => {
  if (isAdmin(id)) {
    return "yes";
  }

  return "no";
};
`,
        id: "promise-condition",
        lines: ["if (isAdmin(id))"],
        path: "src/promise-condition.ts",
        project: "react",
        title: "A check that’s always true, because it’s a promise",
      },
      {
        accept: ["no-empty", "no-empty-block-statements"],
        code: `export const readCache = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {}

  return null;
};
`,
        id: "empty-catch",
        lines: ["catch {}"],
        path: "src/empty-catch.ts",
        project: "react",
        title: "An empty `catch`",
      },
      {
        accept: ["preserve-caught-error", "use-error-cause"],
        code: `export const parse = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error(error);
    throw new Error("Could not read the settings");
  }
};
`,
        id: "lost-cause",
        lines: ['throw new Error("Could not read the settings")'],
        path: "src/lost-cause.ts",
        project: "react",
        title: "An error rethrown without its cause",
      },
    ],
    title: "Async and errors",
  },
  {
    mistakes: [
      {
        accept: ["eqeqeq", "no-double-equals"],
        code: `export const isEmpty = (count: number | string): boolean => count == 0;
`,
        id: "loose-equality",
        lines: ["count == 0"],
        path: "src/loose-equality.ts",
        project: "react",
        title: "`==` instead of `===`",
      },
      {
        accept: ["no-dupe-else-if", "no-duplicate-else-if"],
        code: `export const size = (width: number): string => {
  if (width > 1280) {
    return "large";
  } else if (width > 1280) {
    return "medium";
  }

  return "small";
};
`,
        id: "duplicate-condition",
        lines: ["else if (width > 1280)"],
        path: "src/duplicate-condition.ts",
        project: "react",
        title: "An `else if` that can never run",
      },
      {
        accept: ["require-array-sort-compare", "use-array-sort-compare"],
        code: `export const sortPrices = (prices: number[]): number[] => prices.toSorted();
`,
        id: "number-sort",
        lines: ["prices.toSorted()"],
        path: "src/number-sort.ts",
        project: "react",
        title: "Numbers sorted as text, so 10 comes before 9",
      },
      {
        accept: ["no-cycle", "no-import-cycles"],
        code: `import { formatInvoice } from "./cycle-invoice";

export const currency = "USD";

export const summary = (amount: number): string => formatInvoice(amount);
`,
        id: "import-cycle",
        lines: ['from "./cycle-invoice"'],
        path: "src/import-cycle.ts",
        project: "react",
        support: {
          "src/cycle-invoice.ts": `import { currency } from "./import-cycle";

export const formatInvoice = (amount: number): string =>
  \`\${amount} \${currency}\`;
`,
        },
        title: "Two files that import each other",
      },
    ],
    title: "Logic",
  },
  {
    mistakes: [
      {
        accept: ["rules-of-hooks", "use-hook-at-top-level"],
        code: `import { useState } from "react";

export const Profile = ({ name }: { name?: string }) => {
  if (!name) {
    return null;
  }

  const [open, setOpen] = useState(false);

  return (
    <button onClick={() => setOpen(!open)} type="button">
      {name}
    </button>
  );
};
`,
        id: "conditional-hook",
        lines: ["useState(false)"],
        path: "src/conditional-hook.tsx",
        project: "react",
        title: "A hook after an early return",
      },
      {
        accept: ["exhaustive-deps", "use-exhaustive-dependencies"],
        code: `import { useEffect, useState } from "react";

export const Clock = ({ zone }: { zone: string }) => {
  const [time, setTime] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString("en", { timeZone: zone }));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return <time>{time}</time>;
};
`,
        id: "stale-effect",
        lines: ["}, []);", "useEffect(() => {"],
        path: "src/stale-effect.tsx",
        project: "react",
        title: "An effect with a missing dependency",
      },
      {
        accept: ["jsx-key", "no-missing-key", "use-jsx-key-in-iterable"],
        code: `export const Tags = ({ tags }: { tags: string[] }) => (
  <ul>
    {tags.map((tag) => (
      <li>{tag}</li>
    ))}
  </ul>
);
`,
        id: "missing-key",
        lines: ["<li>{tag}</li>"],
        path: "src/missing-key.tsx",
        project: "react",
        title: "A list with no keys",
      },
      {
        accept: [
          "no-component-hook-factories",
          "no-nested-component-definitions",
          "no-unstable-nested-components",
          "static-components",
        ],
        code: `export const Search = ({ query }: { query: string }) => {
  const Field = () => <input defaultValue={query} name="query" />;

  return (
    <form>
      <Field />
    </form>
  );
};
`,
        id: "nested-component",
        lines: ["const Field = () =>", "<Field />"],
        path: "src/nested-component.tsx",
        project: "react",
        title: "A component defined inside another",
      },
    ],
    title: "React",
  },
  {
    mistakes: [
      {
        accept: ["alt-text", "use-alt-text"],
        code: `export const Avatar = ({ src }: { src: string }) => <img src={src} />;
`,
        id: "missing-alt",
        lines: ["<img src={src} />"],
        path: "src/missing-alt.tsx",
        project: "react",
        title: "An image with no `alt`",
      },
      {
        accept: ["click-events-have-key-events", "use-key-with-click-events"],
        code: `export const Row = ({ onOpen }: { onOpen: () => void }) => (
  <div onClick={onOpen}>Open</div>
);
`,
        id: "div-button",
        lines: ["<div onClick={onOpen}>"],
        path: "src/div-button.tsx",
        project: "react",
        title: "A click handler the keyboard can’t reach",
      },
      {
        accept: [
          "dom-no-dangerously-set-innerhtml",
          "no-danger",
          "no-dangerously-set-inner-html",
        ],
        code: `export const Comment = ({ html }: { html: string }) => (
  <p dangerouslySetInnerHTML={{ __html: html }} />
);
`,
        id: "raw-html",
        lines: ["dangerouslySetInnerHTML={{ __html: html }}"],
        path: "src/raw-html.tsx",
        project: "react",
        title: "Raw HTML from a prop",
      },
      {
        accept: ["no-eval", "no-global-eval"],
        code: `export const calculate = (formula: string): unknown => eval(formula);
`,
        id: "eval",
        lines: ["eval(formula)"],
        path: "src/eval.ts",
        project: "react",
        title: "`eval` on a string",
      },
    ],
    title: "Accessibility and security",
  },
  {
    mistakes: [
      {
        accept: [
          "no-invalid-properties",
          "no-unknown-property",
          "property-no-unknown",
        ],
        code: `.card {
  colour: #131311;
}
`,
        id: "css-typo",
        lines: ["colour: #131311"],
        path: "src/css-typo.css",
        project: "plain",
        title: "A misspelled CSS property",
      },
      {
        accept: ["no-duplicate-keys", "no-duplicate-object-keys"],
        code: `{
  "retries": 3,
  "timeout": 1000,
  "retries": 5
}
`,
        id: "json-duplicate",
        lines: ['"retries": 5', '"retries": 3'],
        path: "src/json-duplicate.json",
        project: "plain",
        title: "A JSON key set twice",
      },
      {
        accept: ["require-v-for-key", "use-vue-v-for-key"],
        code: `<script setup lang="ts">
defineProps<{ tags: string[] }>();
</script>

<template>
  <ul>
    <li v-for="tag in tags">{{ tag }}</li>
  </ul>
</template>
`,
        id: "vue-key",
        lines: ['v-for="tag in tags"'],
        path: "src/tag-list.vue",
        project: "vue",
        title: "A Vue `v-for` with no key",
      },
      {
        accept: ["alt-text", "use-alt-text"],
        code: `---
const { src } = Astro.props;
---

<img src={src} />
`,
        id: "astro-alt",
        lines: ["<img src={src} />"],
        path: "src/components/avatar.astro",
        project: "astro",
        title: "An Astro image with no `alt`",
      },
    ],
    title: "Outside TypeScript",
  },
];

export const mistakes: Mistake[] = mistakeGroups.flatMap(
  (group) => group.mistakes
);
