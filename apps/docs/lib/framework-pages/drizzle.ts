import type { FrameworkPageContent } from "./types";

export const drizzle: FrameworkPageContent = {
  catches: [
    {
      body: "`db.delete(sessions)` is a complete, valid query. It empties the table, and the types have nothing to say about it.",
      rules: {
        biome: "suspicious/noDrizzleDeleteWithoutWhere",
        eslint: "drizzle/enforce-delete-with-where",
        oxlint: "drizzle/enforce-delete-with-where",
      },
      title: "`delete()` with no `where()`",
    },
    {
      body: "`db.update(accounts).set({ closed: true })` closes every account. The rules follow transactions as well, so `tx.update()` counts.",
      rules: {
        biome: "suspicious/noDrizzleUpdateWithoutWhere",
        eslint: "drizzle/enforce-update-with-where",
        oxlint: "drizzle/enforce-update-with-where",
      },
      title: "`update()` with no `where()`",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Drizzle ORM 0.45",
  },
  example: {
    code: `import { eq } from "drizzle-orm";

import { db } from "./client";
import { accounts, sessions } from "./schema";

export const closeAccount = async (id: string) => {
  await db.transaction(async (tx) => {
    await tx.delete(sessions);
    await tx.update(accounts).set({ closed: true });
    await tx.delete(accounts).where(eq(accounts.id, id));
  });
};

export const verifyEmail = async (id: string) => {
  const account = db.update(accounts).set({ verified: true });
  await account;
};
`,
    dependencies: ["drizzle-orm"],
    lang: "ts",
    path: "src/db/accounts.ts",
    presets: ["drizzle"],
    support: {
      "src/db/client.ts": `export const db = {} as any;
`,
      "src/db/schema.ts": `export const accounts = {} as any;
export const sessions = {} as any;
`,
    },
  },
  faqs: [
    {
      answer:
        "All three report the same two mistakes, so stay with the one you have. Biome needs no plugin. Oxlint loads Drizzle’s ESLint plugin as an opt-in, because that adds a JavaScript pass to a native tool.",
      question: "Which linter is best for Drizzle?",
    },
    {
      answer:
        "Because the presets set `drizzleObjectName` to `db` and `tx`. Without it, the plugin checks any `.delete()` call, a `Map`’s or a cache client’s included.",
      question: "Why doesn’t it report map.delete()?",
    },
    {
      answer:
        "Not until you say so. Set the rule’s `drizzleObjectName` option to your client’s name in your config, or its queries won’t be checked.",
      question: "My database isn’t called db. Does it still work?",
    },
    {
      answer:
        "Disable the rule for that line and say why. On ESLint, `// eslint-disable-next-line drizzle/enforce-delete-with-where -- clears the test database`. Oxlint’s comment starts with `oxlint-disable-next-line`, and Biome’s is `// biome-ignore lint/suspicious/noDrizzleDeleteWithoutWhere: clears the test database`.",
      question: "What if I do want to delete every row?",
    },
    {
      answer:
        "`eslint-plugin-drizzle`, from the Drizzle team. Both of its rules are on as errors. `init` also installs `@typescript-eslint/utils`, which the plugin needs and doesn’t list.",
      question: "Which plugin do ESLint and Oxlint use?",
    },
  ],
  headline: "Every Drizzle delete needs a where",
  intro:
    "Leave out `where()` and Drizzle runs the query on the whole table. Two rules report it, one for `delete` and one for `update`. Biome has them built in. ESLint and Oxlint run them from Drizzle’s own plugin.",
  jsPlugins: "eslint-plugin-drizzle",
  linters: {
    biome: {
      headline: "Biome stops a delete with no where",
      highlights: [
        {
          body: "`Map`, `Set` and most cache clients have a `delete()` too. The preset only checks calls on `db` and `tx`, so those aren’t reported.",
          title: "It leaves Map.delete() alone",
        },
        {
          body: "Oxlint needs a JavaScript plugin for these rules, and ESLint a package. In Biome they’re compiled in, and on as soon as you select Drizzle.",
          title: "The shortest setup of the three",
        },
        {
          body: "The rule sees the code, not the data. `where(undefined)` passes, and so does a condition that matches every row.",
          title: "What it can’t see",
        },
      ],
      intro:
        "Both of Drizzle’s lint rules are built into Biome. This preset turns them on and limits them to your database client.",
    },
    eslint: {
      headline: "Every Drizzle write needs a where",
      highlights: [
        {
          body: "Without options, the plugin reports every `.delete()` in your code. This is the setup its docs suggest for that, done for you.",
          title: "Already scoped to your database",
        },
        {
          body: "`const query = db.delete(users)` is reported even if you add `.where()` on a later line. Keep the condition in the same chain, where a reviewer can see it too.",
          title: "It wants one chain",
        },
        {
          body: "A mistake here isn’t caught by types or, often, by tests with one row in the table. It’s a small rule with a large failure behind it.",
          title: "Two rules, on purpose",
        },
      ],
      intro:
        "Drizzle’s own plugin, `eslint-plugin-drizzle`, with both of its rules on as errors. The preset points it at your database, so nothing else is flagged.",
    },
    oxlint: {
      headline: "Drizzle’s own rules, run by Oxlint",
      highlights: [
        {
          body: "`--frameworks drizzle` alone adds no rules on Oxlint. The `--js-plugins` part of the command is what turns them on.",
          title: "Don’t drop the flag",
        },
        {
          body: "The preset only checks calls on `db` and `tx`. If your client has another name, add it to `drizzleObjectName` in your config.",
          title: "It looks for db and tx",
        },
        {
          body: "The plugin needs `@typescript-eslint/utils` and doesn’t list it, which stops Oxlint from loading it. `init` installs both.",
          title: "The missing dependency",
        },
      ],
      intro:
        "Oxlint can load Drizzle’s own ESLint plugin. This command installs it, turns both rules on and limits them to your database.",
    },
  },
  metaDescription:
    "Report Drizzle delete() and update() calls with no where() in Biome, ESLint or Oxlint, on db and tx only, so Map.delete() isn’t flagged.",
  metaTitle: "Drizzle lint config: no delete without where | Ultracite",
  reading: [
    {
      description:
        "A query that’s never awaited, and the other promises that slip by.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
    {
      description:
        "What each JavaScript plugin adds to Oxlint, and how to set it up.",
      href: "/docs/presets",
      title: "Optional presets",
    },
  ],
  related: ["nestjs", "next", "vitest"],
  sources: [
    {
      title: "Drizzle: ESLint plugin",
      url: "https://orm.drizzle.team/docs/eslint-plugin",
    },
    {
      title: "Biome: noDrizzleDeleteWithoutWhere",
      url: "https://biomejs.dev/linter/rules/no-drizzle-delete-without-where/",
    },
    {
      title: "Biome: noDrizzleUpdateWithoutWhere",
      url: "https://biomejs.dev/linter/rules/no-drizzle-update-without-where/",
    },
  ],
};
