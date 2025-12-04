import { db } from "../db.js";

export async function isUserAllowed(userId) {
  const user = await db
    .selectFrom("allowed_users")
    .selectAll()
    .where("user_id", "=", userId)
    .executeTakeFirst();
  return !!user;
}

export async function addUser(userId, username) {
  return await db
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
}

export async function removeUser(userId) {
  return await db
    .deleteFrom("allowed_users")
    .where("user_id", "=", userId)
    .where("is_admin", "=", false)
    .execute();
}

export async function getAllUsers() {
  return await db
    .selectFrom("allowed_users")
    .selectAll()
    .orderBy("created_at", "asc")
    .execute();
}

