"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function CustomerHero({ activeType }: { activeType?: string }) {
  const { t } = useI18n();

  return (
    <section className="nex-panel-dark p-8 sm:p-10">
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />

      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-300 backdrop-blur-sm">
            <span className="nex-live" />
            {t("heroBadge")}
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
            {t("heroTitle")}
          </h1>
          <p className="mt-3 text-sm text-indigo-100/80 sm:text-base">{t("heroSub")}</p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href="/"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                !activeType
                  ? "bg-orange-500 text-white shadow-lg shadow-orange-500/35"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("allStores")}
            </Link>
            <Link
              href="/?type=FOOD"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                activeType === "FOOD"
                  ? "bg-orange-500 text-white shadow-lg shadow-orange-500/35"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("foodDelivery")}
            </Link>
            <Link
              href="/?type=GROCERY"
              className={`rounded-full px-5 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                activeType === "GROCERY"
                  ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/35"
                  : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {t("groceryMart")}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 text-center backdrop-blur-md">
          <div>
            <p className="text-lg font-black text-orange-300">15m</p>
            <p className="text-[11px] font-medium text-indigo-100/75">Avg Prep</p>
          </div>
          <div className="border-x border-white/15 px-3">
            <p className="text-lg font-black text-orange-300">COD / SBX</p>
            <p className="text-[11px] font-medium text-indigo-100/75">Dual Pay</p>
          </div>
          <div>
            <p className="text-lg font-black text-emerald-300">N\u00B7LIVE</p>
            <p className="text-[11px] font-medium text-indigo-100/75">Socket Sync</p>
          </div>
        </div>
      </div>
    </section>
  );
}
