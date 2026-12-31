"use client";

import { useEffect, useState, useTransition } from "react";
import { clientSaysPaid } from "@/app/actions";

export function ClientActions({ publicId, alreadyClaimed }: { publicId: string; alreadyClaimed: boolean }) {
  const [claimed, setClaimed] = useState(alreadyClaimed);
  const [pending, start] = useTransition();
  if (claimed) {
    return (
      <p className="mt-5 rounded-[3px] bg-paid-wash px-3 py-2 text-[14.5px] font-semibold text-paid" role="status">
        Thanks. We&apos;ve let them know you&apos;ve paid. They&apos;ll confirm once it arrives.
      </p>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await clientSaysPaid(publicId);
          setClaimed(true);
        })
      }
      className="mt-5 inline-flex items-center gap-2 rounded-[4px] border border-ink/20 bg-sheet px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-ink/45 disabled:opacity-60"
    >
      I&apos;ve paid
    </button>
  );
}

export function PrintButton({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    if (autoPrint) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [autoPrint]);
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[4px] border border-ink/20 bg-sheet px-3 py-2 text-[14px] font-semibold text-ink hover:border-ink/45"
    >
      <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />
      </svg>
      Download PDF
    </button>
  );
}
