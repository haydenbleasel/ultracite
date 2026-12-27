type Value = string | number | boolean | null | undefined;

export const check = (value: Value): unknown =>
  // eslint-disable-next-line eqeqeq, no-eq-null -- null and undefined both mean "not set"
  value == null;
