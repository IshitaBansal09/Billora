import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { displayStatus, getEvents, getInvoice } from "@/lib/invoices";
import { siteOrigin } from "@/lib/origin";
import { InvoiceEditor } from "./InvoiceEditor";

export const metadata: Metadata = { title: "Invoice" };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await requireUser();
  const { id } = await params;
  const inv = await getInvoice(user.id, id);
  if (!inv) notFound();
  const [events, origin] = await Promise.all([getEvents(inv.id), siteOrigin()]);

  return (
    <InvoiceEditor
      key={`${inv.id}:${new Date(inv.updated_at).getTime()}`}
      invoice={{
        id: inv.id,
        number: inv.number,
        public_id: inv.public_id,
        status: inv.status,
        shown: displayStatus(inv),
        created_via: inv.created_via,
        client_name: inv.client_name,
        client_email: inv.client_email,
        client_address: inv.client_address,
        client_gstin: inv.client_gstin,
        issue_date: inv.issue_date,
        due_date: inv.due_date,
        tax_percent: inv.tax_percent,
        discount: inv.discount,
        notes: inv.notes,
        items: inv.items,
        client_paid: Boolean(inv.client_paid_at),
      }}
      origin={origin}
      business={{
        name: user.business_name,
        address: user.address,
        gstin: user.gstin,
        upi_id: user.upi_id,
      }}
      events={events.map((e) => ({ id: e.id, kind: e.kind, detail: e.detail, at: new Date(e.created_at).toISOString() }))}
    />
  );
}

export default function InvoicePage(props: PageProps<"/invoices/[id]">) {
  return (
    <>
      <Link href="/dashboard" className="no-print mb-6 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-muted hover:text-ink">
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        All invoices
      </Link>
      <Suspense fallback={<div aria-busy className="sheet h-[640px] animate-pulse" />}>
        <Editor params={props.params} />
      </Suspense>
    </>
  );
}
