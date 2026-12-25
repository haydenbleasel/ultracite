import type { FrameworkPageContent } from "./types";

export const storybook: FrameworkPageContent = {
  catches: [
    {
      body: "`satisfies Meta<typeof Button>` checks `args` against the component’s props. A plain object accepts a prop you renamed last month.",
      rules: {
        eslint: "storybook/meta-satisfies-type",
      },
      title: "Metadata with no type",
    },
    {
      body: "Storybook derives the title from the file’s path. Write it by hand and it’s wrong the first time someone moves the file.",
      rules: {
        eslint: "storybook/no-title-property-in-meta",
      },
      title: "A title written by hand",
    },
    {
      body: "Story exports become names in the sidebar and in test reports. Storybook’s convention for them is `Primary`, and `primary` stands out.",
      rules: {
        eslint: "storybook/prefer-pascal-case",
      },
      title: "A story in lowercase",
    },
    {
      body: '`Primary` with `name: "Primary"` says the same thing twice, until one of them changes.',
      rules: {
        eslint: "storybook/no-redundant-story-name",
      },
      title: "A name that repeats the export",
    },
    {
      body: "Without a default export, Storybook can’t index the file and its stories never show up.",
      rules: {
        eslint: "storybook/default-exports",
      },
      title: "A story file with no metadata",
    },
    {
      body: "Another story’s `play` function needs the context yours received. Leave it out and `canvasElement` is `undefined`.",
      rules: {
        eslint: "storybook/context-in-play-function",
      },
      title: "A `play` function called with no context",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Storybook 10",
  },
  example: {
    code: `import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Button } from "./button";

export default {
  title: "Components/Button",
  component: Button,
} as Meta<typeof Button>;

type Story = StoryObj<typeof Button>;

export const primary: Story = {
  name: "Primary",
  args: { label: "Save" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    userEvent.click(canvas.getByRole("button"));
    expect(canvas.getByRole("button")).toBeInTheDocument();
  },
};
`,
    dependencies: ["react", "@storybook/react-vite", "storybook"],
    lang: "tsx",
    path: "src/button.stories.tsx",
    presets: ["react", "storybook"],
    support: {
      "src/button.tsx": `export const Button = ({ label }: { label: string }) => <button type="button">{label}</button>;
`,
    },
  },
  faqs: [
    {
      answer:
        "`eslint-plugin-storybook`, which Storybook’s team maintains. `init` installs it, on version 10.",
      question: "Which plugin does the Storybook preset use?",
    },
    {
      answer:
        "Not yet by default. The preset is tested with Storybook 10 and the plugin’s version 10. The plugin’s major version follows Storybook’s, so on Storybook 11 install version 11 of the plugin yourself.",
      question: "Does the preset support Storybook 11?",
    },
    {
      answer:
        "No. Neither has rules for stories. They lint story files as TypeScript, which finds an unused import but not a hand-written title.",
      question: "Do Oxlint or Biome have Storybook rules?",
    },
    {
      answer:
        "Only story files, `*.stories.*`. The rest of your project follows the other presets, so select your framework’s as well: `--frameworks react storybook`.",
      question: "Which files do the rules check?",
    },
  ],
  headline: "Lint rules for the stories nobody reviews",
  intro:
    "Stories get less review than the components they show, so leave it to the linter: typed metadata, consistent names, and titles Storybook can work out for itself. Of the three, only ESLint has rules for them.",
  linters: {
    eslint: {
      headline: "ESLint for your Storybook stories",
      highlights: [
        {
          body: "With `satisfies`, renaming a prop breaks the story in your editor. Without it, the story renders the wrong thing and the build passes.",
          title: "Stories that break when they should",
        },
        {
          body: "`storybook/story-exports` reports a file with metadata and no stories, usually what’s left after someone deleted the last one.",
          title: "Files with nothing to show",
        },
        {
          body: "Storybook’s docs say to `await` every `userEvent` call in a `play` function. Add `--type-aware`, and `no-floating-promises` checks that for all your code.",
          title: "Await your interactions",
        },
      ],
      intro:
        "{rules} rules from Storybook’s own plugin, `eslint-plugin-storybook`. They keep your stories typed, named consistently and in step with the components they show.",
    },
  },
  metaDescription:
    "A strict ESLint flat config for Storybook 10: {eslint} eslint-plugin-storybook rules for typed metadata, titles, story names and play functions.",
  metaTitle: "eslint-plugin-storybook in a flat config | Ultracite",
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
  related: ["react", "playwright", "vue"],
  sources: [
    {
      title: "Storybook: ESLint plugin",
      url: "https://storybook.js.org/docs/configure/integration/eslint-plugin",
    },
    {
      title: "Storybook: Interaction tests",
      url: "https://storybook.js.org/docs/writing-tests/interaction-testing",
    },
    {
      title: "Storybook: Naming components and hierarchy",
      url: "https://storybook.js.org/docs/writing-stories/naming-components-and-hierarchy",
    },
  ],
};
