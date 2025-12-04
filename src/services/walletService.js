import {
  createWallet,
  getWallets,
  getWalletById,
  getWalletByName,
  updateWallet,
  deleteWallet,
  getDefaultWallet,
} from "../database/repositories/walletRepository.js";
import { logger } from "../utils/logger.js";
import { getUsernameForLogging } from "../utils/username.js";

export async function createWalletData(userId, name, currency, initialBalance, telegramUsername) {
  const username = await getUsernameForLogging(userId, telegramUsername);
  const wallet = await createWallet(userId, name, currency, initialBalance || 0, telegramUsername);
  return { wallet, success: true };
}

export async function listWalletsData(userId, telegramUsername) {
  const wallets = await getWallets(userId, telegramUsername);
  return { wallets, count: wallets.length };
}

export async function getWalletData(walletId, userId, telegramUsername) {
  const wallet = await getWalletById(walletId, userId, telegramUsername);
  if (!wallet) {
    return { error: "Wallet not found" };
  }
  return { wallet };
}

export async function updateWalletData(walletId, userId, name, currency, initialBalance, telegramUsername) {
  const wallet = await updateWallet(walletId, userId, name, currency, initialBalance, telegramUsername);
  if (wallet) {
    return { wallet, success: true };
  }
  return { error: "Failed to update wallet" };
}

export async function deleteWalletData(walletIdOrName, userId, telegramUsername) {
  let walletId = walletIdOrName;
  
  if (typeof walletIdOrName === "string" || isNaN(walletIdOrName)) {
    const wallet = await getWalletByName(userId, walletIdOrName, telegramUsername);
    if (!wallet) {
      return { error: `Wallet "${walletIdOrName}" not found`, deleted: 0, success: false };
    }
    walletId = wallet.id;
  }
  
  const result = await deleteWallet(walletId, userId, telegramUsername);
  if (result.found === false) {
    return { error: "Wallet not found or you don't have permission to delete it", deleted: 0, success: false };
  }
  return { deleted: result.deleted, success: result.deleted > 0 };
}

export async function getDefaultWalletData(userId, telegramUsername) {
  const wallet = await getDefaultWallet(userId, telegramUsername);
  return { wallet };
}

