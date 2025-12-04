import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import { config } from "../config/index.js";

const { Pool } = pg;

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

