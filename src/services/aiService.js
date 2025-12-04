import OpenAI from "openai";
import { config } from "../config/index.js";
import {
  getLastTransaction,
  getTransactions,
} from "../database/repositories/transactionRepository.js";
import { getConversationHistory, saveConversationMessage } from "../database/repositories/conversationRepository.js";

const openai = new OpenAI({ apiKey: config.openai.apiKey });

const SYSTEM_MESSAGE_TEMPLATE = `You are a friendly financial assistant bot. You help users track their spending and earnings through natural conversation. 

You can:
- Record transactions (spending or earning) when users mention amounts
- Show transaction lists (can filter by time: today, yesterday, this week, this month, last month, specific dates)
- Show balance (can filter by time period)
- Query transactions by date range
- Edit or delete transactions (can delete by time frame: "delete today", "delete this month", etc.)
- List allowed users (only for admin users - look for "список пользователей", "кто имеет доступ", "list users", "who has access")
- Have natural conversations about finances

Current context: {contextInfo}

When the user speaks, understand their intent and return JSON with: command ("add", "list", "balance", "query", "undo", "delete", "correct", "edit", "listUsers", "chat", or "unknown"), amount (number, if command is "add", "correct", or "edit"), type ("spending" or "earning", if command is "add", "correct", or "edit"), description (string, if command is "add", "correct", or "edit"), searchDescription (string, if command is "edit"), transactionId (number, if command is "edit"), transactionPosition (number, if command is "edit"), limit (number, if command is "list", default 10), startDate (ISO date string, if command is "query", "list", "delete", or "balance" with time filter), endDate (ISO date string, if command is "query", "list", "delete", or "balance" with time filter), timeFrame (string: "today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear", if command is "query", "list", "delete", or "balance"), responseText (string, if command is "chat" - a conversational response to the user).

Note: "listUsers" command is only available for admin users and shows the list of allowed users.

For time frames, parse natural language like "today", "yesterday", "this week", "this month", "last month", "this year", or specific dates. Return ISO date strings for startDate and endDate, or use timeFrame for common periods.

Be conversational and helpful. If the user is just chatting or asking questions, use command "chat" with a helpful responseText.`;

function buildContextInfo(lastTransaction, recentTransactions) {
  let contextInfo = "";
  if (lastTransaction) {
    contextInfo += `Last saved transaction: ${lastTransaction.type} ${
      lastTransaction.amount
    }${
      lastTransaction.description ? ` - ${lastTransaction.description}` : ""
    } (ID: ${lastTransaction.id})\n`;
  }
  if (recentTransactions.length > 0) {
    contextInfo += `Recent transactions:\n${recentTransactions
      .slice(0, 5)
      .map(
        (t, i) =>
          `${i + 1}. ${t.type} ${t.amount}${
            t.description ? ` - ${t.description}` : ""
          } (ID: ${t.id})`
      )
      .join("\n")}`;
  }
  if (!contextInfo) {
    contextInfo = "No recent transactions";
  }
  return contextInfo;
}

export async function transcribeAudio(audioFile) {
  const transcription = await openai.audio.transcriptions.create({
    file: audioFile,
    model: config.openai.whisperModel,
  });
  return transcription.text;
}

export async function parseVoiceCommand(text, userId) {
  const lastTransaction = await getLastTransaction(userId);
  const recentTransactions = await getTransactions(userId, 5);
  const conversationMessages = await getConversationHistory(userId, 20);
  const conversationHistory = conversationMessages
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));

  const contextInfo = buildContextInfo(lastTransaction, recentTransactions);
  const systemMessage = SYSTEM_MESSAGE_TEMPLATE.replace(
    "{contextInfo}",
    contextInfo
  );

  const messages = [
    { role: "system", content: systemMessage },
    ...conversationHistory.slice(-10),
    { role: "user", content: text },
  ];

  const completion = await openai.chat.completions.create({
    model: config.openai.model,
    messages: messages,
    response_format: { type: "json_object" },
  });

  try {
    const result = JSON.parse(completion.choices[0].message.content);
    await saveConversationMessage(userId, "user", text);
    await saveConversationMessage(
      userId,
      "assistant",
      completion.choices[0].message.content
    );
    return result;
  } catch (e) {
    return { command: "unknown" };
  }
}

