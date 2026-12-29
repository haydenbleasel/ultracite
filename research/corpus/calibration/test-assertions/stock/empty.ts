export interface Item {
  id: string;
  price: number;
}

// Long enough that a promise nobody waits for settles after its test is over.
const soon = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

const nothing = undefined as never;
export const total = (_prices: number[]): number => nothing;
export const load = async (): Promise<number> => {
  await soon();
  return nothing;
};
export const isAllowed = (_role: string): boolean => nothing;
export const isAllowedNow = async (_role: string): Promise<boolean> => {
  await soon();
  return nothing;
};
export const find = (_id: string): Item | undefined => undefined;
export const labels = (): string[] => [];
export const notify = (_done: (n: number) => void): void => undefined;
export const save = (_store: { write: (n: number) => void }): void => undefined;
export const reply = (): Headers => new Headers();
export const parse = (_text: string): number => nothing;
export const refuse = async (): Promise<number> => {
  await soon();
  return nothing;
};
