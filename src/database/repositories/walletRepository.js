import { db } from "../db.js";
import { logger } from "../../utils/logger.js";
import { getUsernameForLogging } from "../../utils/username.js";

export async function createWallet(
  userId,
  name,
  currency,
  initialBalance,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, name, currency, initialBalance },
    "DB: Creating wallet"
  );
  const result = await db
    .insertInto("wallets")
    .values({
      user_id: userId,
      name: name,
      currency: currency,
      initial_balance: initialBalance.toString(),
    })
    .returningAll()
    .executeTakeFirst();
  logger.info({ username, walletId: result?.id }, "DB: Wallet created");
  return result;
}

export async function getWallets(userId, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username }, "DB: Getting wallets");
  const result = await db
    .selectFrom("wallets")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "asc")
    .execute();
  logger.info({ username, count: result.length }, "DB: Wallets retrieved");
  return result;
}

export async function getWalletById(walletId, userId, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, walletId }, "DB: Getting wallet by ID");
  const result = await db
    .selectFrom("wallets")
    .selectAll()
    .where("id", "=", walletId)
    .where("user_id", "=", userId)
    .executeTakeFirst();
  logger.info(
    { username, walletId, found: !!result },
    "DB: Wallet by ID retrieved"
  );
  return result;
}

export async function updateWallet(
  walletId,
  userId,
  name,
  currency,
  initialBalance,
  telegramUsername = null
) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info(
    { username, walletId, name, currency, initialBalance },
    "DB: Updating wallet"
  );
  const result = await db
    .updateTable("wallets")
    .set({
      name: name,
      currency: currency,
      initial_balance: initialBalance.toString(),
    })
    .where("id", "=", walletId)
    .where("user_id", "=", userId)
    .returningAll()
    .executeTakeFirst();
  logger.info({ username, walletId }, "DB: Wallet updated");
  return result;
}

export async function deleteWallet(walletId, userId, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, walletId }, "DB: Deleting wallet");

  const wallet = await getWalletById(walletId, userId, telegramUsername);
  if (!wallet) {
    logger.warn(
      { username, walletId },
      "DB: Wallet not found or not owned by user"
    );
    return { deleted: 0, found: false };
  }

  const result = await db
    .deleteFrom("wallets")
    .where("id", "=", walletId)
    .where("user_id", "=", userId)
    .execute();

  const deletedCount = result.length;
  logger.info(
    { username, walletId, deleted: deletedCount },
    "DB: Wallet deleted"
  );
  return { deleted: deletedCount, found: true };
}

export async function getWalletByName(userId, name, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username, name }, "DB: Getting wallet by name");
  const result = await db
    .selectFrom("wallets")
    .selectAll()
    .where("user_id", "=", userId)
    .where("name", "=", name)
    .executeTakeFirst();
  logger.info(
    { username, name, found: !!result },
    "DB: Wallet by name retrieved"
  );
  return result;
}

export async function getDefaultWallet(userId, telegramUsername = null) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  logger.info({ username }, "DB: Getting default wallet");
  const result = await db
    .selectFrom("wallets")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "asc")
    .limit(1)
    .executeTakeFirst();
  logger.info({ username, found: !!result }, "DB: Default wallet retrieved");
  return result;
}
