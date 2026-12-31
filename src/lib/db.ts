import "server-only";

/**
 * Tiny database layer.
 * - Production (Vercel): set DATABASE_URL to a Postgres database (Neon, Supabase…).
 * - Local development: with no DATABASE_URL, an embedded Postgres (PGlite) is
 *   stored in ./.data so you can run the app without any setup.
 */

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  business_name   TEXT NOT NULL DEFAULT '',
  address         TEXT NOT NULL DEFAULT '',
  gstin           TEXT NOT NULL DEFAULT '',
  upi_id          TEXT NOT NULL DEFAULT '',
  bank_details    TEXT NOT NULL DEFAULT '',
  invoice_prefix  TEXT NOT NULL DEFAULT 'INV-',
  next_invoice_seq INTEGER NOT NULL DEFAULT 1,
  default_tax     DOUBLE PRECISION NOT NULL DEFAULT 18,
  default_due_days INTEGER NOT NULL DEFAULT 15,
  mcp_token       TEXT NOT NULL UNIQUE,
  last_mcp_call_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoices (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number          TEXT NOT NULL,
  public_id       TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL DEFAULT 'draft',
  client_name     TEXT NOT NULL DEFAULT '',
  client_email    TEXT NOT NULL DEFAULT '',
  client_address  TEXT NOT NULL DEFAULT '',
  client_gstin    TEXT NOT NULL DEFAULT '',
  issue_date      TEXT NOT NULL,
  due_date        TEXT NOT NULL,
  tax_percent     DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount        DOUBLE PRECISION NOT NULL DEFAULT 0,
  notes           TEXT NOT NULL DEFAULT '',
  created_via     TEXT NOT NULL DEFAULT 'manual',
  sent_at         TIMESTAMPTZ,
  viewed_at       TIMESTAMPTZ,
  client_paid_at  TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoices_user_idx ON invoices(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS line_items (
  id          TEXT PRIMARY KEY,
  invoice_id  TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  quantity    DOUBLE PRECISION NOT NULL DEFAULT 1,
  rate        DOUBLE PRECISION NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS line_items_invoice_idx ON line_items(invoice_id, position);

CREATE TABLE IF NOT EXISTS invoice_events (
  id          TEXT PRIMARY KEY,
  invoice_id  TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  detail      TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_events_invoice_idx ON invoice_events(invoice_id, created_at);
`;

type DbState = { run: Runner; ready: Promise<void> };
const g = globalThis as unknown as { __billoraDb?: DbState };

async function createRunner(): Promise<Runner> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
    });
    return async (text, params = []) => (await pool.query(text, params)).rows as Row[];
  }
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_DB) {
    throw new Error("DATABASE_URL is not set. Add your Postgres connection string in your host's environment variables.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  mkdirSync("./.data", { recursive: true });
  const db = new PGlite("./.data/pglite");
  return async (text, params = []) => (await db.query(text, params)).rows as Row[];
}

function state(): DbState {
  if (!g.__billoraDb) {
    let run: Runner | null = null;
    const ready = (async () => {
      run = await createRunner();
      // Split on semicolons: pg's extended protocol only takes one statement per query.
      for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) {
        await run(stmt);
      }
    })();
    // If setup fails (e.g. database unreachable), try again on the next request.
    ready.catch(() => {
      g.__billoraDb = undefined;
    });
    g.__billoraDb = {
      ready,
      run: async (text, params) => {
        await ready;
        return run!(text, params);
      },
    };
  }
  return g.__billoraDb;
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await state().run(text, params)) as T[];
}

export async function queryOne<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export function newId(prefix = ""): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return prefix + out;
}
