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

export async function addTransaction(userId, amount, type, description, ctx) {
  const transaction = await saveTransaction(
    userId,
    amount,
    type,
    description || null
  );
  const response = MESSAGES.TRANSACTION_ADDED(type, amount, description);
  await ctx.reply(response);
  await saveConversationMessage(
    userId,
    "assistant",
    JSON.stringify({ action: "add", response })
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
        dateRange.end
      );
    }
  } else if (command.timeFrame) {
    dateRange = getDateRangeForTimeFrame(command.timeFrame);
    if (dateRange) {
      transactions = await getTransactionsByDateRange(
        userId,
        dateRange.start,
        dateRange.end
      );
    }
  }

  if (transactions.length === 0 && !dateRange) {
    const limit = command.limit || 10;
    transactions = await getTransactions(userId, limit);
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

  const listResponse = `Вот ${transactions.length} транзакций${periodText}:\n\n${list}`;
  await ctx.reply(listResponse);
  await saveConversationMessage(userId, "assistant", listResponse);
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
        balanceDateRange.end
      );
    }
  } else if (command.timeFrame) {
    balanceDateRange = getDateRangeForTimeFrame(command.timeFrame);
    if (balanceDateRange) {
      balance = await getBalanceByDateRange(
        userId,
        balanceDateRange.start,
        balanceDateRange.end
      );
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

  const balanceResponse = MESSAGES.BALANCE(
    balance.balance,
    balance.earnings,
    balance.spendings,
    balancePeriodText
  );
  await ctx.reply(balanceResponse);
  await saveConversationMessage(userId, "assistant", balanceResponse);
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
        dateRange.end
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
        })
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
        dateRange.end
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
        })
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
      JSON.stringify({ action: "delete", transactionId: lastTx.id })
    );
  } else {
    await ctx.reply(MESSAGES.NO_LAST_TRANSACTION);
  }
}

export async function editTransaction(userId, command, ctx) {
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
      : txToEdit.description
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
      JSON.stringify({ action: "edit", response })
    );
  } else {
    await ctx.reply("Ошибка при обновлении транзакции");
  }
}

