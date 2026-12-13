// Overloaded method signatures, an object implementing them, and calls whose types must not change.
export interface Converter {
  convert(value: string): number;
  convert(value: number): string;
}

export class Impl implements Converter {
  convert(value: string): number;
  convert(value: number): string;
  convert(value: string | number): string | number {
    return typeof value === "string" ? Number(value) : String(value);
  }
}

const c: Converter = new Impl();
export const n: number = c.convert("1");
export const s: string = c.convert(1);
