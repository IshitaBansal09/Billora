import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <AuthShell title="Create your account" lede="Free for your first 5 invoices every month. No card needed.">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
