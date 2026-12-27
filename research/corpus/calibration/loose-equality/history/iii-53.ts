export const decoded = (
  param: string | undefined,
  decode: (value: string) => string
): string | undefined => (param ? decode(param) : undefined);
