"use client";

import { POST_CHOICES, PREP_CHOICES, type Buffers } from "@/lib/calendar/travel";

const text = (min: number) => (min === 0 ? "keine" : `${min} min`);

/** Before: drive there plus preparation. After: debrief plus drive back (the drive itself comes from the route). */
export function BufferFields({ value, onChange }: { value: Buffers; onChange: (next: Buffers) => void }) {
  const cls = "h-8 rounded-md border bg-background px-2";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <label className="flex items-center gap-1.5">
        Vorbereitung
        <select aria-label="Vorbereitungszeit vor Ankunft" className={cls} value={value.prep} onChange={(event) => onChange({ ...value, prep: Number(event.currentTarget.value) })}>
          {PREP_CHOICES.map((min) => <option key={min} value={min}>{text(min)}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-1.5">
        Nachbesprechung
        <select aria-label="Nachbesprechung nach dem Besuch" className={cls} value={value.post} onChange={(event) => onChange({ ...value, post: Number(event.currentTarget.value) })}>
          {POST_CHOICES.map((min) => <option key={min} value={min}>{text(min)}</option>)}
        </select>
      </label>
    </div>
  );
}
