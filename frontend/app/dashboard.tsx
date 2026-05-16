import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import BottomSheet, { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import * as Haptics from "expo-haptics";
import MapView from "@/src/components/MapView";
import { useAuth } from "@/src/context/AuthContext";
import { colors, spacing, radius, PALERMO_CENTER } from "@/src/theme";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type Delivery = {
  id: string;
  address: string;
  lat: number;
  lon: number;
  recipient?: string | null;
  notes?: string | null;
  in_ztl: boolean;
  status: string;
};

type ZtlPoint = { latitude: number; longitude: number };

export default function Dashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, token, logout, updateProfile } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [ztl, setZtl] = useState<ZtlPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["30%", "55%", "90%"], []);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    try {
      const [dRes, zRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/deliveries`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${BACKEND_URL}/api/ztl/polygon`),
      ]);
      if (dRes.ok) setDeliveries(await dRes.json());
      if (zRes.ok) {
        const j = await zRes.json();
        setZtl(j.polygon || []);
      }
    } catch (e) {
      console.warn("fetchAll", e);
    }
  }, [token]);

  useEffect(() => {
    if (!user) {
      router.replace("/login");
      return;
    }
    (async () => {
      setLoading(true);
      await fetchAll();
      setLoading(false);
    })();
  }, [user, fetchAll, router]);

  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, [fetchAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

  const setVehicle = async (size: "small" | "medium" | "large") => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    await updateProfile({ vehicle_size: size });
  };

  const toggleZtl = async (v: boolean) => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    await updateProfile({ ztl_pass: v });
  };

  const onDelete = async (id: string) => {
    if (!token) return;
    await fetch(`${BACKEND_URL}/api/deliveries/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    setDeliveries((d) => d.filter((x) => x.id !== id));
  };

  const onToggleDone = async (item: Delivery) => {
    if (!token) return;
    const next = item.status === "done" ? "pending" : "done";
    const r = await fetch(`${BACKEND_URL}/api/deliveries/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: next }),
    });
    if (r.ok) {
      const updated = await r.json();
      setDeliveries((arr) => arr.map((x) => (x.id === item.id ? updated : x)));
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Sign out from SpeedyMap?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => logout() },
    ]);
  };

  const vehicle = user?.vehicle_size || "medium";
  const ztlPass = user?.ztl_pass || false;

  const markers = useMemo(
    () =>
      deliveries.map((d) => ({
        id: d.id,
        lat: d.lat,
        lon: d.lon,
        label: d.address,
        color: d.in_ztl && !ztlPass ? "red" : "orange",
      })),
    [deliveries, ztlPass]
  );

  return (
    <View style={styles.root}>
      {/* Map area - 70% */}
      <View style={styles.mapWrap}>
        <MapView center={PALERMO_CENTER} zoom={13} markers={markers} polygon={ztl} />

        {/* Top chip row - sticky chrome */}
        <SafeAreaView edges={["top"]} style={styles.topBarSafe} pointerEvents="box-none">
          <View style={styles.topBar} testID="chip-row">
            <View style={styles.headerLeft}>
              <View style={styles.brandDot} />
              <Text style={styles.brandText}>SpeedyMap</Text>
            </View>
            <Pressable
              testID="logout-button"
              onPress={handleLogout}
              style={styles.iconBtn}
              hitSlop={10}
            >
              <Ionicons name="log-out-outline" size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRowContent}
            style={styles.chipRow}
          >
            {(["small", "medium", "large"] as const).map((s) => {
              const active = vehicle === s;
              return (
                <Pressable
                  testID={`vehicle-chip-${s}`}
                  key={s}
                  onPress={() => setVehicle(s)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Ionicons
                    name={s === "small" ? "bicycle" : s === "medium" ? "car-sport" : "bus"}
                    size={14}
                    color={active ? colors.onBrand : colors.onSurfaceSecondary}
                  />
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </Text>
                </Pressable>
              );
            })}

            <View style={styles.chipDivider} />

            <View style={[styles.chip, ztlPass && styles.chipZtlActive]} testID="ztl-toggle-chip">
              <Ionicons
                name={ztlPass ? "shield-checkmark" : "shield-outline"}
                size={14}
                color={ztlPass ? "#fff" : colors.onSurfaceSecondary}
              />
              <Text style={[styles.chipText, ztlPass && { color: "#fff" }]}>ZTL Pass</Text>
              <Switch
                testID="ztl-toggle"
                value={ztlPass}
                onValueChange={toggleZtl}
                trackColor={{ false: colors.surfaceTertiary, true: colors.brand }}
                thumbColor="#fff"
                style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
              />
            </View>
          </ScrollView>
        </SafeAreaView>

        {/* FAB */}
        <Pressable
          testID="add-stop-fab"
          onPress={() => {
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/add-stop");
          }}
          style={({ pressed }) => [
            styles.fab,
            { bottom: 100 + insets.bottom },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="add" size={28} color={colors.onBrand} />
        </Pressable>
      </View>

      {/* Bottom sheet 30% */}
      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Today's deliveries</Text>
          <Text style={styles.sheetCount}>
            {deliveries.filter((d) => d.status !== "done").length} pending
          </Text>
        </View>
        {loading ? (
          <View style={{ padding: spacing.xl, alignItems: "center" }}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : deliveries.length === 0 ? (
          <View style={styles.emptyWrap} testID="empty-deliveries">
            <Ionicons name="map-outline" size={42} color={colors.onSurfaceTertiary} />
            <Text style={styles.emptyTitle}>No deliveries yet</Text>
            <Text style={styles.emptyText}>
              Tap the + button to add your first stop in Palermo.
            </Text>
          </View>
        ) : (
          <BottomSheetFlatList
            data={deliveries}
            keyExtractor={(d) => d.id}
            contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.brand}
              />
            }
            renderItem={({ item, index }) => (
              <DeliveryCard
                item={item}
                index={index}
                ztlPass={ztlPass}
                onToggleDone={() => onToggleDone(item)}
                onDelete={() => onDelete(item.id)}
              />
            )}
          />
        )}
      </BottomSheet>
    </View>
  );
}

