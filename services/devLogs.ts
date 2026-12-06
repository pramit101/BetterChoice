import { LogBox } from "react-native";

// Hide dev-only warnings that come from libraries or are performance advice,
// so the LogBox banner doesn't cover the tab bar. Real errors still show, and
// these messages still print in the Metro terminal.
//
// Loaded from index.js before expo-router, because some of these fire while
// modules are first imported — before any screen or layout code runs.
LogBox.ignoreLogs([
  "ImageBackground is deprecated",
  "SafeAreaView has been deprecated",
  "[Reanimated] Dependencies should only be used on the web",
  "(ADVICE)",
  // Shown when a different account signs in; configure() already uses the new
  // user ID, so purchases go to the right account.
  "The App User ID passed to configure differs",
]);
