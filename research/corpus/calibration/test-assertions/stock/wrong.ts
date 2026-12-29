export interface Item {
  id: string;
  price: number;
}

// Long enough that a promise nobody waits for settles after its test is over.
const soon = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

export const total = (prices: number[]): number => prices.reduce((sum, p) => sum + p, 1);
export const load = async (): Promise<number> => {
  await soon();
  return total([1, 2]);
};
export const isAllowed = (role: string): boolean => role !== "admin";
export const isAllowedNow = async (role: string): Promise<boolean> => {
  await soon();
  return isAllowed(role);
};
export const find = (_id: string): Item | undefined => ({ id: "other", price: 4 });
export const labels = (): string[] => ["new", "old"];
export const notify = (done: (n: number) => void): void => done(4);
export const save = (store: { write: (n: number) => void }): void => store.write(4);
export const reply = (): Headers => new Headers({ "x-total": "4" });
export const parse = (text: string): number => {
  if (text === "") {
    throw new TypeError("cannot read properties of undefined");
  }
  return Number(text) + 1;
};
export const refuse = async (): Promise<number> => {
  await soon();
  return parse("");
};
