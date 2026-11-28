"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { API_URL, formatBdt } from "@/lib/api";
import { OsmLocationPicker } from "@/components/OsmLocationPicker";
import { getSession } from "@/lib/auth";

interface Option {
  id: string;
  name: string;
  extraPricePoisha: number;
}

interface OptionGroup {
  id: string;
  name: string;
  isRequired: boolean;
  options: Option[];
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  pricePoisha: number;
  unit: string;
  stockQty: number;
  isAvailable: boolean;
  optionGroups: OptionGroup[];
}

interface StoreDetail {
  id: string;
  name: string;
  storeType: "FOOD" | "GROCERY";
  address: string;
  isOpen: boolean;
  minOrderPoisha: number;
  products: Product[];
}

interface CartItem {
  key: string;
  productId: string;
  name: string;
  unitPricePoisha: number;
  quantity: number;
  selectedOptionIds: string[];
  optionLabels: string[];
  substitutionNote: string;
}

export default function StoreMenuPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [store, setStore] = useState<StoreDetail | null>(null);
  const [selectedOpts, setSelectedOpts] = useState<Record<string, string[]>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState(
    "Mirpur Cantonment, Gate 2 Road, Osmany Hall Room 304 (Near Central Mosque)"
  );
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE">("COD");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPoisha: number; label: string } | null>(null);
  const [promoMsg, setPromoMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/stores/${id}`)
      .then((r) => r.json())
      .then((d) => setStore(d.store))
      .catch(() => setError("Failed to load store menu"));
  }, [id]);

  const toggleOption = (productId: string, optionId: string) => {
    setSelectedOpts((prev) => {
      const current = prev[productId] || [];
      const exists = current.includes(optionId);
      return {
        ...prev,
        [productId]: exists ? current.filter((x) => x !== optionId) : [...current, optionId],
      };
    });
  };

  const addToCart = (product: Product) => {
    const chosenIds = selectedOpts[product.id] || [];
    const allOptions = product.optionGroups.flatMap((g) => g.options);
    const chosenOptions = allOptions.filter((o) => chosenIds.includes(o.id));
    const extra = chosenOptions.reduce((sum, o) => sum + o.extraPricePoisha, 0);
    const unitPricePoisha = product.pricePoisha + extra;
    const key = `${product.id}:${[...chosenIds].sort().join(",")}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          unitPricePoisha,
          quantity: 1,
          selectedOptionIds: chosenIds,
          optionLabels: chosenOptions.map((o) => o.name),
          substitutionNote: store?.storeType === "GROCERY" ? "Replace with closest brand if out of stock" : "",
        },
      ];
    });
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const updateSubNote = (key: string, note: string) => {
    setCart((prev) => prev.map((c) => (c.key === key ? { ...c, substitutionNote: note } : c)));
  };

  const subtotalPoisha = cart.reduce((sum, item) => sum + item.unitPricePoisha * item.quantity, 0);
  const deliveryFeePoisha = store?.storeType === "GROCERY" ? 5000 : 4000;
  const totalPoisha = subtotalPoisha + (cart.length > 0 ? deliveryFeePoisha : 0);

  const handleCheckout = async () => {
    setError("");
    const { token, user } = getSession();
    if (!token || !user) {
      router.push("/login");
      return;
    }
    if (cart.length === 0) return;

    setSubmitting(true);
    try {
      const idempotencyKey = `ord_${user.id}_${Date.now()}`;
      const res = await fetch(`${API_URL}/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeId: store!.id,
          deliveryAddress,
          paymentMethod,
          promoCode: appliedPromo?.code,
          idempotencyKey,
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            selectedOptionIds: c.selectedOptionIds,
            ...(c.substitutionNote ? { substitutionNote: c.substitutionNote } : {}),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");

      setCart([]);
      if (paymentMethod === "ONLINE" && data.order?.id) {
        const initRes = await fetch(`${API_URL}/payments/init`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ orderId: data.order.id }),
        });
        const initData = await initRes.json();
        if (initData.gatewayUrl) {
          router.push(initData.gatewayUrl);
          return;
        }
      }
      router.push("/orders");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  if (!store) return <div className="p-6 text-slate-500">Loading store...</div>;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                {store.storeType}
              </span>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{store.name}</h1>
            </div>
            <span className="rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              Min Order: {formatBdt(store.minOrderPoisha)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">{store.address}</p>
        </div>

        <div className="space-y-4">
          {store.products.map((product) => (
            <div key={product.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{product.name}</h3>
                  {product.description && (
                    <p className="mt-0.5 text-sm text-slate-500">{product.description}</p>
                  )}
                  <p className="mt-2 text-sm font-bold text-emerald-600">
                    {formatBdt(product.pricePoisha)} / {product.unit}
                    <span className="ml-2 text-xs font-normal text-slate-400">
                      ({product.stockQty} {product.unit}s in stock)
                    </span>
                  </p>
                </div>
                <button
                  disabled={!product.isAvailable || product.stockQty <= 0 || !store.isOpen}
                  onClick={() => addToCart(product)}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-300"
                >
                  {product.isAvailable && product.stockQty > 0 ? "+ Add to Cart" : "Out of Stock"}
                </button>
              </div>

              {product.optionGroups.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  {product.optionGroups.map((group) => (
                    <div key={group.id}>
                      <p className="text-xs font-semibold text-slate-600">{group.name}:</p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {group.options.map((opt) => {
                          const active = (selectedOpts[product.id] || []).includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleOption(product.id, opt.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                active
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 text-slate-600 hover:border-slate-300"
                              }`}
                            >
                              {opt.name}
                              {opt.extraPricePoisha > 0 && ` (+${formatBdt(opt.extraPricePoisha)})`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-1">
        <h2 className="text-lg font-bold text-slate-900">Your Cart ({cart.length})</h2>

        {error && (
          <div className="rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700">{error}</div>
        )}

        {cart.length === 0 ? (
          <p className="text-sm text-slate-400">Add items to start your order.</p>
        ) : (
          <div className="space-y-3">
            {cart.map((item) => (
              <div key={item.key} className="space-y-1.5 border-b border-slate-100 pb-3 text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">{item.name}</p>
                    {item.optionLabels.length > 0 && (
                      <p className="text-xs text-slate-500">{item.optionLabels.join(", ")}</p>
                    )}
                    <p className="text-xs font-medium text-emerald-600">
                      {formatBdt(item.unitPricePoisha * item.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQty(item.key, -1)}
                      className="h-6 w-6 rounded border border-slate-300 text-xs font-bold"
                    >
                      -
                    </button>
                    <span className="text-xs font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => updateQty(item.key, 1)}
                      className="h-6 w-6 rounded border border-slate-300 text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                {store.storeType === "GROCERY" && (
                  <input
                    type="text"
                    value={item.substitutionNote}
                    onChange={(e) => updateSubNote(item.key, e.target.value)}
                    placeholder="If out of stock instruction..."
                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
                  />
                )}
              </div>
            ))}

            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Delivery Address (Area, Road, House, Landmark)
              </label>
              <textarea
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">Payment Method</label>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("COD")}
                  className={`rounded-lg border py-2 ${
                    paymentMethod === "COD"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Cash on Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("ONLINE")}
                  className={`rounded-lg border py-2 ${
                    paymentMethod === "ONLINE"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Online (Sandbox)
                </button>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-2.5">
              <label className="block text-[11px] font-bold text-emerald-800">
                Promo Code (Try CAMPUS50 or FIRST20)
              </label>
              <div className="flex gap-1.5">
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="CAMPUS50"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Apply
                </button>
              </div>
              {promoMsg && <p className="text-[11px] font-medium text-emerald-700">{promoMsg}</p>}
            </div>

            <div className="space-y-1 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatBdt(subtotalPoisha)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{formatBdt(deliveryFeePoisha)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>Total ({paymentMethod})</span>
                <span>{formatBdt(totalPoisha)}</span>
              </div>
            </div>

            <button
              onClick={handleCheckout}
              disabled={submitting || subtotalPoisha < store.minOrderPoisha}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {submitting
                ? "Placing Order..."
                : subtotalPoisha < store.minOrderPoisha
                ? `Add ${formatBdt(store.minOrderPoisha - subtotalPoisha)} more`
                : paymentMethod === "ONLINE" ? "Proceed to Online Sandbox" : "Place COD Order"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}