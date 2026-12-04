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

// Routes anyone can call without signing in.
const PUBLIC_PATHS = new Set(["/health", "/api/webhooks/revenuecat"]);

/**
 * App-wide gate: every route except PUBLIC_PATHS needs a valid token, and a
 * `firebaseUid` sent in the body must be the signed-in user's own uid.
 * URL params are checked by `ownUidParam` (see server.js).
 */
export function authGate(req, res, next) {
  if (PUBLIC_PATHS.has(req.path)) return next();

  requireAuth(req, res, () => {
    const bodyUid = req.body?.firebaseUid;
    if (bodyUid !== undefined && bodyUid !== req.firebaseUid) {
      return res.status(403).json({ error: "Not allowed for this user" });
    }
    next();
  });
}

/** `app.param` handler: a uid in the URL must be the signed-in user's. */
export function ownUidParam(req, res, next, value) {
  if (value !== req.firebaseUid) {
    return res.status(403).json({ error: "Not allowed for this user" });
  }
  next();
}
