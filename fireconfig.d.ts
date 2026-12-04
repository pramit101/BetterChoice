// Types for fireconfig.js, so TypeScript files that import it are checked.
import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";

export const app: FirebaseApp;
export const auth: Auth;
