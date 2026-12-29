// The code under test. wrong.ts, empty.ts and throws.ts are the same functions, broken three ways:
// a wrong value of the right type, nothing at all, and an exception.
export interface Item {
  id: string;
  price: number;
}

// Long enough that a promise nobody waits for settles after its test is over.
const soon = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

export const total = (prices: number[]): number => prices.reduce((sum, p) => sum + p, 0);
export const load = async (): Promise<number> => {
  await soon();
  return total([1, 2]);
};
export const isAllowed = (role: string): boolean => role === "admin";
export const isAllowedNow = async (role: string): Promise<boolean> => {
  await soon();
  return isAllowed(role);
};
export const find = (id: string): Item | undefined => ({ id, price: 3 });
export const labels = (): string[] => ["new", "sale"];
export const notify = (done: (n: number) => void): void => done(3);
export const save = (store: { write: (n: number) => void }): void => store.write(3);
export const reply = (): Headers => new Headers({ "x-total": "3" });
export const parse = (text: string): number => {
  if (text === "") {
    throw new RangeError("nothing to parse");
  }
  return Number(text);
};
export const refuse = async (): Promise<number> => {
  await soon();
  return parse("");
};
