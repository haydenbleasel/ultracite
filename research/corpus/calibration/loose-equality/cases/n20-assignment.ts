type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  let kept: Value;
  const read = () => value;
  if ((kept = read()) != null) {
    return `kept ${kept}`;
  }
  return "missing";
};
