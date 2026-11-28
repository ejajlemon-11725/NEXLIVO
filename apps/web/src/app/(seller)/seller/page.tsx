"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";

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
  isApproved: boolean;
  categories: { id: string; name: string }[];
  products: Product[];
}

export default function SellerDashboardPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [priceTaka, setPriceTaka] = useState("");
  const [unit, setUnit] = useState("plate");
  const [stockQty, setStockQty] = useState("25");
  const [categoryId, setCategoryId] = useState("");
  const [optionGroupName, setOptionGroupName] = useState("");
  const [optionChoiceName, setOptionChoiceName] = useState("");
  const [optionExtraTaka, setOptionExtraTaka] = useState("0");

  const loadStore = async () => {
    const { token, user } = getSession();
    if (!token || user?.role !== "SELLER") {
      setError("Please login as a Seller (e.g. 01700000002) to manage your store.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/seller/my-store`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load store");
      setStore(data.store);
      if (data.store?.categories?.[0]) {
        setCategoryId(data.store.categories[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading store");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStore();
  }, []);

  const toggleStoreOpen = async () => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/seller/store/toggle-open`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) loadStore();
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const { token } = getSession();
    const pricePoisha = Math.round(parseFloat(priceTaka) * 100);
    const extraPoisha = Math.round(parseFloat(optionExtraTaka || "0") * 100);

    const payload = {
      name,
      pricePoisha,
      unit,
      stockQty: parseInt(stockQty, 10),
      categoryId: categoryId || undefined,
      ...(optionGroupName && optionChoiceName
        ? {
            optionGroups: [
              {
                name: optionGroupName,
                isRequired: false,
                maxSelect: 1,
                options: [{ name: optionChoiceName, extraPricePoisha: extraPoisha }],
              },
            ],
          }
        : {}),
    };

    const res = await fetch(`${API_URL}/seller/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setName("");
      setPriceTaka("");
      setOptionGroupName("");
      setOptionChoiceName("");
      setOptionExtraTaka("0");
      loadStore();
    } else {
      const err = await res.json();
      alert(err.error || "Failed to add product");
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
    loadStore();
  };

  if (loading) return <div className="p-6 text-slate-500">Loading seller panel...</div>;

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="font-medium text-amber-800">{error}</p>
        <Link
          href="/login"
          className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (!store) return <div className="p-6">No store found for this account.</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{store.name}</h1>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              {store.storeType}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">{store.address}</p>
        </div>
        <button
          onClick={toggleStoreOpen}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
            store.isOpen ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
          }`}
        >
          {store.isOpen ? "Store is OPEN (Click to Close)" : "Store is CLOSED (Click to Open)"}
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleAddProduct}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-1"
        >
          <h2 className="text-lg font-bold text-slate-900">Add Menu Item</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Item Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chicken Tehari"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Price (BDT)</label>
              <input
                type="number"
                step="0.01"
                value={priceTaka}
                onChange={(e) => setPriceTaka(e.target.value)}
                placeholder="180"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Stock Qty</label>
              <input
                type="number"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="plate / kg / piece"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Uncategorized</option>
                {store.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Optional Variant / Add-on</p>
            <input
              type="text"
              value={optionGroupName}
              onChange={(e) => setOptionGroupName(e.target.value)}
              placeholder="Group (e.g. Spice Level)"
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={optionChoiceName}
                onChange={(e) => setOptionChoiceName(e.target.value)}
                placeholder="Option (e.g. Extra Naga)"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                value={optionExtraTaka}
                onChange={(e) => setOptionExtraTaka(e.target.value)}
                placeholder="Extra BDT (e.g. 20)"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            + Add Product
          </button>
        </form>

        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">
            Menu & Inventory ({store.products.length})
          </h2>
          <div className="space-y-3">
            {store.products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{prod.name}</h3>
                    <span className="text-sm font-semibold text-emerald-600">
                      {formatBdt(prod.pricePoisha)} / {prod.unit}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Stock: {prod.stockQty} • Category: {prod.category?.name || "General"}
                  </p>
                  {prod.optionGroups.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {prod.optionGroups.map((g) => (
                        <span
                          key={g.id}
                          className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                        >
                          {g.name}: {g.options.map((o) => o.name).join(", ")}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => toggleProductAvailability(prod)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    prod.isAvailable
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {prod.isAvailable ? "In Stock" : "Unavailable"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}