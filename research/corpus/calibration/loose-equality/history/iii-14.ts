export const portOf = (
  inlinePort: number | undefined,
  options: { port?: number }
): number => inlinePort || options.port || 3000;
