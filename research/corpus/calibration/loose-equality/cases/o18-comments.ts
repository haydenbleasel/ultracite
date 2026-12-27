type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const other: Value = 0;
  return value /* typed by hand */ == other;
};
