import { getOrCreateClientSignature } from "./client-signature";
import { CLIENT_SIGNATURE_HEADER } from "./types";

/** fetch() for the app's own API: adds the anonymous X-Client-Signature header. */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const sig = await getOrCreateClientSignature();
  const headers = new Headers(init.headers);
  if (sig) headers.set(CLIENT_SIGNATURE_HEADER, sig);
  return fetch(input, { ...init, headers });
}

/** Records that this installation is active (once per app launch). */
export async function trackActive(): Promise<void> {
  try {
    await apiFetch("/api/analytics/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "unknown" }),
    });
  } catch {
    // analytics must never disturb the app (offline etc.)
  }
}
