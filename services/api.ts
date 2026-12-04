import { auth } from "@/fireconfig";

/**
 * `fetch` for our backend: adds the signed-in user's Firebase ID token, which
 * every route except /health requires. Same signature as fetch.
 */
export async function authFetch(url: string, init: RequestInit = {}) {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}
