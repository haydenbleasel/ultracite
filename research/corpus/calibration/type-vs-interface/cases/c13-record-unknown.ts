// A value of the alias passed where Record<string, unknown> is expected. An object type written
// as an alias gets an implicit index signature; an interface doesn't.
export type Row = { id: string; total: number };

const logFields = (fields: Record<string, unknown>): string => Object.keys(fields).join(",");

export const row: Row = { id: "r1", total: 3 };
export const fields = logFields(row);
