import {
  FREE_BARCODE_LIMIT,
  FREE_SCAN_LIMIT,
  PREMIUM_MONTHLY_SCAN_LIMIT,
  PRIVACY_URL,
  TERMS_URL,
} from "@/constants/payments";
import {
  buyPackage,
  getCurrentOffering,
  hasPremium,
  purchasesAvailable,
  restore,
} from "@/services/purchases";
import { useSubscription } from "@/services/SubscriptionContext";
import { useTheme } from "@/services/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Check, Crown, X } from "lucide-react-native";
import { MotiView } from "moti";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { PurchasesOffering, PurchasesPackage } from "react-native-purchases";
import { SafeAreaView } from "react-native-safe-area-context";

const C = {
  primary: "#2db87a",
  primaryDeep: "#0d3d2b",
  text: "#0a2318",
  textDark: "#e0f5ec",
  muted: "#7aaa91",
  mutedDark: "#5f9c80",
  bg: "#f4fbf7",
  bgDark: "#081410",
  card: "#fff",
  cardDark: "#0f2018",
};

const FEATURES = [
  `${PREMIUM_MONTHLY_SCAN_LIMIT} AI photo scans every month`,
  "Unlimited barcode scans",
  "Instant calories & macros from a photo",
  "Cancel anytime from your Apple ID",
];

type Busy = "loading" | "purchasing" | "activating" | "restoring" | null;

