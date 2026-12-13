// An alias declared inside a function.
export const area = (w: number, h: number): number => {
  type Rect = { w: number; h: number };
  const r: Rect = { w, h };
  return r.w * r.h;
};
