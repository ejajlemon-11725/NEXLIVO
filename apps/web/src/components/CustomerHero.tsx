"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function CustomerHero({ activeType }: { activeType?: string }) {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-900 p-8 text-white shadow-xl shadow-emerald-950/15 sm:p-10">
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-teal-300/15 blur-3xl" />

      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            {t("heroBadge")}
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
            {t("heroTitle")}
          </h1>
          <p className="mt-3 text-sm text-slate-300 sm:text-base">{t("heroSub")}</p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href="/"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                !activeType
                  ? "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-400/30"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("allStores")}
            </Link>
            <Link
              href="/?type=FOOD"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                activeType === "FOOD"
                  ? "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-400/30"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("foodDelivery")}
            </Link>
            <Link
              href="/?type=GROCERY"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                activeType === "GROCERY"
                  ? "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-400/30"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("groceryMart")}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/15 bg-white/5 p-3.5 backdrop-blur-md text-center">
          <div>
            <p className="text-lg font-black text-emerald-400">15m</p>
            <p className="text-[11px] text-slate-300">Avg Prep</p>
          </div>
          <div className="border-x border-white/10 px-3">
            <p className="text-lg font-black text-emerald-400">COD / SBX</p>
            <p className="text-[11px] text-slate-300">Dual Pay</p>
          </div>
          <div>
            <p className="text-lg font-black text-emerald-400">Live</p>
            <p className="text-[11px] text-slate-300">Socket Sync</p>
          </div>
        </div>
      </div>
    </section>
  );
}
