import { format, parseISO } from "date-fns";
import { cycleRange } from "./import";
import { getGoogleClientId } from "./config";
import type { CalendarEvent } from "./types";

const TOKEN_URL = "https://accounts.google.com/gsi/client";
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.calendarlist.readonly";
const EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events.readonly";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient(options: {
        client_id: string;
        scope: string;
        callback: (response: GoogleTokenResponse) => void;
        error_callback: (error: { type?: string }) => void;
      }): { requestAccessToken(options?: { prompt?: string }): void };
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

export interface GoogleCalendar {
  id: string;
  summary: string;
  primary?: boolean;
}

interface GoogleCalendarListResponse {
  items?: Array<{ id?: string; summary?: string; primary?: boolean; accessRole?: string }>;
  nextPageToken?: string;
}

interface GoogleDateTime {
  date?: string;
  dateTime?: string;
}

interface GoogleEvent {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GoogleDateTime;
  end?: GoogleDateTime;
  recurrence?: string[];
}

interface GoogleEventsResponse {
  items?: GoogleEvent[];
  nextPageToken?: string;
}

let identityScript: Promise<void> | undefined;

export async function prepareGoogleCalendar() {
  if (typeof window === "undefined") throw new Error("Google Kalender ist nur im Browser verfügbar.");
  if (window.google?.accounts.oauth2) return;
  identityScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TOKEN_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Die Google-Anmeldung konnte nicht geladen werden."));
    document.head.append(script);
  });
  await identityScript;
  if (!window.google?.accounts.oauth2) throw new Error("Die Google-Anmeldung ist nicht verfügbar.");
}

export async function authorizeGoogleCalendar() {
  const clientId = await getGoogleClientId();
  if (!clientId) throw new Error("Google Kalender ist noch nicht eingerichtet. Tragen Sie GOOGLE_CLIENT_ID in die .env ein.");
  const identity = typeof window === "undefined" ? undefined : window.google;
  if (!identity?.accounts.oauth2) {
    throw new Error("Die Google-Anmeldung ist noch nicht bereit. Wählen Sie Google Kalender erneut aus.");
  }
  return new Promise<string>((resolve, reject) => {
    const client = identity.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: `${CALENDAR_SCOPE} ${EVENTS_SCOPE}`,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error("Der Google-Kalenderzugriff wurde nicht erteilt."));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: () => reject(new Error("Die Google-Anmeldung wurde abgebrochen oder ist fehlgeschlagen.")),
    });
    client.requestAccessToken({ prompt: "consent" });
  });
}

async function googleGet<T>(path: string, token: string, params: URLSearchParams): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`https://www.googleapis.com/calendar/v3/${path}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new Error("Google Kalender ist im Browser nicht erreichbar.");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("Google hat den Kalenderzugriff abgelehnt. Verbinden Sie den Kalender erneut.");
    throw new Error(`Google Kalender konnte nicht geladen werden (HTTP ${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export async function listGoogleCalendars(token: string): Promise<GoogleCalendar[]> {
  const calendars: GoogleCalendar[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({ maxResults: "250", fields: "items(id,summary,primary,accessRole),nextPageToken" });
    if (pageToken) params.set("pageToken", pageToken);
    const response = await googleGet<GoogleCalendarListResponse>("users/me/calendarList", token, params);
    calendars.push(...(response.items ?? [])
      .filter((item) => item.accessRole !== "none" && item.id && item.summary)
      .map((item) => ({ id: item.id!, summary: item.summary!, primary: item.primary })));
    pageToken = response.nextPageToken;
  } while (pageToken);
  return calendars;
}

function googleDateTime(value?: GoogleDateTime) {
  if (!value) return { date: "", time: undefined as string | undefined };
  if (value.date) return { date: value.date, time: undefined as string | undefined };
  if (!value.dateTime) return { date: "", time: undefined as string | undefined };
  const date = parseISO(value.dateTime);
  if (Number.isNaN(date.getTime())) return { date: "", time: undefined as string | undefined };
  return { date: format(date, "yyyy-MM-dd"), time: format(date, "HH:mm") };
}

export async function fetchGoogleCalendarEvents(token: string, calendarId: string, cycle: import("@/lib/db/types").CourseCycle): Promise<CalendarEvent[]> {
  const range = cycleRange(cycle);
  const events: CalendarEvent[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      timeMin: range.start,
      timeMax: range.end,
      singleEvents: "false",
      maxResults: "2500",
      fields: "items(id,summary,description,location,start,end,recurrence),nextPageToken",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const response = await googleGet<GoogleEventsResponse>(`calendars/${encodeURIComponent(calendarId)}/events`, token, params);
    for (const item of response.items ?? []) {
      if (!item.id || item.recurrence?.length) continue;
      const start = googleDateTime(item.start);
      const end = googleDateTime(item.end);
      if (!start.date) continue;
      const id = item.id;
      events.push({
        source: "google",
        sourceCalendarId: calendarId,
        sourceEventId: id,
        sourceEventKey: ["google", calendarId, id].map(encodeURIComponent).join(":"),
        title: item.summary?.trim() || "Unbenannter Termin",
        description: item.description?.trim() || undefined,
        location: item.location?.trim() || undefined,
        date: start.date,
        startTime: start.time,
        endTime: end.time,
        timeZoneStatus: "resolved",
        recurring: false,
      });
    }
    pageToken = response.nextPageToken;
  } while (pageToken);
  return events;
}
