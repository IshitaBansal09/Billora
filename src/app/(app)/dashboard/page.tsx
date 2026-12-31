import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { displayStatus, listInvoices, todayISO, type DisplayStatus } from "@/lib/invoices";
import { formatDate, formatINR } from "@/lib/format";
import { newInvoice } from "@/app/actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CopyButton } from "@/components/CopyButton";
import { StatusBadge, btn } from "@/components/ui";

export const metadata: Metadata = { title: "Invoices" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "unpaid", label: "Waiting for payment" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

function matches(s: DisplayStatus, f: FilterKey) {
  if (f === "all") return true;
  if (f === "unpaid") return s === "sent" || s === "viewed" || s === "overdue";
  return s === f;
}

const FIRST_PROMPT =
  "Create an invoice for Acme Studio: logo design ₹15,000, two social media banners at ₹3,000 each, 18% GST, due in 15 days.";

async function Dashboard({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await connection();
  const user = await requireUser();
  const { show } = await searchParams;
  const filter: FilterKey = FILTERS.some((f) => f.key === show) ? (show as FilterKey) : "all";
  const invoices = (await listInvoices(user.id)).map((inv) => ({ ...inv, shown: displayStatus(inv) }));

  const unpaid = invoices.filter((i) => matches(i.shown, "unpaid"));
  const outstanding = unpaid.reduce((s, i) => s + i.total, 0);
  const overdue = invoices.filter((i) => i.shown === "overdue").length;
  const month = todayISO().slice(0, 7);
  const paidThisMonth = invoices
    .filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at).toISOString().slice(0, 7) === month)
    .reduce((s, i) => s + i.total, 0);
  const drafts = invoices.filter((i) => i.status === "draft").length;
  const rows = invoices.filter((i) => matches(i.shown, filter));

  return (
    <>
      <AutoRefresh />
      {!user.last_mcp_call_at && (
        <div className="mb-10 flex flex-col gap-4 rounded-[4px] border border-carbon/25 bg-carbon-wash px-5 py-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-[15px] leading-relaxed text-ink">
            <strong className="font-semibold">Claude isn&apos;t connected yet.</strong> Connect it once, then create
            invoices just by telling Claude what you billed.
          </p>
          <Link href="/connect" className={btn.primary}>
            Connect to Claude
          </Link>
        </div>
      )}

      <section className="flex flex-col gap-6 border-b border-rule pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[15px] font-semibold text-muted">Waiting to be paid</p>
          <p className="type-wide figures mt-1 text-[clamp(40px,7vw,68px)] font-extrabold leading-[1.02] text-ink">
            {formatINR(outstanding)}
          </p>
          <p className="mt-3 text-[15.5px] text-muted">
            {unpaid.length === 0
              ? "Nothing outstanding."
              : `Across ${unpaid.length} invoice${unpaid.length === 1 ? "" : "s"}.`}{" "}
            {overdue > 0 && <span className="font-semibold text-warn">{overdue} overdue. </span>}
            {paidThisMonth > 0 && <>{formatINR(paidThisMonth)} paid this month.</>}
          </p>
        </div>
        <form action={newInvoice}>
          <button className={btn.secondary}>
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New invoice
          </button>
        </form>
      </section>

      {invoices.length === 0 ? (
        <section className="mx-auto max-w-[620px] py-16">
          <h2 className="type-semiwide text-[26px] font-bold leading-tight">Make your first invoice from Claude</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">
            Paste this into Claude. The draft lands here in a few seconds, ready for you to check and send.
          </p>
          <div className="mt-5 flex items-start gap-3 rounded-[4px] border border-rule bg-sheet p-4">
            <p className="flex-1 text-[15px] leading-relaxed">{FIRST_PROMPT}</p>
            <CopyButton value={FIRST_PROMPT} />
          </div>
          <p className="mt-4 text-[14.5px] text-muted">
            Not connected yet?{" "}
            <Link href="/connect" className="font-semibold text-carbon underline underline-offset-4">
              Connect Billora to Claude
            </Link>{" "}
            first. Or start a blank invoice with the New invoice button.
          </p>
        </section>
      ) : (
        <section className="mt-6">
          <nav aria-label="Filter invoices" className="-mx-1 mb-4 flex gap-1 overflow-x-auto">
            {FILTERS.map((f) => {
              const count = invoices.filter((i) => matches(i.shown, f.key)).length;
              const active = f.key === filter;
              return (
                <Link
                  key={f.key}
                  href={f.key === "all" ? "/dashboard" : `/dashboard?show=${f.key}`}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap rounded-[4px] px-3 py-1.5 text-[14px] font-semibold ${
                    active ? "bg-ink text-white" : "text-muted hover:bg-ink/5 hover:text-ink"
                  }`}
                >
                  {f.label} <span className={`figures ${active ? "text-white/60" : "text-faint"}`}>{count}</span>
                </Link>
              );
            })}
          </nav>

          <div className="sheet overflow-hidden">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-rule text-[13px] text-muted">
                  <th scope="col" className="px-5 py-3 font-semibold">Invoice</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Client</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell">Issued</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold sm:table-cell">Due</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Amount</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => (
                  <tr key={inv.id} className="group relative border-b border-rule last:border-0 hover:bg-carbon-wash/50">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="figures font-semibold text-ink after:absolute after:inset-0 after:content-['']"
                      >
                        {inv.number}
                      </Link>
                      {inv.created_via === "claude" && (
                        <span title="Written by Claude" className="ml-2 align-middle text-duplicate-deep">
                          <svg aria-label="Written by Claude" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="inline text-stamp/70">
                            <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" />
                          </svg>
                        </span>
                      )}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-3.5 text-[15px]">
                      {inv.client_name || <span className="text-faint">No client yet</span>}
                    </td>
                    <td className="figures hidden px-3 py-3.5 text-[14.5px] text-muted md:table-cell">{formatDate(inv.issue_date)}</td>
                    <td className={`figures hidden px-3 py-3.5 text-[14.5px] sm:table-cell ${inv.shown === "overdue" ? "font-semibold text-warn" : "text-muted"}`}>
                      {formatDate(inv.due_date)}
                    </td>
                    <td className="figures px-3 py-3.5 text-right text-[15px] font-semibold">{formatINR(inv.total)}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.shown} />
                      {inv.client_paid_at && inv.status !== "paid" && (
                        <span className="ml-2 text-[12.5px] font-semibold text-paid">Client says paid</span>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-[15px] text-muted">
                      No invoices here. <Link href="/dashboard" className="font-semibold text-carbon underline underline-offset-4">Show all</Link>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {drafts > 0 && filter === "all" && (
            <p className="mt-3 text-[14px] text-muted">
              {drafts} draft{drafts === 1 ? "" : "s"} not sent yet. Open one to check it and send the link to your client.
            </p>
          )}
        </section>
      )}
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy className="animate-pulse">
      <div className="h-4 w-40 rounded bg-rule" />
      <div className="mt-3 h-14 w-72 rounded bg-rule" />
      <div className="mt-10 h-64 rounded bg-sheet" />
    </div>
  );
}

export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard searchParams={props.searchParams as Promise<{ show?: string }>} />
    </Suspense>
  );
}
