"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { CalendarRange, Receipt, Settings } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/db";
import { useHintsOn } from "@/lib/hints";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/zyklus", label: "Zyklus", Icon: CalendarRange, also: "/besuche" },
  { href: "/abrechnung", label: "Abrechnung", Icon: Receipt },
  { href: "/einstellungen", label: "Einstellungen", Icon: Settings },
];

export function Nav() {
  const path = usePathname();
  const hints = useHintsOn();
  const counts = useLiveQuery(async () => ({ students: await db.students.count(), visits: await db.visits.count(), done: await db.visits.filter((v) => !v.planned).count() }), []);
  const profile = useLiveQuery(async () => (await db.profile.get("profile")) ?? null, []);
  const router = useRouter();
  // first login: every page leads into the setup wizard until it is completed
  useEffect(() => {
    if (profile !== undefined && !profile?.setupComplete && !path.startsWith("/einrichtung")) router.replace("/einrichtung");
  }, [profile, path, router]);
  if (path.startsWith("/einrichtung")) return null;
  const journey = hints && counts?.done === 0;
  return (
    <nav aria-label="Hauptmenü" className="pointer-events-none fixed inset-x-0 bottom-3 z-40 px-3 md:sticky md:top-3 md:bottom-auto md:mt-3 print:hidden">
      <ul className="pointer-events-auto mx-auto flex w-fit max-w-full gap-1 rounded-full border border-white/40 bg-background/60 p-1.5 shadow-lg backdrop-blur-xl supports-[not(backdrop-filter:blur(1px))]:bg-background dark:border-white/10">
        {LINKS.map((l) => {
          const active = path.startsWith(l.href) || (!!l.also && path.startsWith(l.also));
          const later = l.href === "/abrechnung" && journey;
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground sm:px-4",
                  active && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
                )}
              >
                <l.Icon className="size-4" aria-hidden />
                {l.label}
                {later && <span className="rounded-full border px-1.5 text-[0.65rem] leading-4 font-normal">Später</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
