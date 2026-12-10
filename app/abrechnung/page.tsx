"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, FileSpreadsheet, Receipt } from "lucide-react";
import { toast } from "sonner";
import { exportXlsx } from "@/lib/export/fillTemplate";
import { useLiveQuery } from "dexie-react-hooks";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet } from "@/components/sheet/Sheet";
import { AutoConfirm } from "@/components/cycle/AutoConfirm";
import { DeadlineBanner } from "@/components/cycle/DeadlineBanner";
import { paginate } from "@/lib/calc/paginate";
import { isClaimed } from "@/lib/calc/calc";
import { db } from "@/lib/db/db";
import type { Address } from "@/lib/db/types";
import { StepBank } from "@/components/wizard/StepBank";
import { isBankComplete } from "@/lib/validation/schemas";
import { getProfile } from "@/lib/db/profile";
import { setSettled, todayISO } from "@/lib/db/visits";
import { dateDE, money } from "@/lib/format";

// 277 mm sheet plus a few px for table borders
const SHEET_PX = (277 * 96) / 25.4 + 12;

/** Shrinks the fixed-width sheet (277 mm) to the available width on screen; print keeps the real size. */
function FitSheet({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / SHEET_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="min-w-0 overflow-x-auto print:overflow-visible">
      <div className="sheet-fit" style={{ zoom }}>{children}</div>
    </div>
  );
}

