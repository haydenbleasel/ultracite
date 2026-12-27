type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => value === undefined || value == null;
