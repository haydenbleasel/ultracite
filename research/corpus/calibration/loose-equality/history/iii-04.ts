export const isMissing = (
  sourcesContent: (string | null)[],
  index: number
): boolean => {
  if (!sourcesContent[index]) {
    return true;
  }
  return false;
};
