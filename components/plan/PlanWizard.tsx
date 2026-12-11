"use client";

import { useEffect, useMemo, useState } from "react";
import { de } from "date-fns/locale";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Field } from "@/components/Field";
import { DateInput } from "@/components/visits/DateInput";
import { RATES } from "@/lib/calc/rates";
import { isPlanned } from "@/lib/calc/calc";
import type { CourseCycle } from "@/lib/db/types";
import { todayISO } from "@/lib/db/visits";
import { precomputeDistances, precomputeSchoolPairs } from "@/lib/distance/precompute";
import { money } from "@/lib/format";
import { lastTimes } from "@/lib/lastTimes";
import { createPlannedVisits, loadPlanContext, planStudentsOf, workingDays, type PlanContext } from "@/lib/plan/data";
import { planVisits, stopKm } from "@/lib/plan/plan";

const PROFILES = [
  { value: "short", label: "Wenig fahren", hint: "Nahe Schulen am selben Tag." },
  { value: "single", label: "Ein Besuch pro Tag", hint: "Jede Fahrt einzeln ab Startort." },
  { value: "even", label: "Gleichmäßig verteilt", hint: "Über den ganzen Zeitraum gestreckt." },
] as const;
type Profile = (typeof PROFILES)[number]["value"];

const CARD = "flex items-start gap-3 rounded-lg border p-3 font-normal has-data-checked:border-primary has-data-checked:bg-primary/5";

