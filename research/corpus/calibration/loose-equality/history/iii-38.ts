export const rewrite = (
  specifier: string | undefined,
  resolve: (specifier: string) => void
): void => {
  if (specifier) {
    resolve(specifier);
  }
};
