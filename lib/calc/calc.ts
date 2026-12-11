import { format } from "date-fns";
import { RATES } from "./rates";
import type { Purpose, TeacherProfile, Visit } from "@/lib/db/types";

const cents = (n: number) => Math.round(n * 100) / 100;
const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** A visit is planned while its end (start if none) is still ahead; anything earlier has happened. Derived, never stored. */
export const isPlanned = (v: Pick<Visit, "date" | "startTime"> & { endTime?: string }, now = new Date()) => {
  const today = format(now, "yyyy-MM-dd");
  return v.date > today || (v.date === today && (v.endTime || v.startTime) > format(now, "HH:mm"));
};

/** Planned visits are not yet carried out and never reach the sheet or claimed totals. */
export const isClaimed = (v: Pick<Visit, "date" | "startTime"> & { endTime?: string }, now = new Date()) => !isPlanned(v, now);

export const durationMinutes = (v: Pick<Visit, "startTime" | "endTime">) => minutes(v.endTime) - minutes(v.startTime);

/** Default visit length in minutes for a purpose; falls back to the legacy default time range. */
export function defaultDuration(p: Pick<TeacherProfile, "defaultDurations" | "defaultTimes"> | undefined, purpose: Purpose): number | undefined {
  const d = p?.defaultDurations?.[purpose];
  if (d) return d;
  const t = p?.defaultTimes?.[purpose];
  const legacy = t ? minutes(t.endTime) - minutes(t.startTime) : 0;
  return legacy > 0 ? legacy : undefined;
}

/** Quick-pick values and the preselection for new visits. */
export const START_CHOICES = Array.from({ length: 10 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`);
/** Typical visit length corridor: 2 to 5 hours in half-hour steps. */
export const DURATION_CHOICES = [120, 150, 180, 210, 240, 270, 300];
export const DEFAULT_START = "08:00";
export const FALLBACK_DURATION = 150;

/** End time after the start changed: keeps the current duration, else the fallback duration (min); null = leave the end alone. */
export function endForNewStart(oldStart: string, oldEnd: string, newStart: string, fallbackMin?: number): string | null {
  if (!/^\d{2}:\d{2}$/.test(newStart)) return null;
  const d = /^\d{2}:\d{2}$/.test(oldStart) && /^\d{2}:\d{2}$/.test(oldEnd) && minutes(oldEnd) > minutes(oldStart) ? minutes(oldEnd) - minutes(oldStart) : fallbackMin;
  if (!d || d <= 0) return null;
  const e = Math.min(minutes(newStart) + d, 23 * 60 + 59);
  return `${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}`;
}

/** 0 EUR up to and including 8 h, 6 EUR up to 11 h, 12 EUR above. */
export function allowance(durationMin: number): number {
  const hours = durationMin / 60;
  return RATES.allowance.find((a) => hours <= a.upToHours)!.amount;
}

export interface RowCalc {
  durationMin: number;
  passengerComp: number;
  carKm: number;
  twoWheelerKm: number;
  publicTransport: number;
  allowance: number;
  other: number;
}

export function rowCalc(v: Visit): RowCalc {
  const d = durationMinutes(v);
  return {
    durationMin: d,
    passengerComp: v.passengers > 0 && v.passengerKm ? v.passengers * v.passengerKm * RATES.passengerPerPersonKm : 0,
    carKm: v.vehicle === "car" ? (v.distanceKm ?? 0) : 0,
    twoWheelerKm: v.vehicle === "two-wheeler" ? (v.distanceKm ?? 0) : 0,
    publicTransport: v.publicTransportCost ?? 0,
    allowance: allowance(d),
    other: v.otherCost ?? 0,
  };
}

export interface Totals {
  passengerComp: number;
  carKm: number;
  carAmount: number;
  twoWheelerKm: number;
  twoWheelerAmount: number;
  publicTransport: number;
  allowance: number;
  other: number;
  payout: number;
}

export function totals(rows: RowCalc[]): Totals {
  const sum = (f: (r: RowCalc) => number) => rows.reduce((a, r) => a + f(r), 0);
  const carKm = sum((r) => r.carKm);
  const twoWheelerKm = sum((r) => r.twoWheelerKm);
  const t = {
    passengerComp: cents(sum((r) => r.passengerComp)),
    carKm,
    carAmount: cents(carKm * RATES.carPerKm),
    twoWheelerKm,
    twoWheelerAmount: cents(twoWheelerKm * RATES.twoWheelerPerKm),
    publicTransport: cents(sum((r) => r.publicTransport)),
    allowance: cents(sum((r) => r.allowance)),
    other: cents(sum((r) => r.other)),
  };
  // like the template: sum unrounded amounts, round once (G52 + H53 + I53 + J52 + N52 + O52)
  const raw = sum((r) => r.passengerComp) + carKm * RATES.carPerKm + twoWheelerKm * RATES.twoWheelerPerKm + sum((r) => r.publicTransport) + sum((r) => r.allowance) + sum((r) => r.other);
  return { ...t, payout: cents(raw) };
}
