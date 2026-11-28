"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { calculateParcelFeePoisha } from "@nexlivo/shared";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";

const PROHIBITED_ITEMS = [
  "Cash, gold, jewelry, or blank cheques",
  "Flammable liquids, gas cylinders, or explosives",
  "Illegal drugs, weapons, or hazardous chemicals",
  "Unsealed perishable liquids without leak-proof packaging",
];

export default function ParcelBookingPage() {
  const router = useRouter();
  const [pickupAddress, setPickupAddress] = useState("Mirpur 10 Roundabout, House 12, Road 4");
  const [deliveryAddress, setDeliveryAddress] = useState("Mirpur Cantonment, Osmany Hall Gate 2");
  const [distanceKm, setDistanceKm] = useState(3.5);
  const [parcelWeightKg, setParcelWeightKg] = useState(1.5);
  const [parcelSize, setParcelSize] = useState<"SMALL" | "MEDIUM" | "LARGE">("SMALL");
  const [parcelDescription, setParcelDescription] = useState("University lab notebooks & charger");
  const [confirmedNoProhibited, setConfirmedNoProhibited] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const estimatedFeePoisha = calculateParcelFeePoisha({
    distanceKm,
    weightKg: parcelWeightKg,
    parcelSize,
  });

  const handleBookParcel = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const { token, user } = getSession();
    if (!token || !user) {
      router.push("/login");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/orders/parcel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pickupAddress,
          deliveryAddress,
          distanceKm,
          parcelWeightKg,
          parcelSize,
          parcelDescription,
          confirmedNoProhibited,
          idempotencyKey: `pcl_${user.id}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Booking failed");

      router.push("/orders");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to book parcel");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl bg-slate-900 p-6 text-white">
        <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
          Point-to-Point Courier
        </span>
        <h1 className="mt-2 text-2xl font-bold">Send a Parcel Across Campus & Neighborhood</h1>
        <p className="mt-1 text-sm text-slate-300">
          Instant tracking ID, 4-digit Pickup & Delivery OTP protection, and transparent weight/distance pricing.
        </p>
      </div>

      <form onSubmit={handleBookParcel} className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-2">
        {error && (
          <div className="rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700 md:col-span-2">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700">Pickup Address</label>
          <textarea
            rows={2}
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Dropoff Address</label>
          <textarea
            rows={2}
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Parcel Contents Description</label>
          <input
            type="text"
            value={parcelDescription}
            onChange={(e) => setParcelDescription(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Size Category</label>
          <select
            value={parcelSize}
            onChange={(e) => setParcelSize(e.target.value as "SMALL" | "MEDIUM" | "LARGE")}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="SMALL">Small (Envelope / Box up to 30cm) — +৳0</option>
            <option value="MEDIUM">Medium (Backpack / Shoebox) — +৳20</option>
            <option value="LARGE">Large (Carton / Luggage) — +৳50</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Estimated Distance (km)</label>
          <input
            type="number"
            step="0.5"
            min="0.5"
            max="50"
            value={distanceKm}
            onChange={(e) => setDistanceKm(parseFloat(e.target.value) || 1)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Parcel Weight (kg)</label>
          <input
            type="number"
            step="0.5"
            min="0.1"
            max="25"
            value={parcelWeightKg}
            onChange={(e) => setParcelWeightKg(parseFloat(e.target.value) || 0.5)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>

        {/* Prohibited Items Warning Box */}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 md:col-span-2">
          <p className="font-bold">Prohibited Items Policy:</p>
          <ul className="mt-1 list-disc pl-5 space-y-0.5">
            {PROHIBITED_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <label className="mt-3 flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={confirmedNoProhibited}
              onChange={(e) => setConfirmedNoProhibited(e.target.checked)}
              className="h-4 w-4 rounded border-amber-400"
              required
            />
            I confirm my parcel does not contain any prohibited or illegal items.
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 md:col-span-2">
          <div>
            <p className="text-xs text-slate-500">Calculated Delivery Charge (COD)</p>
            <p className="text-2xl font-extrabold text-emerald-600">{formatBdt(estimatedFeePoisha)}</p>
          </div>
          <button
            type="submit"
            disabled={submitting || !confirmedNoProhibited}
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:bg-slate-300"
          >
            {submitting ? "Booking Parcel..." : "Confirm Parcel Pickup"}
          </button>
        </div>
      </form>
    </div>
  );
}