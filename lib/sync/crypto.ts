const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 10 random characters (50 bit), shown as XXXXX-XXXXX. The code never leaves the two devices. */
export function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const raw = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

export function normalizeCode(input: string): string | undefined {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return raw.length === 10 && [...raw].every((c) => ALPHABET.includes(c)) ? raw : undefined;
}

const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** The server only sees `id` (a hash) and ciphertext; the key is derived from the secret code. */
export async function derive(code: string) {
  const raw = normalizeCode(code);
  if (!raw) throw new Error("Ungültiger Code.");
  const id = Array.from((await sha256(`sync-id:${raw}`)).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  const key = await crypto.subtle.importKey("raw", (await sha256(`sync-key:${raw}`)) as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
  return { id, key };
}

export async function encrypt(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)));
  return toBase64(new Uint8Array([...iv, ...data]));
}

export async function decrypt(key: CryptoKey, text: string): Promise<string> {
  const bytes = fromBase64(text);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return new TextDecoder().decode(plain);
}
