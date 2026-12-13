// Getters and setters in an interface: not method signatures (control).
export interface Sized {
  get size(): number;
  set size(value: number);
}

export const sized: Sized = { size: 1 };
