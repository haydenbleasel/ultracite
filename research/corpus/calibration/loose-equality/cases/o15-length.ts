type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => String(value ?? "").length == 0;
