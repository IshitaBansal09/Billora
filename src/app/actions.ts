"use server";

import { redirect } from "next/navigation";
import { refresh, revalidatePath } from "next/cache";
import {
  createUser,
  endSession,
  newMcpToken,
  requireUser,
  startSession,
  verifyLogin,
} from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import {
  createInvoice,
  deleteInvoice,
  markPaid,
  markSent,
  markUnpaid,
  recordClientPaid,
  updateInvoice,
  type InvoiceInput,
} from "@/lib/invoices";

export type FormState = { error?: string; ok?: string } | undefined;

// ---------- accounts ----------

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const business = String(form.get("business_name") ?? "").trim();
  if (!business) return { error: "Enter your name or business name. It appears on your invoices." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };
  if (await queryOne("SELECT 1 FROM users WHERE email = $1", [email.toLowerCase()])) {
    return { error: "An account with this email already exists. Log in instead." };
  }
  const user = await createUser(email, password, business);
  await startSession(user.id);
  redirect("/connect?welcome=1");
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  const user = await verifyLogin(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!user) return { error: "That email and password don't match an account." };
  await startSession(user.id);
  redirect("/dashboard");
}

export async function logOut() {
  await endSession();
  redirect("/");
}

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const s = (k: string) => String(form.get(k) ?? "").trim();
  const tax = Number(s("default_tax"));
  const due = Number(s("default_due_days"));
  if (!s("business_name")) return { error: "Business name can't be empty. It appears on every invoice." };
  if (s("upi_id") && !/^[\w.\-]+@[\w.\-]+$/.test(s("upi_id"))) {
    return { error: "UPI ID should look like name@bank, for example riya@okhdfcbank." };
  }
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) return { error: "Default tax should be between 0 and 100." };
  if (!Number.isInteger(due) || due < 0 || due > 365) return { error: "Payment terms should be 0 to 365 days." };
  await query(
    `UPDATE users SET business_name=$2, address=$3, gstin=$4, upi_id=$5, bank_details=$6,
       invoice_prefix=$7, default_tax=$8, default_due_days=$9 WHERE id=$1`,
    [user.id, s("business_name"), s("address"), s("gstin").toUpperCase(), s("upi_id"), s("bank_details"), s("invoice_prefix") || "INV-", tax, due],
  );
  refresh();
  return { ok: "Settings saved." };
}

export async function regenerateToken() {
  const user = await requireUser();
  await query("UPDATE users SET mcp_token = $2, last_mcp_call_at = NULL WHERE id = $1", [user.id, newMcpToken()]);
  refresh();
}

// ---------- invoices ----------

export async function newInvoice() {
  const user = await requireUser();
  const inv = await createInvoice(user.id, { items: [{ description: "", quantity: 1, rate: 0 }] }, "manual");
  redirect(`/invoices/${inv.id}`);
}

export async function saveInvoice(id: string, input: InvoiceInput) {
  const user = await requireUser();
  await updateInvoice(user.id, id, input, "manual");
  revalidatePath("/dashboard");
  refresh();
}

export async function sendInvoice(id: string) {
  const user = await requireUser();
  await markSent(user.id, id);
  refresh();
}

export async function setPaid(id: string, paid: boolean) {
  const user = await requireUser();
  if (paid) await markPaid(user.id, id, "manual");
  else await markUnpaid(user.id, id);
  refresh();
}

export async function removeInvoice(id: string) {
  const user = await requireUser();
  await deleteInvoice(user.id, id);
  redirect("/dashboard");
}

// ---------- public client page ----------

export async function clientSaysPaid(publicId: string) {
  await recordClientPaid(publicId);
  refresh();
}
