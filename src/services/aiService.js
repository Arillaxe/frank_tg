import OpenAI from "openai";
import { config } from "../config/index.js";
import {
  getLastTransaction,
  getTransactions,
} from "../database/repositories/transactionRepository.js";
import { getConversationHistory, saveConversationMessage } from "../database/repositories/conversationRepository.js";
import { getDefaultWallet } from "../database/repositories/walletRepository.js";
import { executeCommandFunction } from "./commandExecutor.js";

const openai = new OpenAI({ apiKey: config.openai.apiKey });

const SYSTEM_MESSAGE_PLAN = `You are a friendly financial assistant bot. You help users track their spending and earnings through natural conversation.

You have access to the following functions:
- addTransaction(amount, type, description, walletId?) - Record a transaction (type: "spending" or "earning")
- listTransactions(timeFrame?, startDate?, endDate?, limit?, walletId?) - Get list of transactions
- getBalance(timeFrame?, startDate?, endDate?, walletId?) - Get balance information (includes initial_balance for wallet)
- deleteTransaction(timeFrame?, startDate?, endDate?, transactionId?) - Delete transactions
- editTransaction(transactionId, amount, type, description) - Edit a transaction
- createWallet(name, currency, initialBalance?) - Create a new wallet with optional initial balance
- listWallets() - List all user's wallets
- getWallet(walletId) - Get wallet details
- updateWallet(walletId, name, currency, initialBalance) - Update wallet
- deleteWallet(walletId) - Delete a wallet
- getDefaultWallet() - Get user's default (first) wallet
- listUsers() - List allowed users (admin only)

When user speaks, decide which functions to call. You can call multiple functions if needed.
For time frames use: "today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear"
For dates use ISO format: "YYYY-MM-DD"
If user doesn't specify wallet, use default wallet or ask which wallet to use.

Current context: {contextInfo}`;

const SYSTEM_MESSAGE_RESPONSE = `You are a friendly financial assistant bot. You just executed some functions and got results.

Based on the function results, provide a natural, conversational response to the user in Russian.
Be friendly, helpful, and concise.`;

function buildContextInfo(lastTransaction, recentTransactions) {
  let contextInfo = "";
  if (lastTransaction) {
    contextInfo += `Last saved transaction: ${lastTransaction.type} ${
      lastTransaction.amount
    }${
      lastTransaction.description ? ` - ${lastTransaction.description}` : ""
    } (ID: ${lastTransaction.id})\n`;
  }
  if (recentTransactions.length > 0) {
    contextInfo += `Recent transactions:\n${recentTransactions
      .slice(0, 5)
      .map(
        (t, i) =>
          `${i + 1}. ${t.type} ${t.amount}${
            t.description ? ` - ${t.description}` : ""
          } (ID: ${t.id})`
      )
      .join("\n")}`;
  }
  if (!contextInfo) {
    contextInfo = "No recent transactions";
  }
  return contextInfo;
}

