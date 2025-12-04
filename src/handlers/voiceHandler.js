import fs from "fs";
import { transcribeAudio, parseVoiceCommand } from "../services/aiService.js";
import { executeCommand } from "./commandHandler.js";
import { checkAccess } from "../middleware/auth.js";
import { MESSAGES } from "../constants/messages.js";

export async function handleVoiceMessage(ctx) {
  if (!(await checkAccess(ctx.from.id, ctx.from.username))) {
    await ctx.reply(MESSAGES.ACCESS_DENIED);
    return;
  }

  const tempPath = `temp_${Date.now()}.ogg`;
  try {
    const fileId = ctx.message.voice.file_id;
    const fileLink = await ctx.telegram.getFileLink(fileId);

    const response = await fetch(fileLink);
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(tempPath, Buffer.from(buffer));

    const audioFile = fs.createReadStream(tempPath);
    const text = await transcribeAudio(audioFile);
    const command = await parseVoiceCommand(text, ctx.from.id);
    command.text = text;

    await executeCommand(command, ctx.from.id, ctx);
    fs.unlinkSync(tempPath);
  } catch (error) {
    console.error("Voice handler error:", error);
    await ctx.reply(MESSAGES.VOICE_ERROR);
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
}

