import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { CustomerHero } from "@/components/CustomerHero";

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

async function getStores(type?: string): Promise<Store[]> {
  try {
    const query = type && ["FOOD", "GROCERY"].includes(type) ? `?type=${type}` : "";
    const res = await fetch(`${API_URL}/stores${query}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    return data.stores || [];
  } catch {
    return [];
  }
}

export default async function CustomerHomePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const stores = await getStores(type);

  return (
    <div className="space-y-8">
      <CustomerHero activeType={type} />

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            {type === "GROCERY" ? "Grocery Stores" : type === "FOOD" ? "Restaurants" : "All Stores"} ({stores.length})
          </h2>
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
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                      store.storeType === "GROCERY"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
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