const FUNCTIONS = [
  {
    type: "function",
    function: {
      name: "addTransaction",
      description: "Record a new transaction (spending or earning)",
      parameters: {
        type: "object",
        properties: {
          amount: { type: "number", description: "Transaction amount" },
          type: { type: "string", enum: ["spending", "earning"], description: "Transaction type" },
          description: { type: "string", description: "Optional description" },
          walletId: { type: "number", description: "Optional wallet ID. If not provided, uses default wallet" },
        },
        required: ["amount", "type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "listTransactions",
      description: "Get list of transactions, optionally filtered by time period",
      parameters: {
        type: "object",
        properties: {
          timeFrame: { type: "string", enum: ["today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear"], description: "Time frame filter" },
          startDate: { type: "string", description: "Start date in ISO format (YYYY-MM-DD)" },
          endDate: { type: "string", description: "End date in ISO format (YYYY-MM-DD)" },
          limit: { type: "number", description: "Maximum number of transactions to return (default: 10)" },
          walletId: { type: "number", description: "Optional wallet ID to filter transactions" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getBalance",
      description: "Get balance information, optionally filtered by time period. For wallets, includes initial_balance in the result",
      parameters: {
        type: "object",
        properties: {
          timeFrame: { type: "string", enum: ["today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear"], description: "Time frame filter" },
          startDate: { type: "string", description: "Start date in ISO format (YYYY-MM-DD)" },
          endDate: { type: "string", description: "End date in ISO format (YYYY-MM-DD)" },
          walletId: { type: "number", description: "Optional wallet ID. If provided, balance includes initial_balance" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "deleteTransaction",
      description: "Delete transactions by time period or specific transaction ID",
      parameters: {
        type: "object",
        properties: {
          timeFrame: { type: "string", enum: ["today", "yesterday", "thisWeek", "thisMonth", "lastMonth", "thisYear"], description: "Time frame filter" },
          startDate: { type: "string", description: "Start date in ISO format (YYYY-MM-DD)" },
          endDate: { type: "string", description: "End date in ISO format (YYYY-MM-DD)" },
          transactionId: { type: "number", description: "Specific transaction ID to delete" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "editTransaction",
      description: "Edit an existing transaction",
      parameters: {
        type: "object",
        properties: {
          transactionId: { type: "number", description: "Transaction ID to edit" },
          amount: { type: "number", description: "New amount" },
          type: { type: "string", enum: ["spending", "earning"], description: "New transaction type" },
          description: { type: "string", description: "New description" },
        },
        required: ["transactionId", "amount", "type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "createWallet",
      description: "Create a new wallet with name, currency, and optional initial balance",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Wallet name" },
          currency: { type: "string", description: "Currency code (e.g., USD, EUR, RUB)" },
          initialBalance: { type: "number", description: "Initial balance (default: 0)" },
        },
        required: ["name", "currency"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "listWallets",
      description: "List all user's wallets",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getWallet",
      description: "Get wallet details by ID",
      parameters: {
        type: "object",
        properties: {
          walletId: { type: "number", description: "Wallet ID" },
        },
        required: ["walletId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "updateWallet",
      description: "Update wallet name, currency, or initial balance",
      parameters: {
        type: "object",
        properties: {
          walletId: { type: "number", description: "Wallet ID" },
          name: { type: "string", description: "New wallet name" },
          currency: { type: "string", description: "New currency code" },
          initialBalance: { type: "number", description: "New initial balance" },
        },
        required: ["walletId", "name", "currency", "initialBalance"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "deleteWallet",
      description: "Delete a wallet",
      parameters: {
        type: "object",
        properties: {
          walletId: { type: "number", description: "Wallet ID" },
        },
        required: ["walletId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getDefaultWallet",
      description: "Get user's default (first created) wallet",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "listUsers",
      description: "List all allowed users (admin only)",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
];

export async function transcribeAudio(audioFile) {
  const transcription = await openai.audio.transcriptions.create({
    file: audioFile,
    model: config.openai.whisperModel,
  });
  return transcription.text;
}

export async function planAndExecuteCommands(text, userId, telegramUsername) {
  const lastTransaction = await getLastTransaction(userId, telegramUsername);
  const recentTransactions = await getTransactions(userId, 5, telegramUsername);
  const conversationMessages = await getConversationHistory(userId, 20, telegramUsername);
  const conversationHistory = conversationMessages
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));

  const contextInfo = buildContextInfo(lastTransaction, recentTransactions);
  const systemMessage = SYSTEM_MESSAGE_PLAN.replace("{contextInfo}", contextInfo);

  const messages = [
    { role: "system", content: systemMessage },
    ...conversationHistory.slice(-10),
    { role: "user", content: text },
  ];

  await saveConversationMessage(userId, "user", text, telegramUsername);

  const completion = await openai.chat.completions.create({
    model: config.openai.model,
    messages: messages,
    tools: FUNCTIONS,
    tool_choice: "auto",
  });

  const message = completion.choices[0].message;
  const toolCalls = message.tool_calls || [];

  if (toolCalls.length === 0) {
    const response = message.content || "Чем могу помочь?";
    await saveConversationMessage(userId, "assistant", response, telegramUsername);
    return { response, functionResults: [] };
  }

  const functionResults = [];
  for (const toolCall of toolCalls) {
    const functionName = toolCall.function.name;
    const args = JSON.parse(toolCall.function.arguments);
    
    const result = await executeCommandFunction(functionName, args, userId, telegramUsername);
    functionResults.push({
      function: functionName,
      arguments: args,
      result: result,
    });
  }

  const responseMessages = [
    { role: "system", content: SYSTEM_MESSAGE_RESPONSE },
    ...conversationHistory.slice(-10),
    { role: "user", content: text },
    message,
    ...toolCalls.map((tc, idx) => ({
      role: "tool",
      tool_call_id: tc.id,
      content: JSON.stringify(functionResults[idx].result),
    })),
  ];

  const responseCompletion = await openai.chat.completions.create({
    model: config.openai.model,
    messages: responseMessages,
  });

  const finalResponse = responseCompletion.choices[0].message.content;
  await saveConversationMessage(userId, "assistant", finalResponse, telegramUsername);

  return { response: finalResponse, functionResults };
}
