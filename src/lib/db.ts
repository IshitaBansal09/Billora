import "server-only";
import { MongoClient, type Collection, type Db } from "mongodb";

/**
 * MongoDB connection (MongoDB Atlas in production).
 * Set MONGODB_URI, and optionally MONGODB_DB (defaults to "billora").
 * The client is cached on globalThis so serverless functions and dev reloads reuse one connection.
 */

export type UserDoc = {
  _id: string;
  email: string;
  password_hash: string;
  business_name: string;
  address: string;
  gstin: string;
  upi_id: string;
  bank_details: string;
  invoice_prefix: string;
  next_invoice_seq: number;
  default_tax: number;
  default_due_days: number;
  mcp_token: string;
  last_mcp_call_at: Date | null;
  created_at: Date;
};

export type LineItemDoc = { description: string; quantity: number; rate: number };
export type EventDoc = { id: string; kind: string; detail: string; created_at: Date };

export type InvoiceDoc = {
  _id: string;
  user_id: string;
  number: string;
  public_id: string;
  status: "draft" | "sent" | "viewed" | "paid";
  client_name: string;
  client_email: string;
  client_address: string;
  client_gstin: string;
  issue_date: string; // YYYY-MM-DD, kept as text so it never shifts across time zones
  due_date: string;
  tax_percent: number;
  discount: number;
  notes: string;
  created_via: "claude" | "manual";
  items: LineItemDoc[];
  events: EventDoc[];
  sent_at: Date | null;
  viewed_at: Date | null;
  client_paid_at: Date | null;
  paid_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

type State = { client: MongoClient; ready: Promise<Db> };
const g = globalThis as unknown as { __billoraMongo?: State };

function state(): State {
  if (g.__billoraMongo) return g.__billoraMongo;
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Add your MongoDB Atlas connection string to .env.local (locally) or your host's environment variables.",
    );
  }
  const client = new MongoClient(uri, { maxPoolSize: 5, appName: "billora" });
  const ready = (async () => {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || "billora");
    await Promise.all([
      db.collection("users").createIndex({ email: 1 }, { unique: true }),
      db.collection("users").createIndex({ mcp_token: 1 }, { unique: true }),
      db.collection("invoices").createIndex({ public_id: 1 }, { unique: true }),
      db.collection("invoices").createIndex({ user_id: 1, created_at: -1 }),
    ]);
    return db;
  })();
  // If connecting fails (wrong password, IP not allowed), try again on the next request.
  ready.catch(() => {
    g.__billoraMongo = undefined;
    client.close().catch(() => {});
  });
  g.__billoraMongo = { client, ready };
  return g.__billoraMongo;
}

async function db() {
  return state().ready;
}

export async function users(): Promise<Collection<UserDoc>> {
  return (await db()).collection<UserDoc>("users");
}

export async function invoices(): Promise<Collection<InvoiceDoc>> {
  return (await db()).collection<InvoiceDoc>("invoices");
}

export function newId(prefix = ""): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return prefix + out;
}
