import { addUser, removeUser } from "../database/repositories/userRepository.js";
import { isAdminByUsername } from "../middleware/auth.js";
import { MESSAGES } from "../constants/messages.js";

export async function handleAddUser(ctx) {
  if (!isAdminByUsername(ctx.from.username)) {
    await ctx.reply(MESSAGES.ADMIN_REQUIRED);
    return;
  }

  const args = ctx.message.text.split(" ").slice(1);
  if (args.length < 1) {
    await ctx.reply("Использование: /add_user <user_id> [username]");
    return;
  }

  const userId = parseInt(args[0]);
  const username = args.slice(1).join(" ") || null;

  if (isNaN(userId)) {
    await ctx.reply(MESSAGES.INVALID_USER_ID);
    return;
  }

  try {
    await addUser(userId, username);
    await ctx.reply(MESSAGES.USER_ADDED(username || userId));
  } catch (error) {
    console.error("Add user error:", error);
    await ctx.reply("Ошибка при добавлении пользователя");
  }
}

export async function handleRemoveUser(ctx) {
  if (!isAdminByUsername(ctx.from.username)) {
    await ctx.reply(MESSAGES.ADMIN_REQUIRED);
    return;
  }

  const args = ctx.message.text.split(" ").slice(1);
  if (args.length < 1) {
    await ctx.reply("Использование: /remove_user <user_id>");
    return;
  }

  const userId = parseInt(args[0]);

  if (isNaN(userId)) {
    await ctx.reply(MESSAGES.INVALID_USER_ID);
    return;
  }

  try {
    const result = await removeUser(userId);
    if (result && result.length > 0) {
      await ctx.reply(MESSAGES.USER_REMOVED(userId));
    } else {
      await ctx.reply(MESSAGES.USER_NOT_FOUND);
    }
  } catch (error) {
    console.error("Remove user error:", error);
    await ctx.reply("Ошибка при удалении пользователя");
  }
}

