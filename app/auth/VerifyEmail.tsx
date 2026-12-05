import { useAuth } from "@/services/AuthContext";
import { logOut, resendVerificationEmail } from "@/services/authprovider";
import { useTheme } from "@/services/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { MailCheck } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const RESEND_COOLDOWN_S = 60;

// Shown after sign-up (and to any signed-in user whose email isn't verified).
// The root layout moves on to onboarding / the app once it's verified.
export default function VerifyEmailScreen() {
  const { user, checkEmailVerified } = useAuth();
  const { dark } = useTheme();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_S);
  const [resending, setResending] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // A verification email was just sent at sign-up, so start on cooldown.
  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN_S);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1 && timer.current) clearInterval(timer.current);
        return Math.max(0, c - 1);
      });
    }, 1000);
  };

  useEffect(() => {
    startCooldown();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  // Coming back from the mail app: check automatically.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkEmailVerified();
    });
    return () => sub.remove();
  }, [checkEmailVerified]);

  const handleCheck = async () => {
    setChecking(true);
    setMessage("");
    const verified = await checkEmailVerified();
    setChecking(false);
    if (!verified) {
      setMessage(
        "Not verified yet. Tap the link in the email, then try again.",
      );
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setMessage("");
    try {
      await resendVerificationEmail();
      setMessage("Sent! Check your inbox and spam folder.");
      startCooldown();
    } catch (e: any) {
      setMessage(
        e?.code === "auth/too-many-requests"
          ? "Too many emails sent. Please wait a few minutes."
          : "Couldn't send the email. Check your connection and try again.",
      );
    } finally {
      setResending(false);
    }
  };

  const text = dark ? "#e8f5ee" : "#0a2318";
  const muted = dark ? "#8fb8a3" : "#3d6653";

  return (
    <SafeAreaView style={[styles.root, dark && styles.rootDark]}>
      <View style={styles.content}>
        <LinearGradient
          colors={["#2db87a", "#0d3d2b"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconBox}
        >
          <MailCheck size={36} color="#fff" />
        </LinearGradient>

        <Text style={[styles.title, { color: text }]}>Verify your email</Text>
        <Text style={[styles.body, { color: muted }]}>
          We sent a verification link to
        </Text>
        <Text style={[styles.email, { color: text }]}>{user?.email}</Text>
        <Text style={[styles.body, { color: muted }]}>
          Tap the link in the email, then come back here.
        </Text>

        <TouchableOpacity
          onPress={handleCheck}
          disabled={checking}
          activeOpacity={0.85}
          style={styles.btnWrap}
        >
          <LinearGradient
            colors={["#2db87a", "#0d3d2b"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.btn}
          >
            {checking ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>I've verified my email</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => Linking.openURL("message://").catch(() => {})}
          activeOpacity={0.7}
          style={[styles.secondaryBtn, dark && styles.secondaryBtnDark]}
        >
          <Text style={styles.secondaryText}>Open Mail</Text>
        </TouchableOpacity>

        {!!message && (
          <Text style={[styles.message, { color: muted }]}>{message}</Text>
        )}

        <TouchableOpacity
          onPress={handleResend}
          disabled={cooldown > 0 || resending}
          style={styles.linkBtn}
        >
          <Text
            style={[
              styles.link,
              (cooldown > 0 || resending) && { opacity: 0.5 },
            ]}
          >
            {resending
              ? "Sending…"
              : cooldown > 0
                ? `Resend email in ${cooldown}s`
                : "Resend email"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => logOut()} style={styles.linkBtn}>
          <Text style={[styles.linkMuted, { color: muted }]}>
            Wrong email? Use a different account
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fafdf8" },
  rootDark: { backgroundColor: "#081410" },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  iconBox: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: { fontSize: 26, fontWeight: "800", marginBottom: 10 },
  body: { fontSize: 15, textAlign: "center", lineHeight: 22 },
  email: {
    fontSize: 16,
    fontWeight: "700",
    marginVertical: 6,
    textAlign: "center",
  },
  btnWrap: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 28,
  },
  btn: { paddingVertical: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryBtn: {
    width: "100%",
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(45,184,122,0.35)",
    backgroundColor: "rgba(45,184,122,0.08)",
  },
  secondaryBtnDark: { backgroundColor: "rgba(45,184,122,0.12)" },
  secondaryText: { color: "#2db87a", fontSize: 15, fontWeight: "700" },
  message: { fontSize: 14, textAlign: "center", marginTop: 16 },
  linkBtn: { marginTop: 18, padding: 4 },
  link: { color: "#2db87a", fontSize: 15, fontWeight: "600" },
  linkMuted: { fontSize: 14 },
});
