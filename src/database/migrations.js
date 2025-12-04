import { db } from "./db.js";
import { sql } from "kysely";
import { logger } from "../utils/logger.js";

export async function initDb() {
  logger.info("Creating transactions table...");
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
  logger.info("Transactions table ready");

  logger.info("Creating conversation_messages table...");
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
  logger.info("Conversation messages table ready");

  logger.info("Creating allowed_users table...");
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
  logger.info("Allowed users table ready");

  logger.info("Creating wallets table...");
  await db.schema
    .createTable("wallets")
    .ifNotExists()
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "bigint", (col) => col.notNull())
    .addColumn("name", "varchar(100)", (col) => col.notNull())
    .addColumn("currency", "varchar(10)", (col) => col.notNull())
    .addColumn("initial_balance", "numeric", (col) => col.defaultTo("0").notNull())
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();
  logger.info("Wallets table ready");

  logger.info("Adding wallet_id to transactions...");
  try {
    await db.schema
      .alterTable("transactions")
      .addColumn("wallet_id", "integer")
      .execute();
    logger.info("Wallet_id column added to transactions");
  } catch (error) {
    if (error.message && error.message.includes("already exists")) {
      logger.info("Wallet_id column already exists");
    } else {
      throw error;
    }
  }

  logger.info("Creating indexes...");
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

  await db.schema
    .createIndex("wallets_user_id_idx")
    .ifNotExists()
    .on("wallets")
    .column("user_id")
    .execute();

  await db.schema
    .createIndex("transactions_wallet_id_idx")
    .ifNotExists()
    .on("transactions")
    .column("wallet_id")
    .execute();

  logger.info("All indexes created");
}

