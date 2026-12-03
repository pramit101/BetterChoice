# Payments setup checklist

The code for Premium is already in place. These steps connect it to Apple and
RevenueCat.

**Current state:** the app uses a RevenueCat **Test Store** key (`test_…`), so
purchases can be tested with fake money before Apple is connected. Test Store
products are `monthly` and `yearly`; entitlement `betterchoice_pro`.

## 1. App Store Connect

- [ ] **Business** → accept the Paid Apps agreement, add bank + tax info (must say *Active*)
- [ ] developer.apple.com → Identifiers → App ID `com.pramit101.BetterChoice`, tick **In-App Purchase**
  - If that ID is taken by your old free team, pick a new one and update `ios.bundleIdentifier` in `app.json`
- [ ] **Apps → +** → create the app with that bundle ID
- [ ] **Monetization → Subscriptions** → group `BetterChoice Premium` with:

  | Product ID | Duration | Price |
  |---|---|---|
  | `premium_monthly` | 1 month | $6.99 |
  | `premium_yearly` | 1 year | $69.99 |

  The IDs must match exactly; they're also listed in `backend/services/revenuecat.js`
  (`PRODUCT_PERIODS`, alongside the Test Store `monthly`/`yearly`).
- [ ] **Users and Access → Sandbox** → create a sandbox tester
- [ ] **Users and Access → Integrations → In-App Purchase** → generate a key, download the `.p8`, note Key ID + Issuer ID

## 2. RevenueCat (app.revenuecat.com)

- [ ] New project → add **App Store** app with the same bundle ID, upload the `.p8` key
- [ ] Copy the Apple Server Notification URL RevenueCat shows → App Store Connect → App Information → **App Store Server Notifications** (production + sandbox)
- [ ] **Products** → import `premium_monthly`, `premium_yearly`
- [ ] **Entitlements** → attach both to the existing `betterchoice_pro` entitlement
- [ ] **Offerings** → in the `default` offering, point the **Monthly** and **Annual** packages at the App Store products
- [ ] Delete the Test Store `lifetime` product (we only sell monthly + yearly)
- [ ] **API keys** → copy the iOS public key (starts with `appl_`)
- [ ] **Customer Center** → configure it (Tools → Customer Center); Settings → Manage subscription opens it

## 3. Paste the keys

Root `.env` (the app):

```
EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxxxxxxx   # replaces the test_ key
EXPO_PUBLIC_PRIVACY_URL=https://your-site/privacy
```

A privacy policy URL is required by Apple. Terms defaults to Apple's standard EULA.

`backend/.env` already has `FIREBASE_PROJECT_ID` and `REVENUECAT_WEBHOOK_AUTH`.

## 4. Webhook

RevenueCat needs a public URL for your backend.

- Testing: run the backend, then expose it, e.g. `npx localtunnel --port 3000`
- RevenueCat → **Integrations → Webhooks** → add:
  - URL: `https://<your-public-host>/api/webhooks/revenuecat`
  - Authorization header: the full `REVENUECAT_WEBHOOK_AUTH` value from `backend/.env` (including `Bearer `)
- Press **Send test event**; the backend logs `RevenueCat …: ignored: TEST`

## 5. Build and test

In-app purchases don't work in Expo Go. Build a dev build:

```
npx expo prebuild --clean
npx expo run:ios --device
```

On the iPhone: Settings → App Store → **Sandbox Account** → sign in with the sandbox tester.

Then check:
- [ ] Use 5 AI scans → paywall opens
- [ ] Buy yearly → "Activating…" → paywall closes, Settings shows *Premium · Yearly*
- [ ] Scan counter shows "149 scans left this month"
- [ ] Delete and reinstall → **Restore purchases** brings Premium back
- [ ] Sandbox subscriptions expire in minutes → back to free after expiry

## Before release

- Host the backend somewhere public (not a local IP) and set its env vars
- Update `constants/IP.tsx` to that URL
- App Review needs a demo account and a review screenshot of the paywall for each subscription
