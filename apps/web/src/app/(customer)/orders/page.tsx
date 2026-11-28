"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getSocket } from "@/lib/socket";

interface OrderItem {
  id: string;
  nameSnapshot: string;
  pricePoishaSnapshot: number;
  quantity: number;
}

interface Order {
  id: string;
  orderNumber: string;
  orderType: string;
  status: string;
  totalPoisha: number;
  pickupAddress: string | null;
  deliveryAddress: string;
  parcelDescription: string | null;
  parcelWeightKg: number | null;
  parcelSize: string | null;
  pickupOtp: string | null;
  deliveryOtp: string | null;
  store?: { name: string } | null;
  rider?: { name: string; phone: string } | null;
  items: OrderItem[];
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);

  const fetchOrders = async () => {
    const { token } = getSession();
    if (!token) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/orders/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const socket = getSocket();
    const onUpdate = () => fetchOrders();
    socket.on("order:updated", onUpdate);
    return () => {
      socket.off("order:updated", onUpdate);
    };
  }, []);

  if (loading) return <div className="p-6 text-slate-500">Loading your orders...</div>;

  if (needsLogin) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="font-medium text-amber-800">Please login to view your orders.</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Login as Customer (Fariha)
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">My Orders & Parcels ({orders.length})</h1>
        <span className="text-xs text-slate-400">Live Socket.IO Sync</span>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-500">You haven&apos;t placed any orders yet.</p>
          <Link href="/" className="mt-3 inline-block text-sm font-semibold text-emerald-600">
            Browse Stores →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-bold text-slate-400">
                    Tracking ID: {order.orderNumber} • {order.orderType}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">
                    {order.store?.name || `Parcel: ${order.parcelDescription}`}
                  </h2>
                </div>
                <div className="text-right">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    {order.status}
                  </span>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {formatBdt(order.totalPoisha)} (COD)
                  </p>
                </div>
              </div>

              {order.orderType === "PARCEL" ? (
                <div className="mt-3 space-y-2 text-xs text-slate-600">
                  <p>
                    <strong>Details:</strong> {order.parcelSize} • {order.parcelWeightKg} kg
                  </p>
                  <p>
                    <strong>Pickup:</strong> {order.pickupAddress}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {order.pickupOtp && (
                      <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-bold text-amber-800">
                        Pickup OTP: {order.pickupOtp}
                      </span>
                    )}
                    {order.deliveryOtp && (
                      <span className="rounded-lg bg-blue-50 px-3 py-1.5 font-bold text-blue-800">
                        Delivery OTP (Share with Receiver): {order.deliveryOtp}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        {item.quantity}x {item.nameSnapshot}
                      </span>
                      <span>{formatBdt(item.pricePoishaSnapshot * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Deliver to: {order.deliveryAddress}</span>
                {order.rider && (
                  <span className="font-semibold text-emerald-700">
                    Rider: {order.rider.name} ({order.rider.phone})
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}