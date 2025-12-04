import { db } from "../db.js";
import { logger } from "../../utils/logger.js";
import { getUsernameForLogging } from "../../utils/username.js";

export async function saveConversationMessage(
  userId,
  role,
  content,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, role, contentLength: content.length },
    "DB: Saving conversation message"
  );
  const result = await db
    .insertInto("conversation_messages")
    .values({
      user_id: userId,
      role: role,
      content: content,
    })
    .returningAll()
    .executeTakeFirst();
  logger.info(
    { username, messageId: result?.id },
    "DB: Conversation message saved"
  );
  return result;
}

export async function getConversationHistory(
  userId,
  limit = 20,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, limit }, "DB: Getting conversation history");
  const result = await db
    .selectFrom("conversation_messages")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
  logger.info(
    { username, count: result.length },
    "DB: Conversation history retrieved"
  );
  return result;
}
