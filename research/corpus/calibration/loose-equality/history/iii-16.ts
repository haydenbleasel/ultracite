export const getFormValue = <T>(
  common: T | null,
  defaultValue?: T
): T | null => common || defaultValue || null;
