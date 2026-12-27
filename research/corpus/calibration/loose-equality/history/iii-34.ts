export const isFineGrained = (options: {
  minifyIdentifiers?: boolean;
  minifySyntax?: boolean;
}): boolean => {
  if (options.minifyIdentifiers || options.minifySyntax) {
    return true;
  }
  return false;
};
