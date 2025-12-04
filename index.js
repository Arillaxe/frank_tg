import "dotenv/config";
import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import OpenAI from "openai";
import fs from "fs";
import {
  initDb,
  saveTransaction,
  getTransactions,
  getBalance,
  deleteTransaction,
  updateTransaction,
  getTransactionById,
  findTransactionsByDescription,
  getTransactionsByDateRange,
  getBalanceByDateRange,
  saveConversationMessage,
  getConversationHistory,
  getLastTransaction,
  deleteTransactionsByDateRange,
  isUserAllowed,
  isAdmin,
  addUser,
  removeUser,
  getAllUsers,
  db,
} from "./db.js";

const TG_KEY = process.env.TG_KEY;
const OPENAI_KEY = process.env.OPENAI_KEY;

if (!TG_KEY || !OPENAI_KEY) {
  console.error("Missing required environment variables: TG_KEY, OPENAI_KEY");
  process.exit(1);
}

const bot = new Telegraf(TG_KEY);
const openai = new OpenAI({ apiKey: OPENAI_KEY });

function formatDateTime(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

function formatDate(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

async function parseVoiceCommand(text, userId) {
  const lastTransaction = await getLastTransaction(userId);
  const recentTransactions = await getTransactions(userId, 5);
  const conversationMessages = await getConversationHistory(userId, 20);
  const conversationHistory = conversationMessages
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));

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

  const systemMessage = `You are a friendly financial assistant bot. You help users track their spending and earnings through natural conversation. 

You can:
- Record transactions (spending or earning) when users mention amounts
- Show transaction lists (can filter by time: today, yesterday, this week, this month, last month, specific dates)
- Show balance (can filter by time period)
- Query transactions by date range
- Edit or delete transactions (can delete by time frame: "delete today", "delete this month", etc.)
- List allowed users (only for admin users - look for "список пользователей", "кто имеет доступ", "list users", "who has access")
- Have natural conversations about finances

Current context: ${contextInfo}

When the user speaks, understand their intent and return JSON with: command ("add", "list", "balance", "query", "undo", "delete", "correct", "edit", "listUsers", "chat", or "unknown"), amount (number, if command is "add", "correct", or "edit"), type ("spending" or "earning", if command is "add", "correct", or "edit"), description (string, if command is "add", "correct", or "edit"), searchDescription (string, if command is "edit"), transactionId (number, if command is "edit"), transactionPosition (number, if command is "edit"), limit (number, if command is "list", default 10), startDate (ISO date string, if command is "query", "list", "delete", or "balance" with time filter), endDate (ISO date string, if command is "query", "list", "delete", or "balance" with time filter), timeFrame (string: "today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear", if command is "query", "list", "delete", or "balance"), responseText (string, if command is "chat" - a conversational response to the user).

Note: "listUsers" command is only available for admin users and shows the list of allowed users.

For time frames, parse natural language like "today", "yesterday", "this week", "this month", "last month", "this year", or specific dates. Return ISO date strings for startDate and endDate, or use timeFrame for common periods.

Be conversational and helpful. If the user is just chatting or asking questions, use command "chat" with a helpful responseText.`;

  const messages = [
    { role: "system", content: systemMessage },
    ...conversationHistory.slice(-10),
    { role: "user", content: text },
  ];

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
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

async function executeCommand(command, userId, ctx) {
  switch (command.command) {
    case "chat":
      const chatResponse = command.responseText || "Чем могу помочь?";
      await ctx.reply(chatResponse);
      await saveConversationMessage(userId, "assistant", chatResponse);
      break;

    case "add":
      if (command.amount && command.type) {
        const transaction = await saveTransaction(
          userId,
          command.amount,
          command.type,
          command.description || null
        );
        const response = `✅ Записал ${
          command.type === "spending" ? "расход" : "доход"
        }: ${command.amount}${
          command.description ? ` - ${command.description}` : ""
        }`;
        await ctx.reply(response);
        await saveConversationMessage(
          userId,
          "assistant",
          JSON.stringify({ action: "add", response })
        );
      } else {
        await ctx.reply(
          "Не удалось распознать сумму или тип транзакции. Можешь повторить?"
        );
      }
      break;

    case "undo":
    case "delete":
      if (command.startDate && command.endDate) {
        const start = new Date(command.startDate);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(command.endDate);
        end.setUTCHours(23, 59, 59, 999);
        await deleteTransactionsByDateRange(userId, start, end);
        await ctx.reply(
          `Удалил транзакции за период с ${formatDate(start)} по ${formatDate(
            end
          )}`
        );
        await saveConversationMessage(
          userId,
          "assistant",
          JSON.stringify({ action: "delete", startDate: start, endDate: end })
        );
      } else if (command.timeFrame) {
        const now = new Date();
        let start, end;

        switch (command.timeFrame) {
          case "today":
            start = new Date(now);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "yesterday":
            start = new Date(now);
            start.setUTCDate(start.getUTCDate() - 1);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(start);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisWeek":
            start = new Date(now);
            const dayOfWeek = start.getUTCDay();
            start.setUTCDate(start.getUTCDate() - dayOfWeek);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
            );
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "lastMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
            );
            end = new Date(
              Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                0,
                23,
                59,
                59,
                999
              )
            );
            break;
          case "thisYear":
            start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          default:
            start = null;
            end = null;
        }

        if (start && end) {
          await deleteTransactionsByDateRange(userId, start, end);
          const periodText =
            command.timeFrame === "today"
              ? "сегодня"
              : command.timeFrame === "yesterday"
              ? "вчера"
              : command.timeFrame === "thisWeek"
              ? "эту неделю"
              : command.timeFrame === "thisMonth"
              ? "этот месяц"
              : command.timeFrame === "lastMonth"
              ? "прошлый месяц"
              : command.timeFrame === "thisYear"
              ? "этот год"
              : "период";
          await ctx.reply(`Удалил транзакции за ${periodText}`);
          await saveConversationMessage(
            userId,
            "assistant",
            JSON.stringify({
              action: "delete",
              timeFrame: command.timeFrame,
              startDate: start,
              endDate: end,
            })
          );
        } else {
          await ctx.reply("Не удалось определить период для удаления");
        }
      } else {
        const lastTx = await getLastTransaction(userId);
        if (lastTx) {
          await deleteTransaction(lastTx.id, userId);
          await ctx.reply("Готово, удалил последнюю транзакцию");
          await saveConversationMessage(
            userId,
            "assistant",
            JSON.stringify({ action: "delete", transactionId: lastTx.id })
          );
        } else {
          await ctx.reply("Не нашёл последнюю транзакцию для удаления");
        }
      }
      break;

    case "correct":
    case "edit":
      let txToEdit = null;
      const recentTransactions = await getTransactions(userId, 10);

      if (command.transactionPosition && recentTransactions.length > 0) {
        const pos = command.transactionPosition - 1;
        if (pos >= 0 && pos < recentTransactions.length) {
          txToEdit = recentTransactions[pos];
        }
      } else if (command.transactionId) {
        txToEdit = await getTransactionById(command.transactionId, userId);
      } else if (command.searchDescription) {
        const found = await findTransactionsByDescription(
          userId,
          command.searchDescription,
          1
        );
        if (found.length > 0) {
          txToEdit = found[0];
        }
      } else {
        txToEdit = await getLastTransaction(userId);
      }

      if (txToEdit && command.amount && command.type) {
        const updated = await updateTransaction(
          txToEdit.id,
          userId,
          command.amount,
          command.type,
          command.description !== undefined
            ? command.description
            : txToEdit.description
        );
        if (updated) {
          const response = `✅ Исправлено: ${
            command.type === "spending" ? "Расход" : "Доход"
          }: ${command.amount}${
            command.description !== undefined
              ? ` - ${command.description}`
              : txToEdit.description
              ? ` - ${txToEdit.description}`
              : ""
          }`;
          await ctx.reply(response);
          await saveConversationMessage(
            userId,
            "assistant",
            JSON.stringify({ action: "edit", response })
          );
        } else {
          await ctx.reply("Ошибка при обновлении транзакции");
        }
      } else if (!txToEdit) {
        await ctx.reply("Транзакция не найдена");
      } else {
        await ctx.reply("Не удалось распознать новую сумму или тип");
      }
      break;

    case "list":
    case "query":
      let transactions = [];
      let dateRange = null;

      if (command.startDate && command.endDate) {
        const start = new Date(command.startDate);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(command.endDate);
        end.setUTCHours(23, 59, 59, 999);
        transactions = await getTransactionsByDateRange(userId, start, end);
        dateRange = { start, end };
      } else if (command.timeFrame) {
        const now = new Date();
        let start, end;

        switch (command.timeFrame) {
          case "today":
            start = new Date(now);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "yesterday":
            start = new Date(now);
            start.setUTCDate(start.getUTCDate() - 1);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(start);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisWeek":
            start = new Date(now);
            const dayOfWeek = start.getUTCDay();
            start.setUTCDate(start.getUTCDate() - dayOfWeek);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
            );
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "lastMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
            );
            end = new Date(
              Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                0,
                23,
                59,
                59,
                999
              )
            );
            break;
          case "thisYear":
            start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          default:
            start = null;
            end = null;
        }

        if (start && end) {
          transactions = await getTransactionsByDateRange(userId, start, end);
          dateRange = { start, end };
        }
      }

      if (transactions.length === 0 && !dateRange) {
        const limit = command.limit || 10;
        transactions = await getTransactions(userId, limit);
      }

      if (transactions.length === 0) {
        const periodText = dateRange ? ` за выбранный период` : "";
        await ctx.reply(`Пока нет транзакций${periodText}`);
        return;
      }

      const list = transactions
        .map(
          (t) =>
            `${t.type === "spending" ? "➖" : "➕"} ${t.amount}${
              t.description ? ` - ${t.description}` : ""
            } (${formatDateTime(t.created_at)})`
        )
        .join("\n");

      const periodText = dateRange
        ? ` за период с ${formatDate(dateRange.start)} по ${formatDate(
            dateRange.end
          )}`
        : "";

      const listResponse = `Вот ${transactions.length} транзакций${periodText}:\n\n${list}`;
      await ctx.reply(listResponse);
      await saveConversationMessage(userId, "assistant", listResponse);
      break;

    case "balance":
      let balance;
      let balanceDateRange = null;

      if (command.startDate && command.endDate) {
        const start = new Date(command.startDate);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(command.endDate);
        end.setUTCHours(23, 59, 59, 999);
        balance = await getBalanceByDateRange(userId, start, end);
        balanceDateRange = { start, end };
      } else if (command.timeFrame) {
        const now = new Date();
        let start, end;

        switch (command.timeFrame) {
          case "today":
            start = new Date(now);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "yesterday":
            start = new Date(now);
            start.setUTCDate(start.getUTCDate() - 1);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(start);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisWeek":
            start = new Date(now);
            const dayOfWeek = start.getUTCDay();
            start.setUTCDate(start.getUTCDate() - dayOfWeek);
            start.setUTCHours(0, 0, 0, 0);
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "thisMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
            );
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          case "lastMonth":
            start = new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
            );
            end = new Date(
              Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                0,
                23,
                59,
                59,
                999
              )
            );
            break;
          case "thisYear":
            start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
            end = new Date(now);
            end.setUTCHours(23, 59, 59, 999);
            break;
          default:
            start = null;
            end = null;
        }

        if (start && end) {
          balance = await getBalanceByDateRange(userId, start, end);
          balanceDateRange = { start, end };
        }
      }

      if (!balance) {
        balance = await getBalance(userId);
      }

      const balancePeriodText = balanceDateRange
        ? ` за период с ${formatDate(balanceDateRange.start)} по ${formatDate(
            balanceDateRange.end
          )}`
        : "";

      const balanceResponse = `💰 Твой баланс${balancePeriodText}: ${balance.balance.toFixed(
        2
      )}\n➕ Доходы: ${balance.earnings.toFixed(
        2
      )}\n➖ Расходы: ${balance.spendings.toFixed(2)}`;
      await ctx.reply(balanceResponse);
      await saveConversationMessage(userId, "assistant", balanceResponse);
      break;

    case "listUsers":
      const username = ctx.from?.username;
      if (isAdminByUsername(username)) {
        const users = await getAllUsers();
        if (users.length === 0) {
          await ctx.reply("Нет пользователей в списке");
        } else {
          const usersList = users
            .map((u) => `👤 ${u.username || `ID: ${u.user_id}`}`)
            .join("\n");
          await ctx.reply(`Список пользователей:\n\n${usersList}`);
          await saveConversationMessage(
            userId,
            "assistant",
            JSON.stringify({ action: "listUsers", count: users.length })
          );
        }
      } else {
        await ctx.reply("У вас нет прав для просмотра списка пользователей");
      }
      break;

    default:
      const unknownResponse = `Не совсем понял. Можешь повторить?`;
      await ctx.reply(unknownResponse);
      await saveConversationMessage(userId, "assistant", unknownResponse);
      break;
  }
}

