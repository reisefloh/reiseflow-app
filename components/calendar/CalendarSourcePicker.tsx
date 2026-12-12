"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, CloudDownload, FileUp, Link2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchCalendarFeed } from "@/lib/calendar/feed";
import { getGoogleClientId } from "@/lib/calendar/config";
import { authorizeGoogleCalendar, fetchGoogleCalendarEvents, listGoogleCalendars, prepareGoogleCalendar } from "@/lib/calendar/google";
import { parseCalendarFile } from "@/lib/calendar/parse";
import type { CourseCycle } from "@/lib/db/types";
import type { CalendarEvent, CalendarParseResult } from "@/lib/calendar/types";

interface Props {
  cycle: CourseCycle;
  onEvents: (result: CalendarParseResult) => void;
}

function SourceButton({ icon: Icon, label, onClick, disabled, active }: { icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <Button type="button" variant={active ? "default" : "outline"} disabled={disabled} onClick={onClick} className="h-auto min-h-28 min-w-0 flex-col gap-2 px-1 py-4 whitespace-normal sm:min-h-32 sm:px-2 sm:py-5">
      <Icon className="size-8 sm:size-10" aria-hidden />
      <span className="text-center text-xs font-medium break-words sm:text-sm">{label}</span>
    </Button>
  );
}

const emptyResult = (events: CalendarEvent[]): CalendarParseResult => ({ events, issues: [], skippedRecurring: 0 });

export function CalendarSourcePicker({ cycle, onEvents }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [showUrl, setShowUrl] = useState(false);
  const [clientId, setClientId] = useState<string | undefined>();
  const [feedUrl, setFeedUrl] = useState("");
  const [googleReady, setGoogleReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getGoogleClientId().then((id) => {
      setClientId(id);
    });
  }, []);

  useEffect(() => {
    let active = true;
    prepareGoogleCalendar()
      .then(() => active && setGoogleReady(true))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : "Google Kalender ist nicht verfügbar."));
    return () => { active = false; };
  }, []);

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

  const googleDisabled = busy || !googleReady || !clientId;

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Kalenderquelle">
        <SourceButton icon={CalendarDays} label="Google Kalender" disabled={googleDisabled} onClick={() => { setShowUrl(false); setError(""); void connectGoogle(); }} />
        <SourceButton icon={FileUp} label=".ics-Datei" disabled={busy} onClick={() => { setShowUrl(false); setError(""); fileInput.current?.click(); }} />
        <SourceButton icon={Link2} label="Kalender-URL" active={showUrl} disabled={busy} onClick={() => { setShowUrl(true); setError(""); }} />
      </div>
      <input
        ref={fileInput}
        id="calendar-file"
        type="file"
        className="hidden"
        accept=".ics,text/calendar"
        aria-label="Kalenderdatei auswählen"
        disabled={busy}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          void selectFile(file);
        }}
      />

      {clientId === "" && <p className="text-sm text-muted-foreground">Google-Zugriff erfordert eine OAuth-Client-ID. Der .ics-Import bleibt verfügbar.</p>}

      {showUrl && (
        <div className="grid gap-2">
          <Label htmlFor="calendar-feed-url">HTTPS-Kalender-URL</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id="calendar-feed-url" type="url" autoComplete="off" autoFocus value={feedUrl} onChange={(event) => setFeedUrl(event.currentTarget.value)} placeholder="https://…" />
            <Button type="button" disabled={busy || !feedUrl.trim()} onClick={() => void load(() => fetchCalendarFeed(feedUrl))}>
              <CloudDownload className="size-4" aria-hidden />{busy ? "Wird geladen …" : "Kalender laden"}
            </Button>
          </div>
        </div>
      )}

      {busy && <p role="status" className="text-sm text-muted-foreground">Kalender wird geladen …</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
