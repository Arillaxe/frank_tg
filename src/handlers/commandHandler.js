import { COMMANDS } from "../constants/commands.js";
import { MESSAGES } from "../constants/messages.js";
import {
  addTransaction,
  listTransactions,
  getBalanceForUser,
  deleteTransactions,
  editTransaction,
} from "../services/transactionService.js";
import { listUsers } from "../services/userService.js";
import { saveConversationMessage } from "../database/repositories/conversationRepository.js";
import { isAdminByUsername } from "../middleware/auth.js";
import { logger } from "../utils/logger.js";
import { getUsernameForLogging } from "../utils/username.js";

export async function executeCommand(command, userId, ctx) {
  const username = await getUsernameForLogging(userId, ctx.from?.username);
  logger.info({ username, command: command.command }, "Executing command");
  switch (command.command) {
    case COMMANDS.CHAT:
      const chatResponse = command.responseText || "Чем могу помочь?";
      logger.info(
        { username, response: chatResponse },
        "Sending chat response"
      );
      await ctx.reply(chatResponse);
      await saveConversationMessage(
        userId,
        "assistant",
        chatResponse,
        ctx.from?.username
      );
      break;

    case COMMANDS.ADD:
      if (command.amount && command.type) {
        await addTransaction(
          userId,
          command.amount,
          command.type,
          command.description,
          ctx
        );
      } else {
        await ctx.reply(MESSAGES.INVALID_AMOUNT);
      }
      break;

    case COMMANDS.UNDO:
    case COMMANDS.DELETE:
      await deleteTransactions(userId, command, ctx);
      break;

    case COMMANDS.CORRECT:
    case COMMANDS.EDIT:
      await editTransaction(userId, command, ctx);
      break;

    case COMMANDS.LIST:
    case COMMANDS.QUERY:
      await listTransactions(userId, command, ctx);
      break;

    case COMMANDS.BALANCE:
      await getBalanceForUser(userId, command, ctx);
      break;

    case COMMANDS.LIST_USERS:
      if (isAdminByUsername(username)) {
        await listUsers(userId, ctx);
      } else {
        await ctx.reply(MESSAGES.ADMIN_REQUIRED);
      }
      break;

    default:
      await ctx.reply(MESSAGES.UNKNOWN_COMMAND);
      await saveConversationMessage(
        userId,
        "assistant",
        MESSAGES.UNKNOWN_COMMAND,
        ctx.from?.username
      );
      break;
  }
}
