// Bun's `requireCatchParameter` would report this `catch`, which loses nothing
// anybody needs, so ultracite/bun leaves the option out.
export const parseSettings = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
