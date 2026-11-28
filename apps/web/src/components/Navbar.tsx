"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthUser, clearSession, getSession } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useRouter } from "next/navigation";

export function Navbar() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const { lang, toggleLang, t } = useI18n();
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
          <Link href="/" className="hover:text-emerald-600">{t("browse")}</Link>
          <Link href="/parcel" className="hover:text-emerald-600">{t("sendParcel")}</Link>
          <Link href="/orders" className="hover:text-emerald-600">{t("myOrders")}</Link>
          <Link href="/seller" className="hover:text-emerald-600">{t("seller")}</Link>
          <Link href="/rider" className="hover:text-emerald-600">{t("rider")}</Link>
          <Link href="/admin" className="hover:text-emerald-600">{t("admin")}</Link>

          <button
            type="button"
            onClick={toggleLang}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-emerald-500 hover:text-emerald-700"
          >
            {lang === "en" ? "\u09AC\u09BE\u0982\u09B2\u09BE" : "EN"}
          </button>

          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                {user.name} ({user.role})
              </span>
              <button
                onClick={handleLogout}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                {t("logout")}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {t("login")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
