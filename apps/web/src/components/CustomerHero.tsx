"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function CustomerHero({ activeType }: { activeType?: string }) {
  const { t } = useI18n();

  return (
    <section className="nex-panel-dark p-8 sm:p-10">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-volt-400 bg-ink-800 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-volt-400">
            <span className="nex-live" />
            {t("heroBadge")}
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-tight">
            {t("heroTitle")}
          </h1>
          <p className="mt-3 text-sm text-ink-200 sm:text-base">{t("heroSub")}</p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href="/"
              className={`btn-nex-pill ${!activeType ? "!bg-volt-400 !text-ink-900" : ""}`}
            >
              {t("allStores")}
            </Link>
            <Link
              href="/?type=FOOD"
              className={`btn-nex-pill ${activeType === "FOOD" ? "!bg-tiger-500 !text-ink-900" : ""}`}
            >
              {t("foodDelivery")}
            </Link>
            <Link
              href="/?type=GROCERY"
              className={`btn-nex-pill ${activeType === "GROCERY" ? "!bg-volt-400 !text-ink-900" : ""}`}
            >
              {t("groceryMart")}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 rounded-2xl border-2 border-volt-400 bg-ink-800 p-3.5 text-center">
          <div>
            <p className="text-lg font-black text-volt-400">15m</p>
            <p className="text-[11px] font-bold text-ink-200">Avg Prep</p>
          </div>
          <div className="border-x border-ink-600 px-3">
            <p className="text-lg font-black text-volt-400">COD / SBX</p>
            <p className="text-[11px] font-bold text-ink-200">Dual Pay</p>
          </div>
          <div>
            <p className="text-lg font-black text-volt-400">N?LIVE</p>
            <p className="text-[11px] font-bold text-ink-200">Socket Sync</p>
          </div>
        </div>
      </div>
    </section>
  );
}
