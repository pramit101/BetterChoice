import { LogBox } from "react-native";

// Development only: stop the yellow/red LogBox banner from covering the tab
// bar. Every warning and error still prints in the Metro terminal, crashes
// still show the full-screen error, and render errors still hit the app's
// ErrorBoundary. Release builds never show LogBox at all.
//
// Loaded from index.js before expo-router, because some library warnings fire
// while modules are first imported — before any screen or layout code runs.
LogBox.ignoreAllLogs(true);
