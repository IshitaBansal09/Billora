import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/lib/auth";
import { logOut } from "@/app/actions";
import { NavLinks } from "@/components/NavLinks";
import { Wordmark, btn } from "@/components/ui";

async function Account() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className={btn.quiet}>
          Log in
        </Link>
        <Link href="/signup" className={btn.primary + " !py-2"}>
          Sign up free
        </Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-[14px] text-muted md:inline">{user.business_name || user.email}</span>
      <form action={logOut}>
        <button className={btn.quiet}>Log out</button>
      </form>
    </div>
  );
}

async function Nav() {
  const user = await currentUser();
  return user ? <NavLinks /> : null;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="no-print sticky top-0 z-20 border-b border-rule bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-[1120px] items-center gap-6 px-5">
          <Wordmark href="/dashboard" />
          <div className="min-w-0 flex-1">
            <Suspense>
              <Nav />
            </Suspense>
          </div>
          <Suspense>
            <Account />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-24 pt-10">{children}</main>
    </>
  );
}
