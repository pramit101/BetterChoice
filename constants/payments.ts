// Payments config. Everything here is filled from the root .env; until the
// values exist the paywall shows "Coming soon" instead of crashing.

// RevenueCat → Project settings → API keys. A "test_" key uses RevenueCat's
// Test Store (no Apple needed); swap for the iOS public "appl_" key later.
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? "";

// Must match the entitlement identifier in the RevenueCat dashboard.
export const PREMIUM_ENTITLEMENT = "betterchoice_pro";

// Apple requires both links on the paywall; also shown on sign-in/up and in
// Settings. The .env values win; these defaults are the published documents.
export const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_URL ||
  "https://pramit101.github.io/betterchoice-legal/bc_tc.pdf";
export const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL ||
  "https://pramit101.github.io/betterchoice-legal/bc_pp.pdf";
export const SUPPORT_URL =
  process.env.EXPO_PUBLIC_SUPPORT_URL ||
  "https://pramit101.github.io/betterchoice-legal/support/";

// Shown on the paywall; keep in sync with backend/services/entitlements.js.
export const FREE_SCAN_LIMIT = 5;
export const FREE_BARCODE_LIMIT = 10;
export const PREMIUM_MONTHLY_SCAN_LIMIT = 150;
