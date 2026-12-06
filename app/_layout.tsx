import { AuthProvider, useAuth } from "@/services/AuthContext";
import { setupNotifications } from "@/services/notifications";
import { SubscriptionProvider } from "@/services/SubscriptionContext";
import { ThemeProvider, useTheme } from "@/services/ThemeContext";
import {
  ErrorBoundaryProps,
  Stack,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { LogBox, Text, TouchableOpacity, View } from "react-native";
import "react-native-reanimated";
import "../global.css";

// Hide dev-only warnings that come from libraries or are performance advice,
// so the LogBox banner doesn't cover the tab bar. Real errors still show, and
// these messages still print in the Metro terminal.
LogBox.ignoreLogs([
  "ImageBackground is deprecated",
  "SafeAreaView has been deprecated",
  "[Reanimated] Dependencies should only be used on the web",
  "(ADVICE)",
  // Shown when a different account signs in; configure() already uses the new
  // user ID, so purchases go to the right account.
  "The App User ID passed to configure differs",
]);

export const unstable_settings = {
  anchor: "(tabs)",
};

function RootLayoutNav() {
  const {
    user,
    isLoading,
    profile,
    refreshProfile,
    serverError,
    clearServerError,
    emailVerified,
  } = useAuth();
  const segments = useSegments();
  const { dark } = useTheme();
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const notificationsSetup = useRef(false);
  const handleRetry = async () => {
    setRetrying(true);
    try {
      clearServerError();
      await refreshProfile();
    } catch (e) {
      // stay on error screen, don't crash
    } finally {
      setRetrying(false);
    }
  };

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  useEffect(() => {
    if (user && profile?.isOnboarded && !notificationsSetup.current) {
      notificationsSetup.current = true;
      setupNotifications(user.uid);
    }
  }, [user, profile?.isOnboarded]);

  useEffect(() => {
    if (isLoading) return;
    if (serverError) return;
    const inAuthGroup = segments[0] === "auth";
    const inOnboardingGroup = segments[0] === "onboarding";

    const onVerifyScreen = inAuthGroup && segments[1] === "VerifyEmail";

    if (!user) {
      // 1. If not logged in, force to auth
      if (!inAuthGroup || onVerifyScreen) {
        router.replace("/auth/SignUp");
      }
    } else if (!emailVerified) {
      // 2. Signed in but email not verified yet
      if (!onVerifyScreen) router.replace("/auth/VerifyEmail");
    } else if (user && !profile?.isOnboarded && !inOnboardingGroup) {
      // 2. If logged in but not onboarded, force to onboarding
      router.replace("/onboarding/step1");
    } else if (
      user &&
      profile?.isOnboarded &&
      (inAuthGroup || inOnboardingGroup)
    ) {
      // 3. If logged in and onboarded, force to main app
      router.replace("/(tabs)");
    }
  }, [user, isLoading, segments, profile, emailVerified]);
  if (isLoading) return null;
  if (serverError) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F4FBF7",
          padding: 32,
        }}
      >
        <Text style={{ fontSize: 48, marginBottom: 16 }}>🔌</Text>
        <Text
          style={{
            fontSize: 20,
            fontWeight: "700",
            color: "#0a2318",
            marginBottom: 8,
          }}
        >
          Server Unreachable
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: "#7aaa91",
            textAlign: "center",
            lineHeight: 21,
            marginBottom: 32,
          }}
        >
          Could not connect to the BetterChoice server. Make sure your backend
          is running.
        </Text>
        <TouchableOpacity
          onPress={handleRetry}
          disabled={retrying}
          style={{
            backgroundColor: "#2db87a",
            paddingHorizontal: 32,
            paddingVertical: 14,
            borderRadius: 14,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>
            Try Again
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen
          name="paywall"
          options={{ headerShown: false, presentation: "modal" }}
        />
      </Stack>
      <StatusBar style={dark ? "light" : "dark"} />
    </>
  );
}
SplashScreen.preventAutoHideAsync();
// Last-resort screen if anything below throws while rendering, instead of a
// blank screen. Self-contained: it can't rely on the providers that failed.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("Unhandled render error:", error);
    SplashScreen.hideAsync().catch(() => {});
  }, [error]);

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
        backgroundColor: "#F4FBF7",
      }}
    >
      <Text style={{ fontSize: 40, marginBottom: 12 }}>🌿</Text>
      <Text
        style={{
          fontSize: 20,
          fontWeight: "700",
          color: "#0a2318",
          marginBottom: 8,
          textAlign: "center",
        }}
      >
        Something went wrong
      </Text>
      <Text
        style={{
          fontSize: 15,
          color: "#3d6653",
          textAlign: "center",
          marginBottom: 24,
        }}
      >
        Sorry about that. Your data is safe — please try again.
      </Text>
      <TouchableOpacity
        onPress={retry}
        activeOpacity={0.85}
        style={{
          backgroundColor: "#2db87a",
          paddingVertical: 14,
          paddingHorizontal: 32,
          borderRadius: 14,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>
          Try again
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <RootLayoutNav />
        </SubscriptionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
