import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings" };

async function Settings() {
  await connection();
  const u = await requireUser();
  return (
    <SettingsForm
      values={{
        business_name: u.business_name,
        address: u.address,
        gstin: u.gstin,
        upi_id: u.upi_id,
        bank_details: u.bank_details,
        invoice_prefix: u.invoice_prefix,
        default_tax: u.default_tax,
        default_due_days: u.default_due_days,
        email: u.email,
      }}
    />
  );
}

export default function SettingsPage() {
  return (
    <>
      <h1 className="type-wide mb-8 text-[34px] font-extrabold leading-none">Settings</h1>
      <Suspense fallback={<div aria-busy className="h-96 animate-pulse rounded bg-rule/40" />}>
        <Settings />
      </Suspense>
    </>
  );
}
