type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const zero: unknown = 0n;
  return value == zero;
};
