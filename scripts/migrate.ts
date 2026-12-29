import { getMigrations } from "better-auth/db/migration";
import { authOptions } from "../lib/auth";
import { database } from "../lib/database";

async function migrate() {
  const pool = database();
  try {
    const plan = await getMigrations(authOptions());
    if (plan.schemaProblems.length)
      throw new Error(plan.schemaProblems.join("\n"));
    await plan.runMigrations();
    await pool.query(`
 CREATE TABLE IF NOT EXISTS journals (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
 );
 CREATE TABLE IF NOT EXISTS ai_usage (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  day_start date NOT NULL,
  daily_count integer NOT NULL,
  minute_start timestamptz NOT NULL,
  minute_count integer NOT NULL
 );
 `);
    console.log("Afterword database ready.");
  } finally {
    await pool.end();
  }
}
migrate().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