function isAdminByUsername(username) {
  const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
  return ADMIN_USERNAME && username === ADMIN_USERNAME;
}

bot.on(message("voice"), async (ctx) => {
  if (
    !(await isUserAllowed(ctx.from.id)) &&
    !isAdminByUsername(ctx.from.username)
  ) {
    await ctx.reply("У вас нет доступа к этому боту");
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

    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: "whisper-1",
    });

    const text = transcription.text;
    const command = await parseVoiceCommand(text, ctx.from.id);
    command.text = text;

    await executeCommand(command, ctx.from.id, ctx);

    fs.unlinkSync(tempPath);
  } catch (error) {
    console.error(error);
    await ctx.reply("Ошибка при обработке голосового сообщения");
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
});

bot.command("add_user", async (ctx) => {
  if (!isAdminByUsername(ctx.from.username)) {
    await ctx.reply("У вас нет прав для добавления пользователей");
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
    await ctx.reply("ID пользователя должен быть числом");
    return;
  }

  try {
    await addUser(userId, username);
    await ctx.reply(`✅ Пользователь ${username || userId} добавлен`);
  } catch (error) {
    console.error(error);
    await ctx.reply("Ошибка при добавлении пользователя");
  }
});

bot.command("remove_user", async (ctx) => {
  if (!isAdminByUsername(ctx.from.username)) {
    await ctx.reply("У вас нет прав для удаления пользователей");
    return;
  }

  const args = ctx.message.text.split(" ").slice(1);
  if (args.length < 1) {
    await ctx.reply("Использование: /remove_user <user_id>");
    return;
  }

  const userId = parseInt(args[0]);

  if (isNaN(userId)) {
    await ctx.reply("ID пользователя должен быть числом");
    return;
  }

  try {
    const result = await removeUser(userId);
    if (result && result.length > 0) {
      await ctx.reply(`✅ Пользователь ${userId} удалён`);
    } else {
      await ctx.reply("Пользователь не найден или является админом");
    }
  } catch (error) {
    console.error(error);
    await ctx.reply("Ошибка при удалении пользователя");
  }
});

await initDb();
bot.launch();
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
