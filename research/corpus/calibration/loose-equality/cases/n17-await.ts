type Value = string | number | boolean | null | undefined;

export const check = async (value: Value): Promise<unknown> =>
  (await Promise.resolve(value)) == null;
