import { db } from "./client";
import { users } from "./schema";

// Deliberately changes every row, on the database and in a transaction, so
// the load test can assert the rules fire.
export const resetUsers = async () => {
  await db.update(users).set({ active: false });

  await db.transaction(async (tx) => {
    await tx.delete(users);
  });
};
