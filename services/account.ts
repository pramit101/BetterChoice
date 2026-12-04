import { IP } from "@/constants/IP";
import { auth } from "@/fireconfig";
import { authFetch } from "@/services/api";
import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";

/**
 * Permanently deletes the signed-in user's account:
 * 1. re-checks their password (Firebase requires a recent sign-in to delete),
 * 2. deletes their data on our backend,
 * 3. deletes their Firebase login, which signs them out.
 * Throws an Error with a user-facing message on failure.
 */
export async function deleteAccount(password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error("You're not signed in.");

  try {
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email, password),
    );
  } catch (e: any) {
    throw new Error(friendlyAuthError(e?.code));
  }

  const res = await authFetch(`${IP}/api/account`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error("We couldn't delete your data. Please try again.");
  }

  try {
    await deleteUser(user);
  } catch (e: any) {
    // Data is already gone; the login is all that's left, so retrying is safe.
    throw new Error(
      `Your data was deleted, but removing your login failed (${e?.code ?? "unknown error"}). Please try again.`,
    );
  }
}

function friendlyAuthError(code?: string) {
  switch (code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "That password isn't right.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "No internet connection. Please try again.";
    default:
      return "We couldn't confirm your password. Please try again.";
  }
}
