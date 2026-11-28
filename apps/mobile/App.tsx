import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";

// Use 10.0.2.2 for Android Emulator, or your PC LAN IP (e.g. 192.168.0.105) on physical phone
const API_URL = "http://192.168.0.105:4000/api/v1";

interface StoreItem {
  id: string;
  name: string;
  storeType: "FOOD" | "GROCERY";
  address: string;
  prepTimeMinutes: number;
  minOrderPoisha: number;
}

interface RiderOrder {
  id: string;
  orderNumber: string;
  orderType: string;
  status: string;
  totalPoisha: number;
  deliveryAddress: string;
}

export default function App() {
  const [tab, setTab] = useState<"CUSTOMER" | "RIDER">("CUSTOMER");
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [token, setToken] = useState<string>("");
  const [riderOrders, setRiderOrders] = useState<RiderOrder[]>([]);
  const [cashInHand, setCashInHand] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchStores = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/stores`);
      const data = await res.json();
      setStores(data.stores || []);
    } catch {
      // Handle offline/LAN IP config
    } finally {
      setLoading(false);
    }
  };

  const quickRiderLogin = async () => {
    setLoading(true);
    try {
      const loginRes = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "01700000003", password: "password123" }),
      });
      const loginData = await loginRes.json();
      if (loginData.accessToken) {
        setToken(loginData.accessToken);
        const dashRes = await fetch(`${API_URL}/rider/dashboard`, {
          headers: { Authorization: `Bearer ${loginData.accessToken}` },
        });
        const dashData = await dashRes.json();
        setRiderOrders(dashData.orders || []);
        setCashInHand(dashData.profile?.cashInHandPoisha || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>NEXLIVO Mobile</Text>
        <View style={styles.switchRow}>
          <TouchableOpacity
            onPress={() => setTab("CUSTOMER")}
            style={[styles.tabBtn, tab === "CUSTOMER" && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === "CUSTOMER" && styles.tabTextActive]}>
              Customer
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setTab("RIDER");
              if (!token) quickRiderLogin();
            }}
            style={[styles.tabBtn, tab === "RIDER" && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === "RIDER" && styles.tabTextActive]}>
              Rider
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading && <ActivityIndicator size="small" color="#059669" />}

        {tab === "CUSTOMER" ? (
          <View>
            <Text style={styles.sectionTitle}>Campus Stores ({stores.length})</Text>
            {stores.map((s) => (
              <View key={s.id} style={styles.card}>
                <Text style={styles.badge}>{s.storeType}</Text>
                <Text style={styles.cardTitle}>{s.name}</Text>
                <Text style={styles.cardSub}>{s.address}</Text>
                <Text style={styles.meta}>
                  Prep: {s.prepTimeMinutes}m ? Min: ?{s.minOrderPoisha / 100}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View>
            <View style={styles.walletCard}>
              <Text style={styles.walletLabel}>Rider COD Cash-in-Hand</Text>
              <Text style={styles.walletValue}>?{(cashInHand / 100).toFixed(2)}</Text>
            </View>
            <Text style={styles.sectionTitle}>Assigned Deliveries ({riderOrders.length})</Text>
            {riderOrders.map((o) => (
              <View key={o.id} style={styles.card}>
                <Text style={styles.badge}>{o.status}</Text>
                <Text style={styles.cardTitle}>
                  {o.orderNumber} ({o.orderType})
                </Text>
                <Text style={styles.cardSub}>Drop: {o.deliveryAddress}</Text>
                <Text style={styles.meta}>Collect COD: ?{(o.totalPoisha / 100).toFixed(2)}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    backgroundColor: "#059669",
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: { color: "#fff", fontSize: 20, fontWeight: "800" },
  switchRow: { flexDirection: "row", gap: 8 },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.2)" },
  tabActive: { backgroundColor: "#fff" },
  tabText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  tabTextActive: { color: "#059669" },
  content: { padding: 16, gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a", marginBottom: 8 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  badge: { fontSize: 10, fontWeight: "800", color: "#059669", marginBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a" },
  cardSub: { fontSize: 13, color: "#475569", marginTop: 2 },
  meta: { fontSize: 12, fontWeight: "600", color: "#0f172a", marginTop: 6 },
  walletCard: { backgroundColor: "#0f172a", borderRadius: 12, padding: 16, marginBottom: 14 },
  walletLabel: { color: "#94a3b8", fontSize: 12 },
  walletValue: { color: "#34d399", fontSize: 24, fontWeight: "800", marginTop: 4 },
});
