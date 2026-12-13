// Which index-signature targets an interface fails, and the repairs that keep the check.
export type Item = { sku: string; qty: number };
const item: Item = { qty: 1, sku: "a" };

const toAny = (r: Record<string, any>): number => Object.keys(r).length;
const toIndex = (r: { [key: string]: unknown }): number => Object.keys(r).length;
const toObject = (r: object): number => Object.keys(r).length;
const toGenericObject = <T extends object>(r: T): number => Object.keys(r).length;
const toStringValues = (r: Record<string, string | number>): number => Object.keys(r).length;

export const counts = [toAny(item), toIndex(item), toObject(item), toGenericObject(item), toStringValues(item)];
