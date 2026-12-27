export const render = (Component: unknown, name: string): string => {
  if (Component === null) {
    throw new Error(`Unable to render ${name}`);
  }
  return String(Component);
};
