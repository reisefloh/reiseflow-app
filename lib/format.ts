import { format, parseISO } from "date-fns";

export const money = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dateDE = (iso: string) => format(parseISO(iso), "dd.MM.yyyy");
export const duration = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
