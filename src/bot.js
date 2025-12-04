import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import { config } from "./config/index.js";
import { handleVoiceMessage } from "./handlers/voiceHandler.js";
import { handleAddUser, handleRemoveUser } from "./handlers/userCommandHandler.js";
import { logger } from "./utils/logger.js";

export function createBot() {
  logger.info("Creating Telegraf bot instance...");
  const bot = new Telegraf(config.telegram.botToken);

  logger.info("Registering voice message handler...");
  bot.on(message("voice"), handleVoiceMessage);
  
  logger.info("Registering admin commands...");
  bot.command("add_user", handleAddUser);
  bot.command("remove_user", handleRemoveUser);

  logger.info("Bot handlers registered");
  return bot;
}

export async function startBot(bot) {
  logger.info("Connecting to Telegram API...");
  
  try {
    const botInfo = await bot.telegram.getMe();
    logger.info({ botId: botInfo.id, username: botInfo.username }, "Bot info retrieved");
    
    logger.info({ 
      botId: botInfo.id, 
      botUsername: botInfo.username 
    }, "🚀 BOT IS UP AND RUNNING! ✅ READY TO RECEIVE MESSAGES");
    
    bot.launch().catch((error) => {
      logger.error({ error: error.message, stack: error.stack }, "Bot launch error");
    });
    
  } catch (error) {
    logger.error({ error: error.message, stack: error.stack }, "Failed to start bot");
    throw error;
  }
  
  process.once("SIGINT", () => {
    logger.info("Received SIGINT, stopping bot...");
    bot.stop("SIGINT");
  });
  process.once("SIGTERM", () => {
    logger.info("Received SIGTERM, stopping bot...");
    bot.stop("SIGTERM");
  });
}