export default function AbrechnungPage() {
  const data = useLiveQuery(async () => {
    const cycles = (await db.cycles.toArray()).sort((a, b) => b.startDate.localeCompare(a.startDate));
    return { cycles, profile: await getProfile(), visits: await db.visits.toArray(), places: [...(await db.schools.toArray()), ...(await db.startLocations.toArray()).filter((l) => l.kind === "own-school")] };
  }, []);
  const [picked, setPicked] = useState<string>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bankAsk, setBankAsk] = useState<"print" | "xlsx">();
  const router = useRouter();

  const cycle = data?.cycles.find((c) => c.id === picked) ?? data?.cycles.find((c) => c.active) ?? data?.cycles[0];
  const selected = useMemo(() => {
    const named = (a: Address): Address => {
      const p = data?.places.find((x) => x.address.street === a.street && x.address.postcode === a.postcode && x.address.city === a.city);
      return p ? { ...a, label: p.name } : a;
    };
    return (data?.visits ?? [])
      .filter((v) => v.cycleId === cycle?.id && isClaimed(v) && !v.settledAt)
      .map((v) => ({ ...v, departure: named(v.departure), destination: named(v.destination) }));
  }, [data, cycle]);
  const settled = useMemo(() => (data?.visits ?? []).filter((v) => v.cycleId === cycle?.id && isClaimed(v) && v.settledAt).sort((a, b) => a.date.localeCompare(b.date)), [data, cycle]);
  const pages = useMemo(() => paginate(selected), [selected]);
  const missing = selected.filter((v) => !v.distanceKm);
  const sum = pages.reduce((a, p) => a + p.totals.payout, 0);
  const km = pages.reduce((a, p) => a + p.totals.carKm + p.totals.twoWheelerKm, 0);

  if (data === undefined) return <div className="h-24 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  if (!data.profile) {
    return (
      <p>
        Noch keine Daten. <Link className="underline" href="/einrichtung">Einrichtung starten</Link>
      </p>
    );
  }
  if (!cycle)
    return (
      <div className="grid justify-items-center gap-3 rounded-lg border border-dashed p-10 text-center">
        <Receipt className="size-8 text-muted-foreground" aria-hidden />
        <h1 className="text-lg font-medium">Noch nichts abzurechnen</h1>
        <p className="max-w-sm text-sm text-muted-foreground">Legen Sie zuerst Ihren Durchgang an und tragen Sie Besuche ein. Hier erscheint dann Ihre fertige Abrechnung.</p>
        <Button nativeButton={false} render={<Link href="/zyklus" />}>Zum Durchgang</Button>
      </div>
    );

  const dates = selected.map((v) => v.date).sort();
  const period = dates.length ? { from: dates[0], to: dates[dates.length - 1] } : undefined;

  // Bank details may have been skipped during setup; ask for them once the sheet is issued
  function needBank(kind: "print" | "xlsx") {
    if (isBankComplete(data!.profile!)) return false;
    setBankAsk(kind);
    return true;
  }

  function proceed(kind: "print" | "xlsx") {
    setBankAsk(undefined);
    // let the dialog close and the live profile refresh before printing
    setTimeout(() => (kind === "print" ? printSheet(true) : downloadXlsx(true)), 150);
  }

  async function downloadXlsx(skipCheck = false) {
    if (!skipCheck && needBank("xlsx")) return;
    try {
      const base = `Reisekosten_${cycle!.name}`.replace(/[^\p{L}\p{N}_-]+/gu, "_");
      const { name, blob } = await exportXlsx((await getProfile()) ?? data!.profile!, pages, base);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      setConfirmOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Excel-Export fehlgeschlagen");
    }
  }

  function printSheet(skipCheck = false) {
    if (!skipCheck && needBank("print")) return;
    window.print();
    setConfirmOpen(true);
  }

  async function markSettled() {
    setConfirmOpen(false);
    const ids = selected.map((v) => v.id);
    await setSettled(ids, todayISO());
    toast.success(`${ids.length} ${ids.length === 1 ? "Besuch" : "Besuche"} als abgerechnet markiert.`, { action: { label: "Rückgängig", onClick: () => setSettled(ids, undefined) } });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="print:hidden grid gap-4">
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><Receipt className="size-6" aria-hidden />Abrechnung</h1>
        <AutoConfirm cycleId={cycle.id} notice />
        <DeadlineBanner cycleId={cycle.id} />
        {selected.length === 0 ? (
          <div className="grid justify-items-start gap-2 rounded-lg border border-dashed p-6 text-sm">
            <p className="font-medium">{settled.length ? `Alles abgerechnet in „${cycle.name}“.` : `Noch keine durchgeführten Besuche in „${cycle.name}“.`}</p>
            <p className="text-muted-foreground">Geplante Besuche zählen, sobald ihr Termin vorbei ist.</p>
            <Button size="sm" nativeButton={false} render={<Link href="/zyklus" />}>Besuche eintragen</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div className="grid w-full max-w-64 gap-1">
                <Label htmlFor="zyklus">Durchgang</Label>
                <Select items={data.cycles.map((c) => ({ value: c.id, label: c.name }))} value={cycle.id} onValueChange={(v) => setPicked(v as string)}>
                  <SelectTrigger id="zyklus" className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.cycles.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button disabled={missing.length > 0} onClick={() => printSheet()}>
                Drucken
              </Button>
              <Button variant="outline" disabled={missing.length > 0} onClick={() => downloadXlsx()}>
                <FileSpreadsheet className="size-4" aria-hidden />Excel
              </Button>
              <Button variant="secondary" onClick={markSettled}>
                <CheckCheck className="size-4" aria-hidden />Als abgerechnet markieren
              </Button>
            </div>
            <p>
              {selected.length} {selected.length === 1 ? "Besuch" : "Besuche"} · {km} km · Auszahlungsbetrag <strong>{money(sum)} €</strong>
              {period && ` · ${dateDE(period.from)} – ${dateDE(period.to)}`}
            </p>
          </>
        )}
        {missing.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Angaben fehlen</AlertTitle>
            <AlertDescription>
              {missing.length} Besuch(e) ohne Kilometer.{" "}
              {missing.map((v) => (
                <Link key={v.id} className="mr-2 underline" href={`/besuche/${v.id}`}>{dateDE(v.date)}</Link>
              ))}
            </AlertDescription>
          </Alert>
        )}
        {settled.length > 0 && (
          <details className="rounded-lg border p-3 text-sm">
            <summary className="cursor-pointer font-medium">Bereits abgerechnet ({settled.length})</summary>
            <ul className="mt-2 grid gap-1">
              {settled.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{dateDE(v.date)} · {v.purpose} · abgerechnet am {dateDE(v.settledAt!)}</span>
                  <Button size="sm" variant="ghost" onClick={() => setSettled([v.id], undefined)}>Rückgängig</Button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <Alert>
          <AlertTitle>Hinweise</AlertTitle>
          <AlertDescription>
            Für Coaching-, Ausbildungs- und Praxissemester-Veranstaltungen sind separate Abrechnungen einzureichen.
            Dienstreisegenehmigungen sind beizufügen. Bitte ausdrucken und eigenhändig unterschreiben.
          </AlertDescription>
        </Alert>
      </div>
      <Dialog open={!!bankAsk} onOpenChange={(o) => !o && setBankAsk(undefined)}>
        <DialogContent className="print:hidden">
          <DialogHeader>
            <DialogTitle>Bankverbindung ergänzen</DialogTitle>
            <DialogDescription>Für die Abrechnung wird Ihre Bankverbindung benötigt. Sie wird nur in diesem Browser gespeichert.</DialogDescription>
          </DialogHeader>
          {data.profile && bankAsk && <StepBank profile={data.profile} onDone={() => proceed(bankAsk)} submitLabel="Speichern und fortfahren" />}
          <DialogFooter>
            <Button variant="outline" onClick={() => proceed(bankAsk!)}>Ohne Bankverbindung fortfahren</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="print:hidden">
          <DialogHeader>
            <DialogTitle>Als abgerechnet markieren?</DialogTitle>
            <DialogDescription>
              Abrechnung ausgegeben. {selected.length} {selected.length === 1 ? "Besuch" : "Besuche"} jetzt als abgerechnet markieren?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Noch nicht</Button>
            <Button autoFocus onClick={markSettled}>
              <CheckCheck className="size-4" aria-hidden />Als abgerechnet markieren
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {selected.length > 0 && (
        <FitSheet>
          <Sheet
            profile={data.profile}
            pages={pages}
            printDate={new Date().toISOString().slice(0, 10)}
            period={period}
            onRowClick={cycle.active ? (id) => router.push(`/zyklus?besuch=${id}`) : undefined}
          />
        </FitSheet>
      )}
    </div>
  );
}
