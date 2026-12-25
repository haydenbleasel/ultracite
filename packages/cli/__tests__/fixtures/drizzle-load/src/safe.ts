import { eq } from "drizzle-orm";

import { db } from "./client";
import { users } from "./schema";

const cache = new Map<number, string>();

// Names its rows, and calls a delete() that isn't Drizzle's.
export const removeUser = async (id: number) => {
  cache.delete(id);
  await db.update(users).set({ active: false }).where(eq(users.id, id));
  await db.delete(users).where(eq(users.id, id));
};
