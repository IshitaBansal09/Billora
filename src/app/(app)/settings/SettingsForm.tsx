"use client";

import { useActionState } from "react";
import { saveSettings, type FormState } from "@/app/actions";
import { btn, field, label } from "@/components/ui";

type Values = {
  business_name: string;
  address: string;
  gstin: string;
  upi_id: string;
  bank_details: string;
  invoice_prefix: string;
  default_tax: number;
  default_due_days: number;
  email: string;
};

function Group({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t border-rule py-8 md:grid-cols-[240px_1fr]">
      <legend className="sr-only">{title}</legend>
      <div>
        <h2 className="text-[17px] font-bold">{title}</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">{help}</p>
      </div>
      <div className="grid max-w-[520px] gap-5">{children}</div>
    </fieldset>
  );
}

export function SettingsForm({ values }: { values: Values }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, undefined);
  return (
    <form action={action}>
      <Group title="Your business" help="Shown at the top of every invoice.">
        <div>
          <label htmlFor="business_name" className={label}>Business or your name</label>
          <input id="business_name" name="business_name" defaultValue={values.business_name} required className={field} />
        </div>
        <div>
          <label htmlFor="address" className={label}>Address</label>
          <textarea id="address" name="address" rows={3} defaultValue={values.address} className={field + " resize-none"} />
        </div>
        <div>
          <label htmlFor="gstin" className={label}>GSTIN <span className="font-normal text-faint">(optional)</span></label>
          <input id="gstin" name="gstin" defaultValue={values.gstin} className={field + " figures uppercase"} placeholder="29ABCDE1234F1Z5" />
        </div>
      </Group>

      <Group title="Getting paid" help="Clients see a UPI QR code with the amount filled in, plus these bank details.">
        <div>
          <label htmlFor="upi_id" className={label}>UPI ID</label>
          <input id="upi_id" name="upi_id" defaultValue={values.upi_id} className={field} placeholder="yourname@okhdfcbank" />
        </div>
        <div>
          <label htmlFor="bank_details" className={label}>Bank details <span className="font-normal text-faint">(optional)</span></label>
          <textarea id="bank_details" name="bank_details" rows={3} defaultValue={values.bank_details} className={field + " resize-none"} placeholder={"Account name, number, IFSC"} />
        </div>
      </Group>

      <Group title="Invoice defaults" help="Claude uses these when you don't say otherwise.">
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="invoice_prefix" className={label}>Number prefix</label>
            <input id="invoice_prefix" name="invoice_prefix" defaultValue={values.invoice_prefix} className={field + " figures"} />
          </div>
          <div>
            <label htmlFor="default_tax" className={label}>GST %</label>
            <input id="default_tax" name="default_tax" inputMode="decimal" defaultValue={values.default_tax} className={field + " figures"} />
          </div>
          <div>
            <label htmlFor="default_due_days" className={label}>Due after (days)</label>
            <input id="default_due_days" name="default_due_days" inputMode="numeric" defaultValue={values.default_due_days} className={field + " figures"} />
          </div>
        </div>
      </Group>

      <div className="sticky bottom-0 flex items-center gap-4 border-t border-rule bg-paper/95 py-4 backdrop-blur">
        <button className={btn.primary} disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
        <p role="status" aria-live="polite" className={`text-[14.5px] font-semibold ${state?.error ? "text-stamp" : "text-paid"}`}>
          {state?.error ?? state?.ok}
        </p>
        <p className="ml-auto hidden text-[14px] text-faint sm:block">Signed in as {values.email}</p>
      </div>
    </form>
  );
}
