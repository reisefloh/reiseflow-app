"use client";

import { useSyncExternalStore } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isIos, isStandalone, promptInstall, useInstall } from "@/lib/pwa/install";

const noop = () => () => {};

/** Settings section: always shows how to install, per platform; the native button appears as soon as the browser allows it. */
export function InstallApp() {
  const { event, installed } = useInstall();
  const client = useSyncExternalStore(noop, () => true, () => false);
  if (!client) return null;
  const standalone = installed || isStandalone();
  return (
    <section className="grid gap-3 rounded-lg border p-4" aria-label="App installieren">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Download className="size-5" aria-hidden />Als App installieren</h2>
      {standalone ? (
        <p className="text-sm text-muted-foreground">Reisefloh ist als App installiert.</p>
      ) : event ? (
        <>
          <p className="text-sm text-muted-foreground">Schützt Ihre Daten vor automatischem Aufräumen, läuft auch ohne Internet und hat ein eigenes Symbol.</p>
          <Button className="justify-self-start" onClick={() => void promptInstall()}><Download className="size-4" aria-hidden />Installieren</Button>
        </>
      ) : isIos() ? (
        <ol className="grid gap-2 text-sm">
          <li className="flex items-center gap-2"><Share className="size-4 shrink-0" aria-hidden />In Safari unten auf „Teilen“ tippen.</li>
          <li className="flex items-center gap-2"><SquarePlus className="size-4 shrink-0" aria-hidden />„Zum Home-Bildschirm“ wählen und bestätigen.</li>
          <li className="text-muted-foreground">Nur so bleiben Ihre Daten dauerhaft erhalten: Safari löscht Daten von Webseiten, die 7 Tage nicht geöffnet wurden. Sichern Sie sie zusätzlich unter „Daten“.</li>
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Öffnen Sie das Browsermenü (⋮) und wählen Sie „App installieren“ oder „Zum Startbildschirm hinzufügen“. Der Installieren-Button erscheint hier, sobald der Browser die Installation anbietet.</p>
      )}
    </section>
  );
}
