export const read = (
  values: Record<string, string | undefined>,
  key: string
): { value: string } | undefined => {
  const value = values[key];
  if (value) {
    return { value };
  }
  return undefined;
};
