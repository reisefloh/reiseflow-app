import { addDays, format, parseISO } from "date-fns";

/** Easter Sunday (Gregorian), Meeus/Jones/Butcher algorithm. */
function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** NRW public holidays of a year as `YYYY-MM-DD` -> name. */
export function holidaysNrw(year: number): Map<string, string> {
  const iso = (d: Date) => format(d, "yyyy-MM-dd");
  const fixed = (m: number, d: number) => `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const e = easter(year);
  return new Map<string, string>([
    [fixed(1, 1), "Neujahr"],
    [iso(addDays(e, -2)), "Karfreitag"],
    [iso(addDays(e, 1)), "Ostermontag"],
    [fixed(5, 1), "Tag der Arbeit"],
    [iso(addDays(e, 39)), "Christi Himmelfahrt"],
    [iso(addDays(e, 50)), "Pfingstmontag"],
    [iso(addDays(e, 60)), "Fronleichnam"],
    [fixed(10, 3), "Tag der Deutschen Einheit"],
    [fixed(11, 1), "Allerheiligen"],
    [fixed(12, 25), "1. Weihnachtstag"],
    [fixed(12, 26), "2. Weihnachtstag"],
  ]);
}

/** Holiday name for a `YYYY-MM-DD` date, or undefined. */
export const holidayName = (date: string) => holidaysNrw(Number(date.slice(0, 4))).get(date);

export const isWeekend = (date: string) => [0, 6].includes(parseISO(date).getDay());
