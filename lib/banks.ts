export type Bank = { blz: string; name: string; city: string; bic: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

let cache: Promise<{ bank: Bank; hay: string }[]> | undefined;
/** German bank list (Deutsche Bundesbank, Bankleitzahlen), loaded once. */
export const loadBanks = () =>
  (cache ??= fetch("/data/banken.json")
    .then((r) => {
      if (!r.ok) throw new Error(`banken.json ${r.status}`);
      return r.json() as Promise<[string, string, string, string][]>;
    })
    .then((rows) => rows.map(([blz, name, city, bic]) => ({ bank: { blz, name, city, bic }, hay: norm(`${name} ${city}`) })))
    .catch((e) => {
      cache = undefined; // allow a retry instead of caching the failure
      throw e;
    }));

export function searchBanks(index: Awaited<ReturnType<typeof loadBanks>>, q: string, limit = 8): Bank[] {
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return index.filter((b) => tokens.every((t) => b.hay.includes(t))).slice(0, limit).map((b) => b.bank);
}

/** The bank behind a German IBAN: digits 5–12 are the Bankleitzahl. */
export function bankOfIban(index: Awaited<ReturnType<typeof loadBanks>>, iban: string): Bank | undefined {
  const s = iban.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!s.startsWith("DE") || s.length < 12) return undefined;
  const blz = s.slice(4, 12);
  return index.find((b) => b.bank.blz === blz)?.bank;
}
