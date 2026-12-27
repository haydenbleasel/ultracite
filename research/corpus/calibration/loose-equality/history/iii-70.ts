export const scopesOf = (
  token: { scope?: string },
  claims: { scope?: string } | undefined
): string[] =>
  token.scope
    ? token.scope.split(" ")
    : claims?.scope
      ? claims.scope.split(" ")
      : [];
