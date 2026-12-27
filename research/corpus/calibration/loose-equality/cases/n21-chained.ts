type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const flag: boolean = value !== 0;
  return value == null == flag;
};
