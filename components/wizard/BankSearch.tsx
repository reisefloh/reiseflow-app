"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { searchBanks, type Bank, loadBanks } from "@/lib/banks";

interface Props {
  value: string;
  onChange: (name: string) => void;
  onPick: (bank: Bank) => void;
  index?: Awaited<ReturnType<typeof loadBanks>>;
}

/** Bank name input that suggests German banks while typing. Free text still works. */
export function BankSearch({ value, onChange, onPick, index }: Props) {
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const hits = useMemo(() => (index ? searchBanks(index, value) : []), [index, value]);
  const visible = listOpen && hits.length > 0;

  function pick(b: Bank) {
    onPick(b);
    setListOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!hits.length) return;
      e.preventDefault();
      setListOpen(true);
      const d = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + d + hits.length) % hits.length);
    } else if (e.key === "Enter" && visible && active >= 0) {
      e.preventDefault();
      pick(hits[active]);
    } else if (e.key === "Escape" && visible) {
      e.stopPropagation();
      setListOpen(false);
    }
  }

  return (
    <div className="relative">
      <Input
        id="bank"
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls="bank-list"
        aria-activedescendant={visible && active >= 0 ? `bank-opt-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setListOpen(true); setActive(-1); }}
        onKeyDown={onKeyDown}
        onBlur={() => setListOpen(false)}
      />
      {visible && (
        <ul id="bank-list" className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover shadow-md" role="listbox" aria-label="Treffer" onMouseDown={(e) => e.preventDefault()}>
          {hits.map((b, i) => (
            <li key={b.blz}>
              <button
                type="button"
                tabIndex={-1}
                id={`bank-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={`min-h-11 w-full px-3 py-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-muted ${i === active ? "bg-muted" : ""}`}
                onClick={() => pick(b)}
              >
                <span className="font-medium">{b.name}</span>
                <span className="block text-muted-foreground">{b.city} · BIC {b.bic}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
