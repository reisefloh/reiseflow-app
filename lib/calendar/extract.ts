import type { CalendarEvent } from "./types";
import { normalizeCalendarText } from "./match";
import { HOLIDAY } from "./signals";

export interface ExtractedFacts {
  personName?: string;
  /** high: full name; low: a single capitalized word that may be a surname. */
  confidence: "high" | "low";
  schoolName?: string;
  address?: { street: string; postcode: string; city: string };
}

const NOISE = new Set([
  "unterrichtsbesuch", "unterrichtsbesuche", "ub", "besuch", "hospitation", "beratung", "nachbesprechung", "lehrprobe",
  "bei", "im", "in", "am", "und", "mit", "der", "die", "das", "fach", "stunde", "termin", "uv", "bsp", "einstieg", "telefon", "telefonat", "upp", "letzter", "erster", "tag",
  "deutsch", "mathematik", "mathe", "englisch", "sport", "kunst", "musik", "biologie", "chemie", "physik", "geschichte",
  "geografie", "geographie", "religion", "politik", "sozialwissenschaften", "informatik", "latein", "franzoesisch", "spanisch",
]);
const NAME_TOKEN = /^\p{Lu}[\p{L}'-]+$/u;
const ABBREVIATION = /^\p{Lu}{2,}$/u;
// "Hr.Baskurt" without a space is common, so the dot alone may separate title and name
const HONORIFIC = /\b(?:(?:Fr|Hr)\.\s*|(?:Fr|Hr|Frau|Herr)\s+)(\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+)?)/u;

function nameFrom(title: string): Pick<ExtractedFacts, "personName" | "confidence"> | undefined {
  const comma = title.match(/(\p{Lu}[\p{L}'-]+),\s*(\p{Lu}[\p{L}'-]+)/u);
  if (comma) return { personName: `${comma[2]} ${comma[1]}`, confidence: "high" };
  // "Fr. Kourtidou 4. UB": the title makes even a lone surname a person
  const titled = title.match(HONORIFIC)?.[1].split(/\s+/).filter((token) => !NOISE.has(normalizeCalendarText(token)) && !ABBREVIATION.test(token));
  if (titled?.length) return { personName: titled.join(" "), confidence: "high" };
  const tokens = title
    .replace(/\d{1,2}[:.]\d{2}/g, " ")
    .split(/[\s,;:()/|–—]+/)
    .filter((token) => token && !NOISE.has(normalizeCalendarText(token)) && !ABBREVIATION.test(token));
  let run: string[] = [];
  const runs: string[][] = [];
  for (const token of tokens) {
    if (NAME_TOKEN.test(token)) run.push(token);
    else if (run.length) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);
  const best = runs.find((candidate) => candidate.length >= 2);
  if (best) return { personName: best.slice(0, 3).join(" "), confidence: "high" };
  return runs[0]?.length === 1 ? { personName: runs[0][0], confidence: "low" } : undefined;
}

function placeFrom(location: string): Pick<ExtractedFacts, "schoolName" | "address"> {
  let street: string | undefined;
  let postcode: string | undefined;
  let city: string | undefined;
  let schoolName: string | undefined;
  for (const part of location.split(/[,\n;]/).map((item) => item.trim()).filter(Boolean)) {
    const combined = part.match(/^(.*\p{L}.*\d+\s?[a-z]?)\s+(\d{5})\s+(.+)$/iu);
    const plz = part.match(/^(\d{5})\s+(.+)$/);
    if (combined) [, street, postcode, city] = combined;
    else if (plz) [, postcode, city] = plz;
    else if (/\p{L}/u.test(part) && /\s\d+\s?[a-z]?$/i.test(part)) street = part;
    else schoolName ??= part;
  }
  return { schoolName, address: street && postcode && city ? { street, postcode, city } : undefined };
}

export function extractFacts(event: Pick<CalendarEvent, "title" | "location"> & { startTime?: string }): ExtractedFacts {
  // all-day entries and holidays are not visits, so their capitalized words are not names
  const name = event.startTime && !HOLIDAY.test(event.title) ? nameFrom(event.title) : undefined;
  return { confidence: name?.confidence ?? "low", ...name, ...(event.location ? placeFrom(event.location) : {}) };
}
