import { db } from "../db.js";
import { logger } from "../../utils/logger.js";
import { getUsernameForLogging } from "../../utils/username.js";

export async function saveTransaction(
  userId,
  amount,
  type,
  description,
  telegramUsername = null,
  walletId = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, amount, type, description, walletId },
    "DB: Saving transaction"
  );
  const result = await db
    .insertInto("transactions")
    .values({
      user_id: userId,
      amount: amount.toString(),
      type: type,
      description: description || null,
      wallet_id: walletId || null,
    })
    .returningAll()
    .executeTakeFirst();
  logger.info({ username, transactionId: result?.id }, "DB: Transaction saved");
  return result;
}

export async function getTransactions(
  userId,
  limit = 10,
  telegramUsername = null,
  walletId = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, limit, walletId }, "DB: Getting transactions");
  let query = db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId);
  
  if (walletId) {
    query = query.where("wallet_id", "=", walletId);
  }
  
  const result = await query
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
  logger.info({ username, count: result.length }, "DB: Transactions retrieved");
  return result;
}

export async function getTransactionsByDateRange(
  userId,
  startDate,
  endDate,
  telegramUsername = null,
  walletId = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, startDate, endDate, walletId },
    "DB: Getting transactions by date range"
  );
  let query = db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate);
  
  if (walletId) {
    query = query.where("wallet_id", "=", walletId);
  }
  
  const result = await query
    .orderBy("created_at", "desc")
    .execute();
  logger.info(
    { username, count: result.length },
    "DB: Transactions by date range retrieved"
  );
  return result;
}

export async function getTransactionById(
  transactionId,
  userId,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, transactionId }, "DB: Getting transaction by ID");
  const result = await db
    .selectFrom("transactions")
    .selectAll()
    .where("id", "=", transactionId)
    .where("user_id", "=", userId)
    .executeTakeFirst();
  logger.info(
    { username, transactionId, found: !!result },
    "DB: Transaction by ID retrieved"
  );
  return result;
}

export async function findTransactionsByDescription(
  userId,
  searchText,
  limit = 5,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, searchText, limit },
    "DB: Finding transactions by description"
  );
  const result = await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .where("description", "ilike", `%${searchText}%`)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
  logger.info(
    { username, count: result.length },
    "DB: Transactions by description found"
  );
  return result;
}

export async function getLastTransaction(userId, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username }, "DB: Getting last transaction");
  const result = await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(1)
    .executeTakeFirst();
  logger.info({ username, found: !!result }, "DB: Last transaction retrieved");
  return result;
}

export async function deleteTransaction(
  transactionId,
  userId,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, transactionId }, "DB: Deleting transaction");
  const result = await db
    .deleteFrom("transactions")
    .where("id", "=", transactionId)
    .where("user_id", "=", userId)
    .execute();
  logger.info(
    { username, transactionId, deleted: result.length },
    "DB: Transaction deleted"
  );
  return result;
}

export async function deleteTransactionsByDateRange(
  userId,
  startDate,
  endDate,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, startDate, endDate },
    "DB: Deleting transactions by date range"
  );
  const result = await db
    .deleteFrom("transactions")
    .where("user_id", "=", userId)
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate)
    .execute();
  logger.info(
    { username, deleted: result.length },
    "DB: Transactions deleted by date range"
  );
  return result;
}

export async function updateTransaction(
  transactionId,
  userId,
  amount,
  type,
  description,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, transactionId, amount, type },
    "DB: Updating transaction"
  );
  const result = await db
    .updateTable("transactions")
    .set({
      amount: amount.toString(),
      type: type,
      description: description || null,
    })
    .where("id", "=", transactionId)
    .where("user_id", "=", userId)
    .returningAll()
    .executeTakeFirst();
  logger.info({ username, transactionId }, "DB: Transaction updated");
  return result;
}

export async function getBalance(userId, telegramUsername = null, walletId = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, walletId }, "DB: Getting balance");
  
  let earningsQuery = db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "earning");
  
  let spendingsQuery = db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "spending");
  
  if (walletId) {
    earningsQuery = earningsQuery.where("wallet_id", "=", walletId);
    spendingsQuery = spendingsQuery.where("wallet_id", "=", walletId);
  }
  
  const earningsResult = await earningsQuery.executeTakeFirst();
  const spendingsResult = await spendingsQuery.executeTakeFirst();

  const earnings = parseFloat(earningsResult?.total || "0");
  const spendings = parseFloat(spendingsResult?.total || "0");
  
  let initialBalance = 0;
  if (walletId) {
    const wallet = await db
      .selectFrom("wallets")
      .select("initial_balance")
      .where("id", "=", walletId)
      .where("user_id", "=", userId)
      .executeTakeFirst();
    initialBalance = parseFloat(wallet?.initial_balance || "0");
  }
  
  const balance = { 
    earnings, 
    spendings, 
    balance: initialBalance + earnings - spendings,
    initialBalance 
  };
  logger.info({ username, ...balance }, "DB: Balance retrieved");
  return balance;
}

export async function getBalanceByDateRange(
  userId,
  startDate,
  endDate,
  telegramUsername = null,
  walletId = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, startDate, endDate, walletId },
    "DB: Getting balance by date range"
  );
  
  let earningsQuery = db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "earning")
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate);
  
  let spendingsQuery = db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "spending")
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate);
  
  if (walletId) {
    earningsQuery = earningsQuery.where("wallet_id", "=", walletId);
    spendingsQuery = spendingsQuery.where("wallet_id", "=", walletId);
  }
  
  const earningsResult = await earningsQuery.executeTakeFirst();
  const spendingsResult = await spendingsQuery.executeTakeFirst();

  const earnings = parseFloat(earningsResult?.total || "0");
  const spendings = parseFloat(spendingsResult?.total || "0");
  const balance = { earnings, spendings, balance: earnings - spendings };
  logger.info({ username, ...balance }, "DB: Balance by date range retrieved");
  return balance;
}
