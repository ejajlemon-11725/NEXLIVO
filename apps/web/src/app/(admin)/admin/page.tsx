"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getSocket } from "@/lib/socket";

interface AdminStats {
  totalOrders: number;
  deliveredCount: number;
  totalGmvPoisha: number;
  totalCommissionPoisha: number;
  totalRiderCashPoisha: number;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  orderType: string;
  status: string;
  totalPoisha: number;
  commissionPoisha: number;
  store?: { name: string } | null;
  customer: { name: string; phone: string };
  rider?: { id: string; name: string; phone: string } | null;
}

interface StoreItem {
  id: string;
  name: string;
  storeType: string;
  isApproved: boolean;
  owner: { name: string; phone: string };
  zone: { name: string };
}

interface RiderUser {
  id: string;
  name: string;
  phone: string;
  riderProfile?: { id: string; vehicleType: string; nidNumber: string; isVerified: boolean; cashInHandPoisha: number } | null;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  actor: { name: string };
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [riders, setRiders] = useState<RiderUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [selectedRider, setSelectedRider] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = async () => {
    const { token, user } = getSession();
    if (!token || user?.role !== "ADMIN") {
      setError("Please login as Admin (01700000001) to access Admin Panel.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin overview");
      setStats(data.stats);
      setOrders(data.orders || []);
      setStores(data.stores || []);
      setRiders(data.riders || []);
      setAuditLogs(data.auditLogs || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
    const socket = getSocket();
    const onOrderEvent = () => loadOverview();
    socket.on("order:new", onOrderEvent);
    socket.on("order:updated", onOrderEvent);
    return () => {
      socket.off("order:new", onOrderEvent);
      socket.off("order:updated", onOrderEvent);
    };
  }, []);

  const assignRider = async (orderId: string) => {
    const riderId = selectedRider[orderId] || riders[0]?.id;
    if (!riderId) return;
    const { token } = getSession();
    const res = await fetch(`${API_URL}/admin/orders/${orderId}/assign-rider`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ riderId }),
    });
    if (res.ok) loadOverview();
  };

  const toggleStoreApproval = async (storeId: string) => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/admin/stores/${storeId}/approve`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) loadOverview();
  };

  const settleRiderCod = async (userId: string) => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/admin/riders/${userId}/settle-cod`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) loadOverview();
  };

  const toggleRiderVerify = async (userId: string) => {
    const { token } = getSession();
    const res = await fetch(`${API_URL}/admin/riders/${userId}/verify`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) loadOverview();
  };

  if (loading) return <div className="p-6 text-slate-500">Loading Admin Panel...</div>;

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="font-medium text-amber-800">{error}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          Login as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Metrics */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Delivered GMV</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{formatBdt(stats.totalGmvPoisha)}</p>
            <p className="text-xs text-slate-500">{stats.deliveredCount} / {stats.totalOrders} orders delivered</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Platform Commission</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{formatBdt(stats.totalCommissionPoisha)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Rider Cash-in-Hand (COD)</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{formatBdt(stats.totalRiderCashPoisha)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Active Stores & Riders</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {stores.filter((s) => s.isApproved).length} Stores • {riders.length} Riders
            </p>
          </div>
        </div>
      )}

      {/* Orders Dispatch Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Order Dispatch ({orders.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Store / Type</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Total (Comm.)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Rider</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((ord) => (
                <tr key={ord.id}>
                  <td className="px-4 py-3 font-semibold">{ord.orderNumber}</td>
                  <td className="px-4 py-3">{ord.store?.name || ord.orderType}</td>
                  <td className="px-4 py-3">{ord.customer.name}</td>
                  <td className="px-4 py-3">
                    {formatBdt(ord.totalPoisha)}{" "}
                    <span className="text-xs text-slate-400">({formatBdt(ord.commissionPoisha)})</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {ord.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {ord.rider ? (
                      <span className="text-xs font-semibold text-slate-700">{ord.rider.name}</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedRider[ord.id] || riders[0]?.id || ""}
                          onChange={(e) => setSelectedRider((p) => ({ ...p, [ord.id]: e.target.value }))}
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {riders.map((r) => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => assignRider(ord.id)}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Assign
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Store Approvals & Rider Verification */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Store Approvals ({stores.length})</h2>
          <div className="space-y-2 text-sm">
            {stores.map((st) => (
              <div key={st.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <p className="font-semibold text-slate-900">{st.name} ({st.storeType})</p>
                  <p className="text-xs text-slate-500">Owner: {st.owner.name} • {st.zone.name}</p>
                </div>
                <button
                  onClick={() => toggleStoreApproval(st.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    st.isApproved ? "bg-emerald-50 text-emerald-700" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {st.isApproved ? "Approved" : "Approve Now"}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Rider Verification & COD ({riders.length})</h2>
          <div className="space-y-2 text-sm">
            {riders.map((r) => (
              <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <p className="font-semibold text-slate-900">{r.name} ({r.phone})</p>
                  <p className="text-xs text-slate-500">
                    NID: {r.riderProfile?.nidNumber} • COD Held: {formatBdt(r.riderProfile?.cashInHandPoisha || 0)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(r.riderProfile?.cashInHandPoisha || 0) > 0 && (
                    <button
                      onClick={() => settleRiderCod(r.id)}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Settle COD
                    </button>
                  )}
                  <button
                  onClick={() => toggleRiderVerify(r.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    r.riderProfile?.isVerified ? "bg-emerald-50 text-emerald-700" : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {r.riderProfile?.isVerified ? "Verified" : "Verify"}
                </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Audit Log */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-900">Audit Log ({auditLogs.length})</h2>
        <div className="space-y-1.5 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex justify-between border-b border-slate-100 pb-1">
              <span>
                <strong>{log.actor.name}</strong> → <strong>{log.action}</strong> ({log.entityType})
              </span>
              <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}