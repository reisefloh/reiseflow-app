"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseDate } from "@/lib/calc/parse";
import { TypedInput } from "./TypedInput";

/** Typed German date (TT.MM.JJJJ, "5.12." works) with a calendar popover; value is ISO yyyy-MM-dd. */
export function DateInput({ id, value, onChange }: { id: string; value: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex gap-2">
      <TypedInput
        id={id}
        value={value}
        onCommit={onChange}
        parse={(s) => parseDate(s)}
        format={(v) => format(parseISO(v), "dd.MM.yyyy")}
        placeholder="TT.MM.JJJJ"
        inputMode="numeric"
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<Button type="button" variant="outline" size="icon" aria-label="Kalender öffnen" />}>
          <CalendarDays aria-hidden />
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            locale={de}
            weekStartsOn={1}
            selected={value ? parseISO(value) : undefined}
            defaultMonth={value ? parseISO(value) : undefined}
            onSelect={(d) => {
              if (!d) return;
              onChange(format(d, "yyyy-MM-dd"));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
