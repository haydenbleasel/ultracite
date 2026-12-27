type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => "undefined" == typeof value;
