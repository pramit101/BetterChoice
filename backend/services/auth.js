import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// Verifying ID tokens only needs the project ID (Google's public keys are
// fetched automatically), so no service-account file is required.
// Created lazily because server.js loads .env after its imports run.
let firebaseAuth;
function adminAuth() {
  if (!firebaseAuth) {
    firebaseAuth = getAuth(
      initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID }),
    );
  }
  return firebaseAuth;
}

/**
 * Express middleware: requires `Authorization: Bearer <Firebase ID token>`.
 * On success sets `req.firebaseUid` to the verified user's uid.
 */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    next();
  } catch (error) {
    console.warn("Rejected Firebase ID token:", error.code ?? error.message);
    res.status(401).json({ error: "Invalid or expired auth token" });
  }
}
