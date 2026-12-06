const STORAGE_KEY = "rka-client-sig";

async function sha256Hex(input: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // insecure contexts (plain http) have no crypto.subtle: fall back to random bytes
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Non-personal device characteristics only. */
export function collectFingerprint(): string {
  return JSON.stringify({
    userAgent: navigator.userAgent,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    screen: `${window.screen.width}x${window.screen.height}`,
    platform: navigator.platform,
  });
}

export async function createClientSignature(fingerprint: string): Promise<string> {
  return `sig_${(await sha256Hex(fingerprint)).slice(0, 32)}`;
}

/** Anonymous, non-reversible installation signature, persisted in localStorage. */
export async function getOrCreateClientSignature(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
    const sig = await createClientSignature(collectFingerprint());
    localStorage.setItem(STORAGE_KEY, sig);
    return sig;
  } catch {
    return null;
  }
}
