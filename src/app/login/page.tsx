import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell title="Log in" lede="See your invoices, and who has opened and paid them.">
      <AuthForm mode="login" />
    </AuthShell>
  );
}