export default function PaywallScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { isPremium, waitForPremium } = useSubscription();

  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  const [busy, setBusy] = useState<Busy>(purchasesAvailable() ? "loading" : null);

  useEffect(() => {
    if (!purchasesAvailable()) return;
    getCurrentOffering()
      .then((o) => {
        setOffering(o);
        setSelected(o?.annual ?? o?.monthly ?? null);
      })
      .catch((e) => console.warn("Failed to load offerings:", e))
      .finally(() => setBusy(null));
  }, []);

  const monthly = offering?.monthly ?? null;
  const annual = offering?.annual ?? null;
  const savings =
    monthly && annual
      ? Math.round((1 - annual.product.price / (monthly.product.price * 12)) * 100)
      : 0;

  const finishPurchase = async () => {
    setBusy("activating");
    const confirmed = await waitForPremium();
    setBusy(null);
    if (!confirmed) {
      // Apple charged them; our webhook is just slow. Don't make it look like a failure.
      Alert.alert(
        "You're subscribed!",
        "Premium is being activated and your scans will unlock in a moment.",
      );
    }
    router.back();
  };

  const handlePurchase = async () => {
    if (!selected) return;
    setBusy("purchasing");
    const outcome = await buyPackage(selected);
    if (outcome.status === "success") return finishPurchase();
    setBusy(null);
    if (outcome.status === "error") Alert.alert("Purchase failed", outcome.message);
  };

  const handleRestore = async () => {
    setBusy("restoring");
    const outcome = await restore();
    if (outcome.status === "success" && hasPremium(outcome.info)) {
      return finishPurchase();
    }
    setBusy(null);
    Alert.alert(
      outcome.status === "error" ? "Restore failed" : "Nothing to restore",
      outcome.status === "error"
        ? outcome.message
        : "We couldn't find an active subscription for this Apple ID.",
    );
  };

  const subtitle =
    reason === "limit"
      ? `You've used your ${FREE_SCAN_LIMIT === 1 ? "free AI scan" : `${FREE_SCAN_LIMIT} free AI scans`}. Upgrade to keep snapping meals.`
      : reason === "barcode_limit"
        ? `You've used your ${FREE_BARCODE_LIMIT} free barcode scans. Upgrade for unlimited scanning.`
        : "Log meals in seconds by snapping a photo.";

  const text = dark ? C.textDark : C.text;
  const muted = dark ? C.mutedDark : C.muted;
  const unavailable = busy !== "loading" && !offering;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: dark ? C.bgDark : C.bg }]}>
      <TouchableOpacity
        onPress={() => router.back()}
        style={[styles.close, { backgroundColor: dark ? C.cardDark : C.card }]}
        hitSlop={12}
        accessibilityLabel="Close"
      >
        <X size={18} color={muted} />
      </TouchableOpacity>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <MotiView
          from={{ opacity: 0, translateY: -12 }}
          animate={{ opacity: 1, translateY: 0 }}
          style={styles.hero}
        >
          <LinearGradient
            colors={["#FDE68A", "#F5B41B", "#C98A0C"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroIcon}
          >
            <Crown
              size={38}
              color="#ffffff"
              fill="rgba(255,255,255,0.92)"
              strokeWidth={1.75}
            />
          </LinearGradient>
          <Text style={[styles.title, { color: text }]}>BetterChoice Premium</Text>
          <Text style={[styles.subtitle, { color: muted }]}>{subtitle}</Text>
        </MotiView>

        <View style={[styles.card, dark && styles.cardDark]}>
          {FEATURES.map((f) => (
            <View key={f} style={styles.feature}>
              <View style={styles.featureTick}>
                <Check size={14} color="#fff" strokeWidth={3} />
              </View>
              <Text style={[styles.featureText, { color: text }]}>{f}</Text>
            </View>
          ))}
        </View>

        {isPremium ? (
          <View style={[styles.card, dark && styles.cardDark, styles.notice]}>
            <Text style={[styles.noticeTitle, { color: text }]}>You&apos;re Premium 🎉</Text>
            <Text style={[styles.noticeText, { color: muted }]}>
              Manage your plan from Settings.
            </Text>
          </View>
        ) : busy === "loading" ? (
          <ActivityIndicator color={C.primary} style={{ marginVertical: 32 }} />
        ) : unavailable ? (
          <View style={[styles.card, dark && styles.cardDark, styles.notice]}>
            <Text style={[styles.noticeTitle, { color: text }]}>Coming soon</Text>
            <Text style={[styles.noticeText, { color: muted }]}>
              Premium plans aren&apos;t available yet. Check back shortly.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {annual && (
              <PlanCard
                pkg={annual}
                title="Yearly"
                price={`${annual.product.priceString} / year`}
                detail={
                  annual.product.pricePerMonthString
                    ? `Just ${annual.product.pricePerMonthString} / month`
                    : undefined
                }
                badge={savings > 0 ? `Save ${savings}%` : undefined}
                selected={selected?.identifier === annual.identifier}
                onSelect={setSelected}
                dark={dark}
              />
            )}
            {monthly && (
              <PlanCard
                pkg={monthly}
                title="Monthly"
                price={`${monthly.product.priceString} / month`}
                selected={selected?.identifier === monthly.identifier}
                onSelect={setSelected}
                dark={dark}
              />
            )}
          </View>
        )}
      </ScrollView>

      {!isPremium && (
        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handlePurchase}
            disabled={!selected || busy !== null}
            activeOpacity={0.85}
            style={[styles.ctaWrap, (!selected || busy !== null) && { opacity: 0.5 }]}
          >
            <LinearGradient
              colors={[C.primary, C.primaryDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.cta}
            >
              {busy === "purchasing" || busy === "activating" ? (
                <View style={styles.ctaRow}>
                  <ActivityIndicator color="#fff" />
                  {busy === "activating" && (
                    <Text style={styles.ctaText}>Activating…</Text>
                  )}
                </View>
              ) : (
                <Text style={styles.ctaText}>Continue</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={[styles.legal, { color: muted }]}>
            Payment is charged to your Apple ID at confirmation. The subscription
            renews automatically unless cancelled at least 24 hours before the end
            of the current period. Manage or cancel in your App Store account
            settings.
          </Text>

          <View style={styles.links}>
            <TouchableOpacity
              onPress={handleRestore}
              disabled={busy !== null || !purchasesAvailable()}
            >
              {busy === "restoring" ? (
                <ActivityIndicator size="small" color={muted} />
              ) : (
                <Text style={[styles.link, { color: muted }]}>Restore purchases</Text>
              )}
            </TouchableOpacity>
            <Text style={{ color: muted }}>·</Text>
            <TouchableOpacity onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
              <Text style={[styles.link, { color: muted }]}>Terms</Text>
            </TouchableOpacity>
            {!!PRIVACY_URL && (
              <>
                <Text style={{ color: muted }}>·</Text>
                <TouchableOpacity onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
                  <Text style={[styles.link, { color: muted }]}>Privacy</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function PlanCard({
  pkg,
  title,
  price,
  detail,
  badge,
  selected,
  onSelect,
  dark,
}: {
  pkg: PurchasesPackage;
  title: string;
  price: string;
  detail?: string;
  badge?: string;
  selected: boolean;
  onSelect: (p: PurchasesPackage) => void;
  dark: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={() => onSelect(pkg)}
      activeOpacity={0.85}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[
        styles.plan,
        dark && styles.cardDark,
        selected && styles.planSelected,
      ]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.planTitle, { color: dark ? C.textDark : C.text }]}>
          {title}
        </Text>
        <Text style={[styles.planPrice, { color: dark ? C.mutedDark : C.muted }]}>
          {price}
        </Text>
        {detail && <Text style={styles.planDetail}>{detail}</Text>}
      </View>
      {badge && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 48, paddingBottom: 24 },
  close: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  hero: { alignItems: "center", marginBottom: 24 },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    backgroundColor: "#F5B41B",
    shadowColor: "#C98A0C",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  title: { fontSize: 26, fontWeight: "700", textAlign: "center" },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 12,
  },

  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(45,184,122,0.12)",
    padding: 18,
    marginBottom: 16,
    gap: 14,
  },
  cardDark: { backgroundColor: C.cardDark, borderColor: "rgba(45,184,122,0.15)" },
  feature: { flexDirection: "row", alignItems: "center", gap: 12 },
  featureTick: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: { fontSize: 15, fontWeight: "500", flex: 1 },

  notice: { alignItems: "center", gap: 6 },
  noticeTitle: { fontSize: 17, fontWeight: "700" },
  noticeText: { fontSize: 14, textAlign: "center" },

  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "rgba(45,184,122,0.15)",
    padding: 16,
  },
  planSelected: { borderColor: C.primary },
  planTitle: { fontSize: 16, fontWeight: "700" },
  planPrice: { fontSize: 14, marginTop: 2 },
  planDetail: { fontSize: 13, color: C.primary, fontWeight: "600", marginTop: 2 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "rgba(45,184,122,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: { borderColor: C.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary },
  badge: {
    backgroundColor: C.primary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { color: "#fff", fontSize: 12, fontWeight: "700" },

  footer: { paddingHorizontal: 20, paddingBottom: 8 },
  ctaWrap: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#1a6644",
    shadowColor: C.primaryDeep,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  cta: { paddingVertical: 16, alignItems: "center" },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  ctaText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  legal: { fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 12 },
  links: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  link: { fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },
});
