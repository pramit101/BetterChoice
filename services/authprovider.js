import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
} from "firebase/auth";
import { auth } from "../fireconfig";

export const signUp = async (email, password, fullName) => {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, {
    displayName: fullName,
  });
  // Don't block sign-up if the email fails to send; the Verify Email screen
  // has a Resend button.
  await sendEmailVerification(user).catch((e) =>
    console.warn("Verification email failed:", e?.code),
  );
  await user.reload();
  return auth.currentUser;
};

export const signIn = async (email, password) => {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  return user;
};

export const logOut = async () => {
  await signOut(auth);
};

export const resendVerificationEmail = async () => {
  if (!auth.currentUser) throw new Error("Not signed in");
  await sendEmailVerification(auth.currentUser);
};

/** Re-reads the user from Firebase; returns true once the email is verified. */
export const reloadEmailVerified = async () => {
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  return !!auth.currentUser?.emailVerified;
};

export const resetPassword = async (email) => {
  await sendPasswordResetEmail(auth, email.trim());
};
