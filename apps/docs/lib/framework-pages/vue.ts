import type { FrameworkPageContent } from "./types";

export const vue: FrameworkPageContent = {
  catches: [
    {
      body: "`v-if` runs before `v-for`, so the condition can’t see the loop’s variable. Vue’s style guide says never to put both on one element.",
      rules: {
        biome: "correctness/noVueVIfWithVFor",
        eslint: "vue/no-use-v-if-with-v-for",
      },
      title: "`v-if` and `v-for` on one element",
    },
    {
      body: "Vue reuses elements in place when a list has no keys, so a row’s input or transition can end up on the wrong item.",
      rules: {
        biome: "correctness/useVueVForKey",
        eslint: "vue/require-v-for-key",
      },
      title: "`v-for` with no `:key`",
    },
    {
      body: "A ref is an object, so `if (open)` is always true. The value is in `open.value`.",
      rules: {
        biome: "correctness/noVueRefAsOperand",
        eslint: "vue/no-ref-as-operand",
      },
      title: "A ref used without `.value`",
    },
    {
      body: "Computed getters should only compute. `roles.reverse()` reorders the array it was given, and other components are reading that array.",
      rules: {
        eslint: "vue/no-side-effects-in-computed-properties",
        oxlint: "vue/no-side-effects-in-computed-properties",
      },
      title: "A computed value that changes state",
    },
    {
      body: '`defineProps(["user"])` accepts anything under that name. Declare a type and both the compiler and your editor check every parent.',
      rules: {
        biome: "style/useVueConsistentDefinePropsDeclaration",
        eslint: "vue/require-prop-types",
        oxlint: "vue/require-prop-types",
      },
      title: "Props with no types",
    },
    {
      body: "After an `await` in `setup()`, Vue no longer knows which component is running, so `onMounted` never registers.",
      rules: {
        eslint: "vue/no-lifecycle-after-await",
        oxlint: "vue/no-lifecycle-after-await",
      },
      title: "A lifecycle hook after `await`",
    },
    {
      body: "An object literal in `data` is one object, shared by every instance of the component. `data` has to be a function that returns a new one.",
      rules: {
        biome: "correctness/noVueDataObjectDeclaration",
        eslint: "vue/no-shared-component-data",
        oxlint: "vue/no-shared-component-data",
      },
      title: "`data` shared between components",
    },
    {
      body: "`v-html` puts the string on the page as it is. If a user wrote any of it, they can run a script in someone else’s browser.",
      rules: {
        eslint: "vue/no-v-html",
      },
      title: "Unescaped HTML from `v-html`",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Vue 3.5",
  },
  example: {
    code: `<script setup lang="ts">
import { computed, ref, watch } from "vue";

const props = defineProps(["user"]);
const emit = defineEmits(["select"]);
const open = ref(false);
const roles = computed(() => props.user.roles.reverse());

watch(open, async () => {
  if (open) {
    await fetch(\`/api/users/\${props.user.id}\`);
  }
});
</script>

<template>
  <div class="card" @click="emit('select', user.id)">
    <img :src="user.avatar" />
    <button v-on:click="open = !open">Roles</button>
    <ul v-if="open">
      <li v-for="role in roles" v-if="role.visible">{{ role.name }}</li>
    </ul>
    <div v-html="user.bio" />
  </div>
</template>
`,
    dependencies: ["vue"],
    lang: "vue",
    path: "src/components/user-card.vue",
    presets: ["vue"],
  },
  faqs: [
    {
      answer:
        "ESLint checks the most, with {eslint} rules across the template and the script. Biome reads both as well, with {biome}, and formats them too. Oxlint has {oxlint} and skips the template, so pick it when the script is what you care about.",
      question: "Which linter is best for Vue?",
    },
    {
      answer:
        "Not yet. Oxlint reads the `<script>` blocks of a `.vue` file and skips the template, so it can’t see a missing `:key`, `v-html` or a clickable `<div>`. Biome and ESLint can.",
      question: "Does Oxlint lint Vue templates?",
    },
    {
      answer:
        "Yes, script, template and styles, but Biome calls its support for `.vue` files experimental and leaves it off by default. This preset turns it on. Newer syntax and edge cases may not parse yet.",
      question: "Does Biome support Vue templates?",
    },
    {
      answer:
        "Yes. `init` picks the Vue preset when it finds `nuxt`. On ESLint, `vue/no-undef-components` reports components Nuxt imports for you, so turn it off if you rely on those. On Biome, files Nuxt names for you, such as `app.vue` and anything in `pages/`, are exempt from the multi-word name rule.",
      question: "Do the presets work with Nuxt?",
    },
    {
      answer:
        "`create-vue` sets up both: Oxlint for speed, then ESLint for what Oxlint can’t check. Ultracite sets up one linter for a project. For Vue, ESLint checks the most.",
      question: "Why not ESLint and Oxlint together?",
    },
    {
      answer:
        "The preset is written for Vue 3. It still has `eslint-plugin-vue`’s rules for syntax Vue 3 removed, such as filters and `.native`, which makes it useful on the way there.",
      question: "Does the ESLint preset support Vue 2?",
    },
  ],
  headline: "Vue lint rules for scripts and templates",
  intro:
    "How much of a `.vue` file gets checked depends on the linter. ESLint and Biome read the template and the script. Oxlint reads the script, with {oxlint} rules for it, and skips the template.",
  linters: {
    biome: {
      headline: "Biome for Vue, templates included",
      highlights: [
        {
          body: "Many of these rules check that directives are written correctly: `v-bind` with a target, `v-else` after a `v-if`, `v-for` with a valid expression.",
          title: "It reads the template",
        },
        {
          body: "Biome’s accessibility rules run on your templates too, so a clickable `<div>` or an `<img>` with no `alt` is reported in `.vue` files as it is in JSX.",
          title: "Accessibility in templates",
        },
        {
          body: "The same binary formats the script, template and style blocks, so a Vue project needs no Prettier.",
          title: "It formats all three blocks",
        },
      ],
      intro:
        "Biome lints the template and the script together, so it sees a missing `:key` as well as a ref used without `.value`. {rules} Vue rules, on top of strict core and accessibility rules.",
    },
    eslint: {
      headline: "ESLint for every part of a Vue file",
      highlights: [
        {
          body: "Vue’s docs point to `eslint-plugin-vue`, which lives in Vue’s own GitHub organization. Of the three linters, only it reports `v-html`, unused properties and undefined components.",
          title: "The plugin Vue recommends",
        },
        {
          body: "Strict covers style as well: the order of blocks, macros and attributes, and one way to write props and emits. `ultracite fix` rewrites most of it.",
          title: "One way to write a component",
        },
        {
          body: "`vue/no-bare-strings-in-template` reports text that isn’t behind a translation function. If your app is in one language, that’s the first rule to turn off.",
          title: "It expects translations",
        },
      ],
      intro:
        "Everything in `eslint-plugin-vue`, plus accessibility rules for templates. {rules} rules, covering the script, the template and how the two are ordered.",
    },
    oxlint: {
      headline: "Oxlint for Vue’s script blocks",
      highlights: [
        {
          body: "These rules are about the script: props, emits, computed values, watchers and `setup`. In the example above, nothing below `</script>` was looked at.",
          title: "Know what it skips",
        },
        {
          body: "Many of the rules find Vue 2 habits, like `$set`, `beforeDestroy` and `$on`. They’re useful in the middle of a migration and quiet after it.",
          title: "It finds what’s left of Vue 2",
        },
        {
          body: "If your templates carry the logic, choose ESLint or Biome. If it’s mostly in composables and stores, Oxlint covers more of it, sooner.",
          title: "When it’s the right choice",
        },
      ],
      intro:
        "Oxlint has {rules} rules for what goes on in `<script>` and `<script setup>`: props, emits, computed values, watchers. It doesn’t read templates yet, so a missing `:key` or a `v-html` gets past it.",
    },
  },
  metaDescription:
    "Strict Vue 3 and Nuxt rules for ESLint, Biome and Oxlint. See what each one checks in templates and script setup, and set it up with one command.",
  metaTitle: "Vue lint config for ESLint, Biome and Oxlint | Ultracite",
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
  related: ["vitest", "svelte", "playwright"],
  sources: [
    {
      title: "Vue: Tooling",
      url: "https://vuejs.org/guide/scaling-up/tooling.html#linting",
    },
    {
      title: "Vue: Style Guide",
      url: "https://vuejs.org/style-guide/rules-essential.html",
    },
    {
      title: "Vue: Computed Properties",
      url: "https://vuejs.org/guide/essentials/computed.html",
    },
    {
      title: "Vue: Security",
      url: "https://vuejs.org/guide/best-practices/security.html",
    },
    {
      title: "create-vue",
      url: "https://github.com/vuejs/create-vue",
    },
    {
      title: "Nuxt ESLint",
      url: "https://nuxt.com/modules/eslint",
    },
    {
      title: "Oxlint: Compatibility",
      url: "https://oxc.rs/compatibility",
    },
    {
      title: "Biome: Language support",
      url: "https://biomejs.dev/internals/language-support/",
    },
  ],
};
