export const check = (result: { height: number; width: number }): void => {
  if (!result.height || !result.width) {
    throw new Error("NoImageMetadata");
  }
};
