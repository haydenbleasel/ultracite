type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const values = [value, "next"];
  let i = 0;
  const missing = values[i++] == null;
  return `${missing}, now at ${i}`;
};
