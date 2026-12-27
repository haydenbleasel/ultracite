type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  // oxlint-disable-next-line no-new-wrappers -- the case is about the wrapper
  const wanted = new String("string") as unknown as string;
  return typeof value == wanted;
};
