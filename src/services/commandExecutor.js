import {
  addTransactionData,
  listTransactionsData,
  getBalanceData,
  deleteTransactionsData,
  editTransactionData,
} from "./transactionService.js";
import { listUsersData } from "./userService.js";
import {
  createWalletData,
  listWalletsData,
  getWalletData,
  updateWalletData,
  deleteWalletData,
  getDefaultWalletData,
} from "./walletService.js";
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
          telegramUsername,
          args.walletId || null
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
              null,
              telegramUsername,
              args.walletId || null
            );
          }
        } else if (args.timeFrame) {
          const dateRange = getDateRangeForTimeFrame(args.timeFrame);
          if (dateRange) {
            transactions = await listTransactionsData(
              userId,
              dateRange.start,
              dateRange.end,
              null,
              telegramUsername,
              args.walletId || null
            );
          }
        } else {
          transactions = await listTransactionsData(
            userId,
            null,
            null,
            args.limit || 10,
            telegramUsername,
            args.walletId || null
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
              telegramUsername,
              args.walletId || null
            );
          }
        } else if (args.timeFrame) {
          const dateRange = getDateRangeForTimeFrame(args.timeFrame);
          if (dateRange) {
            balance = await getBalanceData(
              userId,
              dateRange.start,
              dateRange.end,
              telegramUsername,
              args.walletId || null
            );
          }
        } else {
          balance = await getBalanceData(userId, null, null, telegramUsername, args.walletId || null);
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

      case "createWallet":
        return await createWalletData(
          userId,
          args.name,
          args.currency,
          args.initialBalance || 0,
          telegramUsername
        );

      case "listWallets":
        return await listWalletsData(userId, telegramUsername);

      case "getWallet":
        return await getWalletData(args.walletId, userId, telegramUsername);

      case "updateWallet":
        return await updateWalletData(
          args.walletId,
          userId,
          args.name,
          args.currency,
          args.initialBalance,
          telegramUsername
        );

      case "deleteWallet":
        return await deleteWalletData(args.walletId, userId, telegramUsername);

      case "getDefaultWallet":
        return await getDefaultWalletData(userId, telegramUsername);

      default:
        return { error: `Unknown function: ${functionName}` };
    }
  } catch (error) {
    logger.error({ username: telegramUsername, function: functionName, error: error.message }, "Function execution error");
    return { error: error.message };
  }
}

