type Value = string | number | boolean | null | undefined;

const nothing = null;

export const check = (value: Value): unknown => value == nothing;
