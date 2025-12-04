import { db } from "../db.js";
import { logger } from "../../utils/logger.js";

export async function isUserAllowed(userId, telegramUsername = null) {
  const user = await db
    .selectFrom("allowed_users")
    .selectAll()
    .where("user_id", "=", userId)
    .executeTakeFirst();
  const username = user?.username || telegramUsername || null;
  logger.info({ username, allowed: !!user }, "DB: User access checked");
  return !!user;
}

export async function addUser(userId, username) {
  logger.info({ userId, username }, "DB: Adding user");
  const result = await db
    .insertInto("allowed_users")
    .values({
      user_id: userId,
      username: username || null,
      is_admin: false,
    })
    .onConflict((oc) =>
      oc.column("user_id").doUpdateSet({
        username: (eb) => eb.ref("excluded.username"),
      })
    )
    .returningAll()
    .executeTakeFirst();
  logger.info({ userId, username }, "DB: User added");
  return result;
}

export async function removeUser(userId) {
  const user = await db
    .selectFrom("allowed_users")
    .selectAll()
    .where("user_id", "=", userId)
    .executeTakeFirst();
  const result = await db
    .deleteFrom("allowed_users")
    .where("user_id", "=", userId)
    .where("is_admin", "=", false)
    .execute();
  logger.info({ username: user?.username || null, deleted: result.length }, "DB: User removed");
  return result;
}

export async function getAllUsers() {
  logger.info({}, "DB: Getting all users");
  const result = await db
    .selectFrom("allowed_users")
    .selectAll()
    .orderBy("created_at", "asc")
    .execute();
  logger.info({ count: result.length }, "DB: All users retrieved");
  return result;
}

