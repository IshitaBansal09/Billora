import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { newId, query, queryOne } from "./db";

export type User = {
  id: string;
  email: string;
  business_name: string;
  address: string;
  gstin: string;
  upi_id: string;
  bank_details: string;
  invoice_prefix: string;
  default_tax: number;
  default_due_days: number;
  mcp_token: string;
  last_mcp_call_at: Date | null;
};

const COOKIE = "billora_session";
const USER_COLUMNS =
  "id, email, business_name, address, gstin, upi_id, bank_details, invoice_prefix, default_tax, default_due_days, mcp_token, last_mcp_call_at";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(s || "billora-local-development-secret-change-me");
}

export function newMcpToken() {
  return newId("bl_") + newId();
}

export async function createUser(email: string, password: string, businessName: string): Promise<User> {
  const id = newId("u_");
  await query(
    "INSERT INTO users (id, email, password_hash, business_name, mcp_token) VALUES ($1, $2, $3, $4, $5)",
    [id, email.toLowerCase().trim(), await bcrypt.hash(password, 10), businessName.trim(), newMcpToken()],
  );
  return (await getUserById(id))!;
}

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const row = await queryOne<{ id: string; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = $1",
    [email.toLowerCase().trim()],
  );
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return null;
  return getUserById(row.id);
}

export async function getUserById(id: string) {
  return queryOne<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
}

export async function getUserByMcpToken(token: string) {
  if (!token) return null;
  return queryOne<User>(`SELECT ${USER_COLUMNS} FROM users WHERE mcp_token = $1`, [token]);
}

export async function startSession(userId: string) {
  const jwt = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.sub ? getUserById(payload.sub) : null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
