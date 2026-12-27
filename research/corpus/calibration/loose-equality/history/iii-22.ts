export const emit = (
  styles: Map<string, string>,
  ids: string[],
  write: (css: string) => void
): void => {
  let chunkCSS = "";
  for (const id of ids) {
    chunkCSS += styles.get(id) ?? "";
  }
  if (chunkCSS) {
    write(chunkCSS);
  }
};
