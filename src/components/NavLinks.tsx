"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Invoices", match: ["/dashboard", "/invoices"] },
  { href: "/connect", label: "Connect to Claude", match: ["/connect"] },
  { href: "/settings", label: "Settings", match: ["/settings"] },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = l.match.some((m) => path.startsWith(m));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`relative whitespace-nowrap px-3 py-2 text-[14.5px] font-semibold ${
              active ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {l.label}
            {active && <span className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-t bg-carbon" />}
          </Link>
        );
      })}
    </nav>
  );
}
