// Intersections and unions: the rule leaves these alone (control).
type Base = { id: string };
type Timestamps = { createdAt: Date };
export type Entity = Base & Timestamps;
export type WithExtra = Base & { extra: number };
export type Either = { kind: "a"; a: number } | { kind: "b"; b: string };

export const x: WithExtra = { extra: 1, id: "1" };
export const y: Entity = { createdAt: new Date(0), id: "1" };
export const z: Either = { a: 1, kind: "a" };
