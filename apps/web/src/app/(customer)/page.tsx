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
          Order from verified campus kitchens, daily grocery shops, or send instant point-to-point parcels with Cash on Delivery.
        </p>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Available Stores ({stores.length})</h2>
          <span className="text-xs text-slate-500">Live from PostgreSQL via /api/v1/stores</span>
        </div>

        {stores.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No stores loaded. Make sure @nexlivo/api is running on port 4000.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stores.map((store) => (
              <div
                key={store.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-400"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      {store.storeType}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {store.prepTimeMinutes} mins • {store.zone.name}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{store.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{store.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{store.address}</span>
                  <span>Min: {formatBdt(store.minOrderPoisha)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}