import { getAllUsers } from "../database/repositories/userRepository.js";
import { saveConversationMessage } from "../database/repositories/conversationRepository.js";
import { formatUserList } from "../utils/formatters.js";
import { MESSAGES } from "../constants/messages.js";

export async function listUsers(userId, ctx) {
  const users = await getAllUsers();
  if (users.length === 0) {
    await ctx.reply(MESSAGES.NO_USERS);
  } else {
    const usersList = formatUserList(users);
    await ctx.reply(`Список пользователей:\n\n${usersList}`);
    await saveConversationMessage(
      userId,
      "assistant",
      JSON.stringify({ action: "listUsers", count: users.length })
    );
  }
}

