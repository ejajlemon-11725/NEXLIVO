"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Lang = "en" | "bn";

const DICT = {
  en: {
    browse: "Browse",
    sendParcel: "Send Parcel",
    myOrders: "My Orders",
    seller: "Seller",
    rider: "Rider",
    admin: "Admin",
    login: "Login",
    logout: "Logout",
    heroBadge: "TIER B PILOT \u2022 MIRPUR & CAMPUS ZONE",
    heroTitle: "Food, Grocery & Parcel \u2014 Fast Campus Delivery",
    heroSub: "Order hot meals, daily groceries by weight/unit, or book instant point-to-point parcels.",
    allStores: "All Stores",
    foodDelivery: "Food Delivery",
    groceryMart: "Grocery Mart",
    viewMyOrders: "View My Orders \u2192",
  },
  bn: {
    browse: "\u09B8\u09CD\u099F\u09CB\u09B0 \u09A6\u09C7\u0996\u09C1\u09A8",
    sendParcel: "\u09AA\u09BE\u09B0\u09CD\u09B8\u09C7\u09B2 \u09AA\u09BE\u09A0\u09BE\u09A8",
    myOrders: "\u0986\u09AE\u09BE\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
    seller: "\u09B8\u09C7\u09B2\u09BE\u09B0",
    rider: "\u09B0\u09BE\u0987\u09A1\u09BE\u09B0",
    admin: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8",
    login: "\u09B2\u0997\u0987\u09A8",
    logout: "\u09B2\u0997\u0986\u0989\u099F",
    heroBadge: "\u099F\u09BF\u09DF\u09BE\u09B0 \u09AC\u09BF \u09AA\u09BE\u0987\u09B2\u099F \u2022 \u09AE\u09BF\u09B0\u09AA\u09C1\u09B0 \u0993 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u099C\u09CB\u09A8",
    heroTitle: "\u0996\u09BE\u09AC\u09BE\u09B0, \u0997\u09CD\u09B0\u09CB\u09B8\u09BE\u09B0\u09BF \u0993 \u09AA\u09BE\u09B0\u09CD\u09B8\u09C7\u09B2 \u2014 \u09A6\u09CD\u09B0\u09C1\u09A4 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09BE\u09B8 \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF",
    heroSub: "\u0997\u09B0\u09AE \u0996\u09BE\u09AC\u09BE\u09B0, \u0993\u099C\u09A8 \u09AC\u09BE \u0987\u0989\u09A8\u09BF\u099F \u0985\u09A8\u09C1\u09AF\u09BE\u09DF\u09C0 \u09A8\u09BF\u09A4\u09CD\u09AF\u09AA\u09A3\u09CD\u09AF, \u0985\u09A5\u09AC\u09BE \u09A4\u09BE\u09CE\u0995\u09CD\u09B7\u09A3\u09BF\u0995 \u09AA\u09BE\u09B0\u09CD\u09B8\u09C7\u09B2 \u09AC\u09C1\u0995 \u0995\u09B0\u09C1\u09A8\u0964",
    allStores: "\u09B8\u09AC \u09B8\u09CD\u099F\u09CB\u09B0",
    foodDelivery: "\u09AB\u09C1\u09A1 \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF",
    groceryMart: "\u0997\u09CD\u09B0\u09CB\u09B8\u09BE\u09B0\u09BF \u09AE\u09BE\u09B0\u09CD\u099F",
    viewMyOrders: "\u0986\u09AE\u09BE\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A6\u09C7\u0996\u09C1\u09A8 \u2192",
  },
} as const;

export type DictKey = keyof typeof DICT.en;

interface I18nContextValue {
  lang: Lang;
  toggleLang: () => void;
  t: (key: DictKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  toggleLang: () => {},
  t: (key) => DICT.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");

  useEffect(() => {
    const saved = localStorage.getItem("nexlivo_lang") as Lang | null;
    if (saved === "bn" || saved === "en") setLang(saved);
  }, []);

  const toggleLang = () => {
    setLang((prev) => {
      const next = prev === "en" ? "bn" : "en";
      localStorage.setItem("nexlivo_lang", next);
      return next;
    });
  };

  const t = (key: DictKey) => DICT[lang][key] || DICT.en[key];

  return (
    <I18nContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
