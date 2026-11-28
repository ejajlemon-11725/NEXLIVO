"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function CustomerHero({ activeType }: { activeType?: string }) {
  const { t } = useI18n();

  return (
    <section className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 p-8 text-white shadow-sm">
      <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
        {t("heroBadge")}
      </span>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{t("heroTitle")}</h1>
      <p className="mt-2 max-w-2xl text-emerald-50">{t("heroSub")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/"
          className={`rounded-lg px-4 py-2 text-xs font-bold ${
            !activeType ? "bg-white text-emerald-700" : "bg-white/15 text-white hover:bg-white/25"
          }`}
        >
          {t("allStores")}
        </Link>
        <Link
          href="/?type=FOOD"
          className={`rounded-lg px-4 py-2 text-xs font-bold ${
            activeType === "FOOD" ? "bg-white text-emerald-700" : "bg-white/15 text-white hover:bg-white/25"
          }`}
        >
          {t("foodDelivery")}
        </Link>
        <Link
          href="/?type=GROCERY"
          className={`rounded-lg px-4 py-2 text-xs font-bold ${
            activeType === "GROCERY" ? "bg-white text-emerald-700" : "bg-white/15 text-white hover:bg-white/25"
          }`}
        >
          {t("groceryMart")}
        </Link>
      </div>
    </section>
  );
}
