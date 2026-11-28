"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";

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

interface RiderUser {
  id: string;
  name: string;
  phone: string;
  riderProfile?: { vehicleType: string; cashInHandPoisha: number } | null;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  metaJson: string | null;
  createdAt: string;
  actor: { name: string };
}

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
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
      setOrders(data.orders || []);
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
  }, []);

  const assignRider = async (orderId: string) => {
    const riderId = selectedRider[orderId] || riders[0]?.id;
    if (!riderId) return;

    const { token } = getSession();
    const res = await fetch(`${API_URL}/admin/orders/${orderId}/assign-rider`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ riderId }),
    });
    if (res.ok) {
      loadOverview();
    } else {
      const err = await res.json();
      alert(err.error || "Failed to assign rider");
    }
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
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold text-slate-900">Admin Dispatch & Operations</h1>
        <p className="mt-1 text-sm text-slate-500">
          Assign riders manually, monitor COD cash-in-hand, and inspect audit logs.
        </p>
      </div>

      {/* Live Order Dispatch Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">All Orders ({orders.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Store / Type</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Total / Comm.</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Rider Assignment</th>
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
                      <span className="text-xs font-semibold text-slate-700">
                        {ord.rider.name} ({ord.rider.phone})
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedRider[ord.id] || riders[0]?.id || ""}
                          onChange={(e) =>
                            setSelectedRider((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.riderProfile?.vehicleType})
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => assignRider(ord.id)}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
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

      {/* Audit Logs */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Admin Audit Log ({auditLogs.length})</h2>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-2">
          {auditLogs.length === 0 ? (
            <p className="text-slate-400">No admin actions recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="flex justify-between border-b border-slate-100 pb-1.5">
                <span>
                  <strong>{log.actor.name}</strong> performed <strong>{log.action}</strong> on {log.entityType}
                </span>
                <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}