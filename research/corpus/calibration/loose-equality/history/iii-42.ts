export const query = (
  parameters: Record<string, string | undefined>
): string =>
  Object.entries(parameters)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
