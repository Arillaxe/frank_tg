import "dotenv/config";
import { Kysely, PostgresDialect, sql } from "kysely";
import pg from "pg";

const { Pool } = pg;

const DB_HOST = process.env.DB_HOST;
const DB_PORT = process.env.DB_PORT;
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
const DB_NAME = process.env.DB_NAME;

if (!DB_HOST || !DB_PORT || !DB_USER || !DB_PASSWORD || !DB_NAME) {
  console.error(
    "Missing required database environment variables: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME"
  );
  process.exit(1);
}

const dialect = new PostgresDialect({
  pool: new Pool({
    host: DB_HOST,
    port: parseInt(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
  }),
});

export const db = new Kysely({
  dialect,
});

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

export async function saveConversationMessage(userId, role, content) {
  return await db
    .insertInto("conversation_messages")
    .values({
      user_id: userId,
      role: role,
      content: content,
    })
    .returningAll()
    .executeTakeFirst();
}

export async function getConversationHistory(userId, limit = 20) {
  return await db
    .selectFrom("conversation_messages")
    .selectAll()
    .where("user_id", "=", userId)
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

export async function isUserAllowed(userId) {
  const user = await db
    .selectFrom("allowed_users")
    .selectAll()
    .where("user_id", "=", userId)
    .executeTakeFirst();
  return !!user;
}

export async function isAdmin(userId) {
  const user = await db
    .selectFrom("allowed_users")
    .selectAll()
    .where("user_id", "=", userId)
    .where("is_admin", "=", true)
    .executeTakeFirst();
  return !!user;
}

export async function addUser(userId, username) {
  return await db
    .insertInto("allowed_users")
    .values({
      user_id: userId,
      username: username || null,
      is_admin: false,
    })
    .onConflict((oc) =>
      oc.column("user_id").doUpdateSet({
        username: (eb) => eb.ref("excluded.username"),
      })
    )
    .returningAll()
    .executeTakeFirst();
}

export async function removeUser(userId) {
  const result = await db
    .deleteFrom("allowed_users")
    .where("user_id", "=", userId)
    .where("is_admin", "=", false)
    .execute();
  return result;
}

export async function getAllUsers() {
  return await db
    .selectFrom("allowed_users")
    .selectAll()
    .orderBy("created_at", "asc")
    .execute();
}

export async function initDb() {
  await db.schema
    .createTable("transactions")
    .ifNotExists()
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "bigint", (col) => col.notNull())
    .addColumn("amount", "numeric", (col) => col.notNull())
    .addColumn("type", "varchar(10)", (col) => col.notNull())
    .addColumn("description", "text")
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createTable("conversation_messages")
    .ifNotExists()
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "bigint", (col) => col.notNull())
    .addColumn("role", "varchar(20)", (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createTable("allowed_users")
    .ifNotExists()
    .addColumn("user_id", "bigint", (col) => col.primaryKey())
    .addColumn("username", "varchar(100)")
    .addColumn("is_admin", "boolean", (col) => col.defaultTo(false).notNull())
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createIndex("transactions_user_id_idx")
    .ifNotExists()
    .on("transactions")
    .column("user_id")
    .execute();

  await db.schema
    .createIndex("transactions_created_at_idx")
    .ifNotExists()
    .on("transactions")
    .column("created_at")
    .execute();

  await db.schema
    .createIndex("conversation_messages_user_id_idx")
    .ifNotExists()
    .on("conversation_messages")
    .column("user_id")
    .execute();

  await db.schema
    .createIndex("conversation_messages_created_at_idx")
    .ifNotExists()
    .on("conversation_messages")
    .column("created_at")
    .execute();

  // Admin will be added automatically when they first message the bot
}
