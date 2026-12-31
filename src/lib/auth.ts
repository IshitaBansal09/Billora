import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { newId, users, type UserDoc } from "./db";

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

function toUser(doc: UserDoc | null): User | null {
  if (!doc) return null;
  return {
    id: doc._id,
    email: doc.email,
    business_name: doc.business_name,
    address: doc.address,
    gstin: doc.gstin,
    upi_id: doc.upi_id,
    bank_details: doc.bank_details,
    invoice_prefix: doc.invoice_prefix,
    default_tax: doc.default_tax,
    default_due_days: doc.default_due_days,
    mcp_token: doc.mcp_token,
    last_mcp_call_at: doc.last_mcp_call_at,
  };
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(s || "billora-local-development-secret-change-me");
}

export function newMcpToken() {
  return newId("bl_") + newId();
}

export async function emailTaken(email: string) {
  return Boolean(await (await users()).findOne({ email: email.toLowerCase().trim() }, { projection: { _id: 1 } }));
}

export async function createUser(email: string, password: string, businessName: string): Promise<User> {
  const doc: UserDoc = {
    _id: newId("u_"),
    email: email.toLowerCase().trim(),
    password_hash: await bcrypt.hash(password, 10),
    business_name: businessName.trim(),
    address: "",
    gstin: "",
    upi_id: "",
    bank_details: "",
    invoice_prefix: "INV-",
    next_invoice_seq: 1,
    default_tax: 18,
    default_due_days: 15,
    mcp_token: newMcpToken(),
    last_mcp_call_at: null,
    created_at: new Date(),
  };
  await (await users()).insertOne(doc);
  return toUser(doc)!;
}

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const doc = await (await users()).findOne({ email: email.toLowerCase().trim() });
  if (!doc || !(await bcrypt.compare(password, doc.password_hash))) return null;
  return toUser(doc);
}

export async function getUserById(id: string) {
  return toUser(await (await users()).findOne({ _id: id }));
}

export async function getUserByMcpToken(token: string) {
  if (!token) return null;
  return toUser(await (await users()).findOne({ mcp_token: token }));
}

export type SettingsInput = Pick<
  UserDoc,
  "business_name" | "address" | "gstin" | "upi_id" | "bank_details" | "invoice_prefix" | "default_tax" | "default_due_days"
>;

export async function updateSettings(userId: string, s: SettingsInput) {
  await (await users()).updateOne({ _id: userId }, { $set: s });
}

/** Issue a new MCP token: the old link and command stop working. */
export async function rotateMcpToken(userId: string) {
  await (await users()).updateOne({ _id: userId }, { $set: { mcp_token: newMcpToken(), last_mcp_call_at: null } });
}

export async function touchMcp(userId: string) {
  await (await users()).updateOne({ _id: userId }, { $set: { last_mcp_call_at: new Date() } });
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
