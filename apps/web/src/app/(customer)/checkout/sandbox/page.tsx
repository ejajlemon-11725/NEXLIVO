"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_URL, formatBdt } from "@/lib/api";
import { getSession } from "@/lib/auth";

function SandboxContent() {
  const router = useRouter();
  const params = useSearchParams();
  const orderId = params.get("orderId") || "";
  const sessionRef = params.get("session") || "SBX-DEMO";

  const [channel, setChannel] = useState("bKash Sandbox");
  const [totalPoisha, setTotalPoisha] = useState<number | null>(null);
  const [orderNumber, setOrderNumber] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const { token } = getSession();
    if (!token || !orderId) return;
    fetch(`${API_URL}/payments/init`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.order) {
          setTotalPoisha(d.order.totalPoisha);
          setOrderNumber(d.order.orderNumber);
        }
      })
      .catch(() => {});
  }, [orderId]);

  const completeSandbox = async (outcome: "SUCCESS" | "FAILED") => {
    setProcessing(true);
    try {
      await fetch(`${API_URL}/payments/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, outcome, channel }),
      });
      router.push("/orders");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div className="rounded-xl bg-slate-900 p-4 text-white">
        <span className="text-[11px] uppercase tracking-wider text-emerald-400">
          NEXLIVO Payment Sandbox ? {sessionRef}
        </span>
        <h1 className="mt-1 text-xl font-bold">Hosted Gateway Simulator</h1>
        {orderNumber && <p className="text-xs text-slate-300">Order: {orderNumber}</p>}
        {totalPoisha !== null && (
          <p className="mt-2 text-2xl font-extrabold text-emerald-400">{formatBdt(totalPoisha)}</p>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600">Select Sandbox Channel</label>
        <div className="mt-2 grid grid-cols-3 gap-2 text-xs font-semibold">
          {["bKash Sandbox", "Nagad Sandbox", "VISA / Card"].map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannel(ch)}
              className={`rounded-lg border p-2 text-center ${
                channel === ch
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-2">
        <button
          disabled={processing}
          onClick={() => completeSandbox("SUCCESS")}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:bg-slate-300"
        >
          {processing ? "Processing Webhook..." : "Simulate Payment Success"}
        </button>
        <button
          disabled={processing}
          onClick={() => completeSandbox("FAILED")}
          className="w-full rounded-xl bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
        >
          Simulate Payment Failed (Restores Stock)
        </button>
      </div>
    </div>
  );
}

export default function SandboxCheckoutPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-500">Loading payment sandbox...</div>}>
      <SandboxContent />
    </Suspense>
  );
}
