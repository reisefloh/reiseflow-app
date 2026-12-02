import { format, isValid, parseISO } from "date-fns";

/** Loose time input ("830", "8", "8:30", "8.30") to "HH:MM"; null when not a valid time. */
export function parseTime(raw: string): string | null {
  const s = raw.trim();
  let h: number, m: number;
  const sep = s.match(/^(\d{1,2})\s*[:.,hH]\s*(\d{1,2})$/);
  if (sep) [h, m] = [Number(sep[1]), Number(sep[2])];
  else if (/^\d{1,2}$/.test(s)) [h, m] = [Number(s), 0];
  else if (/^\d{3,4}$/.test(s)) [h, m] = [Number(s.slice(0, -2)), Number(s.slice(-2))];
  else return null;
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Loose German date input ("5.12.", "05.12.2026", "5.12.26", "0512") to ISO; the year defaults to `today`'s. */
export function parseDate(raw: string, today = new Date()): string | null {
  const s = raw.trim();
  let d: number, mo: number, y = today.getFullYear();
  const dots = s.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2}|\d{4})?)?$/);
  if (dots) {
    [d, mo] = [Number(dots[1]), Number(dots[2])];
    if (dots[3]) y = dots[3].length === 2 ? 2000 + Number(dots[3]) : Number(dots[3]);
  } else if (/^\d{4}$/.test(s)) [d, mo] = [Number(s.slice(0, 2)), Number(s.slice(2))];
  else return null;
  const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const date = parseISO(iso);
  return isValid(date) && format(date, "yyyy-MM-dd") === iso ? iso : null;
}
