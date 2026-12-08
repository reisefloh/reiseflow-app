import { addDays, format } from "date-fns";
import type { Visit } from "@/lib/db/types";

export const UPCOMING_DAYS = 7;
export const UPCOMING_COLLAPSED = 3;

/** Planned, unsettled visits not yet over (by time of day) through the next `days` days, soonest first. */
export function upcomingVisits<T extends Pick<Visit, "date" | "startTime" | "planned" | "settledAt"> & { endTime?: string }>(
  visits: T[],
  today = new Date(),
  days = UPCOMING_DAYS,
): T[] {
  const from = format(today, "yyyy-MM-dd");
  const now = format(today, "HH:mm");
  const to = format(addDays(today, days), "yyyy-MM-dd");
  return visits
    .filter((v) => v.planned && !v.settledAt && v.date >= from && v.date <= to && (v.date > from || (v.endTime || v.startTime) > now))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

/** External maps link for the destination; prefers coordinates, falls back to the address text. */
export function routeUrl(dest: Visit["destination"]): string {
  const q = dest.lat !== undefined && dest.lon !== undefined ? `${dest.lat},${dest.lon}` : `${dest.street}, ${dest.postcode} ${dest.city}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}
