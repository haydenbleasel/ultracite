// Bodies that are only a call signature, only a construct signature, or only an index signature.
export type Formatter = { (value: number): string };
export type DateFactory = { new (ms: number): Date };
export type Counts = { [key: string]: number };

export const format: Formatter = (value) => value.toFixed(2);
export const Factory: DateFactory = Date;
export const counts: Counts = { a: 1 };
