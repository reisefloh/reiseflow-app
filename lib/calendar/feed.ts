import { MAX_CALENDAR_BYTES, parseCalendarText } from "./parse";
import type { CalendarParseResult } from "./types";

const SUPPORTED_FEED_HOSTS = new Set(["calendar.google.com", "outlook.office365.com", "outlook.live.com"]);

function fingerprint(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `feed-${(hash >>> 0).toString(16)}`;
}

export function validateFeedUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Geben Sie eine gültige Kalender-URL ein.");
  }
  if (url.protocol !== "https:" || url.username || url.password || !SUPPORTED_FEED_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("Unterstützt werden nur HTTPS-Kalender-URLs von Google Kalender oder Outlook.");
  }
  return url;
}

async function readBounded(response: Response) {
  const length = Number(response.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_CALENDAR_BYTES) {
    throw new Error("Der Kalenderfeed ist größer als 10 MiB.");
  }
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_CALENDAR_BYTES) throw new Error("Der Kalenderfeed ist größer als 10 MiB.");
    return text;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_CALENDAR_BYTES) {
        await reader.cancel();
        throw new Error("Der Kalenderfeed ist größer als 10 MiB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function fetchCalendarFeed(value: string, fetcher: typeof fetch = fetch): Promise<CalendarParseResult> {
  const url = validateFeedUrl(value);
  let response: Response;
  try {
    response = await fetcher(url.toString(), { method: "GET", credentials: "omit", redirect: "error", cache: "no-store" });
  } catch {
    throw new Error("Der Kalenderfeed ist im Browser nicht erreichbar. Laden Sie stattdessen eine .ics-Datei hoch.");
  }
  if (!response.ok) throw new Error(`Der Kalenderfeed konnte nicht geladen werden (HTTP ${response.status}).`);
  const text = await readBounded(response);
  return parseCalendarText(text, "feed-url", fingerprint(url.toString()));
}
