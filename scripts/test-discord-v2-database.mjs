// Isolated PostgreSQL/PLpgSQL verification. No network database or production
// environment variables are read. Install PGlite outside the checkout, then:
// PGLITE_MODULE=/tmp/lookupdb-db-tests/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-discord-v2-database.mjs
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

if (!process.env.PGLITE_MODULE) throw new Error("Set PGLITE_MODULE to an installed @electric-sql/pglite module path.");
const { PGlite } = await import(process.env.PGLITE_MODULE);
const db = new PGlite();
const sql = async (path) => readFile(new URL(path, import.meta.url), "utf8");

try {
  // Only dependencies used by V2 are stubbed as schema. The daily refresh
  // function and all new RPCs are loaded from their real migration files.
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    INSERT INTO auth.users(id)
      SELECT ('00000000-0000-4000-8000-' || lpad(i::text,12,'0'))::uuid FROM generate_series(1,10) i;
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      credits integer NOT NULL DEFAULT 25,
      banned boolean NOT NULL DEFAULT false, daily_limit integer NOT NULL DEFAULT 25,
      plan text NOT NULL DEFAULT 'decouverte'
    );
    CREATE TABLE public.search_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      search_type text NOT NULL, query text NOT NULL, result_count integer NOT NULL DEFAULT 0,
      credits_used integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.member_integrations (
      user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE, discord_id text UNIQUE
    );
  `);
  await db.exec(await sql("../supabase/migrations/20260821103039_56287569-2e82-42ab-97ed-5089027a6262.sql"));
  await db.exec(await sql("../drizzle/migrations/0022_discord_v2.sql"));
  await db.exec(await sql("../src/lib/discord-v2.database.test.sql"));

  // Concurrent callers share the same database budget. PGlite queues its
  // PostgreSQL transactions; row locks in the RPC enforce this on Postgres too.
  await db.exec(`
    UPDATE discord_v2_settings SET enabled=true, price_credits=1, requests_per_minute=5;
    INSERT INTO profiles(id,credits,daily_limit)
      SELECT ('00000000-0000-4000-8000-' || lpad(i::text,12,'0'))::uuid, 100, 100 FROM generate_series(1,10) i;
    INSERT INTO member_integrations(user_id,discord_id)
      SELECT id,(100000000000000000::bigint + row_number() OVER (ORDER BY id))::text FROM profiles;
  `);
  const attempts = await Promise.allSettled(Array.from({ length: 10 }, (_, index) => db.query(
    "SELECT discord_v2_reserve($1::uuid, gen_random_uuid(), $2::text, 1, false)",
    [`00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`, String(100000000000000000n + BigInt(index + 1))],
  )));
  assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 5);
  const aggregate = await db.query("SELECT sum(credits)::integer AS credits FROM profiles");
  assert.equal(aggregate.rows[0].credits, 995);
  console.log("PASS: SQL credit, permission, authorization, idempotency, expiry, quota and shared-budget assertions.");
} finally {
  await db.close();
}
