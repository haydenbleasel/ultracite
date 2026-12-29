export interface Item {
  id: string;
  price: number;
}

// Long enough that a promise nobody waits for settles after its test is over.
const soon = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

const broken = (): never => {
  throw new Error("broken");
};
export const total = (_prices: number[]): number => broken();
export const load = async (): Promise<number> => {
  await soon();
  return broken();
};
export const isAllowed = (_role: string): boolean => broken();
export const isAllowedNow = async (_role: string): Promise<boolean> => {
  await soon();
  return broken();
};
export const find = (_id: string): Item | undefined => broken();
export const labels = (): string[] => broken();
export const notify = (_done: (n: number) => void): void => broken();
export const save = (_store: { write: (n: number) => void }): void => broken();
export const reply = (): Headers => broken();
export const parse = (_text: string): number => broken();
export const refuse = async (): Promise<number> => {
  await soon();
  return broken();
};
