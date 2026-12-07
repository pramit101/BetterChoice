# App Review — reply to "We need additional information"

Paste the **Reply** section into the App Review message in App Store Connect (and attach the screen recording).
Paste the same text into **App Review Information → Notes** on the version page, so it's there for future submissions.

Replace the `[…]` placeholders before sending.

---

## Reply

Hello App Review team,

Thank you for reviewing BetterChoice. Please find the requested information below. A screen recording made on a physical iPhone running the latest iOS is attached.

**1. Screen recording**
Attached. Recorded on [iPhone model], iOS [version]. It starts at app launch and shows: account registration and email verification, sign in, setting up a personal plan, logging a meal with an AI photo scan, scanning a barcode, logging exercise, viewing the paywall and purchasing Premium (sandbox), and deleting the account in Settings. BetterChoice has no user-generated content shared with other users (no social features, comments or public profiles), so reporting and blocking do not apply.

**2. Purpose and target audience**
BetterChoice is a nutrition and calorie tracker for adults (16+) who want to eat healthier, lose, maintain or gain weight. Logging food by hand is slow and is the main reason people stop tracking. BetterChoice makes it quick: users take a photo of a meal and receive an estimate of calories, protein, carbs and fat, or scan a packaged food's barcode. The app builds a daily calorie and macro target from the user's age, height, weight, activity level and goal, and shows progress for each day on one dashboard. It is a general wellness app and does not provide medical advice.

**3. Setup and accessing the main features**
Demo account (email already verified):
- Email: [demo email]
- Password: [demo password]

Steps:
1. Launch the app and sign in with the demo account. (New users sign up with name, email and password, then verify their email via the link sent to them.)
2. The demo account already has a plan. A new account is asked for age, height, weight, activity level and goal, and gets a daily calorie and macro target.
3. Home tab: daily calories remaining, macro progress, and the week strip to switch days.
4. Log food: tap the + / Scan button. Choose "Scan meal" to take a photo of any meal (AI estimate), "Barcode" to scan a packaged product, or search foods. Review the numbers, then add to Breakfast, Lunch, Dinner or Snacks.
5. Log exercise: on Home, tap "Log Exercise", pick an activity and duration; calories burned are estimated and subtracted from the day's total.
6. Premium: free users get 5 AI photo scans and 10 barcode scans. After that, or via Settings → Upgrade to Premium, the paywall offers the subscriptions.
7. Account deletion: Settings → Delete account → confirm with password. This permanently deletes the account and all data.

No sample files are needed; any photo of food works for the AI scan, and any packaged food barcode works for the barcode scanner.

**4. External services used**
- Firebase Authentication (Google): account sign-up, sign-in, email verification and password reset.
- Google Gemini API (gemini-2.5-flash): AI estimation of calories and macros from meal photos, and the initial nutrition plan.
- Open Food Facts: product and nutrition data for barcode scans (open database, ODbL licence).
- Apple In-App Purchase via RevenueCat: subscription purchases, renewals and entitlement status.
- Supabase (PostgreSQL database and storage): stores user profiles, plans, food logs and meal photos.
- Railway: hosts our backend API.
- Expo push notifications: optional meal-logging reminders.

**5. Regional differences**
The app works the same in all regions where it is available. It is not offered in China mainland because the AI meal-scan feature uses Google Gemini.

**6. Regulated industry / third-party material**
BetterChoice is not in a regulated industry and is not a medical device; it gives general wellness nutrition estimates and says so in the app and the description. Product data from Open Food Facts is used under the Open Database License, which allows commercial use with attribution. No other protected third-party material is used.

**7. In-App Purchases**
BetterChoice Premium, an auto-renewable subscription in one subscription group, offered as:
- Premium Monthly ([price]/month)
- Premium Yearly ([price]/year)
Premium unlocks 150 AI photo scans per month (instead of 5 in total on the free plan) and unlimited barcode scans (instead of 10). Subscriptions can be managed or cancelled in Settings → Manage subscription or in Apple ID settings, and restored from the paywall with "Restore purchases".

Kind regards,
Pramit Gautam
BetterChoice — betterchoicefitness1@gmail.com

---

## Screen recording — what to film (in this order)

Record on your iPhone: Control Centre → Screen Recording. Aim for 3–5 minutes. Turn on Do Not Disturb first.

1. **Launch** the app from the Home Screen (start the recording *before* tapping the icon). If you're signed in, tap Log out in Settings first.
2. **Sign up** with a fresh email → show the "Verify your email" screen → open the email and tap the link → back in the app, continue.
3. **Plan setup**: enter age, height, weight, activity, goal → show the generated targets.
4. **Home**: scroll the dashboard briefly; tap another day in the week strip and back.
5. **AI photo scan**: scan a real meal → show the result → add it to a meal → show Home updated.
6. **Barcode scan**: scan a packaged product → add it.
7. **Log Exercise**: add a workout → show "Burned" update.
8. **Paywall**: Settings → Upgrade to Premium (or use up free scans) → show both plans → buy one with your **Sandbox** account → show Premium unlocked (crown on avatar / Settings shows plan).
9. **Log out and sign in** again with the account.
10. **Delete account**: Settings → Delete account → enter password → confirm → show you're back at the sign-in screen.

Tips:
- Use a Sandbox tester for the purchase (Settings → App Store → Sandbox Account on the iPhone), so you're not charged.
- Use the TestFlight build 3 or a Xcode-installed Release build; it must be the same app version you submitted.
- Trim the video in Photos if needed; upload as .mov/.mp4 in the App Store Connect reply.
