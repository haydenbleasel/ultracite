export const attributes = (values: Record<string, any>): string =>
  Object.entries(values)
    .map(([key, value]) => (value ? `${key}="${String(value)}"` : ""))
    .join(" ");
