"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getSocket } from "@/lib/socket";

interface RiderOrder {
  id: string;
  orderNumber: string;
  orderType: string;
  status: string;
  deliveryStatus: string | null;
  totalPoisha: number;
  pickupAddress: string | null;
  deliveryAddress: string;
  parcelDescription: string | null;
  store?: { name: string; address: string } | null;
  customer: { name: string; phone: string };
}

interface RiderProfile {
  vehicleType: string;
  vehicleNumber: string | null;
  cashInHandPoisha: number;
  isVerified: boolean;
}

export default function RiderDashboardPage() {
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [orders, setOrders] = useState<RiderOrder[]>([]);
  const [otpInput, setOtpInput] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    const { token, user } = getSession();
    if (!token || user?.role !== "RIDER") {
      setError("Please login as a Rider (e.g. 01700000003) to view deliveries.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/rider/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load rider dashboard");
      setProfile(data.profile);
      setOrders(data.orders || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const socket = getSocket();
    const onUpdate = () => loadDashboard();
    socket.on("order:updated", onUpdate);
    return () => {
      socket.off("order:updated", onUpdate);
    };
  }, []);

  const respondOffer = async (orderId: string, action: "ACCEPT" | "REJECT") => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/rider/orders/${orderId}/respond`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
    if (res.ok) loadDashboard();
  };

  const advanceStatus = async (orderId: string, status: string, deliveryOtp?: string) => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/orders/${orderId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status, ...(deliveryOtp ? { deliveryOtp } : {}) }),
    });
    if (res.ok) {
      loadDashboard();
    } else {
      const err = await res.json();
      alert(err.error || "Cannot update status");
    }
  };

  if (loading) return <div className="p-6 text-slate-500">Loading Rider Web...</div>;

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="font-medium text-amber-800">{error}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Login as Rider (Tanvir)
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white">
        <div>
          <span className="text-xs uppercase tracking-wider text-slate-400">Rider Console</span>
          <h1 className="text-xl font-bold">
            {profile?.vehicleType} {profile?.vehicleNumber ? `• ${profile.vehicleNumber}` : ""}
          </h1>
        </div>
        <div className="rounded-xl bg-white/10 px-4 py-2 text-right">
          <p className="text-xs text-slate-300">COD Cash-in-Hand</p>
          <p className="text-xl font-extrabold text-emerald-400">
            {formatBdt(profile?.cashInHandPoisha ?? 0)}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Assigned Deliveries ({orders.length})</h2>
        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No deliveries assigned yet. Admin must assign an order to you first.
          </div>
        ) : (
          orders.map((ord) => (
            <div key={ord.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">
                  {ord.orderNumber} • {ord.orderType}
                </span>
                <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-bold text-blue-800">
                  {ord.status}
                </span>
              </div>

              <div className="space-y-1 text-sm">
                <p>
                  <strong className="text-slate-700">Pickup:</strong>{" "}
                  {ord.store?.name ? `${ord.store.name} (${ord.store.address})` : ord.pickupAddress}
                </p>
                <p>
                  <strong className="text-slate-700">Dropoff:</strong> {ord.deliveryAddress}
                </p>
                {ord.parcelDescription && (
                  <p>
                    <strong className="text-slate-700">Parcel:</strong> {ord.parcelDescription}
                  </p>
                )}
                <p>
                  <strong className="text-slate-700">Customer:</strong> {ord.customer.name} ({ord.customer.phone})
                </p>
                <p className="font-bold text-emerald-700">
                  Collect COD Cash: {formatBdt(ord.totalPoisha)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {ord.deliveryStatus === "OFFERED" && (
                  <>
                    <button
                      onClick={() => respondOffer(ord.id, "ACCEPT")}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Accept Delivery
                    </button>
                    <button
                      onClick={() => respondOffer(ord.id, "REJECT")}
                      className="rounded-lg bg-rose-100 px-4 py-2 text-xs font-semibold text-rose-700"
                    >
                      Reject
                    </button>
                  </>
                )}

                {ord.deliveryStatus === "ACCEPTED" &&
                  ((ord.orderType !== "PARCEL" && ord.status === "READY") ||
                    (ord.orderType === "PARCEL" && ord.status === "RIDER_ASSIGNED")) && (
                    <button
                      onClick={() => advanceStatus(ord.id, "PICKED_UP")}
                      className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Confirm Pickup
                    </button>
                  )}

                {ord.status === "PICKED_UP" && (
                  <button
                    onClick={() =>
                      advanceStatus(ord.id, ord.orderType === "PARCEL" ? "IN_TRANSIT" : "ON_THE_WAY")
                    }
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Start Trip
                  </button>
                )}

                {ord.status === "ON_THE_WAY" && (
                  <button
                    onClick={() => advanceStatus(ord.id, "DELIVERED")}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Mark Delivered & Cash Collected
                  </button>
                )}

                {ord.status === "IN_TRANSIT" && ord.orderType === "PARCEL" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="4-digit Delivery OTP"
                      value={otpInput[ord.id] || ""}
                      onChange={(e) => setOtpInput((p) => ({ ...p, [ord.id]: e.target.value }))}
                      className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => advanceStatus(ord.id, "DELIVERED", otpInput[ord.id])}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Verify OTP & Deliver
                    </button>
                  </div>
                )}

                {ord.deliveryStatus === "ACCEPTED" &&
                  ord.orderType !== "PARCEL" &&
                  !["READY", "PICKED_UP", "ON_THE_WAY", "DELIVERED"].includes(ord.status) && (
                    <span className="text-xs text-amber-700">
                      Waiting for store to mark order READY (currently {ord.status})
                    </span>
                  )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}