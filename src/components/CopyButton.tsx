"use client";

import { useState } from "react";

export function CopyButton({
  value,
  label = "Copy",
  className = "",
  variant = "light",
}: {
  value: string;
  label?: string;
  className?: string;
  variant?: "light" | "dark";
}) {
  const [copied, setCopied] = useState(false);
  const base =
    variant === "dark"
      ? "bg-white/10 text-white hover:bg-white/20 border-white/15"
      : "bg-sheet text-ink hover:border-ink/45 border-ink/20";
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = value;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-[13.5px] font-semibold ${base} ${className}`}
      aria-live="polite"
    >
      {copied ? (
        <>
          <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          Copied
        </>
      ) : (
        <>
          <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="8" y="8" width="12" height="12" rx="2" />
            <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
          </svg>
          {label}
        </>
      )}
    </button>
  );
}
