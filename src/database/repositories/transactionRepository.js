import { db } from "../db.js";

export async function saveTransaction(userId, amount, type, description) {
  return await db
    .insertInto("transactions")
    .values({
      user_id: userId,
      amount: amount.toString(),
      type: type,
      description: description || null,
    })
    .returningAll()
    .executeTakeFirst();
}

export async function getTransactions(userId, limit = 10) {
  return await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
}

export async function getTransactionsByDateRange(userId, startDate, endDate) {
  return await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate)
    .orderBy("created_at", "desc")
    .execute();
}

export async function getTransactionById(transactionId, userId) {
  return await db
    .selectFrom("transactions")
    .selectAll()
    .where("id", "=", transactionId)
    .where("user_id", "=", userId)
    .executeTakeFirst();
}

export async function findTransactionsByDescription(
  userId,
  searchText,
  limit = 5
) {
  return await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .where("description", "ilike", `%${searchText}%`)
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
}

export async function getLastTransaction(userId) {
  return await db
    .selectFrom("transactions")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .limit(1)
    .executeTakeFirst();
}

export async function deleteTransaction(transactionId, userId) {
  return await db
    .deleteFrom("transactions")
    .where("id", "=", transactionId)
    .where("user_id", "=", userId)
    .execute();
}

export async function deleteTransactionsByDateRange(
  userId,
  startDate,
  endDate
) {
  return await db
    .deleteFrom("transactions")
    .where("user_id", "=", userId)
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate)
    .execute();
}

export async function updateTransaction(
  transactionId,
  userId,
  amount,
  type,
  description
) {
  return await db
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
}

export async function getBalance(userId) {
  const earningsResult = await db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "earning")
    .executeTakeFirst();

  const spendingsResult = await db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "spending")
    .executeTakeFirst();

  const earnings = parseFloat(earningsResult?.total || "0");
  const spendings = parseFloat(spendingsResult?.total || "0");
  return { earnings, spendings, balance: earnings - spendings };
}

export async function getBalanceByDateRange(userId, startDate, endDate) {
  const earningsResult = await db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "earning")
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate)
    .executeTakeFirst();

  const spendingsResult = await db
    .selectFrom("transactions")
    .select((eb) => eb.fn.sum("amount").as("total"))
    .where("user_id", "=", userId)
    .where("type", "=", "spending")
    .where("created_at", ">=", startDate)
    .where("created_at", "<=", endDate)
    .executeTakeFirst();

  const earnings = parseFloat(earningsResult?.total || "0");
  const spendings = parseFloat(spendingsResult?.total || "0");
  return { earnings, spendings, balance: earnings - spendings };
}

