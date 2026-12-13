// An alias that shares its name with a value (the companion-object pattern).
export type Color = { r: number; g: number; b: number };
export const Color = {
  black: { b: 0, g: 0, r: 0 } satisfies Color,
};
