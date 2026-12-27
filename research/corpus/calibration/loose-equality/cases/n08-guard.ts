type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  if (value == null) {
    return "missing";
  }
  return `got ${value}`;
};
