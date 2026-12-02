import { DEFAULT_START, FALLBACK_DURATION } from "@/lib/calc/calc";

const KEY = "rka-last-times";

/** Start time and duration (min) of the last saved visit; the preselection for the next one. */
export function lastTimes(): { start: string; duration: number } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && /^\d{2}:\d{2}$/.test(v.start) && v.duration > 0) return v;
  } catch {}
  return { start: DEFAULT_START, duration: FALLBACK_DURATION };
}

export function rememberTimes(start: string, end: string) {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const duration = m(end) - m(start);
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || duration <= 0) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ start, duration }));
  } catch {}
}
