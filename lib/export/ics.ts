import type { School, Student, Visit } from "@/lib/db/types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545: lines over 75 octets are folded with CRLF + space; never split inside a multi-byte character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let cur = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) {
      parts.push(cur);
      cur = "";
      bytes = 0;
      limit = 74;
    }
    cur += ch;
    bytes += n;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

const stamp = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
const addr = (a: { street: string; postcode: string; city: string }) => [a.street, `${a.postcode} ${a.city}`.trim()].filter(Boolean).join(", ");

/** Planned visits as an iCalendar file. Times are floating (local), matching how the app stores them. */
export function visitsToIcs(visits: Visit[], students: Student[], schools: School[], now = new Date()): string {
  const dtstamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Reiseflow//Besuche//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const v of visits) {
    const student = students.find((s) => s.id === v.studentId);
    const school = schools.find((s) => s.id === student?.schoolId);
    const end = v.endTime > v.startTime ? v.endTime : v.startTime;
    const title = [v.purpose, student?.name].filter(Boolean).join(": ");
    const place = school?.name ? `${school.name}, ${addr(v.destination)}` : addr(v.destination);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${v.id}@reiseflow`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(v.date, v.startTime)}`,
      `DTEND:${stamp(v.date, end)}`,
      `SUMMARY:${esc(title)}`,
      `LOCATION:${esc(place)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
