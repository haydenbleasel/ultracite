import vitesseDark from "@shikijs/themes/vitesse-dark";
import vitesseLight from "@shikijs/themes/vitesse-light";

/**
 * Shiki's Vitesse pair with the colors that are hard to read adjusted. Each
 * color below had less than 4.5:1 contrast (WCAG AA) on the code background,
 * or on the tint behind a reported line on the framework pages. Its
 * replacement has the same hue, darker or lighter, and passes on both.
 * `--blume-code-background` and `--uc-signal` in theme.css set those
 * backgrounds, and its `--uc-syntax-*` colors match these.
 */
const lightColors = new Map(
  Object.entries({
    "#22863a": "#1f7934",
    "#2e808f": "#297280",
    "#2e8f82": "#26756a",
    "#2f798a": "#2c7282",
    "#393a3490": "#393a34",
    "#59873a": "#4c7331",
    "#5a6aa6": "#5766a1",
    "#998418": "#796913",
    "#99841877": "#796913",
    "#999999": "#696969",
    "#a0ada0": "#5e6d5e",
    "#a65e2b": "#9c5828",
    "#ab5959": "#a05151",
    "#ab5e3f": "#9c563a",
    "#b05a78": "#a24e6b",
    "#b07d48": "#896138",
    "#b56959": "#9d5546",
    "#b5695977": "#9d5546",
    "#bda437": "#776823",
    "#e36209": "#ae4b07",
  })
);

const darkColors = new Map(
  Object.entries({
    "#4d9375": "#519a7a",
    "#666666": "#8b8b8b",
    "#6872ab": "#8189b9",
    "#758575dd": "#819081",
    "#b8a96577": "#b8a965",
    "#c4704f": "#c77758",
    "#c98a7d77": "#c98a7d",
  })
);

type Theme = typeof vitesseLight;

const recolor = (
  theme: Theme,
  name: string,
  colors: Map<string, string>
): Theme => ({
  ...theme,
  name,
  tokenColors: theme.tokenColors?.map((rule) => {
    const { foreground } = rule.settings;
    const replacement = foreground && colors.get(foreground.toLowerCase());

    return replacement
      ? { ...rule, settings: { ...rule.settings, foreground: replacement } }
      : rule;
  }),
});

export const codeTheme = {
  dark: recolor(vitesseDark, "ultracite-dark", darkColors),
  light: recolor(vitesseLight, "ultracite-light", lightColors),
};
