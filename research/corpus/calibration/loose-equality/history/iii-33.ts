export const bodyOf = (args: { json?: unknown }): string | undefined => {
  if (args.json) {
    return JSON.stringify(args.json);
  }
  return undefined;
};
