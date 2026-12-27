export const header = (
  headers: Record<string, string>,
  name: string
): string | undefined => headers[name.toLowerCase()] || undefined;
