// A generic alias with a default and a constraint.
export type Box<T extends object = { value: number }> = { item: T; label?: string };

export const box: Box = { item: { value: 1 } };
