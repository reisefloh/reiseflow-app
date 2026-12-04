import { normalizeCalendarText } from "./match";

const HONORIFICS = new Set(["dr", "prof", "herr", "frau"]);

/** Canonical comparison key for a person: casefolded, "Nachname, Vorname" swapped, honorifics dropped. */
export function personKey(name: string) {
  let value = name.trim();
  const parts = value.split(",");
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) value = `${parts[1].trim()} ${parts[0].trim()}`;
  return normalizeCalendarText(value).split(" ").filter((token) => token && !HONORIFICS.has(token)).join(" ");
}

export function editDistance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}
