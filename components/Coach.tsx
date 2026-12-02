"use client";

import { Button } from "@/components/ui/button";
import { Popover, PopoverArrow, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { setHintsOn, useHintsOn } from "@/lib/hints";

interface Props {
  show: boolean;
  step: 1 | 2;
  title: string;
  text: string;
  /** Moves the guide on to the next bubble. */
  next?: { label: string; onClick: () => void };
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

/** First-run bubble anchored to `children`; it never takes focus or blocks the page. */
export function Coach({ show, step, title, text, next, children, side = "bottom" }: Props) {
  const on = useHintsOn();
  return (
    <span className="relative inline-flex">
      {children}
      <Popover open={show && on}>
        <PopoverTrigger render={<span aria-hidden className="pointer-events-none absolute inset-0" />} nativeButton={false} />
        <PopoverContent side={side} sideOffset={12} initialFocus={false} className="coach-bob w-72 ring-1 ring-primary/30 data-open:zoom-in-90">
          <PopoverArrow className="border-primary/30" />
          <p className="text-xs font-medium text-muted-foreground">Schritt {step} von 2</p>
          <div className="grid gap-1">
            <p className="font-medium">{title}</p>
            <p className="text-muted-foreground">{text}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button size="xs" variant="ghost" onClick={() => setHintsOn(false)}>Hinweise ausblenden</Button>
            {next && <Button size="xs" onClick={next.onClick}>{next.label}</Button>}
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}
