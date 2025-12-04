import { db } from "./db.js";
import { sql } from "kysely";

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
}

