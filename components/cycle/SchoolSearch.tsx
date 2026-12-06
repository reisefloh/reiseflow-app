"use client";

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import type { Address } from "@/lib/db/types";

type Row = [nr: string, name: string, street: string, plz: string, city: string, lat: number | null, lon: number | null];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

let cache: Promise<{ row: Row; hay: string }[]> | undefined;
const load = () =>
  (cache ??= fetch("/data/schulen-nrw.json")
    .then((r) => r.json() as Promise<Row[]>)
    .then((rows) => rows.map((row) => ({ row, hay: norm(`${row[1]} ${row[4]} ${row[3]} ${row[2]}`) }))));

interface Props {
  value: string;
  onChange: (name: string) => void;
  onPick: (name: string, address: Address) => void;
}

/** Name input for a new school; suggests matches from the NRW school list while typing. Free text still works. */
export function SchoolSearch({ value: q, onChange, onPick }: Props) {
  const [index, setIndex] = useState<Awaited<ReturnType<typeof load>>>();
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    load().then(setIndex, () => setIndex(undefined)); // list missing: plain input still works
  }, []);

  const hits = useMemo(() => {
    const tokens = norm(q).split(/\s+/).filter(Boolean);
    if (!index || !tokens.length) return [];
    return index.filter((s) => tokens.every((t) => s.hay.includes(t))).slice(0, 8);
  }, [index, q]);

  const visible = listOpen && hits.length > 0;
  const pick = ([, name, street, plz, city, lat, lon]: Row) => {
    onPick(name, { street, postcode: plz, city, ...(lat != null && lon != null ? { lat, lon } : {}) });
    setListOpen(false);
  };

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!hits.length) return;
      e.preventDefault();
      setListOpen(true);
      const d = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + d + hits.length) % hits.length);
    } else if (e.key === "Enter" && visible && active >= 0) {
      e.preventDefault(); // keep the dialog form from submitting
      pick(hits[active].row);
    } else if (e.key === "Escape" && visible) {
      e.stopPropagation(); // close the list, not the dialog
      setListOpen(false);
    }
  }

  return (
    <div className="relative">
      <Input
        id="scname"
        value={q}
        placeholder="Name, Ort oder PLZ"
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls="scname-list"
        aria-activedescendant={visible && active >= 0 ? `scname-opt-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setListOpen(true); setActive(-1); }}
        onKeyDown={onKeyDown}
        onBlur={() => setListOpen(false)}
      />
      {/* overlay, so the dialog keeps its height and the input does not jump */}
      {visible && (
        <ul
          id="scname-list"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover shadow-md"
          role="listbox"
          aria-label="Treffer"
          onMouseDown={(e) => e.preventDefault()}
        >
          {hits.map(({ row }, i) => (
            <li key={row[0]}>
              <button
                type="button"
                tabIndex={-1}
                id={`scname-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={`min-h-11 w-full px-3 py-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-muted ${i === active ? "bg-muted" : ""}`}
                onClick={() => pick(row)}
              >
                <span className="font-medium">{row[1]}</span>
                <span className="block text-muted-foreground">{row[2]}, {row[3]} {row[4]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
