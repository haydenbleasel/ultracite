type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  let reads = 0;
  const box = {
    get value() {
      reads += 1;
      return value;
    },
  };
  const missing = box.value == null;
  return `${missing}, ${reads} read`;
};
