type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  let calls = 0;
  const read = () => {
    calls += 1;
    return value;
  };
  const missing = read() == null;
  return `${missing}, ${calls} read`;
};
