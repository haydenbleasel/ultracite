type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown =>
  value /* from the form */ == /* or never set */ null;
