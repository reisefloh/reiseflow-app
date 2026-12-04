"use client";

import { useEffect, useState } from "react";
import { CalendarDays, CloudDownload, FileUp, Link2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchCalendarFeed } from "@/lib/calendar/feed";
import { getGoogleClientId } from "@/lib/calendar/config";
import { authorizeGoogleCalendar, fetchGoogleCalendarEvents, listGoogleCalendars, prepareGoogleCalendar } from "@/lib/calendar/google";
import { parseCalendarFile } from "@/lib/calendar/parse";
import type { CourseCycle } from "@/lib/db/types";
import type { CalendarEvent, CalendarParseResult, CalendarSource } from "@/lib/calendar/types";

interface Props {
  cycle: CourseCycle;
  onEvents: (result: CalendarParseResult) => void;
}

const emptyResult = (events: CalendarEvent[]): CalendarParseResult => ({ events, issues: [], skippedRecurring: 0 });

export function CalendarSourcePicker({ cycle, onEvents }: Props) {
  const [source, setSource] = useState<CalendarSource>("google");
  const [clientId, setClientId] = useState<string | undefined>();
  const [feedUrl, setFeedUrl] = useState("");
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getGoogleClientId().then((id) => {
      setClientId(id);
      if (!id) setSource((current) => (current === "google" ? "file" : current));
    });
  }, []);

  useEffect(() => {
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
      if (!available.length) {
        setError("Für dieses Google-Konto sind keine Kalender verfügbar.");
        return;
      }
      const events = (await Promise.all(available.map((calendar) => fetchGoogleCalendarEvents(accessToken, calendar.id, cycle)))).flat();
      onEvents({ ...emptyResult(events), calendars: available.map((calendar) => ({ id: calendar.id, summary: calendar.summary })) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google Kalender konnte nicht verbunden werden.");
    } finally {
      setBusy(false);
    }
  }

  const modes: Array<{ value: CalendarSource; label: string; icon: LucideIcon }> = [
    { value: "google", label: "Google Kalender", icon: CalendarDays },
    { value: "file", label: ".ics-Datei", icon: FileUp },
    { value: "feed-url", label: "Kalender-URL", icon: Link2 },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kalenderquelle">
        {modes.map((item) => (
          <Button key={item.value} type="button" variant={source === item.value ? "default" : "outline"} onClick={() => { setSource(item.value); setError(""); }}>
            <item.icon className="size-4" aria-hidden />{item.label}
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
            <CloudDownload className="size-4" aria-hidden />{busy ? "Kalender wird geladen …" : "Kalender laden"}
          </Button>
        </div>
      )}

      {source === "google" && (
        <div className="grid gap-3">
          {clientId === "" && (
            <p className="text-sm text-muted-foreground">Google-Zugriff erfordert eine OAuth-Client-ID. Der .ics-Import bleibt verfügbar.</p>
          )}
          <Button type="button" disabled={busy || !googleReady || !clientId} onClick={() => void connectGoogle()}>
            <CalendarDays className="size-4" aria-hidden />{busy ? "Google wird verbunden …" : "Verbinden und Termine laden"}
          </Button>
          <p className="text-sm text-muted-foreground">Alle Kalender, nur Leserechte. Das Zugriffstoken bleibt bis zum Schließen im Arbeitsspeicher.</p>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
