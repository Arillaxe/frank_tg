import {
  saveTransaction,
  getTransactions,
  getTransactionsByDateRange,
  getBalance,
  getBalanceByDateRange,
  deleteTransaction,
  deleteTransactionsByDateRange,
  updateTransaction,
  getTransactionById,
  findTransactionsByDescription,
  getLastTransaction,
} from "../database/repositories/transactionRepository.js";
import { saveConversationMessage } from "../database/repositories/conversationRepository.js";
import { getDateRangeForTimeFrame, parseDateRange } from "../utils/dateUtils.js";
import { formatTransactionList, getPeriodText } from "../utils/formatters.js";
import { formatDate } from "../utils/dateUtils.js";
import { MESSAGES } from "../constants/messages.js";
import { TRANSACTION_TYPES } from "../constants/commands.js";
import { logger } from "../utils/logger.js";
import { getUsernameForLogging } from "../utils/username.js";

export async function addTransaction(userId, amount, type, description, ctx) {
  const username = await getUsernameForLogging(userId, ctx.from?.username);
  const transaction = await saveTransaction(
    userId,
    amount,
    type,
    description || null,
    ctx.from?.username
  );
  const response = MESSAGES.TRANSACTION_ADDED(type, amount, description);
  logger.info({ username, response }, "Sending transaction added response");
  await ctx.reply(response);
  await saveConversationMessage(
    userId,
    "assistant",
    JSON.stringify({ action: "add", response }),
    ctx.from?.username
  );
  return transaction;
}

export async function listTransactions(
  userId,
  command,
  ctx
) {
  let transactions = [];
  let dateRange = null;

  if (command.startDate && command.endDate) {
    dateRange = parseDateRange(command.startDate, command.endDate);
    if (dateRange) {
      transactions = await getTransactionsByDateRange(
        userId,
        dateRange.start,
        dateRange.end,
        ctx.from?.username
      );
    }
  } else if (command.timeFrame) {
    dateRange = getDateRangeForTimeFrame(command.timeFrame);
    if (dateRange) {
      transactions = await getTransactionsByDateRange(
        userId,
        dateRange.start,
        dateRange.end,
        ctx.from?.username
      );
    }
  }

  if (transactions.length === 0 && !dateRange) {
    const limit = command.limit || 10;
    transactions = await getTransactions(userId, limit, ctx.from?.username);
  }

  if (transactions.length === 0) {
    const periodText = dateRange ? ` за выбранный период` : "";
    await ctx.reply(MESSAGES.NO_TRANSACTIONS(periodText));
    return;
  }

  const list = formatTransactionList(transactions);
  const periodText = dateRange
    ? ` за период с ${formatDate(dateRange.start)} по ${formatDate(
        dateRange.end
      )}`
    : "";

  const username = await getUsernameForLogging(userId, ctx.from?.username);
  const listResponse = `Вот ${transactions.length} транзакций${periodText}:\n\n${list}`;
  logger.info({ username, count: transactions.length }, "Sending transactions list response");
  await ctx.reply(listResponse);
  await saveConversationMessage(userId, "assistant", listResponse, ctx.from?.username);
}

export async function getBalanceForUser(
  userId,
  command,
  ctx
) {
  let balance;
  let balanceDateRange = null;

  if (command.startDate && command.endDate) {
    balanceDateRange = parseDateRange(command.startDate, command.endDate);
    if (balanceDateRange) {
      balance = await getBalanceByDateRange(
        userId,
        balanceDateRange.start,
        balanceDateRange.end,
        ctx.from?.username
      );
    }
  } else if (command.timeFrame) {
    balanceDateRange = getDateRangeForTimeFrame(command.timeFrame);
    if (balanceDateRange) {
      balance = await getBalanceByDateRange(
        userId,
        balanceDateRange.start,
        balanceDateRange.end,
        ctx.from?.username
      );
    }
  }

  if (!balance) {
    balance = await getBalance(userId, ctx.from?.username);
  }

  const balancePeriodText = balanceDateRange
    ? ` за период с ${formatDate(balanceDateRange.start)} по ${formatDate(
        balanceDateRange.end
      )}`
    : "";

  const username = await getUsernameForLogging(userId, ctx.from?.username);
  const balanceResponse = MESSAGES.BALANCE(
    balance.balance,
    balance.earnings,
    balance.spendings,
    balancePeriodText
  );
  logger.info({ username, balance: balance.balance }, "Sending balance response");
  await ctx.reply(balanceResponse);
  await saveConversationMessage(userId, "assistant", balanceResponse, ctx.from?.username);
}

