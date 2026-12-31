"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { removeInvoice, saveInvoice, sendInvoice, setPaid } from "@/app/actions";
import { CopyButton } from "@/components/CopyButton";
import { ClaudeMark, StatusBadge, btn } from "@/components/ui";
import { formatDateTime, formatINR } from "@/lib/format";
import type { DisplayStatus, InvoiceStatus, LineItem } from "@/lib/invoices";

type Props = {
  invoice: {
    id: string;
    number: string;
    public_id: string;
    status: InvoiceStatus;
    shown: DisplayStatus;
    created_via: "claude" | "manual";
    client_name: string;
    client_email: string;
    client_address: string;
    client_gstin: string;
    issue_date: string;
    due_date: string;
    tax_percent: number;
    discount: number;
    notes: string;
    items: LineItem[];
    client_paid: boolean;
  };
  business: { name: string; address: string; gstin: string; upi_id: string };
  origin: string;
  events: { id: string; kind: string; detail: string; at: string }[];
};

type Row = { key: string; description: string; quantity: string; rate: string };
type Draft = {
  client_name: string;
  client_email: string;
  client_address: string;
  client_gstin: string;
  issue_date: string;
  due_date: string;
  tax_percent: string;
  discount: string;
  notes: string;
  rows: Row[];
};

let rowSeq = 0;
const rowKey = () => `r${++rowSeq}`;
const num = (s: string) => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function toDraft(inv: Props["invoice"]): Draft {
  return {
    client_name: inv.client_name,
    client_email: inv.client_email,
    client_address: inv.client_address,
    client_gstin: inv.client_gstin,
    issue_date: inv.issue_date,
    due_date: inv.due_date,
    tax_percent: String(inv.tax_percent),
    discount: inv.discount ? String(inv.discount) : "",
    notes: inv.notes,
    rows: (inv.items.length ? inv.items : [{ description: "", quantity: 1, rate: 0 }]).map((it) => ({
      key: rowKey(),
      description: it.description,
      quantity: String(it.quantity),
      rate: it.rate ? String(it.rate) : "",
    })),
  };
}

function serialize(d: Draft) {
  return JSON.stringify({ ...d, rows: d.rows.map((r) => [r.description, r.quantity, r.rate]) });
}

const EVENT_LABEL: Record<string, string> = {
  created: "Created",
  edited: "Edited",
  sent: "Sent",
  viewed: "Opened by client",
  client_paid: "Client says they've paid",
  paid: "Paid",
  unpaid: "Payment undone",
};

const cellInput =
  "w-full rounded-[3px] border border-transparent bg-transparent px-2 py-1.5 text-[15px] text-ink placeholder:text-faint hover:border-rule focus:border-carbon focus:bg-sheet focus:outline-none focus:ring-2 focus:ring-carbon/15";

