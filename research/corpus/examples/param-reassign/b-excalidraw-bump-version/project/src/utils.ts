// Adapted from excalidraw/excalidraw packages/common/src/utils.ts at commit 4c00f31ddcc20086bac1020428819fe0b9a30bce
// (MIT; LICENSE in this folder): https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/common/src/utils.ts#L565

export const randomInteger = () => Math.floor(Math.random() * 2 ** 31);

export const randomId = () => crypto.randomUUID();

export const getUpdatedTimestamp = () => Date.now();

export const arrayToMap = <T extends { id: string }>(
  items: readonly T[] | Map<string, T>,
) => {
  if (items instanceof Map) {
    return items;
  }
  return new Map(items.map((item) => [item.id, item] as const));
};
