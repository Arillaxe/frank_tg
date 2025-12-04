import { db } from "../database/db.js";

export async function getUsernameFromDb(userId) {
  const user = await db
    .selectFrom("allowed_users")
    .select("username")
    .where("user_id", "=", userId)
    .executeTakeFirst();
  return user?.username || null;
}

export async function getUsernameForLogging(userId, ctxUsername) {
  if (ctxUsername) return ctxUsername;
  const dbUsername = await getUsernameFromDb(userId);
  if (dbUsername) return dbUsername;
  return null;
}

