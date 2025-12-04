import { db } from "../db.js";

export async function saveConversationMessage(userId, role, content) {
  return await db
    .insertInto("conversation_messages")
    .values({
      user_id: userId,
      role: role,
      content: content,
    })
    .returningAll()
    .executeTakeFirst();
}

export async function getConversationHistory(userId, limit = 20) {
  return await db
    .selectFrom("conversation_messages")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
}

