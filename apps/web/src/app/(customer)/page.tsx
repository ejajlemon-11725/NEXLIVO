import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";

interface Store {
  id: string;
  name: string;
  storeType: "FOOD" | "GROCERY";
  description: string | null;
  address: string;
  isOpen: boolean;
  prepTimeMinutes: number;
  minOrderPoisha: number;
  zone: { name: string };
}

async function getStores(): Promise<Store[]> {
  try {
    const res = await fetch(`${API_URL}/stores`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    return data.stores || [];
  } catch {
    return [];
  }
}

export default async function CustomerHomePage() {
  const stores = await getStores();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 p-8 text-white shadow-sm">
        <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
          Tier A MVP • Mirpur & Campus Zone
        </span>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
          Food, Grocery & Parcel — Fast Campus Delivery
        </h1>
        <p className="mt-2 max-w-2xl text-emerald-50">
          Select a store below to customize options, add items to your cart, and checkout with Cash on Delivery.
        </p>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Available Stores ({stores.length})</h2>
          <Link href="/orders" className="text-sm font-semibold text-emerald-600 hover:underline">
            View My Orders →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => (
            <Link
              href={`/stores/${store.id}`}
              key={store.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-500 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {store.storeType}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      store.isOpen ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {store.isOpen ? `Open • ${store.prepTimeMinutes}m` : "Closed"}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{store.name}</h3>
                <p className="mt-1 text-sm text-slate-600">{store.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>{store.address}</span>
                <span>Min: {formatBdt(store.minOrderPoisha)}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}