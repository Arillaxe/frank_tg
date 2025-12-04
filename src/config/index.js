import "dotenv/config";

function getEnvVar(name, required = true) {
  const value = process.env[name];
  if (required && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  telegram: {
    botToken: getEnvVar("TG_KEY"),
  },
  openai: {
    apiKey: getEnvVar("OPENAI_KEY"),
    model: "gpt-4o-mini",
    whisperModel: "whisper-1",
  },
  database: {
    host: getEnvVar("DB_HOST"),
    port: parseInt(getEnvVar("DB_PORT")),
    user: getEnvVar("DB_USER"),
    password: getEnvVar("DB_PASSWORD"),
    database: getEnvVar("DB_NAME"),
  },
  admin: {
    username: getEnvVar("ADMIN_USERNAME", false),
  },
};