function DeliveryCard({
  item,
  index,
  ztlPass,
  onToggleDone,
  onDelete,
}: {
  item: Delivery;
  index: number;
  ztlPass: boolean;
  onToggleDone: () => void;
  onDelete: () => void;
}) {
  const ztlWarn = item.in_ztl && !ztlPass;
  const done = item.status === "done";
  return (
    <View style={[styles.card, done && { opacity: 0.55 }]} testID={`delivery-card-${item.id}`}>
      <View style={styles.cardIndex}>
        <Text style={styles.cardIndexText}>{index + 1}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardAddr, done && { textDecorationLine: "line-through" }]} numberOfLines={2}>
          {item.address}
        </Text>
        {item.recipient ? (
          <Text style={styles.cardRecipient} numberOfLines={1}>
            {item.recipient}
          </Text>
        ) : null}
        <View style={styles.cardTags}>
          {ztlWarn ? (
            <View style={[styles.tag, styles.tagDanger]} testID={`ztl-warning-${item.id}`}>
              <Ionicons name="warning" size={11} color="#fff" />
              <Text style={styles.tagDangerText}>ZTL — no pass</Text>
            </View>
          ) : item.in_ztl ? (
            <View style={[styles.tag, styles.tagInfo]}>
              <Ionicons name="shield-checkmark" size={11} color={colors.brand} />
              <Text style={styles.tagInfoText}>ZTL (pass active)</Text>
            </View>
          ) : (
            <View style={[styles.tag, styles.tagOk]}>
              <Ionicons name="checkmark-circle" size={11} color={colors.success} />
              <Text style={styles.tagOkText}>Outside ZTL</Text>
            </View>
          )}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Pressable testID={`done-btn-${item.id}`} onPress={onToggleDone} style={styles.cardBtn}>
          <Ionicons
            name={done ? "arrow-undo" : "checkmark-done"}
            size={18}
            color={done ? colors.onSurfaceSecondary : colors.success}
          />
        </Pressable>
        <Pressable testID={`delete-btn-${item.id}`} onPress={onDelete} style={styles.cardBtn}>
          <Ionicons name="trash-outline" size={16} color={colors.error} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  mapWrap: { flex: 1, backgroundColor: colors.surface },

  topBarSafe: { position: "absolute", top: 0, left: 0, right: 0 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
  brandText: { color: colors.onSurface, fontWeight: "800", fontSize: 16, letterSpacing: 0.3 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(17,17,17,0.85)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },

  chipRow: { height: 56 },
  chipRowContent: {
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    height: 56,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: "rgba(17,17,17,0.9)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipZtlActive: { backgroundColor: colors.success, borderColor: colors.success },
  chipText: { color: colors.onSurfaceSecondary, fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: colors.onBrand },
  chipDivider: { width: 1, height: 22, backgroundColor: colors.border, marginHorizontal: 4 },

  fab: {
    position: "absolute",
    right: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.brand,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },

  sheetBg: { backgroundColor: colors.surfaceSecondary },
  sheetHandle: { backgroundColor: colors.borderStrong, width: 44 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
  },
  sheetTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  sheetCount: { color: colors.brand, fontSize: 13, fontWeight: "600" },

  emptyWrap: { alignItems: "center", padding: spacing.xl, gap: 8 },
  emptyTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "700", marginTop: 8 },
  emptyText: { color: colors.onSurfaceTertiary, fontSize: 13, textAlign: "center" },

  card: {
    flexDirection: "row",
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardIndex: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIndexText: { color: colors.brandSecondary, fontWeight: "700", fontSize: 13 },
  cardAddr: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },
  cardRecipient: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  cardTags: { flexDirection: "row", marginTop: 6, gap: 6, flexWrap: "wrap" },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    gap: 4,
  },
  tagDanger: { backgroundColor: colors.error },
  tagDangerText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  tagInfo: { backgroundColor: colors.brandTertiary },
  tagInfoText: { color: colors.brand, fontSize: 11, fontWeight: "700" },
  tagOk: { backgroundColor: "rgba(16,185,129,0.15)" },
  tagOkText: { color: colors.success, fontSize: 11, fontWeight: "700" },

  cardBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
});
