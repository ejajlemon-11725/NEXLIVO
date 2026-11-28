"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthUser, clearSession, getSession } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export function Navbar() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const { lang, toggleLang, t } = useI18n();
  const pathname = usePathname();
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

  const navItems = [
    { href: "/", label: t("browse") },
    { href: "/parcel", label: t("sendParcel") },
    { href: "/orders", label: t("myOrders") },
    { href: "/seller", label: t("seller") },
    { href: "/rider", label: t("rider") },
    { href: "/admin", label: t("admin") },
  ];

  return (
    <header className="nex-glass sticky top-0 z-40">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-base font-black text-white shadow-md shadow-emerald-500/30 transition-transform group-hover:rotate-6">
            N
          </span>
          <div className="leading-none">
            <span className="block text-lg font-black tracking-tight text-slate-900">
              NEX<span className="text-emerald-600">LIVO</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Hyperlocal
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5 text-sm">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleLang}
            className="btn-nex-pill ml-1 text-xs"
            title="Switch Language"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {lang === "en" ? "\u09AC\u09BE\u0982\u09B2\u09BE" : "EN"}
          </button>

          {user ? (
            <div className="ml-2 flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 py-1 pl-3 pr-1.5">
              <span className="text-xs font-bold text-emerald-900">
                {user.name} <span className="opacity-70">({user.role})</span>
              </span>
              <button
                onClick={handleLogout}
                className="rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-rose-600 active:scale-95"
              >
                {t("logout")}
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-nex-primary ml-1 px-4 py-1.5 text-xs">
              {t("login")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
