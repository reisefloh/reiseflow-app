import { format, parseISO } from "date-fns";

export const money = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dateDE = (iso: string) => format(parseISO(iso), "dd.MM.yyyy");
export const duration = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

/** Two sheet lines for an address; a known place name (school) takes the first line. */
export function addressLines(a: { label?: string; street: string; postcode: string; city: string }): [string, string] {
  const city = `${a.postcode} ${a.city}`;
  return a.label ? [a.label, `${a.street}, ${city}`] : [a.street, city];
}
