type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => (value as string | null) == null;
