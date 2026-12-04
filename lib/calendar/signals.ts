import type { CalendarEvent } from "./types";

export type SignalId = "keywords" | "person" | "school" | "timing" | "exclude" | "custom" | "repeat";
export type Likelihood = "likely" | "possible" | "unlikely";

export const SIGNALS: { id: SignalId; label: string; hint: string }[] = [
  { id: "custom", label: "Eigener Filter", hint: "Titel, Ort oder Beschreibung enthalten den Text. * steht für beliebige Zeichen." },
  { id: "keywords", label: "Stichwörter", hint: "Unterrichtsbesuch, UB, Hospitation, Lehrprobe, Beratung …" },
  { id: "person", label: "Person erkannt", hint: "Name einer bekannten oder erkennbaren Person im Titel" },
  { id: "repeat", label: "Wiederholung", hint: "Derselbe Name kommt 3- bis 5-mal vor (typisch für mehrere Besuche bei einer Person). Ein oder zwei Termine legen Sie besser von Hand an." },
  { id: "school", label: "Schule im Ort", hint: "Adresse oder Schulname im Ort des Termins" },
  { id: "timing", label: "Dauer und Wochentag", hint: "30–180 Minuten, mit Uhrzeit, Montag–Freitag" },
  { id: "exclude", label: "Ausschluss-Stichwörter", hint: "Konferenz, Seminar, Urlaub, Ferien, Fortbildung …" },
];

const KEYWORDS = /\b(unterrichtsbesuch\w*|ub|upp|hospitation\w*|lehrprobe\w*|besuch|beratung|nachbesprechung)\b/i;
const EXCLUDE = /\b(konferenz\w*|seminar\w*|zfsl|urlaub|ferien|feiertag|geburtstag|dienstbesprechung\w*|fortbildung\w*|klausur\w*|elternabend|elternsprechtag|pruefung\w*|prüfung\w*)\b/i;
/** Holidays and calendar-day entries; never a person and never a visit. */
export const HOLIDAY = /(advent|sommerzeit|winterzeit|weihnacht\w*|ostern|osterm\w*|karfreitag|pfingst\w*|neujahr\w*|silvester|himmelfahrt|fronleichnam|reformationstag|allerheiligen|volkstrauertag|totensonntag|buß- und bettag|tag der |frauentag|muttertag|vatertag|valentinstag|halloween|nikolaus|rosenmontag|fasching|karneval|erntedank|martinstag|heilige drei)/i;

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

export interface Classification {
  likelihood: Likelihood;
  reasons: string[];
}

export const DEFAULT_CUSTOM_PATTERN = "*UB*";

/** Text token with * wildcards; case-sensitive when the pattern has capitals, so "*UB*" does not hit "Klub". */
export function matchesPattern(pattern: string, text: string): boolean {
  const token = pattern.trim();
  if (!token) return false;
  const source = token.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp(source, token === token.toLowerCase() ? "is" : "s").test(text);
}

/** Scores an event with the signals the user switched on; without any signal there is no classification. */
export function classifyEvent(event: CalendarEvent, enabled: ReadonlySet<SignalId>, personKnown: boolean, pattern = "", repeats = 0): Classification | undefined {
  if (!enabled.size) return undefined;
  const text = `${event.title} ${event.description ?? ""}`;
  let score = 0;
  const reasons: string[] = [];
  if (enabled.has("custom") && matchesPattern(pattern, `${text} ${event.location ?? ""}`)) { score += 4; reasons.push(`Filter ${pattern.trim()}`); }
  if (enabled.has("keywords") && KEYWORDS.test(text)) { score += 2; reasons.push("Stichwort"); }
  if (enabled.has("person") && personKnown) { score += 2; reasons.push("Person erkannt"); }
  if (enabled.has("repeat") && repeats >= 3 && repeats <= 5) { score += 4; reasons.push(`${repeats}× wiederholt`); }
  if (enabled.has("school") && event.location?.trim()) { score += 1; reasons.push("Ort angegeben"); }
  if (enabled.has("timing")) {
    const day = new Date(`${event.date}T12:00:00`).getDay();
    const length = event.startTime && event.endTime ? minutes(event.endTime) - minutes(event.startTime) : 0;
    if (event.startTime && length >= 30 && length <= 180 && day >= 1 && day <= 5 && !event.recurring) { score += 1; reasons.push("passende Dauer"); }
    else if (!event.startTime || day === 0 || day === 6) { score -= 1; reasons.push("ganztägig oder Wochenende"); }
  }
  if (enabled.has("exclude") && (EXCLUDE.test(text) || HOLIDAY.test(event.title))) { score -= 3; reasons.push("Ausschluss-Stichwort"); }
  return { likelihood: score >= 3 ? "likely" : score >= 1 ? "possible" : "unlikely", reasons };
}
