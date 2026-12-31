import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { siteOrigin } from "@/lib/origin";
import { currentUser } from "@/lib/auth";
import { regenerateToken } from "@/app/actions";
import { timeAgo } from "@/lib/format";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CopyButton } from "@/components/CopyButton";
import { btn } from "@/components/ui";
import { ConnectTabs } from "./ConnectTabs";

export const metadata: Metadata = { title: "Connect to Claude" };

const SAMPLE_PROMPT =
  "Create an invoice for Acme Studio: logo design ₹15,000, two social media banners at ₹3,000 each, 18% GST, due in 15 days.";

const EXAMPLES = [
  "Turn this email from my client into an invoice: …",
  "Invoice Ravi again for this month's retainer, same as last time.",
  "Which invoices are still unpaid?",
  "Add a ₹2,000 rush fee to INV-004.",
  "Acme paid. Mark INV-003 as paid.",
  "Write polite reminder emails for all my overdue invoices.",
];

async function Connect({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  await connection();
  const [user, base, { welcome }] = await Promise.all([currentUser(), siteOrigin(), searchParams]);
  const token = user?.mcp_token ?? "YOUR_TOKEN";
  const serverUrl = `${base}/api/mcp`;
  const connected = Boolean(user?.last_mcp_call_at);

  return (
    <>
      {user && !connected && <AutoRefresh every={4000} />}
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="max-w-[720px]">
          {welcome && (
            <p className="mb-6 rounded-[4px] bg-paid-wash px-4 py-3 text-[15px] font-semibold text-paid">
              Your account is ready. One last step: connect Billora to Claude.
            </p>
          )}
          <h1 className="type-wide text-[clamp(30px,4.5vw,42px)] font-extrabold leading-[1.08]">Connect Billora to Claude</h1>
          <p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-muted">
            Once connected, you make invoices by telling Claude what you billed. Do this once. It takes about a minute.
          </p>

          {user ? (
            <div className="mt-6 flex items-center gap-3" role="status" aria-live="polite">
              {connected ? (
                <span className="inline-flex items-center gap-2 rounded-[4px] bg-paid-wash px-3 py-2 text-[15px] font-semibold text-paid">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-paid" />
                  Connected. Claude last used Billora {timeAgo(user.last_mcp_call_at!)}.
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-[4px] bg-ink/[0.05] px-3 py-2 text-[15px] font-semibold text-muted">
                  <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-faint motion-reduce:animate-none" />
                  Not connected yet. This changes as soon as Claude reaches Billora.
                </span>
              )}
            </div>
          ) : (
            <p className="mt-6 rounded-[4px] border border-carbon/25 bg-carbon-wash px-4 py-3 text-[15px]">
              <Link href="/signup" className="font-semibold text-carbon underline underline-offset-4">Sign up free</Link> to get your
              personal link and command. The steps below show what you&apos;ll do.
            </p>
          )}

          <div className="mt-10">
            <ConnectTabs url={`${serverUrl}/${token}`} serverUrl={serverUrl} token={token} signedIn={Boolean(user)} samplePrompt={SAMPLE_PROMPT} />
          </div>
        </div>

        <aside className="flex flex-col gap-8 lg:pt-2">
          <section>
            <h2 className="text-[16px] font-bold">What you can ask Claude</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {EXAMPLES.map((e) => (
                <li key={e} className="flex items-start gap-2 rounded-[4px] border border-rule bg-sheet p-3">
                  <p className="flex-1 text-[14px] leading-snug">{e}</p>
                  <CopyButton value={e} label="" className="!px-2" />
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold">If something isn&apos;t working</h2>
            <dl className="mt-3 flex flex-col gap-3 text-[14px] leading-relaxed">
              <div>
                <dt className="font-semibold">Claude doesn&apos;t mention Billora</dt>
                <dd className="text-muted">Check that Billora is switched on in the chat&apos;s + menu.</dd>
              </div>
              <div>
                <dt className="font-semibold">Claude says the connection failed</dt>
                <dd className="text-muted">Copy the link again. It may have been cut off when pasting.</dd>
              </div>
              <div>
                <dt className="font-semibold">You shared your link by mistake</dt>
                <dd className="text-muted">Make a new one. The old link and command stop working straight away.</dd>
              </div>
            </dl>
            {user && (
              <form action={regenerateToken} className="mt-4">
                <button className={btn.secondary + " !py-2 !text-[14px]"}>Make a new link</button>
              </form>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

export default function ConnectPage(props: PageProps<"/connect">) {
  return (
    <Suspense fallback={<div aria-busy className="h-96 animate-pulse rounded bg-rule/40" />}>
      <Connect searchParams={props.searchParams as Promise<{ welcome?: string }>} />
    </Suspense>
  );
}
