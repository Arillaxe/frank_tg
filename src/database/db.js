import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

logger.info({ 
  host: config.database.host, 
  port: config.database.port, 
  database: config.database.database,
  user: config.database.user 
}, "Initializing database connection pool");

const dialect = new PostgresDialect({
  pool: new Pool({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: config.database.database,
  }),
});

export const db = new Kysely({
  dialect,
});

logger.info("Database connection pool created");

