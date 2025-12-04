import { createBot, startBot } from "./bot.js";
import { initDb } from "./database/migrations.js";
import { logger } from "./utils/logger.js";
import { config } from "./config/index.js";

async function main() {
  logger.info("Starting bot initialization...");
  
  try {
    logger.info({ dbHost: config.database.host, dbName: config.database.database }, "Connecting to database...");
    await initDb();
    logger.info("Database initialized successfully");

    logger.info("Creating bot instance...");
    const bot = createBot();
    logger.info("Bot instance created");

    await startBot(bot);
  } catch (error) {
    logger.error({ error: error.message, stack: error.stack }, "Failed to start bot");
    process.exit(1);
  }
}

main();

