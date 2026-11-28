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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink-900 bg-volt-400 text-base font-black text-ink-900 shadow-[2px_2px_0_0_#0b1f2a] transition-transform group-hover:-rotate-6">
            N
          </span>
          <div className="leading-none">
            <span className="block text-lg font-black tracking-tight text-ink-900">
              NEX<span className="underline decoration-volt-400 decoration-4 underline-offset-2">LIVO</span>
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-ink-500">
              Ink &amp; Volt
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
                className={`rounded-full border-2 px-3.5 py-1 text-xs font-extrabold transition-all ${
                  active
                    ? "border-ink-900 bg-ink-900 text-volt-400"
                    : "border-transparent text-ink-800 hover:border-ink-900 hover:bg-volt-100"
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
            <div className="ml-2 flex items-center gap-2 rounded-full border-2 border-ink-900 bg-volt-100 py-1 pl-3 pr-1.5">
              <span className="text-xs font-extrabold text-ink-900">
                {user.name} <span className="opacity-75">({user.role})</span>
              </span>
              <button
                onClick={handleLogout}
                className="btn-nex-danger btn-sm !rounded-full"
              >
                {t("logout")}
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-nex-primary btn-sm ml-1">
              {t("login")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
