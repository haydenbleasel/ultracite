type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown => ([null, undefined] as Value[]).includes(value);
