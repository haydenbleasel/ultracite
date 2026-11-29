// STUB of excalidraw/excalidraw packages/excalidraw/i18n.ts for the regex experiment: only what
// components/Trans.tsx uses. useI18n() returns a t() that looks keys up in a table the behaviour
// oracle sets (setTranslations), falling back to the key, as Excalidraw's t() does for a missing key.
export type TranslationKeys = string;

let table: Record<string, string> = {};

export const setTranslations = (next: Record<string, string>): void => {
  table = next;
};

export const useI18n = (): { t: (key: TranslationKeys) => string } => ({
  t: (key) => table[key] ?? key,
});
