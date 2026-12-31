import "server-only";
import { invoices, newId, users, type InvoiceDoc } from "./db";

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

// ---------- mapping ----------

function toInvoice(doc: InvoiceDoc): InvoiceWithItems {
  const { _id, events: _events, ...rest } = doc;
  void _events;
  return { id: _id, ...rest, items: doc.items ?? [] };
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Find by internal id or by invoice number (case-insensitive), always scoped to the user. */
function byIdOrNumber(userId: string, idOrNumber: string) {
  return {
    user_id: userId,
    $or: [{ _id: idOrNumber }, { number: { $regex: `^${escapeRegex(idOrNumber.trim())}$`, $options: "i" } }],
  };
}

function event(kind: string, detail = "") {
  return { id: newId("ev_"), kind, detail, created_at: new Date() };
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

// ---------- reads ----------

export async function listInvoices(userId: string): Promise<(Invoice & { total: number })[]> {
  const col = await invoices();
  const docs = await col.find({ user_id: userId }, { projection: { events: 0 } }).sort({ created_at: -1 }).toArray();
  return docs.map((d) => {
    const inv = toInvoice(d as InvoiceDoc);
    return { ...inv, total: totals(inv).total };
  });
}

export async function getInvoice(userId: string, idOrNumber: string): Promise<InvoiceWithItems | null> {
  const doc = await (await invoices()).findOne(byIdOrNumber(userId, idOrNumber));
  return doc ? toInvoice(doc) : null;
}

export async function getInvoiceByPublicId(publicId: string): Promise<InvoiceWithItems | null> {
  const doc = await (await invoices()).findOne({ public_id: publicId });
  return doc ? toInvoice(doc) : null;
}

export async function getEvents(invoiceId: string): Promise<InvoiceEvent[]> {
  const doc = await (await invoices()).findOne({ _id: invoiceId }, { projection: { events: 1 } });
  return doc?.events ?? [];
}

// ---------- writes ----------

export async function logEvent(invoiceId: string, kind: string, detail = "") {
  await (await invoices()).updateOne({ _id: invoiceId }, { $push: { events: event(kind, detail) } });
}

export async function createInvoice(
  userId: string,
  input: InvoiceInput,
  via: "claude" | "manual",
): Promise<InvoiceWithItems> {
  // Atomically take the next invoice number for this user.
  const user = await (await users()).findOneAndUpdate(
    { _id: userId },
    { $inc: { next_invoice_seq: 1 } },
    { returnDocument: "before", projection: { invoice_prefix: 1, next_invoice_seq: 1, default_tax: 1, default_due_days: 1 } },
  );
  if (!user) throw new Error("User not found");
  const issue = input.issue_date || todayISO();
  const now = new Date();
  const doc: InvoiceDoc = {
    _id: newId("inv_"),
    user_id: userId,
    number: `${user.invoice_prefix}${String(user.next_invoice_seq).padStart(3, "0")}`,
    public_id: newId(),
    status: "draft",
    client_name: input.client_name ?? "",
    client_email: input.client_email ?? "",
    client_address: input.client_address ?? "",
    client_gstin: input.client_gstin ?? "",
    issue_date: issue,
    due_date: input.due_date || addDays(issue, user.default_due_days),
    tax_percent: input.tax_percent ?? user.default_tax,
    discount: input.discount ?? 0,
    notes: input.notes ?? "",
    created_via: via,
    items: cleanItems(input.items ?? []),
    events: [event("created", via === "claude" ? "Created by Claude" : "Created in Billora")],
    sent_at: null,
    viewed_at: null,
    client_paid_at: null,
    paid_at: null,
    created_at: now,
    updated_at: now,
  };
  // Manual invoices start with one empty row so the editor has something to type into.
  if (via === "manual" && doc.items.length === 0) doc.items = [{ description: "", quantity: 1, rate: 0 }];
  await (await invoices()).insertOne(doc);
  return toInvoice(doc);
}

export async function updateInvoice(
  userId: string,
  idOrNumber: string,
  input: InvoiceInput,
  via: "claude" | "manual",
): Promise<InvoiceWithItems | null> {
  const fields = [
    "client_name",
    "client_email",
    "client_address",
    "client_gstin",
    "issue_date",
    "due_date",
    "tax_percent",
    "discount",
    "notes",
  ] as const;
  const set: Partial<InvoiceDoc> = { updated_at: new Date() };
  for (const f of fields) {
    if (input[f] !== undefined) (set as Record<string, unknown>)[f] = input[f];
  }
  if (input.items) set.items = cleanItems(input.items);
  const doc = await (await invoices()).findOneAndUpdate(
    byIdOrNumber(userId, idOrNumber),
    { $set: set, $push: { events: event("edited", via === "claude" ? "Edited by Claude" : "Edited in Billora") } },
    { returnDocument: "after" },
  );
  return doc ? toInvoice(doc) : null;
}

export async function markSent(userId: string, idOrNumber: string) {
  const col = await invoices();
  const inv = await col.findOne(byIdOrNumber(userId, idOrNumber));
  if (!inv) return null;
  if (inv.status === "draft") {
    await col.updateOne(
      { _id: inv._id },
      { $set: { status: "sent", sent_at: new Date() }, $push: { events: event("sent", "Marked as sent") } },
    );
  }
  return getInvoice(userId, inv._id);
}

export async function markPaid(userId: string, idOrNumber: string, via: "claude" | "manual") {
  const col = await invoices();
  const inv = await col.findOne(byIdOrNumber(userId, idOrNumber));
  if (!inv) return null;
  if (inv.status !== "paid") {
    await col.updateOne(
      { _id: inv._id },
      {
        $set: { status: "paid", paid_at: new Date() },
        $push: { events: event("paid", via === "claude" ? "Marked as paid by Claude" : "Marked as paid") },
      },
    );
  }
  return getInvoice(userId, inv._id);
}

export async function markUnpaid(userId: string, idOrNumber: string) {
  const col = await invoices();
  const inv = await col.findOne(byIdOrNumber(userId, idOrNumber));
  if (!inv) return null;
  const back = inv.viewed_at ? "viewed" : inv.sent_at ? "sent" : "draft";
  await col.updateOne(
    { _id: inv._id },
    { $set: { status: back, paid_at: null }, $push: { events: event("unpaid", "Payment undone") } },
  );
  return getInvoice(userId, inv._id);
}

export async function deleteInvoice(userId: string, id: string) {
  await (await invoices()).deleteOne({ user_id: userId, _id: id });
}

/** Called when the client opens the public link. */
export async function recordView(inv: Invoice) {
  if (inv.status === "paid" || inv.viewed_at) return;
  const now = new Date();
  await (await invoices()).updateOne(
    { _id: inv.id, viewed_at: null },
    {
      $set: {
        viewed_at: now,
        sent_at: inv.sent_at ?? now,
        ...(inv.status === "draft" || inv.status === "sent" ? { status: "viewed" as const } : {}),
      },
      $push: { events: event("viewed", "Opened by client") },
    },
  );
}

/** Client pressed "I've paid": the owner still confirms it. */
export async function recordClientPaid(publicId: string) {
  await (await invoices()).updateOne(
    { public_id: publicId, status: { $ne: "paid" }, client_paid_at: null },
    { $set: { client_paid_at: new Date() }, $push: { events: event("client_paid", "Client says they've paid") } },
  );
}

export async function listClients(userId: string) {
  const docs = await (await invoices())
    .find({ user_id: userId, client_name: { $ne: "" } }, { projection: { client_name: 1, client_email: 1, client_address: 1, client_gstin: 1 } })
    .sort({ created_at: -1 })
    .toArray();
  const byName = new Map<
    string,
    { client_name: string; client_email: string; client_address: string; client_gstin: string; invoices: number }
  >();
  for (const d of docs) {
    const key = d.client_name.trim().toLowerCase();
    const seen = byName.get(key);
    if (seen) seen.invoices++;
    else
      byName.set(key, {
        client_name: d.client_name,
        client_email: d.client_email,
        client_address: d.client_address,
        client_gstin: d.client_gstin,
        invoices: 1,
      });
  }
  return [...byName.values()].sort((a, b) => a.client_name.localeCompare(b.client_name));
}
