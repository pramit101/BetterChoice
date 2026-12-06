import { IP } from "@/constants/IP";
import { authFetch } from "@/services/api";
import { useAuth } from "@/services/AuthContext";
import {
  identifyPurchaser,
  onCustomerInfoChange,
  resetPurchaser,
} from "@/services/purchases";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Mirrors GET /api/subscription (backend/services/entitlements.js).
export type ScanQuota = {
  tier: "FREE" | "PREMIUM";
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string | null;
  subscription: {
    status: string;
    billingPeriod: "MONTHLY" | "YEARLY";
    currentPeriodEnd: string;
    willRenew: boolean;
    /** Plan that starts at the next renewal (Apple applies plan switches then). */
    pendingBillingPeriod?: "MONTHLY" | "YEARLY" | null;
  } | null;
  /** Barcode lookups: limit/remaining are null when unlimited (premium). */
  barcode: {
    tier: "FREE" | "PREMIUM";
    used: number;
    limit: number | null;
    remaining: number | null;
  };
};

type SubscriptionContextType = {
  quota: ScanQuota | null;
  isPremium: boolean;
  refresh: () => Promise<ScanQuota | null>;
  /** After a purchase the webhook takes a few seconds; poll until the server agrees. */
  waitForPremium: () => Promise<boolean>;
  /** Lets a scan response update the counter without another request. */
  setQuota: (q: ScanQuota) => void;
};

const SubscriptionContext = createContext<SubscriptionContextType>({
  quota: null,
  isPremium: false,
  refresh: async () => null,
  waitForPremium: async () => false,
  setQuota: () => {},
});

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [quota, setQuota] = useState<ScanQuota | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return null;
    try {
      const res = await authFetch(`${IP}/api/subscription`);
      if (!res.ok) return null;
      const data: ScanQuota = await res.json();
      setQuota(data);
      return data;
    } catch {
      return null;
    }
  }, [user]);

  const waitForPremium = useCallback(async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const q = await refresh();
      if (q?.tier === "PREMIUM") return true;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }, [refresh]);

  useEffect(() => {
    if (!user) {
      setQuota(null);
      resetPurchaser();
      return;
    }

    let cancelled = false;
    let unsubscribe = () => {};
    identifyPurchaser(user.uid)
      .then(() => {
        if (cancelled) return;
        // The server decides scan limits, so re-ask it whenever RevenueCat
        // reports a change (renewal, cancellation, purchase elsewhere).
        unsubscribe = onCustomerInfoChange(() => refresh());
      })
      .catch((e) => console.warn("RevenueCat identify failed:", e));
    refresh();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user, refresh]);

  return (
    <SubscriptionContext.Provider
      value={{
        quota,
        isPremium: quota?.tier === "PREMIUM",
        refresh,
        waitForPremium,
        setQuota,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export const useSubscription = () => useContext(SubscriptionContext);