export async function deleteTransactions(
  userId,
  command,
  ctx
) {
  if (command.startDate && command.endDate) {
    const dateRange = parseDateRange(command.startDate, command.endDate);
    if (dateRange) {
      await deleteTransactionsByDateRange(
        userId,
        dateRange.start,
        dateRange.end,
        ctx.from?.username
      );
      await ctx.reply(
        `Удалил транзакции за период с ${formatDate(
          dateRange.start
        )} по ${formatDate(dateRange.end)}`
      );
      await saveConversationMessage(
        userId,
        "assistant",
        JSON.stringify({
          action: "delete",
          startDate: dateRange.start,
          endDate: dateRange.end,
        }),
        ctx.from?.username
      );
      return;
    }
  }

  if (command.timeFrame) {
    const dateRange = getDateRangeForTimeFrame(command.timeFrame);
    if (dateRange) {
      await deleteTransactionsByDateRange(
        userId,
        dateRange.start,
        dateRange.end,
        ctx.from?.username
      );
      const periodText = getPeriodText(command.timeFrame);
      await ctx.reply(`Удалил транзакции за ${periodText}`);
      await saveConversationMessage(
        userId,
        "assistant",
        JSON.stringify({
          action: "delete",
          timeFrame: command.timeFrame,
          startDate: dateRange.start,
          endDate: dateRange.end,
        }),
        ctx.from?.username
      );
      return;
    }
  }

  const lastTx = await getLastTransaction(userId);
  if (lastTx) {
    await deleteTransaction(lastTx.id, userId);
    await ctx.reply(MESSAGES.TRANSACTION_DELETED);
    await saveConversationMessage(
      userId,
      "assistant",
      JSON.stringify({ action: "delete", transactionId: lastTx.id }),
      ctx.from?.username
    );
  } else {
    await ctx.reply(MESSAGES.NO_LAST_TRANSACTION);
  }
}

export async function addTransactionData(userId, amount, type, description, telegramUsername, walletId = null) {
  const transaction = await saveTransaction(
    userId,
    amount,
    type,
    description || null,
    telegramUsername,
    walletId
  );
  return { transaction, success: true };
}

export async function listTransactionsData(userId, startDate, endDate, limit, telegramUsername, walletId = null) {
  let transactions = [];
  if (startDate && endDate) {
    transactions = await getTransactionsByDateRange(
      userId,
      startDate,
      endDate,
      telegramUsername,
      walletId
    );
  } else {
    transactions = await getTransactions(userId, limit || 10, telegramUsername, walletId);
  }
  return transactions;
}

export async function getBalanceData(userId, startDate, endDate, telegramUsername, walletId = null) {
  if (startDate && endDate) {
    return await getBalanceByDateRange(userId, startDate, endDate, telegramUsername, walletId);
  }
  return await getBalance(userId, telegramUsername, walletId);
}

export async function deleteTransactionsData(userId, startDate, endDate, telegramUsername, transactionId = null) {
  if (transactionId) {
    const result = await deleteTransaction(transactionId, userId, telegramUsername);
    return { deleted: result.length, transactionId };
  }
  if (startDate && endDate) {
    const result = await deleteTransactionsByDateRange(userId, startDate, endDate, telegramUsername);
    return { deleted: result.length, startDate, endDate };
  }
  const lastTx = await getLastTransaction(userId, telegramUsername);
  if (lastTx) {
    const result = await deleteTransaction(lastTx.id, userId, telegramUsername);
    return { deleted: result.length, transactionId: lastTx.id };
  }
  return { deleted: 0, message: "No transactions found" };
}

export async function editTransactionData(userId, transactionId, amount, type, description, telegramUsername) {
  const txToEdit = await getTransactionById(transactionId, userId, telegramUsername);
  if (!txToEdit) {
    return { error: "Transaction not found" };
  }
  const updated = await updateTransaction(
    transactionId,
    userId,
    amount,
    type,
    description !== undefined ? description : txToEdit.description,
    telegramUsername
  );
  if (updated) {
    return { transaction: updated, success: true };
  }
  return { error: "Failed to update transaction" };
}

export async function editTransaction(userId, command, ctx) {
  let txToEdit = null;
    const recentTransactions = await getTransactions(userId, 10, ctx.from?.username);

  if (command.transactionPosition && recentTransactions.length > 0) {
    const pos = command.transactionPosition - 1;
    if (pos >= 0 && pos < recentTransactions.length) {
      txToEdit = recentTransactions[pos];
    }
  } else if (command.transactionId) {
      txToEdit = await getTransactionById(command.transactionId, userId, ctx.from?.username);
  } else if (command.searchDescription) {
      const found = await findTransactionsByDescription(
        userId,
        command.searchDescription,
        1,
        ctx.from?.username
      );
    if (found.length > 0) {
      txToEdit = found[0];
    }
  } else {
      txToEdit = await getLastTransaction(userId, ctx.from?.username);
  }

  if (!txToEdit) {
    await ctx.reply(MESSAGES.TRANSACTION_NOT_FOUND);
    return;
  }

  if (!command.amount || !command.type) {
    await ctx.reply(MESSAGES.INVALID_AMOUNT);
    return;
  }

      const updated = await updateTransaction(
        txToEdit.id,
        userId,
        command.amount,
        command.type,
        command.description !== undefined
          ? command.description
          : txToEdit.description,
        ctx.from?.username
      );

  if (updated) {
    const response = MESSAGES.TRANSACTION_UPDATED(
      command.type,
      command.amount,
      command.description !== undefined
        ? command.description
        : txToEdit.description
    );
    await ctx.reply(response);
    await saveConversationMessage(
      userId,
      "assistant",
      JSON.stringify({ action: "edit", response }),
      ctx.from?.username
    );
  } else {
    await ctx.reply("Ошибка при обновлении транзакции");
  }
}

