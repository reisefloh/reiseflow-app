export type Bank = { blz: string; name: string; city: string; bic: string };

/** The bank line for the form: the holder is appended only when it differs from the teacher. */
export function bankLine(p: { bankName: string; fullName: string; accountHolder?: string }): string {
  const h = p.accountHolder?.trim();
  return h && h !== p.fullName.trim() ? `${p.bankName} (Kontoinhaber: ${h})` : p.bankName;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

let cache: Promise<{ bank: Bank; hay: string }[]> | undefined;
/** German bank list (Deutsche Bundesbank, Bankleitzahlen), loaded once. */
export const loadBanks = () =>
  (cache ??= fetch("/data/banken.json")
    .then((r) => r.json() as Promise<[string, string, string, string][]>)
    .then((rows) => rows.map(([blz, name, city, bic]) => ({ bank: { blz, name, city, bic }, hay: norm(`${name} ${city}`) }))));

export function searchBanks(index: Awaited<ReturnType<typeof loadBanks>>, q: string, limit = 8): Bank[] {
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return index.filter((b) => tokens.every((t) => b.hay.includes(t))).slice(0, limit).map((b) => b.bank);
}

/** The bank behind a German IBAN: digits 5–12 are the Bankleitzahl. */
export function bankOfIban(index: Awaited<ReturnType<typeof loadBanks>>, iban: string): Bank | undefined {
  const s = iban.replace(/\s+/g, "").toUpperCase();
  if (!s.startsWith("DE") || s.length < 12) return undefined;
  const blz = s.slice(4, 12);
  return index.find((b) => b.bank.blz === blz)?.bank;
}
