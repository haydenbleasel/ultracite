type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => {
  const pattern = /l/gu;
  const found: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(String(value))) != null) {
    found.push(match.index);
  }
  return found.join();
};
