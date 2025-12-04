import { TRANSACTION_TYPES } from "../constants/commands.js";
import { formatDateTime } from "./dateUtils.js";

export function formatTransaction(transaction) {
  return `${transaction.type === TRANSACTION_TYPES.SPENDING ? "➖" : "➕"} ${
    transaction.amount
  }${
    transaction.description ? ` - ${transaction.description}` : ""
  } (${formatDateTime(transaction.created_at)})`;
}

export function formatTransactionList(transactions) {
  return transactions.map(formatTransaction).join("\n");
}

export function formatUserList(users) {
  return users.map((u) => `👤 ${u.username || `ID: ${u.user_id}`}`).join("\n");
}

export function getPeriodText(timeFrame) {
  const periodMap = {
    today: "сегодня",
    yesterday: "вчера",
    thisWeek: "эту неделю",
    thisMonth: "этот месяц",
    lastMonth: "прошлый месяц",
    thisYear: "этот год",
  };
  return periodMap[timeFrame] || "период";
}
