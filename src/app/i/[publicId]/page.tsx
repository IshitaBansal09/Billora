import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { connection } from "next/server";
import { currentUser, getUserById } from "@/lib/auth";
import { displayStatus, getInvoiceByPublicId, recordView, totals } from "@/lib/invoices";
import { formatDate, formatINR } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { Wordmark } from "@/components/ui";
import { ClientActions, PrintButton } from "./ClientActions";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

async function PublicInvoice({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  await connection();
  const { publicId } = await params;
  const { print } = await searchParams;
  const inv = await getInvoiceByPublicId(publicId);
  if (!inv) notFound();
  const owner = await getUserById(inv.user_id);
  if (!owner) notFound();

  // The client opening the link marks it "Viewed". The owner previewing it doesn't.
  const viewer = await currentUser();
  if (viewer?.id !== inv.user_id) await recordView(inv);

  const t = totals(inv);
  const status = displayStatus(inv);
  const isPaid = inv.status === "paid";
  const upiLink = owner.upi_id
    ? `upi://pay?${new URLSearchParams({
        pa: owner.upi_id,
        pn: owner.business_name || "Billora user",
        am: t.total.toFixed(2),
        cu: "INR",
        tn: `Invoice ${inv.number}`,
      }).toString()}`
    : "";
  const qr = upiLink
    ? await QRCode.toDataURL(upiLink, { margin: 1, width: 360, color: { dark: "#161b3d", light: "#ffffff" } })
    : "";

  return (
    <>
      <div className="no-print mb-6 flex items-center justify-between gap-4">
        <p className="text-[15px] text-muted">
          Invoice from <span className="font-semibold text-ink">{owner.business_name}</span>
        </p>
        <PrintButton autoPrint={print === "1"} />
      </div>

      <article className="sheet sheet-duplicate relative">
        {isPaid && (
          <div className="pointer-events-none absolute right-[6%] top-[360px] z-10 sm:top-[215px]">
            <span className="stamp text-[50px] sm:text-[64px]">Paid</span>
          </div>
        )}

        <header className="grid gap-6 border-b border-rule px-6 py-7 sm:grid-cols-2 sm:px-10 sm:py-9">
          <div>
            <p className="type-semiwide text-[21px] font-bold">{owner.business_name}</p>
            {owner.address && <p className="mt-1 whitespace-pre-line text-[14.5px] leading-relaxed text-muted">{owner.address}</p>}
            {owner.gstin && <p className="figures mt-1 text-[14.5px] text-muted">GSTIN {owner.gstin}</p>}
          </div>
          <div className="sm:text-right">
            <p className="type-wide text-[26px] font-extrabold leading-none text-carbon">Invoice</p>
            <p className="figures mt-2 text-[16px] font-semibold">{inv.number}</p>
            <dl className="figures mt-3 grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-1 text-[14.5px] sm:justify-end">
              <dt className="text-muted">Issued</dt>
              <dd>{formatDate(inv.issue_date)}</dd>
              <dt className="text-muted">Due</dt>
              <dd className={status === "overdue" ? "font-semibold text-warn" : ""}>{formatDate(inv.due_date)}</dd>
            </dl>
          </div>
        </header>

        <section className="border-b border-rule px-6 py-6 sm:px-10">
          <p className="text-[14px] font-semibold text-muted">Bill to</p>
          <p className="mt-1 text-[17px] font-semibold">{inv.client_name}</p>
          {inv.client_address && <p className="mt-0.5 whitespace-pre-line text-[14.5px] leading-relaxed text-muted">{inv.client_address}</p>}
          {inv.client_gstin && <p className="figures mt-0.5 text-[14.5px] text-muted">GSTIN {inv.client_gstin}</p>}
        </section>

        <section className="px-6 py-5 sm:px-10">
          <table className="figures w-full border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-[13px] text-muted">
                <th scope="col" className="pb-2 font-semibold">Description</th>
                <th scope="col" className="w-[60px] pb-2 text-right font-semibold">Qty</th>
                <th scope="col" className="hidden w-[110px] pb-2 text-right font-semibold sm:table-cell">Rate</th>
                <th scope="col" className="w-[120px] pb-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((it, i) => (
                <tr key={i} className="border-t border-rule align-top">
                  <td className="whitespace-pre-line py-3 pr-3 leading-snug">{it.description}</td>
                  <td className="py-3 text-right">{it.quantity}</td>
                  <td className="hidden py-3 text-right text-muted sm:table-cell">{formatINR(it.rate)}</td>
                  <td className="py-3 text-right font-semibold">{formatINR(it.quantity * it.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="grid gap-6 border-t border-rule px-6 py-6 sm:grid-cols-[1fr_280px] sm:px-10">
          <div className="text-[14.5px] leading-relaxed text-muted">
            {inv.notes && <p className="whitespace-pre-line">{inv.notes}</p>}
            {owner.bank_details && (
              <p className="mt-3 whitespace-pre-line">
                <span className="font-semibold text-ink">Bank transfer</span>
                <br />
                {owner.bank_details}
              </p>
            )}
          </div>
          <dl className="figures grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[15px]">
            <dt className="text-muted">Subtotal</dt>
            <dd className="text-right">{formatINR(t.subtotal)}</dd>
            {t.discount > 0 && (
              <>
                <dt className="text-muted">Discount</dt>
                <dd className="text-right">−{formatINR(t.discount)}</dd>
              </>
            )}
            <dt className="text-muted">GST {inv.tax_percent}%</dt>
            <dd className="text-right">{formatINR(t.tax)}</dd>
            <div aria-hidden className="col-span-2 mt-2 border-t-2 border-ink" />
            <dt className="pt-1.5 font-semibold">Total</dt>
            <dd className="type-wide pt-1.5 text-right text-[26px] font-extrabold">{formatINR(t.total)}</dd>
          </dl>
        </section>

        {/* The tear-off payment counterfoil */}
        <div className="perforation no-print" aria-hidden />
        <section aria-label="Payment" className="no-print rounded-b-[4px] bg-carbon-wash/60 px-6 pb-8 pt-4 sm:px-10">
          {isPaid ? (
            <div className="py-4">
              <p className="type-semiwide text-[20px] font-bold text-paid">Paid. Thank you.</p>
              <p className="mt-1 text-[15px] text-muted">
                {owner.business_name} received {formatINR(t.total)}
                {inv.paid_at ? ` on ${formatDate(new Date(inv.paid_at).toISOString().slice(0, 10))}` : ""}.
              </p>
            </div>
          ) : (
            <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
              <div>
                <p className="text-[14px] font-semibold text-muted">Amount to pay</p>
                <p className="type-wide figures mt-1 text-[36px] font-extrabold leading-none">{formatINR(t.total)}</p>
                <p className="mt-2 text-[15px] text-muted">
                  Due {formatDate(inv.due_date)}. Reference <span className="figures font-semibold text-ink">{inv.number}</span>.
                </p>
                {owner.upi_id ? (
                  <>
                    <p className="mt-5 text-[15px] leading-relaxed">
                      Scan the code with any UPI app (Google Pay, PhonePe, Paytm, BHIM). The amount is filled in for you.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[14px] text-muted">UPI ID</span>
                      <span className="figures rounded-[3px] bg-sheet px-2 py-1 text-[14.5px] font-semibold">{owner.upi_id}</span>
                      <CopyButton value={owner.upi_id} />
                    </div>
                    <a href={upiLink} className="mr-2 mt-4 inline-flex items-center gap-2 rounded-[4px] bg-carbon px-4 py-2.5 text-[15px] font-semibold text-white sm:hidden">
                      Pay with a UPI app
                    </a>
                  </>
                ) : (
                  <p className="mt-5 text-[15px] leading-relaxed">
                    Pay using the bank details above, or contact {owner.business_name} for payment options.
                  </p>
                )}
                <ClientActions publicId={inv.public_id} alreadyClaimed={Boolean(inv.client_paid_at)} />
              </div>
              {qr && (
                <figure className="justify-self-center rounded-[4px] border border-rule bg-sheet p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt={`UPI QR code to pay ${formatINR(t.total)} to ${owner.business_name}`} width={200} height={200} />
                  <figcaption className="mt-1 text-center text-[12.5px] text-muted">Scan to pay</figcaption>
                </figure>
              )}
            </div>
          )}
        </section>
      </article>
    </>
  );
}

export default function PublicInvoicePage(props: PageProps<"/i/[publicId]">) {
  return (
    <div className="mx-auto w-full max-w-[860px] flex-1 px-5 pb-16 pt-8">
      <Suspense fallback={<div aria-busy className="sheet h-[720px] animate-pulse" />}>
        <PublicInvoice params={props.params} searchParams={props.searchParams as Promise<{ print?: string }>} />
      </Suspense>
      <footer className="no-print mt-12 flex flex-col items-center gap-2 text-center text-[14px] text-muted">
        <Wordmark />
        <p>
          Invoice made with Billora.{" "}
          <Link href="/" className="font-semibold text-carbon underline-offset-4 hover:underline">
            Make yours from Claude
          </Link>
        </p>
      </footer>
    </div>
  );
}
