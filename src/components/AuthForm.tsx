"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn, signUp, type FormState } from "@/app/actions";
import { btn, field, label } from "@/components/ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? logIn : signUp, undefined);
  const signup = mode === "signup";
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {signup && (
        <div>
          <label htmlFor="business_name" className={label}>Your name or business name</label>
          <input id="business_name" name="business_name" autoComplete="organization" required className={field} placeholder="Riya Sharma Design" />
        </div>
      )}
      <div>
        <label htmlFor="email" className={label}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={field} />
      </div>
      <div>
        <label htmlFor="password" className={label}>Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          required
          minLength={signup ? 8 : undefined}
          className={field}
        />
        {signup && <p className="mt-1.5 text-[13px] text-faint">At least 8 characters.</p>}
      </div>
      {state?.error && (
        <p role="alert" className="rounded-[4px] bg-stamp/8 px-3 py-2 text-[14.5px] font-semibold text-stamp">
          {state.error}
        </p>
      )}
      <button className={btn.primary + " mt-1 w-full !py-3"} disabled={pending}>
        {pending ? (signup ? "Creating account…" : "Logging in…") : signup ? "Create account" : "Log in"}
      </button>
      <p className="text-center text-[14.5px] text-muted">
        {signup ? "Already have an account? " : "New to Billora? "}
        <Link href={signup ? "/login" : "/signup"} className="font-semibold text-carbon underline underline-offset-4">
          {signup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
