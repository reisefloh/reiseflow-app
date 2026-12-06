import type { Address } from "@/lib/db/types";
import { apiFetch } from "@/lib/analytics/api-wrapper";

/** Round trip = one-way × 2, rounded up to whole km (sheet needs integers). */
export function roundTripKm(oneWayKm: number): number {
  // guard against float noise like 66.80000000000001*... crossing an integer
  return Math.ceil(Math.round(oneWayKm * 2 * 1000) / 1000);
}

export const isValidKm = (km: number) => Number.isInteger(km) && km >= 1 && km <= 2000;

export function addressKey(a: Address): string {
  return [a.street, a.postcode, a.city]
    .map((s) => s.toLowerCase().replace(/\s+/g, " ").trim())
    .join("|");
}

export type OneWayFetcher = (from: Address, to: Address) => Promise<number>;

export const fetchOneWayKm: OneWayFetcher = async (from, to) => {
  const r = await apiFetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from, to }),
  });
  if (!r.ok) throw new Error(`route ${r.status}`);
  return (await r.json()).oneWayKm as number;
};
