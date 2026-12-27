export const withPrefix = (options: { prefix?: string }): void => {
  if (!options.prefix) {
    options.prefix = "Bearer";
  }
};
