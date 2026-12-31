import "server-only";
import { newId, query, queryOne } from "./db";

export type InvoiceStatus = "draft" | "sent" | "viewed" | "paid";
export type DisplayStatus = InvoiceStatus | "overdue";

export type LineItem = { description: string; quantity: number; rate: number };

export type Invoice = {
  id: string;
  user_id: string;
  number: string;
  public_id: string;
  status: InvoiceStatus;
  client_name: string;
  client_email: string;
  client_address: string;
  client_gstin: string;
  issue_date: string;
  due_date: string;
  tax_percent: number;
  discount: number;
  notes: string;
  created_via: "claude" | "manual";
  sent_at: Date | null;
  viewed_at: Date | null;
  client_paid_at: Date | null;
  paid_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type InvoiceWithItems = Invoice & { items: LineItem[] };

export type InvoiceEvent = { id: string; kind: string; detail: string; created_at: Date };

export type InvoiceInput = {
  client_name?: string;
  client_email?: string;
  client_address?: string;
  client_gstin?: string;
  issue_date?: string;
  due_date?: string;
  tax_percent?: number;
  discount?: number;
  notes?: string;
  items?: LineItem[];
};

// ---------- money + dates ----------

export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function totals(inv: { items: LineItem[]; tax_percent: number; discount: number }) {
  const subtotal = round2(inv.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.rate) || 0), 0));
  const discount = round2(Math.min(Math.max(Number(inv.discount) || 0, 0), subtotal));
  const taxable = round2(subtotal - discount);
  const tax = round2((taxable * (Number(inv.tax_percent) || 0)) / 100);
  return { subtotal, discount, taxable, tax, total: round2(taxable + tax) };
}

