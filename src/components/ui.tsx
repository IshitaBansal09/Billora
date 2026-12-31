import Link from "next/link";
import type { DisplayStatus } from "@/lib/invoices";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="Billora home">
      {/* Two offset sheets: the original over its carbon duplicate. */}
      <span aria-hidden className="relative inline-block h-6 w-5">
        <span className="absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-[2px] bg-duplicate border border-duplicate-deep" />
        <span className="absolute inset-0 rounded-[2px] bg-sheet border border-ink/80">
          <span className="absolute left-[3px] right-[3px] top-[6px] h-px bg-carbon" />
          <span className="absolute left-[3px] right-[6px] top-[10px] h-px bg-carbon/60" />
          <span className="absolute left-[3px] right-[4px] top-[14px] h-px bg-carbon/60" />
        </span>
      </span>
      <span className="type-wide text-[19px] font-extrabold tracking-tight text-ink">Billora</span>
    </Link>
  );
}

const STATUS: Record<DisplayStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "text-muted border-rule bg-paper" },
  sent: { label: "Sent", cls: "text-carbon border-carbon/30 bg-carbon-wash" },
  viewed: { label: "Viewed", cls: "text-carbon-deep border-carbon/50 bg-carbon-wash" },
  overdue: { label: "Overdue", cls: "text-warn border-warn/30 bg-warn-wash" },
  paid: { label: "Paid", cls: "text-paid border-paid/30 bg-paid-wash" },
};

export function StatusBadge({ status, className = "" }: { status: DisplayStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[12.5px] font-semibold ${s.cls} ${className}`}
    >
      {status === "viewed" && (
        <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
      {s.label}
    </span>
  );
}

export function ClaudeMark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-[3px] bg-duplicate px-1.5 py-0.5 text-[12px] font-semibold text-ink ${className}`}>
      <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" />
      </svg>
      Written by Claude
    </span>
  );
}

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-[4px] bg-carbon px-4 py-2.5 text-[15px] font-semibold text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)] hover:bg-carbon-deep active:translate-y-px disabled:opacity-60 disabled:cursor-not-allowed",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-[4px] border border-ink/20 bg-sheet px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-ink/45 active:translate-y-px disabled:opacity-60",
  quiet:
    "inline-flex items-center justify-center gap-2 rounded-[4px] px-3 py-2 text-[15px] font-semibold text-muted hover:text-ink hover:bg-ink/5",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-[4px] px-3 py-2 text-[15px] font-semibold text-stamp hover:bg-stamp/8",
};

export const field =
  "w-full rounded-[4px] border border-rule bg-sheet px-3 py-2.5 text-[15px] text-ink placeholder:text-faint focus:border-carbon focus:outline-none focus:ring-2 focus:ring-carbon/20";

export const label = "block text-[14px] font-semibold text-ink mb-1.5";
