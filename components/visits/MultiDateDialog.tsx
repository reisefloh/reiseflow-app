"use client";

import { useEffect, useState } from "react";
import { de } from "date-fns/locale";
import { format } from "date-fns";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DURATION_CHOICES, START_CHOICES, endForNewStart } from "@/lib/calc/calc";
import { lastTimes, rememberTimes } from "@/lib/lastTimes";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLiveQuery } from "dexie-react-hooks";
import { getProfile, listStartLocations } from "@/lib/db/profile";
import { parseTime } from "@/lib/calc/parse";
import { TypedInput } from "./TypedInput";
import { chainCandidates, createVisits } from "@/lib/db/visits";
import { dateDE } from "@/lib/format";
import type { Student, Visit } from "@/lib/db/types";
import { MIN_DATE } from "@/lib/validation/schemas";

interface Props {
  student: Student | null;
  onClose: () => void;
  /** opens the full form (purpose, departure, vehicle, costs) for this student */
  onDetails?: (s: Student) => void;
}

/** Quick-add: pick one or many dates, times come from the defaults, school and departure are filled automatically. */
export function MultiDateDialog({ student, onClose, onDetails }: Props) {
  return (
    <Dialog open={!!student} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {student && <Body key={student.id} student={student} onClose={onClose} onDetails={onDetails} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ student, onClose, onDetails }: { student: Student; onClose: () => void; onDetails?: (s: Student) => void }) {
  const [dates, setDates] = useState<Date[]>([]);
  const [startTime, setStart] = useState(() => lastTimes().start);
  const [endTime, setEnd] = useState<string | null>(null);
  const [duration] = useState(() => lastTimes().duration);
  const [busy, setBusy] = useState(false);
  const starts = useLiveQuery(async () => ({ list: await listStartLocations(), def: (await getProfile()).defaultStartLocationId }), []);
  const [picked, setPicked] = useState<string>();
  const startId = picked ?? starts?.def;
  const startItems = (starts?.list ?? []).map((l) => ({ value: l.id, label: l.name }));

  const s = startTime;
  const e = endTime ?? endForNewStart("", "", s, duration) ?? "";
  const timeError = !s || !e ? "Bitte Beginn eingeben." : e <= s ? "Das Ende muss nach dem Beginn liegen." : "";
  const [chain, setChain] = useState<Record<string, Visit>>({});
  const [chained, setChained] = useState<string[]>([]);
  const dateKeys = dates.map((d) => format(d, "yyyy-MM-dd")).sort();
  const dateKey = dateKeys.join(",");

  useEffect(() => {
    if (!s || !dateKey) return;
    let live = true;
    chainCandidates(student.id, dateKey.split(","), s).then((c) => live && setChain(c));
    return () => {
      live = false;
    };
  }, [student.id, dateKey, s]);
  const shownChain = s && dateKey ? chain : {};

  async function save() {
    if (!dates.length || timeError) return;
    setBusy(true);
    try {
      const chainDates = chained.filter((d) => d in shownChain);
      const { created, skipped, replaced } = await createVisits({
        studentId: student.id,
        dates: dateKeys,
        startTime: s,
        endTime: e,
        startLocationId: startId,
        chainDates,
      });
      rememberTimes(s, e);
      toast.success(
        `${created.length} Besuch${created.length === 1 ? "" : "e"} gespeichert.` +
          (chainDates.length ? ` ${chainDates.length} ab vorherigem Besuch.` : "") +
          (skipped.length ? ` ${skipped.length} schon vorhanden.` : "") +
          (replaced ? ` ${replaced} geplante ersetzt.` : ""),
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Besuch bei {student.name}</DialogTitle>
        <DialogDescription>Ein oder mehrere Tage anklicken. Die Schule ist schon eingetragen.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3">
        {startItems.length > 1 && (
          <div className="grid gap-1">
            <Label htmlFor="qa-from">Abfahrt ab</Label>
            <Select items={startItems} value={startId ?? null} onValueChange={(v) => setPicked(v as string)}>
              <SelectTrigger id="qa-from" className="w-full"><SelectValue placeholder="Startort wählen" /></SelectTrigger>
              <SelectContent>
                {startItems.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        <Calendar
          mode="multiple"
          locale={de}
          selected={dates}
          onSelect={(d) => setDates(d ?? [])}
          disabled={{ before: new Date(MIN_DATE) }}
          className="mx-auto"
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1">
            <Label htmlFor="qa-start">Beginn</Label>
            <TypedInput id="qa-start" value={s} onCommit={(v) => { setStart(v); setEnd(null); }} parse={parseTime} format={(v) => v} placeholder="HH:MM" inputMode="numeric" />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="qa-end">Ende</Label>
            <TypedInput id="qa-end" value={e} onCommit={setEnd} parse={parseTime} format={(v) => v} placeholder="HH:MM" inputMode="numeric" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Beginn schnell wählen">
          <span className="text-sm text-muted-foreground">Beginn</span>
          {START_CHOICES.map((t) => (
            <Button key={t} type="button" size="sm" variant={s === t ? "default" : "outline"} onClick={() => { setStart(t); setEnd(null); }}>
              {t}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Dauer schnell wählen">
          <span className="text-sm text-muted-foreground">Dauer (Min.)</span>
          {DURATION_CHOICES.map((min) => {
            const end = s ? endForNewStart("", "", s, min) : null;
            return (
              <Button key={min} type="button" size="sm" aria-label={`${min} Minuten`} variant={end && end === e ? "default" : "outline"} disabled={!end} onClick={() => end && setEnd(end)}>
                {min}
              </Button>
            );
          })}
        </div>
        {timeError && s && <p className="text-sm text-destructive">{timeError}</p>}
        {Object.keys(shownChain).length > 0 && (
          <Alert>
            <AlertTitle>Schon ein Besuch am selben Tag</AlertTitle>
            <AlertDescription className="grid gap-2">
              {Object.entries(shownChain).map(([date, prev]) => (
                <div key={date} className="flex items-center gap-2">
                  <Checkbox
                    id={`chain-${date}`}
                    checked={chained.includes(date)}
                    onCheckedChange={(on) => setChained((c) => (on ? [...c, date] : c.filter((d) => d !== date)))}
                  />
                  <Label htmlFor={`chain-${date}`} className="font-normal">
                    {dateDE(date)}: Start ab {prev.destination.label || prev.destination.street} ({prev.endTime} Uhr) statt ab Standard-Startort
                  </Label>
                </div>
              ))}
            </AlertDescription>
          </Alert>
        )}
        <Button onClick={save} disabled={busy || !dates.length || !!timeError}>
          {dates.length > 1 ? `${dates.length} Besuche speichern` : "Besuch speichern"}
        </Button>
        {onDetails && (
          <Button variant="link" size="sm" className="justify-self-center text-muted-foreground" onClick={() => onDetails(student)}>
            Mehr Angaben (Anlass, Fahrzeug, Kosten)
          </Button>
        )}
      </div>
    </>
  );
}
