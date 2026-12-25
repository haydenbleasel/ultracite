import type { FrameworkPageContent } from "./types";

export const reactNative: FrameworkPageContent = {
  catches: [
    {
      body: "Text outside a `<Text>` crashes the app when it renders. It’s easy to do with a condition or a template string.",
      rules: {
        biome: "correctness/noReactNativeRawText",
        eslint: "react-native/no-raw-text",
      },
      title: "Text outside `<Text>`",
    },
    {
      body: "Since 0.87, only what `react-native` exports has types. Imports from `react-native/Libraries/…` break on upgrades.",
      rules: {
        biome: "suspicious/noReactNativeDeepImports",
        eslint: "@react-native/no-deep-imports",
      },
      title: "An import from inside React Native",
    },
    {
      body: "When the value is an empty string or 0, `{count && <Badge />}` renders it, and outside `<Text>` that’s a crash.",
      rules: {
        biome: "suspicious/noLeakedRender",
        eslint: "react/jsx-no-leaked-render",
      },
      title: "A condition that renders its value",
    },
    {
      body: '`"#ffffff"` in a component stays white in dark mode. Colors belong in a theme or a constants file.',
      rules: {
        biome: "style/noReactNativeLiteralColors",
        eslint: "react-native/no-color-literals",
      },
      title: "A color written in place",
    },
    {
      body: "Styles pile up in `StyleSheet.create()` as components change, and nothing else tells you which are dead.",
      rules: {
        eslint: "react-native/no-unused-styles",
      },
      title: "A style nothing uses",
    },
    {
      body: "`style={{ padding: 16 }}` is a new object on every render, and hides the value from the stylesheet next to it.",
      rules: {
        eslint: "react-native/no-inline-styles",
      },
      title: "An inline style",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "React Native 0.89",
  },
  example: {
    code: `import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Pressability from "react-native/Libraries/Pressability/Pressability";

interface Props {
  name: string;
}

export const ProfileScreen = ({ name }: Props) => {
  const [followed, setFollowed] = useState(false);

  return (
    <View style={{ backgroundColor: "#ffffff", padding: 16 }}>
      Profile
      <Text style={[styles.name]}>{name}</Text>
      <TouchableOpacity onPress={() => setFollowed(!followed)}>
        {followed && "Following"}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  name: { color: "black", fontSize: 24 },
  unused: { margin: 8 },
});
`,
    dependencies: ["react", "react-native"],
    lang: "tsx",
    path: "src/profile-screen.tsx",
    presets: ["react", "react-native"],
    support: {
      "src/avatar.ios.tsx": `export const Avatar = () => null;
`,
    },
  },
  faqs: [
    {
      answer:
        "Both report raw text, deep imports, literal colors and platform components in the wrong file. Biome does it with no plugins, and formats the project too. ESLint also has rules for unused and inline styles, and far more React rules.",
      question: "Should I use Biome or ESLint for React Native?",
    },
    {
      answer:
        "Yes. `init` looks for `react-native` in your `package.json`, and an Expo app has it. Either preset takes the place of `eslint-config-expo`, so run `ultracite check` where you’d run `npx expo lint`.",
      question: "Do the presets work with Expo?",
    },
    {
      answer:
        "Yes. The template ships with ESLint 8 and `.eslintrc.js`. `init` installs ESLint 10 and writes `eslint.config.mjs`, and you can delete the old file and `@react-native/eslint-config`.",
      question: "Does the ESLint preset replace the template’s config?",
    },
    {
      answer:
        "`eslint-plugin-react-native` and React Native’s own `@react-native/eslint-plugin`, with the React preset’s four. The first hasn’t caught up with ESLint 10, so `init` installs `@eslint/compat` and the preset wraps it.",
      question: "Which ESLint plugins does the preset use?",
    },
    {
      answer:
        "Oxlint’s React preset works in a React Native project: hooks, JSX and the compiler’s diagnostics. It has no rules for raw text or stylesheets, so use Biome or ESLint if you want those.",
      question: "Can I use Oxlint?",
    },
  ],
  headline: "React Native lint rules that catch crashes",
  intro:
    "Text outside `<Text>` compiles, then crashes the app. Biome and ESLint both report it, on top of strict React rules. ESLint also finds the styles nothing uses.",
  linters: {
    biome: {
      headline: "Biome for React Native and Expo",
      highlights: [
        {
          body: "`noReactNativeRawText` reports text outside `<Text>`, and `noLeakedRender` the `{count && …}` that turns into it. Both are crashes a type checker accepts.",
          title: "Two rules that prevent crashes",
        },
        {
          body: "`DrawerLayoutAndroid` belongs in an `.android.tsx` file. `useReactNativePlatformComponents` reports it anywhere iOS would load it too.",
          title: "The right file for the platform",
        },
        {
          body: "New React Native projects still come with ESLint 8 and Prettier. This is one dependency in place of both.",
          title: "A smaller toolchain",
        },
      ],
      intro:
        "Biome has rules for the mistakes that crash a React Native app rather than fail its build, on top of strict React rules. They’re built in, and it formats the project as well.",
    },
    eslint: {
      headline: "ESLint for React Native and Expo",
      highlights: [
        {
          body: "React Native’s template is still on ESLint 8, which no longer gets updates. The preset runs on ESLint 10 with a flat config.",
          title: "A current ESLint",
        },
        {
          body: "`react-native/no-unused-styles` follows `StyleSheet.create()` through the file. No other linter here has it, and it’s the quickest way to shrink an old component.",
          title: "It finds dead styles",
        },
        {
          body: "`react-native/sort-styles` wants style names and properties in order. `ultracite fix` does it for you.",
          title: "Sorted, automatically",
        },
      ],
      intro:
        "{rules} rules for React Native, over ESLint’s full React preset. They cover crashes, like text outside `<Text>`, and upkeep, like styles nothing uses.",
    },
  },
  metaDescription:
    "Lint React Native and Expo with Biome or ESLint: raw text, deep imports and literal colors, over strict React rules. ESLint adds unused styles.",
  metaTitle: "React Native lint config: Biome or ESLint | Ultracite",
  reading: [
    {
      description:
        "Why an effect’s dependency list is often the symptom, and what to write instead.",
      href: "/research/react-effects",
      title: "React effects",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["react", "jest", "tanstack"],
  sources: [
    {
      title: "React Native: Strict TypeScript API",
      url: "https://reactnative.dev/docs/strict-typescript-api",
    },
    {
      title: "React Native: Text",
      url: "https://reactnative.dev/docs/text",
    },
    {
      title: "React Native: Platform-specific code",
      url: "https://reactnative.dev/docs/platform-specific-code",
    },
    {
      title: "Expo: Using ESLint",
      url: "https://docs.expo.dev/guides/using-eslint/",
    },
    {
      title: "React Native community template",
      url: "https://github.com/react-native-community/template",
    },
  ],
};
