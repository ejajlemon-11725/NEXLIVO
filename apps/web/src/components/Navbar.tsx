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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-base font-black text-white shadow-md shadow-orange-500/25 transition-transform group-hover:scale-105">
            N
          </span>
          <div className="leading-none">
            <span className="block text-lg font-black tracking-tight text-indigo-950">
              NEX<span className="text-orange-500">LIVO</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Campus &amp; City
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
                    ? "bg-indigo-950 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-indigo-950"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleLang}
            className="btn-nex-pill ml-1"
            title="Switch Language"
          >
            <span className="nex-live" />
            {lang === "en" ? "\u09AC\u09BE\u0982\u09B2\u09BE" : "EN"}
          </button>

          {user ? (
            <div className="ml-2 flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5">
              <span className="text-xs font-bold text-slate-700">
                {user.name} <span className="text-slate-400">({user.role})</span>
              </span>
              <button
                onClick={handleLogout}
                className="btn-nex-danger btn-sm !rounded-full"
              >
                {t("logout")}
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-nex-primary btn-sm ml-1 !rounded-full">
              {t("login")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
