import { createBot, startBot } from "./bot.js";
import { initDb } from "./database/migrations.js";

async function main() {
  try {
    await initDb();
    const bot = createBot();
    await startBot(bot);
    console.log("Bot started successfully");
  } catch (error) {
    console.error("Failed to start bot:", error);
    process.exit(1);
  }
}

main();

