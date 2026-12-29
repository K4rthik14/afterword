import { Pool } from "pg";

const state = globalThis as typeof globalThis & { afterwordPool?: Pool };
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  if (!state.afterwordPool) {
    state.afterwordPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 4,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 7000,
      statement_timeout: 10000,
    });
    state.afterwordPool.on("error", () =>
      console.error("Afterword lost a database connection."),
    );
  }
  return state.afterwordPool;
}
