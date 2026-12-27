type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const wanted: string = "string";
  return typeof value == wanted;
};
