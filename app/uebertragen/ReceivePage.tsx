"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ReceiveDialog } from "@/components/SyncDialogs";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/lib/db/profile";

// The code lives in the URL fragment, so it is never sent to the server.
export function ReceivePage() {
  const router = useRouter();
  const [code, setCode] = useState<string>();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setCode(decodeURIComponent(window.location.hash.slice(1))), 0);
    return () => clearTimeout(t);
  }, []);

  if (code === undefined) return null;
  return (
    <div className="grid justify-items-center gap-4 py-10">
      <h1 className="text-xl font-semibold">Daten von anderem Gerät übertragen</h1>
      {!open && <Button onClick={() => setOpen(true)}>Erneut verbinden</Button>}
      <ReceiveDialog
        open={open}
        onOpenChange={setOpen}
        initialCode={code}
        onImported={async () => router.replace((await getProfile()).setupComplete ? "/zyklus" : "/einrichtung")}
      />
    </div>
  );
}
