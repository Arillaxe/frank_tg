import { getAllUsers } from "../database/repositories/userRepository.js";
import { saveConversationMessage } from "../database/repositories/conversationRepository.js";
import { formatUserList } from "../utils/formatters.js";
import { MESSAGES } from "../constants/messages.js";
import { logger } from "../utils/logger.js";
import { getUsernameForLogging } from "../utils/username.js";

export async function listUsersData(userId, telegramUsername) {
  const users = await getAllUsers();
  return { users, count: users.length };
}

export async function listUsers(userId, ctx) {
  const username = await getUsernameForLogging(userId, ctx.from?.username);
  const users = await getAllUsers();
  if (users.length === 0) {
    logger.info({ username }, "Sending no users response");
    await ctx.reply(MESSAGES.NO_USERS);
  } else {
    const usersList = formatUserList(users);
    const response = `Список пользователей:\n\n${usersList}`;
    logger.info({ username, count: users.length }, "Sending users list response");
    await ctx.reply(response);
    await saveConversationMessage(
      userId,
      "assistant",
      JSON.stringify({ action: "listUsers", count: users.length }),
      ctx.from?.username
    );
  }
}

