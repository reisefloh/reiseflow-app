"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setHintsOn, useHintsOn } from "@/lib/hints";

export function HintsToggle() {
  const on = useHintsOn();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor="hints">Erste Schritte anzeigen</Label>
        <p className="text-sm text-muted-foreground">Kleine Hinweise zeigen, was als Nächstes zu tun ist: Vorbereitungsdienst, Lehramtsanwärter(innen), Besuche, Abrechnung.</p>
      </div>
      <Switch id="hints" checked={on} onCheckedChange={setHintsOn} />
    </div>
  );
}
