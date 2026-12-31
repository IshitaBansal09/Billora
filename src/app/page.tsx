import Link from "next/link";
import { Wordmark, btn } from "@/components/ui";

const SAMPLE = {
  from: "Riya Sharma Design",
  to: "Acme Studio",
  number: "INV-014",
  items: [
    { d: "Logo design, 3 concepts and final files", q: 1, r: 15000 },
    { d: "Social media banners", q: 2, r: 3000 },
  ],
};
const sub = SAMPLE.items.reduce((s, i) => s + i.q * i.r, 0);
const tax = sub * 0.18;
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function HeroSheet() {
  return (
    <div className="relative mx-auto w-full max-w-[460px] pt-16">
      {/* The request, as typed into Claude */}
      <div className="absolute left-[-6px] top-0 z-20 max-w-[330px] rotate-[-1.5deg] rounded-[10px] rounded-bl-[2px] bg-ink px-4 py-3 text-[14.5px] leading-snug text-white shadow-[0_10px_24px_-12px_rgba(22,27,61,0.6)] sm:left-[-28px]">
        <span className="mb-1 block text-[12.5px] font-semibold text-white/55">You, in Claude</span>
        Bill Acme for the logo, ₹15k, and the two banners at 3k each. Usual GST.
      </div>

      <div className="sheet sheet-duplicate relative px-6 pb-6 pt-9 sm:px-8">
        <div className="pointer-events-none absolute left-[34%] top-[150px] z-10">
          <span className="stamp stamp-press text-[42px] [animation-delay:900ms]">Paid</span>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="type-semiwide text-[16px] font-bold">{SAMPLE.from}</p>
            <p className="mt-0.5 text-[13px] text-muted">Bill to {SAMPLE.to}</p>
          </div>
          <div className="text-right">
            <p className="type-wide text-[18px] font-extrabold text-carbon">Invoice</p>
            <p className="figures text-[13px] font-semibold">{SAMPLE.number}</p>
          </div>
        </div>
        <table className="figures mt-6 w-full text-[13.5px]">
          <tbody>
            {SAMPLE.items.map((it) => (
              <tr key={it.d} className="border-t border-rule align-top">
                <td className="py-2.5 pr-3 leading-snug">
                  {it.d}
                  {it.q > 1 && <span className="text-muted"> × {it.q}</span>}
                </td>
                <td className="py-2.5 text-right font-semibold">{inr(it.q * it.r)}</td>
              </tr>
            ))}
            <tr className="border-t border-rule text-muted">
              <td className="py-2">GST 18%</td>
              <td className="py-2 text-right">{inr(tax)}</td>
            </tr>
            <tr className="border-t-2 border-ink">
              <td className="pt-3 font-semibold">Total</td>
              <td className="type-wide pt-3 text-right text-[20px] font-extrabold">{inr(sub + tax)}</td>
            </tr>
          </tbody>
        </table>
        <div className="perforation -mx-6 mt-5 sm:-mx-8" aria-hidden />
        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="text-[13px] leading-snug text-muted">
            <span className="block font-semibold text-ink">Opened by Acme</span>
            Paid by UPI 2 days later
          </div>
          {/* A stylised QR block */}
          <div aria-hidden className="grid h-14 w-14 grid-cols-5 gap-[2px] rounded-[3px] border border-rule bg-sheet p-1">
            {[1,1,0,1,1, 1,0,1,0,1, 0,1,1,1,0, 1,0,1,0,1, 1,1,0,1,1].map((on, i) => (
              <span key={i} className={on ? "bg-ink" : ""} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-[1120px] items-center gap-6 px-5 py-5">
        <Wordmark />
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          <a href="#how" className={btn.quiet + " hidden sm:inline-flex"}>How it works</a>
          <a href="#pricing" className={btn.quiet + " hidden sm:inline-flex"}>Pricing</a>
          <Link href="/login" className={btn.quiet}>Log in</Link>
          <Link href="/signup" className={btn.primary + " !py-2"}>Sign up free</Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-[1120px] items-center gap-14 px-5 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-16">
          <div>
            <h1 className="type-wide text-[clamp(36px,4.8vw,56px)] font-extrabold leading-[1.02] tracking-[-0.02em]">
              Tell Claude what you billed. Your client gets an invoice they can pay.
            </h1>
            <p className="mt-6 max-w-[46ch] text-[18px] leading-relaxed text-muted">
              Billora connects to the Claude you already use. Claude writes the invoice. Billora sends it as a link,
              shows you when your client opens it, and lets them pay by UPI in one scan.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className={btn.primary + " !px-5 !py-3 !text-[16px]"}>Create your free account</Link>
              <Link href="/connect" className={btn.secondary + " !px-5 !py-3 !text-[16px]"}>See how to connect Claude</Link>
            </div>
            <p className="mt-4 text-[14px] text-faint">Free for 5 invoices a month. Works with Claude Desktop, claude.ai and Claude Code.</p>
          </div>
          <HeroSheet />
        </section>

        <section id="how" className="border-y border-rule bg-sheet">
          <div className="mx-auto max-w-[1120px] px-5 py-20">
            <h2 className="type-wide max-w-[20ch] text-[clamp(28px,3.6vw,40px)] font-extrabold leading-[1.08]">From a sentence to money in your account</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {[
                {
                  t: "Ask Claude",
                  b: "Type what you did, paste a client's email, or drop in a photo of a handwritten bill. Claude turns it into clean line items with GST.",
                },
                {
                  t: "Check it in Billora",
                  b: "The draft appears in your dashboard. Fix a price or a date if you need to, then send the link on WhatsApp or email.",
                },
                {
                  t: "Your client pays",
                  b: "They open the link, scan the UPI code, and you see it move from Sent to Viewed to Paid. No chasing in the dark.",
                },
              ].map((s, i) => (
                <li key={s.t} className="border-t-2 border-ink pt-5">
                  <span className="type-wide figures text-[15px] font-extrabold text-carbon">Step {i + 1}</span>
                  <h3 className="mt-2 text-[21px] font-bold">{s.t}</h3>
                  <p className="mt-2 text-[16px] leading-relaxed text-muted">{s.b}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1120px] gap-12 px-5 py-20 md:grid-cols-2">
          <div>
            <h2 className="type-wide text-[clamp(28px,3.6vw,40px)] font-extrabold leading-[1.08]">Claude writes it. Billora does the rest.</h2>
            <p className="mt-4 max-w-[48ch] text-[17px] leading-relaxed text-muted">
              Claude is great at turning messy notes into a neat invoice. But when the chat ends, the invoice is just text.
              Billora is where it lives, gets paid, and gets remembered.
            </p>
          </div>
          <dl className="grid gap-6 sm:grid-cols-2">
            {[
              ["A link your client can open", "No attachments and no app to install. It works on any phone."],
              ["Know when it's seen", "See the moment your client opens the invoice."],
              ["UPI payment built in", "A QR code with the exact amount and invoice number filled in."],
              ["Numbers and clients, remembered", "Invoice numbers count up. Claude can reuse past clients' details."],
            ].map(([t, b]) => (
              <div key={t} className="border-l-2 border-duplicate-deep pl-4">
                <dt className="text-[16.5px] font-bold">{t}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="pricing" className="border-t border-rule">
          <div className="mx-auto max-w-[1120px] px-5 py-20">
            <h2 className="type-wide text-[clamp(28px,3.6vw,40px)] font-extrabold leading-[1.08]">Pricing</h2>
            <p className="mt-3 text-[17px] text-muted">You already pay for Claude. Billora doesn&apos;t charge you for AI.</p>
            <div className="mt-10 grid max-w-[820px] gap-6 sm:grid-cols-2">
              <div className="sheet p-7">
                <h3 className="text-[18px] font-bold">Free</h3>
                <p className="type-wide mt-2 text-[40px] font-extrabold leading-none">₹0</p>
                <ul className="mt-5 flex flex-col gap-2 text-[15.5px] text-muted">
                  <li>5 invoices a month</li>
                  <li>Client links and UPI QR codes</li>
                  <li>See when invoices are opened</li>
                </ul>
                <Link href="/signup" className={btn.secondary + " mt-7 w-full"}>Start free</Link>
              </div>
              <div className="sheet sheet-duplicate p-7">
                <h3 className="text-[18px] font-bold">Pro</h3>
                <p className="type-wide mt-2 text-[40px] font-extrabold leading-none">
                  ₹299<span className="text-[17px] font-semibold text-muted"> a month</span>
                </p>
                <ul className="mt-5 flex flex-col gap-2 text-[15.5px] text-muted">
                  <li>Unlimited invoices and quotes</li>
                  <li>Your logo, no Billora footer</li>
                  <li>Automatic payment reminders</li>
                </ul>
                <Link href="/signup" className={btn.primary + " mt-7 w-full"}>Start with Pro</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 py-8 text-[14px] text-muted sm:flex-row sm:items-center">
          <Wordmark />
          <p className="sm:ml-auto">Invoices for freelancers and small studios in India.</p>
        </div>
      </footer>
    </>
  );
}
