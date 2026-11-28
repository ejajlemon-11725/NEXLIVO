"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";
import { saveSession } from "@/lib/auth";

const DEMO_ACCOUNTS = [
  { label: "Customer (Fariha)", phone: "01700000004", redirect: "/" },
  { label: "Seller (Kacchi Bhai)", phone: "01700000002", redirect: "/seller" },
  { label: "Rider (Tanvir)", phone: "01700000003", redirect: "/rider" },
  { label: "Admin", phone: "01700000001", redirect: "/admin" },
];

export default function LoginPage() {
  const [phone, setPhone] = useState("01700000002");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const submitLogin = async (loginPhone: string, loginPass: string, redirectPath?: string) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: loginPhone, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");

      saveSession(data.user, data.accessToken);
      if (redirectPath) {
        router.push(redirectPath);
      } else {
        const roleMap: Record<string, string> = {
          CUSTOMER: "/",
          SELLER: "/seller",
          RIDER: "/rider",
          ADMIN: "/admin",
        };
        router.push(roleMap[data.user.role] || "/");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Sign in to NEXLIVO</h1>
        <p className="mt-1 text-sm text-slate-500">Use your Bangladeshi mobile number</p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitLogin(phone, password);
        }}
        className="space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700">Phone Number</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            required
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="border-t border-slate-100 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quick Demo Login (Password: 123456)
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.phone}
              type="button"
              onClick={() => submitLogin(acc.phone, "123456", acc.redirect)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-emerald-500 hover:bg-emerald-50"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}