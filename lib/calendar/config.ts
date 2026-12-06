import { apiFetch } from "@/lib/analytics/api-wrapper";

let clientId: Promise<string> | undefined;

/** Google OAuth client ID from the server runtime config; empty when not configured. */
export function getGoogleClientId(): Promise<string> {
  clientId ??= apiFetch("/api/config")
    .then((response) => (response.ok ? response.json() : { googleClientId: "" }))
    .then((config: { googleClientId?: string }) => config.googleClientId ?? "")
    .catch(() => {
      clientId = undefined;
      return "";
    });
  return clientId;
}