export function todayISO() {
  // Dates are kept as plain YYYY-MM-DD in India time so they never shift.
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function displayStatus(inv: Pick<Invoice, "status" | "due_date">): DisplayStatus {
  if ((inv.status === "sent" || inv.status === "viewed") && inv.due_date < todayISO()) return "overdue";
  return inv.status;
}

// ---------- reads ----------

async function itemsFor(invoiceId: string): Promise<LineItem[]> {
  return query<LineItem>(
    "SELECT description, quantity, rate FROM line_items WHERE invoice_id = $1 ORDER BY position",
    [invoiceId],
  );
}

export async function listInvoices(userId: string): Promise<(Invoice & { total: number })[]> {
  const rows = await query<Invoice & { subtotal: number }>(
    `SELECT i.*, COALESCE(SUM(li.quantity * li.rate), 0) AS subtotal
       FROM invoices i LEFT JOIN line_items li ON li.invoice_id = i.id
      WHERE i.user_id = $1
      GROUP BY i.id
      ORDER BY i.created_at DESC`,
    [userId],
  );
  return rows.map((r) => {
    const sub = Number(r.subtotal);
    const discount = Math.min(Math.max(r.discount, 0), sub);
    return { ...r, total: round2((sub - discount) * (1 + r.tax_percent / 100)) };
  });
}

export async function getInvoice(userId: string, id: string): Promise<InvoiceWithItems | null> {
  const inv = await queryOne<Invoice>(
    "SELECT * FROM invoices WHERE user_id = $1 AND (id = $2 OR upper(number) = upper($2))",
    [userId, id],
  );
  if (!inv) return null;
  return { ...inv, items: await itemsFor(inv.id) };
}

export async function getInvoiceByPublicId(publicId: string): Promise<InvoiceWithItems | null> {
  const inv = await queryOne<Invoice>("SELECT * FROM invoices WHERE public_id = $1", [publicId]);
  if (!inv) return null;
  return { ...inv, items: await itemsFor(inv.id) };
}

export async function getEvents(invoiceId: string): Promise<InvoiceEvent[]> {
  return query<InvoiceEvent>(
    "SELECT id, kind, detail, created_at FROM invoice_events WHERE invoice_id = $1 ORDER BY created_at",
    [invoiceId],
  );
}

// ---------- writes ----------

export async function logEvent(invoiceId: string, kind: string, detail = "") {
  await query("INSERT INTO invoice_events (id, invoice_id, kind, detail) VALUES ($1, $2, $3, $4)", [
    newId("ev_"),
    invoiceId,
    kind,
    detail,
  ]);
}

function cleanItems(items: LineItem[]): LineItem[] {
  return items
    .map((it) => ({
      description: String(it.description ?? "").trim(),
      quantity: Number(it.quantity) || 0,
      rate: Number(it.rate) || 0,
    }))
    .filter((it) => it.description || it.rate);
}

async function replaceItems(invoiceId: string, items: LineItem[]) {
  await query("DELETE FROM line_items WHERE invoice_id = $1", [invoiceId]);
  let pos = 0;
  for (const it of cleanItems(items)) {
    await query(
      "INSERT INTO line_items (id, invoice_id, position, description, quantity, rate) VALUES ($1,$2,$3,$4,$5,$6)",
      [newId("li_"), invoiceId, pos++, it.description, it.quantity, it.rate],
    );
  }
}

export async function createInvoice(
  userId: string,
  input: InvoiceInput,
  via: "claude" | "manual",
): Promise<InvoiceWithItems> {
  const user = await queryOne<{ invoice_prefix: string; default_tax: number; default_due_days: number }>(
    `UPDATE users SET next_invoice_seq = next_invoice_seq + 1 WHERE id = $1
     RETURNING invoice_prefix, default_tax, default_due_days, next_invoice_seq - 1 AS seq`,
    [userId],
  );
  if (!user) throw new Error("User not found");
  const seq = (user as unknown as { seq: number }).seq;
  const number = `${user.invoice_prefix}${String(seq).padStart(3, "0")}`;
  const issue = input.issue_date || todayISO();
  const id = newId("inv_");
  await query(
    `INSERT INTO invoices (id, user_id, number, public_id, client_name, client_email, client_address, client_gstin,
       issue_date, due_date, tax_percent, discount, notes, created_via)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      id,
      userId,
      number,
      newId(),
      input.client_name ?? "",
      input.client_email ?? "",
      input.client_address ?? "",
      input.client_gstin ?? "",
      issue,
      input.due_date || addDays(issue, user.default_due_days),
      input.tax_percent ?? user.default_tax,
      input.discount ?? 0,
      input.notes ?? "",
      via,
    ],
  );
  await replaceItems(id, input.items ?? []);
  await logEvent(id, "created", via === "claude" ? "Created by Claude" : "Created in Billora");
  return (await getInvoice(userId, id))!;
}

export async function updateInvoice(
  userId: string,
  id: string,
  input: InvoiceInput,
  via: "claude" | "manual",
): Promise<InvoiceWithItems | null> {
  const existing = await getInvoice(userId, id);
  if (!existing) return null;
  const fields: (keyof InvoiceInput)[] = [
    "client_name",
    "client_email",
    "client_address",
    "client_gstin",
    "issue_date",
    "due_date",
    "tax_percent",
    "discount",
    "notes",
  ];
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const f of fields) {
    if (input[f] !== undefined) {
      params.push(input[f]);
      sets.push(`${f} = $${params.length}`);
    }
  }
  params.push(existing.id);
  await query(`UPDATE invoices SET ${[...sets, "updated_at = now()"].join(", ")} WHERE id = $${params.length}`, params);
  if (input.items) await replaceItems(existing.id, input.items);
  await logEvent(existing.id, "edited", via === "claude" ? "Edited by Claude" : "Edited in Billora");
  return getInvoice(userId, existing.id);
}

export async function markSent(userId: string, id: string) {
  const inv = await getInvoice(userId, id);
  if (!inv) return null;
  if (inv.status === "draft") {
    await query("UPDATE invoices SET status = 'sent', sent_at = now() WHERE id = $1", [inv.id]);
    await logEvent(inv.id, "sent", "Marked as sent");
  }
  return getInvoice(userId, inv.id);
}

export async function markPaid(userId: string, id: string, via: "claude" | "manual") {
  const inv = await getInvoice(userId, id);
  if (!inv) return null;
  if (inv.status !== "paid") {
    await query("UPDATE invoices SET status = 'paid', paid_at = now() WHERE id = $1", [inv.id]);
    await logEvent(inv.id, "paid", via === "claude" ? "Marked as paid by Claude" : "Marked as paid");
  }
  return getInvoice(userId, inv.id);
}

export async function markUnpaid(userId: string, id: string) {
  const inv = await getInvoice(userId, id);
  if (!inv) return null;
  const back = inv.viewed_at ? "viewed" : inv.sent_at ? "sent" : "draft";
  await query("UPDATE invoices SET status = $2, paid_at = NULL WHERE id = $1", [inv.id, back]);
  await logEvent(inv.id, "unpaid", "Payment undone");
  return getInvoice(userId, inv.id);
}

export async function deleteInvoice(userId: string, id: string) {
  await query("DELETE FROM invoices WHERE user_id = $1 AND id = $2", [userId, id]);
}

/** Called when the client opens the public link. */
export async function recordView(inv: Invoice) {
  if (inv.status === "paid") return;
  if (!inv.viewed_at) {
    await query(
      `UPDATE invoices SET viewed_at = now(),
         status = CASE WHEN status IN ('draft','sent') THEN 'viewed' ELSE status END,
         sent_at = COALESCE(sent_at, now())
       WHERE id = $1`,
      [inv.id],
    );
    await logEvent(inv.id, "viewed", "Opened by client");
  }
}

/** Client pressed "I've paid": the owner still confirms it. */
export async function recordClientPaid(publicId: string) {
  const inv = await queryOne<Invoice>("SELECT * FROM invoices WHERE public_id = $1", [publicId]);
  if (!inv || inv.status === "paid" || inv.client_paid_at) return;
  await query("UPDATE invoices SET client_paid_at = now() WHERE id = $1", [inv.id]);
  await logEvent(inv.id, "client_paid", "Client says they've paid");
}

export async function listClients(userId: string) {
  return query<{ client_name: string; client_email: string; client_address: string; client_gstin: string; invoices: number }>(
    `SELECT DISTINCT ON (lower(client_name)) client_name, client_email, client_address, client_gstin,
            (SELECT count(*)::int FROM invoices j WHERE j.user_id = i.user_id AND lower(j.client_name) = lower(i.client_name)) AS invoices
       FROM invoices i
      WHERE user_id = $1 AND client_name <> ''
      ORDER BY lower(client_name), created_at DESC`,
    [userId],
  );
}
