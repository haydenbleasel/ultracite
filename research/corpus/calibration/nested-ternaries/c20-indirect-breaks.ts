// A conditional inside an array, an object or a function in another conditional's branch: not a tree.
export const flags = (a: boolean, b: boolean) => (a ? [b ? 1 : 2] : []);
export const options = (a: boolean, b: boolean) => (a ? { level: b ? 1 : 2 } : null);
export const later = (a: boolean, b: boolean) => (a ? () => (b ? 1 : 2) : null);
