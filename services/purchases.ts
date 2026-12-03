import { PREMIUM_ENTITLEMENT, REVENUECAT_IOS_KEY } from "@/constants/payments";
import { Platform } from "react-native";
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  PurchasesOffering,
  PurchasesPackage,
} from "react-native-purchases";
import RevenueCatUI from "react-native-purchases-ui";

// Thin wrapper around RevenueCat so screens never touch the SDK directly.
// The server stays the source of truth for scan quota; RevenueCat's
// CustomerInfo is only used to update the UI instantly after a purchase.

let configured = false;

export function purchasesAvailable() {
  return Platform.OS === "ios" && !!REVENUECAT_IOS_KEY;
}

/** Call once a Firebase user is known. Ties purchases to their uid. */
export async function identifyPurchaser(firebaseUid: string) {
  if (!purchasesAvailable()) return;

  if (!configured) {
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: REVENUECAT_IOS_KEY, appUserID: firebaseUid });
    configured = true;
    return;
  }
  await Purchases.logIn(firebaseUid);
}

export async function resetPurchaser() {
  if (!configured) return;
  try {
    await Purchases.logOut();
  } catch {
    // logOut throws if the current user is already anonymous
  }
}

export function hasPremium(info: CustomerInfo | null) {
  return !!info?.entitlements.active[PREMIUM_ENTITLEMENT];
}

export async function getCurrentOffering(): Promise<PurchasesOffering | null> {
  if (!configured) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.current;
}

export type PurchaseOutcome =
  | { status: "success"; info: CustomerInfo }
  | { status: "cancelled" }
  | { status: "error"; message: string };

export async function buyPackage(pkg: PurchasesPackage): Promise<PurchaseOutcome> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { status: "success", info: customerInfo };
  } catch (e: any) {
    if (e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR || e?.userCancelled) {
      return { status: "cancelled" };
    }
    return { status: "error", message: e?.message ?? "Purchase failed" };
  }
}

export async function restore(): Promise<PurchaseOutcome> {
  try {
    const info = await Purchases.restorePurchases();
    return { status: "success", info };
  } catch (e: any) {
    return { status: "error", message: e?.message ?? "Restore failed" };
  }
}

/**
 * Opens RevenueCat's Customer Center (cancel, change plan, restore, refund
 * requests). Falls back to Apple's own subscription sheet if it can't open.
 */
export async function manageSubscription() {
  if (!configured) return;
  try {
    await RevenueCatUI.presentCustomerCenter();
  } catch (e) {
    console.warn("Customer Center unavailable, using App Store sheet:", e);
    await Purchases.showManageSubscriptions();
  }
}

/**
 * Fires whenever RevenueCat learns the user's subscription changed (renewal,
 * cancellation, purchase on another device). Returns an unsubscribe function.
 */
export function onCustomerInfoChange(listener: (info: CustomerInfo) => void) {
  if (!configured) return () => {};
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(listener);
  };
}
