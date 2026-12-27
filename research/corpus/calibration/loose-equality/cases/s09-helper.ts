type Value = string | number | boolean | null | undefined;

const isNil = (x: unknown) => x === null || x === undefined;

export const check = (value: Value): unknown => isNil(value);