/** One screen: pick a profile, see the proposal, confirm. Everything else is derived (period, people, start time). */
export function PlanWizard({ cycle, primary = true, open: openProp, onOpenChange, triggerClassName }: { cycle: CourseCycle; primary?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; triggerClassName?: string }) {
  const today = todayISO();
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = (value: boolean) => { setInnerOpen(value); onOpenChange?.(value); };
  const [ctx, setCtx] = useState<PlanContext | null>(null);
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);

  const [profile, setProfile] = useState<Profile>("short");
  const [mode, setMode] = useState<"add" | "replace">("add");
  const [sameWayBack, setSameWayBack] = useState(false);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState<string>();
  const [excluded, setExcluded] = useState<Date[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);

  // Routes are filled first; cached pairs are skipped, so repeat runs are fast.
  useEffect(() => {
    if (!open) return;
    let live = true;
    (async () => {
      try {
        await precomputeDistances(cycle.id, (d, t) => live && setProgress(`Strecken zum Startort … ${d} von ${t}`));
        await precomputeSchoolPairs(cycle.id, (d, t) => live && setProgress(`Strecken zwischen Schulen … ${d} von ${t}`));
      } catch {
        // offline: plan with the routes that are cached
      }
      const c = await loadPlanContext(cycle);
      if (live) {
        setCtx(c);
        setProgress("");
      }
    })();
    return () => {
      live = false;
    };
  }, [open, cycle]);

  // Reset on every opening, including when the parent opens the dialog.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCtx(null);
      setProgress("Strecken werden vorbereitet …");
      setMode("add");
      setFrom(today);
      setTo(undefined);
      setSkipped([]);
    }
  }

  function show(v: boolean) {
    if (busy) return;
    setOpen(v);
  }

  const end = to ?? cycle.endDate;
  // planned visits from today on can be replaced; done and past visits always stay
  const replaceable = useMemo(() => ctx?.visits.filter((v) => isPlanned(v)) ?? [], [ctx]);
  const kept = useMemo(
    () => (!ctx ? [] : mode === "replace" ? ctx.visits.filter((v) => !replaceable.includes(v)) : ctx.visits),
    [ctx, mode, replaceable],
  );
  const students = useMemo(() => (ctx ? planStudentsOf(ctx.students, kept, ctx.target).filter((s) => s.open > 0) : []), [ctx, kept]);
  const chosen = useMemo(() => students.filter((s) => !skipped.includes(s.id)), [students, skipped]);

  const plan = useMemo(() => {
    if (!ctx || !chosen.length || !from || from > end) return null;
    const base = {
      students: chosen,
      dates: workingDays(from, end, excluded.map((d) => format(d, "yyyy-MM-dd"))),
      dist: ctx.dist,
      existing: kept.filter((v) => v.studentId).map((v) => ({ studentId: v.studentId!, date: v.date })),
    };
    // keep each person's visits apart; without the gap when the period is too short for it
    const gap = Math.max(7, Math.floor(differenceInCalendarDays(parseISO(end), parseISO(from)) / (Math.max(...chosen.map((s) => s.open)) + 1)));
    const params = profile === "short" ? { perDay: 2, goal: "distance" as const } : profile === "single" ? { perDay: 1, goal: "even" as const } : { perDay: 2, goal: "even" as const };
    const spaced = planVisits({ ...base, ...params, minGapDays: gap });
    return spaced.unplanned.length ? planVisits({ ...base, ...params }) : spaced;
  }, [ctx, chosen, kept, from, end, excluded, profile]);

  const dayKm = (schools: string[]) => Math.round(stopKm(schools, ctx!.dist, sameWayBack).reduce<number>((a, k) => a + (k ?? 0), 0));
  const days = plan?.days.map((d) => ({ ...d, km: dayKm(d.stops.map((s) => s.schoolId)) })) ?? [];
  const km = days.reduce((a, d) => a + d.km, 0);
  const count = days.reduce((a, d) => a + d.stops.length, 0);
  const chained = days.some((d) => d.stops.length > 1);

  async function confirm() {
    setBusy(true);
    try {
      const n = await createPlannedVisits(plan!, ctx!, cycle, {
        dayStart: lastTimes().start,
        sameWayBack,
        replaceIds: mode === "replace" ? replaceable.map((v) => v.id) : [],
      });
      toast.success(`${n} geplante Besuche angelegt`);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Planung konnte nicht gespeichert werden");
    } finally {
      setBusy(false);
    }
  }

  const name = (id: string) => ctx?.students.find((s) => s.id === id)?.name ?? "?";
  const school = (id: string) => ctx?.schools.find((s) => s.id === id)?.name ?? "";

  return (
    <>
      <Tooltip>
        <TooltipTrigger render={<Button variant={primary ? "default" : "outline"} className={triggerClassName} onClick={() => show(true)} />}>
          <WandSparkles className="size-4" aria-hidden />Besuche planen
        </TooltipTrigger>
        <TooltipContent>Schlägt Termine für alle offenen Besuche vor. Sie prüfen den Vorschlag, bevor etwas gespeichert wird.</TooltipContent>
      </Tooltip>
      <Dialog open={open} onOpenChange={show}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Besuche planen</DialogTitle>
            <DialogDescription>
              Geplante Besuche zählen zur Abrechnung, sobald ihr Termin vorbei ist.
            </DialogDescription>
          </DialogHeader>

          {!ctx ? (
            <div className="grid gap-2">
              <div className="h-32 animate-pulse rounded-lg bg-muted" aria-hidden />
              <p className="text-sm text-muted-foreground" aria-live="polite">{progress}</p>
            </div>
          ) : ctx.students.length === 0 ? (
            <Alert><AlertTitle>Noch keine Lehramtsanwärter(innen)</AlertTitle><AlertDescription>Legen Sie zuerst Lehramtsanwärter(innen) an, dann können Sie Besuche planen.</AlertDescription></Alert>
          ) : students.length === 0 && !replaceable.length ? (
            <Alert><AlertTitle>Nichts zu planen</AlertTitle><AlertDescription>Alle Lehramtsanwärter(innen) haben ihre Besuche schon durchgeführt.</AlertDescription></Alert>
          ) : (
            <div className="grid gap-5">
              {replaceable.length > 0 && (
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-sm font-medium">
                    Es gibt schon {replaceable.length} {replaceable.length === 1 ? "geplanten Besuch" : "geplante Besuche"} ab heute
                  </legend>
                  <RadioGroup value={mode} onValueChange={(v) => setMode(v as "add" | "replace")} className="grid gap-2 sm:grid-cols-2">
                    <Label className={CARD}>
                      <RadioGroupItem value="add" className="mt-0.5" />
                      <span><span className="font-medium">Ergänzen</span><span className="block text-sm text-muted-foreground">Sie bleiben. Nur fehlende Besuche werden geplant.</span></span>
                    </Label>
                    <Label className={CARD}>
                      <RadioGroupItem value="replace" className="mt-0.5" />
                      <span><span className="font-medium">Ersetzen</span><span className="block text-sm text-muted-foreground">Sie werden gelöscht und neu geplant. Durchgeführte Besuche bleiben.</span></span>
                    </Label>
                  </RadioGroup>
                </fieldset>
              )}

              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">Wie möchten Sie fahren?</legend>
                <RadioGroup value={profile} onValueChange={(v) => setProfile(v as Profile)} className="grid gap-2 sm:grid-cols-3">
                  {PROFILES.map((p) => (
                    <Label key={p.value} className={CARD}>
                      <RadioGroupItem value={p.value} className="mt-0.5" />
                      <span><span className="font-medium">{p.label}</span><span className="block text-sm text-muted-foreground">{p.hint}</span></span>
                    </Label>
                  ))}
                </RadioGroup>
              </fieldset>

              <details>
                <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                  Anpassen <span className="font-normal">(Zeitraum, freie Tage, Personen)</span>
                </summary>
                <div className="mt-4 grid gap-4">
                  <div className="grid items-start gap-4 sm:grid-cols-2">
                    <Field id="p-from" label="Von"><DateInput id="p-from" value={from} onChange={setFrom} /></Field>
                    <Field id="p-to" label="Bis" hint="Standard: Ende des Durchgangs"><DateInput id="p-to" value={end} onChange={(v) => setTo(v || undefined)} /></Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid content-start gap-2">
                      <Label>Wer soll eingeplant werden?</Label>
                      {students.map((s) => (
                        <Label key={s.id} className="flex items-center gap-2 font-normal">
                          <Checkbox checked={!skipped.includes(s.id)} onCheckedChange={(c) => setSkipped(c ? skipped.filter((x) => x !== s.id) : [...skipped, s.id])} />
                          {name(s.id)} <span className="text-muted-foreground">· noch {s.open}</span>
                        </Label>
                      ))}
                    </div>
                    <div className="grid content-start gap-1">
                      <Label>Freie Tage anklicken (Ferien, Feiertage)</Label>
                      <Calendar mode="multiple" locale={de} selected={excluded} onSelect={(d) => setExcluded(d ?? [])} />
                      <p className="text-sm text-muted-foreground">Samstag und Sonntag bleiben immer frei.</p>
                    </div>
                  </div>
                </div>
              </details>

              <section className="grid gap-2 border-t pt-5" aria-live="polite">
                <h3 className="text-sm font-medium">Vorschlag</h3>
                {!count ? (
                  <p className="text-sm text-muted-foreground">
                    {chosen.length ? "In diesem Zeitraum lassen sich keine Besuche planen." : "Alle Besuche sind schon geplant. Wählen Sie „Ersetzen“, um neu zu planen."}
                  </p>
                ) : (
                  <>
                    <p>
                      <strong>{count} {count === 1 ? "Besuch" : "Besuche"}</strong> an {days.length} {days.length === 1 ? "Fahrtag" : "Fahrtagen"} · {km} km · ≈ {money(km * RATES.carPerKm)} € Fahrtkosten
                    </p>
                    <ul className="max-h-44 divide-y overflow-y-auto rounded-lg border text-sm">
                      {days.map((d) => (
                        <li key={d.date} className="flex items-baseline justify-between gap-4 px-3 py-1.5">
                          <span className="min-w-0 truncate" title={d.stops.map((s) => `${name(s.studentId)}: ${school(s.schoolId)}`).join(" · ")}>
                            <span className="font-medium">{format(parseISO(d.date), "EEE, dd.MM.yyyy", { locale: de })}</span>
                            <span className="text-muted-foreground"> · {d.stops.map((s) => name(s.studentId)).join(", dann ")}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{d.km} km</span>
                        </li>
                      ))}
                    </ul>
                    {chained && (
                      <RadioGroup value={sameWayBack ? "back" : "direct"} onValueChange={(v) => setSameWayBack(v === "back")} className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm" aria-label="Rückweg bei mehreren Besuchen am Tag">
                        <span className="text-muted-foreground">Rückweg:</span>
                        <Label className="flex items-center gap-2 font-normal"><RadioGroupItem value="direct" /> direkt zum Startort</Label>
                        <Label className="flex items-center gap-2 font-normal"><RadioGroupItem value="back" /> über die vorherigen Schulen</Label>
                      </RadioGroup>
                    )}
                  </>
                )}
                {!!plan?.unplanned.length && (
                  <Alert>
                    <AlertTitle>Nicht planbar</AlertTitle>
                    <AlertDescription>{plan.unplanned.map((u) => `${name(u.studentId)}: ${u.count}× (${u.reason})`).join(" · ")}</AlertDescription>
                  </Alert>
                )}
              </section>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => show(false)} disabled={busy}>Abbrechen</Button>
            <Button onClick={confirm} disabled={busy || !count}>
              {mode === "replace" && replaceable.length ? `${replaceable.length} ersetzen, ${count} neu planen` : `${count} ${count === 1 ? "Besuch" : "Besuche"} planen`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
