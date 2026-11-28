"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthUser, clearSession, getSession } from "@/lib/auth";
import { useRouter } from "next/navigation";

export function Navbar() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const router = useRouter();

  useEffect(() => {
    const sync = () => setUser(getSession().user);
    sync();
    window.addEventListener("nexlivo-auth-change", sync);
    return () => window.removeEventListener("nexlivo-auth-change", sync);
  }, []);

  const handleLogout = () => {
    clearSession();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-xl font-extrabold tracking-tight text-emerald-600">
          NEXLIVO
        </Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600">
          <Link href="/" className="hover:text-emerald-600">Browse</Link>
          <Link href="/parcel" className="hover:text-emerald-600">Send Parcel</Link>
          <Link href="/orders" className="hover:text-emerald-600">My Orders</Link>
          <Link href="/seller" className="hover:text-emerald-600">Seller</Link>
          <Link href="/rider" className="hover:text-emerald-600">Rider</Link>
          <Link href="/admin" className="hover:text-emerald-600">Admin</Link>
          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                {user.name} ({user.role})
              </span>
              <button
                onClick={handleLogout}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}