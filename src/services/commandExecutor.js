import {
  addTransactionData,
  listTransactionsData,
  getBalanceData,
  deleteTransactionsData,
  editTransactionData,
} from "./transactionService.js";
import { listUsersData } from "./userService.js";
import { getDateRangeForTimeFrame, parseDateRange } from "../utils/dateUtils.js";
import { logger } from "../utils/logger.js";

export async function executeCommandFunction(functionName, args, userId, telegramUsername) {
  logger.info({ username: telegramUsername, function: functionName, args }, "Executing function");

  try {
    switch (functionName) {
      case "addTransaction":
        return await addTransactionData(
          userId,
          args.amount,
          args.type,
          args.description,
          telegramUsername
        );

      case "listTransactions":
        let transactions = [];
        if (args.startDate && args.endDate) {
          const dateRange = parseDateRange(args.startDate, args.endDate);
          if (dateRange) {
            transactions = await listTransactionsData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else if (args.timeFrame) {
          const dateRange = getDateRangeForTimeFrame(args.timeFrame);
          if (dateRange) {
            transactions = await listTransactionsData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else {
          transactions = await listTransactionsData(
            userId,
            null,
            null,
            args.limit || 10,
            telegramUsername
          );
        }
        return { transactions, count: transactions.length };

      case "getBalance":
        let balance;
        if (args.startDate && args.endDate) {
          const dateRange = parseDateRange(args.startDate, args.endDate);
          if (dateRange) {
            balance = await getBalanceData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else if (args.timeFrame) {
          const dateRange = getDateRangeForTimeFrame(args.timeFrame);
          if (dateRange) {
            balance = await getBalanceData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else {
          balance = await getBalanceData(userId, null, null, telegramUsername);
        }
        return balance;

      case "deleteTransaction":
        if (args.transactionId) {
          return await deleteTransactionsData(
            userId,
            null,
            null,
            telegramUsername,
            args.transactionId
          );
        } else if (args.startDate && args.endDate) {
          const dateRange = parseDateRange(args.startDate, args.endDate);
          if (dateRange) {
            return await deleteTransactionsData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else if (args.timeFrame) {
          const dateRange = getDateRangeForTimeFrame(args.timeFrame);
          if (dateRange) {
            return await deleteTransactionsData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername
            );
          }
        } else {
          return await deleteTransactionsData(userId, null, null, telegramUsername);
        }
        return { deleted: 0, message: "No transactions deleted" };

      case "editTransaction":
        return await editTransactionData(
          userId,
          args.transactionId,
          args.amount,
          args.type,
          args.description,
          telegramUsername
        );

      case "listUsers":
        return await listUsersData(userId, telegramUsername);

      default:
        return { error: `Unknown function: ${functionName}` };
    }
  } catch (error) {
    logger.error({ username: telegramUsername, function: functionName, error: error.message }, "Function execution error");
    return { error: error.message };
  }
}

