"use client";

import { useState, type ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";

export type MoreAction = { label: string; icon: ReactNode; onSelect: () => void };

/** Overflow menu for secondary actions; shown only below the breakpoint where the full button row no longer fits. */
export function MoreActions({ actions, className }: { actions: MoreAction[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="icon" className={cn("shrink-0", className)} aria-label="Weitere Aktionen" title="Weitere Aktionen" />}>
        <Ellipsis className="size-4" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-64 gap-1 p-1">
        {actions.map((a) => (
          <Button key={a.label} variant="ghost" className="justify-start" onClick={() => { setOpen(false); a.onSelect(); }}>
            {a.icon}{a.label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
