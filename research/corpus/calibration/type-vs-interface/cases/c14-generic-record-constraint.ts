// The same, through a generic constraint.
export type LogEvent = { name: string; at: number };

const pick = <T extends Record<string, unknown>, K extends keyof T>(obj: T, key: K): T[K] => obj[key];

export const ev: LogEvent = { at: 0, name: "load" };
export const name = pick(ev, "name");
