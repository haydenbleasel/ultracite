export const script = (
  scripts: Map<string, string>,
  id: string
): string => {
  const inlined = scripts.get(id);
  if (inlined) {
    return `<script type="module">${inlined}</script>`;
  }
  return `<script type="module" src="${id}"></script>`;
};