export function InvoiceEditor({ invoice, business, origin, events }: Props) {
  const [initial] = useState(() => toDraft(invoice));
  const [d, setD] = useState<Draft>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState(() => serialize(initial));
  const [pending, start] = useTransition();
  const [paid, setPaidLocal] = useState(invoice.status === "paid");
  const [justStamped, setJustStamped] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const dirty = serialize(d) !== savedSnapshot;
  const clientLink = `${origin}/i/${invoice.public_id}`;

  const t = useMemo(() => {
    const subtotal = r2(d.rows.reduce((s, r) => s + num(r.quantity) * num(r.rate), 0));
    const discount = r2(Math.min(Math.max(num(d.discount), 0), subtotal));
    const tax = r2(((subtotal - discount) * num(d.tax_percent)) / 100);
    return { subtotal, discount, tax, total: r2(subtotal - discount + tax) };
  }, [d]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const setRow = (key: string, patch: Partial<Row>) =>
    setD((p) => ({ ...p, rows: p.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));

  const payload = () => ({
    client_name: d.client_name.trim(),
    client_email: d.client_email.trim(),
    client_address: d.client_address.trim(),
    client_gstin: d.client_gstin.trim().toUpperCase(),
    issue_date: d.issue_date,
    due_date: d.due_date,
    tax_percent: num(d.tax_percent),
    discount: num(d.discount),
    notes: d.notes,
    items: d.rows.map((r) => ({ description: r.description, quantity: num(r.quantity), rate: num(r.rate) })),
  });

  const save = () =>
    new Promise<void>((resolve) =>
      start(async () => {
        const snap = serialize(d);
        await saveInvoice(invoice.id, payload());
        setSavedSnapshot(snap);
        resolve();
      }),
    );

  // Ctrl/Cmd + S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty && !pending) save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  });

  const onSend = () =>
    start(async () => {
      if (dirty) {
        const snap = serialize(d);
        await saveInvoice(invoice.id, payload());
        setSavedSnapshot(snap);
      }
      await sendInvoice(invoice.id);
      setShareOpen(true);
    });

  const onTogglePaid = () => {
    const next = !paid;
    setPaidLocal(next);
    setJustStamped(next);
    start(async () => {
      await setPaid(invoice.id, next);
    });
  };

  const shown: DisplayStatus = paid ? "paid" : invoice.shown === "paid" ? (invoice.status === "draft" ? "draft" : "sent") : invoice.shown;
  const shareText = `Hi${d.client_name ? " " + d.client_name.split(" ")[0] : ""}, here is invoice ${invoice.number} for ${formatINR(t.total)} from ${business.name}. You can view and pay it here: ${clientLink}`;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      {/* ---------------- the invoice sheet ---------------- */}
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h1 className="type-wide figures text-[28px] font-extrabold leading-none">{invoice.number}</h1>
          <StatusBadge status={shown} />
          {invoice.created_via === "claude" && <ClaudeMark />}
        </div>

        <div className="sheet sheet-duplicate relative">
          {paid && (
            <div className="pointer-events-none absolute right-[6%] top-[330px] z-10 sm:top-[205px]">
              <span className={`stamp text-[46px] sm:text-[58px] ${justStamped ? "stamp-press" : ""}`}>Paid</span>
            </div>
          )}

          {/* From / meta */}
          <div className="grid gap-6 border-b border-rule px-6 py-6 sm:grid-cols-2 sm:px-9 sm:py-8">
            <div>
              <p className="type-semiwide text-[19px] font-bold">{business.name || "Your business"}</p>
              {business.address && <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-muted">{business.address}</p>}
              {business.gstin && <p className="figures mt-1 text-[14px] text-muted">GSTIN {business.gstin}</p>}
              <Link href="/settings" className="no-print mt-2 inline-block text-[13.5px] font-semibold text-carbon underline-offset-4 hover:underline">
                Edit business details
              </Link>
            </div>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 sm:justify-self-end">
              <p className="type-wide col-span-2 mb-1 text-[22px] font-extrabold text-carbon sm:text-right">Invoice</p>
              <label htmlFor="issue" className="text-[14px] text-muted">Issued</label>
              <input id="issue" type="date" value={d.issue_date} onChange={(e) => set("issue_date", e.target.value)} className={cellInput + " figures"} />
              <label htmlFor="due" className="text-[14px] text-muted">Due</label>
              <input id="due" type="date" value={d.due_date} onChange={(e) => set("due_date", e.target.value)} className={cellInput + " figures"} />
            </div>
          </div>

          {/* Bill to */}
          <div className="border-b border-rule px-6 py-6 sm:px-9">
            <p className="mb-2 text-[14px] font-semibold text-muted">Bill to</p>
            <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              <input aria-label="Client name" placeholder="Client name" value={d.client_name} onChange={(e) => set("client_name", e.target.value)} className={cellInput + " !text-[17px] font-semibold -ml-2"} />
              <input aria-label="Client email" type="email" placeholder="client@email.com" value={d.client_email} onChange={(e) => set("client_email", e.target.value)} className={cellInput + " -ml-2 sm:ml-0"} />
              <textarea aria-label="Client address" placeholder="Billing address" rows={2} value={d.client_address} onChange={(e) => set("client_address", e.target.value)} className={cellInput + " -ml-2 resize-none leading-relaxed"} />
              <input aria-label="Client GSTIN" placeholder="Client GSTIN (optional)" value={d.client_gstin} onChange={(e) => set("client_gstin", e.target.value)} className={cellInput + " figures -ml-2 self-start uppercase placeholder:normal-case sm:ml-0"} />
            </div>
          </div>

          {/* Line items */}
          <div className="px-4 py-5 sm:px-7">
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left text-[13px] text-muted">
                  <th scope="col" className="px-2 pb-2 font-semibold">Description</th>
                  <th scope="col" className="w-[70px] px-2 pb-2 text-right font-semibold">Qty</th>
                  <th scope="col" className="w-[120px] px-2 pb-2 text-right font-semibold">Rate (₹)</th>
                  <th scope="col" className="hidden w-[120px] px-2 pb-2 text-right font-semibold sm:table-cell">Amount</th>
                  <th scope="col" className="w-8 pb-2"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={r.key} className="group border-t border-rule align-top">
                    <td className="py-1.5 pr-1">
                      <textarea
                        aria-label={`Item ${i + 1} description`}
                        rows={1}
                        placeholder="What did you do or sell?"
                        value={r.description}
                        onChange={(e) => setRow(r.key, { description: e.target.value })}
                        className={cellInput + " resize-none [field-sizing:content]"}
                      />
                    </td>
                    <td className="py-1.5">
                      <input aria-label={`Item ${i + 1} quantity`} inputMode="decimal" value={r.quantity} onChange={(e) => setRow(r.key, { quantity: e.target.value })} className={cellInput + " figures text-right"} />
                    </td>
                    <td className="py-1.5">
                      <input aria-label={`Item ${i + 1} rate`} inputMode="decimal" placeholder="0" value={r.rate} onChange={(e) => setRow(r.key, { rate: e.target.value })} className={cellInput + " figures text-right"} />
                    </td>
                    <td className="figures hidden py-3 pr-2 text-right text-[15px] font-semibold sm:table-cell">
                      {formatINR(r2(num(r.quantity) * num(r.rate)))}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setD((p) => ({ ...p, rows: p.rows.length > 1 ? p.rows.filter((x) => x.key !== r.key) : p.rows }))}
                        disabled={d.rows.length === 1}
                        aria-label={`Remove item ${i + 1}`}
                        className="rounded p-1 text-faint opacity-60 hover:bg-stamp/10 hover:text-stamp group-hover:opacity-100 focus-visible:opacity-100 disabled:invisible"
                      >
                        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              type="button"
              onClick={() => setD((p) => ({ ...p, rows: [...p.rows, { key: rowKey(), description: "", quantity: "1", rate: "" }] }))}
              className="no-print mt-2 inline-flex items-center gap-1.5 rounded px-2 py-1.5 text-[14px] font-semibold text-carbon hover:bg-carbon-wash"
            >
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add line
            </button>
          </div>

          {/* Totals + notes */}
          <div className="grid gap-6 border-t border-rule px-6 py-6 sm:grid-cols-[1fr_300px] sm:px-9">
            <div>
              <label htmlFor="notes" className="mb-1 block text-[14px] font-semibold text-muted">Notes for the client</label>
              <textarea id="notes" rows={3} placeholder="Payment terms, thank-you note, bank details…" value={d.notes} onChange={(e) => set("notes", e.target.value)} className={cellInput + " -ml-2 resize-none leading-relaxed"} />
            </div>
            <dl className="figures grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="text-muted">Subtotal</dt>
              <dd className="text-right">{formatINR(t.subtotal)}</dd>
              <dt className="text-muted"><label htmlFor="discount">Discount (₹)</label></dt>
              <dd className="text-right">
                <input id="discount" inputMode="decimal" placeholder="0" value={d.discount} onChange={(e) => set("discount", e.target.value)} className={cellInput + " w-[110px] text-right"} />
              </dd>
              <dt className="text-muted">
                <label htmlFor="tax" className="inline-flex items-center gap-1">
                  GST
                  <input id="tax" inputMode="decimal" value={d.tax_percent} onChange={(e) => set("tax_percent", e.target.value)} className={cellInput + " w-[52px] text-right"} />%
                </label>
              </dt>
              <dd className="text-right">{formatINR(t.tax)}</dd>
              <div aria-hidden className="col-span-2 mt-2 border-t-2 border-ink" />
              <dt className="pt-1.5 text-[15px] font-semibold">Total</dt>
              <dd className="type-wide pt-1.5 text-right text-[24px] font-extrabold">{formatINR(t.total)}</dd>
            </dl>
          </div>
        </div>
      </div>

      {/* ---------------- side panel ---------------- */}
      <aside className="no-print flex flex-col gap-6 lg:sticky lg:top-[84px] lg:self-start lg:pt-[52px]">
        <div className="flex flex-col gap-2.5">
          <button type="button" onClick={save} disabled={!dirty || pending} className={btn.secondary}>
            {pending && dirty ? "Saving…" : dirty ? "Save changes" : "All changes saved"}
          </button>
          {dirty && <p className="-mt-1 text-center text-[12.5px] text-faint">Ctrl + S also saves</p>}

          {invoice.status === "draft" && !paid ? (
            <button type="button" onClick={onSend} disabled={pending} className={btn.primary}>
              Send to client
            </button>
          ) : (
            <button type="button" onClick={() => setShareOpen((v) => !v)} className={btn.primary} aria-expanded={shareOpen}>
              Share with client
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePaid}
            disabled={pending}
            className={paid ? btn.quiet : btn.secondary + " !border-paid/40 !text-paid hover:!border-paid"}
          >
            {paid ? "Undo paid" : "Mark as paid"}
          </button>
        </div>

        {(shareOpen || (invoice.client_paid && !paid)) && (
          <div className="rounded-[4px] border border-rule bg-sheet p-4">
            {invoice.client_paid && !paid && (
              <p className="mb-3 rounded-[3px] bg-paid-wash px-3 py-2 text-[13.5px] font-semibold text-paid">
                Your client says they&apos;ve paid. Check your UPI app, then mark it as paid.
              </p>
            )}
            {shareOpen && (
              <>
                <p className="text-[14px] font-semibold">Client link</p>
                <p className="mt-1 text-[13px] leading-snug text-muted">
                  Anyone with this link can view and pay this invoice. You&apos;ll see when your client opens it.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <input readOnly value={clientLink} aria-label="Client link" className="min-w-0 flex-1 truncate rounded-[3px] border border-rule bg-paper px-2 py-1.5 text-[13px]" onFocus={(e) => e.target.select()} />
                  <CopyButton value={clientLink} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className={btn.secondary + " !px-3 !py-1.5 !text-[13.5px]"}>
                    WhatsApp
                  </a>
                  <a
                    href={`mailto:${d.client_email}?subject=${encodeURIComponent(`Invoice ${invoice.number} from ${business.name}`)}&body=${encodeURIComponent(shareText)}`}
                    className={btn.secondary + " !px-3 !py-1.5 !text-[13.5px]"}
                  >
                    Email
                  </a>
                  <a href={`/i/${invoice.public_id}`} target="_blank" rel="noreferrer" className={btn.quiet + " !px-2 !py-1.5 !text-[13.5px]"}>
                    Preview
                  </a>
                </div>
              </>
            )}
          </div>
        )}

        {!business.upi_id && (
          <p className="rounded-[4px] bg-warn-wash px-3 py-2.5 text-[13.5px] leading-snug text-warn">
            Add your UPI ID in <Link href="/settings" className="font-semibold underline underline-offset-2">Settings</Link> so clients can pay by scanning a QR code.
          </p>
        )}

        <div>
          <p className="mb-3 text-[14px] font-semibold">History</p>
          <ol className="relative ml-1.5 border-l border-rule">
            {events.map((e) => (
              <li key={e.id} className="relative pb-3.5 pl-4 last:pb-0">
                <span
                  aria-hidden
                  className={`absolute -left-[4.5px] top-[7px] h-2 w-2 rounded-full ${
                    e.kind === "paid" ? "bg-paid" : e.kind === "viewed" ? "bg-carbon" : e.kind === "client_paid" ? "bg-paid/60" : "bg-faint"
                  }`}
                />
                <p className="text-[14px] font-medium leading-snug">
                  {e.detail || EVENT_LABEL[e.kind] || e.kind}
                </p>
                <p className="figures text-[12.5px] text-faint">{formatDateTime(e.at)}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex gap-2 border-t border-rule pt-4">
          <a href={`/i/${invoice.public_id}?print=1`} target="_blank" rel="noreferrer" className={btn.quiet + " !px-2"}>
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => {
              if (confirm(`Delete ${invoice.number}? The client link will stop working.`)) start(() => removeInvoice(invoice.id));
            }}
            className={btn.danger + " ml-auto !px-2"}
          >
            Delete
          </button>
        </div>
      </aside>
    </div>
  );
}
