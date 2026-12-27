type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const list: unknown = [];
  return value == list;
};
