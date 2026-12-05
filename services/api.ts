import { auth } from "@/fireconfig";

// Long enough for AI photo analysis, short enough that a dead connection
// doesn't leave spinners running forever.
const DEFAULT_TIMEOUT_MS = 45_000;

/**
 * `fetch` for our backend: adds the signed-in user's Firebase ID token, which
 * every route except /health requires. Same signature as fetch, and rejects
 * (like a network error) if the server doesn't answer in time.
 */
export async function authFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
) {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  if (init.signal) return fetch(url, { ...init, headers });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
