import { PRIVACY_URL, TERMS_URL } from "@/constants/payments";
import * as WebBrowser from "expo-web-browser";

// Opens the legal documents in an in-app browser sheet.
export const openTerms = () => WebBrowser.openBrowserAsync(TERMS_URL);
export const openPrivacy = () => WebBrowser.openBrowserAsync(PRIVACY_URL);
