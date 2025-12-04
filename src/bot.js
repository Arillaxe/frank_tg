import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import { config } from "./config/index.js";
import { handleVoiceMessage } from "./handlers/voiceHandler.js";
import { handleAddUser, handleRemoveUser } from "./handlers/userCommandHandler.js";

export function createBot() {
  const bot = new Telegraf(config.telegram.botToken);

  bot.on(message("voice"), handleVoiceMessage);
  bot.command("add_user", handleAddUser);
  bot.command("remove_user", handleRemoveUser);

  return bot;
}

export async function startBot(bot) {
  await bot.launch();
  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

