import { format } from "date-fns";
import type { CalendarEvent, CalendarParseResult, CalendarSource, TimeZoneStatus } from "./types";

export const MAX_CALENDAR_BYTES = 10 * 1024 * 1024;

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const pad = (value: number) => String(value).padStart(2, "0");
const localDate = (p: DateParts) => `${p.year}-${pad(p.month)}-${pad(p.day)}`;
const localTime = (p: DateParts) => `${pad(p.hour)}:${pad(p.minute)}`;
const sameParts = (a: DateParts, b: DateParts) =>
  a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour && a.minute === b.minute && a.second === b.second;

function stableHash(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function timeParts(time: { year: number; month: number; day: number; hour: number; minute: number; second: number }): DateParts {
  return { year: time.year, month: time.month, day: time.day, hour: time.hour, minute: time.minute, second: time.second };
}

function zonedParts(date: Date, zone: string): DateParts {
  const values = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(values.find((item) => item.type === type)?.value);
  return { year: part("year"), month: part("month"), day: part("day"), hour: part("hour"), minute: part("minute"), second: part("second") };
}

function localizeZonedTime(parts: DateParts, zone: string): Date | undefined {
  const wallTime = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const offsets = new Set<number>();
  for (const delta of [-36, -12, 0, 12, 36]) {
    const instant = wallTime + delta * 60 * 60 * 1000;
    const local = zonedParts(new Date(instant), zone);
    offsets.add(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second) - instant);
  }
  const candidates = [...offsets]
    .map((offset) => new Date(wallTime - offset))
    .filter((candidate) => sameParts(zonedParts(candidate, zone), parts));
  return candidates.length === 1 ? candidates[0] : undefined;
}

function resolveTime(time: import("ical.js").default.Time | null, tzid: string, embeddedZones: Set<string>) {
  if (!time) return { date: "", time: undefined, status: "unresolved" as const };
  const parts = timeParts(time);
  if (time.isDate) return { date: localDate(parts), time: undefined, status: "resolved" as const };
  if (tzid === "floating" || !tzid) {
    return { date: localDate(parts), time: localTime(parts), status: "floating-local" as const };
  }
  if (embeddedZones.has(tzid)) {
    try {
      const converted = time.toJSDate();
      if (!Number.isNaN(converted.getTime())) {
        return { date: format(converted, "yyyy-MM-dd"), time: format(converted, "HH:mm"), status: "resolved" as const };
      }
    } catch {
      return { date: localDate(parts), time: localTime(parts), status: "unresolved" as const };
    }
  }
  try {
    const zoneIsEmbedded = embeddedZones.has(tzid);
    const validZone = new Intl.DateTimeFormat("en-US", { timeZone: tzid });
    void validZone;
    const resolved = localizeZonedTime(parts, tzid);
    if (!resolved) return { date: localDate(parts), time: localTime(parts), status: "unresolved" as const };
    return {
      date: format(resolved, "yyyy-MM-dd"),
      time: format(resolved, "HH:mm"),
      status: "resolved" as const,
      embedded: zoneIsEmbedded,
    };
  } catch {
    return { date: localDate(parts), time: localTime(parts), status: "unresolved" as const };
  }
}

function sourceKey(source: CalendarSource, calendarId: string | undefined, id: string) {
  return [source, calendarId ?? "local", id].map(encodeURIComponent).join(":");
}

export async function parseCalendarFile(file: File): Promise<CalendarParseResult> {
  if (file.size > MAX_CALENDAR_BYTES) throw new Error("Die Kalenderdatei ist größer als 10 MiB.");
  return parseCalendarText(await file.text(), "file");
}

export async function parseCalendarText(
  text: string,
  source: CalendarSource = "file",
  sourceCalendarId?: string,
): Promise<CalendarParseResult> {
  if (new TextEncoder().encode(text).byteLength > MAX_CALENDAR_BYTES) {
    throw new Error("Der Kalenderinhalt ist größer als 10 MiB.");
  }

  const ICAL = (await import("ical.js")).default;
  let root: InstanceType<typeof ICAL.Component>;
  try {
    root = new ICAL.Component(ICAL.parse(text));
  } catch {
    throw new Error("Die Kalenderdatei ist ungültig oder kann nicht gelesen werden.");
  }
  if (root.name !== "vcalendar") throw new Error("Die Datei enthält keinen gültigen iCalendar-Kalender.");

  const embeddedZones = new Set(
    root.getAllSubcomponents("vtimezone").map((zone) => String(zone.getFirstPropertyValue("tzid") ?? "")),
  );
  const events: CalendarEvent[] = [];
  const issues: string[] = [];
  let skippedRecurring = 0;

  for (const component of root.getAllSubcomponents("vevent")) {
    try {
      if (component.hasProperty("rrule") || component.hasProperty("rdate")) {
        skippedRecurring++;
        continue;
      }

      const startProperty = component.getFirstProperty("dtstart");
      const endProperty = component.getFirstProperty("dtend");
      const startValue = startProperty?.getFirstValue();
      const endValue = endProperty?.getFirstValue();
      const start = startValue instanceof ICAL.Time ? startValue : null;
      const end = endValue instanceof ICAL.Time ? endValue : null;
      const startTzid = startProperty?.getFirstParameter("tzid") || start?.zone?.tzid || "";
      const endTzid = endProperty?.getFirstParameter("tzid") || end?.zone?.tzid || startTzid;
      const resolvedStart = resolveTime(start, startTzid, embeddedZones);
      const resolvedEnd = resolveTime(end, endTzid, embeddedZones);
      if (!resolvedStart.date) throw new Error("Kein gültiger Beginn");

      const uid = String(component.getFirstPropertyValue("uid") ?? "").trim();
      const title = String(component.getFirstPropertyValue("summary") ?? "").trim() || "Unbenannter Termin";
      const description = String(component.getFirstPropertyValue("description") ?? "").trim() || undefined;
      const location = String(component.getFirstPropertyValue("location") ?? "").trim() || undefined;
      const sourceEventId = uid || stableHash(`${title}|${resolvedStart.date}|${resolvedStart.time ?? ""}|${location ?? ""}`);
      const timeZoneStatus: TimeZoneStatus =
        resolvedStart.status === "unresolved" || (end && resolvedEnd.status === "unresolved")
          ? "unresolved"
          : resolvedStart.status === "floating-local" || resolvedEnd.status === "floating-local"
            ? "floating-local"
            : "resolved";

      events.push({
        source,
        sourceCalendarId,
        sourceEventId,
        sourceEventKey: sourceKey(source, sourceCalendarId, sourceEventId),
        title,
        description,
        location,
        date: resolvedStart.date,
        startTime: resolvedStart.time,
        endTime: resolvedEnd.time,
        timeZoneStatus,
        recurring: false,
      });
    } catch {
      issues.push("Ein Kalendereintrag ist fehlerhaft und wurde übersprungen.");
    }
  }

  return { events, issues, skippedRecurring };
}
