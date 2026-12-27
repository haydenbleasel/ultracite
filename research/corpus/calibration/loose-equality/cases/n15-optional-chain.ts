type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const box = value === undefined ? undefined : { value };
  return box?.value == null;
};
