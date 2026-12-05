// Payments config. Everything here is filled from the root .env; until the
// values exist the paywall shows "Coming soon" instead of crashing.

// RevenueCat → Project settings → API keys. A "test_" key uses RevenueCat's
// Test Store (no Apple needed); swap for the iOS public "appl_" key later.
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? "";

// Must match the entitlement identifier in the RevenueCat dashboard.
export const PREMIUM_ENTITLEMENT = "betterchoice_pro";

// Apple requires both links on the paywall.
export const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_URL ??
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? "";

// Shown on the paywall; keep in sync with backend/services/entitlements.js.
export const FREE_SCAN_LIMIT = 1;
export const FREE_BARCODE_LIMIT = 10;
export const PREMIUM_MONTHLY_SCAN_LIMIT = 150;
