export interface AuthUser {
  id: string;
  phone: string;
  name: string;
  role: "CUSTOMER" | "SELLER" | "RIDER" | "ADMIN";
}

export function saveSession(user: AuthUser, accessToken: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem("nexlivo_user", JSON.stringify(user));
  localStorage.setItem("nexlivo_token", accessToken);
  window.dispatchEvent(new Event("nexlivo-auth-change"));
}

export function getSession(): { user: AuthUser | null; token: string | null } {
  if (typeof window === "undefined") return { user: null, token: null };
  const rawUser = localStorage.getItem("nexlivo_user");
  const token = localStorage.getItem("nexlivo_token");
  return { user: rawUser ? JSON.parse(rawUser) : null, token };
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("nexlivo_user");
  localStorage.removeItem("nexlivo_token");
  window.dispatchEvent(new Event("nexlivo-auth-change"));
}