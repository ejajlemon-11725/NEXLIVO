"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getSocket } from "@/lib/socket";

interface Product {
  id: string;
  name: string;
  pricePoisha: number;
  unit: string;
  stockQty: number;
  isAvailable: boolean;
  category?: { name: string } | null;
  optionGroups: { id: string; name: string; options: { id: string; name: string; extraPricePoisha: number }[] }[];
}

interface Store {
  id: string;
  name: string;
  storeType: string;
  address: string;
  isOpen: boolean;
  categories: { id: string; name: string }[];
  products: Product[];
}

interface StoreOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalPoisha: number;
  deliveryAddress: string;
  customer: { name: string; phone: string };
  rider?: { name: string; phone: string } | null;
  items: { id: string; nameSnapshot: string; quantity: number; pricePoishaSnapshot: number }[];
}

function playAlertBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

export default function SellerDashboardPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const prevPendingCount = useRef(0);

  const [name, setName] = useState("");
  const [priceTaka, setPriceTaka] = useState("");
  const [unit, setUnit] = useState("plate");
  const [stockQty, setStockQty] = useState("25");
  const [categoryId, setCategoryId] = useState("");

  const loadData = async () => {
    const { token, user } = getSession();
    if (!token || user?.role !== "SELLER") {
      setError("Please login as a Seller (e.g. 01700000002) to manage your store.");
      setLoading(false);
      return;
    }

    try {
      const [storeRes, ordersRes] = await Promise.all([
        fetch(`${API_URL}/seller/my-store`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/orders/store-orders`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const storeData = await storeRes.json();
      const ordersData = await ordersRes.json();

      if (!storeRes.ok) throw new Error(storeData.error || "Failed to load store");
      setStore(storeData.store);
      if (storeData.store?.categories?.[0] && !categoryId) {
        setCategoryId(storeData.store.categories[0].id);
      }

      const fetchedOrders: StoreOrder[] = ordersData.orders || [];
      const pendingCount = fetchedOrders.filter((o) => o.status === "PENDING").length;
      if (pendingCount > prevPendingCount.current) {
        playAlertBeep();
      }
      prevPendingCount.current = pendingCount;
      setOrders(fetchedOrders);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading store");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const socket = getSocket();
    const onOrderEvent = () => loadData();
    socket.on("order:new", onOrderEvent);
    socket.on("order:updated", onOrderEvent);
    return () => {
      socket.off("order:new", onOrderEvent);
      socket.off("order:updated", onOrderEvent);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (store?.id) {
      getSocket().emit("join:store", store.id);
    }
  }, [store?.id]);

  const updateOrderStatus = async (orderId: string, status: string) => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/orders/${orderId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadData();
    } else {
      const err = await res.json();
      alert(err.error || "Failed to update status");
    }
  };

  const toggleStoreOpen = async () => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/seller/store/toggle-open`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) loadData();
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const { token } = getSession();
    const res = await fetch(`${API_URL}/seller/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name,
        pricePoisha: Math.round(parseFloat(priceTaka) * 100),
        unit,
        stockQty: parseInt(stockQty, 10),
        categoryId: categoryId || undefined,
      }),
    });

    if (res.ok) {
      setName("");
      setPriceTaka("");
      loadData();
    }
  };

  const toggleProductAvailability = async (product: Product) => {
    const { token } = getSession();
    await fetch(`${API_URL}/seller/products/${product.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isAvailable: !product.isAvailable }),
    });
    loadData();
  };

  if (loading) return <div className="p-6 text-slate-500">Loading seller panel...</div>;

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="font-medium text-amber-800">{error}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  if (!store) return <div className="p-6">No store found.</div>;

  const pendingOrders = orders.filter((o) => o.status === "PENDING");

  return (
    <div className="space-y-8">
      {/* Loud Flashing Alert Banner for New Orders */}
      {pendingOrders.length > 0 && (
        <div className="animate-pulse rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-900">
          <p className="font-bold">
            NEW ORDER ALERT! You have {pendingOrders.length} incoming order(s) waiting for confirmation.
          </p>
        </div>
      )}

      {/* Store Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{store.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{store.address} • {store.storeType}</p>
        </div>
        <button
          onClick={toggleStoreOpen}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
            store.isOpen ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
          }`}
        >
          {store.isOpen ? "Store OPEN" : "Store CLOSED"}
        </button>
      </div>

      {/* Live Orders Section */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Live Store Orders ({orders.length})</h2>
        {orders.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No orders yet. Place an order as a Customer to see it appear here!
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {orders.map((ord) => (
              <div key={ord.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400">{ord.orderNumber}</span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    {ord.status}
                  </span>
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    Customer: {ord.customer.name} ({ord.customer.phone})
                  </p>
                  <p className="text-xs text-slate-500">Address: {ord.deliveryAddress}</p>
                </div>
                <div className="border-t border-b border-slate-100 py-2 text-xs text-slate-700 space-y-1">
                  {ord.items.map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span>{it.quantity}x {it.nameSnapshot}</span>
                      <span>{formatBdt(it.pricePoishaSnapshot * it.quantity)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-1 font-bold text-slate-900">
                    <span>Total (COD)</span>
                    <span>{formatBdt(ord.totalPoisha)}</span>
                  </div>
                </div>

                {/* Role-Based Next Action Buttons */}
                <div className="flex flex-wrap gap-2">
                  {ord.status === "PENDING" && (
                    <>
                      <button
                        onClick={() => updateOrderStatus(ord.id, "CONFIRMED")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Accept Order
                      </button>
                      <button
                        onClick={() => updateOrderStatus(ord.id, "CANCELLED")}
                        className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {ord.status === "CONFIRMED" && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, "PREPARING")}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Start Preparing
                    </button>
                  )}
                  {ord.status === "PREPARING" && (
                    <button
                      onClick={() => updateOrderStatus(ord.id, "READY")}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                  {ord.rider && (
                    <span className="self-center text-xs font-medium text-slate-500">
                      Rider: {ord.rider.name}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Catalog Management */}
      <div className="grid gap-8 lg:grid-cols-3">
        <form onSubmit={handleAddProduct} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Add Menu Item</h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Item Name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="0.01"
              value={priceTaka}
              onChange={(e) => setPriceTaka(e.target.value)}
              placeholder="Price (BDT)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              placeholder="Stock"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="Unit (plate / kg / piece)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white">
            + Add Item
          </button>
        </form>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">Menu & Stock ({store.products.length})</h2>
          {store.products.map((prod) => (
            <div key={prod.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <h3 className="font-bold text-slate-900">
                  {prod.name} — <span className="text-emerald-600">{formatBdt(prod.pricePoisha)}</span>
                </h3>
                <p className="text-xs text-slate-500">Stock: {prod.stockQty} {prod.unit}</p>
              </div>
              <button
                onClick={() => toggleProductAvailability(prod)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  prod.isAvailable ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                }`}
              >
                {prod.isAvailable ? "In Stock" : "Out of Stock"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}