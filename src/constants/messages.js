export const MESSAGES = {
  ACCESS_DENIED: "У вас нет доступа к этому боту",
  ADMIN_REQUIRED: "У вас нет прав для выполнения этой операции",
  TRANSACTION_ADDED: (type, amount, description) =>
    `✅ Записал ${type === "spending" ? "расход" : "доход"}: ${amount}${description ? ` - ${description}` : ""}`,
  TRANSACTION_UPDATED: (type, amount, description) =>
    `✅ Исправлено: ${type === "spending" ? "Расход" : "Доход"}: ${amount}${description ? ` - ${description}` : ""}`,
  TRANSACTION_DELETED: "Готово, удалил последнюю транзакцию",
  TRANSACTION_NOT_FOUND: "Транзакция не найдена",
  NO_TRANSACTIONS: (period = "") => `Пока нет транзакций${period}`,
  NO_LAST_TRANSACTION: "Не нашёл последнюю транзакцию для удаления",
  BALANCE: (balance, earnings, spendings, period = "") =>
    `💰 Твой баланс${period}: ${balance.toFixed(2)}\n➕ Доходы: ${earnings.toFixed(2)}\n➖ Расходы: ${spendings.toFixed(2)}`,
  USER_ADDED: (username) => `✅ Пользователь ${username} добавлен`,
  USER_REMOVED: (userId) => `✅ Пользователь ${userId} удалён`,
  USER_NOT_FOUND: "Пользователь не найден или является админом",
  NO_USERS: "Нет пользователей в списке",
  VOICE_ERROR: "Ошибка при обработке голосового сообщения",
  UNKNOWN_COMMAND: "Не совсем понял. Можешь повторить?",
  INVALID_AMOUNT: "Не удалось распознать сумму или тип транзакции. Можешь повторить?",
  INVALID_USER_ID: "ID пользователя должен быть числом",
  PERIOD_DELETE_ERROR: "Не удалось определить период для удаления",
};

