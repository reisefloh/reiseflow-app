"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchCalendarFeed } from "@/lib/calendar/feed";
import { authorizeGoogleCalendar, fetchGoogleCalendarEvents, listGoogleCalendars, prepareGoogleCalendar, type GoogleCalendar } from "@/lib/calendar/google";
import { parseCalendarFile } from "@/lib/calendar/parse";
import type { CourseCycle } from "@/lib/db/types";
import type { CalendarEvent, CalendarParseResult, CalendarSource } from "@/lib/calendar/types";

interface Props {
  cycle: CourseCycle;
  onEvents: (result: CalendarParseResult) => void;
}

const emptyResult = (events: CalendarEvent[]): CalendarParseResult => ({ events, issues: [], skippedRecurring: 0 });

export function CalendarSourcePicker({ cycle, onEvents }: Props) {
  const [source, setSource] = useState<CalendarSource>("file");
  const [feedUrl, setFeedUrl] = useState("");
  const [token, setToken] = useState<string>();
  const [calendars, setCalendars] = useState<GoogleCalendar[]>([]);
  const [calendarId, setCalendarId] = useState<string>();
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (source !== "google") return;
    let active = true;
    prepareGoogleCalendar()
      .then(() => active && setGoogleReady(true))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : "Google Kalender ist nicht verfügbar."));
    return () => { active = false; };
  }, [source]);

  async function load(action: () => Promise<CalendarParseResult>) {
    setBusy(true);
    setError("");
    try {
      onEvents(await action());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kalender konnte nicht gelesen werden.");
    } finally {
      setBusy(false);
    }
  }

  async function selectFile(file?: File) {
    if (!file) return;
    await load(() => parseCalendarFile(file));
  }

  async function connectGoogle() {
    setBusy(true);
    setError("");
    try {
      const accessToken = await authorizeGoogleCalendar();
      const available = await listGoogleCalendars(accessToken);
      setToken(accessToken);
      setCalendars(available);
      setCalendarId(available.find((calendar) => calendar.primary)?.id ?? available[0]?.id);
      if (!available.length) setError("Für dieses Google-Konto sind keine Kalender verfügbar.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google Kalender konnte nicht verbunden werden.");
    } finally {
      setBusy(false);
    }
  }

  const modes: Array<{ value: CalendarSource; label: string }> = [
    { value: "file", label: ".ics-Datei" },
    { value: "feed-url", label: "Kalender-URL" },
    { value: "google", label: "Google Kalender" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kalenderquelle">
        {modes.map((item) => (
          <Button key={item.value} type="button" variant={source === item.value ? "default" : "outline"} onClick={() => { setSource(item.value); setError(""); }}>
            {item.label}
          </Button>
        ))}
      </div>

      {source === "file" && (
        <div className="grid gap-2">
          <Label htmlFor="calendar-file">Kalenderdatei auswählen</Label>
          <Input
            id="calendar-file"
            type="file"
            accept=".ics,text/calendar"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void selectFile(file);
            }}
          />
          <p className="text-sm text-muted-foreground">Die Datei wird nur auf diesem Gerät gelesen. Maximal 10 MiB.</p>
        </div>
      )}

      {source === "feed-url" && (
        <div className="grid gap-2">
          <Label htmlFor="calendar-feed-url">HTTPS-Kalender-URL</Label>
          <Input id="calendar-feed-url" type="url" autoComplete="off" value={feedUrl} onChange={(event) => setFeedUrl(event.currentTarget.value)} placeholder="https://…" />
          <p className="text-sm text-muted-foreground">URL bleibt nur bis zum Schließen dieses Dialogs im Arbeitsspeicher. Bei Browser- oder CORS-Block laden Sie eine .ics-Datei.</p>
          <Button type="button" disabled={busy || !feedUrl.trim()} onClick={() => void load(() => fetchCalendarFeed(feedUrl))}>
            {busy ? "Kalender wird geladen …" : "Kalender laden"}
          </Button>
        </div>
      )}

      {source === "google" && (
        <div className="grid gap-3">
          {!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
            <p className="text-sm text-muted-foreground">Google-Zugriff erfordert eine OAuth-Client-ID. Der .ics-Import bleibt verfügbar.</p>
          )}
          {!token ? (
            <Button type="button" disabled={busy || !googleReady || !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID} onClick={() => void connectGoogle()}>
              {busy ? "Google wird verbunden …" : "Google Kalender verbinden"}
            </Button>
          ) : (
            <>
              <Label htmlFor="google-calendar-select">Kalender auswählen</Label>
              <Select value={calendarId ?? null} onValueChange={(value) => setCalendarId(value as string)}>
                <SelectTrigger id="google-calendar-select" className="w-full"><SelectValue placeholder="Kalender wählen" /></SelectTrigger>
                <SelectContent>
                  {calendars.map((calendar) => <SelectItem key={calendar.id} value={calendar.id}>{calendar.summary}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button
                type="button"
                disabled={busy || !calendarId}
                onClick={() => void load(async () => emptyResult(await fetchGoogleCalendarEvents(token, calendarId!, cycle)))}
              >
                {busy ? "Termine werden geladen …" : "Termine laden"}
              </Button>
              <p className="text-sm text-muted-foreground">Nur Leserechte. Zugriffstoken bleibt bis zum Schließen im Arbeitsspeicher.</p>
            </>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
