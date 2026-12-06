import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from "@/constants/payments";
import * as WebBrowser from "expo-web-browser";

// Opens the legal documents and support page in an in-app browser sheet.
export const openTerms = () => WebBrowser.openBrowserAsync(TERMS_URL);
export const openPrivacy = () => WebBrowser.openBrowserAsync(PRIVACY_URL);
export const openSupport = () => WebBrowser.openBrowserAsync(SUPPORT_URL);
