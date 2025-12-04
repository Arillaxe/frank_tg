import fs from "fs";
import { transcribeAudio, planAndExecuteCommands } from "../services/aiService.js";
import { checkAccess } from "../middleware/auth.js";
import { MESSAGES } from "../constants/messages.js";
import { logger } from "../utils/logger.js";
import { getUsernameForLogging } from "../utils/username.js";

export async function handleVoiceMessage(ctx) {
  const userId = ctx.from.id;
  const username = await getUsernameForLogging(userId, ctx.from.username);

  logger.info({ username }, "Voice message received");

  if (!(await checkAccess(userId, username))) {
    logger.warn({ userId, username }, "Access denied");
    await ctx.reply(MESSAGES.ACCESS_DENIED);
    return;
  }

  const tempPath = `temp_${Date.now()}.ogg`;
  try {
    const fileId = ctx.message.voice.file_id;
    const fileLink = await ctx.telegram.getFileLink(fileId);

    logger.info({ username, fileId }, "Downloading voice file");

    const response = await fetch(fileLink);
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(tempPath, Buffer.from(buffer));

    const audioFile = fs.createReadStream(tempPath);
    const text = await transcribeAudio(audioFile);

    logger.info({ username, text }, "Voice transcribed");

    logger.info({ username }, "Planning and executing commands");

    const { response: finalResponse, functionResults } = await planAndExecuteCommands(
      text,
      userId,
      ctx.from?.username
    );

    logger.info({ username, functionsCalled: functionResults.length }, "Commands executed, sending response");

    await ctx.reply(finalResponse);

    logger.info({ username }, "Response sent");

    fs.unlinkSync(tempPath);
  } catch (error) {
    logger.error(
      { username, error: error.message, stack: error.stack },
      "Voice handler error"
    );
    await ctx.reply(MESSAGES.VOICE_ERROR);
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
}
