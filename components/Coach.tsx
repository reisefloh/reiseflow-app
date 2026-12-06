"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverArrow, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { setHintsOn, useHintsOn } from "@/lib/hints";

interface Props {
  show: boolean;
  title: string;
  text: string;
  /** Moves the guide on to the next bubble. */
  next?: { label: string; onClick: () => void };
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

/** First-run bubble anchored to `children`; it never takes focus or blocks the page. */
export function Coach({ show, title, text, next, children, side = "bottom" }: Props) {
  const on = useHintsOn();
  const [dismissed, setDismissed] = useState(false);
  const [wasShown, setWasShown] = useState(show);
  if (show !== wasShown) {
    setWasShown(show);
    if (!show) setDismissed(false);
  }
  const visible = show && on && !dismissed;

  // Any action means the user moved on, including a click on the highlighted button itself.
  useEffect(() => {
    if (!visible) return;
    const dismiss = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== "Enter" && event.key !== " ") return;
      if ((event.target as Element | null)?.closest(".coach-bob")) return;
      setDismissed(true);
    };
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("keydown", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("keydown", dismiss, true);
    };
  }, [visible]);

  return (
    <span className="relative inline-flex max-w-full min-w-0">
      {children}
      <Popover open={visible}>
        <PopoverTrigger render={<span aria-hidden className="pointer-events-none absolute inset-0" />} nativeButton={false} />
        <PopoverContent side={side} sideOffset={12} initialFocus={false} className="coach-bob w-72 ring-1 ring-primary/30 data-open:zoom-in-90">
          <PopoverArrow className="border-primary/30" />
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
